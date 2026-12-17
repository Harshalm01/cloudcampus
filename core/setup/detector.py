"""Modular environment detection engine for CAMPUS CLOUD Desktop."""

from __future__ import annotations

import os
import platform
import re
import shutil
import subprocess
import sys
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from agent.docker.client import DockerClient, DockerCommandError, DockerUnavailableError
from core.config import get_settings
from core.setup.registry import DEPENDENCY_REGISTRY, DependencySpec

_VER_RE = re.compile(r"(\d+(?:\.\d+){0,3})")
MIN_FREE_DISK_BYTES = 1 * 1024 * 1024 * 1024  # 1 GB minimum free on data drive


def parse_version(raw: str | None) -> tuple[int, ...]:
    if not raw:
        return ()
    m = _VER_RE.search(raw)
    if not m:
        return ()
    return tuple(int(part) for part in m.group(1).split("."))


def version_gte(installed: str | None, minimum: str) -> bool:
    inst_t = parse_version(installed)
    min_t = parse_version(minimum)
    if not inst_t or not min_t:
        return False
    length = max(len(inst_t), len(min_t))
    inst_p = inst_t + (0,) * (length - len(inst_t))
    min_p = min_t + (0,) * (length - len(min_t))
    return inst_p >= min_p


def _run_cmd(args: list[str], timeout: float = 5.0) -> tuple[int, str, str]:
    try:
        proc = subprocess.run(
            args,
            capture_output=True,
            text=True,
            timeout=timeout,
            shell=False,
        )
        return proc.returncode, proc.stdout.strip(), proc.stderr.strip()
    except (OSError, subprocess.TimeoutExpired) as exc:
        return 1, "", str(exc)


def check_pending_reboot() -> bool:
    """Inspect standard Windows pending-reboot registry keys without modifying them."""
    if os.name != "nt":
        return False
    try:
        import winreg

        checks = [
            (
                winreg.HKEY_LOCAL_MACHINE,
                r"SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending",
            ),
            (
                winreg.HKEY_LOCAL_MACHINE,
                r"SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired",
            ),
        ]
        for hive, subkey in checks:
            try:
                with winreg.OpenKey(hive, subkey):
                    return True
            except FileNotFoundError:
                continue
    except Exception:
        return False
    return False


@dataclass
class DependencyCheckResult:
    id: str
    name: str
    description: str
    category: str
    mandatory: bool
    min_version: str
    installed_version: str | None
    status: str  # "ready" | "missing" | "outdated" | "not_running" | "unhealthy" | "restart_required" | "optional_missing" | "skipped"
    healthy: bool
    executable_path: str | None
    install_method: str
    winget_id: str | None
    official_url: str
    requires_admin: bool
    restart_required: bool
    depends_on: list[str]
    order: int = 100
    error: str | None = None
    hint: str | None = None


def _detect_windows_host(spec: DependencySpec, min_disk_bytes: int = MIN_FREE_DISK_BYTES) -> DependencyCheckResult:
    settings = get_settings()
    os_ver = platform.version()
    arch = platform.machine().lower()
    is_64bit = arch in ("amd64", "x86_64", "arm64")

    target_dir = settings.data_dir
    try:
        target_dir.mkdir(parents=True, exist_ok=True)
        probe = target_dir / ".write_probe"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink(missing_ok=True)
        writable = True
    except OSError as exc:
        writable = False
        write_err = str(exc)

    try:
        usage = shutil.disk_usage(target_dir if target_dir.exists() else Path.home())
        free_bytes = usage.free
    except OSError:
        free_bytes = 0

    if not is_64bit:
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": os_ver,
                "status": "unhealthy",
                "healthy": False,
                "executable_path": None,
                "error": f"Unsupported architecture: {arch}. 64-bit Windows is required.",
            }
        )
    if not writable:
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": os_ver,
                "status": "unhealthy",
                "healthy": False,
                "executable_path": str(target_dir),
                "error": f"Data directory is not writable: {write_err}",
            }
        )
    if free_bytes < min_disk_bytes:
        free_gb = round(free_bytes / (1024**3), 2)
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": os_ver,
                "status": "unhealthy",
                "healthy": False,
                "executable_path": str(target_dir),
                "error": f"Insufficient free disk space ({free_gb} GB free on {target_dir.drive or target_dir}). At least 1.0 GB is required.",
                "hint": "Free up disk space or configure CAMPUSCLOUD_DATA_DIR on a drive with available storage.",
            }
        )

    return DependencyCheckResult(
        **{
            **asdict(spec),
            "depends_on": list(spec.depends_on),
            "installed_version": os_ver,
            "status": "ready",
            "healthy": True,
            "executable_path": str(target_dir),
        }
    )


def _detect_core_agent(spec: DependencySpec) -> DependencyCheckResult:
    settings = get_settings()
    py_ver = f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}"
    if not version_gte(py_ver, spec.min_version):
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": py_ver,
                "status": "outdated",
                "healthy": False,
                "executable_path": sys.executable,
                "error": f"Python {py_ver} is below minimum {spec.min_version}.",
            }
        )
    try:
        settings.ensure_directories()
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": py_ver,
                "status": "ready",
                "healthy": True,
                "executable_path": sys.executable,
            }
        )
    except OSError as exc:
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": py_ver,
                "status": "unhealthy",
                "healthy": False,
                "executable_path": sys.executable,
                "error": f"Core Agent directory initialization failed: {exc}",
            }
        )


def _detect_wsl2(spec: DependencySpec) -> DependencyCheckResult:
    if os.name != "nt":
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": "native",
                "status": "ready",
                "healthy": True,
                "executable_path": None,
            }
        )

    wsl_bin = shutil.which("wsl") or shutil.which("wsl.exe")
    if not wsl_bin:
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": None,
                "status": "missing",
                "healthy": False,
                "executable_path": None,
                "error": "WSL2 is not installed.",
                "hint": "Click 'Install All Missing Requirements' to run 'wsl --install --no-distribution'.",
            }
        )

    rc, out, err = _run_cmd([wsl_bin, "--version"], timeout=5.0)
    if rc == 0 and out:
        # Handle UTF-16LE null bytes if wsl.exe emits them
        clean = out.replace("\x00", "")
        m = _VER_RE.search(clean)
        ver = m.group(1) if m else "2.0.0"
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": ver,
                "status": "ready" if version_gte(ver, spec.min_version) else "outdated",
                "healthy": version_gte(ver, spec.min_version),
                "executable_path": wsl_bin,
            }
        )

    # Fallback: wsl --status
    rc2, out2, err2 = _run_cmd([wsl_bin, "--status"], timeout=5.0)
    if rc2 == 0:
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": "2.0.0",
                "status": "ready",
                "healthy": True,
                "executable_path": wsl_bin,
            }
        )

    return DependencyCheckResult(
        **{
            **asdict(spec),
            "depends_on": list(spec.depends_on),
            "installed_version": None,
            "status": "missing",
            "healthy": False,
            "executable_path": wsl_bin,
            "error": (err or err2 or "WSL2 kernel is not configured.").replace("\x00", ""),
        }
    )


def _detect_container_engine(spec: DependencySpec) -> DependencyCheckResult:
    docker_bin = shutil.which("docker")
    if not docker_bin:
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": None,
                "status": "missing",
                "healthy": False,
                "executable_path": None,
                "error": "Docker CLI is not installed on PATH.",
                "hint": "Install Docker Desktop for Windows with WSL2 backend.",
            }
        )

    client = DockerClient(timeout_seconds=5.0)
    try:
        info = client.info()
        server_ver = str(info.get("server_version") or "unknown")
    except DockerUnavailableError as exc:
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": None,
                "status": "not_running",
                "healthy": False,
                "executable_path": docker_bin,
                "error": exc.message,
                "hint": exc.hint,
            }
        )
    except DockerCommandError as exc:
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": None,
                "status": "unhealthy",
                "healthy": False,
                "executable_path": docker_bin,
                "error": str(exc),
            }
        )

    if server_ver != "unknown" and not version_gte(server_ver, spec.min_version):
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": server_ver,
                "status": "outdated",
                "healthy": False,
                "executable_path": docker_bin,
                "error": f"Docker Engine {server_ver} is older than required {spec.min_version}.",
            }
        )

    # Verify container engine can actually list/manage containers (not just respond to version)
    try:
        client.list_containers(include_stopped=True)
    except (DockerCommandError, DockerUnavailableError) as exc:
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": server_ver,
                "status": "unhealthy",
                "healthy": False,
                "executable_path": docker_bin,
                "error": f"Container daemon responded but failed container runtime check: {exc}",
            }
        )

    return DependencyCheckResult(
        **{
            **asdict(spec),
            "depends_on": list(spec.depends_on),
            "installed_version": server_ver,
            "status": "ready",
            "healthy": True,
            "executable_path": docker_bin,
        }
    )


def _detect_cli_tool(spec: DependencySpec, cmd: str, args: list[str], skipped_ids: set[str]) -> DependencyCheckResult:
    exe = shutil.which(cmd)
    if not exe:
        is_skipped = spec.id in skipped_ids
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": None,
                "status": "skipped" if is_skipped else "optional_missing",
                "healthy": False,
                "executable_path": None,
            }
        )

    rc, out, err = _run_cmd([exe, *args], timeout=4.0)
    combined = f"{out} {err}".strip()
    m = _VER_RE.search(combined)
    ver = m.group(1) if m else None
    if rc != 0 and not ver:
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": None,
                "status": "unhealthy",
                "healthy": False,
                "executable_path": exe,
                "error": combined or f"{cmd} exited with {rc}",
            }
        )

    if ver and not version_gte(ver, spec.min_version):
        return DependencyCheckResult(
            **{
                **asdict(spec),
                "depends_on": list(spec.depends_on),
                "installed_version": ver,
                "status": "outdated",
                "healthy": False,
                "executable_path": exe,
                "error": f"{spec.name} {ver} is older than recommended {spec.min_version}.",
            }
        )

    return DependencyCheckResult(
        **{
            **asdict(spec),
            "depends_on": list(spec.depends_on),
            "installed_version": ver or "detected",
            "status": "ready",
            "healthy": True,
            "executable_path": exe,
        }
    )


def scan_environment(
    *,
    skipped_optional: set[str] | None = None,
    pending_restart_ids: set[str] | None = None,
) -> dict[str, Any]:
    """Run full environment readiness scan across mandatory and optional dependencies."""
    skipped = skipped_optional or set()
    restart_ids = pending_restart_ids or set()
    system_reboot = check_pending_reboot()

    cli_probes: dict[str, tuple[str, list[str]]] = {
        "git": ("git", ["--version"]),
        "nodejs": ("node", ["--version"]),
        "cloudflared": ("cloudflared", ["--version"]),
        "java_jdk": ("javac", ["-version"]),
        "c_cpp_compiler": ("gcc", ["--version"]),
    }

    results: list[DependencyCheckResult] = []
    for spec in sorted(DEPENDENCY_REGISTRY, key=lambda s: s.order):
        if spec.id == "windows_host":
            res = _detect_windows_host(spec)
        elif spec.id == "core_agent":
            res = _detect_core_agent(spec)
        elif spec.id == "wsl2":
            res = _detect_wsl2(spec)
        elif spec.id == "container_engine":
            res = _detect_container_engine(spec)
        elif spec.id in cli_probes:
            cmd, args = cli_probes[spec.id]
            res = _detect_cli_tool(spec, cmd, args, skipped)
        else:
            continue

        if spec.id in restart_ids and not res.healthy:
            res.status = "restart_required"
        results.append(res)

    mandatory_results = [r for r in results if r.mandatory]
    mandatory_passed = all(r.healthy for r in mandatory_results)
    has_restart_required = system_reboot or any(r.status == "restart_required" for r in results)

    winget_available = bool(shutil.which("winget"))

    return {
        "mandatory_passed": mandatory_passed,
        "can_unlock_dashboard": mandatory_passed,
        "pending_reboot": has_restart_required,
        "winget_available": winget_available,
        "os": {
            "system": platform.system(),
            "release": platform.release(),
            "version": platform.version(),
            "arch": platform.machine(),
        },
        "dependencies": [asdict(r) for r in results],
    }
