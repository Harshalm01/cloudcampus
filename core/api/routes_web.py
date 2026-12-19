"""CAMPUS CLOUD Web Mode APIs: multi-user auth, isolated workspaces, Studio files, and ZIP import/export."""

from __future__ import annotations

import hashlib
import io
import json
import re
import secrets
import shutil
import smtplib
import urllib.parse
import urllib.request
import zipfile
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from core.auth.secrets import decrypt_secret, encrypt_secret
from core.auth.service import (
    create_session,
    get_current_user,
    hash_password,
    record_audit,
    verify_password,
)
from core.config import get_settings
from core.database.models import (
    EmailOtpCode,
    User,
    UserIntegration,
    WebAccount,
    WebDatabaseLink,
    WebDeployment,
    WebEnvVar,
    WebProject,
)
from core.database.session import get_db
from core.studio.files.service import (
    FileConflictError,
    WorkspaceSecurityError,
    build_tree,
    create_entry,
    delete_entry,
    read_file,
    rename_entry,
    resolve_safe_path,
    search_workspace,
    write_file_atomic,
)
from core.studio.workspace.manager import TEMPLATES, create_from_template
from core.web import github as gh_svc
from engines.loader import load_engine_module


def get_vercel_provider():
    mod = load_engine_module("deploy-providers", "vercel")
    return mod.VercelDeploymentProvider()

router = APIRouter(prefix="/api/v1/web", tags=["web-mode"])

_MAX_ZIP_BYTES = 25 * 1024 * 1024  # 25 MB
_WEB_TEMPLATES = {
    "static": "HTML / CSS / JS",
    "vite": "React + Vite",
    "node": "Node.js Backend",
    "express": "Express.js API",
    "fastapi": "Python FastAPI",
    "python": "Python Script",
}


def _web_workspace_dir(user_id: str, slug: str) -> Path:
    root = get_settings().data_dir / "web_workspaces" / user_id / slug
    root.mkdir(parents=True, exist_ok=True)
    return root


def _get_owned_project(db: Session, project_id: str, user: User) -> WebProject:
    proj = db.get(WebProject, project_id)
    if not proj or proj.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Web project not found."},
        )
    return proj


def _serialize_web_project(p: WebProject) -> dict:
    return {
        "id": p.id,
        "name": p.name,
        "slug": p.slug,
        "description": p.description,
        "framework": p.framework,
        "language": p.language,
        "source_type": p.source_type,
        "repo_full_name": p.repo_full_name,
        "branch": p.branch,
        "production_url": p.production_url,
        "preview_url": p.preview_url,
        "created_at": p.created_at.isoformat() if p.created_at else None,
        "updated_at": p.updated_at.isoformat() if p.updated_at else None,
    }


def _handle_fs_err(exc: Exception) -> HTTPException:
    if isinstance(exc, WorkspaceSecurityError):
        return HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail={"code": "PATH_DENIED", "message": str(exc)})
    if isinstance(exc, FileConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"code": "FILE_CONFLICT", "message": str(exc)})
    if isinstance(exc, FileNotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": str(exc)})
    if isinstance(exc, FileExistsError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"code": "ALREADY_EXISTS", "message": str(exc)})
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "FS_ERROR", "message": str(exc)})


class WebAuthRequest(BaseModel):
    username: str = Field(min_length=2, max_length=64, pattern=r"^[a-zA-Z0-9_-]+$")
    password: str = Field(min_length=6, max_length=128)


class OtpRequestPayload(BaseModel):
    email: str = Field(min_length=5, max_length=255)


class OtpVerifyPayload(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


class GoogleAuthPayload(BaseModel):
    id_token: str = Field(min_length=10)


_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _normalize_email(raw: str) -> str:
    email = raw.strip().lower()
    if not _EMAIL_RE.match(email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_EMAIL", "message": "Enter a valid email address."},
        )
    return email


def _otp_hash(email: str, code: str) -> str:
    return hashlib.sha256(f"{email}:{code}".encode("utf-8")).hexdigest()


def _find_or_create_web_account(
    db: Session,
    email: str,
    provider: str,
    display_name: str | None = None,
    avatar_url: str | None = None,
) -> tuple[User, WebAccount]:
    acct = db.scalar(select(WebAccount).where(WebAccount.email == email))
    if acct:
        user = db.get(User, acct.user_id)
        if user:
            if display_name and not acct.display_name:
                acct.display_name = display_name
            if avatar_url and acct.avatar_url != avatar_url:
                acct.avatar_url = avatar_url
            db.commit()
            db.refresh(acct)
            return user, acct

    local = re.sub(r"[^a-zA-Z0-9_-]", "-", email.split("@", 1)[0]).strip("-") or "user"
    uname = f"{local[:32]}-{secrets.token_hex(3)}"
    while db.scalar(select(User).where(User.username == uname)):
        uname = f"{local[:32]}-{secrets.token_hex(4)}"

    user = User(username=uname, password_hash=hash_password(secrets.token_urlsafe(32)))
    db.add(user)
    db.flush()

    acct = WebAccount(
        user_id=user.id,
        email=email,
        provider=provider,
        display_name=display_name or email.split("@", 1)[0],
        avatar_url=avatar_url,
    )
    db.add(acct)
    db.commit()
    db.refresh(user)
    db.refresh(acct)
    return user, acct


def _send_otp_email(email: str, code: str) -> bool:
    settings = get_settings()
    if not settings.smtp_host:
        return False
    msg = EmailMessage()
    msg["Subject"] = f"CAMPUS CLOUD · Your verification code is {code}"
    msg["From"] = f"CAMPUS CLOUD <{settings.smtp_from or settings.smtp_user or 'noreply@campuscloud.local'}>"
    msg["To"] = email
    msg.set_content(
        f"Your CAMPUS CLOUD Online verification code is: {code}\n\n"
        "This code expires in 10 minutes. If you did not request it, you can ignore this email."
    )
    digit_cells = "".join(
        f'<td style="padding:0 4px;"><div style="width:42px;height:52px;line-height:52px;'
        f'background:#191D20;border:1px solid #80DDB7;border-radius:10px;'
        f'font-family:\'IBM Plex Mono\',Consolas,monospace;font-size:24px;font-weight:700;'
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
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
        server.starttls()
        if settings.smtp_user and settings.smtp_password:
            server.login(settings.smtp_user, settings.smtp_password)
        server.send_message(msg)
    return True


class CreateWebProjectRequest(BaseModel):
    name: str = Field(min_length=2, max_length=64)
    description: str | None = Field(default=None, max_length=300)
    template_id: str = "static"


class WebWriteFileRequest(BaseModel):
    path: str
    content: str
    expected_sha256: str | None = None


class WebCreateEntryRequest(BaseModel):
    path: str
    type: str = Field(default="file", pattern=r"^(file|directory)$")


class WebRenameEntryRequest(BaseModel):
    old_path: str
    new_path: str


# --- Multi-User Web Auth ---

@router.post("/auth/register", status_code=status.HTTP_201_CREATED)
def register_web_user(
    payload: WebAuthRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    if db.scalar(select(User).where(User.username == payload.username)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "USERNAME_TAKEN", "message": "Username is already registered."},
        )
    user = User(username=payload.username, password_hash=hash_password(payload.password))
    db.add(user)
    db.commit()
    db.refresh(user)

    client_ip = request.client.host if request.client else "127.0.0.1"
    token, expires_at = create_session(db, user, client_ip=client_ip)
    record_audit(db, action="web.auth.register", actor=user.username, target_type="user", target_id=user.id, client_ip=client_ip)
    response.set_cookie(key="campuscloud_session", value=token, httponly=True, samesite="lax")
    return {"token": token, "username": user.username, "expires_at": expires_at.isoformat()}


@router.post("/auth/login")
def login_web_user(
    payload: WebAuthRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    client_ip = request.client.host if request.client else "127.0.0.1"
    user = db.scalar(select(User).where(User.username == payload.username))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail={"code": "INVALID_CREDENTIALS", "message": "Invalid username or password."})

    token, expires_at = create_session(db, user, client_ip=client_ip)
    record_audit(db, action="web.auth.login", actor=user.username, target_type="user", target_id=user.id, client_ip=client_ip)
    response.set_cookie(key="campuscloud_session", value=token, httponly=True, samesite="lax")
    return {"token": token, "username": user.username, "expires_at": expires_at.isoformat()}


@router.get("/auth/config")
def web_auth_config() -> dict:
    settings = get_settings()
    return {
        "google_enabled": bool(settings.google_client_id),
        "google_client_id": settings.google_client_id,
        "smtp_enabled": bool(settings.smtp_host),
    }


@router.post("/auth/otp/request")
def request_email_otp(
    payload: OtpRequestPayload,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    email = _normalize_email(payload.email)
    code = f"{secrets.randbelow(900000) + 100000}"
    otp_row = EmailOtpCode(
        email=email,
        code_hash=_otp_hash(email, code),
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
    )
    db.add(otp_row)
    db.commit()

    sent_smtp = False
    if get_settings().smtp_host:
        try:
            sent_smtp = _send_otp_email(email, code)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail={"code": "SMTP_FAILED", "message": f"Failed to send OTP email: {exc}"},
            ) from exc

    client_host = request.client.host if request.client else "127.0.0.1"
    is_local = client_host in ("127.0.0.1", "::1", "localhost", "testclient")
    if not sent_smtp and not is_local:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "EMAIL_NOT_CONFIGURED",
                "message": "Email OTP delivery requires CAMPUSCLOUD_SMTP_HOST to be configured on the server.",
            },
        )

    out: dict = {
        "sent": True,
        "email": email,
        "delivery": "smtp" if sent_smtp else "local_dev",
    }
    if not sent_smtp and is_local:
        out["dev_otp"] = code
    return out


@router.post("/auth/otp/verify")
def verify_email_otp(
    payload: OtpVerifyPayload,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    email = _normalize_email(payload.email)
    otp_row = db.scalar(
        select(EmailOtpCode)
        .where(EmailOtpCode.email == email, EmailOtpCode.consumed.is_(False))
        .order_by(desc(EmailOtpCode.created_at))
    )
    now = datetime.now(timezone.utc)
    if not otp_row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "OTP_INVALID", "message": "Invalid or expired OTP code."},
        )
    exp = otp_row.expires_at if otp_row.expires_at.tzinfo else otp_row.expires_at.replace(tzinfo=timezone.utc)
    if exp < now or otp_row.code_hash != _otp_hash(email, payload.code.strip()):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "OTP_INVALID", "message": "Invalid or expired OTP code."},
        )

    otp_row.consumed = True
    db.commit()

    user, acct = _find_or_create_web_account(db, email=email, provider="email_otp")
    client_ip = request.client.host if request.client else "127.0.0.1"
    token, expires_at = create_session(db, user, client_ip=client_ip)
    record_audit(db, action="web.auth.otp", actor=acct.email, target_type="user", target_id=user.id, client_ip=client_ip)
    response.set_cookie(key="campuscloud_session", value=token, httponly=True, samesite="lax")
    return {
        "token": token,
        "username": acct.display_name or acct.email,
        "email": acct.email,
        "expires_at": expires_at.isoformat(),
    }


@router.post("/auth/google")
def google_sign_in(
    payload: GoogleAuthPayload,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    settings = get_settings()
    if not settings.google_client_id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "GOOGLE_NOT_CONFIGURED",
                "message": "Set CAMPUSCLOUD_GOOGLE_CLIENT_ID to enable One-Click Google Sign-In.",
            },
        )
    qs = urllib.parse.urlencode({"id_token": payload.id_token})
    req = urllib.request.Request(f"https://oauth2.googleapis.com/tokeninfo?{qs}", method="GET")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            info = json.loads(resp.read().decode("utf-8"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "GOOGLE_TOKEN_INVALID", "message": "Invalid Google ID token."},
        ) from exc

    if info.get("aud") != settings.google_client_id or str(info.get("email_verified")).lower() != "true":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "GOOGLE_TOKEN_UNVERIFIED", "message": "Google account could not be verified."},
        )

    email = _normalize_email(str(info.get("email", "")))
    user, acct = _find_or_create_web_account(
        db,
        email=email,
        provider="google",
        display_name=info.get("name"),
        avatar_url=info.get("picture"),
    )
    client_ip = request.client.host if request.client else "127.0.0.1"
    token, expires_at = create_session(db, user, client_ip=client_ip)
    record_audit(db, action="web.auth.google", actor=acct.email, target_type="user", target_id=user.id, client_ip=client_ip)
    response.set_cookie(key="campuscloud_session", value=token, httponly=True, samesite="lax")
    return {
        "token": token,
        "username": acct.display_name or acct.email,
        "email": acct.email,
        "expires_at": expires_at.isoformat(),
    }


# --- Web Projects & Templates ---

@router.get("/templates")
def list_web_templates(_user: User = Depends(get_current_user)) -> dict:
    return {"items": [{"id": k, "label": v} for k, v in _WEB_TEMPLATES.items() if k in TEMPLATES]}


@router.get("/projects")
def list_web_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    rows = db.scalars(
        select(WebProject).where(WebProject.user_id == current_user.id).order_by(desc(WebProject.updated_at))
    ).all()
    return {"items": [_serialize_web_project(p) for p in rows]}


@router.post("/projects", status_code=status.HTTP_201_CREATED)
def create_web_project(
    payload: CreateWebProjectRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    if payload.template_id not in _WEB_TEMPLATES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "INVALID_TEMPLATE", "message": "Unsupported Web Mode template."})

    importer = load_engine_module("deployment-engine", "importer")
    slug = importer.make_slug(payload.name)
    if db.scalar(select(WebProject).where(WebProject.user_id == current_user.id, WebProject.slug == slug)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"code": "PROJECT_EXISTS", "message": "You already have a project with this name."})

    ws_dir = _web_workspace_dir(current_user.id, slug)
    create_from_template(payload.template_id, ws_dir)

    # Write shared interoperability manifest (campuscloud.json)
    manifest = {
        "name": payload.name.strip(),
        "slug": slug,
        "framework": payload.template_id,
        "mode": "web",
    }
    (ws_dir / "campuscloud.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    lang = "python" if payload.template_id in ("python", "fastapi") else "javascript"
    proj = WebProject(
        user_id=current_user.id,
        name=payload.name.strip(),
        slug=slug,
        description=payload.description,
        framework=payload.template_id,
        language=lang,
        source_type="template",
        workspace_path=str(ws_dir),
    )
    db.add(proj)
    db.commit()
    db.refresh(proj)

    record_audit(db, action="web.project.create", actor=current_user.username, target_type="web_project", target_id=proj.id, details=proj.name, client_ip=request.client.host if request.client else "127.0.0.1")
    return _serialize_web_project(proj)


@router.get("/projects/{project_id}")
def get_web_project(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    return _serialize_web_project(_get_owned_project(db, project_id, current_user))


@router.delete("/projects/{project_id}")
def delete_web_project(
    project_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = _get_owned_project(db, project_id, current_user)
    ws_dir = Path(proj.workspace_path)
    if ws_dir.is_dir():
        shutil.rmtree(ws_dir, ignore_errors=True)
    name = proj.name
    db.delete(proj)
    db.commit()
    record_audit(db, action="web.project.delete", actor=current_user.username, target_type="web_project", target_id=project_id, details=name, client_ip=request.client.host if request.client else "127.0.0.1")
    return {"deleted": project_id}


# --- ZIP Export & Secure ZIP Import ---

@router.get("/projects/{project_id}/export")
def export_web_project_zip(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    proj = _get_owned_project(db, project_id, current_user)
    ws_dir = Path(proj.workspace_path).resolve()
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for item in ws_dir.rglob("*"):
            if item.is_file():
                zf.write(item, arcname=item.relative_to(ws_dir).as_posix())
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{proj.slug}.zip"'},
    )


@router.post("/projects/import-zip", status_code=status.HTTP_201_CREATED)
async def import_web_project_zip(
    name: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    raw_zip = await request.body()
    if not raw_zip or len(raw_zip) > _MAX_ZIP_BYTES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "INVALID_ZIP", "message": "ZIP payload is empty or exceeds 25 MB."})

    importer = load_engine_module("deployment-engine", "importer")
    detector = load_engine_module("build-engine", "detector")
    slug = importer.make_slug(name)
    if db.scalar(select(WebProject).where(WebProject.user_id == current_user.id, WebProject.slug == slug)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"code": "PROJECT_EXISTS", "message": "You already have a project with this name."})

    ws_dir = _web_workspace_dir(current_user.id, slug)
    try:
        with zipfile.ZipFile(io.BytesIO(raw_zip), "r") as zf:
            for member in zf.infolist():
                if member.is_dir():
                    continue
                target = resolve_safe_path(ws_dir, member.filename)
                target.parent.mkdir(parents=True, exist_ok=True)
                with zf.open(member, "r") as src, open(target, "wb") as dst:
                    shutil.copyfileobj(src, dst)
    except (zipfile.BadZipFile, WorkspaceSecurityError) as exc:
        shutil.rmtree(ws_dir, ignore_errors=True)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "UNSAFE_ZIP", "message": str(exc)}) from exc

    detected = detector.detect_project(ws_dir)
    proj = WebProject(
        user_id=current_user.id,
        name=name.strip(),
        slug=slug,
        framework=detected.framework,
        language="python" if detected.framework in ("python", "fastapi") else "javascript",
        source_type="zip",
        workspace_path=str(ws_dir),
    )
    db.add(proj)
    db.commit()
    db.refresh(proj)
    return _serialize_web_project(proj)


# --- Web Studio File Operations (Per-User Isolated) ---

@router.get("/projects/{project_id}/files/tree")
def web_file_tree(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = _get_owned_project(db, project_id, current_user)
    return {"items": build_tree(Path(proj.workspace_path))}


@router.get("/projects/{project_id}/files/read")
def web_file_read(
    project_id: str,
    path: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = _get_owned_project(db, project_id, current_user)
    try:
        return read_file(Path(proj.workspace_path), path)
    except Exception as exc:
        raise _handle_fs_err(exc) from exc


@router.post("/projects/{project_id}/files/write")
def web_file_write(
    project_id: str,
    payload: WebWriteFileRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = _get_owned_project(db, project_id, current_user)
    try:
        return write_file_atomic(
            Path(proj.workspace_path),
            payload.path,
            payload.content,
            expected_sha256=payload.expected_sha256,
        )
    except Exception as exc:
        raise _handle_fs_err(exc) from exc


@router.post("/projects/{project_id}/files/create", status_code=status.HTTP_201_CREATED)
def web_file_create(
    project_id: str,
    payload: WebCreateEntryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = _get_owned_project(db, project_id, current_user)
    try:
        return create_entry(Path(proj.workspace_path), payload.path, entry_type=payload.type)
    except Exception as exc:
        raise _handle_fs_err(exc) from exc


@router.post("/projects/{project_id}/files/rename")
def web_file_rename(
    project_id: str,
    payload: WebRenameEntryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = _get_owned_project(db, project_id, current_user)
    try:
        return rename_entry(Path(proj.workspace_path), payload.old_path, payload.new_path)
    except Exception as exc:
        raise _handle_fs_err(exc) from exc


@router.delete("/projects/{project_id}/files/delete")
def web_file_delete(
    project_id: str,
    path: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = _get_owned_project(db, project_id, current_user)
    try:
        return delete_entry(Path(proj.workspace_path), path)
    except Exception as exc:
        raise _handle_fs_err(exc) from exc


@router.get("/projects/{project_id}/files/search")
def web_file_search(
    project_id: str,
    q: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = _get_owned_project(db, project_id, current_user)
    return {"items": search_workspace(Path(proj.workspace_path), q)}


# --- Account Integrations (GitHub & Vercel) ---

class ConnectIntegrationRequest(BaseModel):
    provider: str = Field(pattern=r"^(github|vercel)$")
    token: str = Field(min_length=6, max_length=512)


class GitHubImportRequest(BaseModel):
    name: str = Field(min_length=2, max_length=64)
    full_name: str = Field(min_length=3, max_length=256)
    clone_url: str
    branch: str = "main"


class GitPushRequest(BaseModel):
    message: str = Field(min_length=1, max_length=500)


class WebDeployRequest(BaseModel):
    provider: str = Field(default="vercel", pattern=r"^vercel$")
    target: str = Field(default="production", pattern=r"^(production|preview)$")


class WebEnvItem(BaseModel):
    key: str = Field(min_length=1, max_length=128, pattern=r"^[A-Z_][A-Z0-9_]*$")
    value: str = Field(max_length=4096)
    is_secret: bool = True


class WebEnvUpdateRequest(BaseModel):
    variables: list[WebEnvItem]


class WebDatabaseCreateRequest(BaseModel):
    provider: str = Field(default="postgres", max_length=32)
    label: str = Field(min_length=2, max_length=64)
    connection_string: str = Field(min_length=10, max_length=1024)


def _get_integration(db: Session, user: User, provider: str) -> UserIntegration:
    row = db.scalar(
        select(UserIntegration).where(
            UserIntegration.user_id == user.id,
            UserIntegration.provider == provider,
        )
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INTEGRATION_MISSING", "message": f"Connect your {provider} account first."},
        )
    return row


def _mask_token(raw: str) -> str:
    if len(raw) <= 8:
        return "•" * len(raw)
    return f"{raw[:4]}{'•' * min(16, len(raw) - 8)}{raw[-4:]}"


@router.get("/integrations")
def list_integrations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    rows = db.scalars(select(UserIntegration).where(UserIntegration.user_id == current_user.id)).all()
    by_p = {r.provider: r for r in rows}

    def _info(provider: str) -> dict:
        row = by_p.get(provider)
        if not row:
            return {"connected": False, "account_label": None, "masked_token": None}
        try:
            masked = _mask_token(decrypt_secret(row.token_encrypted))
        except Exception:
            masked = "••••••••••••"
        return {
            "connected": True,
            "account_label": row.account_label,
            "masked_token": masked,
        }

    return {
        "github": _info("github"),
        "vercel": _info("vercel"),
    }


@router.get("/integrations/{provider}/reveal")
def reveal_integration_token(
    provider: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    if provider not in ("github", "vercel"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported provider.")
    row = _get_integration(db, current_user, provider)
    return {"provider": provider, "token": decrypt_secret(row.token_encrypted)}


@router.post("/integrations/connect")
def connect_integration(
    payload: ConnectIntegrationRequest,
    request: Request,
    vercel=Depends(get_vercel_provider),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    try:
        if payload.provider == "github":
            label = gh_svc.verify_github_token(payload.token.strip())
        else:
            label = vercel.verify_token(payload.token.strip())
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail={"code": "INVALID_TOKEN", "message": str(exc)}) from exc

    existing = db.scalar(
        select(UserIntegration).where(
            UserIntegration.user_id == current_user.id,
            UserIntegration.provider == payload.provider,
        )
    )
    enc = encrypt_secret(payload.token.strip())
    if existing:
        existing.account_label = label
        existing.token_encrypted = enc
    else:
        db.add(
            UserIntegration(
                user_id=current_user.id,
                provider=payload.provider,
                account_label=label,
                token_encrypted=enc,
            )
        )
    db.commit()
    record_audit(db, action=f"web.integration.connect.{payload.provider}", actor=current_user.username, details=label, client_ip=request.client.host if request.client else "127.0.0.1")
    return {"provider": payload.provider, "connected": True, "account_label": label}


@router.delete("/integrations/{provider}")
def disconnect_integration(
    provider: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    row = db.scalar(
        select(UserIntegration).where(
            UserIntegration.user_id == current_user.id,
            UserIntegration.provider == provider,
        )
    )
    if row:
        db.delete(row)
        db.commit()
    return {"provider": provider, "connected": False}


# --- GitHub Repo Listing, Import & Push ---

@router.get("/github/repos")
def web_github_repos(
    q: str = "",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    integ = _get_integration(db, current_user, "github")
    token = decrypt_secret(integ.token_encrypted)
    return {"items": gh_svc.list_github_repos(token, query=q)}


@router.get("/github/branches")
def web_github_branches(
    repo: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    integ = _get_integration(db, current_user, "github")
    token = decrypt_secret(integ.token_encrypted)
    return {"items": gh_svc.list_repo_branches(token, repo)}


@router.post("/github/import", status_code=status.HTTP_201_CREATED)
def web_github_import(
    payload: GitHubImportRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    integ = _get_integration(db, current_user, "github")
    token = decrypt_secret(integ.token_encrypted)
    importer = load_engine_module("deployment-engine", "importer")
    detector = load_engine_module("build-engine", "detector")

    slug = importer.make_slug(payload.name)
    if db.scalar(select(WebProject).where(WebProject.user_id == current_user.id, WebProject.slug == slug)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"code": "PROJECT_EXISTS", "message": "You already have a project with this name."})

    ws_dir = _web_workspace_dir(current_user.id, slug)
    try:
        gh_svc.clone_github_repo(token, payload.clone_url, payload.branch, ws_dir)
    except Exception as exc:
        shutil.rmtree(ws_dir, ignore_errors=True)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "CLONE_FAILED", "message": str(exc)}) from exc

    detected = detector.detect_project(ws_dir)
    proj = WebProject(
        user_id=current_user.id,
        name=payload.name.strip(),
        slug=slug,
        framework=detected.framework,
        language="python" if detected.framework in ("python", "fastapi") else "javascript",
        source_type="github",
        repo_full_name=payload.full_name,
        branch=payload.branch,
        workspace_path=str(ws_dir),
    )
    db.add(proj)
    db.commit()
    db.refresh(proj)
    record_audit(db, action="web.github.import", actor=current_user.username, target_type="web_project", target_id=proj.id, details=f"{payload.full_name}@{payload.branch}", client_ip=request.client.host if request.client else "127.0.0.1")
    return _serialize_web_project(proj)


@router.post("/projects/{project_id}/git/push")
def web_github_push(
    project_id: str,
    payload: GitPushRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = _get_owned_project(db, project_id, current_user)
    integ = _get_integration(db, current_user, "github")
    token = decrypt_secret(integ.token_encrypted)
    try:
        out = gh_svc.commit_and_push(token, Path(proj.workspace_path), integ.account_label, payload.message)
        return {"output": out}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "GIT_PUSH_FAILED", "message": str(exc)}) from exc


class GitRemoteRequest(BaseModel):
    repo: str = Field(min_length=3, max_length=255)


class GitBranchRequest(BaseModel):
    branch: str = Field(min_length=1, max_length=64)


@router.post("/projects/{project_id}/git/remote")
def web_github_set_remote(
    project_id: str,
    payload: GitRemoteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = _get_owned_project(db, project_id, current_user)
    try:
        full_name, remote_url = gh_svc.set_git_remote(Path(proj.workspace_path), payload.repo)
        proj.repo_full_name = full_name
        proj.source_type = "github"
        db.commit()
        db.refresh(proj)
        return {"repo_full_name": full_name, "remote_url": remote_url, "branch": proj.branch or "main"}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "GIT_REMOTE_FAILED", "message": str(exc)}) from exc


@router.post("/projects/{project_id}/git/branch")
def web_github_create_branch(
    project_id: str,
    payload: GitBranchRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = _get_owned_project(db, project_id, current_user)
    integ = _get_integration(db, current_user, "github")
    token = decrypt_secret(integ.token_encrypted)
    try:
        branch = gh_svc.create_branch(token, Path(proj.workspace_path), payload.branch, push=True)
        proj.branch = branch
        db.commit()
        db.refresh(proj)
        return {"branch": branch, "repo_full_name": proj.repo_full_name}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "GIT_BRANCH_FAILED", "message": str(exc)}) from exc


# --- External Deployment (Vercel DeploymentProvider) ---

@router.post("/projects/{project_id}/deploy", status_code=status.HTTP_201_CREATED)
def web_deploy_project(
    project_id: str,
    payload: WebDeployRequest,
    request: Request,
    vercel=Depends(get_vercel_provider),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    proj = _get_owned_project(db, project_id, current_user)
    integ = _get_integration(db, current_user, payload.provider)
    token = decrypt_secret(integ.token_encrypted)

    env_rows = db.scalars(select(WebEnvVar).where(WebEnvVar.project_id == proj.id)).all()
    env_dict = {r.key: decrypt_secret(r.value_encrypted) for r in env_rows}

    try:
        res = vercel.deploy_workspace(
            token=token,
            project_slug=proj.slug,
            framework=proj.framework,
            workspace_dir=Path(proj.workspace_path),
            env_vars=env_dict,
            target=payload.target,
        )
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail={"code": "DEPLOY_FAILED", "message": str(exc)}) from exc

    dep = WebDeployment(
        project_id=proj.id,
        user_id=current_user.id,
        provider=payload.provider,
        external_deployment_id=res.external_id,
        status=res.status,
        url=res.url,
        target=payload.target,
    )
    if res.url:
        if payload.target == "production":
            proj.production_url = res.url
        else:
            proj.preview_url = res.url
    db.add(dep)
    db.commit()
    db.refresh(dep)

    record_audit(db, action="web.deploy", actor=current_user.username, target_type="web_deployment", target_id=dep.id, details=f"{proj.name} -> {res.url}", client_ip=request.client.host if request.client else "127.0.0.1")
    return {
        "id": dep.id,
        "external_deployment_id": dep.external_deployment_id,
        "provider": dep.provider,
        "status": dep.status,
        "url": dep.url,
        "target": dep.target,
    }


@router.get("/projects/{project_id}/deployments")
def list_web_deployments(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    _get_owned_project(db, project_id, current_user)
    rows = db.scalars(
        select(WebDeployment).where(WebDeployment.project_id == project_id).order_by(desc(WebDeployment.created_at))
    ).all()
    return {
        "items": [
            {
                "id": d.id,
                "external_deployment_id": d.external_deployment_id,
                "provider": d.provider,
                "status": d.status,
                "url": d.url,
                "target": d.target,
                "created_at": d.created_at.isoformat() if d.created_at else None,
            }
            for d in rows
        ]
    }


@router.get("/deployments/{deployment_id}/refresh")
def refresh_web_deployment(
    deployment_id: str,
    vercel=Depends(get_vercel_provider),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    dep = db.get(WebDeployment, deployment_id)
    if not dep or dep.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Deployment not found."})

    integ = _get_integration(db, current_user, dep.provider)
    token = decrypt_secret(integ.token_encrypted)
    if dep.external_deployment_id:
        st = vercel.get_deployment_status(token=token, external_id=dep.external_deployment_id)
        logs = vercel.get_deployment_logs(token=token, external_id=dep.external_deployment_id)
        dep.status = st.status
        if st.url:
            dep.url = st.url
        if st.status in ("ready", "error"):
            dep.finished_at = datetime.now(timezone.utc)
        dep.logs_text = "\n".join(logs)
        if st.status == "ready" and st.url:
            proj = db.get(WebProject, dep.project_id)
            if proj and dep.target == "production":
                proj.production_url = st.url
        db.commit()

    return {
        "id": dep.id,
        "status": dep.status,
        "url": dep.url,
        "logs": (dep.logs_text or "").splitlines(),
    }


# --- Web Env Vars & External Databases ---

@router.get("/projects/{project_id}/env")
def get_web_env(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    _get_owned_project(db, project_id, current_user)
    rows = db.scalars(select(WebEnvVar).where(WebEnvVar.project_id == project_id)).all()
    return {
        "items": [
            {
                "key": r.key,
                "value": "••••••••" if r.is_secret else decrypt_secret(r.value_encrypted),
                "is_secret": r.is_secret,
            }
            for r in rows
        ]
    }


@router.put("/projects/{project_id}/env")
def put_web_env(
    project_id: str,
    payload: WebEnvUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    _get_owned_project(db, project_id, current_user)
    db.query(WebEnvVar).filter(WebEnvVar.project_id == project_id).delete()
    for item in payload.variables:
        db.add(
            WebEnvVar(
                project_id=project_id,
                key=item.key,
                value_encrypted=encrypt_secret(item.value),
                is_secret=item.is_secret,
            )
        )
    db.commit()
    return {"updated": len(payload.variables)}


@router.get("/projects/{project_id}/databases")
def list_web_databases(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    _get_owned_project(db, project_id, current_user)
    rows = db.scalars(select(WebDatabaseLink).where(WebDatabaseLink.project_id == project_id)).all()
    return {
        "items": [
            {
                "id": r.id,
                "provider": r.provider,
                "label": r.label,
                "status": r.status,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
    }


@router.post("/projects/{project_id}/databases", status_code=status.HTTP_201_CREATED)
def add_web_database(
    project_id: str,
    payload: WebDatabaseCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    _get_owned_project(db, project_id, current_user)
    row = WebDatabaseLink(
        project_id=project_id,
        provider=payload.provider,
        label=payload.label.strip(),
        connection_encrypted=encrypt_secret(payload.connection_string.strip()),
        status="connected",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "provider": row.provider, "label": row.label, "status": row.status}


@router.delete("/projects/{project_id}/databases/{db_link_id}")
def delete_web_database(
    project_id: str,
    db_link_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    _get_owned_project(db, project_id, current_user)
    row = db.get(WebDatabaseLink, db_link_id)
    if not row or row.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Database link not found."})
    db.delete(row)
    db.commit()
    return {"deleted": db_link_id}

