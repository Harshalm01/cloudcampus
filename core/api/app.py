"""FastAPI application factory for the CAMPUS CLOUD Core Agent."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select

from agent.docker.client import DockerClient
from core.api.routes_auth import router as auth_router
from core.api.routes_containers import router as containers_router
from core.api.routes_databases import router as databases_router
from core.api.routes_downloads import router as downloads_router
from core.api.routes_health import router as health_router
from core.api.routes_networking import router as networking_router
from core.api.routes_projects import router as projects_router
from core.api.routes_public_access import router as public_access_router
from core.api.routes_settings import router as settings_router
from core.api.routes_setup import router as setup_router
from core.api.routes_studio import router as studio_router
from core.api.routes_system import router as system_router
from core.api.routes_web import router as web_router
from core.config import get_settings
from core.database.models import DatabaseInstance, Project
from core.database.session import get_session_factory, init_db


def _reconcile_runtime_state() -> None:
    """Reconcile SQLite project/database statuses with live Docker containers on startup."""
    docker = DockerClient(timeout_seconds=3.0)
    if not docker.is_available():
        return
    try:
        running_ids = {c.id for c in docker.list_containers(include_stopped=False)}
    except Exception:
        return

    db = get_session_factory()()
    try:
        for proj in db.scalars(select(Project).where(Project.container_id.is_not(None))).all():
            is_up = proj.container_id in running_ids
            if proj.status in ("running", "stopped"):
                proj.status = "running" if is_up else "stopped"
        for db_inst in db.scalars(select(DatabaseInstance).where(DatabaseInstance.container_id.is_not(None))).all():
            is_up = db_inst.container_id in running_ids
            if db_inst.status in ("running", "stopped"):
                db_inst.status = "running" if is_up else "stopped"
        db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    settings.ensure_directories()
    settings.get_or_create_master_key()
    init_db(settings.db_path)
    _reconcile_runtime_state()
    yield
    # Cleanly terminate any active tunnel process on agent shutdown
    from engines.loader import load_engine_module

    try:
        load_engine_module("tunnel-engine", "cloudflare").get_cloudflare_provider().stop()
    except Exception:
        pass
    try:
        from core.studio.terminal.manager import get_terminal_manager
        from core.studio.execution.runner import get_execution_runner

        get_terminal_manager().close_all()
        get_execution_runner().stop_all()
    except Exception:
        pass


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="CAMPUS CLOUD Core Agent",
        version=settings.version,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    app.include_router(health_router)
    app.include_router(downloads_router)
    app.include_router(auth_router)
    app.include_router(system_router)
    app.include_router(containers_router)
    app.include_router(projects_router)
    app.include_router(databases_router)
    app.include_router(networking_router)
    app.include_router(public_access_router)
    app.include_router(studio_router)
    app.include_router(web_router)
    app.include_router(settings_router)
    app.include_router(setup_router)

    # Serve built web dashboard with SPA fallback for client-side routes
    dist_dir = (Path(__file__).resolve().parents[2] / "apps" / "web-dashboard" / "dist").resolve()
    if dist_dir.is_dir():
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="web-assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str):
            if full_path == "api" or full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="Not Found")
            if full_path:
                candidate = (dist_dir / full_path).resolve()
                if candidate.is_relative_to(dist_dir) and candidate.is_file():
                    return FileResponse(candidate)
            index_file = dist_dir / "index.html"
            if index_file.is_file():
                return FileResponse(index_file)
            raise HTTPException(status_code=404, detail="Frontend build not found")

    return app

