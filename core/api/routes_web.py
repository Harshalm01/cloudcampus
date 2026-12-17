"""CAMPUS CLOUD Web Mode APIs: multi-user auth, isolated workspaces, Studio files, and ZIP import/export."""

from __future__ import annotations

import io
import json
import shutil
import zipfile
from datetime import datetime, timezone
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
    User,
    UserIntegration,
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


@router.get("/integrations")
def list_integrations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    rows = db.scalars(select(UserIntegration).where(UserIntegration.user_id == current_user.id)).all()
    by_p = {r.provider: r for r in rows}
    return {
        "github": {
            "connected": "github" in by_p,
            "account_label": by_p["github"].account_label if "github" in by_p else None,
        },
        "vercel": {
            "connected": "vercel" in by_p,
            "account_label": by_p["vercel"].account_label if "vercel" in by_p else None,
        },
    }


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

