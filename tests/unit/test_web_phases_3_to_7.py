"""Unit and security tests for Web Mode Phases 3-7 (GitHub, Vercel, Env, DB links)."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from core.api import routes_web
from core.config import get_settings
from core.database.models import UserIntegration, WebDatabaseLink
from core.database.session import get_session_factory
from core.web import github as gh_svc
from engines.loader import load_engine_module


class _FakeVercel:
    provider_id = "vercel"
    display_name = "Vercel"

    def verify_token(self, token: str) -> str:
        if token != "valid-vercel-tok":
            raise ValueError("Invalid Vercel token")
        return "harshal-vercel"

    def deploy_workspace(self, *, token, project_slug, framework, workspace_dir, env_vars, target="production"):
        base = load_engine_module("deploy-providers", "base")
        return base.ExternalDeploymentResult(
            external_id="dpl_12345",
            url=f"https://{project_slug}.vercel.app",
            status="building",
        )

    def get_deployment_status(self, *, token, external_id):
        base = load_engine_module("deploy-providers", "base")
        return base.ExternalDeploymentResult(
            external_id=external_id,
            url="https://my-site.vercel.app",
            status="ready",
        )

    def get_deployment_logs(self, *, token, external_id):
        return ["Building...", "Deployment ready!"]


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("CAMPUSCLOUD_DATA_DIR", str(tmp_path))
    get_settings.cache_clear()

    from core.api.app import create_app

    app = create_app()
    app.dependency_overrides[routes_web.get_vercel_provider] = lambda: _FakeVercel()

    monkeypatch.setattr(gh_svc, "verify_github_token", lambda tok: "harshal-gh" if tok == "valid-gh-tok" else (_ for _ in ()).throw(ValueError("Bad GH token")))
    monkeypatch.setattr(
        gh_svc,
        "list_github_repos",
        lambda _tok, query="": [
            {"full_name": "harshal-gh/portfolio", "name": "portfolio", "private": False, "default_branch": "main", "clone_url": "https://github.com/harshal-gh/portfolio.git"}
        ],
    )

    with TestClient(app) as c:
        yield c

    get_settings.cache_clear()


def test_integrations_encryption_vercel_deploy_env_and_db(client: TestClient) -> None:
    reg = client.post("/api/v1/web/auth/register", json={"username": "webuser", "password": "strongpassword"}).json()
    headers = {"Authorization": f"Bearer {reg['token']}"}
    client.cookies.clear()

    # Connect GitHub & Vercel
    assert client.post("/api/v1/web/integrations/connect", json={"provider": "github", "token": "valid-gh-tok"}, headers=headers).status_code == 200
    assert client.post("/api/v1/web/integrations/connect", json={"provider": "vercel", "token": "valid-vercel-tok"}, headers=headers).status_code == 200

    # Tokens must NEVER be returned in GET /integrations or stored in plaintext
    integ_resp = client.get("/api/v1/web/integrations", headers=headers).json()
    assert integ_resp["github"]["connected"] is True
    assert integ_resp["vercel"]["account_label"] == "harshal-vercel"
    assert "valid-gh-tok" not in str(integ_resp)
    assert "valid-vercel-tok" not in str(integ_resp)

    session = get_session_factory()()
    for row in session.query(UserIntegration).all():
        assert "valid-" not in row.token_encrypted
    session.close()

    # List GitHub repos
    repos = client.get("/api/v1/web/github/repos", headers=headers).json()["items"]
    assert repos[0]["full_name"] == "harshal-gh/portfolio"

    # Create project, add env var, add external DB link, deploy to Vercel
    proj = client.post("/api/v1/web/projects", json={"name": "My Site", "template_id": "static"}, headers=headers).json()
    pid = proj["id"]

    assert client.put(f"/api/v1/web/projects/{pid}/env", json={"variables": [{"key": "API_SECRET", "value": "xyz", "is_secret": True}]}, headers=headers).status_code == 200
    assert client.get(f"/api/v1/web/projects/{pid}/env", headers=headers).json()["items"][0]["value"] == "••••••••"

    db_res = client.post(
        f"/api/v1/web/projects/{pid}/databases",
        json={"provider": "postgres", "label": "Neon Prod", "connection_string": "postgresql://u:secretpass@ep-1.neon.tech/db"},
        headers=headers,
    )
    assert db_res.status_code == 201
    session = get_session_factory()()
    db_row = session.get(WebDatabaseLink, db_res.json()["id"])
    assert db_row is not None and "secretpass" not in db_row.connection_encrypted
    session.close()

    dep = client.post(f"/api/v1/web/projects/{pid}/deploy", json={"provider": "vercel", "target": "production"}, headers=headers)
    assert dep.status_code == 201
    dep_id = dep.json()["id"]

    refreshed = client.get(f"/api/v1/web/deployments/{dep_id}/refresh", headers=headers).json()
    assert refreshed["status"] == "ready"
    assert refreshed["url"] == "https://my-site.vercel.app"
    assert "Deployment ready!" in refreshed["logs"]

