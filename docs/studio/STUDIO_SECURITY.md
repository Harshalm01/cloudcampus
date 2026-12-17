# CAMPUS CLOUD STUDIO — Security Policy

1. **Workspace Path Confinement:** Every file operation (`tree`, `read`, `write`, `create`, `rename`, `delete`, `search`) canonicalizes paths (`Path.resolve(strict=False)`) and enforces `target.is_relative_to(workspace_root)`. Symlinks pointing outside the workspace root are rejected.
2. **Conflict & Data-Loss Prevention:** File writes check `expected_sha256` against the current file on disk and return `409 Conflict` if modified externally, preventing silent overwrites. Atomic writes use a temporary file in the same directory + `os.replace()`.
3. **Privileged Terminal & Execution Isolation:**
   - Terminal WebSockets and `/api/v1/studio/*` routes require valid authenticated owner sessions (`get_current_user`) and are **never** exposed through Caddy `:8088` or Cloudflare Quick Tunnels.
   - Process execution uses argument arrays (`shell=False`) where applicable; no unauthenticated remote code execution is ever permitted.
4. **Secret Protection:** `.env` values and PostgreSQL credentials are never logged in `audit_logs` or `build_logs`.
5. **Single-Owner Threat Model:** Studio is designed strictly for single-owner local development on the user's own Windows 11 PC.

