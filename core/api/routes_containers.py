"""Container lifecycle, logs, and resource stats endpoints."""

from __future__ import annotations

from dataclasses import asdict

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from agent.docker.client import (
    DockerClient,
    DockerCommandError,
    DockerUnavailableError,
)
from core.auth.service import get_current_user, record_audit
from core.database.models import User
from core.database.session import get_db

router = APIRouter(prefix="/api/v1/containers", tags=["containers"])


def get_docker_client() -> DockerClient:
    return DockerClient()


def _handle_docker_error(exc: Exception) -> HTTPException:
    if isinstance(exc, ValueError):
        return HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_CONTAINER_ID", "message": str(exc)},
        )
    if isinstance(exc, DockerUnavailableError):
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "DOCKER_UNAVAILABLE", "message": exc.message, "hint": exc.hint},
        )
    if isinstance(exc, DockerCommandError):
        return HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"code": "DOCKER_COMMAND_FAILED", "message": str(exc)},
        )
    return HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail={"code": "INTERNAL_ERROR", "message": str(exc)},
    )


@router.get("")
def list_containers(
    include_stopped: bool = True,
    docker: DockerClient = Depends(get_docker_client),
    _user: User = Depends(get_current_user),
) -> dict:
    try:
        items = [asdict(c) for c in docker.list_containers(include_stopped=include_stopped)]
        return {"docker_available": True, "items": items, "guidance": None}
    except DockerUnavailableError as exc:
        return {"docker_available": False, "items": [], "guidance": exc.hint}


@router.get("/stats")
def container_stats(
    docker: DockerClient = Depends(get_docker_client),
    _user: User = Depends(get_current_user),
) -> dict:
    try:
        return {"docker_available": True, "items": docker.get_stats(), "guidance": None}
    except DockerUnavailableError as exc:
        return {"docker_available": False, "items": [], "guidance": exc.hint}


@router.post("/stop-all")
def stop_all_managed_containers(
    request: Request,
    docker: DockerClient = Depends(get_docker_client),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    try:
        stopped = docker.stop_all_managed()
    except Exception as exc:
        raise _handle_docker_error(exc) from exc

    client_ip = request.client.host if request.client else "127.0.0.1"
    record_audit(
        db,
        action="container.stop_all",
        actor=current_user.username,
        target_type="container",
        details=f"Stopped {len(stopped)} managed container(s)",
        client_ip=client_ip,
    )
    return {"stopped_ids": stopped, "count": len(stopped)}


@router.post("/{container_id}/start")
def start_container(
    container_id: str,
    request: Request,
    docker: DockerClient = Depends(get_docker_client),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    try:
        docker.start_container(container_id)
    except Exception as exc:
        raise _handle_docker_error(exc) from exc

    client_ip = request.client.host if request.client else "127.0.0.1"
    record_audit(
        db,
        action="container.start",
        actor=current_user.username,
        target_type="container",
        target_id=container_id,
        client_ip=client_ip,
    )
    return {"id": container_id, "status": "started"}


@router.post("/{container_id}/stop")
def stop_container(
    container_id: str,
    request: Request,
    docker: DockerClient = Depends(get_docker_client),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    try:
        docker.stop_container(container_id)
    except Exception as exc:
        raise _handle_docker_error(exc) from exc

    client_ip = request.client.host if request.client else "127.0.0.1"
    record_audit(
        db,
        action="container.stop",
        actor=current_user.username,
        target_type="container",
        target_id=container_id,
        client_ip=client_ip,
    )
    return {"id": container_id, "status": "stopped"}


@router.post("/{container_id}/restart")
def restart_container(
    container_id: str,
    request: Request,
    docker: DockerClient = Depends(get_docker_client),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    try:
        docker.restart_container(container_id)
    except Exception as exc:
        raise _handle_docker_error(exc) from exc

    client_ip = request.client.host if request.client else "127.0.0.1"
    record_audit(
        db,
        action="container.restart",
        actor=current_user.username,
        target_type="container",
        target_id=container_id,
        client_ip=client_ip,
    )
    return {"id": container_id, "status": "restarted"}


@router.get("/{container_id}/logs")
def get_container_logs(
    container_id: str,
    tail: int = 200,
    docker: DockerClient = Depends(get_docker_client),
    _user: User = Depends(get_current_user),
) -> dict:
    try:
        lines = docker.get_logs(container_id, tail=tail)
        return {"id": container_id, "lines": lines}
    except Exception as exc:
        raise _handle_docker_error(exc) from exc

