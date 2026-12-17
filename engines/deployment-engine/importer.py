"""Safe project import from local folders or Git repositories."""

from __future__ import annotations

import re
import shutil
import subprocess
from pathlib import Path

_SLUG_RE = re.compile(r"[^a-z0-9-]+")
_GIT_HTTPS_RE = re.compile(r"^https://[a-zA-Z0-9._-]+/[a-zA-Z0-9._/-]+(?:\.git)?$")

_IGNORE_PATTERNS = shutil.ignore_patterns(
    "node_modules",
    ".venv",
    "venv",
    "__pycache__",
    ".pytest_cache",
    "target",
    ".git",
)


def make_slug(name: str) -> str:
    slug = _SLUG_RE.sub("-", name.strip().lower()).strip("-")
    return slug or "project"


def import_local_folder(source_path: str, dest_dir: Path) -> Path:
    src = Path(source_path).resolve()
    if not src.is_dir():
        raise ValueError(f"Local folder does not exist: {source_path}")
    if dest_dir.exists():
        shutil.rmtree(dest_dir)
    shutil.copytree(src, dest_dir, ignore=_IGNORE_PATTERNS)
    return dest_dir


def import_git_repo(git_url: str, dest_dir: Path) -> Path:
    cleaned = git_url.strip()
    if not _GIT_HTTPS_RE.match(cleaned):
        raise ValueError("Only valid https:// Git repository URLs are supported.")

    git_bin = shutil.which("git")
    if not git_bin:
        raise RuntimeError("Git is not installed on this machine.")

    if dest_dir.exists():
        shutil.rmtree(dest_dir)

    proc = subprocess.run(
        [git_bin, "clone", "--depth", "1", cleaned, str(dest_dir)],
        capture_output=True,
        text=True,
        timeout=120,
        shell=False,
    )
    if proc.returncode != 0:
        err = (proc.stderr or proc.stdout or "").strip()
        raise RuntimeError(f"Git clone failed: {err}")
    return dest_dir

