"""Unit and security tests for CAMPUS CLOUD Studio."""

from __future__ import annotations

import subprocess
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from core.config import get_settings


@pytest.fixture()
def authed_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    data_dir = tmp_path / "data"
    monkeypatch.setenv("CAMPUSCLOUD_DATA_DIR", str(data_dir))
    get_settings.cache_clear()

    from core.api.app import create_app

    app = create_app()
    with TestClient(app) as client:
        res = client.post("/api/v1/auth/setup", json={"username": "admin", "password": "secretpassword"})
        token = res.json()["token"]
        client.cookies.clear()
        yield client, {"Authorization": f"Bearer {token}"}, tmp_path

    get_settings.cache_clear()


def test_studio_rejects_anonymous_requests(authed_client) -> None:
    client, _headers, tmp_path = authed_client
    assert client.get("/api/v1/studio/workspaces").status_code == 401
    assert client.get(f"/api/v1/studio/files/tree?workspace={tmp_path}").status_code == 401
    assert client.get("/api/v1/studio/tooling").status_code == 401


def test_studio_file_security_conflicts_and_crud(authed_client) -> None:
    client, headers, tmp_path = authed_client
    ws = tmp_path / "ws"
    ws.mkdir()

    # Create file & directory
    assert client.post("/api/v1/studio/files/create", json={"workspace": str(ws), "path": "src/app.py", "type": "file"}, headers=headers).status_code == 201
    assert client.post("/api/v1/studio/files/create", json={"workspace": str(ws), "path": "docs", "type": "directory"}, headers=headers).status_code == 201

    # Path traversal blocked (403)
    trav = client.get(f"/api/v1/studio/files/read?workspace={ws}&path=../../etc/passwd", headers=headers)
    assert trav.status_code == 403

    # Write, read, and conflict detection (409)
    w1 = client.post("/api/v1/studio/files/write", json={"workspace": str(ws), "path": "src/app.py", "content": "print(1)\n"}, headers=headers)
    assert w1.status_code == 200
    sha1 = w1.json()["sha256"]

    r1 = client.get(f"/api/v1/studio/files/read?workspace={ws}&path=src/app.py", headers=headers)
    assert r1.status_code == 200
    assert r1.json()["content"] == "print(1)\n"

    # Simulate external modification on disk
    (ws / "src" / "app.py").write_text("print(999)\n", encoding="utf-8")
    conflict = client.post(
        "/api/v1/studio/files/write",
        json={"workspace": str(ws), "path": "src/app.py", "content": "print(2)\n", "expected_sha256": sha1},
        headers=headers,
    )
    assert conflict.status_code == 409

    # Search, rename, delete
    search_resp = client.get(f"/api/v1/studio/files/search?workspace={ws}&q=999", headers=headers)
    assert search_resp.status_code == 200
    assert search_resp.json()["items"][0]["path"] == "src/app.py"

    assert client.post("/api/v1/studio/files/rename", json={"workspace": str(ws), "old_path": "src/app.py", "new_path": "src/main.py"}, headers=headers).status_code == 200
    assert client.delete(f"/api/v1/studio/files/delete?workspace={ws}&path=src/main.py", headers=headers).status_code == 200


def test_studio_templates_run_and_git(authed_client) -> None:
    client, headers, _tmp_path = authed_client

    # Create Python project from template
    tpl = client.post(
        "/api/v1/studio/workspaces/create-template",
        json={"name": "py-demo", "template_id": "python"},
        headers=headers,
    )
    assert tpl.status_code == 201
    ws_path = Path(tpl.json()["path"])
    assert (ws_path / "main.py").is_file()

    # Run Python file via ExecutionRunner
    run_resp = client.post("/api/v1/studio/run/start", json={"workspace": str(ws_path), "file_path": "main.py"}, headers=headers)
    assert run_resp.status_code == 200
    run_id = run_resp.json()["id"]

    for _ in range(20):
        st = client.get(f"/api/v1/studio/run/status/{run_id}", headers=headers).json()
        if st["status"] != "running":
            break
        time.sleep(0.15)
    assert st["status"] == "exited"
    assert any("CAMPUS CLOUD Studio" in line for line in st["logs"])

    # Git init, status, stage, commit
    subprocess.run(["git", "init"], cwd=str(ws_path), check=True, capture_output=True)
    subprocess.run(["git", "config", "user.email", "dev@campuscloud.local"], cwd=str(ws_path), check=True)
    subprocess.run(["git", "config", "user.name", "CampusDev"], cwd=str(ws_path), check=True)

    git_st = client.get(f"/api/v1/studio/git/status?workspace={ws_path}", headers=headers).json()
    assert git_st["is_repo"] is True
    assert len(git_st["changes"]) >= 1

    assert client.post("/api/v1/studio/git/stage", json={"workspace": str(ws_path), "path": "."}, headers=headers).status_code == 200
    assert client.post("/api/v1/studio/git/commit", json={"workspace": str(ws_path), "message": "Initial commit"}, headers=headers).status_code == 200

    # Tooling detection
    tooling = client.get("/api/v1/studio/tooling", headers=headers).json()
    assert tooling["runtimes"]["python"]["installed"] is True
    assert tooling["pty"]["pywinpty"]["installed"] is True

