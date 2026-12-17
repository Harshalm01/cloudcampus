"""Local reverse proxy routing (.localhost), LAN access status, and Caddy management."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from agent.docker.client import DockerUnavailableError
from core.api.routes_public_access import collect_public_upstreams
from core.auth.service import get_current_user, record_audit
from core.config import get_settings
from core.database.models import DomainRoute, Project, Setting, User
from core.database.session import get_db
from engines.loader import load_engine_module

router = APIRouter(prefix="/api/v1", tags=["networking"])


def get_caddy_router():
    mod = load_engine_module("routing-engine", "caddy")
    return mod.CaddyRouter()


class CreateDomainRequest(BaseModel):
    project_id: str
    hostname: str = Field(min_length=11, max_length=128)
    tls_enabled: bool = False


@router.get("/networking/status")
def networking_status(
    caddy=Depends(get_caddy_router),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    caddy_mod = load_engine_module("routing-engine", "caddy")
    settings = get_settings()
    lan_ip = caddy_mod.detect_lan_ip()
    lan_setting = db.get(Setting, "lan_access_enabled")
    lan_enabled = lan_setting is not None and lan_setting.value.lower() == "true"

    routes = db.scalars(select(DomainRoute).order_by(desc(DomainRoute.created_at))).all()
    caddyfile_content = caddy_mod.render_caddyfile(routes, public_upstreams=collect_public_upstreams(db))

    return {
        "proxy_running": caddy.is_running(),
        "lan_ip": lan_ip,
        "lan_access_enabled": lan_enabled,
        "agent_local_url": f"http://127.0.0.1:{settings.port}",
        "agent_lan_url": f"http://{lan_ip}:{settings.port}" if lan_enabled else None,
        "caddyfile": caddyfile_content,
    }


@router.get("/domains")
def list_domains(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    rows = db.scalars(select(DomainRoute).order_by(desc(DomainRoute.created_at))).all()
    return {
        "items": [
            {
                "id": r.id,
                "project_id": r.project_id,
                "hostname": r.hostname,
                "target_port": r.target_port,
                "tls_enabled": r.tls_enabled,
                "url": f"{'https' if r.tls_enabled else 'http'}://{r.hostname}",
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
    }


@router.post("/domains", status_code=status.HTTP_201_CREATED)
def create_domain(
    payload: CreateDomainRequest,
    request: Request,
    caddy=Depends(get_caddy_router),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    caddy_mod = load_engine_module("routing-engine", "caddy")
    try:
        hostname = caddy_mod.validate_local_hostname(payload.hostname)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_HOSTNAME", "message": str(exc)},
        ) from exc

    project = db.get(Project, payload.project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Project not found."})
    if not project.assigned_port:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "NO_PORT_ASSIGNED", "message": "Deploy the project first so it has an assigned local port."},
        )

    if db.scalar(select(DomainRoute).where(DomainRoute.hostname == hostname)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"code": "HOSTNAME_EXISTS", "message": "This hostname is already routed."})

    route = DomainRoute(
        project_id=project.id,
        hostname=hostname,
        target_port=project.assigned_port,
        tls_enabled=payload.tls_enabled,
    )
    db.add(route)
    db.commit()
    db.refresh(route)

    routes = db.scalars(select(DomainRoute)).all()
    upstreams = collect_public_upstreams(db)
    if caddy.is_running():
        caddy.start_or_reload(routes, public_upstreams=upstreams)
    else:
        caddy_mod.write_caddyfile(routes, public_upstreams=upstreams)

    record_audit(
        db,
        action="domain.create",
        actor=current_user.username,
        target_type="domain",
        target_id=route.id,
        details=f"{hostname} -> 127.0.0.1:{route.target_port}",
        client_ip=request.client.host if request.client else "127.0.0.1",
    )
    return {
        "id": route.id,
        "project_id": route.project_id,
        "hostname": route.hostname,
        "target_port": route.target_port,
        "tls_enabled": route.tls_enabled,
        "url": f"{'https' if route.tls_enabled else 'http'}://{route.hostname}",
    }


@router.delete("/domains/{domain_id}")
def delete_domain(
    domain_id: str,
    request: Request,
    caddy=Depends(get_caddy_router),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    caddy_mod = load_engine_module("routing-engine", "caddy")
    route = db.get(DomainRoute, domain_id)
    if not route:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Domain route not found."})

    hostname = route.hostname
    db.delete(route)
    db.commit()

    routes = db.scalars(select(DomainRoute)).all()
    upstreams = collect_public_upstreams(db)
    if caddy.is_running():
        caddy.start_or_reload(routes, public_upstreams=upstreams)
    else:
        caddy_mod.write_caddyfile(routes, public_upstreams=upstreams)

    record_audit(
        db,
        action="domain.delete",
        actor=current_user.username,
        target_type="domain",
        target_id=domain_id,
        details=hostname,
        client_ip=request.client.host if request.client else "127.0.0.1",
    )
    return {"deleted": domain_id}


@router.post("/networking/proxy/start")
def start_proxy(
    request: Request,
    caddy=Depends(get_caddy_router),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    routes = db.scalars(select(DomainRoute)).all()
    try:
        caddy.start_or_reload(routes, public_upstreams=collect_public_upstreams(db))
    except DockerUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "DOCKER_UNAVAILABLE", "message": exc.message, "hint": exc.hint},
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"code": "PROXY_START_FAILED", "message": str(exc)},
        ) from exc

    record_audit(db, action="proxy.start", actor=current_user.username, client_ip=request.client.host if request.client else "127.0.0.1")
    return {"proxy_running": True}


@router.post("/networking/proxy/stop")
def stop_proxy(
    request: Request,
    caddy=Depends(get_caddy_router),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    caddy.stop()
    record_audit(db, action="proxy.stop", actor=current_user.username, client_ip=request.client.host if request.client else "127.0.0.1")
    return {"proxy_running": False}

