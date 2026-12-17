"""Health and agent liveness endpoints."""

from __future__ import annotations

import time
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from agent.system.hardware import check_prerequisites
from core.config import get_settings
from core.database.session import get_db

router = APIRouter(prefix="/api/v1", tags=["health"])
_START_TIME = time.monotonic()


@router.get("/health")
def get_health(db: Session = Depends(get_db)) -> dict:
    settings = get_settings()
    db_ok = False
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False

    prereqs = check_prerequisites()
    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.app_name,
        "version": settings.version,
        "uptime_seconds": round(time.monotonic() - _START_TIME, 1),
        "database": "connected" if db_ok else "error",
        "docker": {
            "installed": prereqs.docker_installed,
            "running": prereqs.docker_running,
            "version": prereqs.docker_version,
        },
    }

