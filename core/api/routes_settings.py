"""Platform settings, resource policies, and audit log endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from core.api.schemas import SettingsUpdateRequest
from core.auth.service import get_current_user, record_audit
from core.database.models import AuditLog, Setting, User
from core.database.session import get_db

router = APIRouter(prefix="/api/v1", tags=["settings"])

_DEFAULT_SETTINGS: dict[str, tuple[str, str]] = {
    "max_cpu_percent": ("75", "int"),
    "max_memory_percent": ("75", "int"),
    "max_concurrent_builds": ("2", "int"),
    "lan_access_enabled": ("false", "bool"),
}


def _parse_setting(raw: str, value_type: str):
    if value_type == "int":
        return int(raw)
    if value_type == "float":
        return float(raw)
    if value_type == "bool":
        return raw.lower() == "true"
    return raw


def _read_all_settings(db: Session) -> dict:
    rows = {row.key: row for row in db.scalars(select(Setting)).all()}
    result: dict = {}
    for key, (default_val, val_type) in _DEFAULT_SETTINGS.items():
        if key in rows:
            result[key] = _parse_setting(rows[key].value, rows[key].value_type)
        else:
            result[key] = _parse_setting(default_val, val_type)
    return result


@router.get("/settings")
def get_settings_endpoint(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    return _read_all_settings(db)


@router.patch("/settings")
def update_settings_endpoint(
    payload: SettingsUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    updates = payload.model_dump(exclude_none=True)
    for key, value in updates.items():
        _, val_type = _DEFAULT_SETTINGS[key]
        str_val = "true" if value is True else "false" if value is False else str(value)
        existing = db.get(Setting, key)
        if existing:
            existing.value = str_val
            existing.value_type = val_type
        else:
            db.add(Setting(key=key, value=str_val, value_type=val_type))
    db.commit()

    if updates:
        client_ip = request.client.host if request.client else "127.0.0.1"
        record_audit(
            db,
            action="settings.update",
            actor=current_user.username,
            target_type="settings",
            details=", ".join(f"{k}={v}" for k, v in updates.items()),
            client_ip=client_ip,
        )

    return _read_all_settings(db)


@router.get("/audit-logs")
def list_audit_logs(
    limit: int = 50,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    clamped = max(1, min(limit, 200))
    rows = db.scalars(select(AuditLog).order_by(desc(AuditLog.created_at)).limit(clamped)).all()
    return {
        "items": [
            {
                "id": row.id,
                "action": row.action,
                "actor": row.actor,
                "target_type": row.target_type,
                "target_id": row.target_id,
                "status": row.status,
                "details": row.details,
                "client_ip": row.client_ip,
                "created_at": row.created_at.isoformat() if row.created_at else None,
            }
            for row in rows
        ]
    }


@router.delete("/audit-logs/{log_id}")
def delete_audit_log(
    log_id: str,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    row = db.get(AuditLog, log_id)
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Audit log entry not found."},
        )
    db.delete(row)
    db.commit()
    return {"deleted": log_id}


@router.delete("/audit-logs")
def clear_audit_logs(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    count = db.query(AuditLog).delete()
    db.commit()
    record_audit(
        db,
        action="audit.clear",
        actor=current_user.username,
        target_type="audit_logs",
        details=f"Cleared {count} audit log entry(ies)",
        client_ip=request.client.host if request.client else "127.0.0.1",
    )
    return {"cleared": count}

