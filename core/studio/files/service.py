"""Sandboxed workspace file operations with path confinement, conflict detection, and atomic writes."""

from __future__ import annotations

import hashlib
import os
import shutil
import tempfile
from pathlib import Path

_IGNORED_DIRS = {
    ".git",
    "node_modules",
    ".venv",
    "venv",
    "__pycache__",
    ".pytest_cache",
    "dist",
    "target",
}

_MAX_READ_BYTES = 2 * 1024 * 1024  # 2 MB text guard


class WorkspaceSecurityError(PermissionError):
    """Raised on path traversal or symlink escape outside the authorized workspace."""


class FileConflictError(RuntimeError):
    """Raised when a file changed externally since it was last read."""


def resolve_safe_path(workspace_root: Path, rel_path: str) -> Path:
    root = workspace_root.resolve()
    cleaned = rel_path.strip().lstrip("/\\")
    candidate = (root / cleaned) if cleaned else root
    resolved = candidate.resolve(strict=False)

    if not resolved.is_relative_to(root):
        raise WorkspaceSecurityError(f"Access denied outside workspace: {rel_path}")

    # Walk parents to ensure no symlink escapes the workspace root
    curr = candidate
    while curr != root and curr.parent != curr:
        if curr.is_symlink() and not curr.resolve().is_relative_to(root):
            raise WorkspaceSecurityError(f"Symlink escapes workspace: {rel_path}")
        curr = curr.parent
    return resolved


def build_tree(workspace_root: Path, rel_path: str = "", max_depth: int = 4) -> list[dict]:
    root = workspace_root.resolve()
    target = resolve_safe_path(root, rel_path)
    if not target.is_dir():
        return []

    def _walk(directory: Path, depth: int) -> list[dict]:
        if depth > max_depth:
            return []
        entries: list[dict] = []
        try:
            children = sorted(
                directory.iterdir(),
                key=lambda p: (not p.is_dir(), p.name.lower()),
            )
        except OSError:
            return []

        for child in children:
            if child.name in _IGNORED_DIRS:
                continue
            if child.is_symlink() and not child.resolve().is_relative_to(root):
                continue
            rel = child.relative_to(root).as_posix()
            if child.is_dir():
                entries.append(
                    {
                        "name": child.name,
                        "path": rel,
                        "type": "directory",
                        "children": _walk(child, depth + 1),
                    }
                )
            else:
                entries.append(
                    {
                        "name": child.name,
                        "path": rel,
                        "type": "file",
                        "size": child.stat().st_size if child.exists() else 0,
                    }
                )
        return entries

    return _walk(target, 0)


def read_file(workspace_root: Path, rel_path: str) -> dict:
    target = resolve_safe_path(workspace_root, rel_path)
    if not target.is_file():
        raise FileNotFoundError(f"File not found: {rel_path}")
    size = target.stat().st_size
    if size > _MAX_READ_BYTES:
        raise ValueError(f"File exceeds 2 MB editor limit ({size} bytes).")

    raw = target.read_bytes()
    if b"\x00" in raw[:4096]:
        raise ValueError("Binary file cannot be opened in text editor.")

    content = raw.decode("utf-8", errors="replace")
    sha = hashlib.sha256(raw).hexdigest()
    return {
        "path": target.relative_to(workspace_root.resolve()).as_posix(),
        "content": content,
        "sha256": sha,
        "size": size,
        "mtime_ns": target.stat().st_mtime_ns,
    }


def write_file_atomic(
    workspace_root: Path,
    rel_path: str,
    content: str,
    expected_sha256: str | None = None,
) -> dict:
    target = resolve_safe_path(workspace_root, rel_path)
    target.parent.mkdir(parents=True, exist_ok=True)

    if expected_sha256 is not None and target.is_file():
        current_sha = hashlib.sha256(target.read_bytes()).hexdigest()
        if current_sha != expected_sha256:
            raise FileConflictError(
                "File has been modified on disk since you opened it. Reload or overwrite explicitly."
            )

    raw = content.encode("utf-8")
    fd, tmp_name = tempfile.mkstemp(dir=str(target.parent), prefix=".cc_tmp_")
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(raw)
        os.replace(tmp_name, target)
    except Exception:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise

    return {
        "path": target.relative_to(workspace_root.resolve()).as_posix(),
        "sha256": hashlib.sha256(raw).hexdigest(),
        "size": len(raw),
        "mtime_ns": target.stat().st_mtime_ns,
    }


def create_entry(workspace_root: Path, rel_path: str, entry_type: str = "file") -> dict:
    target = resolve_safe_path(workspace_root, rel_path)
    if target.exists():
        raise FileExistsError(f"Already exists: {rel_path}")
    if entry_type == "directory":
        target.mkdir(parents=True, exist_ok=False)
    else:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text("", encoding="utf-8")
    return {
        "path": target.relative_to(workspace_root.resolve()).as_posix(),
        "type": entry_type,
    }


def rename_entry(workspace_root: Path, old_rel: str, new_rel: str) -> dict:
    src = resolve_safe_path(workspace_root, old_rel)
    dst = resolve_safe_path(workspace_root, new_rel)
    if not src.exists():
        raise FileNotFoundError(f"Source not found: {old_rel}")
    if dst.exists():
        raise FileExistsError(f"Destination already exists: {new_rel}")
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(str(src), str(dst))
    return {"path": dst.relative_to(workspace_root.resolve()).as_posix()}


def delete_entry(workspace_root: Path, rel_path: str) -> dict:
    root = workspace_root.resolve()
    target = resolve_safe_path(root, rel_path)
    if target == root:
        raise WorkspaceSecurityError("Cannot delete workspace root.")
    if not target.exists():
        raise FileNotFoundError(f"Not found: {rel_path}")
    if target.is_dir():
        shutil.rmtree(target)
    else:
        target.unlink()
    return {"deleted": rel_path}


def search_workspace(workspace_root: Path, query: str, limit: int = 50) -> list[dict]:
    q = query.strip().lower()
    if not q:
        return []
    root = workspace_root.resolve()
    matches: list[dict] = []

    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in _IGNORED_DIRS]
        for fname in filenames:
            if len(matches) >= limit:
                return matches
            fpath = Path(dirpath) / fname
            rel = fpath.relative_to(root).as_posix()
            if q in rel.lower():
                matches.append({"path": rel, "line": 1, "preview": f"File: {rel}"})
                continue
            try:
                if fpath.stat().st_size > 256 * 1024:
                    continue
                text = fpath.read_text(encoding="utf-8", errors="ignore")
                for idx, line in enumerate(text.splitlines(), start=1):
                    if q in line.lower():
                        matches.append({"path": rel, "line": idx, "preview": line.strip()[:140]})
                        break
            except OSError:
                continue
    return matches

