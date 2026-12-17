# CAMPUS CLOUD — Security Policy & Boundaries

## 1. Threat Model & Scope

CAMPUS CLOUD is designed for **single-owner local installations** on a developer's personal computer. It is **not** a multi-tenant public cloud and does not claim container-level isolation against kernel exploits by deliberately malicious code. However, imported repositories and user applications are treated as **untrusted workloads**.

## 2. Hard Security Boundaries

1. **No Docker Socket Exposure:** Application containers MUST NEVER mount `//var/run/docker.sock` or the Windows Docker named pipe.
2. **No Host Execution of Imported Code:** Imported repositories must never be executed directly on the Windows/WSL2 host (`npm run dev`, `python app.py` on host). All builds and runtimes execute inside Docker containers.
3. **Bind to Loopback by Default:** Core Agent binds to `127.0.0.1:4310`. LAN binding (`0.0.0.0:4310`) is opt-in and requires active session authentication + strict CORS allowlisting.
4. **No Unrestricted Host Shell:** No web/desktop terminal endpoint may expose an arbitrary host shell. Container log streaming and restricted `docker exec` (only when explicitly enabled by owner) are validated against managed container IDs.

## 3. Authentication, Secrets & Input Validation

- **Local Auth:** First-run setup creates a local owner credential hashed with Argon2id. Sessions use cryptographically random tokens stored as SHA-256 hashes in SQLite with expiration and explicit revocation.
- **Secret Encryption at Rest:** Environment variables marked as secrets and provisioned database passwords are encrypted with AES-GCM / Fernet using a locally generated master key stored with OS user-only permissions (`%LOCALAPPDATA%\CampusCloud\config\master.key`). Never store plaintext DB passwords in SQLite.
- **Container Hardening:** Managed app containers run with:
  - `--security-opt no-new-privileges:true`
  - `--cap-drop ALL` (adding back only minimal required caps if needed)
  - Non-root `USER` in generated Dockerfiles wherever practical
  - Explicit CPU (`--cpus`), Memory (`--memory`), and PIDs (`--pids-limit`) caps
- **Path & Command Injection Prevention:** All filesystem paths (local imports, volumes, backups) are canonicalized and confined to approved directories. Git URLs and container names are validated via strict allowlists (`^[a-z0-9-]+$`), and subprocesses use argument arrays (`shell=False`).
- **Audit Logging:** Auth events, project creation/deletion, deployments, DB provisioning, and settings changes are recorded in `audit_logs`.

