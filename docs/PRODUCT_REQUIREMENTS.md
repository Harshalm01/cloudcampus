# CAMPUS CLOUD — Product Requirements Document (PRD)

## 1. Product Vision

Enable students and independent developers to turn their own Windows 11 PC into a self-hosted private cloud—deploying apps, provisioning PostgreSQL databases, managing persistent storage, and monitoring system health with zero cloud spend.

## 2. Target Users

- **Students** learning full-stack development, deployment, and databases without credit cards or cloud quotas.
- **Independent / Local-First Developers** who want a Railway/Vercel-like workflow running entirely on their own hardware.

## 3. Core Functional Modules

| Module | Phase | Key Capabilities |
| :--- | :--- | :--- |
| **A. Dashboard** | Phase 1–2 | Real-time CPU, RAM, Disk, running apps, total projects, containers, DB health, resource alerts. No hardcoded stats. |
| **B. Project Management** | Phase 1–3 | Create projects, import local folders, clone GitHub repos via local `git`, rename/delete, env vars, ports, history, logs. |
| **C. Deployment Engine** | Phase 3 | Auto-detect Static HTML/JS, React, Vite, Node.js, Express, Python, FastAPI. Build via Docker BuildKit, assign port, start container, verify health check before marking success. |
| **D. Application Management** | Phase 2–3 | Per-app detail view: status, local URL, port, container ID, CPU/RAM/disk usage, env vars, start/stop/restart/redeploy/rollback, logs. |
| **E. Database Management** | Phase 4 | Provision local PostgreSQL instances, start/stop/delete, encrypted credential storage, connection strings, persistent volumes, health, backup/restore. |
| **F. Storage Management** | Phase 4 | Project storage overview, persistent volumes, DB storage, backup directories, disk usage breakdown. |
| **G. Resource Management** | Phase 2 | Dynamic resource budgeting (never reserve 100% of host), per-container CPU/RAM limits, build concurrency limits, disk warnings, Stop-All-Apps emergency control. |
| **H. Monitoring** | Phase 1–2 | Sampled host & container metrics via `psutil` + Docker stats, SSE/WebSocket streaming to UI only when subscribers are connected. |
| **I. Logs & Terminal** | Phase 2–3 | Build logs, runtime container logs, system/error logs, search & filter, copyable errors. No unrestricted host shell exposed to containers. |
| **J. Backup & Restore** | Phase 4 | Local backups of project config, SQLite metadata, and PostgreSQL dumps; restore workflow and backup history. |

## 4. Non-Functional Requirements

- **Budget:** ₹0 external spend. 100% free and open-source stack.
- **UX Clarity:** Plain language, clear resource impact explanations before destructive or heavy actions, helpful empty/error states (e.g., actionable WSL2/Docker setup guidance if Docker is missing).
- **Performance:** 60 FPS UI, responsive desktop shell even during Docker builds, virtualized log viewers.
- **Security:** Single-owner local auth, encrypted secrets at rest, non-root containers where practical, no Docker socket exposure to user apps.

