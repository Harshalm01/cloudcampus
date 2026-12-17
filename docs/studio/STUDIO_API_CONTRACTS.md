# CAMPUS CLOUD STUDIO — API Contracts

Base prefix: `/api/v1/studio` (all endpoints require `get_current_user` authentication).

## Phase 1 — Workspaces & Files
| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/studio/workspaces` | List recent workspaces and registered CAMPUS CLOUD projects. |
| `POST` | `/api/v1/studio/workspaces/open` | Validate & activate a local folder or registered project as active workspace. |
| `POST` | `/api/v1/studio/workspaces/pick-folder` | Trigger native OS folder picker (local host only) and return selected path. |
| `GET` | `/api/v1/studio/files/tree` | List hierarchical directory tree for a workspace (respecting ignore rules). |
| `GET` | `/api/v1/studio/files/read` | Read text file content, size, `mtime_ns`, and `sha256` hash. |
| `POST` | `/api/v1/studio/files/write` | Atomic write with optional `expected_sha256` conflict check (`409` on external edit). |
| `POST` | `/api/v1/studio/files/create` | Create new file or directory inside workspace. |
| `POST` | `/api/v1/studio/files/rename` | Rename or move file/directory inside workspace. |
| `DELETE` | `/api/v1/studio/files/delete` | Delete file or directory inside workspace. |
| `GET` | `/api/v1/studio/files/search` | Search file names or text content within workspace. |
| `GET` | `/api/v1/studio/tooling` | Report detected compilers, runtimes, LSPs, and debuggers on this PC. |

## Phases 2–7 — Planned Endpoints
- **Terminal (Phase 2):** `POST /terminal/sessions`, `WS /api/v1/studio/terminal/ws/{session_id}`, `DELETE /terminal/sessions/{id}`.
- **Execution (Phase 2):** `POST /run/start`, `POST /run/stop/{run_id}`, `GET /run/status`, `GET /run/logs/{run_id}`.
- **LSP & Debug (Phases 3–4):** `WS /api/v1/studio/lsp/{lang}`, `POST /debug/start`, `POST /debug/command`, `WS /api/v1/studio/debug/events`.
- **Database & Deploy Bridge (Phases 5–6):** Reuses `/api/v1/databases/*` and `/api/v1/projects/{id}/deploy` (plus `POST /studio/deploy` which syncs workspace edits and triggers `routes_projects.deploy_project`).
- **Git (Phase 7):** `GET /git/status`, `GET /git/diff`, `POST /git/stage`, `POST /git/commit`, `POST /git/branch`, `POST /git/pull`, `POST /git/push`.

