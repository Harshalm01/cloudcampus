# CAMPUS CLOUD — Development Roadmap

## Phase 1 — Foundation (Next Milestone)
- Initialize Python Core Agent (`core/` + `agent/system/` + `agent/metrics/`) with FastAPI, SQLAlchemy, SQLite + Alembic.
- Initialize React + TypeScript + Vite + Tailwind design system (`apps/web-dashboard` + shared UI).
- Initialize Tauri 2 desktop shell (`apps/desktop`) once Rust/Cargo is installed.
- Implement local auth setup/login, system hardware detection, live CPU/RAM/Disk metrics, and basic dashboard.
- **Deliverable:** Working desktop & web dashboard connected to the independent local Core Agent.

## Phase 2 — Infrastructure Integration
- Integrate Docker Engine via WSL2 (`agent/docker/`).
- Detect Docker availability with actionable Windows 11/WSL2 guidance when unavailable.
- List, start, stop, restart containers; stream container logs; monitor per-container CPU/RAM.
- Implement dynamic resource budgeting and Stop-All-Apps control.

## Phase 3 — Deployment Engine
- Local folder import and GitHub repo cloning via local `git`.
- Project type auto-detection (Static, React, Vite, Node.js, Express, Python, FastAPI).
- BuildKit image builds, dynamic port assignment, container launch with resource limits.
- Health-check verification before marking deployment successful; build/runtime logs & history.

## Phase 4 — Database & Storage
- Provision local PostgreSQL containers with encrypted credentials and persistent volumes.
- Storage usage breakdown and local backup/restore for metadata, project configs, and DB dumps.

## Phase 5 — Networking
- Caddy local reverse proxy (`<project>.localhost`), LAN access with strict auth, optional local HTTPS.

## Phase 6 — Polish & Release
- Full motion polish, accessibility audit, 60 FPS performance verification, security tests, Windows 11 installer & recovery hardening.

