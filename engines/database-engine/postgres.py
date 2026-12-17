"""Local PostgreSQL container provisioning, health check, backup, and restore."""

from __future__ import annotations

import hashlib
import shutil
import socket
import subprocess
import time
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from agent.docker.client import DockerUnavailableError
from core.database.models import DatabaseInstance


def allocate_db_port(db: Session, start: int = 15432, end: int = 15999) -> int:
    used = set(db.scalars(select(DatabaseInstance.port)).all())
    for port in range(start, end + 1):
        if port in used:
            continue
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            try:
                sock.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    raise RuntimeError("No free local ports available for PostgreSQL in 15432-15999.")


class PostgresEngine:
    """Manage local PostgreSQL 16 Alpine containers with persistent volumes."""

    def _docker_bin(self) -> str:
        path = shutil.which("docker")
        if not path:
            raise DockerUnavailableError("Docker CLI is not installed.")
        return path

    def _run(self, args: list[str], timeout: float = 60.0, stdin_data: str | None = None) -> str:
        docker_bin = self._docker_bin()
        proc = subprocess.run(
            [docker_bin, *args],
            input=stdin_data,
            capture_output=True,
            text=True,
            timeout=timeout,
            shell=False,
        )
        if proc.returncode != 0:
            err = (proc.stderr or proc.stdout or "").strip()
            if "cannot connect to the docker daemon" in err.lower() or "pipe/docker_engine" in err.lower():
                raise DockerUnavailableError("Docker Engine daemon is not running.")
            raise RuntimeError(err or f"Docker command failed ({proc.returncode})")
        return proc.stdout

    def provision(
        self,
        *,
        slug: str,
        port: int,
        username: str,
        password: str,
        db_name: str,
        volume_path: Path,
    ) -> str:
        volume_path.mkdir(parents=True, exist_ok=True)
        container_name = f"cc-db-{slug}"
        self._run(["rm", "-f", container_name], timeout=15.0) if False else None

        out = self._run(
            [
                "run",
                "-d",
                "--name",
                container_name,
                "--label",
                "campuscloud.managed=true",
                "--label",
                f"campuscloud.database={slug}",
                "--security-opt",
                "no-new-privileges:true",
                "--cpus",
                "1.0",
                "--memory",
                "512m",
                "-p",
                f"127.0.0.1:{port}:5432",
                "-e",
                f"POSTGRES_USER={username}",
                "-e",
                f"POSTGRES_PASSWORD={password}",
                "-e",
                f"POSTGRES_DB={db_name}",
                "-v",
                f"{volume_path.resolve()}:/var/lib/postgresql/data",
                "postgres:16-alpine",
            ],
            timeout=180.0,
        )
        cid = out.strip()[:12]

        # Wait briefly for pg_isready
        deadline = time.monotonic() + 20.0
        while time.monotonic() < deadline:
            try:
                self._run(["exec", cid, "pg_isready", "-U", username, "-d", db_name], timeout=5.0)
                return cid
            except Exception:
                time.sleep(1.0)
        return cid

    def start(self, container_id: str) -> None:
        self._run(["start", container_id], timeout=25.0)

    def stop(self, container_id: str) -> None:
        self._run(["stop", container_id], timeout=25.0)

    def delete(self, container_id: str, volume_path: Path | None = None) -> None:
        self._run(["rm", "-f", container_id], timeout=20.0)
        if volume_path and volume_path.is_dir():
            shutil.rmtree(volume_path, ignore_errors=True)

    def is_healthy(self, container_id: str, username: str, db_name: str) -> bool:
        try:
            self._run(["exec", container_id, "pg_isready", "-U", username, "-d", db_name], timeout=4.0)
            return True
        except Exception:
            return False

    def backup_sql(self, container_id: str, username: str, db_name: str, dest_file: Path) -> tuple[int, str]:
        dest_file.parent.mkdir(parents=True, exist_ok=True)
        sql_dump = self._run(
            ["exec", container_id, "pg_dump", "-U", username, "-d", db_name, "--clean", "--if-exists"],
            timeout=120.0,
        )
        dest_file.write_text(sql_dump, encoding="utf-8")
        raw_bytes = dest_file.read_bytes()
        sha = hashlib.sha256(raw_bytes).hexdigest()
        return len(raw_bytes), sha

    def restore_sql(self, container_id: str, username: str, db_name: str, src_file: Path) -> None:
        if not src_file.is_file():
            raise FileNotFoundError(f"Backup file missing: {src_file}")
        sql_data = src_file.read_text(encoding="utf-8")
        self._run(
            ["exec", "-i", container_id, "psql", "-U", username, "-d", db_name],
            timeout=120.0,
            stdin_data=sql_data,
        )

