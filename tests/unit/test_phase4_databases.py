"""Unit and API tests for Phase 4 PostgreSQL provisioning, storage, and backups."""

from __future__ import annotations

import hashlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from core.api.routes_databases import get_postgres_engine
from core.config import get_settings
from core.database.models import DatabaseInstance
from core.database.session import get_session_factory


class _FakePostgres:
    def __init__(self) -> None:
        self.provisioned: list[str] = []
        self.restored: list[Path] = []

    def provision(self, *, slug, port, username, password, db_name, volume_path: Path) -> str:
        volume_path.mkdir(parents=True, exist_ok=True)
        self.provisioned.append(slug)
        return "pg1234567890"

    def start(self, container_id: str) -> None:
        pass

    def stop(self, container_id: str) -> None:
        pass

    def delete(self, container_id: str, volume_path: Path | None = None) -> None:
        pass

    def backup_sql(self, container_id: str, username: str, db_name: str, dest_file: Path) -> tuple[int, str]:
        dest_file.parent.mkdir(parents=True, exist_ok=True)
        content = b"-- PostgreSQL SQL dump\nSELECT 1;\n"
        dest_file.write_bytes(content)
        return len(content), hashlib.sha256(content).hexdigest()

    def restore_sql(self, container_id: str, username: str, db_name: str, src_file: Path) -> None:
        self.restored.append(src_file)


@pytest.fixture()
def authed_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("CAMPUSCLOUD_DATA_DIR", str(tmp_path))
    get_settings.cache_clear()

    from core.api.app import create_app

    app = create_app()
    fake_pg = _FakePostgres()
    app.dependency_overrides[get_postgres_engine] = lambda: fake_pg

    with TestClient(app) as client:
        res = client.post("/api/v1/auth/setup", json={"username": "admin", "password": "secretpassword"})
        token = res.json()["token"]
        yield client, {"Authorization": f"Bearer {token}"}, fake_pg

    get_settings.cache_clear()


def test_database_lifecycle_encrypted_password_and_backups(authed_client) -> None:
    client, headers, fake_pg = authed_client

    # Provision PostgreSQL database
    create_resp = client.post(
        "/api/v1/databases",
        json={"name": "campus-pg", "db_name": "appdb", "username": "appuser"},
        headers=headers,
    )
    assert create_resp.status_code == 201
    db_item = create_resp.json()
    assert db_item["engine"] == "postgres"
    assert db_item["status"] == "running"
    assert "campus-pg" in fake_pg.provisioned

    # Connection string decrypts password on explicit request
    conn_resp = client.get(f"/api/v1/databases/{db_item['id']}/connection", headers=headers)
    assert conn_resp.status_code == 200
    plain_pw = conn_resp.json()["password"]
    assert f"postgresql://appuser:{plain_pw}@127.0.0.1:{db_item['port']}/appdb" == conn_resp.json()["connection_string"]

    # Verify password is NOT stored in plaintext in SQLite
    session = get_session_factory()()
    row = session.get(DatabaseInstance, db_item["id"])
    assert row is not None and plain_pw not in row.password_encrypted
    session.close()

    # Stop and Start
    assert client.post(f"/api/v1/databases/{db_item['id']}/stop", headers=headers).json()["status"] == "stopped"
    assert client.post(f"/api/v1/databases/{db_item['id']}/start", headers=headers).json()["status"] == "running"

    # Backup DB + Restore DB + Platform Metadata Backup
    bkp_resp = client.post(f"/api/v1/databases/{db_item['id']}/backup", headers=headers)
    assert bkp_resp.status_code == 201
    backup_id = bkp_resp.json()["id"]

    restore_resp = client.post(f"/api/v1/backups/{backup_id}/restore", headers=headers)
    assert restore_resp.status_code == 200
    assert len(fake_pg.restored) == 1

    plat_resp = client.post("/api/v1/backups/platform", headers=headers)
    assert plat_resp.status_code == 201
    assert Path(plat_resp.json()["file_path"]).is_file()

    # Storage overview
    storage_resp = client.get("/api/v1/storage/overview", headers=headers)
    assert storage_resp.status_code == 200
    assert storage_resp.json()["breakdown"]["backups_bytes"] > 0

    # Delete database
    assert client.delete(f"/api/v1/databases/{db_item['id']}", headers=headers).status_code == 200

