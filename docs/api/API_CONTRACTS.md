# CAMPUS CLOUD — API Contracts

Base URL (local Core Agent): `http://127.0.0.1:4310/api/v1`

All endpoints (except `/health` and `/auth/login`, `/auth/status`) require a valid local session token (`Authorization: Bearer <token>` or `HttpOnly` session cookie).

## 1. Standard Response Envelope & Errors

Success responses return JSON directly or `{ "data": ..., "meta": ... }`.
Error responses follow RFC 7807 / structured JSON:

```json
{
  "error": {
    "code": "DOCKER_UNAVAILABLE",
    "message": "Docker Engine is not reachable via WSL2.",
    "hint": "Start Docker Desktop or enable WSL2 Docker integration."
  }
}
```

## 2. Phase 1 Endpoints (Foundation)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Agent liveness, version, uptime, SQLite & Docker connectivity summary. |
| `GET` | `/api/v1/auth/status` | Whether initial local passphrase/user is configured and current session validity. |
| `POST` | `/api/v1/auth/setup` | First-run local admin setup (only allowed when no user exists). |
| `POST` | `/api/v1/auth/login` | Authenticate and issue local session token. |
| `POST` | `/api/v1/auth/logout` | Revoke current session token. |
| `GET` | `/api/v1/system/hardware` | Host CPU model/cores, total RAM, disk drives, OS/WSL2 status. |
| `GET` | `/api/v1/system/metrics` | Current sampled CPU %, RAM used/total, Disk used/total, Network I/O. |
| `GET` | `/api/v1/system/metrics/stream` | SSE stream of sampled system & container metrics (throttled, e.g., 2s interval). |
| `GET` | `/api/v1/settings` | Retrieve platform settings & resource policies. |
| `PATCH` | `/api/v1/settings` | Update resource limits, build concurrency, or LAN access settings. |

## 3. Phase 2–5 Endpoints (Planned Contracts)

- **Infrastructure / Containers (`/api/v1/containers`)**: `GET /`, `POST /{id}/start`, `POST /{id}/stop`, `POST /{id}/restart`, `GET /{id}/logs`, `GET /{id}/stats`.
- **Projects (`/api/v1/projects`)**: `GET /`, `POST /`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}`, `POST /{id}/import-local`, `POST /{id}/import-git`, `GET /{id}/env`, `PUT /{id}/env`.
- **Deployments (`/api/v1/projects/{id}/deployments`)**: `GET /`, `POST /` (trigger build+deploy), `GET /{dep_id}`, `GET /{dep_id}/logs`, `POST /{dep_id}/rollback`.
- **Databases (`/api/v1/databases`)**: `GET /`, `POST /`, `POST /{id}/start`, `POST /{id}/stop`, `DELETE /{id}`, `POST /{id}/backup`, `POST /{id}/restore`.
- **Storage & Backups (`/api/v1/storage`, `/api/v1/backups`)**: Volume usage, backup creation, restore, and history.
- **Routing (`/api/v1/domains`)**: Local Caddy route mapping (`<slug>.localhost`).
- **Audit Logs (`/api/v1/audit-logs`)**: Paginated security and operational audit trail.

Shared TypeScript interfaces matching these Pydantic schemas will live in `shared/types/` and `shared/api-contracts/`.

