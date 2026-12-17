"""Centralized dependency registry for CAMPUS CLOUD Desktop."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class DependencySpec:
    id: str
    name: str
    description: str
    category: str  # "host" | "runtime" | "container" | "tooling"
    mandatory: bool
    min_version: str
    install_method: str  # "builtin" | "wsl" | "winget" | "manual"
    official_url: str
    winget_id: str | None = None
    requires_admin: bool = False
    restart_required: bool = False
    depends_on: tuple[str, ...] = field(default_factory=tuple)
    order: int = 100


DEPENDENCY_REGISTRY: tuple[DependencySpec, ...] = (
    DependencySpec(
        id="windows_host",
        name="Windows 64-bit Host & Storage",
        description="Windows 10/11 64-bit OS, writable local data directory, and sufficient free disk space.",
        category="host",
        mandatory=True,
        min_version="10.0.19041",
        install_method="manual",
        official_url="https://learn.microsoft.com/en-us/windows/release-health/",
        order=10,
    ),
    DependencySpec(
        id="core_agent",
        name="Core Agent & Local Storage",
        description="Python 3.11+ runtime, SQLite metadata database, and local workspace directories.",
        category="runtime",
        mandatory=True,
        min_version="3.11.0",
        install_method="builtin",
        official_url="https://www.python.org/downloads/",
        depends_on=("windows_host",),
        order=20,
    ),
    DependencySpec(
        id="wsl2",
        name="WSL2 Virtualization",
        description="Windows Subsystem for Linux 2 required for local Linux container execution.",
        category="container",
        mandatory=True,
        min_version="2.0.0",
        install_method="wsl",
        official_url="https://learn.microsoft.com/en-us/windows/wsl/install",
        requires_admin=True,
        restart_required=True,
        depends_on=("windows_host",),
        order=30,
    ),
    DependencySpec(
        id="container_engine",
        name="Container Engine (Docker / WSL2)",
        description="Docker Engine CLI and running daemon capable of starting isolated containers.",
        category="container",
        mandatory=True,
        min_version="20.10.0",
        install_method="winget",
        winget_id="Docker.DockerDesktop",
        official_url="https://docs.docker.com/desktop/setup/install/windows-install/",
        requires_admin=True,
        restart_required=True,
        depends_on=("wsl2",),
        order=40,
    ),
    DependencySpec(
        id="git",
        name="Git CLI",
        description="Required for cloning GitHub repositories and Studio Source Control.",
        category="tooling",
        mandatory=False,
        min_version="2.30.0",
        install_method="winget",
        winget_id="Git.Git",
        official_url="https://git-scm.com/downloads/win",
        order=50,
    ),
    DependencySpec(
        id="nodejs",
        name="Node.js & npm",
        description="Required for running local Node.js, React, and Vite projects in Studio.",
        category="tooling",
        mandatory=False,
        min_version="18.0.0",
        install_method="winget",
        winget_id="OpenJS.NodeJS.LTS",
        official_url="https://nodejs.org/en/download",
        order=60,
    ),
    DependencySpec(
        id="cloudflared",
        name="Cloudflare Tunnel CLI",
        description="Enables zero-rupee temporary public HTTPS URLs (*.trycloudflare.com).",
        category="tooling",
        mandatory=False,
        min_version="2024.1.0",
        install_method="winget",
        winget_id="Cloudflare.cloudflared",
        official_url="https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/",
        order=70,
    ),
    DependencySpec(
        id="java_jdk",
        name="Java JDK",
        description="Optional compiler and runtime for Java projects in Studio.",
        category="tooling",
        mandatory=False,
        min_version="17.0.0",
        install_method="winget",
        winget_id="EclipseAdoptium.Temurin.21.JDK",
        official_url="https://adoptium.net/",
        order=80,
    ),
    DependencySpec(
        id="c_cpp_compiler",
        name="GCC / G++ Compiler",
        description="Optional C and C++ toolchain for native compilation in Studio.",
        category="tooling",
        mandatory=False,
        min_version="10.0.0",
        install_method="winget",
        winget_id="BrechtSanders.WinLibs.POSIX.UCRT",
        official_url="https://winlibs.com/",
        order=90,
    ),
)

REGISTRY_BY_ID: dict[str, DependencySpec] = {spec.id: spec for spec in DEPENDENCY_REGISTRY}

