"""Vercel DeploymentProvider using official Vercel REST APIs (v2/v3/v13)."""

from __future__ import annotations

import hashlib
import os
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import httpx

from engines.loader import load_engine_module

_base = load_engine_module("deploy-providers", "base")
DeploymentProvider = _base.DeploymentProvider
ExternalDeploymentResult = _base.ExternalDeploymentResult

_VERCEL_API = "https://api.vercel.com"
_IGNORED = {".git", "node_modules", ".venv", "__pycache__", "dist"}


def _map_vercel_state(ready_state: str | None) -> str:
    s = (ready_state or "").upper()
    if s in ("READY",):
        return "ready"
    if s in ("ERROR", "CANCELED"):
        return "error"
    if s in ("BUILDING", "INITIALIZING"):
        return "building"
    return "queued"


def _map_framework(framework: str) -> str | None:
    return {
        "vite": "vite",
        "react": "create-react-app",
        "nextjs": "nextjs",
    }.get(framework)


class VercelDeploymentProvider(DeploymentProvider):
    """Connects a user's own Vercel account for independent cloud deployments."""

    provider_id = "vercel"
    display_name = "Vercel"

    def _headers(self, token: str) -> dict[str, str]:
        return {"Authorization": f"Bearer {token}"}

    def verify_token(self, token: str) -> str:
        resp = httpx.get(f"{_VERCEL_API}/v2/user", headers=self._headers(token), timeout=10.0)
        if resp.status_code != 200:
            raise ValueError("Invalid Vercel token or unauthorized.")
        user_data = resp.json().get("user") or {}
        return str(user_data.get("username") or user_data.get("email") or "vercel-user")

    def deploy_workspace(
        self,
        *,
        token: str,
        project_slug: str,
        framework: str,
        workspace_dir: Path,
        env_vars: dict[str, str],
        target: str = "production",
    ) -> ExternalDeploymentResult:
        headers = self._headers(token)
        # If this is a monorepo with no root package.json (e.g. Python backend + frontend subdir),
        # deploy the frontend directory directly as the upload root so Vercel never treats
        # root pyproject.toml as a Python serverless app (even on existing Vercel projects).
        upload_root = workspace_dir
        effective_framework = _map_framework(framework)
        if not (workspace_dir / "package.json").is_file():
            for subdir in ("apps/web-dashboard", "apps/web", "frontend", "client", "web"):
                candidate = workspace_dir / subdir / "package.json"
                if candidate.is_file():
                    upload_root = workspace_dir / subdir
                    if not effective_framework:
                        effective_framework = "vite"
                    break
        if not effective_framework and any(
            (upload_root / f).is_file() for f in ("vite.config.ts", "vite.config.js", "vite.config.mjs")
        ):
            effective_framework = "vite"

        files_to_upload: list[tuple[str, bytes, str]] = []

        for dirpath, dirnames, filenames in os.walk(upload_root):
            dirnames[:] = [d for d in dirnames if d not in _IGNORED]
            for fname in filenames:
                fpath = Path(dirpath) / fname
                rel = fpath.relative_to(upload_root).as_posix()
                raw = fpath.read_bytes()
                sha1 = hashlib.sha1(raw).hexdigest()
                files_to_upload.append((rel, raw, sha1))

        if not files_to_upload:
            raise ValueError("Workspace has no files to deploy.")

        files_payload: list[dict] = []
        with httpx.Client(headers=headers, timeout=30.0) as client:
            def _upload_one(item: tuple[str, bytes, str]) -> dict:
                rel, raw, sha1 = item
                up = client.post(
                    f"{_VERCEL_API}/v2/files",
                    headers={
                        "Content-Type": "application/octet-stream",
                        "x-vercel-digest": sha1,
                        "Content-Length": str(len(raw)),
                    },
                    content=raw,
                )
                if up.status_code not in (200, 201):
                    raise RuntimeError(f"Vercel file upload failed for {rel}: {up.text}")
                return {"file": rel, "sha": sha1, "size": len(raw)}

            with ThreadPoolExecutor(max_workers=6) as pool:
                futures = [pool.submit(_upload_one, item) for item in files_to_upload]
                for fut in as_completed(futures):
                    files_payload.append(fut.result())

        body: dict = {
            "name": project_slug,
            "files": files_payload,
            "target": "production" if target == "production" else None,
            "projectSettings": {"framework": effective_framework},
        }
        if env_vars:
            body["env"] = env_vars

        dep_resp = httpx.post(
            f"{_VERCEL_API}/v13/deployments",
            params={"skipAutoDetectionConfirmation": "1"},
            headers=headers,
            json={k: v for k, v in body.items() if v is not None},
            timeout=30.0,
        )
        if dep_resp.status_code not in (200, 201):
            raise RuntimeError(f"Vercel deployment failed: {dep_resp.text}")

        data = dep_resp.json()
        raw_url = data.get("url")
        full_url = f"https://{raw_url}" if raw_url and not str(raw_url).startswith("http") else raw_url
        return ExternalDeploymentResult(
            external_id=str(data.get("id")),
            url=full_url,
            status=_map_vercel_state(data.get("readyState")),
        )

    def get_deployment_status(self, *, token: str, external_id: str) -> ExternalDeploymentResult:
        resp = httpx.get(
            f"{_VERCEL_API}/v13/deployments/{external_id}",
            headers=self._headers(token),
            timeout=10.0,
        )
        if resp.status_code != 200:
            raise RuntimeError(f"Failed to query Vercel deployment: {resp.text}")
        data = resp.json()
        raw_url = data.get("url")
        full_url = f"https://{raw_url}" if raw_url and not str(raw_url).startswith("http") else raw_url
        return ExternalDeploymentResult(
            external_id=external_id,
            url=full_url,
            status=_map_vercel_state(data.get("readyState")),
        )

    def get_deployment_logs(self, *, token: str, external_id: str) -> list[str]:
        resp = httpx.get(
            f"{_VERCEL_API}/v3/deployments/{external_id}/events",
            headers=self._headers(token),
            timeout=15.0,
        )
        if resp.status_code != 200:
            return []
        events = resp.json()
        if not isinstance(events, list):
            return []
        lines: list[str] = []
        for ev in events:
            text = (ev.get("payload") or {}).get("text") or ev.get("text")
            if text:
                lines.append(str(text))
        return lines

