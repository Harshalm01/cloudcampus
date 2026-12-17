# CAMPUS CLOUD STUDIO — Architecture

## 1. Integration with Existing CAMPUS CLOUD

Studio is an integrated coding, execution, debugging, and deployment workspace inside the existing CAMPUS CLOUD platform—**not** a separate application or duplicate infrastructure stack.

### Reused Core Services (Zero Duplication)
- **Authentication & Sessions:** `core/auth/service.py` (`get_current_user`, Argon2id + SHA-256 session tokens, `audit_logs`).
- **Projects & Deployment Engine:** `core/api/routes_projects.py`, `engines/build-engine/detector.py`, `engines/deployment-engine/deployer.py` (BuildKit builds, port allocation `10000–19999`, container health checks).
- **Database Engine:** `core/api/routes_databases.py`, `engines/database-engine/postgres.py` (PostgreSQL 16, encrypted credentials).
- **Networking & Public Access:** `engines/routing-engine/caddy.py`, `core/api/routes_public_access.py` (`*.localhost`, LAN, and Cloudflare Quick Tunnels).

## 2. Module Layout

### Backend (`core/studio/`)
- `workspace/`: Open local folders, open registered CAMPUS CLOUD projects, create from templates, track recent workspaces & mtimes.
- `files/`: Sandboxed directory tree listing, read/write (atomic temp-file + replace), create/rename/delete/move/copy, symlink escape prevention, conflict detection via SHA-256/mtime.
- `terminal/` (Phase 2): Windows ConPTY (`pywinpty`) / PowerShell / CMD / WSL sessions streamed over authenticated WebSockets.
- `execution/` (Phase 2): Managed background runtimes (`python`, `node`, `uvicorn`, `npm run dev`, `javac`/`java`, `gcc`/`g++`).
- `language_servers/` (Phase 3): Optional LSP process manager (Pyright, TypeScript/JS, HTML/CSS/JSON).
- `debugging/` (Phase 4): DAP bridge (`debugpy` for Python, Node Inspector for JS/TS).
- `git/` (Phase 7): Local `git` status, diff, stage, commit, branches, pull/push.
- `templates/` (Phase 7): Starter project generators.

### Frontend (`apps/web-dashboard/src/studio/`)
- `layouts/StudioShell.tsx`: Resizable 5-area IDE layout (Activity Bar, Explorer/Sidebar, Monaco Editor Tabs, Optional Right Preview/DB Panel, Bottom Terminal/Output/Problems Panel).
- `components/`: `ActivityBar/`, `Explorer/`, `Editor/`, `EditorTabs/`, `Terminal/`, `Debugger/`, `SourceControl/`, `Preview/`, `DatabasePanel/`, `CommandPalette/`.
- `state/`: Workspace, open tabs, dirty buffers, and persisted editor preferences (`localStorage`).

## 3. Existing Codebase Inspection Findings
- **Frontend (`apps/web-dashboard`):** React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4, lazy-loaded route views (`App.tsx`). No Monaco or xterm.js installed yet.
- **Desktop (`apps/desktop`):** Placeholder directory (awaiting Rust/Cargo).
- **Project Directory Handling:** Imported projects live under `%LOCALAPPDATA%\CampusCloud\projects\<slug>` (or `CAMPUSCLOUD_DATA_DIR/projects/<slug>`). Studio will support editing both registered CAMPUS CLOUD projects **and** arbitrary user-authorized local folders without forced copying.

