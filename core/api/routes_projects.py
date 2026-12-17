"""Project management, environment variables, and deployment endpoints."""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from core.auth.secrets import decrypt_secret, encrypt_secret
from core.auth.service import get_current_user, record_audit
from core.config import get_settings
from core.database.models import BuildLog, Deployment, EnvironmentVar, Project, User
from core.database.session import get_db
from engines.loader import load_engine_module

router = APIRouter(prefix="/api/v1/projects", tags=["projects"])


class CreateProjectRequest(BaseModel):
    name: str = Field(min_length=2, max_length=64)
    source_type: str = Field(pattern=r"^(local|git)$")
    source_path: str | None = None
    git_url: str | None = None


class EnvVarItem(BaseModel):
    key: str = Field(min_length=1, max_length=128, pattern=r"^[A-Z_][A-Z0-9_]*$")
    value: str = Field(max_length=4096)
    is_secret: bool = True


class UpdateEnvRequest(BaseModel):
    variables: list[EnvVarItem]


def _serialize_project(p: Project) -> dict:
    return {
        "id": p.id,
        "name": p.name,
        "slug": p.slug,
        "source_type": p.source_type,
        "source_path": p.source_path,
        "git_url": p.git_url,
        "detected_framework": p.detected_framework,
        "status": p.status,
        "assigned_port": p.assigned_port,
        "local_url": f"http://127.0.0.1:{p.assigned_port}" if p.assigned_port else None,
        "container_id": p.container_id,
        "created_at": p.created_at.isoformat() if p.created_at else None,
        "updated_at": p.updated_at.isoformat() if p.updated_at else None,
    }


@router.get("")
def list_projects(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    rows = db.scalars(select(Project).order_by(desc(Project.created_at))).all()
    return {"items": [_serialize_project(p) for p in rows]}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_project(
    payload: CreateProjectRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    importer = load_engine_module("deployment-engine", "importer")
    detector = load_engine_module("build-engine", "detector")

    slug = importer.make_slug(payload.name)
    if db.scalar(select(Project).where((Project.name == payload.name) | (Project.slug == slug))):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "PROJECT_EXISTS", "message": "A project with this name already exists."},
        )

    dest_dir = get_settings().projects_dir / slug
    try:
        if payload.source_type == "local":
            if not payload.source_path:
                raise ValueError("source_path is required for local import.")
            importer.import_local_folder(payload.source_path, dest_dir)
        else:
            if not payload.git_url:
                raise ValueError("git_url is required for Git import.")
            importer.import_git_repo(payload.git_url, dest_dir)
    except (ValueError, RuntimeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "IMPORT_FAILED", "message": str(exc)},
        ) from exc

    detected = detector.detect_project(dest_dir)
    project = Project(
        name=payload.name.strip(),
        slug=slug,
        source_type=payload.source_type,
        source_path=str(dest_dir),
        git_url=payload.git_url.strip() if payload.git_url else None,
        detected_framework=detected.framework,
        status="created",
    )
    db.add(project)
    db.commit()
    db.refresh(project)

    client_ip = request.client.host if request.client else "127.0.0.1"
    record_audit(
        db,
        action="project.create",
        actor=current_user.username,
        target_type="project",
        target_id=project.id,
        details=f"{project.name} ({project.detected_framework})",
        client_ip=client_ip,
    )
    return _serialize_project(project)


@router.delete("/{project_id}")
def delete_project(
    project_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Project not found."})

    docker_bin = shutil.which("docker")
    if docker_bin:
        subprocess.run(
            [docker_bin, "rm", "-f", f"cc-{project.slug}"],
            capture_output=True,
            timeout=15,
            shell=False,
        )

    src_dir = Path(project.source_path)
    if src_dir.is_dir() and src_dir.parent == get_settings().projects_dir:
        shutil.rmtree(src_dir, ignore_errors=True)

    name = project.name
    db.delete(project)
    db.commit()

    client_ip = request.client.host if request.client else "127.0.0.1"
    record_audit(
        db,
        action="project.delete",
        actor=current_user.username,
        target_type="project",
        target_id=project_id,
        details=name,
        client_ip=client_ip,
    )
    return {"deleted": project_id}


@router.get("/{project_id}/env")
def get_project_env(
    project_id: str,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Project not found."})

    rows = db.scalars(select(EnvironmentVar).where(EnvironmentVar.project_id == project_id)).all()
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


@router.put("/{project_id}/env")
def set_project_env(
    project_id: str,
    payload: UpdateEnvRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Project not found."})

    db.query(EnvironmentVar).filter(EnvironmentVar.project_id == project_id).delete()
    for item in payload.variables:
        db.add(
            EnvironmentVar(
                project_id=project_id,
                key=item.key,
                value_encrypted=encrypt_secret(item.value),
                is_secret=item.is_secret,
            )
        )
    db.commit()

    client_ip = request.client.host if request.client else "127.0.0.1"
    record_audit(
        db,
        action="project.env.update",
        actor=current_user.username,
        target_type="project",
        target_id=project_id,
        details=f"Updated {len(payload.variables)} env var(s)",
        client_ip=client_ip,
    )
    return {"updated": len(payload.variables)}


@router.post("/{project_id}/deploy", status_code=status.HTTP_202_ACCEPTED)
def deploy_project(
    project_id: str,
    background_tasks: BackgroundTasks,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Project not found."})

    deployer = load_engine_module("deployment-engine", "deployer")
    if project.assigned_port is None:
        project.assigned_port = deployer.allocate_port(db)

    next_ver = (
        db.scalar(select(func.max(Deployment.version)).where(Deployment.project_id == project_id)) or 0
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

    client_ip = request.client.host if request.client else "127.0.0.1"
    record_audit(
        db,
        action="project.deploy",
        actor=current_user.username,
        target_type="deployment",
        target_id=deployment.id,
        details=f"{project.name} v{next_ver}",
        client_ip=client_ip,
    )
    return {
        "deployment_id": deployment.id,
        "version": next_ver,
        "status": deployment.status,
        "assigned_port": project.assigned_port,
    }


@router.get("/{project_id}/deployments")
def list_project_deployments(
    project_id: str,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    rows = db.scalars(
        select(Deployment).where(Deployment.project_id == project_id).order_by(desc(Deployment.version))
    ).all()
    return {
        "items": [
            {
                "id": d.id,
                "version": d.version,
                "image_tag": d.image_tag,
                "container_id": d.container_id,
                "status": d.status,
                "build_duration_ms": d.build_duration_ms,
                "health_check_passed": d.health_check_passed,
                "error_summary": d.error_summary,
                "started_at": d.started_at.isoformat() if d.started_at else None,
                "finished_at": d.finished_at.isoformat() if d.finished_at else None,
            }
            for d in rows
        ]
    }


@router.get("/{project_id}/deployments/{deployment_id}/logs")
def get_deployment_logs(
    project_id: str,
    deployment_id: str,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    dep = db.get(Deployment, deployment_id)
    if not dep or dep.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Deployment not found."})

    logs = db.scalars(
        select(BuildLog).where(BuildLog.deployment_id == deployment_id).order_by(BuildLog.created_at)
    ).all()
    return {
        "deployment_id": deployment_id,
        "status": dep.status,
        "items": [
            {"stream": l.stream, "message": l.message, "created_at": l.created_at.isoformat()}
            for l in logs
        ],
    }
