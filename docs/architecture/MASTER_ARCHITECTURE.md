# CAMPUS CLOUD — Master Architecture

**Tagline:** Your PC. Your Cloud. Your Infrastructure.

## 1. Architectural Principles

1. **Local-First & Zero External Cost:** Everything runs on the user's machine (`127.0.0.1`). No paid APIs, no mandatory internet relay, no remote control plane.
2. **Decoupled Control Plane & UI:** The Python/FastAPI Core Agent runs independently of the Tauri 2 desktop application. Closing the desktop app never stops running containers, databases, or background monitoring.
3. **Five-Layer Separation:** Clear boundaries between presentation, core orchestration, Docker/infrastructure execution, local networking, and resource intelligence.
4. **Least-Privilege Execution:** Imported user repositories are built and run inside isolated Docker containers with resource limits, non-root users where practical, and zero access to the host Docker socket.
5. **Windows 11 + WSL2 Primary Target:** Engineered for Windows 11 with Docker Engine running via WSL2, while keeping OS-specific adapters (`agent/system/`) abstract enough for future Linux and macOS support.

## 2. Five-Layer System Architecture

```
+-----------------------------------------------------------------------+
| Layer 1: Presentation Layer                                           |
| - Tauri 2 Desktop App (apps/desktop)                                  |
| - Local Web Dashboard served at http://127.0.0.1:4310 (web-dashboard) |
| - Shared React + TypeScript + Tailwind Design System                  |
+-----------------------------------+-----------------------------------+
                                    | HTTP / REST + WebSocket / SSE
                                    v (127.0.0.1:4310 + Auth Token)
+-----------------------------------------------------------------------+
| Layer 2: Core Control Engine (core/)                                  |
| - FastAPI Routers, Auth & Session Guard, Pydantic Validation          |
| - SQLAlchemy + SQLite Metadata Store (Alembic Migrations)             |
| - Project Registry, Deployment Orchestrator, Backup & Audit Services  |
+-----------------------------------+-----------------------------------+
                                    | Internal Service Interfaces
                                    v
+-----------------------------------------------------------------------+
| Layer 3: Infrastructure Engine (agent/ & engines/)                    |
| - Docker Engine Client (via WSL2 named pipe / unix socket)            |
| - Build Engine (BuildKit), Deployment Engine, Database Engine (PG)    |
| - Storage Engine (local FS + persistent volumes)                      |
+-----------------------------------+-----------------------------------+
                                    | Container Network & Reverse Proxy
                                    v
+-----------------------------------------------------------------------+
| Layer 4: Networking Engine (engines/routing-engine/ & Caddy)          |
| - Dynamic Port Allocation (127.0.0.1:10000-19999)                     |
| - Caddy Local Reverse Proxy (project.localhost / LAN routing)         |
| - Optional Local HTTPS (Caddy internal CA)                            |
+-----------------------------------------------------------------------+
| Layer 5: Monitoring & Resource Intelligence (agent/metrics/)          |
| - Host CPU, RAM, Disk, Network sampling (psutil)                      |
| - Container stats & health checks                                     |
| - Dynamic resource budgeting & pre-deploy capacity warnings           |
+-----------------------------------------------------------------------+
```

## 3. Process & Lifecycle Model

1. **Core Agent (`campuscloud-agent`)**: Runs as a background process on `127.0.0.1:4310` (configurable for LAN access when explicitly enabled by the user).
2. **Desktop App (`apps/desktop`)**: Tauri 2 shell loading the React UI. On startup, it checks if the Core Agent is alive on `127.0.0.1:4310`; if not, it can spawn the Core Agent process or prompt the user. On window close, the Core Agent stays running.
3. **Recovery**: On Core Agent startup, it reconciles SQLite state (`deployments`, `databases`, `services`) against live Docker container states via `agent/docker/`.

## 4. Local Data Directory Layout

User data is strictly separated from platform binaries and temporary build caches:

```
%LOCALAPPDATA%\CampusCloud\          (configurable via CAMPUSCLOUD_DATA_DIR)
├── config\
│   └── agent.json                   # Agent port, auth secret hash, resource policy
├── db\
│   └── campuscloud.db               # SQLite metadata database
├── projects\                        # Imported/cloned project source directories
├── volumes\                         # Persistent Docker bind-mount / volume data
├── backups\                         # Local configuration, DB dumps, metadata snapshots
├── logs\
│   ├── agent\                       # Core Agent & audit logs
│   └── builds\                      # Per-deployment build logs
└── certs\                           # Local Caddy CA / TLS certificates (Phase 5)
```

