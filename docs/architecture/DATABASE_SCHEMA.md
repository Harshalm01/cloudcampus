# CAMPUS CLOUD — Database Schema (SQLite + SQLAlchemy)

Platform metadata is stored in SQLite (`campuscloud.db`) with WAL mode enabled (`PRAGMA journal_mode=WAL;`) and foreign keys enforced (`PRAGMA foreign_keys=ON;`). Schema changes are managed via Alembic migrations.

## Core Tables

1. **`users` / `sessions`**
   - `users`: `id` (UUID/TEXT PK), `username`, `password_hash` (Argon2id), `created_at`, `updated_at`.
   - `sessions`: `id` (PK), `user_id` (FK -> `users.id`), `token_hash` (SHA-256), `expires_at`, `created_at`, `last_seen_at`, `client_ip`.

2. **`projects`**
   - `id` (PK), `name` (UNIQUE), `slug` (UNIQUE), `source_type` (`local` | `git`), `source_path`, `git_url`, `detected_framework` (`static` | `react` | `vite` | `node` | `express` | `python` | `fastapi`), `status` (`created` | `building` | `running` | `stopped` | `failed`), `assigned_port`, `created_at`, `updated_at`.

3. **`deployments`**
   - `id` (PK), `project_id` (FK -> `projects.id`, INDEX), `version` (INT), `image_tag`, `container_id`, `status` (`queued` | `building` | `starting` | `healthy` | `failed` | `stopped`), `build_duration_ms`, `health_check_passed` (BOOL), `error_summary`, `started_at`, `finished_at`.

4. **`deployment_history`**
   - `id` (PK), `project_id` (FK -> `projects.id`, INDEX), `deployment_id` (FK -> `deployments.id`), `event` (`deployed` | `stopped` | `restarted` | `rolled_back` | `failed`), `actor`, `created_at`.

5. **`build_logs`**
   - `id` (PK), `deployment_id` (FK -> `deployments.id`, INDEX), `stream` (`stdout` | `stderr` | `system`), `message`, `created_at`.

6. **`services`**
   - `id` (PK), `project_id` (FK -> `projects.id`, nullable for platform services), `name`, `container_id`, `image`, `status`, `internal_port`, `host_port`, `created_at`.

7. **`environments`**
   - `id` (PK), `project_id` (FK -> `projects.id`, INDEX), `key`, `value_encrypted` (Fernet/AES-GCM encrypted), `is_secret` (BOOL), `created_at`, `updated_at`. Unique constraint on `(project_id, key)`.

8. **`resource_limits`**
   - `id` (PK), `target_type` (`project` | `database` | `global`), `target_id` (nullable for global), `cpu_cores_limit` (FLOAT), `memory_mb_limit` (INT), `disk_mb_limit` (INT), `updated_at`.

9. **`volumes`**
   - `id` (PK), `name` (UNIQUE), `host_path`, `mount_path`, `owner_type` (`project` | `database`), `owner_id`, `size_bytes`, `created_at`.

10. **`databases`**
    - `id` (PK), `name` (UNIQUE), `engine` (`postgres`), `version`, `container_id`, `port`, `username`, `password_encrypted`, `status`, `volume_id` (FK -> `volumes.id`), `created_at`.

11. **`domains`**
    - `id` (PK), `project_id` (FK -> `projects.id`, INDEX), `hostname` (UNIQUE, e.g. `myapp.localhost`), `target_port`, `tls_enabled` (BOOL), `created_at`.

12. **`backups`**
    - `id` (PK), `target_type` (`platform` | `project` | `database`), `target_id` (nullable), `file_path`, `size_bytes`, `checksum_sha256`, `status` (`completed` | `failed`), `created_at`.

13. **`settings`**
    - `key` (PK), `value` (TEXT), `value_type` (`string` | `int` | `float` | `bool`), `updated_at`.

14. **`audit_logs`**
    - `id` (PK), `action` (INDEX), `actor`, `target_type`, `target_id`, `status` (`success` | `denied` | `error`), `details` (TEXT), `client_ip`, `created_at` (INDEX).

