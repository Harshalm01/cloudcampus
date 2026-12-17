# CAMPUS CLOUD WEB — Phase 0 Audit & Architecture

## 1. Repository Audit Findings

### Existing Reusable Systems (Preserved 100%)
- **Authentication & Secrets:** `core/auth/service.py` (Argon2id + SHA-256 session tokens, `get_current_user`), `core/auth/secrets.py` (Fernet AES encryption at rest).
- **Sandboxed File Engine:** `core/studio/files/service.py` (path confinement, symlink-escape rejection, atomic writes, `expected_sha256` conflict detection).
- **Framework Detection & Templates:** `engines/build-engine/detector.py`, `core/studio/workspace/manager.py`.
- **Frontend Developer OS Design System:** React 19, TypeScript, Vite 6, Tailwind CSS v4, `@monaco-editor/react`, `src/design-system/primitives.tsx`.

### Gaps Identified for Multi-User Web Mode
1. **Multi-User Isolation:** `routes_auth.py` currently only supports single-owner setup (`/auth/setup` returns `409` once 1 user exists), and `projects` has no `user_id` ownership column.
2. **Browser-Safe Storage & Execution:** Local Mode's `core/studio/terminal/` (ConPTY) and `engines/deployment-engine/` (Docker) require the user's host PC. Web Mode must never pretend to access a browser visitor's local Docker or filesystem; instead it uses:
   - Per-user persistent workspaces (`data_dir/web_workspaces/<user_id>/<project_id>`)
   - In-browser live preview (`iframe` srcdoc / sandboxed blob / managed preview endpoint) for frontend apps
   - Extensible `DeploymentProvider` abstraction (`VercelProvider` first) for independent cloud hosting.

## 2. Dual-Mode Architecture

```
+-----------------------------------------------------------------------+
| CAMPUS CLOUD Frontend (React + TypeScript + Monaco + Design System)   |
|  - Mode Switcher: [ LOCAL MODE ]  |  [ WEB MODE ]                     |
+-------------------+-------------------------------+-------------------+
                    |                               |
                    v                               v
   LOCAL MODE API (/api/v1/*)          WEB MODE API (/api/v1/web/*)
   - Single-owner Core Agent           - Multi-user Auth (/web/auth/*)
   - Docker, WSL2, Local PG            - Per-user isolated WebProjects
   - ConPTY Terminal, Caddy            - Persistent Web Studio + ZIP
   - Cloudflare Quick Tunnels          - GitHub OAuth / Repo Sync
                                       - DeploymentProvider (Vercel)
```

## 3. Web Mode Data Model (`core/database/models.py`)
- `WebProject`: `id`, `user_id` (FK -> `users.id`, indexed), `name`, `slug`, `description`, `framework`, `language`, `source_type` (`template` | `github` | `zip`), `repo_full_name`, `branch`, `workspace_path`, `production_url`, `preview_url`, `created_at`, `updated_at`.
- `UserIntegration`: `id`, `user_id` (FK), `provider` (`github` | `vercel`), `account_label`, `token_encrypted` (Fernet), `metadata_json`, `created_at`.
- `WebDeployment`: `id`, `project_id` (FK -> `web_projects.id`), `user_id`, `provider` (`vercel`), `external_deployment_id`, `status`, `url`, `target` (`production` | `preview`), `logs_text`, `created_at`, `finished_at`.
- `WebEnvVar`: `id`, `project_id` (FK), `key`, `value_encrypted`, `is_secret`.
- `WebDatabaseLink`: `id`, `project_id` (FK), `provider`, `label`, `connection_encrypted`, `status`.

