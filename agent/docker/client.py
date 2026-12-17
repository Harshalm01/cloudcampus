"""Safe Docker Engine adapter for Windows 11 + WSL2.

Uses argument-array subprocess invocations (shell=False) with strict container
identifier validation so untrusted input can never inject shell commands.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
from dataclasses import dataclass

_CONTAINER_ID_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$")


class DockerUnavailableError(RuntimeError):
    """Raised when Docker CLI is missing or the Docker daemon is not running."""

    def __init__(self, message: str, hint: str | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.hint = hint or (
            "Install Docker Desktop for Windows with WSL2 backend and ensure it is running."
        )


class DockerCommandError(RuntimeError):
    """Raised when a Docker command fails for an operational reason."""


@dataclass(frozen=True)
class ContainerInfo:
    id: str
    name: str
    image: str
    state: str
    status: str
    ports: str
    managed: bool
    created_at: str


def validate_container_id(container_id: str) -> str:
    if not _CONTAINER_ID_RE.match(container_id):
        raise ValueError(f"Invalid container identifier: {container_id!r}")
    return container_id


class DockerClient:
    """Wrapper around the local Docker Engine CLI."""

    def __init__(self, timeout_seconds: float = 10.0) -> None:
        self.timeout_seconds = timeout_seconds

    def _docker_bin(self) -> str:
        path = shutil.which("docker")
        if not path:
            raise DockerUnavailableError(
                "Docker CLI is not installed on this machine.",
                hint="Enable WSL2 ('wsl --install') and install Docker Desktop for Windows.",
            )
        return path

    def _run(self, args: list[str], timeout: float | None = None) -> str:
        docker_bin = self._docker_bin()
        try:
            proc = subprocess.run(
                [docker_bin, *args],
                capture_output=True,
                text=True,
                timeout=timeout or self.timeout_seconds,
                shell=False,
            )
        except subprocess.TimeoutExpired as exc:
            raise DockerCommandError(f"Docker command timed out: {' '.join(args)}") from exc
        except OSError as exc:
            raise DockerUnavailableError(f"Failed to execute Docker CLI: {exc}") from exc

        if proc.returncode != 0:
            err = (proc.stderr or proc.stdout or "").strip()
            lowered = err.lower()
            if (
                "cannot connect to the docker daemon" in lowered
                or "is the docker daemon running" in lowered
                or "error during connect" in lowered
                or "pipe/docker_engine" in lowered
            ):
                raise DockerUnavailableError(
                    "Docker Engine daemon is not running.",
                    hint="Start Docker Desktop or your WSL2 Docker service, then retry.",
                )
            raise DockerCommandError(err or f"Docker exited with status {proc.returncode}")

        return proc.stdout

    def is_available(self) -> bool:
        try:
            self._run(["info", "--format", "{{.ServerVersion}}"], timeout=3.0)
            return True
        except (DockerUnavailableError, DockerCommandError):
            return False

    def list_containers(self, include_stopped: bool = True) -> list[ContainerInfo]:
        args = ["ps", "--format", "{{json .}}", "--no-trunc"]
        if include_stopped:
            args.insert(1, "-a")
        output = self._run(args)
        containers: list[ContainerInfo] = []
        for line in output.splitlines():
            line = line.strip()
            if not line:
                continue
            raw = json.loads(line)
            labels = raw.get("Labels", "") or ""
            managed = "campuscloud.managed=true" in labels
            containers.append(
                ContainerInfo(
                    id=str(raw.get("ID", ""))[:12],
                    name=str(raw.get("Names", "")).lstrip("/"),
                    image=str(raw.get("Image", "")),
                    state=str(raw.get("State", "unknown")),
                    status=str(raw.get("Status", "")),
                    ports=str(raw.get("Ports", "")),
                    managed=managed,
                    created_at=str(raw.get("CreatedAt", "")),
                )
            )
        return containers

    def start_container(self, container_id: str) -> None:
        cid = validate_container_id(container_id)
        self._run(["start", cid], timeout=20.0)

    def stop_container(self, container_id: str) -> None:
        cid = validate_container_id(container_id)
        self._run(["stop", cid], timeout=25.0)

    def restart_container(self, container_id: str) -> None:
        cid = validate_container_id(container_id)
        self._run(["restart", cid], timeout=30.0)

    def get_logs(self, container_id: str, tail: int = 200) -> list[str]:
        cid = validate_container_id(container_id)
        clamped_tail = max(1, min(tail, 2000))
        output = self._run(["logs", "--tail", str(clamped_tail), "--timestamps", cid], timeout=10.0)
        return output.splitlines()

    def get_stats(self) -> list[dict]:
        output = self._run(["stats", "--no-stream", "--format", "{{json .}}"], timeout=10.0)
        stats: list[dict] = []
        for line in output.splitlines():
            line = line.strip()
            if not line:
                continue
            raw = json.loads(line)
            stats.append(
                {
                    "id": str(raw.get("ID", ""))[:12],
                    "name": str(raw.get("Name", "")).lstrip("/"),
                    "cpu_percent": str(raw.get("CPUPerc", "0.00%")),
                    "memory_usage": str(raw.get("MemUsage", "0B / 0B")),
                    "memory_percent": str(raw.get("MemPerc", "0.00%")),
                    "net_io": str(raw.get("NetIO", "0B / 0B")),
                    "block_io": str(raw.get("BlockIO", "0B / 0B")),
                    "pids": str(raw.get("PIDs", "0")),
                }
            )
        return stats

    def stop_all_managed(self) -> list[str]:
        """Stop all running containers labeled with campuscloud.managed=true."""
        containers = self.list_containers(include_stopped=False)
        stopped: list[str] = []
        for c in containers:
            if c.managed:
                self.stop_container(c.id)
                stopped.append(c.id)
        return stopped

