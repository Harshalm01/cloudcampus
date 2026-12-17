"""CAMPUS CLOUD Studio REST & WebSocket APIs."""

from __future__ import annotations

import asyncio
import shutil
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, WebSocket, WebSocketDisconnect, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from core.auth.service import get_current_user, hash_token, record_audit
from core.config import get_settings
from core.database.models import Deployment, Project, SessionToken, User
from core.database.session import get_db, get_session_factory
from core.studio.execution.runner import get_execution_runner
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
from core.studio.git import service as git_svc
from core.studio.languages.tooling import detect_studio_tooling
from core.studio.terminal.manager import get_terminal_manager
from core.studio.workspace.manager import TEMPLATES, create_from_template, pick_native_folder
from engines.loader import load_engine_module

router = APIRouter(prefix="/api/v1/studio", tags=["studio"])


def _resolve_workspace_root(workspace_path: str) -> Path:
    root = Path(workspace_path).resolve()
    if not root.is_dir():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "WORKSPACE_NOT_FOUND", "message": f"Workspace folder not found: {workspace_path}"},
        )
    return root


def _handle_fs_error(exc: Exception) -> HTTPException:
    if isinstance(exc, WorkspaceSecurityError):
        return HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail={"code": "PATH_DENIED", "message": str(exc)})
    if isinstance(exc, FileConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"code": "FILE_CONFLICT", "message": str(exc)})
    if isinstance(exc, FileNotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": str(exc)})
    if isinstance(exc, FileExistsError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"code": "ALREADY_EXISTS", "message": str(exc)})
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "FS_ERROR", "message": str(exc)})


class OpenWorkspaceRequest(BaseModel):
    path: str


class CreateTemplateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=64)
    template_id: str
    parent_dir: str | None = None


class WriteFileRequest(BaseModel):
    workspace: str
    path: str
    content: str
    expected_sha256: str | None = None


class CreateEntryRequest(BaseModel):
    workspace: str
    path: str
    type: str = Field(default="file", pattern=r"^(file|directory)$")


class RenameEntryRequest(BaseModel):
    workspace: str
    old_path: str
    new_path: str


class TerminalCreateRequest(BaseModel):
    workspace: str
    shell: str = Field(default="powershell", pattern=r"^(powershell|cmd|wsl)$")
    cols: int = 100
    rows: int = 28


class RunStartRequest(BaseModel):
    workspace: str
    file_path: str | None = None


class GitPathRequest(BaseModel):
    workspace: str
    path: str = "."


class GitCommitRequest(BaseModel):
    workspace: str
    message: str = Field(min_length=1, max_length=500)


class GitBranchRequest(BaseModel):
    workspace: str
    branch: str = Field(min_length=1, max_length=128)
    create: bool = False


class GitIdentityRequest(BaseModel):
    workspace: str
    name: str = Field(min_length=1, max_length=128)
    email: str = Field(min_length=3, max_length=128)


class StudioDeployRequest(BaseModel):
    workspace: str
    project_id: str | None = None
    name: str | None = None


@router.get("/workspaces")
def list_workspaces(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    projects = db.scalars(select(Project).order_by(desc(Project.updated_at))).all()
    return {
        "templates": [{"id": k, "label": v["label"]} for k, v in TEMPLATES.items()],
        "projects": [
            {
                "id": p.id,
                "name": p.name,
                "slug": p.slug,
                "path": p.source_path,
                "framework": p.detected_framework,
                "status": p.status,
                "local_url": f"http://127.0.0.1:{p.assigned_port}" if p.assigned_port else None,
            }
            for p in projects
        ],
    }


@router.post("/workspaces/pick-folder")
def pick_folder(_user: User = Depends(get_current_user)) -> dict:
    selected = pick_native_folder()
    return {"path": selected}


@router.post("/workspaces/open")
def open_workspace(payload: OpenWorkspaceRequest, _user: User = Depends(get_current_user)) -> dict:
    root = _resolve_workspace_root(payload.path)
    return {"path": str(root), "name": root.name}


@router.post("/workspaces/create-template", status_code=status.HTTP_201_CREATED)
def create_template_workspace(
    payload: CreateTemplateRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    importer = load_engine_module("deployment-engine", "importer")
    slug = importer.make_slug(payload.name)
    base_dir = Path(payload.parent_dir).resolve() if payload.parent_dir else get_settings().projects_dir
    dest = base_dir / slug
    try:
        create_from_template(payload.template_id, dest)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "TEMPLATE_ERROR", "message": str(exc)}) from exc

    record_audit(
        db,
        action="studio.template.create",
        actor=current_user.username,
        details=f"{payload.template_id} -> {dest}",
        client_ip=request.client.host if request.client else "127.0.0.1",
    )
    return {"path": str(dest), "name": payload.name.strip(), "slug": slug}


@router.get("/files/tree")
def get_file_tree(workspace: str, _user: User = Depends(get_current_user)) -> dict:
    root = _resolve_workspace_root(workspace)
    try:
        return {"root": str(root), "items": build_tree(root)}
    except Exception as exc:
        raise _handle_fs_error(exc) from exc


@router.get("/files/read")
def read_workspace_file(workspace: str, path: str, _user: User = Depends(get_current_user)) -> dict:
    root = _resolve_workspace_root(workspace)
    try:
        return read_file(root, path)
    except Exception as exc:
        raise _handle_fs_error(exc) from exc


@router.get("/files/raw")
def read_workspace_raw_file(workspace: str, path: str, _user: User = Depends(get_current_user)):
    root = _resolve_workspace_root(workspace)
    try:
        target = resolve_safe_path(root, path)
        if not target.is_file():
            raise FileNotFoundError(f"File not found: {path}")
        return FileResponse(path=str(target))
    except Exception as exc:
        raise _handle_fs_error(exc) from exc


@router.post("/files/write")
def write_workspace_file(payload: WriteFileRequest, _user: User = Depends(get_current_user)) -> dict:
    root = _resolve_workspace_root(payload.workspace)
    try:
        return write_file_atomic(root, payload.path, payload.content, expected_sha256=payload.expected_sha256)
    except Exception as exc:
        raise _handle_fs_error(exc) from exc


@router.post("/files/create", status_code=status.HTTP_201_CREATED)
def create_workspace_entry(payload: CreateEntryRequest, _user: User = Depends(get_current_user)) -> dict:
    root = _resolve_workspace_root(payload.workspace)
    try:
        return create_entry(root, payload.path, entry_type=payload.type)
    except Exception as exc:
        raise _handle_fs_error(exc) from exc


@router.post("/files/rename")
def rename_workspace_entry(payload: RenameEntryRequest, _user: User = Depends(get_current_user)) -> dict:
    root = _resolve_workspace_root(payload.workspace)
    try:
        return rename_entry(root, payload.old_path, payload.new_path)
    except Exception as exc:
        raise _handle_fs_error(exc) from exc


@router.delete("/files/delete")
def delete_workspace_entry(workspace: str, path: str, _user: User = Depends(get_current_user)) -> dict:
    root = _resolve_workspace_root(workspace)
    try:
        return delete_entry(root, path)
    except Exception as exc:
        raise _handle_fs_error(exc) from exc


@router.get("/files/search")
def search_files(workspace: str, q: str, _user: User = Depends(get_current_user)) -> dict:
    root = _resolve_workspace_root(workspace)
    return {"items": search_workspace(root, q)}


@router.get("/tooling")
def get_tooling(_user: User = Depends(get_current_user)) -> dict:
    return detect_studio_tooling()


# --- Terminal ---

@router.post("/terminal/sessions", status_code=status.HTTP_201_CREATED)
def create_terminal_session(payload: TerminalCreateRequest, _user: User = Depends(get_current_user)) -> dict:
    root = _resolve_workspace_root(payload.workspace)
    mgr = get_terminal_manager()
    try:
        sess = mgr.create_session(root, shell=payload.shell, cols=payload.cols, rows=payload.rows)
        return {"id": sess.id, "shell": sess.shell, "cwd": sess.cwd}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail={"code": "PTY_ERROR", "message": str(exc)}) from exc


@router.delete("/terminal/sessions/{session_id}")
def close_terminal_session(session_id: str, _user: User = Depends(get_current_user)) -> dict:
    get_terminal_manager().close_session(session_id)
    return {"closed": session_id}


@router.websocket("/terminal/ws/{session_id}")
async def terminal_websocket(websocket: WebSocket, session_id: str) -> None:
    token = websocket.query_params.get("token") or websocket.cookies.get("campuscloud_session")
    if not token:
        await websocket.close(code=1008)
        return
    db = get_session_factory()()
    try:
        row = db.scalar(select(SessionToken).where(SessionToken.token_hash == hash_token(token)))
        if not row:
            await websocket.close(code=1008)
            return
    finally:
        db.close()

    mgr = get_terminal_manager()
    sess = mgr.get_session(session_id)
    if not sess:
        await websocket.close(code=1008)
        return

    await websocket.accept()

    async def _pump_pty() -> None:
        while sess.alive and sess.pty.isalive():
            try:
                chunk = await asyncio.to_thread(sess.pty.read, 4096)
                if chunk:
                    await websocket.send_text(chunk)
                else:
                    await asyncio.sleep(0.02)
            except EOFError:
                break
            except Exception:
                await asyncio.sleep(0.05)

    pump_task = asyncio.create_task(_pump_pty())
    try:
        while True:
            msg = await websocket.receive_json()
            kind = msg.get("type")
            if kind == "input" and isinstance(msg.get("data"), str):
                sess.pty.write(msg["data"])
            elif kind == "resize":
                mgr.resize(session_id, int(msg.get("cols", 100)), int(msg.get("rows", 28)))
    except WebSocketDisconnect:
        pass
    finally:
        pump_task.cancel()
        mgr.close_session(session_id)


# --- Execution Runner ---

@router.post("/run/start")
def start_run(payload: RunStartRequest, _user: User = Depends(get_current_user)) -> dict:
    root = _resolve_workspace_root(payload.workspace)
    runner = get_execution_runner()
    try:
        sess = runner.start_run(root, file_path=payload.file_path)
        return {
            "id": sess.id,
            "command": sess.command,
            "cwd": sess.cwd,
            "status": sess.status,
            "pid": sess.pid,
        }
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "RUN_ERROR", "message": str(exc)}) from exc


@router.post("/run/stop/{run_id}")
def stop_run(run_id: str, _user: User = Depends(get_current_user)) -> dict:
    sess = get_execution_runner().stop_run(run_id)
    if not sess:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Run session not found."})
    return {"id": sess.id, "status": sess.status}


@router.get("/run/status/{run_id}")
def get_run_status(run_id: str, _user: User = Depends(get_current_user)) -> dict:
    sess = get_execution_runner().get_run(run_id)
    if not sess:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Run session not found."})
    return {
        "id": sess.id,
        "command": sess.command,
        "status": sess.status,
        "pid": sess.pid,
        "exit_code": sess.exit_code,
        "logs": list(sess.logs),
    }


# --- Git Source Control ---

@router.get("/git/status")
def studio_git_status(workspace: str, _user: User = Depends(get_current_user)) -> dict:
    return git_svc.git_status(_resolve_workspace_root(workspace))


@router.get("/git/diff")
def studio_git_diff(workspace: str, path: str | None = None, _user: User = Depends(get_current_user)) -> dict:
    return {"diff": git_svc.git_diff(_resolve_workspace_root(workspace), path)}


@router.post("/git/stage")
def studio_git_stage(payload: GitPathRequest, _user: User = Depends(get_current_user)) -> dict:
    git_svc.git_stage(_resolve_workspace_root(payload.workspace), payload.path)
    return {"staged": payload.path}


@router.post("/git/unstage")
def studio_git_unstage(payload: GitPathRequest, _user: User = Depends(get_current_user)) -> dict:
    git_svc.git_unstage(_resolve_workspace_root(payload.workspace), payload.path)
    return {"unstaged": payload.path}


@router.post("/git/commit")
def studio_git_commit(payload: GitCommitRequest, _user: User = Depends(get_current_user)) -> dict:
    try:
        out = git_svc.git_commit(_resolve_workspace_root(payload.workspace), payload.message)
        return {"output": out}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "GIT_ERROR", "message": str(exc)}) from exc


@router.post("/git/checkout")
def studio_git_checkout(payload: GitBranchRequest, _user: User = Depends(get_current_user)) -> dict:
    try:
        git_svc.git_checkout(_resolve_workspace_root(payload.workspace), payload.branch, create=payload.create)
        return {"branch": payload.branch}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "GIT_ERROR", "message": str(exc)}) from exc


@router.post("/git/pull")
def studio_git_pull(payload: OpenWorkspaceRequest, _user: User = Depends(get_current_user)) -> dict:
    try:
        return {"output": git_svc.git_pull(_resolve_workspace_root(payload.path))}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "GIT_ERROR", "message": str(exc)}) from exc


@router.post("/git/push")
def studio_git_push(payload: OpenWorkspaceRequest, _user: User = Depends(get_current_user)) -> dict:
    try:
        return {"output": git_svc.git_push(_resolve_workspace_root(payload.path))}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "GIT_ERROR", "message": str(exc)}) from exc


@router.post("/git/identity")
def studio_git_identity(payload: GitIdentityRequest, _user: User = Depends(get_current_user)) -> dict:
    try:
        git_svc.git_set_identity(_resolve_workspace_root(payload.workspace), payload.name, payload.email)
        return {"updated": True}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "GIT_ERROR", "message": str(exc)}) from exc


# --- One-Click Deploy Bridge (Reuses Existing Deployment Engine) ---

@router.post("/deploy", status_code=status.HTTP_202_ACCEPTED)
def studio_deploy(
    payload: StudioDeployRequest,
    background_tasks: BackgroundTasks,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    root = _resolve_workspace_root(payload.workspace)
    importer = load_engine_module("deployment-engine", "importer")
    detector = load_engine_module("build-engine", "detector")
    deployer = load_engine_module("deployment-engine", "deployer")

    project = db.get(Project, payload.project_id) if payload.project_id else None
    if not project:
        project = db.scalar(select(Project).where(Project.source_path == str(root)))

    if not project:
        proj_name = (payload.name or root.name).strip()
        slug = importer.make_slug(proj_name)
        existing = db.scalar(select(Project).where((Project.name == proj_name) | (Project.slug == slug)))
        if existing:
            project = existing
        else:
            dest_dir = get_settings().projects_dir / slug
            if root != dest_dir.resolve():
                importer.import_local_folder(str(root), dest_dir)
            detected = detector.detect_project(dest_dir)
            project = Project(
                name=proj_name,
                slug=slug,
                source_type="local",
                source_path=str(dest_dir),
                detected_framework=detected.framework,
                status="created",
            )
            db.add(project)
            db.commit()
            db.refresh(project)
    else:
        # Sync edits if workspace is an external folder mapped to this project
        dest_dir = Path(project.source_path)
        if root != dest_dir.resolve():
            importer.import_local_folder(str(root), dest_dir)
        project.detected_framework = detector.detect_project(dest_dir).framework

    if project.assigned_port is None:
        project.assigned_port = deployer.allocate_port(db)

    next_ver = (
        db.scalar(select(func.max(Deployment.version)).where(Deployment.project_id == project.id)) or 0
    ) + 1
    deployment = Deployment(
        project_id=project.id,
        version=next_ver,
        image_tag=f"campuscloud/{project.slug}:v{next_ver}",
        status="queued",
    )
    db.add(deployment)
    db.commit()
    db.refresh(deployment)

    background_tasks.add_task(deployer.run_deployment_pipeline, project.id, deployment.id)
    record_audit(
        db,
        action="studio.deploy",
        actor=current_user.username,
        target_type="deployment",
        target_id=deployment.id,
        details=f"{project.name} v{next_ver}",
        client_ip=request.client.host if request.client else "127.0.0.1",
    )
    return {
        "project_id": project.id,
        "deployment_id": deployment.id,
        "version": next_ver,
        "status": deployment.status,
        "assigned_port": project.assigned_port,
        "local_url": f"http://127.0.0.1:{project.assigned_port}",
    }

