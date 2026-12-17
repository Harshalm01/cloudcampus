"""BuildKit image builder, hardened container runner, and health-check verifier."""

from __future__ import annotations

import os
import shutil
import socket
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.auth.secrets import decrypt_secret
from core.database.models import BuildLog, Deployment, EnvironmentVar, Project
from core.database.session import get_session_factory
from engines.loader import load_engine_module


def allocate_port(db: Session, start: int = 10000, end: int = 19999) -> int:
    used_ports = {
        p for p in db.scalars(select(Project.assigned_port).where(Project.assigned_port.is_not(None))).all()
        if p is not None
    }
    for port in range(start, end + 1):
        if port in used_ports:
            continue
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            try:
                sock.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    raise RuntimeError("No free local ports available in 10000-19999.")


def _append_log(db: Session, deployment_id: str, stream: str, message: str) -> None:
    if not message:
        return
    db.add(BuildLog(deployment_id=deployment_id, stream=stream, message=message[:4000]))
    db.commit()


def _verify_http_health(port: int, timeout_seconds: float = 15.0) -> tuple[bool, str]:
    deadline = time.monotonic() + timeout_seconds
    url = f"http://127.0.0.1:{port}/"
    last_err = "Connection refused"
    while time.monotonic() < deadline:
        try:
            resp = httpx.get(url, timeout=2.0, follow_redirects=True)
            if resp.status_code < 500:
                return True, f"HTTP {resp.status_code} OK on {url}"
            last_err = f"HTTP {resp.status_code}"
        except Exception as exc:
            last_err = str(exc)
        time.sleep(0.75)
    return False, last_err


def run_deployment_pipeline(project_id: str, deployment_id: str) -> None:
    """Execute Docker build, hardened container start, and health check."""
    session_factory = get_session_factory()
    db = session_factory()
    t0 = time.monotonic()

    try:
        project = db.get(Project, project_id)
        deployment = db.get(Deployment, deployment_id)
        if not project or not deployment:
            return

        docker_bin = shutil.which("docker")
        if not docker_bin:
            raise RuntimeError("Docker CLI is not installed on this machine.")

        project_dir = Path(project.source_path)
        if not project_dir.is_dir():
            raise RuntimeError(f"Project source directory missing: {project_dir}")

        deployment.status = "building"
        project.status = "building"
        db.commit()

        _append_log(db, deployment.id, "system", f"Starting build for {project.name} ({project.detected_framework})")

        dockerfile_path = project_dir / "Dockerfile"
        is_auto = dockerfile_path.is_file() and dockerfile_path.read_text(encoding="utf-8", errors="ignore").startswith("# CAMPUSCLOUD-AUTO")
        if not dockerfile_path.is_file() or is_auto or (
            # Upgrade legacy auto-generated Vite/React Dockerfiles without --legacy-peer-deps
            dockerfile_path.is_file()
            and "nginxinc/nginx-unprivileged:alpine" in dockerfile_path.read_text(encoding="utf-8", errors="ignore")
            and "--legacy-peer-deps" not in dockerfile_path.read_text(encoding="utf-8", errors="ignore")
        ):
            gen_mod = load_engine_module("build-engine", "dockerfile_gen")
            dockerfile_content = gen_mod.generate_dockerfile(project.detected_framework, project_dir)
            dockerfile_path.write_text(dockerfile_content, encoding="utf-8")
            _append_log(db, deployment.id, "system", "Generated hardened non-root Dockerfile.")

        build_env = {**os.environ, "DOCKER_BUILDKIT": "1"}
        build_proc = subprocess.run(
            [docker_bin, "build", "--progress=plain", "-t", deployment.image_tag, "."],
            cwd=str(project_dir),
            env=build_env,
            capture_output=True,
            text=True,
            timeout=600,
            shell=False,
        )
        for line in (build_proc.stdout or "").splitlines():
            _append_log(db, deployment.id, "stdout", line)
        for line in (build_proc.stderr or "").splitlines():
            _append_log(db, deployment.id, "stderr", line)

        if build_proc.returncode != 0:
            raise RuntimeError(f"Docker build failed with exit code {build_proc.returncode}.")

        deployment.status = "starting"
        db.commit()

        container_name = f"cc-{project.slug}"
        subprocess.run(
            [docker_bin, "rm", "-f", container_name],
            capture_output=True,
            text=True,
            timeout=20,
            shell=False,
        )

        port = project.assigned_port or allocate_port(db)
        project.assigned_port = port
        db.commit()

        run_args = [
            docker_bin,
            "run",
            "-d",
            "--name",
            container_name,
            "--label",
            "campuscloud.managed=true",
            "--label",
            f"campuscloud.project={project.slug}",
            "--security-opt",
            "no-new-privileges:true",
            "--cap-drop",
            "ALL",
            "--cpus",
            "1.0",
            "--memory",
            "512m",
            "--pids-limit",
            "128",
            "-p",
            f"127.0.0.1:{port}:8080",
        ]

        env_rows = db.scalars(select(EnvironmentVar).where(EnvironmentVar.project_id == project.id)).all()
        for row in env_rows:
            val = decrypt_secret(row.value_encrypted)
            run_args.extend(["-e", f"{row.key}={val}"])

        run_args.append(deployment.image_tag)

        run_proc = subprocess.run(
            run_args,
            capture_output=True,
            text=True,
            timeout=30,
            shell=False,
        )
        if run_proc.returncode != 0:
            raise RuntimeError(f"Container start failed: {(run_proc.stderr or run_proc.stdout).strip()}")

        cid = run_proc.stdout.strip()[:12]
        deployment.container_id = cid
        project.container_id = cid
        db.commit()
        _append_log(db, deployment.id, "system", f"Container {container_name} ({cid}) started on 127.0.0.1:{port}. Verifying health...")

        healthy, health_msg = _verify_http_health(port)
        if not healthy:
            logs_proc = subprocess.run(
                [docker_bin, "logs", "--tail", "40", cid],
                capture_output=True,
                text=True,
                timeout=10,
                shell=False,
            )
            for line in (logs_proc.stdout + "\n" + logs_proc.stderr).splitlines():
                if line.strip():
                    _append_log(db, deployment.id, "stderr", line)
            raise RuntimeError(f"Health check failed: {health_msg}")

        _append_log(db, deployment.id, "system", f"Health check passed: {health_msg}")
        deployment.status = "healthy"
        deployment.health_check_passed = True
        deployment.build_duration_ms = int((time.monotonic() - t0) * 1000)
        deployment.finished_at = datetime.now(timezone.utc)
        project.status = "running"
        db.commit()

    except Exception as exc:
        if deployment := db.get(Deployment, deployment_id):
            deployment.status = "failed"
            deployment.health_check_passed = False
            deployment.error_summary = str(exc)
            deployment.build_duration_ms = int((time.monotonic() - t0) * 1000)
            deployment.finished_at = datetime.now(timezone.utc)
            _append_log(db, deployment.id, "stderr", f"ERROR: {exc}")
        if project := db.get(Project, project_id):
            project.status = "failed"
        db.commit()
    finally:
        db.close()
