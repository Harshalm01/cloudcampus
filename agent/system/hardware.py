"""Real host hardware, OS, WSL2, and Docker availability detection."""

from __future__ import annotations

import os
import platform
import shutil
import subprocess
from dataclasses import dataclass

import psutil


@dataclass(frozen=True)
class PrerequisiteStatus:
    docker_installed: bool
    docker_running: bool
    docker_version: str | None
    wsl_installed: bool
    git_installed: bool
    git_version: str | None
    guidance: str | None


def _run_quick_cmd(args: list[str], timeout_sec: float = 3.0) -> tuple[bool, str]:
    try:
        proc = subprocess.run(
            args,
            capture_output=True,
            text=True,
            timeout=timeout_sec,
            shell=False,
        )
        output = (proc.stdout or proc.stderr or "").strip()
        return proc.returncode == 0, output
    except Exception as exc:
        return False, str(exc)


def check_prerequisites() -> PrerequisiteStatus:
    """Detect real local availability of Git, WSL2, and Docker Engine."""
    git_path = shutil.which("git")
    git_installed = git_path is not None
    git_version: str | None = None
    if git_installed:
        ok, out = _run_quick_cmd(["git", "--version"])
        if ok:
            git_version = out.splitlines()[0]

    wsl_installed = False
    if platform.system() == "Windows" and shutil.which("wsl"):
        ok, out = _run_quick_cmd(["wsl", "--status"])
        # wsl --status exits 0 when WSL2 is installed and configured
        wsl_installed = ok and "not installed" not in out.lower()

    docker_path = shutil.which("docker")
    docker_installed = docker_path is not None
    docker_running = False
    docker_version: str | None = None

    if docker_installed:
        ok_ver, ver_out = _run_quick_cmd(["docker", "--version"])
        if ok_ver:
            docker_version = ver_out.splitlines()[0]
        ok_info, _ = _run_quick_cmd(["docker", "info", "--format", "{{.ServerVersion}}"])
        docker_running = ok_info

    guidance: str | None = None
    if not docker_installed:
        guidance = (
            "Docker Engine is not installed. Install Docker Desktop for Windows with WSL2 backend "
            "(run 'wsl --install' in an elevated PowerShell first if WSL2 is not enabled)."
        )
    elif not docker_running:
        guidance = (
            "Docker CLI is installed, but the Docker daemon is not running. "
            "Start Docker Desktop or ensure the WSL2 Docker Engine service is active."
        )

    return PrerequisiteStatus(
        docker_installed=docker_installed,
        docker_running=docker_running,
        docker_version=docker_version,
        wsl_installed=wsl_installed,
        git_installed=git_installed,
        git_version=git_version,
        guidance=guidance,
    )


def get_hardware_profile() -> dict:
    """Collect real host CPU, RAM, disk, and OS hardware information."""
    vm = psutil.virtual_memory()
    cpu_freq = psutil.cpu_freq()
    root_drive = os.path.splitdrive(os.getcwd())[0] + "\\" if platform.system() == "Windows" else "/"
    disk = psutil.disk_usage(root_drive)

    prereqs = check_prerequisites()
    total_ram_gb = round(vm.total / (1024**3), 2)
    # Reserve at least 25% or 3 GB for Windows 11 + WSL2 host stability
    reserved_ram_gb = round(max(total_ram_gb * 0.25, 3.0), 2)
    allocatable_ram_gb = round(max(total_ram_gb - reserved_ram_gb, 1.0), 2)

    logical_cores = psutil.cpu_count(logical=True) or 1
    physical_cores = psutil.cpu_count(logical=False) or logical_cores

    return {
        "hostname": platform.node(),
        "os": {
            "system": platform.system(),
            "release": platform.release(),
            "version": platform.version(),
            "machine": platform.machine(),
        },
        "cpu": {
            "model": platform.processor() or "Unknown CPU",
            "physical_cores": physical_cores,
            "logical_cores": logical_cores,
            "max_freq_mhz": round(cpu_freq.max, 1) if cpu_freq and cpu_freq.max else None,
        },
        "memory": {
            "total_bytes": vm.total,
            "total_gb": total_ram_gb,
            "recommended_budget_gb": allocatable_ram_gb,
        },
        "disk": {
            "mount": root_drive,
            "total_bytes": disk.total,
            "free_bytes": disk.free,
            "total_gb": round(disk.total / (1024**3), 2),
            "free_gb": round(disk.free / (1024**3), 2),
        },
        "prerequisites": {
            "docker_installed": prereqs.docker_installed,
            "docker_running": prereqs.docker_running,
            "docker_version": prereqs.docker_version,
            "wsl_installed": prereqs.wsl_installed,
            "git_installed": prereqs.git_installed,
            "git_version": prereqs.git_version,
            "guidance": prereqs.guidance,
        },
    }

