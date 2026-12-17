"""Allowlisted Windows dependency installer & verification service."""

from __future__ import annotations

import os
import shutil
import subprocess
import threading
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

from core.setup.detector import scan_environment
from core.setup.registry import REGISTRY_BY_ID
from core.setup.state import load_setup_state, save_setup_state

# Windows Installer / WinGet exit codes indicating a system reboot is required
RESTART_EXIT_CODES = {3010, 1641}


def _find_docker_desktop_exe() -> str | None:
    candidates = [
        Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Docker" / "Docker" / "Docker Desktop.exe",
        Path(os.environ.get("LOCALAPPDATA", "")) / "Docker" / "Docker Desktop.exe",
    ]
    for p in candidates:
        if p.is_file():
            return str(p)
    return None


def resolve_allowlisted_command(dep_id: str, current_status: str) -> tuple[list[str] | None, str]:
    """Return an allowlisted argument array (shell=False) or (None, reason)."""
    spec = REGISTRY_BY_ID.get(dep_id)
    if not spec:
        return None, f"Unknown dependency: {dep_id}"

    # If Docker is installed but daemon is not running, start Docker Desktop cleanly
    if dep_id == "container_engine" and current_status == "not_running":
        exe = _find_docker_desktop_exe()
        if exe:
            return [exe], "Starting Docker Desktop..."
        return None, "Docker Desktop executable not found. Start Docker Desktop manually."

    if spec.install_method == "wsl":
        wsl_bin = shutil.which("wsl") or shutil.which("wsl.exe") or "wsl.exe"
        return [wsl_bin, "--install", "--no-distribution"], "Installing WSL2..."

    if spec.install_method == "winget" and spec.winget_id:
        winget_bin = shutil.which("winget")
        if not winget_bin:
            return None, f"WinGet CLI is not available. Install {spec.name} from {spec.official_url}"
        return [
            winget_bin,
            "install",
            "--id",
            spec.winget_id,
            "-e",
            "--accept-package-agreements",
            "--accept-source-agreements",
        ], f"Installing {spec.name} via WinGet ({spec.winget_id})..."

    return None, f"{spec.name} requires manual action: {spec.official_url}"


def build_install_plan(
    report: dict[str, Any],
    target_ids: list[str] | None = None,
    include_optional: bool = False,
) -> list[dict[str, Any]]:
    """Build an ordered installation plan for missing or unhealthy dependencies."""
    deps_by_id = {d["id"]: d for d in report.get("dependencies", [])}
    selected: list[str] = []

    for d in report.get("dependencies", []):
        dep_id = d["id"]
        if target_ids is not None and dep_id not in target_ids:
            continue
        if target_ids is None:
            if d["mandatory"] and d["healthy"]:
                continue
            if not d["mandatory"] and not include_optional:
                continue
            if not d["mandatory"] and d["healthy"]:
                continue
        if d["healthy"]:
            continue
        selected.append(dep_id)

    # Topological sort respecting depends_on + registry order
    ordered: list[str] = []
    visiting: set[str] = set()

    def visit(did: str) -> None:
        if did in ordered or did in visiting:
            return
        visiting.add(did)
        spec = REGISTRY_BY_ID.get(did)
        if spec:
            for parent in spec.depends_on:
                if parent in selected:
                    visit(parent)
        visiting.discard(did)
        if did in selected:
            ordered.append(did)

    for did in selected:
        visit(did)

    plan: list[dict[str, Any]] = []
    for did in ordered:
        d = deps_by_id[did]
        cmd, msg = resolve_allowlisted_command(did, d["status"])
        plan.append(
            {
                "id": did,
                "name": d["name"],
                "mandatory": d["mandatory"],
                "current_status": d["status"],
                "actionable": cmd is not None,
                "requires_admin": d["requires_admin"],
                "restart_required": d["restart_required"],
                "summary": msg,
                "official_url": d["official_url"],
            }
        )
    return plan


@dataclass
class InstallJobState:
    running: bool = False
    completed: bool = False
    restart_required: bool = False
    current_dependency: str | None = None
    step_index: int = 0
    total_steps: int = 0
    results: dict[str, str] = field(default_factory=dict)  # id -> "ready" | "failed" | "restart_required"
    logs: list[str] = field(default_factory=list)
    error: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class SetupInstallManager:
    """Executes allowlisted dependency installations with live logs & verification."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._job = InstallJobState()

    def get_status(self) -> dict[str, Any]:
        with self._lock:
            return self._job.to_dict()

    def _append_log(self, line: str) -> None:
        with self._lock:
            self._job.logs.append(line)
            if len(self._job.logs) > 400:
                self._job.logs = self._job.logs[-400:]

    def start_install(
        self,
        target_ids: list[str] | None = None,
        include_optional: bool = False,
    ) -> dict[str, Any]:
        with self._lock:
            if self._job.running:
                raise RuntimeError("An installation job is already running.")

        state = load_setup_state()
        report = scan_environment(
            skipped_optional=set(state.skipped_optional),
            pending_restart_ids=set(state.pending_restart_ids),
        )
        plan = build_install_plan(report, target_ids=target_ids, include_optional=include_optional)

        with self._lock:
            self._job = InstallJobState(
                running=bool(plan),
                completed=not bool(plan),
                total_steps=len(plan),
                logs=["Prepared installation plan with " + str(len(plan)) + " item(s)."],
            )

        if not plan:
            return self.get_status()

        state.incomplete_plan = [item["id"] for item in plan]
        save_setup_state(state)

        t = threading.Thread(
            target=self._run_plan,
            args=(plan,),
            daemon=True,
        )
        t.start()
        return self.get_status()

    def _run_plan(self, plan: list[dict[str, Any]]) -> None:
        state = load_setup_state()
        try:
            for idx, item in enumerate(plan, start=1):
                dep_id = item["id"]
                with self._lock:
                    self._job.current_dependency = dep_id
                    self._job.step_index = idx

                cmd, msg = resolve_allowlisted_command(dep_id, item["current_status"])
                self._append_log(f"[{idx}/{len(plan)}] {msg}")

                if not cmd:
                    self._append_log(f"ERROR: {msg}")
                    with self._lock:
                        self._job.results[dep_id] = "failed"
                        self._job.error = msg
                    state.last_error = msg
                    save_setup_state(state)
                    continue

                # Special case: launching Docker Desktop GUI/service (non-blocking start)
                if dep_id == "container_engine" and item["current_status"] == "not_running":
                    try:
                        subprocess.Popen(cmd, shell=False)
                        self._append_log("Docker Desktop launch requested. Waiting for daemon...")
                        verified = False
                        for _ in range(24):
                            import time
                            time.sleep(2.5)
                            recheck = scan_environment()
                            dep_row = next((d for d in recheck["dependencies"] if d["id"] == dep_id), None)
                            if dep_row and dep_row["healthy"]:
                                verified = True
                                break
                        if verified:
                            self._append_log("Docker Engine verified and running.")
                            with self._lock:
                                self._job.results[dep_id] = "ready"
                            if dep_id in state.incomplete_plan:
                                state.incomplete_plan.remove(dep_id)
                            save_setup_state(state)
                        else:
                            err = "Docker Desktop did not become healthy in time. Finish any Docker prompts and click Re-check."
                            self._append_log(f"ERROR: {err}")
                            with self._lock:
                                self._job.results[dep_id] = "failed"
                                self._job.error = err
                    except OSError as exc:
                        err = f"Failed to launch Docker Desktop: {exc}"
                        self._append_log(f"ERROR: {err}")
                        with self._lock:
                            self._job.results[dep_id] = "failed"
                            self._job.error = err
                    continue

                # Execute allowlisted installer process
                try:
                    proc = subprocess.Popen(
                        cmd,
                        stdout=subprocess.PIPE,
                        stderr=subprocess.STDOUT,
                        text=True,
                        shell=False,
                    )
                    if proc.stdout:
                        for raw_line in proc.stdout:
                            line = raw_line.replace("\x00", "").strip()
                            if line:
                                self._append_log(line)
                    rc = proc.wait(timeout=600)
                except Exception as exc:
                    err = f"Installer execution failed for {item['name']}: {exc}"
                    self._append_log(f"ERROR: {err}")
                    with self._lock:
                        self._job.results[dep_id] = "failed"
                        self._job.error = err
                    state.last_error = err
                    save_setup_state(state)
                    continue

                if rc in RESTART_EXIT_CODES or (dep_id == "wsl2" and rc == 0 and item["restart_required"]):
                    self._append_log(f"{item['name']} requires a Windows restart to complete.")
                    if dep_id not in state.pending_restart_ids:
                        state.pending_restart_ids.append(dep_id)
                    save_setup_state(state)
                    with self._lock:
                        self._job.results[dep_id] = "restart_required"
                        self._job.restart_required = True
                    continue

                if rc != 0:
                    err = f"{item['name']} installer exited with code {rc}."
                    self._append_log(f"ERROR: {err}")
                    with self._lock:
                        self._job.results[dep_id] = "failed"
                        self._job.error = err
                    state.last_error = err
                    save_setup_state(state)
                    continue

                # Post-install verification
                recheck = scan_environment()
                dep_row = next((d for d in recheck["dependencies"] if d["id"] == dep_id), None)
                if dep_row and dep_row["healthy"]:
                    self._append_log(f"Verified {item['name']} ({dep_row.get('installed_version')}).")
                    with self._lock:
                        self._job.results[dep_id] = "ready"
                    if dep_id in state.incomplete_plan:
                        state.incomplete_plan.remove(dep_id)
                    save_setup_state(state)
                elif item["restart_required"]:
                    self._append_log(f"{item['name']} installed; Windows restart required before verification.")
                    if dep_id not in state.pending_restart_ids:
                        state.pending_restart_ids.append(dep_id)
                    save_setup_state(state)
                    with self._lock:
                        self._job.results[dep_id] = "restart_required"
                        self._job.restart_required = True
                else:
                    err = f"{item['name']} finished but failed verification."
                    self._append_log(f"ERROR: {err}")
                    with self._lock:
                        self._job.results[dep_id] = "failed"
                        self._job.error = err
        finally:
            with self._lock:
                self._job.running = False
                self._job.completed = True
                self._job.current_dependency = None


_install_manager = SetupInstallManager()


def get_install_manager() -> SetupInstallManager:
    return _install_manager

