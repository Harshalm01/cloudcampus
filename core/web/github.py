"""GitHub integration service for Web Mode (encrypted token, repo listing, clone, commit/push)."""

from __future__ import annotations

import base64
import shutil
import subprocess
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


def list_github_repos(token: str, query: str = "") -> list[dict]:
    resp = httpx.get(
        f"{_GITHUB_API}/user/repos",
        params={"per_page": 50, "sort": "updated", "affiliation": "owner,collaborator"},
        headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"},
        timeout=15.0,
    )
    if resp.status_code != 200:
        raise RuntimeError("Failed to fetch GitHub repositories.")
    q = query.strip().lower()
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


def clone_github_repo(token: str, clone_url: str, branch: str, dest_dir: Path) -> None:
    git_bin = shutil.which("git")
    if not git_bin:
        raise RuntimeError("Git CLI is not installed.")
    if dest_dir.exists():
        shutil.rmtree(dest_dir)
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
        timeout=90,
        shell=False,
    )
    if proc.returncode != 0:
        raise RuntimeError("GitHub clone failed (check branch name and repository permissions).")


def commit_and_push(token: str, workspace: Path, username: str, message: str) -> str:
    git_bin = shutil.which("git")
    if not git_bin:
        raise RuntimeError("Git CLI is not installed.")
    if not (workspace / ".git").exists():
        raise ValueError("Project is not connected to a Git repository.")

    subprocess.run([git_bin, "config", "user.name", username], cwd=str(workspace), check=True, shell=False)
    subprocess.run([git_bin, "config", "user.email", f"{username}@users.noreply.github.com"], cwd=str(workspace), check=True, shell=False)
    subprocess.run([git_bin, "add", "."], cwd=str(workspace), check=True, shell=False)

    status_proc = subprocess.run([git_bin, "status", "--porcelain"], cwd=str(workspace), capture_output=True, text=True, shell=False)
    if status_proc.stdout.strip():
        subprocess.run([git_bin, "commit", "-m", message.strip()], cwd=str(workspace), check=True, capture_output=True, text=True, shell=False)

    push_proc = subprocess.run(
        [git_bin, "-c", f"http.extraheader={_auth_header_arg(token)}", "push"],
        cwd=str(workspace),
        capture_output=True,
        text=True,
        timeout=60,
        shell=False,
    )
    if push_proc.returncode != 0:
        raise RuntimeError("Git push failed (verify write access to this repository).")
    return "Committed and pushed to GitHub."

