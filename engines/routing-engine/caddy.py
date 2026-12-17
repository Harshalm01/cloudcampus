"""Local reverse proxy routing via Caddy (caddy:2-alpine) and LAN IP detection."""

from __future__ import annotations

import re
import shutil
import socket
import subprocess
from pathlib import Path

from agent.docker.client import DockerUnavailableError
from core.config import get_settings
from core.database.models import DomainRoute

_LOCAL_HOST_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.localhost$")
_CADDY_CONTAINER = "cc-caddy"
PUBLIC_GATEWAY_PORT = 8088


def validate_local_hostname(hostname: str) -> str:
    cleaned = hostname.strip().lower()
    if not _LOCAL_HOST_RE.match(cleaned):
        raise ValueError("Hostname must be a valid '<name>.localhost' domain (lowercase letters, digits, hyphens).")
    return cleaned


def detect_lan_ip() -> str:
    """Detect the host's primary non-loopback IPv4 LAN address."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                return ip
    except OSError:
        pass
    return "127.0.0.1"


def render_caddyfile(
    routes: list[DomainRoute],
    public_upstreams: list[tuple[str, int, bool]] | None = None,
) -> str:
    """Generate a Caddyfile for *.localhost routes and the :8088 Public Gateway."""
    blocks: list[str] = ["# CAMPUS CLOUD Local Reverse Proxy"]
    if not routes:
        blocks.append(
            ":80 {\n"
            '  respond "CAMPUS CLOUD Reverse Proxy Ready (no routes configured)" 200\n'
            "}"
        )
    else:
        for route in routes:
            scheme = "https" if route.tls_enabled else "http"
            tls_line = "  tls internal\n" if route.tls_enabled else ""
            blocks.append(
                f"{scheme}://{route.hostname} {{\n"
                f"{tls_line}"
                f"  reverse_proxy host.docker.internal:{route.target_port}\n"
                "}"
            )

    upstreams = public_upstreams or []
    if upstreams:
        root_entry = next((u for u in upstreams if u[2]), upstreams[0])
        sub_lines: list[str] = []
        for slug, port, _ in upstreams:
            sub_lines.append(
                f"  handle_path /apps/{slug}/* {{\n"
                f"    reverse_proxy host.docker.internal:{port}\n"
                "  }"
            )
        sub_lines.append(
            f"  handle {{\n"
            f"    reverse_proxy host.docker.internal:{root_entry[1]}\n"
            "  }"
        )
        blocks.append(f":{PUBLIC_GATEWAY_PORT} {{\n" + "\n".join(sub_lines) + "\n}")
    else:
        blocks.append(
            f":{PUBLIC_GATEWAY_PORT} {{\n"
            '  respond "CAMPUS CLOUD: Public Access is not enabled for any project" 404\n'
            "}"
        )

    return "\n\n".join(blocks) + "\n"


def write_caddyfile(
    routes: list[DomainRoute],
    public_upstreams: list[tuple[str, int, bool]] | None = None,
) -> tuple[Path, str]:
    settings = get_settings()
    caddyfile_path = settings.config_dir / "Caddyfile"
    content = render_caddyfile(routes, public_upstreams=public_upstreams)
    caddyfile_path.write_text(content, encoding="utf-8")
    return caddyfile_path, content


class CaddyRouter:
    """Manage the local Caddy reverse proxy container."""

    def _docker_bin(self) -> str:
        path = shutil.which("docker")
        if not path:
            raise DockerUnavailableError("Docker CLI is not installed.")
        return path

    def _run(self, args: list[str], timeout: float = 30.0) -> str:
        docker_bin = self._docker_bin()
        proc = subprocess.run(
            [docker_bin, *args],
            capture_output=True,
            text=True,
            timeout=timeout,
            shell=False,
        )
        if proc.returncode != 0:
            err = (proc.stderr or proc.stdout or "").strip()
            if "cannot connect to the docker daemon" in err.lower() or "pipe/docker_engine" in err.lower():
                raise DockerUnavailableError("Docker Engine daemon is not running.")
            raise RuntimeError(err or f"Caddy Docker command failed ({proc.returncode})")
        return proc.stdout

    def is_running(self) -> bool:
        try:
            out = self._run(
                ["ps", "--filter", f"name=^{_CADDY_CONTAINER}$", "--filter", "status=running", "--format", "{{.Names}}"],
                timeout=5.0,
            )
            return _CADDY_CONTAINER in out.splitlines()
        except Exception:
            return False

    def _has_gateway_port(self) -> bool:
        try:
            out = self._run(["port", _CADDY_CONTAINER, str(PUBLIC_GATEWAY_PORT)], timeout=5.0)
            return str(PUBLIC_GATEWAY_PORT) in out
        except Exception:
            return False

    def start_or_reload(
        self,
        routes: list[DomainRoute],
        public_upstreams: list[tuple[str, int, bool]] | None = None,
    ) -> Path:
        caddyfile_path, _ = write_caddyfile(routes, public_upstreams=public_upstreams)
        certs_dir = get_settings().data_dir / "certs"
        certs_dir.mkdir(parents=True, exist_ok=True)

        if self.is_running() and self._has_gateway_port():
            self._run(
                ["exec", _CADDY_CONTAINER, "caddy", "reload", "--config", "/etc/caddy/Caddyfile"],
                timeout=15.0,
            )
            return caddyfile_path

        subprocess.run(
            [self._docker_bin(), "rm", "-f", _CADDY_CONTAINER],
            capture_output=True,
            timeout=10.0,
            shell=False,
        )
        self._run(
            [
                "run",
                "-d",
                "--name",
                _CADDY_CONTAINER,
                "--label",
                "campuscloud.managed=true",
                "--add-host",
                "host.docker.internal:host-gateway",
                "-p",
                "127.0.0.1:80:80",
                "-p",
                "127.0.0.1:443:443",
                "-p",
                f"127.0.0.1:{PUBLIC_GATEWAY_PORT}:{PUBLIC_GATEWAY_PORT}",
                "-v",
                f"{caddyfile_path.resolve()}:/etc/caddy/Caddyfile:ro",
                "-v",
                f"{certs_dir.resolve()}:/data",
                "caddy:2-alpine",
            ],
            timeout=90.0,
        )
        return caddyfile_path

    def stop(self) -> None:
        if self.is_running():
            self._run(["stop", _CADDY_CONTAINER], timeout=20.0)

