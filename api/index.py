"""Vercel Serverless Function for CAMPUS CLOUD Online Auth (Google Sign-In & Email OTP).

Uses only the Python standard library so it deploys cleanly on Vercel without
pulling desktop-only dependencies (Docker, pywinpty, SQLite local disk, etc.).
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import smtplib
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler

try:
    from . import db as pg_db
except ImportError:
    import db as pg_db  # type: ignore

_DB_LINK_RE = re.compile(r"^/api/v1/web/projects/([^/]+)/databases(?:/([^/]+))?(?:/(test|tables|schema|query))?$")
_MEMBERS_RE = re.compile(r"^/api/v1/web/projects/([^/]+)/members(?:/([^/]+))?$")
_COLLAB_RE = re.compile(r"^/api/v1/web/projects/([^/]+)/collab/(presence|files|file|sync|activity)$")


def _send_collab_invite_email(
    to_email: str,
    inviter_name: str,
    project_name: str,
    accept_url: str,
    decline_url: str,
    app_url: str,
) -> None:
    host = os.environ.get("CAMPUSCLOUD_SMTP_HOST", "").strip()
    port = int(os.environ.get("CAMPUSCLOUD_SMTP_PORT", "587").strip() or "587")
    user = os.environ.get("CAMPUSCLOUD_SMTP_USER", "").strip()
    password = os.environ.get("CAMPUSCLOUD_SMTP_PASSWORD", "").replace(" ", "").strip()
    from_addr = os.environ.get("CAMPUSCLOUD_SMTP_FROM", "").strip() or user or "noreply@campuscloud.local"
    if not host:
        raise RuntimeError("CAMPUSCLOUD_SMTP_HOST is not configured.")

    msg = EmailMessage()
    msg["Subject"] = f"CAMPUS CLOUD · {inviter_name} invited you to collaborate on {project_name}"
    msg["From"] = f"CAMPUS CLOUD <{from_addr}>"
    msg["To"] = to_email
    msg.set_content(
        f"{inviter_name} has invited you to collaborate on the project '{project_name}' on CAMPUS CLOUD.\n\n"
        f"Accept: {accept_url}\n"
        f"Decline: {decline_url}\n\n"
        f"Open Campus Cloud: {app_url}"
    )
    html_body = f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#090B0C;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F4F5F2;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#090B0C;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#111416;border:1px solid #303735;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid #303735;background:#0D1012;">
              <div style="font-size:16px;font-weight:800;letter-spacing:0.08em;color:#F4F5F2;">CAMPUS CLOUD</div>
              <div style="font-family:Consolas,monospace;font-size:10px;letter-spacing:0.18em;color:#80DDB7;margin-top:3px;">REAL-TIME COLLABORATION INVITE</div>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 28px;">
              <div style="font-size:20px;font-weight:700;color:#F4F5F2;margin-bottom:10px;">You're invited to collaborate</div>
              <div style="font-size:14px;line-height:1.6;color:#A4AAA7;margin-bottom:24px;">
                <strong style="color:#B9F4D5;">{inviter_name}</strong> has invited you to collaborate on the project
                <strong style="color:#F4F5F2;">{project_name}</strong> in Campus Cloud Web Studio.
                Once accepted, you can code together in real time and deploy updates.
              </div>
              <table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:0 auto 24px auto;">
                <tr>
                  <td style="padding:0 8px 0 0;">
                    <a href="{accept_url}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#B9F4D5;color:#090B0C;font-weight:700;font-size:13px;text-decoration:none;">Accept Invitation</a>
                  </td>
                  <td style="padding:0 0 0 8px;">
                    <a href="{decline_url}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#191D20;border:1px solid #5B212A;color:#FCA5A5;font-weight:700;font-size:13px;text-decoration:none;">Decline</a>
                  </td>
                </tr>
              </table>
              <div style="padding:12px 14px;border-radius:10px;background:#191D20;border:1px solid #303735;font-size:12px;color:#727B77;text-align:center;">
                Access is limited strictly to <strong style="color:#F4F5F2;">{project_name}</strong> (max 5 collaborators).
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""
    msg.add_alternative(html_body, subtype="html")
    with smtplib.SMTP(host, port, timeout=15) as server:
        server.starttls()
        if user and password:
            server.login(user, password)
        server.send_message(msg)

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_OTP_TTL_SECONDS = 600  # 10 minutes
_SESSION_TTL_SECONDS = 7 * 24 * 3600  # 7 days


def _secret_key() -> bytes:
    seed = (
        os.environ.get("CAMPUSCLOUD_SESSION_SECRET")
        or os.environ.get("CAMPUSCLOUD_SMTP_PASSWORD")
        or os.environ.get("CAMPUSCLOUD_GOOGLE_CLIENT_ID")
        or "campuscloud-vercel-fallback-key"
    )
    return hashlib.sha256(seed.encode("utf-8")).digest()


def _b64e(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64d(text: str) -> bytes:
    pad = "=" * ((4 - len(text) % 4) % 4)
    return base64.urlsafe_b64decode(text + pad)


def _sign_token(payload: dict) -> str:
    body = _b64e(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = _b64e(hmac.new(_secret_key(), body.encode("ascii"), hashlib.sha256).digest())
    return f"{body}.{sig}"


def _verify_token(token: str) -> dict | None:
    try:
        parts = token.split(".")
        if len(parts) != 2:
            return None
        body, sig = parts
        expected = _b64e(hmac.new(_secret_key(), body.encode("ascii"), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            return None
        data = json.loads(_b64d(body).decode("utf-8"))
        if int(data.get("exp", 0)) < int(time.time()):
            return None
        return data
    except Exception:
        return None


def _send_otp_email(email: str, code: str) -> None:
    host = os.environ.get("CAMPUSCLOUD_SMTP_HOST", "").strip()
    port = int(os.environ.get("CAMPUSCLOUD_SMTP_PORT", "587").strip() or "587")
    user = os.environ.get("CAMPUSCLOUD_SMTP_USER", "").strip()
    password = os.environ.get("CAMPUSCLOUD_SMTP_PASSWORD", "").replace(" ", "").strip()
    from_addr = os.environ.get("CAMPUSCLOUD_SMTP_FROM", "").strip() or user or "noreply@campuscloud.local"
    if not host:
        raise RuntimeError("CAMPUSCLOUD_SMTP_HOST is not configured.")

    msg = EmailMessage()
    msg["Subject"] = f"CAMPUS CLOUD · Your verification code is {code}"
    msg["From"] = f"CAMPUS CLOUD <{from_addr}>"
    msg["To"] = email
    msg.set_content(
        f"Your CAMPUS CLOUD Online verification code is: {code}\n\n"
        "This code expires in 10 minutes. If you did not request it, you can ignore this email."
    )
    digit_cells = "".join(
        f'<td style="padding:0 4px;"><div style="width:42px;height:52px;line-height:52px;'
        f'background:#191D20;border:1px solid #80DDB7;border-radius:10px;'
        f"font-family:'IBM Plex Mono',Consolas,monospace;font-size:24px;font-weight:700;"
        f'color:#B9F4D5;text-align:center;">{ch}</div></td>'
        for ch in code
    )
    html_body = f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#090B0C;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F4F5F2;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#090B0C;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#111416;border:1px solid #303735;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid #303735;background:#0D1012;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <div style="font-size:16px;font-weight:800;letter-spacing:0.08em;color:#F4F5F2;">CAMPUS CLOUD</div>
                    <div style="font-family:Consolas,monospace;font-size:10px;letter-spacing:0.18em;color:#80DDB7;margin-top:3px;">ONLINE ECOSYSTEM · CLOUD AUTH</div>
                  </td>
                  <td align="right">
                    <span style="display:inline-block;padding:5px 10px;border-radius:999px;background:#162922;border:1px solid #80DDB7;font-family:Consolas,monospace;font-size:10px;color:#B9F4D5;">10 MIN EXPIRY</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 28px;">
              <div style="font-size:20px;font-weight:700;color:#F4F5F2;margin-bottom:8px;">Verify your sign-in</div>
              <div style="font-size:13px;line-height:1.6;color:#A4AAA7;margin-bottom:24px;">
                Enter the 6-digit verification code below to unlock your <strong style="color:#F4F5F2;">CAMPUS CLOUD</strong> workspace, Studio files, and connected GitHub &amp; Vercel integrations.
              </div>
              <table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:0 auto 24px auto;">
                <tr>{digit_cells}</tr>
              </table>
              <div style="padding:14px 16px;border-radius:12px;background:#191D20;border:1px solid #303735;font-size:12px;line-height:1.5;color:#A4AAA7;">
                <span style="color:#B9F4D5;font-weight:600;">Security note:</span> Never share this code with anyone. If you did not request access for <span style="color:#F4F5F2;font-family:Consolas,monospace;">{email}</span>, you can safely ignore this email.
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;border-top:1px solid #303735;background:#0D1012;font-family:Consolas,monospace;font-size:11px;color:#727B77;text-align:center;">
              YOUR PC. YOUR CLOUD. YOUR INFRASTRUCTURE.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""
    msg.add_alternative(html_body, subtype="html")
    with smtplib.SMTP(host, port, timeout=12) as server:
        server.starttls()
        if user and password:
            server.login(user, password)
        server.send_message(msg)


def _issue_session(email: str, name: str) -> tuple[str, str]:
    now = int(time.time())
    exp = now + _SESSION_TTL_SECONDS
    token = _sign_token({"sub": email, "name": name, "exp": exp})
    expires_at = datetime.fromtimestamp(exp, tz=timezone.utc).isoformat()
    return token, expires_at


class handler(BaseHTTPRequestHandler):
    def _send_json(self, status_code: int, data: dict, cookies: list[str] | None = None) -> None:
        raw = json.dumps(data).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        if cookies:
            for c in cookies:
                self.send_header("Set-Cookie", c)
        self.end_headers()
        self.wfile.write(raw)

    def _read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length <= 0:
            return {}
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def _cookies(self) -> dict[str, str]:
        raw = self.headers.get("Cookie", "")
        if not raw:
            return {}
        jar = SimpleCookie()
        jar.load(raw)
        return {k: v.value for k, v in jar.items()}

    def _extract_session_token(self) -> str | None:
        auth = self.headers.get("Authorization", "")
        if auth.lower().startswith("bearer "):
            return auth[7:].strip()
        return self._cookies().get("campuscloud_session")

    def _require_user(self) -> str | None:
        tok = self._extract_session_token()
        data = _verify_token(tok) if tok else None
        if not data:
            self._send_json(401, {"detail": {"code": "UNAUTHORIZED", "message": "Sign in required."}})
            return None
        return str(data.get("sub") or data.get("email") or "").strip().lower() or None

    def _send_html(self, status_code: int, html: str) -> None:
        raw = html.encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _base_url(self) -> str:
        proto = self.headers.get("X-Forwarded-Proto") or "https"
        host = self.headers.get("X-Forwarded-Host") or self.headers.get("Host") or "cloudcampuss.vercel.app"
        return f"{proto}://{host}"

    def _path(self) -> str:
        return urllib.parse.urlparse(self.path).path.rstrip("/")

    def do_GET(self) -> None:
        path = self._path()
        if path == "/api/v1/web/collab/respond":
            qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            tok = (qs.get("token", [""])[0] or "").strip()
            action = (qs.get("action", [""])[0] or "").strip().lower()
            app_url = f"{self._base_url()}/online/projects"
            try:
                res = pg_db.respond_project_invite(tok, action)
                accepted = res["status"] == "accepted"
                accent = "#B9F4D5" if accepted else "#FCA5A5"
                title = "Invitation Accepted!" if accepted else "Invitation Declined"
                msg = (
                    f"You now have live collaborator access to <strong>{res['project_name']}</strong>."
                    if accepted
                    else f"You declined the invitation to <strong>{res['project_name']}</strong>."
                )
                self._send_html(
                    200,
                    f"""<!doctype html><html><head><title>{title} · CAMPUS CLOUD</title></head>
                    <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#090B0C;color:#F4F5F2;font-family:system-ui,sans-serif;padding:24px;">
                      <div style="max-width:440px;width:100%;background:#111416;border:1px solid #303735;border-radius:18px;padding:32px;text-align:center;">
                        <div style="font-family:monospace;font-size:11px;letter-spacing:0.16em;color:{accent};margin-bottom:10px;">CAMPUS CLOUD · COLLABORATION</div>
                        <h1 style="margin:0 0 10px;font-size:24px;">{title}</h1>
                        <p style="margin:0 0 24px;font-size:14px;color:#A4AAA7;line-height:1.6;">{msg}</p>
                        <a href="{app_url}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#B9F4D5;color:#090B0C;font-weight:700;text-decoration:none;font-size:13px;">Open Campus Cloud</a>
                      </div>
                    </body></html>""",
                )
            except Exception as exc:
                self._send_html(
                    400,
                    f"""<!doctype html><html><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#090B0C;color:#FCA5A5;font-family:monospace;padding:24px;">
                      <div>Invitation error: {exc}</div></body></html>""",
                )
            return

        if path == "/api/v1/web/collab/shared-projects":
            owner = self._require_user()
            if not owner:
                return
            if not pg_db.get_database_url():
                self._send_json(200, {"items": []})
                return
            try:
                self._send_json(200, {"items": pg_db.list_shared_projects_for_user(owner)})
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        m_mem = _MEMBERS_RE.match(path)
        if m_mem and not m_mem.group(2):
            owner = self._require_user()
            if not owner:
                return
            tok = self._extract_session_token()
            sess = _verify_token(tok) if tok else None
            rname = str((sess or {}).get("name") or owner.split("@", 1)[0])
            qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            pname = (qs.get("project_name", [""])[0] or "").strip()
            try:
                self._send_json(200, pg_db.list_project_members(m_mem.group(1), owner, pname, rname))
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        m_col = _COLLAB_RE.match(path)
        if m_col and m_col.group(2) == "activity":
            owner = self._require_user()
            if not owner:
                return
            try:
                self._send_json(200, {"items": pg_db.list_activity(m_col.group(1))})
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        if m_col and m_col.group(2) == "files":
            owner = self._require_user()
            if not owner:
                return
            try:
                self._send_json(200, {"items": pg_db.list_collab_files(m_col.group(1))})
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        if m_col and m_col.group(2) == "file":
            owner = self._require_user()
            if not owner:
                return
            qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            fpath = (qs.get("path", [""])[0] or "").strip()
            if not fpath:
                self._send_json(400, {"detail": {"code": "MISSING_PATH", "message": "path query param required"}})
                return
            try:
                item = pg_db.get_collab_file(m_col.group(1), fpath)
                self._send_json(200, {"item": item})
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        if path == "/api/v1/web/db/status":
            self._send_json(200, {"configured": bool(pg_db.get_database_url())})
            return

        if path == "/api/v1/web/admin/users":
            owner = self._require_user()
            if not owner:
                return
            admins_raw = os.environ.get("CAMPUSCLOUD_ADMIN_EMAILS", "harshalmehta1128@gmail.com")
            admins = {e.strip().lower() for e in admins_raw.split(",") if e.strip()}
            if owner not in admins:
                self._send_json(403, {"detail": {"code": "FORBIDDEN", "message": "Admin access required."}})
                return
            if not pg_db.get_database_url():
                self._send_json(200, {"is_admin": True, "db_enabled": False, "total_users": 0, "users": []})
                return
            try:
                users = pg_db.list_all_users()
                self._send_json(200, {"is_admin": True, "db_enabled": True, "total_users": len(users), "users": users})
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        if path == "/api/v1/web/cloud/state":
            owner = self._require_user()
            if not owner:
                return
            if not pg_db.get_database_url():
                self._send_json(200, {"db_enabled": False, "projects": [], "integrations": None})
                return
            try:
                self._send_json(200, pg_db.fetch_cloud_state(owner))
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        m_db = _DB_LINK_RE.match(path)
        if m_db:
            owner = self._require_user()
            if not owner:
                return
            project_id, db_id, action = m_db.group(1), m_db.group(2), m_db.group(3)
            try:
                if not db_id:
                    items = pg_db.list_db_links(owner, project_id)
                    self._send_json(200, {"items": items})
                    return
                if action == "tables":
                    conn_url = pg_db.get_db_link_url(owner, project_id, db_id)
                    self._send_json(200, pg_db.list_pg_tables(conn_url))
                    return
                if action == "schema":
                    conn_url = pg_db.get_db_link_url(owner, project_id, db_id)
                    self._send_json(200, pg_db.get_pg_schema(conn_url))
                    return
            except LookupError as exc:
                self._send_json(404, {"detail": {"code": "NOT_FOUND", "message": str(exc)}})
                return
            except Exception as exc:
                self._send_json(400, {"detail": {"code": "PG_ERROR", "message": str(exc)}})
                return

        if path == "/api/v1/web/auth/config":
            google_id = os.environ.get("CAMPUSCLOUD_GOOGLE_CLIENT_ID", "").strip() or None
            smtp_host = os.environ.get("CAMPUSCLOUD_SMTP_HOST", "").strip()
            self._send_json(
                200,
                {
                    "google_enabled": bool(google_id),
                    "google_client_id": google_id,
                    "smtp_enabled": bool(smtp_host),
                },
            )
            return

        if path == "/api/v1/auth/status":
            tok = self._extract_session_token()
            data = _verify_token(tok) if tok else None
            if data:
                self._send_json(
                    200,
                    {
                        "initialized": True,
                        "authenticated": True,
                        "username": data.get("name") or data.get("sub"),
                    },
                )
            else:
                self._send_json(
                    200,
                    {"initialized": True, "authenticated": False, "username": None},
                )
            return

        if path == "/api/v1/downloads/info":
            self._send_json(
                200,
                {
                    "available": False,
                    "coming_soon": True,
                    "platform": "windows-x64",
                    "filename": "CampusCloudDesktopSetup.exe",
                    "size_bytes": 0,
                    "sha256": None,
                    "download_url": None,
                },
            )
            return

        self._send_json(404, {"detail": {"code": "NOT_FOUND", "message": f"No handler for {path}"}})

    def do_DELETE(self) -> None:
        path = self._path()
        m_mem = _MEMBERS_RE.match(path)
        if m_mem and m_mem.group(2):
            owner = self._require_user()
            if not owner:
                return
            try:
                pg_db.remove_project_member(m_mem.group(1), owner, m_mem.group(2))
                self._send_json(200, {"deleted": m_mem.group(2)})
            except PermissionError as exc:
                self._send_json(403, {"detail": {"code": "FORBIDDEN", "message": str(exc)}})
            except Exception as exc:
                self._send_json(400, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        m_db = _DB_LINK_RE.match(path)
        if m_db and m_db.group(2) and not m_db.group(3):
            owner = self._require_user()
            if not owner:
                return
            try:
                pg_db.delete_db_link(owner, m_db.group(1), m_db.group(2))
                self._send_json(200, {"deleted": m_db.group(2)})
            except Exception as exc:
                self._send_json(400, {"detail": {"code": "PG_ERROR", "message": str(exc)}})
            return
        self._send_json(404, {"detail": {"code": "NOT_FOUND", "message": f"No handler for {path}"}})

    def do_PUT(self) -> None:
        path = self._path()
        m_col = _COLLAB_RE.match(path)
        if m_col and m_col.group(2) == "file":
            owner = self._require_user()
            if not owner:
                return
            body = self._read_json()
            fpath = str(body.get("path") or "").strip()
            content = str(body.get("content") or "")
            if not fpath:
                self._send_json(400, {"detail": {"code": "INVALID_PATH", "message": "File path required."}})
                return
            try:
                pg_db.upsert_collab_file(m_col.group(1), fpath, content, owner)
                self._send_json(200, {"ok": True, "path": fpath})
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return
        self._send_json(404, {"detail": {"code": "NOT_FOUND", "message": f"No handler for {path}"}})

    def do_POST(self) -> None:
        path = self._path()

        m_mem = _MEMBERS_RE.match(path)
        if m_mem and not m_mem.group(2):
            owner = self._require_user()
            if not owner:
                return
            tok = self._extract_session_token()
            sess = _verify_token(tok) if tok else None
            owner_name = str((sess or {}).get("name") or owner.split("@", 1)[0])
            body = self._read_json()
            member_email = str(body.get("email") or "").strip().lower()
            project_name = str(body.get("project_name") or m_mem.group(1)).strip()
            if not _EMAIL_RE.match(member_email):
                self._send_json(400, {"detail": {"code": "INVALID_EMAIL", "message": "Enter a valid Gmail/email address."}})
                return
            try:
                created = pg_db.invite_project_member(
                    project_id=m_mem.group(1),
                    project_name=project_name,
                    owner_email=owner,
                    owner_name=owner_name,
                    member_email=member_email,
                )
                base = self._base_url()
                accept_url = f"{base}/api/v1/web/collab/respond?token={urllib.parse.quote(created['invite_token'])}&action=accept"
                decline_url = f"{base}/api/v1/web/collab/respond?token={urllib.parse.quote(created['invite_token'])}&action=decline"
                email_sent = False
                email_error = None
                try:
                    _send_collab_invite_email(member_email, owner_name, project_name, accept_url, decline_url, f"{base}/online/projects")
                    email_sent = True
                except Exception as exc:
                    email_error = str(exc)
                self._send_json(
                    200,
                    {
                        "id": created["id"],
                        "member_email": created["member_email"],
                        "member_name": created["member_name"],
                        "role": created["role"],
                        "status": created["status"],
                        "color": created["color"],
                        "email_sent": email_sent,
                        "email_error": email_error,
                    },
                )
            except PermissionError as exc:
                self._send_json(403, {"detail": {"code": "FORBIDDEN", "message": str(exc)}})
            except ValueError as exc:
                self._send_json(400, {"detail": {"code": "INVALID_INVITE", "message": str(exc)}})
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        m_col = _COLLAB_RE.match(path)
        if m_col and m_col.group(2) == "activity":
            owner = self._require_user()
            if not owner:
                return
            tok = self._extract_session_token()
            sess = _verify_token(tok) if tok else None
            aname = str((sess or {}).get("name") or owner.split("@", 1)[0])
            body = self._read_json()
            try:
                self._send_json(
                    200,
                    pg_db.log_activity(
                        project_id=m_col.group(1),
                        actor_email=owner,
                        actor_name=aname,
                        action=str(body.get("action") or "updated"),
                        detail=str(body.get("detail") or ""),
                    ),
                )
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        if m_col and m_col.group(2) == "sync":
            owner = self._require_user()
            if not owner:
                return
            body = self._read_json()
            proj = body.get("project") if isinstance(body.get("project"), dict) else {}
            proj["id"] = m_col.group(1)
            files = body.get("files") if isinstance(body.get("files"), dict) else {}
            try:
                self._send_json(200, pg_db.sync_collab_project(owner, proj, files))
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        if m_col and m_col.group(2) == "presence":
            owner = self._require_user()
            if not owner:
                return
            tok = self._extract_session_token()
            sess = _verify_token(tok) if tok else None
            uname = str((sess or {}).get("name") or owner.split("@", 1)[0])
            body = self._read_json()
            try:
                peers = pg_db.heartbeat_presence(
                    project_id=m_col.group(1),
                    user_email=owner,
                    user_name=uname,
                    active_file=str(body.get("active_file") or ""),
                    cursor_line=int(body.get("cursor_line") or 1),
                    cursor_col=int(body.get("cursor_col") or 1),
                    color=str(body.get("color") or "#80DDB7"),
                    mouse_x=float(body.get("mouse_x") if body.get("mouse_x") is not None else -1),
                    mouse_y=float(body.get("mouse_y") if body.get("mouse_y") is not None else -1),
                )
                self._send_json(200, {"peers": peers, "self_email": owner})
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        if path == "/api/v1/web/cloud/sync":
            owner = self._require_user()
            if not owner:
                return
            if not pg_db.get_database_url():
                self._send_json(200, {"ok": False, "db_enabled": False})
                return
            try:
                res = pg_db.sync_cloud_state(owner, self._read_json())
                self._send_json(200, res)
            except Exception as exc:
                self._send_json(500, {"detail": {"code": "DB_ERROR", "message": str(exc)}})
            return

        m_db = _DB_LINK_RE.match(path)
        if m_db:
            owner = self._require_user()
            if not owner:
                return
            project_id, db_id, action = m_db.group(1), m_db.group(2), m_db.group(3)
            body = self._read_json()
            try:
                if not db_id:
                    label = str(body.get("label") or "").strip()
                    conn_url = str(body.get("connection_string") or "").strip()
                    provider = str(body.get("provider") or "postgres").strip()
                    if not label or not conn_url:
                        self._send_json(400, {"detail": {"code": "INVALID_INPUT", "message": "Label and PostgreSQL URL are required."}})
                        return
                    item = pg_db.save_db_link(owner, project_id, label, conn_url, provider)
                    self._send_json(200, item)
                    return
                if action == "test":
                    conn_url = pg_db.get_db_link_url(owner, project_id, db_id)
                    self._send_json(200, pg_db.test_pg_connection(conn_url))
                    return
                if action == "query":
                    conn_url = pg_db.get_db_link_url(owner, project_id, db_id)
                    sql = str(body.get("sql") or "")
                    self._send_json(200, pg_db.run_pg_query(conn_url, sql))
                    return
            except LookupError as exc:
                self._send_json(404, {"detail": {"code": "NOT_FOUND", "message": str(exc)}})
                return
            except Exception as exc:
                self._send_json(400, {"detail": {"code": "PG_ERROR", "message": str(exc)}})
                return

        if path == "/api/v1/auth/logout":
            clear = "campuscloud_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure"
            self._send_json(200, {"ok": True}, cookies=[clear])
            return

        if path == "/api/v1/web/auth/otp/request":
            body = self._read_json()
            email = str(body.get("email", "")).strip().lower()
            if not _EMAIL_RE.match(email):
                self._send_json(400, {"detail": {"code": "INVALID_EMAIL", "message": "Enter a valid email address."}})
                return

            code = f"{secrets.randbelow(900000) + 100000}"
            try:
                _send_otp_email(email, code)
            except Exception as exc:
                self._send_json(502, {"detail": {"code": "SMTP_FAILED", "message": f"Failed to send OTP email: {exc}"}})
                return

            exp = int(time.time()) + _OTP_TTL_SECONDS
            code_hash = hashlib.sha256(f"{email}:{code}".encode("utf-8")).hexdigest()
            challenge = _sign_token({"email": email, "h": code_hash, "exp": exp})
            cookie = f"cc_otp_challenge={challenge}; Path=/; Max-Age={_OTP_TTL_SECONDS}; HttpOnly; SameSite=Lax; Secure"
            self._send_json(
                200,
                {"sent": True, "email": email, "delivery": "smtp", "challenge": challenge},
                cookies=[cookie],
            )
            return

        if path == "/api/v1/web/auth/otp/verify":
            body = self._read_json()
            email = str(body.get("email", "")).strip().lower()
            code = str(body.get("code", "")).strip()
            challenge = str(body.get("challenge") or "").strip() or self._cookies().get("cc_otp_challenge", "")
            if not challenge:
                self._send_json(
                    401,
                    {"detail": {"code": "OTP_MISSING_CHALLENGE", "message": "OTP session missing. Click Resend OTP and try again."}},
                )
                return
            payload = _verify_token(challenge)
            if not payload:
                self._send_json(
                    401,
                    {"detail": {"code": "OTP_EXPIRED", "message": "OTP expired or invalid session. Click Resend OTP."}},
                )
                return
            expected_hash = hashlib.sha256(f"{email}:{code}".encode("utf-8")).hexdigest()
            if payload.get("email") != email or not hmac.compare_digest(str(payload.get("h", "")), expected_hash):
                self._send_json(
                    401,
                    {"detail": {"code": "OTP_INVALID", "message": "Incorrect 6-digit code. Please check your latest email."}},
                )
                return

            name = email.split("@", 1)[0]
            try:
                pg_db.record_user_login(email, name, "otp")
            except Exception:
                pass
            token, expires_at = _issue_session(email, name)
            session_cookie = f"campuscloud_session={token}; Path=/; Max-Age={_SESSION_TTL_SECONDS}; HttpOnly; SameSite=Lax; Secure"
            clear_otp = "cc_otp_challenge=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure"
            self._send_json(
                200,
                {"token": token, "username": name, "email": email, "expires_at": expires_at},
                cookies=[session_cookie, clear_otp],
            )
            return

        if path == "/api/v1/web/auth/google":
            google_client_id = os.environ.get("CAMPUSCLOUD_GOOGLE_CLIENT_ID", "").strip()
            if not google_client_id:
                self._send_json(
                    503,
                    {
                        "detail": {
                            "code": "GOOGLE_NOT_CONFIGURED",
                            "message": "Set CAMPUSCLOUD_GOOGLE_CLIENT_ID to enable One-Click Google Sign-In.",
                        }
                    },
                )
                return

            body = self._read_json()
            id_token = str(body.get("id_token", "")).strip()
            access_token = str(body.get("access_token", "")).strip()

            if access_token:
                qs = urllib.parse.urlencode({"access_token": access_token})
                req = urllib.request.Request(f"https://oauth2.googleapis.com/tokeninfo?{qs}", method="GET")
                try:
                    with urllib.request.urlopen(req, timeout=10) as resp:
                        token_info = json.loads(resp.read().decode("utf-8"))
                except Exception:
                    self._send_json(401, {"detail": {"code": "GOOGLE_TOKEN_INVALID", "message": "Invalid Google access token."}})
                    return
                aud_match = token_info.get("aud") == google_client_id or token_info.get("azp") == google_client_id
                if not aud_match:
                    self._send_json(401, {"detail": {"code": "GOOGLE_TOKEN_UNVERIFIED", "message": "Google token audience mismatch."}})
                    return
                ureq = urllib.request.Request(
                    "https://www.googleapis.com/oauth2/v3/userinfo",
                    headers={"Authorization": f"Bearer {access_token}"},
                    method="GET",
                )
                try:
                    with urllib.request.urlopen(ureq, timeout=10) as resp:
                        info = json.loads(resp.read().decode("utf-8"))
                except Exception:
                    self._send_json(401, {"detail": {"code": "GOOGLE_USERINFO_FAILED", "message": "Failed to fetch Google profile."}})
                    return
                if str(info.get("email_verified")).lower() != "true":
                    self._send_json(401, {"detail": {"code": "GOOGLE_TOKEN_UNVERIFIED", "message": "Google account email is not verified."}})
                    return
            else:
                qs = urllib.parse.urlencode({"id_token": id_token})
                req = urllib.request.Request(f"https://oauth2.googleapis.com/tokeninfo?{qs}", method="GET")
                try:
                    with urllib.request.urlopen(req, timeout=10) as resp:
                        info = json.loads(resp.read().decode("utf-8"))
                except Exception:
                    self._send_json(401, {"detail": {"code": "GOOGLE_TOKEN_INVALID", "message": "Invalid Google ID token."}})
                    return

                if info.get("aud") != google_client_id or str(info.get("email_verified")).lower() != "true":
                    self._send_json(
                        401,
                        {"detail": {"code": "GOOGLE_TOKEN_UNVERIFIED", "message": "Google account could not be verified."}},
                    )
                    return

            email = str(info.get("email", "")).strip().lower()
            name = str(info.get("name") or email.split("@", 1)[0])
            try:
                pg_db.record_user_login(email, name, "google")
            except Exception:
                pass
            token, expires_at = _issue_session(email, name)
            session_cookie = f"campuscloud_session={token}; Path=/; Max-Age={_SESSION_TTL_SECONDS}; HttpOnly; SameSite=Lax; Secure"
            self._send_json(
                200,
                {"token": token, "username": name, "email": email, "expires_at": expires_at},
                cookies=[session_cookie],
            )
            return

        self._send_json(404, {"detail": {"code": "NOT_FOUND", "message": f"No handler for {path}"}})

