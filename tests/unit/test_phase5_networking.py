"""Unit and API tests for Phase 5 Caddy routing, .localhost validation, and LAN status."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from core.api.routes_networking import get_caddy_router
from core.config import get_settings
from core.database.models import Project
from core.database.session import get_session_factory
from engines.loader import load_engine_module


class _FakeCaddy:
    def __init__(self) -> None:
        self.running = False
        self.reloads = 0

    def is_running(self) -> bool:
        return self.running

    def start_or_reload(self, routes, public_upstreams=None):
        self.running = True
        self.reloads += 1
        caddy_mod = load_engine_module("routing-engine", "caddy")
        path, _ = caddy_mod.write_caddyfile(routes, public_upstreams=public_upstreams)
        return path

    def stop(self) -> None:
        self.running = False


@pytest.fixture()
def authed_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("CAMPUSCLOUD_DATA_DIR", str(tmp_path))
    get_settings.cache_clear()

    from core.api.app import create_app

    app = create_app()
    fake_caddy = _FakeCaddy()
    app.dependency_overrides[get_caddy_router] = lambda: fake_caddy

    with TestClient(app) as client:
        res = client.post("/api/v1/auth/setup", json={"username": "admin", "password": "secretpassword"})
        token = res.json()["token"]
        yield client, {"Authorization": f"Bearer {token}"}, fake_caddy

    get_settings.cache_clear()


def test_hostname_validation_and_caddyfile() -> None:
    caddy_mod = load_engine_module("routing-engine", "caddy")
    assert caddy_mod.validate_local_hostname("My-App.localhost") == "my-app.localhost"
    with pytest.raises(ValueError):
        caddy_mod.validate_local_hostname("evil.com")
    with pytest.raises(ValueError):
        caddy_mod.validate_local_hostname("bad host.localhost")


def test_domains_and_proxy_lifecycle(authed_client) -> None:
    client, headers, fake_caddy = authed_client

    # Seed a deployed project with an assigned port
    session = get_session_factory()()
    proj = Project(
        name="Portfolio",
        slug="portfolio",
        source_type="local",
        source_path="/tmp/portfolio",
        detected_framework="vite",
        status="running",
        assigned_port=10001,
    )
    session.add(proj)
    session.commit()
    session.refresh(proj)
    proj_id = proj.id
    session.close()

    # Start Caddy proxy
    assert client.post("/api/v1/networking/proxy/start", headers=headers).json()["proxy_running"] is True

    # Create .localhost route with internal TLS
    dom_resp = client.post(
        "/api/v1/domains",
        json={"project_id": proj_id, "hostname": "portfolio.localhost", "tls_enabled": True},
        headers=headers,
    )
    assert dom_resp.status_code == 201
    dom = dom_resp.json()
    assert dom["url"] == "https://portfolio.localhost"
    assert fake_caddy.reloads == 2

    # Networking status includes Caddyfile block
    st = client.get("/api/v1/networking/status", headers=headers).json()
    assert "https://portfolio.localhost" in st["caddyfile"]
    assert "tls internal" in st["caddyfile"]
    assert "reverse_proxy host.docker.internal:10001" in st["caddyfile"]

    # Delete domain & stop proxy
    assert client.delete(f"/api/v1/domains/{dom['id']}", headers=headers).status_code == 200
    assert client.post("/api/v1/networking/proxy/stop", headers=headers).json()["proxy_running"] is False

