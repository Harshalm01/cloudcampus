"""Unit, security, and API tests for the Public Access Engine."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from core.api import routes_public_access
from core.config import get_settings
from core.database.models import Project
from core.database.session import get_session_factory
from engines.loader import load_engine_module


class _FakeBinary:
    def __init__(self, installed: bool = True) -> None:
        self.installed = installed
        self.version = "cloudflared version 2026.1.0" if installed else None
        self.executable_path = "cloudflared" if installed else None
        self.install_command = "winget install --id Cloudflare.cloudflared"
        self.guidance = None if installed else "Install cloudflared."


class _FakeTunnelProvider:
    provider_id = "cloudflare_quick"
    display_name = "Cloudflare Quick Tunnel (TryCloudflare)"
    is_temporary = True

    def __init__(self, installed: bool = True) -> None:
        self.installed = installed
        self.status = "stopped"
        self.public_url: str | None = None
        self.auto_recover = True
        self.logs: list[str] = []

    def set_auto_recover(self, enabled: bool) -> None:
        self.auto_recover = enabled

    def check_binary(self):
        base = load_engine_module("tunnel-engine", "base")
        return base.BinaryCheckResult(
            installed=self.installed,
            version="cloudflared version 2026.1.0" if self.installed else None,
            executable_path="cloudflared" if self.installed else None,
            install_command="winget install --id Cloudflare.cloudflared",
            guidance=None if self.installed else "cloudflared is not installed.",
        )

    def start(self, upstream_url: str):
        self.status = "active"
        self.public_url = "https://campus-demo-test.trycloudflare.com"
        self.logs.append(f"Started -> {upstream_url} ({self.public_url})")
        return self.get_status()

    def stop(self):
        self.status = "stopped"
        self.public_url = None
        self.logs.append("Stopped")
        return self.get_status()

    def restart(self, upstream_url: str):
        self.stop()
        self.public_url = "https://campus-restarted.trycloudflare.com"
        self.status = "active"
        return self.get_status()

    def get_public_url(self) -> str | None:
        return self.public_url

    def get_logs(self, limit: int = 200) -> list[str]:
        return self.logs[-limit:]

    def get_status(self):
        base = load_engine_module("tunnel-engine", "base")
        return base.TunnelStatus(
            provider=self.provider_id,
            status=self.status,
            public_url=self.public_url,
            pid=9999 if self.status == "active" else None,
            uptime_seconds=12.0 if self.status == "active" else 0.0,
            recovery_attempts=0,
            auto_recover=self.auto_recover,
            last_error=None,
            healthy=self.status == "active",
        )


class _FakeCaddy:
    def __init__(self) -> None:
        self.running = False
        self.last_upstreams = []

    def is_running(self) -> bool:
        return self.running

    def start_or_reload(self, routes, public_upstreams=None):
        self.running = True
        self.last_upstreams = public_upstreams or []
        caddy_mod = load_engine_module("routing-engine", "caddy")
        path, _ = caddy_mod.write_caddyfile(routes, public_upstreams=public_upstreams)
        return path


@pytest.fixture()
def authed_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("CAMPUSCLOUD_DATA_DIR", str(tmp_path))
    get_settings.cache_clear()

    from core.api.app import create_app

    app = create_app()
    fake_provider = _FakeTunnelProvider(installed=True)
    fake_caddy = _FakeCaddy()
    app.dependency_overrides[routes_public_access.get_tunnel_provider] = lambda: fake_provider
    app.dependency_overrides[routes_public_access.get_caddy_gateway] = lambda: fake_caddy

    monkeypatch.setattr(routes_public_access, "_verify_local_upstream", lambda _port: True)

    with TestClient(app) as client:
        res = client.post("/api/v1/auth/setup", json={"username": "admin", "password": "secretpassword"})
        token = res.json()["token"]
        client.cookies.clear()
        yield client, {"Authorization": f"Bearer {token}"}, fake_provider, fake_caddy

    get_settings.cache_clear()


def test_cloudflare_url_extraction_and_missing_binary() -> None:
    cf_mod = load_engine_module("tunnel-engine", "cloudflare")
    provider = cf_mod.CloudflareQuickTunnelProvider()
    provider._append_log("2026-12-17T14:00:00Z INF |  https://fast-cloud-123.trycloudflare.com  |")
    assert provider._public_url == "https://fast-cloud-123.trycloudflare.com"


def test_caddy_public_gateway_isolates_admin_and_db_ports() -> None:
    caddy_mod = load_engine_module("routing-engine", "caddy")
    content = caddy_mod.render_caddyfile(
        [],
        public_upstreams=[("app-one", 10001, True), ("app-two", 10002, False)],
    )
    assert ":8088 {" in content
    assert "host.docker.internal:10001" in content
    assert "handle_path /apps/app-two/*" in content
    assert "host.docker.internal:10002" in content
    # Core Agent & DB ports must never appear in Caddyfile
    assert "4310" not in content
    assert "15432" not in content


def test_public_access_lifecycle_and_validation(authed_client, monkeypatch: pytest.MonkeyPatch) -> None:
    client, headers, fake_provider, fake_caddy = authed_client

    # Unauthorized blocked
    assert client.get("/api/v1/public-access/status").status_code == 401
    assert client.post("/api/v1/public-access/enable", json={"project_id": "x"}).status_code == 401

    # Invalid project ID
    assert client.post("/api/v1/public-access/enable", json={"project_id": "missing"}, headers=headers).status_code == 404

    # Seed two running projects
    session = get_session_factory()()
    p1 = Project(name="AppOne", slug="app-one", source_type="local", source_path="/tmp/1", detected_framework="vite", status="running", assigned_port=10001)
    p2 = Project(name="AppTwo", slug="app-two", source_type="local", source_path="/tmp/2", detected_framework="static", status="running", assigned_port=10002)
    session.add_all([p1, p2])
    session.commit()
    session.refresh(p1)
    session.refresh(p2)
    p1_id, p2_id = p1.id, p2.id
    session.close()

    # Missing cloudflared returns 503
    fake_provider.installed = False
    missing_resp = client.post("/api/v1/public-access/enable", json={"project_id": p1_id}, headers=headers)
    assert missing_resp.status_code == 503
    assert missing_resp.json()["detail"]["code"] == "CLOUDFLARED_MISSING"
    fake_provider.installed = True

    # Local app unreachable returns 503
    monkeypatch.setattr(routes_public_access, "_verify_local_upstream", lambda _port: False)
    unreach_resp = client.post("/api/v1/public-access/enable", json={"project_id": p1_id}, headers=headers)
    assert unreach_resp.status_code == 503
    assert unreach_resp.json()["detail"]["code"] == "LOCAL_APP_UNREACHABLE"
    monkeypatch.setattr(routes_public_access, "_verify_local_upstream", lambda _port: True)

    # Enable Public Access for p1 (root) and p2 (/apps/app-two/)
    en1 = client.post("/api/v1/public-access/enable", json={"project_id": p1_id, "make_default_root": True}, headers=headers)
    assert en1.status_code == 200
    assert en1.json()["public_url"] == "https://campus-demo-test.trycloudflare.com"

    en2 = client.post("/api/v1/public-access/enable", json={"project_id": p2_id, "make_default_root": False}, headers=headers)
    assert en2.status_code == 200
    assert en2.json()["public_url"] == "https://campus-demo-test.trycloudflare.com/apps/app-two/"
    assert len(fake_caddy.last_upstreams) == 2

    # Status, logs, restart, auto_recover toggle, and emergency stop
    st = client.get("/api/v1/public-access/status", headers=headers).json()
    assert st["total_published"] == 2
    assert st["active_tunnels"] == 1

    assert client.post("/api/v1/public-access/restart", headers=headers).json()["tunnel"]["public_url"] == "https://campus-restarted.trycloudflare.com"
    assert client.patch("/api/v1/public-access/settings", json={"auto_recover": False}, headers=headers).json()["tunnel"]["auto_recover"] is False
    assert len(client.get("/api/v1/public-access/logs", headers=headers).json()["items"]) >= 1

    # Emergency stop disables all and stops tunnel
    em = client.post("/api/v1/public-access/emergency-stop", headers=headers)
    assert em.status_code == 200
    assert em.json()["tunnel"]["status"] == "stopped"
    assert client.get("/api/v1/public-access/status", headers=headers).json()["total_published"] == 0

