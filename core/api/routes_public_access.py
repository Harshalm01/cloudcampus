"""Public Access Engine API: Cloudflare Quick Tunnel lifecycle and project publishing."""

from __future__ import annotations

from dataclasses import asdict
from datetime import datetime, timezone

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from agent.docker.client import DockerUnavailableError
from core.auth.service import get_current_user, record_audit
from core.database.models import DomainRoute, Project, PublicProject, TunnelSession, User
from core.database.session import get_db
from engines.loader import load_engine_module

router = APIRouter(prefix="/api/v1/public-access", tags=["public-access"])


def get_tunnel_provider():
    mod = load_engine_module("tunnel-engine", "cloudflare")
    return mod.get_cloudflare_provider()


def get_caddy_gateway():
    mod = load_engine_module("routing-engine", "caddy")
    return mod.CaddyRouter()


def collect_public_upstreams(db: Session) -> list[tuple[str, int, bool]]:
    """Return [(slug, assigned_port, is_default_root)] for enabled, port-assigned projects."""
    rows = db.execute(
        select(PublicProject, Project)
        .join(Project, PublicProject.project_id == Project.id)
        .where(PublicProject.enabled.is_(True), Project.assigned_port.is_not(None))
        .order_by(desc(PublicProject.is_default_root), PublicProject.published_at)
    ).all()
    return [(proj.slug, int(proj.assigned_port), pub.is_default_root) for pub, proj in rows]


def _verify_local_upstream(port: int) -> bool:
    try:
        resp = httpx.get(f"http://127.0.0.1:{port}/", timeout=2.5, follow_redirects=True)
        return resp.status_code < 500
    except Exception:
        return False


class EnablePublicAccessRequest(BaseModel):
    project_id: str
    make_default_root: bool = True


class DisablePublicAccessRequest(BaseModel):
    project_id: str | None = None


class PublicAccessSettingsRequest(BaseModel):
    auto_recover: bool


@router.get("/providers")
def list_providers(provider=Depends(get_tunnel_provider), _user: User = Depends(get_current_user)) -> dict:
    binary = provider.check_binary()
    return {
        "items": [
            {
                "id": provider.provider_id,
                "name": provider.display_name,
                "is_temporary": provider.is_temporary,
                "installed": binary.installed,
                "version": binary.version,
                "install_command": binary.install_command,
                "guidance": binary.guidance,
            },
            {
                "id": "tailscale_funnel",
                "name": "Tailscale Funnel (Planned Adapter)",
                "is_temporary": False,
                "installed": False,
                "version": None,
                "install_command": "Future adapter",
                "guidance": "Planned extensible adapter.",
            },
        ]
    }


@router.get("/status")
def public_access_status(
    provider=Depends(get_tunnel_provider),
    caddy=Depends(get_caddy_gateway),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    t_status = provider.get_status()
    binary = provider.check_binary()

    pub_rows = db.execute(
        select(PublicProject, Project)
        .join(Project, PublicProject.project_id == Project.id)
        .order_by(desc(PublicProject.published_at))
    ).all()

    enabled_count = sum(1 for pub, _ in pub_rows if pub.enabled)
    active_tunnels = 1 if t_status.status == "active" else 0
    inactive_tunnels = 0 if active_tunnels else 1

    base_url = t_status.public_url
    published_items = []
    for pub, proj in pub_rows:
        public_project_url = None
        if base_url and pub.enabled:
            public_project_url = base_url if pub.is_default_root else f"{base_url}/apps/{proj.slug}/"
        published_items.append(
            {
                "project_id": proj.id,
                "project_name": proj.name,
                "slug": proj.slug,
                "local_url": f"http://127.0.0.1:{proj.assigned_port}" if proj.assigned_port else None,
                "enabled": pub.enabled,
                "is_default_root": pub.is_default_root,
                "route_path": "/" if pub.is_default_root else f"/apps/{proj.slug}/",
                "public_url": public_project_url,
                "project_status": proj.status,
                "published_at": pub.published_at.isoformat() if pub.published_at else None,
            }
        )

    return {
        "tunnel": asdict(t_status),
        "binary": asdict(binary),
        "proxy_running": caddy.is_running(),
        "total_published": enabled_count,
        "active_tunnels": active_tunnels,
        "inactive_tunnels": inactive_tunnels,
        "published_projects": published_items,
    }


@router.get("/projects")
def list_public_projects(
    provider=Depends(get_tunnel_provider),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    base_url = provider.get_public_url()
    rows = db.execute(
        select(PublicProject, Project)
        .join(Project, PublicProject.project_id == Project.id)
        .order_by(desc(PublicProject.published_at))
    ).all()
    return {
        "items": [
            {
                "project_id": proj.id,
                "project_name": proj.name,
                "slug": proj.slug,
                "enabled": pub.enabled,
                "is_default_root": pub.is_default_root,
                "public_url": (
                    (base_url if pub.is_default_root else f"{base_url}/apps/{proj.slug}/")
                    if (base_url and pub.enabled)
                    else None
                ),
                "local_url": f"http://127.0.0.1:{proj.assigned_port}" if proj.assigned_port else None,
            }
            for pub, proj in rows
        ]
    }


@router.get("/projects/{project_id}")
def get_project_public_access(
    project_id: str,
    provider=Depends(get_tunnel_provider),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    proj = db.get(Project, project_id)
    if not proj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Project not found."})

    pub = db.scalar(select(PublicProject).where(PublicProject.project_id == project_id))
    t_status = provider.get_status()
    public_url = None
    if pub and pub.enabled and t_status.public_url:
        public_url = t_status.public_url if pub.is_default_root else f"{t_status.public_url}/apps/{proj.slug}/"

    return {
        "project_id": proj.id,
        "project_name": proj.name,
        "local_url": f"http://127.0.0.1:{proj.assigned_port}" if proj.assigned_port else None,
        "enabled": bool(pub and pub.enabled),
        "is_default_root": bool(pub and pub.is_default_root),
        "public_url": public_url,
        "tunnel": asdict(t_status),
    }


@router.post("/enable")
def enable_public_access(
    payload: EnablePublicAccessRequest,
    request: Request,
    provider=Depends(get_tunnel_provider),
    caddy=Depends(get_caddy_gateway),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    caddy_mod = load_engine_module("routing-engine", "caddy")

    proj = db.get(Project, payload.project_id)
    if not proj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Project not found."})
    if not proj.assigned_port or proj.status != "running":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "PROJECT_NOT_RUNNING",
                "message": "Deploy and start the project locally before enabling Public Access.",
            },
        )
    if not _verify_local_upstream(proj.assigned_port):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "LOCAL_APP_UNREACHABLE",
                "message": f"Local application is not responding on 127.0.0.1:{proj.assigned_port}.",
            },
        )

    binary = provider.check_binary()
    if not binary.installed:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "CLOUDFLARED_MISSING",
                "message": "cloudflared CLI is not installed on this PC.",
                "hint": binary.guidance,
            },
        )

    if payload.make_default_root:
        for existing in db.scalars(select(PublicProject)).all():
            existing.is_default_root = False

    pub = db.scalar(select(PublicProject).where(PublicProject.project_id == proj.id))
    if pub:
        pub.enabled = True
        pub.is_default_root = payload.make_default_root
        pub.route_path = "/" if payload.make_default_root else f"/apps/{proj.slug}/"
        pub.published_at = datetime.now(timezone.utc)
    else:
        pub = PublicProject(
            project_id=proj.id,
            enabled=True,
            is_default_root=payload.make_default_root,
            route_path="/" if payload.make_default_root else f"/apps/{proj.slug}/",
            provider=provider.provider_id,
        )
        db.add(pub)
    db.commit()

    # Sync Caddy :8088 Public Gateway
    routes = db.scalars(select(DomainRoute)).all()
    upstreams = collect_public_upstreams(db)
    try:
        caddy.start_or_reload(routes, public_upstreams=upstreams)
    except DockerUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "DOCKER_UNAVAILABLE", "message": exc.message, "hint": exc.hint},
        ) from exc

    gateway_url = f"http://127.0.0.1:{caddy_mod.PUBLIC_GATEWAY_PORT}"
    try:
        t_status = provider.start(gateway_url)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={"code": "TUNNEL_START_FAILED", "message": str(exc)},
        ) from exc

    db.add(
        TunnelSession(
            provider=provider.provider_id,
            public_url=t_status.public_url,
            status=t_status.status,
            pid=t_status.pid,
            auto_recover=t_status.auto_recover,
            started_at=datetime.now(timezone.utc),
        )
    )
    db.commit()

    record_audit(
        db,
        action="public_access.enable",
        actor=current_user.username,
        target_type="project",
        target_id=proj.id,
        details=f"{proj.name} -> {t_status.public_url}",
        client_ip=request.client.host if request.client else "127.0.0.1",
    )
    public_url = t_status.public_url if pub.is_default_root else f"{t_status.public_url}/apps/{proj.slug}/"
    return {"enabled": True, "public_url": public_url, "tunnel": asdict(t_status)}


@router.post("/disable")
def disable_public_access(
    payload: DisablePublicAccessRequest,
    request: Request,
    provider=Depends(get_tunnel_provider),
    caddy=Depends(get_caddy_gateway),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    if payload.project_id:
        pub = db.scalar(select(PublicProject).where(PublicProject.project_id == payload.project_id))
        if pub:
            pub.enabled = False
            db.commit()
    else:
        for pub in db.scalars(select(PublicProject)).all():
            pub.enabled = False
        db.commit()

    routes = db.scalars(select(DomainRoute)).all()
    upstreams = collect_public_upstreams(db)
    if caddy.is_running():
        caddy.start_or_reload(routes, public_upstreams=upstreams)

    if not upstreams:
        provider.stop()

    record_audit(
        db,
        action="public_access.disable",
        actor=current_user.username,
        target_type="project",
        target_id=payload.project_id,
        client_ip=request.client.host if request.client else "127.0.0.1",
    )
    return {"enabled": bool(upstreams), "tunnel": asdict(provider.get_status())}


@router.post("/emergency-stop")
def emergency_stop_public_access(
    request: Request,
    provider=Depends(get_tunnel_provider),
    caddy=Depends(get_caddy_gateway),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    for pub in db.scalars(select(PublicProject)).all():
        pub.enabled = False
    db.commit()

    t_status = provider.stop()
    routes = db.scalars(select(DomainRoute)).all()
    if caddy.is_running():
        caddy.start_or_reload(routes, public_upstreams=[])

    record_audit(
        db,
        action="public_access.emergency_stop",
        actor=current_user.username,
        client_ip=request.client.host if request.client else "127.0.0.1",
    )
    return {"stopped": True, "tunnel": asdict(t_status)}


@router.post("/restart")
def restart_tunnel(
    request: Request,
    provider=Depends(get_tunnel_provider),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    caddy_mod = load_engine_module("routing-engine", "caddy")
    upstreams = collect_public_upstreams(db)
    if not upstreams:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "NO_PUBLIC_PROJECTS", "message": "Enable Public Access for at least one project first."},
        )
    t_status = provider.restart(f"http://127.0.0.1:{caddy_mod.PUBLIC_GATEWAY_PORT}")
    record_audit(
        db,
        action="public_access.restart",
        actor=current_user.username,
        details=t_status.public_url,
        client_ip=request.client.host if request.client else "127.0.0.1",
    )
    return {"tunnel": asdict(t_status)}


@router.patch("/settings")
def update_public_access_settings(
    payload: PublicAccessSettingsRequest,
    provider=Depends(get_tunnel_provider),
    _user: User = Depends(get_current_user),
) -> dict:
    provider.set_auto_recover(payload.auto_recover)
    return {"tunnel": asdict(provider.get_status())}


@router.get("/logs")
def get_tunnel_logs(
    limit: int = 200,
    provider=Depends(get_tunnel_provider),
    _user: User = Depends(get_current_user),
) -> dict:
    return {"items": provider.get_logs(limit=limit)}

