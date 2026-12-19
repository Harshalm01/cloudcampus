"""GitHub integration service for Web Mode (encrypted token, repo listing, clone, commit/push)."""

from __future__ import annotations

import base64
import os
import re
import shutil
import stat
import subprocess
import time
from pathlib import Path

import httpx

_GITHUB_API = "https://api.github.com"


def verify_github_token(token: str) -> str:
    resp = httpx.get(
        f"{_GITHUB_API}/user",
        headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"},
        timeout=10.0,
    )
    if resp.status_code != 200:
        raise ValueError("Invalid GitHub token or insufficient permissions.")
    return str(resp.json().get("login") or "github-user")


def _extract_owner_repo(query: str) -> str | None:
    trimmed = query.strip()
    m_url = re.search(r"github\.com/([^/\s]+)/([^/\s#?]+)", trimmed, re.IGNORECASE)
    if m_url:
        return f"{m_url.group(1)}/{m_url.group(2).removesuffix('.git')}"
    m_slug = re.match(r"^([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+)$", trimmed)
    if m_slug:
        return f"{m_slug.group(1)}/{m_slug.group(2).removesuffix('.git')}"
    return None


def list_github_repos(token: str, query: str = "") -> list[dict]:
    headers = {"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"}
    direct_slug = _extract_owner_repo(query)
    if direct_slug:
        direct_resp = httpx.get(f"{_GITHUB_API}/repos/{direct_slug}", headers=headers, timeout=10.0)
        if direct_resp.status_code == 200:
            r = direct_resp.json()
            return [
                {
                    "full_name": str(r.get("full_name", direct_slug)),
                    "name": str(r.get("name", direct_slug.split("/")[-1])),
                    "private": bool(r.get("private", False)),
                    "default_branch": str(r.get("default_branch", "main")),
                    "clone_url": str(r.get("clone_url", "")),
                }
            ]

    resp = httpx.get(
        f"{_GITHUB_API}/user/repos",
        params={"per_page": 50, "sort": "updated", "affiliation": "owner,collaborator"},
        headers=headers,
        timeout=15.0,
    )
    if resp.status_code != 200:
        raise RuntimeError("Failed to fetch GitHub repositories.")
    q = (direct_slug or query).strip().lower()
    repos = []
    for r in resp.json():
        full_name = str(r.get("full_name", ""))
        if q and q not in full_name.lower():
            continue
        repos.append(
            {
                "full_name": full_name,
                "name": str(r.get("name", "")),
                "private": bool(r.get("private", False)),
                "default_branch": str(r.get("default_branch", "main")),
                "clone_url": str(r.get("clone_url", "")),
            }
        )
    return repos


def list_repo_branches(token: str, full_name: str) -> list[str]:
    resp = httpx.get(
        f"{_GITHUB_API}/repos/{full_name}/branches",
        headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"},
        timeout=10.0,
    )
    if resp.status_code != 200:
        return ["main"]
    return [str(b.get("name")) for b in resp.json() if b.get("name")]


def _auth_header_arg(token: str) -> str:
    basic = base64.b64encode(f"x-access-token:{token}".encode("utf-8")).decode("ascii")
    return f"AUTHORIZATION: basic {basic}"


def _safe_rmtree(path: Path) -> None:
    """Remove a directory on Windows, clearing read-only .git pack attributes."""
    def _on_exc(func, p, _exc):
        try:
            os.chmod(p, stat.S_IWRITE)
            func(p)
        except OSError:
            pass

    last_err: OSError | None = None
    for attempt in range(4):
        try:
            shutil.rmtree(path, onexc=_on_exc)
            if not path.exists():
                return
        except OSError as exc:
            last_err = exc
        time.sleep(0.4 * (attempt + 1))

    if path.exists():
        # Try moving the locked folder aside so a fresh clone can proceed cleanly
        stale = path.with_name(f"{path.name}.stale.{int(time.time())}")
        try:
            path.rename(stale)
        except OSError as exc:
            raise RuntimeError(
                f"Workspace '{path.name}' is currently locked by another Git process. Wait a few seconds and click Import again."
            ) from (last_err or exc)


def clone_github_repo(token: str, clone_url: str, branch: str, dest_dir: Path) -> None:
    git_bin = shutil.which("git")
    if not git_bin:
        raise RuntimeError("Git CLI is not installed.")
    if dest_dir.exists():
        _safe_rmtree(dest_dir)
    proc = subprocess.run(
        [
            git_bin,
            "-c",
            f"http.extraheader={_auth_header_arg(token)}",
            "clone",
            "--depth",
            "1",
            "-b",
            branch,
            clone_url,
            str(dest_dir),
        ],
        capture_output=True,
        text=True,
        timeout=180,
        shell=False,
    )
    if proc.returncode != 0:
        raise RuntimeError("GitHub clone failed (check branch name and repository permissions).")


def set_git_remote(workspace: Path, repo_input: str) -> tuple[str, str]:
    """Attach or update the origin remote for a workspace. Returns (full_name, remote_url)."""
    git_bin = shutil.which("git")
    if not git_bin:
        raise RuntimeError("Git CLI is not installed.")
    full_name = _extract_owner_repo(repo_input)
    if not full_name:
        raise ValueError("Enter a valid GitHub repository URL or owner/repo slug.")
    remote_url = f"https://github.com/{full_name}.git"
    if not (workspace / ".git").exists():
        subprocess.run([git_bin, "init", "-b", "main"], cwd=str(workspace), check=True, capture_output=True, text=True, shell=False)
    check = subprocess.run([git_bin, "remote", "get-url", "origin"], cwd=str(workspace), capture_output=True, text=True, shell=False)
    if check.returncode == 0:
        subprocess.run([git_bin, "remote", "set-url", "origin", remote_url], cwd=str(workspace), check=True, capture_output=True, text=True, shell=False)
    else:
        subprocess.run([git_bin, "remote", "add", "origin", remote_url], cwd=str(workspace), check=True, capture_output=True, text=True, shell=False)
    return full_name, remote_url


def create_branch(token: str, workspace: Path, branch_name: str, push: bool = True) -> str:
    """Create and check out a new branch, optionally pushing it to origin."""
    git_bin = shutil.which("git")
    if not git_bin:
        raise RuntimeError("Git CLI is not installed.")
    if not (workspace / ".git").exists():
        raise ValueError("Project is not connected to a Git repository. Use 'Change Repo' first.")
    clean = branch_name.strip()
    if not re.match(r"^[A-Za-z0-9][A-Za-z0-9._/-]{0,63}$", clean) or ".." in clean:
        raise ValueError("Invalid branch name. Use letters, numbers, '-', '_', '.', or '/'.")
    proc = subprocess.run([git_bin, "checkout", "-b", clean], cwd=str(workspace), capture_output=True, text=True, shell=False)
    if proc.returncode != 0:
        # Branch may already exist locally — switch to it
        sw = subprocess.run([git_bin, "checkout", clean], cwd=str(workspace), capture_output=True, text=True, shell=False)
        if sw.returncode != 0:
            raise RuntimeError(proc.stderr.strip() or f"Failed to create branch '{clean}'.")
    if push:
        push_proc = subprocess.run(
            [git_bin, "-c", f"http.extraheader={_auth_header_arg(token)}", "push", "-u", "origin", clean],
            cwd=str(workspace),
            capture_output=True,
            text=True,
            timeout=60,
            shell=False,
        )
        if push_proc.returncode != 0:
            raise RuntimeError(push_proc.stderr.strip() or f"Branch '{clean}' created locally, but push to origin failed.")
    return clean


def commit_and_push(token: str, workspace: Path, username: str, message: str) -> str:
    git_bin = shutil.which("git")
    if not git_bin:
        raise RuntimeError("Git CLI is not installed.")
    if not (workspace / ".git").exists():
        raise ValueError("Project is not connected to a Git repository. Use 'Change Repo' first.")

    subprocess.run([git_bin, "config", "user.name", username], cwd=str(workspace), check=True, shell=False)
    subprocess.run([git_bin, "config", "user.email", f"{username}@users.noreply.github.com"], cwd=str(workspace), check=True, shell=False)
    subprocess.run([git_bin, "add", "."], cwd=str(workspace), check=True, shell=False)

    status_proc = subprocess.run([git_bin, "status", "--porcelain"], cwd=str(workspace), capture_output=True, text=True, shell=False)
    if status_proc.stdout.strip():
        subprocess.run([git_bin, "commit", "-m", message.strip()], cwd=str(workspace), check=True, capture_output=True, text=True, shell=False)

    push_proc = subprocess.run(
        [git_bin, "-c", f"http.extraheader={_auth_header_arg(token)}", "push", "-u", "origin", "HEAD"],
        cwd=str(workspace),
        capture_output=True,
        text=True,
        timeout=60,
        shell=False,
    )
    if push_proc.returncode != 0:
        raise RuntimeError(push_proc.stderr.strip() or "Git push failed (verify write access to this repository).")
    return "Committed and pushed to GitHub."

