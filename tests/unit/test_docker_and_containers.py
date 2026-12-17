"""Unit and API tests for Phase 2 Docker adapter and container endpoints."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from agent.docker.client import ContainerInfo, DockerUnavailableError, validate_container_id
from core.api.routes_containers import get_docker_client
from core.config import get_settings


class _UnavailableDocker:
    def list_containers(self, include_stopped: bool = True):
        raise DockerUnavailableError("Docker not installed", hint="Install Docker Desktop.")

    def get_stats(self):
        raise DockerUnavailableError("Docker not installed", hint="Install Docker Desktop.")

    def start_container(self, container_id: str):
        raise DockerUnavailableError("Docker not installed")


class _FakeDocker:
    def __init__(self) -> None:
        self.started: list[str] = []
        self.stopped: list[str] = []
        self.restarted: list[str] = []

    def list_containers(self, include_stopped: bool = True):
        return [
            ContainerInfo(
                id="abc123def456",
                name="cc-myapp",
                image="node:20-alpine",
                state="running",
                status="Up 4 minutes",
                ports="127.0.0.1:10001->3000/tcp",
                managed=True,
                created_at="2026-12-17T12:00:00Z",
            )
        ]

    def get_stats(self):
        return [
            {
                "id": "abc123def456",
                "name": "cc-myapp",
                "cpu_percent": "1.25%",
                "memory_usage": "42MiB / 512MiB",
                "memory_percent": "8.20%",
                "net_io": "1.2kB / 800B",
                "block_io": "0B / 0B",
                "pids": "11",
            }
        ]

    def start_container(self, container_id: str):
        validate_container_id(container_id)
        self.started.append(container_id)

    def stop_container(self, container_id: str):
        validate_container_id(container_id)
        self.stopped.append(container_id)

    def restart_container(self, container_id: str):
        validate_container_id(container_id)
        self.restarted.append(container_id)

    def get_logs(self, container_id: str, tail: int = 200):
        validate_container_id(container_id)
        return ["2026-12-17T12:00:01Z Server listening on :3000"]

    def stop_all_managed(self):
        self.stopped.append("abc123def456")
        return ["abc123def456"]


@pytest.fixture()
def authed_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("CAMPUSCLOUD_DATA_DIR", str(tmp_path))
    get_settings.cache_clear()

    from core.api.app import create_app

    app = create_app()
    with TestClient(app) as client:
        res = client.post("/api/v1/auth/setup", json={"username": "admin", "password": "secretpassword"})
        token = res.json()["token"]
        yield app, client, {"Authorization": f"Bearer {token}"}

    get_settings.cache_clear()


def test_validate_container_id_rejects_injection() -> None:
    assert validate_container_id("cc-web_01.prod") == "cc-web_01.prod"
    with pytest.raises(ValueError):
        validate_container_id("abc; rm -rf /")
    with pytest.raises(ValueError):
        validate_container_id("../escape")


def test_containers_graceful_when_docker_unavailable(authed_client) -> None:
    app, client, headers = authed_client
    app.dependency_overrides[get_docker_client] = lambda: _UnavailableDocker()

    resp = client.get("/api/v1/containers", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["docker_available"] is False
    assert resp.json()["items"] == []

    start_resp = client.post("/api/v1/containers/abc123def456/start", headers=headers)
    assert start_resp.status_code == 503
    assert start_resp.json()["detail"]["code"] == "DOCKER_UNAVAILABLE"


def test_container_lifecycle_and_audit_trail(authed_client) -> None:
    app, client, headers = authed_client
    fake = _FakeDocker()
    app.dependency_overrides[get_docker_client] = lambda: fake

    list_resp = client.get("/api/v1/containers", headers=headers)
    assert list_resp.status_code == 200
    assert list_resp.json()["docker_available"] is True
    assert list_resp.json()["items"][0]["name"] == "cc-myapp"

    stats_resp = client.get("/api/v1/containers/stats", headers=headers)
    assert stats_resp.status_code == 200
    assert stats_resp.json()["items"][0]["cpu_percent"] == "1.25%"

    assert client.post("/api/v1/containers/abc123def456/start", headers=headers).status_code == 200
    assert client.post("/api/v1/containers/abc123def456/restart", headers=headers).status_code == 200
    assert client.post("/api/v1/containers/abc123def456/stop", headers=headers).status_code == 200
    assert client.post("/api/v1/containers/stop-all", headers=headers).status_code == 200

    logs_resp = client.get("/api/v1/containers/abc123def456/logs", headers=headers)
    assert logs_resp.status_code == 200
    assert "Server listening" in logs_resp.json()["lines"][0]

    # Invalid container id rejected with 400
    bad_resp = client.post("/api/v1/containers/bad;id/start", headers=headers)
    assert bad_resp.status_code == 400

    audit_resp = client.get("/api/v1/audit-logs", headers=headers)
    actions = [item["action"] for item in audit_resp.json()["items"]]
    assert "container.stop_all" in actions
    assert "container.start" in actions

