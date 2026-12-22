"""Pure-Python PostgreSQL helper (Supabase-compatible) for Vercel serverless functions.

Uses pg8000 (no C compilation required) with SSL enabled for cloud Postgres providers
such as Supabase, Neon, Railway, and Render.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import ssl
import time
import urllib.parse
from typing import Any

_SCHEMA_INITIALIZED = False


def _secret_key() -> bytes:
    seed = (
        os.environ.get("CAMPUSCLOUD_SESSION_SECRET")
        or os.environ.get("CAMPUSCLOUD_SMTP_PASSWORD")
        or os.environ.get("CAMPUSCLOUD_GOOGLE_CLIENT_ID")
        or "campuscloud-vercel-fallback-key"
    )
    return hashlib.sha256(seed.encode("utf-8")).digest()


def _keystream(key: bytes, nonce: bytes, length: int) -> bytes:
    out = bytearray()
    counter = 0
    while len(out) < length:
        block = hmac.new(key, nonce + counter.to_bytes(4, "big"), hashlib.sha256).digest()
        out.extend(block)
        counter += 1
    return bytes(out[:length])


def encrypt_text(plain: str) -> str:
    if not plain:
        return ""
    key = _secret_key()
    nonce = secrets.token_bytes(16)
    raw = plain.encode("utf-8")
    stream = _keystream(key, nonce, len(raw))
    cipher = bytes(a ^ b for a, b in zip(raw, stream))
    tag = hmac.new(key, nonce + cipher, hashlib.sha256).digest()[:16]
    return base64.urlsafe_b64encode(nonce + tag + cipher).decode("ascii")


def decrypt_text(token: str) -> str:
    if not token:
        return ""
    try:
        key = _secret_key()
        blob = base64.urlsafe_b64decode(token.encode("ascii"))
        nonce, tag, cipher = blob[:16], blob[16:32], blob[32:]
        expected = hmac.new(key, nonce + cipher, hashlib.sha256).digest()[:16]
        if not hmac.compare_digest(tag, expected):
            return ""
        stream = _keystream(key, nonce, len(cipher))
        raw = bytes(a ^ b for a, b in zip(cipher, stream))
        return raw.decode("utf-8")
    except Exception:
        return ""


def get_database_url() -> str:
    return (
        os.environ.get("DATABASE_URL")
        or os.environ.get("CAMPUSCLOUD_DATABASE_URL")
        or os.environ.get("POSTGRES_URL")
        or ""
    ).strip()


def _parse_pg_url(url: str) -> dict[str, Any]:
    raw = url.strip()
    if raw.startswith("postgres://"):
        raw = "postgresql://" + raw[len("postgres://") :]
    parsed = urllib.parse.urlparse(raw)
    if parsed.scheme != "postgresql" or not parsed.hostname:
        raise ValueError("Invalid PostgreSQL URL. Expected postgresql://user:pass@host:5432/dbname")
    query = urllib.parse.parse_qs(parsed.query)
    sslmode = (query.get("sslmode", ["require"])[0] or "require").lower()
    use_ssl = sslmode not in ("disable", "false", "0")
    return {
        "user": urllib.parse.unquote(parsed.username or "postgres"),
        "password": urllib.parse.unquote(parsed.password or ""),
        "host": parsed.hostname,
        "port": parsed.port or 5432,
        "database": (parsed.path or "/postgres").lstrip("/") or "postgres",
        "use_ssl": use_ssl,
    }


def mask_pg_url(url: str) -> tuple[str, str]:
    info = _parse_pg_url(url)
    return f"{info['host']}:{info['port']}", info["database"]


def _connect(url: str, timeout: int = 8):
    import pg8000.native  # type: ignore

    info = _parse_pg_url(url)
    ssl_ctx = None
    if info["use_ssl"]:
        ssl_ctx = ssl.create_default_context()
        ssl_ctx.check_hostname = False
        ssl_ctx.verify_mode = ssl.CERT_NONE
    return pg8000.native.Connection(
        user=info["user"],
        password=info["password"],
        host=info["host"],
        port=info["port"],
        database=info["database"],
        ssl_context=ssl_ctx,
        timeout=timeout,
    )


def _json_safe(val: Any) -> Any:
    if val is None or isinstance(val, (bool, int, float, str)):
        return val
    if isinstance(val, (bytes, bytearray)):
        return val.hex()
    return str(val)


def test_pg_connection(url: str) -> dict[str, Any]:
    t0 = time.perf_counter()
    info = _parse_pg_url(url)
    conn = _connect(url, timeout=8)
    try:
        rows = conn.run("SELECT version()")
        ver = str(rows[0][0]) if rows else "PostgreSQL"
        latency_ms = round((time.perf_counter() - t0) * 1000, 1)
        return {
            "ok": True,
            "version": ver.split(",")[0],
            "latency_ms": latency_ms,
            "host": f"{info['host']}:{info['port']}",
            "database": info["database"],
        }
    finally:
        conn.close()


def list_pg_tables(url: str) -> dict[str, Any]:
    conn = _connect(url, timeout=8)
    try:
        rows = conn.run(
            """
            SELECT table_schema, table_name, table_type
            FROM information_schema.tables
            WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
            ORDER BY table_schema, table_name
            LIMIT 200
            """
        )
        tables = [
            {"schema": str(r[0]), "name": str(r[1]), "type": str(r[2])}
            for r in rows
        ]
        return {"tables": tables}
    finally:
        conn.close()


def get_pg_schema(url: str) -> dict[str, Any]:
    conn = _connect(url, timeout=10)
    try:
        col_rows = conn.run(
            """
            SELECT table_schema, table_name, column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
            ORDER BY table_schema, table_name, ordinal_position
            LIMIT 1000
            """
        )
        pk_rows = conn.run(
            """
            SELECT kcu.table_schema, kcu.table_name, kcu.column_name
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu
              ON tc.constraint_name = kcu.constraint_name
             AND tc.table_schema = kcu.table_schema
            WHERE tc.constraint_type = 'PRIMARY KEY'
              AND kcu.table_schema NOT IN ('pg_catalog', 'information_schema')
            """
        )
        fk_rows = conn.run(
            """
            SELECT
              kcu.table_schema AS from_schema,
              kcu.table_name   AS from_table,
              kcu.column_name  AS from_column,
              ccu.table_schema AS to_schema,
              ccu.table_name   AS to_table,
              ccu.column_name  AS to_column
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu
              ON tc.constraint_name = kcu.constraint_name
             AND tc.table_schema = kcu.table_schema
            JOIN information_schema.constraint_column_usage ccu
              ON ccu.constraint_name = tc.constraint_name
             AND ccu.table_schema = tc.table_schema
            WHERE tc.constraint_type = 'FOREIGN KEY'
              AND kcu.table_schema NOT IN ('pg_catalog', 'information_schema')
            """
        )

        pk_set = {(str(r[0]), str(r[1]), str(r[2])) for r in pk_rows}
        fk_set = {(str(r[0]), str(r[1]), str(r[2])) for r in fk_rows}

        tables_map: dict[tuple[str, str], dict[str, Any]] = {}
        for r in col_rows:
            sch, tbl, col, dtype, nullable = str(r[0]), str(r[1]), str(r[2]), str(r[3]), str(r[4]) == "YES"
            key = (sch, tbl)
            if key not in tables_map:
                tables_map[key] = {"schema": sch, "name": tbl, "columns": []}
            tables_map[key]["columns"].append(
                {
                    "name": col,
                    "data_type": dtype,
                    "nullable": nullable,
                    "is_pk": (sch, tbl, col) in pk_set,
                    "is_fk": (sch, tbl, col) in fk_set,
                }
            )

        relations = [
            {
                "from_schema": str(r[0]),
                "from_table": str(r[1]),
                "from_column": str(r[2]),
                "to_schema": str(r[3]),
                "to_table": str(r[4]),
                "to_column": str(r[5]),
            }
            for r in fk_rows
        ]
        return {"tables": list(tables_map.values()), "relations": relations}
    finally:
        conn.close()


def run_pg_query(url: str, sql: str) -> dict[str, Any]:
    cleaned = sql.strip()
    if not cleaned:
        raise ValueError("Enter a SQL query to run.")
    t0 = time.perf_counter()
    conn = _connect(url, timeout=12)
    try:
        raw_rows = conn.run(cleaned)
        duration_ms = round((time.perf_counter() - t0) * 1000, 1)
        cols = [c["name"] for c in (conn.columns or [])]
        if raw_rows is None:
            return {
                "columns": [],
                "rows": [],
                "row_count": getattr(conn, "row_count", 0) or 0,
                "duration_ms": duration_ms,
            }
        safe_rows = [[_json_safe(cell) for cell in r] for r in raw_rows[:250]]
        return {
            "columns": cols,
            "rows": safe_rows,
            "row_count": len(raw_rows),
            "truncated": len(raw_rows) > 250,
            "duration_ms": duration_ms,
        }
    finally:
        conn.close()


def _ensure_schema(conn) -> None:
    global _SCHEMA_INITIALIZED
    if _SCHEMA_INITIALIZED:
        return
    stmts = [
        """CREATE TABLE IF NOT EXISTS cc_projects (
            id TEXT PRIMARY KEY,
            owner_email TEXT NOT NULL,
            name TEXT NOT NULL,
            framework TEXT NOT NULL DEFAULT 'static',
            repo_full_name TEXT,
            branch TEXT DEFAULT 'main',
            production_url TEXT,
            preview_url TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )""",
        """CREATE TABLE IF NOT EXISTS cc_files (
            project_id TEXT NOT NULL REFERENCES cc_projects(id) ON DELETE CASCADE,
            path TEXT NOT NULL,
            content TEXT NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            PRIMARY KEY (project_id, path)
        )""",
        """CREATE TABLE IF NOT EXISTS cc_integrations (
            owner_email TEXT NOT NULL,
            provider TEXT NOT NULL,
            account_label TEXT,
            token_enc TEXT,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            PRIMARY KEY (owner_email, provider)
        )""",
        """CREATE TABLE IF NOT EXISTS cc_deployments (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL REFERENCES cc_projects(id) ON DELETE CASCADE,
            owner_email TEXT NOT NULL,
            provider TEXT NOT NULL DEFAULT 'vercel',
            status TEXT NOT NULL,
            url TEXT,
            target TEXT NOT NULL DEFAULT 'production',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )""",
        """CREATE TABLE IF NOT EXISTS cc_db_links (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            owner_email TEXT NOT NULL,
            provider TEXT NOT NULL DEFAULT 'postgres',
            label TEXT NOT NULL,
            connection_string_enc TEXT NOT NULL,
            host_preview TEXT,
            db_name TEXT,
            status TEXT NOT NULL DEFAULT 'linked',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )""",
        """CREATE TABLE IF NOT EXISTS cc_users (
            email TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            auth_provider TEXT NOT NULL DEFAULT 'otp',
            login_count INTEGER NOT NULL DEFAULT 1,
            first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )""",
        """CREATE TABLE IF NOT EXISTS cc_project_members (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            project_name TEXT NOT NULL,
            owner_email TEXT NOT NULL,
            owner_name TEXT,
            member_email TEXT NOT NULL,
            member_name TEXT,
            role TEXT NOT NULL DEFAULT 'member',
            status TEXT NOT NULL DEFAULT 'pending',
            invite_token TEXT UNIQUE,
            color TEXT NOT NULL DEFAULT '#80DDB7',
            invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            responded_at TIMESTAMPTZ,
            UNIQUE (project_id, member_email)
        )""",
        """CREATE TABLE IF NOT EXISTS cc_collab_presence (
            project_id TEXT NOT NULL,
            user_email TEXT NOT NULL,
            user_name TEXT NOT NULL,
            active_file TEXT,
            cursor_line INTEGER DEFAULT 1,
            cursor_col INTEGER DEFAULT 1,
            color TEXT NOT NULL DEFAULT '#80DDB7',
            mouse_x REAL DEFAULT -1,
            mouse_y REAL DEFAULT -1,
            last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            PRIMARY KEY (project_id, user_email)
        )""",
        """ALTER TABLE cc_collab_presence ADD COLUMN IF NOT EXISTS mouse_x REAL DEFAULT -1""",
        """ALTER TABLE cc_collab_presence ADD COLUMN IF NOT EXISTS mouse_y REAL DEFAULT -1""",
        """CREATE TABLE IF NOT EXISTS cc_collab_files (
            project_id TEXT NOT NULL,
            path TEXT NOT NULL,
            content TEXT NOT NULL,
            updated_by TEXT,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            PRIMARY KEY (project_id, path)
        )""",
        """CREATE TABLE IF NOT EXISTS cc_activity_log (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            actor_email TEXT NOT NULL,
            actor_name TEXT NOT NULL,
            action TEXT NOT NULL,
            detail TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )""",
    ]
    for s in stmts:
        conn.run(s)
    _SCHEMA_INITIALIZED = True


def _app_conn():
    url = get_database_url()
    if not url:
        raise RuntimeError(
            "DATABASE_URL is not configured on Vercel yet. Add your Supabase PostgreSQL connection string as DATABASE_URL in Vercel Environment Variables."
        )
    conn = _connect(url, timeout=8)
    _ensure_schema(conn)
    return conn


def list_db_links(owner_email: str, project_id: str) -> list[dict[str, Any]]:
    conn = _app_conn()
    try:
        rows = conn.run(
            """SELECT id, provider, label, host_preview, db_name, status, created_at
               FROM cc_db_links
               WHERE owner_email = :owner AND project_id = :pid
               ORDER BY created_at DESC""",
            owner=owner_email,
            pid=project_id,
        )
        return [
            {
                "id": str(r[0]),
                "provider": str(r[1]),
                "label": str(r[2]),
                "host_preview": str(r[3] or ""),
                "db_name": str(r[4] or ""),
                "status": str(r[5]),
                "created_at": str(r[6]),
            }
            for r in rows
        ]
    finally:
        conn.close()


def save_db_link(owner_email: str, project_id: str, label: str, conn_url: str, provider: str = "postgres") -> dict[str, Any]:
    host_preview, db_name = mask_pg_url(conn_url)
    # Test real connectivity before saving
    test_res = test_pg_connection(conn_url)
    link_id = f"db_{secrets.token_hex(6)}"
    enc = encrypt_text(conn_url)
    conn = _app_conn()
    try:
        conn.run(
            """INSERT INTO cc_db_links (id, project_id, owner_email, provider, label, connection_string_enc, host_preview, db_name, status)
               VALUES (:id, :pid, :owner, :provider, :label, :enc, :host, :dbname, 'connected')""",
            id=link_id,
            pid=project_id,
            owner=owner_email,
            provider=provider,
            label=label,
            enc=enc,
            host=host_preview,
            dbname=db_name,
        )
        return {
            "id": link_id,
            "provider": provider,
            "label": label,
            "host_preview": host_preview,
            "db_name": db_name,
            "status": "connected",
            "version": test_res.get("version"),
            "latency_ms": test_res.get("latency_ms"),
        }
    finally:
        conn.close()


def get_db_link_url(owner_email: str, project_id: str, link_id: str) -> str:
    conn = _app_conn()
    try:
        rows = conn.run(
            """SELECT connection_string_enc FROM cc_db_links
               WHERE id = :id AND owner_email = :owner AND project_id = :pid
               LIMIT 1""",
            id=link_id,
            owner=owner_email,
            pid=project_id,
        )
        if not rows:
            raise LookupError("Database link not found.")
        dec = decrypt_text(str(rows[0][0]))
        if not dec:
            raise RuntimeError("Could not decrypt database connection string.")
        return dec
    finally:
        conn.close()


def delete_db_link(owner_email: str, project_id: str, link_id: str) -> None:
    conn = _app_conn()
    try:
        conn.run(
            "DELETE FROM cc_db_links WHERE id = :id AND owner_email = :owner AND project_id = :pid",
            id=link_id,
            owner=owner_email,
            pid=project_id,
        )
    finally:
        conn.close()


def sync_cloud_state(owner_email: str, payload: dict[str, Any]) -> dict[str, Any]:
    conn = _app_conn()
    try:
        projects = payload.get("projects") or []
        saved_projects = 0
        for p in projects[:50]:
            pid = str(p.get("id") or "").strip()
            if not pid:
                continue
            conn.run(
                """INSERT INTO cc_projects (id, owner_email, name, framework, repo_full_name, branch, production_url, preview_url, updated_at)
                   VALUES (:id, :owner, :name, :fw, :repo, :br, :prod, :prev, NOW())
                   ON CONFLICT (id) DO UPDATE SET
                     name = EXCLUDED.name,
                     framework = EXCLUDED.framework,
                     repo_full_name = EXCLUDED.repo_full_name,
                     branch = EXCLUDED.branch,
                     production_url = EXCLUDED.production_url,
                     preview_url = EXCLUDED.preview_url,
                     updated_at = NOW()""",
                id=pid,
                owner=owner_email,
                name=str(p.get("name") or "project"),
                fw=str(p.get("framework") or "static"),
                repo=p.get("repo_full_name"),
                br=str(p.get("branch") or "main"),
                prod=p.get("production_url"),
                prev=p.get("preview_url"),
            )
            saved_projects += 1

        integrations = payload.get("integrations") or {}
        for provider in ("github", "vercel"):
            item = integrations.get(provider)
            if isinstance(item, dict) and item.get("connected") and item.get("token"):
                conn.run(
                    """INSERT INTO cc_integrations (owner_email, provider, account_label, token_enc, updated_at)
                       VALUES (:owner, :provider, :label, :enc, NOW())
                       ON CONFLICT (owner_email, provider) DO UPDATE SET
                         account_label = EXCLUDED.account_label,
                         token_enc = EXCLUDED.token_enc,
                         updated_at = NOW()""",
                    owner=owner_email,
                    provider=provider,
                    label=str(item.get("account_label") or ""),
                    enc=encrypt_text(str(item.get("token"))),
                )
        return {"ok": True, "synced_projects": saved_projects}
    finally:
        conn.close()


def fetch_cloud_state(owner_email: str) -> dict[str, Any]:
    conn = _app_conn()
    try:
        proj_rows = conn.run(
            """SELECT id, name, framework, repo_full_name, branch, production_url, preview_url, created_at, updated_at
               FROM cc_projects WHERE owner_email = :owner ORDER BY updated_at DESC""",
            owner=owner_email,
        )
        projects = [
            {
                "id": str(r[0]),
                "name": str(r[1]),
                "framework": str(r[2]),
                "repo_full_name": r[3],
                "branch": r[4] or "main",
                "production_url": r[5],
                "preview_url": r[6],
                "created_at": str(r[7]),
                "updated_at": str(r[8]),
            }
            for r in proj_rows
        ]
        int_rows = conn.run(
            """SELECT provider, account_label, token_enc FROM cc_integrations WHERE owner_email = :owner""",
            owner=owner_email,
        )
        integrations: dict[str, Any] = {
            "github": {"connected": False, "account_label": None},
            "vercel": {"connected": False, "account_label": None},
        }
        for r in int_rows:
            prov = str(r[0])
            tok = decrypt_text(str(r[2] or ""))
            if prov in integrations and tok:
                integrations[prov] = {
                    "connected": True,
                    "account_label": r[1] or None,
                    "token": tok,
                }
        return {"db_enabled": True, "projects": projects, "integrations": integrations}
    finally:
        conn.close()


def record_user_login(email: str, name: str, auth_provider: str = "otp") -> None:
    if not get_database_url():
        return
    conn = _app_conn()
    try:
        conn.run(
            """INSERT INTO cc_users (email, name, auth_provider, login_count, first_seen_at, last_seen_at)
               VALUES (:email, :name, :prov, 1, NOW(), NOW())
               ON CONFLICT (email) DO UPDATE SET
                 name = EXCLUDED.name,
                 auth_provider = EXCLUDED.auth_provider,
                 login_count = cc_users.login_count + 1,
                 last_seen_at = NOW()""",
            email=email.strip().lower(),
            name=(name or email.split("@", 1)[0]).strip(),
            prov=auth_provider,
        )
    finally:
        conn.close()


def list_all_users() -> list[dict[str, Any]]:
    conn = _app_conn()
    try:
        rows = conn.run(
            """SELECT email, name, auth_provider, login_count, first_seen_at, last_seen_at
               FROM cc_users
               ORDER BY last_seen_at DESC
               LIMIT 500"""
        )
        return [
            {
                "email": str(r[0]),
                "name": str(r[1]),
                "auth_provider": str(r[2]),
                "login_count": int(r[3] or 1),
                "first_seen_at": str(r[4]),
                "last_seen_at": str(r[5]),
            }
            for r in rows
        ]
    finally:
        conn.close()


_MEMBER_COLORS = ["#B9F4D5", "#67E8F9", "#FCD34D", "#C4B5FD", "#FCA5A5"]
_MAX_MEMBERS = 5


def ensure_project_admin(project_id: str, project_name: str, owner_email: str, owner_name: str) -> None:
    conn = _app_conn()
    try:
        rows = conn.run(
            "SELECT owner_email FROM cc_project_members WHERE project_id = :pid AND role = 'admin' LIMIT 1",
            pid=project_id,
        )
        if not rows:
            conn.run(
                """INSERT INTO cc_project_members
                   (id, project_id, project_name, owner_email, owner_name, member_email, member_name, role, status, invite_token, color, responded_at)
                   VALUES (:id, :pid, :pname, :oemail, :oname, :oemail, :oname, 'admin', 'accepted', NULL, :color, NOW())
                   ON CONFLICT (project_id, member_email) DO NOTHING""",
                id=f"mem_{secrets.token_hex(6)}",
                pid=project_id,
                pname=project_name,
                oemail=owner_email.lower(),
                oname=owner_name or owner_email.split("@", 1)[0],
                color=_MEMBER_COLORS[0],
            )
    finally:
        conn.close()


def list_project_members(project_id: str, requester_email: str, project_name: str = "", requester_name: str = "") -> dict[str, Any]:
    conn = _app_conn()
    try:
        rows = conn.run(
            """SELECT id, owner_email, member_email, member_name, role, status, color, invited_at, responded_at
               FROM cc_project_members
               WHERE project_id = :pid
               ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, invited_at ASC""",
            pid=project_id,
        )
        if not rows and requester_email:
            conn.run(
                """INSERT INTO cc_project_members
                   (id, project_id, project_name, owner_email, owner_name, member_email, member_name, role, status, invite_token, color, responded_at)
                   VALUES (:id, :pid, :pname, :oemail, :oname, :oemail, :oname, 'admin', 'accepted', NULL, :color, NOW())
                   ON CONFLICT (project_id, member_email) DO NOTHING""",
                id=f"mem_{secrets.token_hex(6)}",
                pid=project_id,
                pname=project_name or project_id,
                oemail=requester_email.lower(),
                oname=requester_name or requester_email.split("@", 1)[0],
                color=_MEMBER_COLORS[0],
            )
            rows = conn.run(
                """SELECT id, owner_email, member_email, member_name, role, status, color, invited_at, responded_at
                   FROM cc_project_members
                   WHERE project_id = :pid
                   ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, invited_at ASC""",
                pid=project_id,
            )
        items = [
            {
                "id": str(r[0]),
                "owner_email": str(r[1]),
                "member_email": str(r[2]),
                "member_name": str(r[3] or str(r[2]).split("@", 1)[0]),
                "role": str(r[4]),
                "status": str(r[5]),
                "color": str(r[6] or "#80DDB7"),
                "invited_at": str(r[7]),
                "responded_at": str(r[8]) if r[8] else None,
            }
            for r in rows
        ]
        admin_email = next((m["owner_email"] for m in items if m["role"] == "admin"), requester_email.lower())
        is_admin = requester_email.lower() == admin_email.lower()
        return {
            "items": items,
            "is_admin": is_admin,
            "admin_email": admin_email,
            "max_members": _MAX_MEMBERS,
        }
    finally:
        conn.close()


def invite_project_member(
    project_id: str,
    project_name: str,
    owner_email: str,
    owner_name: str,
    member_email: str,
) -> dict[str, Any]:
    target = member_email.strip().lower()
    owner = owner_email.strip().lower()
    if target == owner:
        raise ValueError("You are already the admin of this project.")
    conn = _app_conn()
    try:
        # Ensure admin row exists and requester IS the admin
        admin_rows = conn.run(
            "SELECT owner_email FROM cc_project_members WHERE project_id = :pid AND role = 'admin' LIMIT 1",
            pid=project_id,
        )
        if not admin_rows:
            conn.run(
                """INSERT INTO cc_project_members
                   (id, project_id, project_name, owner_email, owner_name, member_email, member_name, role, status, invite_token, color, responded_at)
                   VALUES (:id, :pid, :pname, :oemail, :oname, :oemail, :oname, 'admin', 'accepted', NULL, :color, NOW())""",
                id=f"mem_{secrets.token_hex(6)}",
                pid=project_id,
                pname=project_name,
                oemail=owner,
                oname=owner_name or owner.split("@", 1)[0],
                color=_MEMBER_COLORS[0],
            )
        elif str(admin_rows[0][0]).lower() != owner:
            raise PermissionError("Only the project admin can invite members.")

        count_rows = conn.run(
            "SELECT COUNT(*) FROM cc_project_members WHERE project_id = :pid AND status != 'declined'",
            pid=project_id,
        )
        existing_rows = conn.run(
            "SELECT id, status FROM cc_project_members WHERE project_id = :pid AND member_email = :memail LIMIT 1",
            pid=project_id,
            memail=target,
        )
        active_count = int(count_rows[0][0] if count_rows else 0)
        if not existing_rows and active_count >= _MAX_MEMBERS:
            raise ValueError(f"Maximum {_MAX_MEMBERS} members allowed per project (including admin).")

        user_rows = conn.run("SELECT name FROM cc_users WHERE email = :e LIMIT 1", e=target)
        m_name = str(user_rows[0][0]) if user_rows else target.split("@", 1)[0]
        invite_token = secrets.token_urlsafe(24)
        color = _MEMBER_COLORS[active_count % len(_MEMBER_COLORS)]

        if existing_rows:
            mem_id = str(existing_rows[0][0])
            conn.run(
                """UPDATE cc_project_members
                   SET status = 'pending', invite_token = :tok, member_name = :mname, invited_at = NOW(), responded_at = NULL
                   WHERE id = :id""",
                tok=invite_token,
                mname=m_name,
                id=mem_id,
            )
        else:
            mem_id = f"mem_{secrets.token_hex(6)}"
            conn.run(
                """INSERT INTO cc_project_members
                   (id, project_id, project_name, owner_email, owner_name, member_email, member_name, role, status, invite_token, color)
                   VALUES (:id, :pid, :pname, :oemail, :oname, :memail, :mname, 'member', 'pending', :tok, :color)""",
                id=mem_id,
                pid=project_id,
                pname=project_name,
                oemail=owner,
                oname=owner_name or owner.split("@", 1)[0],
                memail=target,
                mname=m_name,
                tok=invite_token,
                color=color,
            )

        return {
            "id": mem_id,
            "member_email": target,
            "member_name": m_name,
            "role": "member",
            "status": "pending",
            "color": color,
            "invite_token": invite_token,
        }
    finally:
        conn.close()


def respond_project_invite(invite_token: str, action: str) -> dict[str, Any]:
    if action not in ("accept", "decline"):
        raise ValueError("Invalid action.")
    status = "accepted" if action == "accept" else "declined"
    conn = _app_conn()
    try:
        rows = conn.run(
            "SELECT id, project_id, project_name, owner_name, member_email FROM cc_project_members WHERE invite_token = :tok LIMIT 1",
            tok=invite_token,
        )
        if not rows:
            raise LookupError("Invitation link is invalid or has already been replaced.")
        mem_id, pid, pname, oname, memail = str(rows[0][0]), str(rows[0][1]), str(rows[0][2]), str(rows[0][3] or "Admin"), str(rows[0][4])
        conn.run(
            "UPDATE cc_project_members SET status = :st, responded_at = NOW() WHERE id = :id",
            st=status,
            id=mem_id,
        )
        return {"project_id": pid, "project_name": pname, "owner_name": oname, "member_email": memail, "status": status}
    finally:
        conn.close()


def remove_project_member(project_id: str, requester_email: str, member_id: str) -> None:
    conn = _app_conn()
    try:
        admin_rows = conn.run(
            "SELECT owner_email FROM cc_project_members WHERE project_id = :pid AND role = 'admin' LIMIT 1",
            pid=project_id,
        )
        if not admin_rows or str(admin_rows[0][0]).lower() != requester_email.lower():
            raise PermissionError("Only the project admin can remove members.")
        conn.run(
            "DELETE FROM cc_project_members WHERE id = :id AND project_id = :pid AND role != 'admin'",
            id=member_id,
            pid=project_id,
        )
    finally:
        conn.close()


def list_shared_projects_for_user(member_email: str) -> list[dict[str, Any]]:
    conn = _app_conn()
    try:
        rows = conn.run(
            """SELECT DISTINCT m.project_id, m.project_name, m.owner_email, m.owner_name,
                      p.framework, p.repo_full_name, p.branch, p.production_url, p.preview_url, p.updated_at
               FROM cc_project_members m
               LEFT JOIN cc_projects p ON p.id = m.project_id
               WHERE m.member_email = :e AND m.role = 'member' AND m.status = 'accepted'""",
            e=member_email.strip().lower(),
        )
        out = []
        for r in rows:
            out.append(
                {
                    "id": str(r[0]),
                    "name": str(r[1]),
                    "slug": str(r[1]).lower().replace(" ", "-"),
                    "description": f"Shared by {r[3] or r[2]}",
                    "framework": str(r[4] or "blank"),
                    "language": "custom",
                    "source_type": "shared",
                    "repo_full_name": r[5],
                    "branch": r[6] or "main",
                    "production_url": r[7],
                    "preview_url": r[8],
                    "shared": True,
                    "owner_email": str(r[2]),
                    "created_at": str(r[9] or ""),
                    "updated_at": str(r[9] or ""),
                }
            )
        return out
    finally:
        conn.close()


def heartbeat_presence(
    project_id: str,
    user_email: str,
    user_name: str,
    active_file: str | None,
    cursor_line: int,
    cursor_col: int,
    color: str = "#80DDB7",
    mouse_x: float = -1,
    mouse_y: float = -1,
) -> list[dict[str, Any]]:
    conn = _app_conn()
    try:
        conn.run(
            """INSERT INTO cc_collab_presence (project_id, user_email, user_name, active_file, cursor_line, cursor_col, color, mouse_x, mouse_y, last_seen_at)
               VALUES (:pid, :email, :name, :file, :line, :col, :color, :mx, :my, NOW())
               ON CONFLICT (project_id, user_email) DO UPDATE SET
                 user_name = EXCLUDED.user_name,
                 active_file = EXCLUDED.active_file,
                 cursor_line = EXCLUDED.cursor_line,
                 cursor_col = EXCLUDED.cursor_col,
                 color = EXCLUDED.color,
                 mouse_x = EXCLUDED.mouse_x,
                 mouse_y = EXCLUDED.mouse_y,
                 last_seen_at = NOW()""",
            pid=project_id,
            email=user_email.lower(),
            name=user_name or user_email.split("@", 1)[0],
            file=active_file or "",
            line=max(1, int(cursor_line or 1)),
            col=max(1, int(cursor_col or 1)),
            color=color,
            mx=float(mouse_x),
            my=float(mouse_y),
        )
        rows = conn.run(
            """SELECT user_email, user_name, active_file, cursor_line, cursor_col, color, mouse_x, mouse_y, last_seen_at
               FROM cc_collab_presence
               WHERE project_id = :pid AND last_seen_at > NOW() - INTERVAL '20 seconds'
               ORDER BY last_seen_at DESC""",
            pid=project_id,
        )
        return [
            {
                "user_email": str(r[0]),
                "user_name": str(r[1]),
                "active_file": str(r[2] or ""),
                "cursor_line": int(r[3] or 1),
                "cursor_col": int(r[4] or 1),
                "color": str(r[5] or "#80DDB7"),
                "mouse_x": float(r[6] if r[6] is not None else -1),
                "mouse_y": float(r[7] if r[7] is not None else -1),
                "last_seen_at": str(r[8]),
            }
            for r in rows
        ]
    finally:
        conn.close()


def upsert_collab_file(project_id: str, path: str, content: str, updated_by: str) -> None:
    conn = _app_conn()
    try:
        conn.run(
            """INSERT INTO cc_collab_files (project_id, path, content, updated_by, updated_at)
               VALUES (:pid, :path, :content, :by, NOW())
               ON CONFLICT (project_id, path) DO UPDATE SET
                 content = EXCLUDED.content,
                 updated_by = EXCLUDED.updated_by,
                 updated_at = NOW()""",
            pid=project_id,
            path=path,
            content=content,
            by=updated_by,
        )
    finally:
        conn.close()


def list_collab_files(project_id: str) -> list[dict[str, Any]]:
    conn = _app_conn()
    try:
        rows = conn.run(
            """SELECT path, content, updated_by, updated_at
               FROM cc_collab_files WHERE project_id = :pid ORDER BY path ASC""",
            pid=project_id,
        )
        return [
            {
                "path": str(r[0]),
                "content": str(r[1]),
                "updated_by": str(r[2] or ""),
                "updated_at": str(r[3]),
            }
            for r in rows
        ]
    finally:
        conn.close()


def get_collab_file(project_id: str, path: str) -> dict[str, Any] | None:
    conn = _app_conn()
    try:
        rows = conn.run(
            """SELECT path, content, updated_by, updated_at
               FROM cc_collab_files WHERE project_id = :pid AND path = :p LIMIT 1""",
            pid=project_id,
            p=path,
        )
        if not rows:
            return None
        r = rows[0]
        return {
            "path": str(r[0]),
            "content": str(r[1]),
            "updated_by": str(r[2] or ""),
            "updated_at": str(r[3]),
        }
    finally:
        conn.close()


def sync_collab_project(owner_email: str, project: dict[str, Any], files: dict[str, str]) -> dict[str, Any]:
    pid = str(project.get("id") or "").strip()
    if not pid:
        raise ValueError("Project id required.")
    conn = _app_conn()
    try:
        conn.run(
            """INSERT INTO cc_projects (id, owner_email, name, framework, repo_full_name, branch, production_url, preview_url, updated_at)
               VALUES (:id, :owner, :name, :fw, :repo, :br, :prod, :prev, NOW())
               ON CONFLICT (id) DO UPDATE SET
                 name = EXCLUDED.name,
                 framework = EXCLUDED.framework,
                 repo_full_name = EXCLUDED.repo_full_name,
                 branch = EXCLUDED.branch,
                 production_url = COALESCE(EXCLUDED.production_url, cc_projects.production_url),
                 preview_url = COALESCE(EXCLUDED.preview_url, cc_projects.preview_url),
                 updated_at = NOW()""",
            id=pid,
            owner=owner_email.lower(),
            name=str(project.get("name") or pid),
            fw=str(project.get("framework") or "blank"),
            repo=project.get("repo_full_name"),
            br=str(project.get("branch") or "main"),
            prod=project.get("production_url"),
            prev=project.get("preview_url"),
        )
        rows_payload = [
            {
                "project_id": pid,
                "path": path,
                "content": content.replace("\x00", ""),
                "updated_by": owner_email.lower(),
            }
            for path, content in list(files.items())[:180]
            if isinstance(path, str) and isinstance(content, str) and len(content) <= 250_000
        ]
        if rows_payload:
            # Single round-trip batch upsert via json_to_recordset (sub-second even for 150+ files!)
            conn.run(
                """INSERT INTO cc_collab_files (project_id, path, content, updated_by, updated_at)
                   SELECT project_id, path, content, updated_by, NOW()
                   FROM json_to_recordset(CAST(:payload AS json)) AS t(
                     project_id TEXT,
                     path TEXT,
                     content TEXT,
                     updated_by TEXT
                   )
                   ON CONFLICT (project_id, path) DO UPDATE SET
                     content = EXCLUDED.content,
                     updated_by = EXCLUDED.updated_by,
                     updated_at = NOW()""",
                payload=json.dumps(rows_payload),
            )
        return {"ok": True, "synced_files": len(rows_payload)}
    finally:
        conn.close()


def log_activity(project_id: str, actor_email: str, actor_name: str, action: str, detail: str = "") -> dict[str, Any]:
    conn = _app_conn()
    try:
        aid = f"act_{secrets.token_hex(6)}"
        conn.run(
            """INSERT INTO cc_activity_log (id, project_id, actor_email, actor_name, action, detail)
               VALUES (:id, :pid, :email, :name, :action, :detail)""",
            id=aid,
            pid=project_id,
            email=actor_email.lower(),
            name=actor_name or actor_email.split("@", 1)[0],
            action=action.strip()[:60],
            detail=detail.strip()[:220],
        )
        return {"id": aid, "ok": True}
    finally:
        conn.close()


def list_activity(project_id: str, limit: int = 40) -> list[dict[str, Any]]:
    conn = _app_conn()
    try:
        rows = conn.run(
            """SELECT id, actor_email, actor_name, action, detail, created_at
               FROM cc_activity_log
               WHERE project_id = :pid
               ORDER BY created_at DESC
               LIMIT :lim""",
            pid=project_id,
            lim=min(100, max(1, limit)),
        )
        return [
            {
                "id": str(r[0]),
                "actor_email": str(r[1]),
                "actor_name": str(r[2]),
                "action": str(r[3]),
                "detail": str(r[4] or ""),
                "created_at": str(r[5]),
            }
            for r in rows
        ]
    finally:
        conn.close()

