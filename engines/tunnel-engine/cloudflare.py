"""Cloudflare Quick Tunnel provider (TryCloudflare, zero-cost, temporary HTTPS URLs)."""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import threading
import time
from collections import deque
from pathlib import Path

import httpx

from engines.loader import load_engine_module

_base = load_engine_module("tunnel-engine", "base")
BinaryCheckResult = _base.BinaryCheckResult
TunnelProvider = _base.TunnelProvider
TunnelStatus = _base.TunnelStatus

_TRYCLOUDFLARE_RE = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com", re.IGNORECASE)
MAX_RECOVERY_ATTEMPTS = 3


class TunnelStartupError(RuntimeError):
    """Raised when cloudflared fails to start or fails to produce a public URL."""


class CloudflareQuickTunnelProvider(TunnelProvider):
    """Manages a local cloudflared Quick Tunnel process without shell=True."""

    provider_id = "cloudflare_quick"
    display_name = "Cloudflare Quick Tunnel (TryCloudflare)"
    is_temporary = True

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._proc: subprocess.Popen[str] | None = None
        self._public_url: str | None = None
        self._status: str = "stopped"
        self._last_error: str | None = None
        self._started_monotonic: float | None = None
        self._upstream_url: str | None = None
        self._auto_recover: bool = True
        self._recovery_attempts: int = 0
        self._manual_stop: bool = False
        self._logs: deque[str] = deque(maxlen=500)
        self._reader_thread: threading.Thread | None = None
        self._monitor_thread: threading.Thread | None = None

    def set_auto_recover(self, enabled: bool) -> None:
        with self._lock:
            self._auto_recover = enabled

    def _resolve_executable(self) -> str | None:
        exe = shutil.which("cloudflared")
        if exe:
            return exe
        if os.name == "nt":
            candidates = [
                Path("C:/Program Files (x86)/cloudflared/cloudflared.exe"),
                Path("C:/Program Files/cloudflared/cloudflared.exe"),
                Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft" / "WinGet" / "Links" / "cloudflared.exe",
            ]
            for c in candidates:
                if c.is_file():
                    return str(c)
        return None

    def check_binary(self) -> BinaryCheckResult:
        exe = self._resolve_executable()
        install_cmd = "winget install --id Cloudflare.cloudflared"
        if not exe:
            return BinaryCheckResult(
                installed=False,
                version=None,
                executable_path=None,
                install_command=install_cmd,
                guidance=(
                    "cloudflared is not installed. Run 'winget install --id Cloudflare.cloudflared' "
                    "in PowerShell (or download from Cloudflare's official GitHub releases), then restart or re-check."
                ),
            )
        version: str | None = None
        try:
            proc = subprocess.run(
                [exe, "--version"],
                capture_output=True,
                text=True,
                timeout=5.0,
                shell=False,
            )
            if proc.returncode == 0:
                version = (proc.stdout or proc.stderr).strip().splitlines()[0]
        except Exception:
            pass
        return BinaryCheckResult(
            installed=True,
            version=version,
            executable_path=exe,
            install_command=install_cmd,
            guidance=None,
        )

    def _append_log(self, line: str) -> None:
        cleaned = line.rstrip("\r\n")
        if not cleaned:
            return
        self._logs.append(cleaned)
        match = _TRYCLOUDFLARE_RE.search(cleaned)
        if match:
            self._public_url = match.group(0)

    def _read_output_loop(self, proc: subprocess.Popen[str]) -> None:
        assert proc.stdout is not None
        try:
            for line in iter(proc.stdout.readline, ""):
                if not line:
                    break
                with self._lock:
                    self._append_log(line)
        except Exception:
            pass

    def _monitor_loop(self) -> None:
        while True:
            time.sleep(3.0)
            with self._lock:
                proc = self._proc
                if proc is None or self._manual_stop:
                    return
                rc = proc.poll()
                if rc is None:
                    continue

                # Unexpected process termination
                self._append_log(f"[system] cloudflared exited unexpectedly (code {rc}).")
                if not self._auto_recover or self._recovery_attempts >= MAX_RECOVERY_ATTEMPTS:
                    self._status = "error"
                    self._last_error = f"cloudflared exited unexpectedly (code {rc})."
                    self._proc = None
                    return

                self._recovery_attempts += 1
                attempt = self._recovery_attempts
                upstream = self._upstream_url
                self._status = "recovering"
                self._append_log(f"[system] Attempting bounded recovery ({attempt}/{MAX_RECOVERY_ATTEMPTS})...")

            if upstream:
                try:
                    self._launch_process(upstream)
                except Exception as exc:
                    with self._lock:
                        self._status = "error"
                        self._last_error = f"Recovery failed: {exc}"
                    return

    def _launch_process(self, upstream_url: str) -> str:
        bin_info = self.check_binary()
        if not bin_info.installed or not bin_info.executable_path:
            raise TunnelStartupError(bin_info.guidance or "cloudflared is not installed.")

        with self._lock:
            self._public_url = None
            self._last_error = None
            self._status = "starting"
            self._upstream_url = upstream_url
            self._manual_stop = False
            self._append_log(f"[system] Starting cloudflared Quick Tunnel -> {upstream_url}")

            proc = subprocess.Popen(
                [
                    bin_info.executable_path,
                    "tunnel",
                    "--no-autoupdate",
                    "--url",
                    upstream_url,
                ],
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
                shell=False,
            )
            self._proc = proc
            self._started_monotonic = time.monotonic()

            self._reader_thread = threading.Thread(
                target=self._read_output_loop,
                args=(proc,),
                daemon=True,
            )
            self._reader_thread.start()

        # Wait up to 25s for a valid *.trycloudflare.com URL
        deadline = time.monotonic() + 25.0
        found_url: str | None = None
        while time.monotonic() < deadline:
            with self._lock:
                if self._public_url:
                    found_url = self._public_url
                    break
                if proc.poll() is not None:
                    err = f"cloudflared exited early with code {proc.returncode}."
                    self._status = "error"
                    self._last_error = err
                    raise TunnelStartupError(err)
            time.sleep(0.3)

        if not found_url:
            self.stop()
            with self._lock:
                self._status = "error"
                self._last_error = "Timed out waiting for Cloudflare Quick Tunnel URL."
            raise TunnelStartupError("Timed out waiting for Cloudflare Quick Tunnel URL.")

        # Wait up to 15s for Cloudflare edge DNS + HTTP reachability before reporting active
        self._append_log(f"[system] Verifying DNS & public reachability for {found_url}...")
        ready_deadline = time.monotonic() + 15.0
        while time.monotonic() < ready_deadline:
            if proc.poll() is not None:
                break
            try:
                resp = httpx.get(found_url, timeout=3.0, follow_redirects=True)
                if resp.status_code < 502:
                    break
            except Exception:
                pass
            time.sleep(1.0)

        with self._lock:
            self._status = "active"
            self._append_log(f"[system] Public HTTPS URL ready: {found_url}")
            return found_url

    def start(self, upstream_url: str) -> TunnelStatus:
        with self._lock:
            if self._proc and self._proc.poll() is None and self._public_url:
                return self._snapshot_locked()
            self._recovery_attempts = 0

        self._launch_process(upstream_url)

        with self._lock:
            if self._monitor_thread is None or not self._monitor_thread.is_alive():
                self._monitor_thread = threading.Thread(target=self._monitor_loop, daemon=True)
                self._monitor_thread.start()
            return self._snapshot_locked()

    def stop(self) -> TunnelStatus:
        with self._lock:
            self._manual_stop = True
            proc = self._proc
            self._proc = None
            if proc and proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=5.0)
                except subprocess.TimeoutExpired:
                    proc.kill()
                self._append_log("[system] Tunnel stopped by user.")
            self._status = "stopped"
            self._public_url = None
            self._started_monotonic = None
            return self._snapshot_locked()

    def restart(self, upstream_url: str) -> TunnelStatus:
        self.stop()
        return self.start(upstream_url)

    def get_public_url(self) -> str | None:
        with self._lock:
            return self._public_url

    def get_logs(self, limit: int = 200) -> list[str]:
        with self._lock:
            items = list(self._logs)
        return items[-max(1, min(limit, 500)) :]

    def health_check(self) -> bool:
        with self._lock:
            proc = self._proc
            url = self._public_url
        if not proc or proc.poll() is not None or not url:
            return False
        try:
            resp = httpx.get(url, timeout=5.0, follow_redirects=True)
            return resp.status_code < 502
        except Exception:
            return False

    def _snapshot_locked(self) -> TunnelStatus:
        proc = self._proc
        alive = proc is not None and proc.poll() is None
        uptime = (time.monotonic() - self._started_monotonic) if (alive and self._started_monotonic) else 0.0
        return TunnelStatus(
            provider=self.provider_id,
            status=self._status if alive or self._status in ("stopped", "error", "recovering") else "stopped",
            public_url=self._public_url if alive else None,
            pid=proc.pid if alive and proc else None,
            uptime_seconds=round(uptime, 1),
            recovery_attempts=self._recovery_attempts,
            auto_recover=self._auto_recover,
            last_error=self._last_error,
            healthy=alive and self._public_url is not None,
        )

    def get_status(self) -> TunnelStatus:
        with self._lock:
            return self._snapshot_locked()


_singleton_provider: CloudflareQuickTunnelProvider | None = None


def get_cloudflare_provider() -> CloudflareQuickTunnelProvider:
    global _singleton_provider
    if _singleton_provider is None:
        _singleton_provider = CloudflareQuickTunnelProvider()
    return _singleton_provider

