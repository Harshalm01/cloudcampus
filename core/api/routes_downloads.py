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
    """Return metadata for the Windows Desktop installer if built on disk."""
    if not _SETUP_EXE.is_file():
        return {
            "available": False,
            "platform": "windows-x64",
            "filename": "CampusCloudDesktopSetup.exe",
            "size_bytes": 0,
            "sha256": None,
            "download_url": None,
        }
    return {
        "available": True,
        "platform": "windows-x64",
        "filename": _SETUP_EXE.name,
        "size_bytes": _SETUP_EXE.stat().st_size,
        "sha256": _compute_sha256(_SETUP_EXE),
        "download_url": "/api/v1/downloads/windows-exe",
    }


@router.get("/windows-exe")
def download_windows_exe():
    """Download the real compiled Windows Desktop setup executable."""
    if not _SETUP_EXE.is_file():
        raise HTTPException(
            status_code=404,
            detail="CampusCloudDesktopSetup.exe has not been built on this host.",
        )
    return FileResponse(
        path=str(_SETUP_EXE),
        media_type="application/vnd.microsoft.portable-executable",
        filename=_SETUP_EXE.name,
    )

