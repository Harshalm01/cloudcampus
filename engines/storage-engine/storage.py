"""Local filesystem storage accounting and SQLite metadata backups."""

from __future__ import annotations

import hashlib
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from core.config import get_settings


def dir_size_bytes(path: Path) -> int:
    if not path.exists():
        return 0
    total = 0
    for item in path.rglob("*"):
        if item.is_file():
            try:
                total += item.stat().st_size
            except OSError:
                pass
    return total


def get_storage_overview() -> dict:
    settings = get_settings()
    projects_bytes = dir_size_bytes(settings.projects_dir)
    volumes_bytes = dir_size_bytes(settings.volumes_dir)
    backups_bytes = dir_size_bytes(settings.backups_dir)
    logs_bytes = dir_size_bytes(settings.logs_dir)
    db_bytes = dir_size_bytes(settings.db_dir)

    return {
        "data_dir": str(settings.data_dir),
        "total_bytes": projects_bytes + volumes_bytes + backups_bytes + logs_bytes + db_bytes,
        "breakdown": {
            "projects_bytes": projects_bytes,
            "volumes_bytes": volumes_bytes,
            "backups_bytes": backups_bytes,
            "logs_bytes": logs_bytes,
            "metadata_db_bytes": db_bytes,
        },
    }


def backup_platform_metadata() -> tuple[Path, int, str]:
    """Create a consistent SQLite hot-backup of campuscloud.db."""
    settings = get_settings()
    settings.backups_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    dest = settings.backups_dir / f"platform-metadata-{ts}.db"

    src_conn = sqlite3.connect(str(settings.db_path))
    dst_conn = sqlite3.connect(str(dest))
    try:
        src_conn.backup(dst_conn)
    finally:
        dst_conn.close()
        src_conn.close()

    data = dest.read_bytes()
    return dest, len(data), hashlib.sha256(data).hexdigest()

