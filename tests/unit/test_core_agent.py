"""Unit and integration tests for Phase 1 Core Agent (Auth, Health, System, Settings)."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from core.config import get_settings


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("CAMPUSCLOUD_DATA_DIR", str(tmp_path))
    get_settings.cache_clear()

    from core.api.app import create_app

    app = create_app()
    with TestClient(app) as test_client:
        yield test_client

    get_settings.cache_clear()


def test_health_endpoint(client: TestClient) -> None:
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert "docker" in body


def test_auth_lifecycle_and_protected_routes(client: TestClient) -> None:
    # Uninitialized before setup
    status_resp = client.get("/api/v1/auth/status")
    assert status_resp.status_code == 200
    assert status_resp.json() == {"initialized": False, "authenticated": False, "username": None}

    # Protected route rejects unauthenticated requests
    assert client.get("/api/v1/system/hardware").status_code == 401

    # First-run setup creates owner and returns token
    setup_resp = client.post("/api/v1/auth/setup", json={"username": "harshal", "password": "strongpassword123"})
    assert setup_resp.status_code == 201
    token = setup_resp.json()["token"]
    assert setup_resp.json()["username"] == "harshal"

    # Second setup attempt is blocked
    dup_resp = client.post("/api/v1/auth/setup", json={"username": "other", "password": "strongpassword123"})
    assert dup_resp.status_code == 409

    # Protected hardware & metrics routes work with Bearer token
    headers = {"Authorization": f"Bearer {token}"}
    hw_resp = client.get("/api/v1/system/hardware", headers=headers)
    assert hw_resp.status_code == 200
    hw = hw_resp.json()
    assert hw["cpu"]["logical_cores"] >= 1
    assert hw["memory"]["total_bytes"] > 0

    metrics_resp = client.get("/api/v1/system/metrics", headers=headers)
    assert metrics_resp.status_code == 200
    metrics = metrics_resp.json()
    assert "cpu" in metrics and "memory" in metrics and "disk" in metrics and "network" in metrics

    # Settings read and update
    settings_resp = client.get("/api/v1/settings", headers=headers)
    assert settings_resp.status_code == 200
    assert settings_resp.json()["max_cpu_percent"] == 75

    patch_resp = client.patch("/api/v1/settings", json={"max_cpu_percent": 60}, headers=headers)
    assert patch_resp.status_code == 200
    assert patch_resp.json()["max_cpu_percent"] == 60

    # Logout revokes session
    logout_resp = client.post("/api/v1/auth/logout", headers=headers)
    assert logout_resp.status_code == 200
    assert client.get("/api/v1/system/metrics", headers=headers).status_code == 401

    # Login with valid credentials issues new session
    login_resp = client.post("/api/v1/auth/login", json={"username": "harshal", "password": "strongpassword123"})
    assert login_resp.status_code == 200
    new_token = login_resp.json()["token"]
    assert new_token != token

    # Audit log single delete & clear all
    new_headers = {"Authorization": f"Bearer {new_token}"}
    logs = client.get("/api/v1/audit-logs", headers=new_headers).json()["items"]
    assert len(logs) >= 2
    assert client.delete(f"/api/v1/audit-logs/{logs[0]['id']}", headers=new_headers).status_code == 200
    assert client.delete("/api/v1/audit-logs", headers=new_headers).status_code == 200
    after_clear = client.get("/api/v1/audit-logs", headers=new_headers).json()["items"]
    assert len(after_clear) == 1
    assert after_clear[0]["action"] == "audit.clear"

