"""Unit and API tests for Phase 3 framework detection, secrets, and project CRUD."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from core.auth.secrets import decrypt_secret, encrypt_secret
from core.config import get_settings
from engines.loader import load_engine_module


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
        yield client, {"Authorization": f"Bearer {token}"}, tmp_path

    get_settings.cache_clear()


def test_framework_detector_all_7_types(tmp_path: Path) -> None:
    detector = load_engine_module("build-engine", "detector")
    gen = load_engine_module("build-engine", "dockerfile_gen")

    # 1. Static
    d_static = tmp_path / "static_app"
    d_static.mkdir()
    (d_static / "index.html").write_text("<h1>Hi</h1>", encoding="utf-8")
    assert detector.detect_project(d_static).framework == "static"
    assert "nginx-unprivileged" in gen.generate_dockerfile("static", d_static)

    # 2. Vite
    d_vite = tmp_path / "vite_app"
    d_vite.mkdir()
    (d_vite / "package.json").write_text(json.dumps({"devDependencies": {"vite": "^6.0.0"}}), encoding="utf-8")
    assert detector.detect_project(d_vite).framework == "vite"

    # 3. React
    d_react = tmp_path / "react_app"
    d_react.mkdir()
    (d_react / "package.json").write_text(json.dumps({"dependencies": {"react": "^19.0.0"}}), encoding="utf-8")
    assert detector.detect_project(d_react).framework == "react"

    # 4. Express
    d_express = tmp_path / "express_app"
    d_express.mkdir()
    (d_express / "package.json").write_text(json.dumps({"dependencies": {"express": "^4.19.0"}}), encoding="utf-8")
    assert detector.detect_project(d_express).framework == "express"

    # 5. Node
    d_node = tmp_path / "node_app"
    d_node.mkdir()
    (d_node / "package.json").write_text(json.dumps({"scripts": {"start": "node index.js"}}), encoding="utf-8")
    assert detector.detect_project(d_node).framework == "node"

    # 6. FastAPI
    d_fastapi = tmp_path / "fastapi_app"
    d_fastapi.mkdir()
    (d_fastapi / "requirements.txt").write_text("fastapi>=0.115\nuvicorn\n", encoding="utf-8")
    (d_fastapi / "main.py").write_text("from fastapi import FastAPI\napp = FastAPI()\n", encoding="utf-8")
    assert detector.detect_project(d_fastapi).framework == "fastapi"
    assert '"uvicorn", "main:app"' in gen.generate_dockerfile("fastapi", d_fastapi)

    # 7. Python
    d_python = tmp_path / "py_app"
    d_python.mkdir()
    (d_python / "app.py").write_text("print('hello')\n", encoding="utf-8")
    assert detector.detect_project(d_python).framework == "python"


def test_secret_encryption_roundtrip(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CAMPUSCLOUD_DATA_DIR", str(tmp_path))
    get_settings.cache_clear()
    ct = encrypt_secret("super_secret_db_password")
    assert "super_secret_db_password" not in ct
    assert decrypt_secret(ct) == "super_secret_db_password"
    get_settings.cache_clear()


def test_project_import_env_and_delete(authed_client) -> None:
    client, headers, tmp_path = authed_client
    sample_app = tmp_path / "my-static-site"
    sample_app.mkdir()
    (sample_app / "index.html").write_text("<h1>Campus Cloud App</h1>", encoding="utf-8")

    create_resp = client.post(
        "/api/v1/projects",
        json={"name": "My Static Site", "source_type": "local", "source_path": str(sample_app)},
        headers=headers,
    )
    assert create_resp.status_code == 201
    proj = create_resp.json()
    assert proj["slug"] == "my-static-site"
    assert proj["detected_framework"] == "static"

    # Secret env var is masked when read back
    env_put = client.put(
        f"/api/v1/projects/{proj['id']}/env",
        json={"variables": [{"key": "API_KEY", "value": "secret123", "is_secret": True}]},
        headers=headers,
    )
    assert env_put.status_code == 200
    env_get = client.get(f"/api/v1/projects/{proj['id']}/env", headers=headers)
    assert env_get.json()["items"][0]["value"] == "••••••••"

    # Delete project
    del_resp = client.delete(f"/api/v1/projects/{proj['id']}", headers=headers)
    assert del_resp.status_code == 200
    assert client.get("/api/v1/projects", headers=headers).json()["items"] == []
