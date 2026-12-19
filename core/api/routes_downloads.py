"""Download endpoints for verified CAMPUS CLOUD Desktop installer artifacts."""

from __future__ import annotations

import hashlib
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

router = APIRouter(prefix="/api/v1/downloads", tags=["downloads"])

_SETUP_EXE = (
    Path(__file__).resolve().parents[2]
    / "apps"
    / "desktop"
    / "dist"
    / "CampusCloudDesktopSetup.exe"
)


def _compute_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


@router.get("/info")
def get_download_info():
    """Desktop installer downloads are currently marked Coming Soon."""
    return {
        "available": False,
        "coming_soon": True,
        "platform": "windows-x64",
        "filename": "CampusCloudDesktopSetup.exe",
        "size_bytes": 0,
        "sha256": None,
        "download_url": None,
    }


@router.get("/windows-exe")
def download_windows_exe():
    """Desktop installer downloads are temporarily disabled (Coming Soon)."""
    raise HTTPException(
        status_code=503,
        detail="CAMPUS CLOUD Desktop installer is Coming Soon and not available for download yet.",
    )

