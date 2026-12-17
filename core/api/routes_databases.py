"""PostgreSQL provisioning, storage overview, and local backup/restore endpoints."""

from __future__ import annotations

import secrets
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from agent.docker.client import DockerUnavailableError
from core.auth.secrets import decrypt_secret, encrypt_secret
from core.auth.service import get_current_user, record_audit
from core.config import get_settings
from core.database.models import BackupRecord, DatabaseInstance, User
from core.database.session import get_db
from engines.loader import load_engine_module

router = APIRouter(prefix="/api/v1", tags=["databases"])


def get_postgres_engine():
    mod = load_engine_module("database-engine", "postgres")
    return mod.PostgresEngine()


class CreateDatabaseRequest(BaseModel):
    name: str = Field(min_length=2, max_length=48, pattern=r"^[a-zA-Z0-9_-]+$")
    db_name: str = Field(default="appdb", min_length=2, max_length=48, pattern=r"^[a-zA-Z0-9_]+$")
    username: str = Field(default="campususer", min_length=2, max_length=48, pattern=r"^[a-zA-Z0-9_]+$")


def _serialize_db(row: DatabaseInstance) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "slug": row.slug,
        "engine": row.engine,
        "version": row.version,
        "container_id": row.container_id,
        "port": row.port,
        "username": row.username,
        "db_name": row.db_name,
        "volume_path": row.volume_path,
        "status": row.status,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


@router.get("/databases")
def list_databases(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    rows = db.scalars(select(DatabaseInstance).order_by(desc(DatabaseInstance.created_at))).all()
    return {"items": [_serialize_db(r) for r in rows]}


@router.post("/databases", status_code=status.HTTP_201_CREATED)
def create_database(
    payload: CreateDatabaseRequest,
    request: Request,
    pg=Depends(get_postgres_engine),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    pg_mod = load_engine_module("database-engine", "postgres")
    importer = load_engine_module("deployment-engine", "importer")
    slug = importer.make_slug(payload.name)

    if db.scalar(select(DatabaseInstance).where((DatabaseInstance.name == payload.name) | (DatabaseInstance.slug == slug))):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "DATABASE_EXISTS", "message": "A database with this name already exists."},
        )

    port = pg_mod.allocate_db_port(db)
    raw_password = secrets.token_urlsafe(18)
    volume_path = get_settings().volumes_dir / f"db-{slug}"

    try:
        cid = pg.provision(
            slug=slug,
            port=port,
            username=payload.username,
            password=raw_password,
            db_name=payload.db_name,
            volume_path=volume_path,
        )
    except DockerUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "DOCKER_UNAVAILABLE", "message": exc.message, "hint": exc.hint},
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={"code": "DB_PROVISION_FAILED", "message": str(exc)},
        ) from exc

    row = DatabaseInstance(
        name=payload.name,
        slug=slug,
        engine="postgres",
        version="16-alpine",
        container_id=cid,
        port=port,
        username=payload.username,
        password_encrypted=encrypt_secret(raw_password),
        db_name=payload.db_name,
        volume_path=str(volume_path),
        status="running",
    )
    db.add(row)
    db.commit()
    db.refresh(row)

    client_ip = request.client.host if request.client else "127.0.0.1"
    record_audit(
        db,
        action="database.create",
        actor=current_user.username,
        target_type="database",
        target_id=row.id,
        details=f"{row.name} (postgres:{row.port})",
        client_ip=client_ip,
    )
    return _serialize_db(row)


@router.get("/databases/{db_id}/connection")
def get_database_connection(
    db_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    row = db.get(DatabaseInstance, db_id)
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Database not found."})

    password = decrypt_secret(row.password_encrypted)
    conn_str = f"postgresql://{row.username}:{password}@127.0.0.1:{row.port}/{row.db_name}"

    client_ip = request.client.host if request.client else "127.0.0.1"
    record_audit(
        db,
        action="database.credentials.read",
        actor=current_user.username,
        target_type="database",
        target_id=row.id,
        client_ip=client_ip,
    )
    return {
        "host": "127.0.0.1",
        "port": row.port,
        "username": row.username,
        "password": password,
        "db_name": row.db_name,
        "connection_string": conn_str,
    }


@router.post("/databases/{db_id}/start")
def start_database(
    db_id: str,
    request: Request,
    pg=Depends(get_postgres_engine),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    row = db.get(DatabaseInstance, db_id)
    if not row or not row.container_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Database not found."})
    pg.start(row.container_id)
    row.status = "running"
    db.commit()
    record_audit(db, action="database.start", actor=current_user.username, target_type="database", target_id=row.id, client_ip=request.client.host if request.client else "127.0.0.1")
    return _serialize_db(row)


@router.post("/databases/{db_id}/stop")
def stop_database(
    db_id: str,
    request: Request,
    pg=Depends(get_postgres_engine),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    row = db.get(DatabaseInstance, db_id)
    if not row or not row.container_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Database not found."})
    pg.stop(row.container_id)
    row.status = "stopped"
    db.commit()
    record_audit(db, action="database.stop", actor=current_user.username, target_type="database", target_id=row.id, client_ip=request.client.host if request.client else "127.0.0.1")
    return _serialize_db(row)


@router.delete("/databases/{db_id}")
def delete_database(
    db_id: str,
    request: Request,
    pg=Depends(get_postgres_engine),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    row = db.get(DatabaseInstance, db_id)
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Database not found."})
    if row.container_id:
        try:
            pg.delete(row.container_id, Path(row.volume_path))
        except Exception:
            pass
    name = row.name
    db.delete(row)
    db.commit()
    record_audit(db, action="database.delete", actor=current_user.username, target_type="database", target_id=db_id, details=name, client_ip=request.client.host if request.client else "127.0.0.1")
    return {"deleted": db_id}


@router.post("/databases/{db_id}/backup", status_code=status.HTTP_201_CREATED)
def backup_database(
    db_id: str,
    request: Request,
    pg=Depends(get_postgres_engine),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    row = db.get(DatabaseInstance, db_id)
    if not row or not row.container_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Database not found."})

    ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    dest = get_settings().backups_dir / f"db-{row.slug}-{ts}.sql"
    size_bytes, sha = pg.backup_sql(row.container_id, row.username, row.db_name, dest)

    rec = BackupRecord(
        target_type="database",
        target_id=row.id,
        target_name=row.name,
        file_path=str(dest),
        size_bytes=size_bytes,
        checksum_sha256=sha,
        status="completed",
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)

    record_audit(db, action="backup.database", actor=current_user.username, target_type="backup", target_id=rec.id, details=row.name, client_ip=request.client.host if request.client else "127.0.0.1")
    return {
        "id": rec.id,
        "target_type": rec.target_type,
        "target_name": rec.target_name,
        "file_path": rec.file_path,
        "size_bytes": rec.size_bytes,
        "checksum_sha256": rec.checksum_sha256,
        "created_at": rec.created_at.isoformat(),
    }


@router.post("/backups/platform", status_code=status.HTTP_201_CREATED)
def create_platform_backup(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    storage_mod = load_engine_module("storage-engine", "storage")
    dest, size_bytes, sha = storage_mod.backup_platform_metadata()
    rec = BackupRecord(
        target_type="platform",
        target_id=None,
        target_name="campuscloud.db",
        file_path=str(dest),
        size_bytes=size_bytes,
        checksum_sha256=sha,
        status="completed",
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    record_audit(db, action="backup.platform", actor=current_user.username, target_type="backup", target_id=rec.id, client_ip=request.client.host if request.client else "127.0.0.1")
    return {
        "id": rec.id,
        "target_type": rec.target_type,
        "target_name": rec.target_name,
        "file_path": rec.file_path,
        "size_bytes": rec.size_bytes,
        "checksum_sha256": rec.checksum_sha256,
        "created_at": rec.created_at.isoformat(),
    }


@router.post("/backups/{backup_id}/restore")
def restore_backup(
    backup_id: str,
    request: Request,
    pg=Depends(get_postgres_engine),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    rec = db.get(BackupRecord, backup_id)
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Backup not found."})
    if rec.target_type != "database" or not rec.target_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "UNSUPPORTED_RESTORE", "message": "Only database SQL backups can be restored live."})

    row = db.get(DatabaseInstance, rec.target_id)
    if not row or not row.container_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Target database no longer exists."})

    pg.restore_sql(row.container_id, row.username, row.db_name, Path(rec.file_path))
    record_audit(db, action="backup.restore", actor=current_user.username, target_type="database", target_id=row.id, details=rec.id, client_ip=request.client.host if request.client else "127.0.0.1")
    return {"restored": rec.id, "database_id": row.id}


@router.get("/backups")
def list_backups(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> dict:
    rows = db.scalars(select(BackupRecord).order_by(desc(BackupRecord.created_at))).all()
    return {
        "items": [
            {
                "id": r.id,
                "target_type": r.target_type,
                "target_id": r.target_id,
                "target_name": r.target_name,
                "file_path": r.file_path,
                "size_bytes": r.size_bytes,
                "checksum_sha256": r.checksum_sha256,
                "status": r.status,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
    }


@router.get("/storage/overview")
def storage_overview(_user: User = Depends(get_current_user)) -> dict:
    storage_mod = load_engine_module("storage-engine", "storage")
    return storage_mod.get_storage_overview()

