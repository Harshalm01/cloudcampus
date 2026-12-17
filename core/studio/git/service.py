"""Local Git source control service using the host git CLI (shell=False)."""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path


def _run_git(workspace: Path, args: list[str], timeout: float = 30.0) -> str:
    git_bin = shutil.which("git")
    if not git_bin:
        raise RuntimeError("Git is not installed on this machine.")
    proc = subprocess.run(
        [git_bin, *args],
        cwd=str(workspace),
        capture_output=True,
        text=True,
        timeout=timeout,
        shell=False,
    )
    if proc.returncode != 0:
        raise RuntimeError((proc.stderr or proc.stdout or "Git command failed").strip())
    return proc.stdout


def git_status(workspace: Path) -> dict:
    if not (workspace / ".git").exists():
        return {"is_repo": False, "branch": None, "changes": [], "branches": []}

    branch = _run_git(workspace, ["branch", "--show-current"]).strip() or "main"
    porcelain = _run_git(workspace, ["status", "--porcelain"])
    changes = []
    for line in porcelain.splitlines():
        if len(line) < 4:
            continue
        code = line[:2]
        path = line[3:]
        changes.append({"status": code.strip() or code, "staged": code[0] != " " and code[0] != "?", "path": path})

    raw_branches = _run_git(workspace, ["branch", "--format=%(refname:short)"])
    branches = [b.strip() for b in raw_branches.splitlines() if b.strip()]

    user_name = ""
    user_email = ""
    remote_url = ""
    cred_helper = ""
    try:
        user_name = _run_git(workspace, ["config", "user.name"]).strip()
    except Exception:
        pass
    try:
        user_email = _run_git(workspace, ["config", "user.email"]).strip()
    except Exception:
        pass
    try:
        remote_url = _run_git(workspace, ["remote", "get-url", "origin"]).strip()
    except Exception:
        pass
    try:
        cred_helper = _run_git(workspace, ["config", "credential.helper"]).strip()
    except Exception:
        pass

    gh_logged_in = False
    gh_user = None
    gh_bin = shutil.which("gh")
    if gh_bin:
        try:
            proc = subprocess.run(
                [gh_bin, "auth", "status"],
                capture_output=True,
                text=True,
                timeout=5.0,
                shell=False,
            )
            gh_logged_in = proc.returncode == 0
            combined = (proc.stdout or "") + "\n" + (proc.stderr or "")
            for line in combined.splitlines():
                if "Logged in to" in line and "account " in line:
                    gh_user = line.split("account ", 1)[1].split()[0].strip()
                    break
        except Exception:
            pass

    return {
        "is_repo": True,
        "branch": branch,
        "changes": changes,
        "branches": branches,
        "user_name": user_name,
        "user_email": user_email,
        "remote_url": remote_url,
        "credential_helper": cred_helper or None,
        "gh_installed": gh_bin is not None,
        "gh_logged_in": gh_logged_in,
        "gh_user": gh_user,
    }


def git_set_identity(workspace: Path, name: str, email: str) -> None:
    if not name.strip() or not email.strip():
        raise ValueError("Git user.name and user.email are required.")
    _run_git(workspace, ["config", "user.name", name.strip()])
    _run_git(workspace, ["config", "user.email", email.strip()])


def git_diff(workspace: Path, rel_path: str | None = None) -> str:
    args = ["diff"]
    if rel_path:
        args.extend(["--", rel_path])
    return _run_git(workspace, args)


def git_stage(workspace: Path, rel_path: str = ".") -> None:
    _run_git(workspace, ["add", "--", rel_path])


def git_unstage(workspace: Path, rel_path: str) -> None:
    _run_git(workspace, ["reset", "HEAD", "--", rel_path])


def git_commit(workspace: Path, message: str) -> str:
    if not message.strip():
        raise ValueError("Commit message cannot be empty.")
    return _run_git(workspace, ["commit", "-m", message.strip()])


def git_checkout(workspace: Path, branch: str, create: bool = False) -> None:
    args = ["checkout", "-b", branch] if create else ["checkout", branch]
    _run_git(workspace, args)


def git_pull(workspace: Path) -> str:
    return _run_git(workspace, ["pull"], timeout=60.0)


def git_push(workspace: Path) -> str:
    try:
        return _run_git(workspace, ["push"], timeout=60.0) or "Pushed to origin successfully."
    except RuntimeError as exc:
        msg = str(exc)
        lowered = msg.lower()
        if "403" in lowered or "permission" in lowered or "denied" in lowered:
            raise RuntimeError(
                f"Push denied by GitHub: you do not have write access to this repository (or need to sign in). Details: {msg}"
            ) from exc
        if "authentication" in lowered or "could not read username" in lowered:
            raise RuntimeError(
                "GitHub authentication required. Sign in via Git Credential Manager or run 'gh auth login' in the Studio terminal."
            ) from exc
        raise
