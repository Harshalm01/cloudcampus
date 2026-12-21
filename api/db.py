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

