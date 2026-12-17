"""Unit and security isolation tests for CAMPUS CLOUD Web Mode (Phases 1 & 2)."""

from __future__ import annotations

import io
import zipfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from core.config import get_settings


@pytest.fixture()
def web_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("CAMPUSCLOUD_DATA_DIR", str(tmp_path))
    get_settings.cache_clear()

    from core.api.app import create_app

    app = create_app()
    with TestClient(app) as client:
        yield client

    get_settings.cache_clear()


def test_scenario_a_web_project_studio_and_zip(web_client: TestClient) -> None:
    reg = web_client.post("/api/v1/web/auth/register", json={"username": "alice", "password": "strongpassword"})
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['token']}"}
    web_client.cookies.clear()

    # Create static project from template
    proj_resp = web_client.post(
        "/api/v1/web/projects",
        json={"name": "Alice Portfolio", "template_id": "static"},
        headers=headers,
    )
    assert proj_resp.status_code == 201
    pid = proj_resp.json()["id"]

    # Read, edit, save, and verify persistence
    read_resp = web_client.get(f"/api/v1/web/projects/{pid}/files/read?path=index.html", headers=headers)
    assert read_resp.status_code == 200
    sha = read_resp.json()["sha256"]

    write_resp = web_client.post(
        f"/api/v1/web/projects/{pid}/files/write",
        json={"path": "index.html", "content": "<h1>Updated Alice</h1>", "expected_sha256": sha},
        headers=headers,
    )
    assert write_resp.status_code == 200

    # Stale sha256 triggers 409 conflict
    conflict_resp = web_client.post(
        f"/api/v1/web/projects/{pid}/files/write",
        json={"path": "index.html", "content": "<h1>Overwrite</h1>", "expected_sha256": sha},
        headers=headers,
    )
    assert conflict_resp.status_code == 409

    # Export ZIP
    exp = web_client.get(f"/api/v1/web/projects/{pid}/export", headers=headers)
    assert exp.status_code == 200
    with zipfile.ZipFile(io.BytesIO(exp.content), "r") as zf:
        assert "index.html" in zf.namelist()
        assert "campuscloud.json" in zf.namelist()

    # Import valid ZIP
    imp = web_client.post(
        "/api/v1/web/projects/import-zip?name=ImportedApp",
        content=exp.content,
        headers={**headers, "Content-Type": "application/zip"},
    )
    assert imp.status_code == 201

    # Zip-slip traversal rejected
    evil_buf = io.BytesIO()
    with zipfile.ZipFile(evil_buf, "w") as zf:
        zf.writestr("../../evil.txt", "pwned")
    bad_imp = web_client.post(
        "/api/v1/web/projects/import-zip?name=EvilApp",
        content=evil_buf.getvalue(),
        headers={**headers, "Content-Type": "application/zip"},
    )
    assert bad_imp.status_code == 400


def test_scenario_e_cross_user_isolation(web_client: TestClient) -> None:
    alice = web_client.post("/api/v1/web/auth/register", json={"username": "alice", "password": "strongpassword"}).json()
    web_client.cookies.clear()
    bob = web_client.post("/api/v1/web/auth/register", json={"username": "bob", "password": "strongpassword"}).json()
    web_client.cookies.clear()

    alice_h = {"Authorization": f"Bearer {alice['token']}"}
    bob_h = {"Authorization": f"Bearer {bob['token']}"}

    proj = web_client.post("/api/v1/web/projects", json={"name": "Secret App", "template_id": "static"}, headers=alice_h).json()
    pid = proj["id"]

    # Bob cannot see, read, write, export, or delete Alice's project
    assert web_client.get("/api/v1/web/projects", headers=bob_h).json()["items"] == []
    assert web_client.get(f"/api/v1/web/projects/{pid}", headers=bob_h).status_code == 404
    assert web_client.get(f"/api/v1/web/projects/{pid}/files/read?path=index.html", headers=bob_h).status_code == 404
    assert web_client.post(f"/api/v1/web/projects/{pid}/files/write", json={"path": "index.html", "content": "hacked"}, headers=bob_h).status_code == 404
    assert web_client.get(f"/api/v1/web/projects/{pid}/export", headers=bob_h).status_code == 404
    assert web_client.delete(f"/api/v1/web/projects/{pid}", headers=bob_h).status_code == 404

