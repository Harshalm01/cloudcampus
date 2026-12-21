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

    def _path(self) -> str:
        return urllib.parse.urlparse(self.path).path.rstrip("/")

    def do_GET(self) -> None:
        path = self._path()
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

    def do_POST(self) -> None:
        path = self._path()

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

