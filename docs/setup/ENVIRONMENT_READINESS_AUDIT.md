# CAMPUS CLOUD — Environment Readiness & Smart Setup Audit (Phase 0)

## 1. Existing Architecture & Integration Points
- **Container Engine (`agent/docker/client.py`):** Uses `DockerClient` with `shell=False` argument-array subprocess invocations (`docker` CLI). Must be reused, never replaced.
- **Core Agent (`core/config.py`, `core/api/app.py`):** FastAPI server on `127.0.0.1:4310`, storing SQLite DB and data in `%LOCALAPPDATA%\CampusCloud`.
- **Desktop Shell (`apps/web-dashboard/src/desktop/DesktopShell.tsx`):** Checks `api.health()` + `api.authStatus()`, renders `AuthGate`, and then unlocks the Desktop OS dashboard.
- **Settings (`apps/web-dashboard/src/components/SettingsView.tsx`):** Manages Performance Mode and Resource Budgeting; will host the **Environment & Dependencies** section.

## 2. Dependency Inventory

| ID | Name | Mandatory | Min Version | Detection | Install Method |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `windows_host` | Windows 64-bit Host & Disk | Yes | Win10 19041 / Win11 | `platform`, `shutil.disk_usage`, write probe, pending reboot registry check | Guided / system check |
| `core_agent` | Core Agent & Storage | Yes | Python 3.11 | `sys.version_info`, `Settings.ensure_directories()`, SQLite probe | Built-in |
| `wsl2` | WSL2 Virtualization | Yes (for Docker WSL2) | WSL 2.0 | `wsl.exe --version` / `wsl.exe --status` | `wsl --install --no-distribution` (Admin, may require restart) |
| `container_engine` | Container Engine (Docker) | Yes | 20.10 | `DockerClient.is_available()` + `docker version` + container execution check | `winget install --id Docker.DockerDesktop` |
| `git` | Git CLI | Optional | 2.30 | `git --version` | `winget install --id Git.Git` |
| `nodejs` | Node.js & npm | Optional | 18.0 | `node --version` & `npm --version` | `winget install --id OpenJS.NodeJS.LTS` |
| `cloudflared` | Cloudflare Tunnel CLI | Optional | 2024.1 | `cloudflared --version` | `winget install --id Cloudflare.cloudflared` |
| `java_jdk` | Java JDK | Optional | 17 | `javac -version` | `winget install --id EclipseAdoptium.Temurin.21.JDK` |
| `c_cpp_compiler` | GCC / G++ Compiler | Optional | 10.0 | `gcc --version` | `winget install --id BrechtSanders.WinLibs.POSIX.UCRT` |

## 3. Implementation Plan (Phases 1–9)
1. **Registry & Detector (`core/setup/registry.py`, `core/setup/detector.py`):** Structured dependency metadata, version comparison, Windows host/disk/virtualization/reboot checks, and real container engine health + test-container check.
2. **State Persistence & Allowlisted Installer (`core/setup/state.py`, `core/setup/installer.py`):** Persists setup readiness & restart-resume progress in `%LOCALAPPDATA%\CampusCloud\setup_state.json`. Executes only allowlisted commands (`winget`, `wsl`, Docker Desktop start) with live log streaming, exit code capture, and post-install verification.
3. **API Routes (`core/api/routes_setup.py`):** Endpoints for readiness scan, dependency plan, single/all install, live job status/logs, skip optional, and reset/repair.
4. **First-Launch Gate & Setup UI (`apps/web-dashboard/src/desktop/SetupWizard.tsx`, `DesktopShell.tsx`, `SettingsView.tsx`):** Gates the Desktop OS until mandatory checks pass; adds **Environment & Dependencies** to Settings.
5. **Testing (`tests/unit/test_setup_engine.py`):** Covers all 16 required scenarios.

