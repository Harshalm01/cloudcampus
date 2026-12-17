"""Security boundary tests: authentication enforcement, input validation, and secret protection."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from core.config import get_settings
from core.database.models import User
from core.database.session import get_session_factory
from engines.loader import load_engine_module


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("CAMPUSCLOUD_DATA_DIR", str(tmp_path))
    get_settings.cache_clear()

    from core.api.app import create_app

    app = create_app()
    with TestClient(app) as test_client:
        test_client.post("/api/v1/auth/setup", json={"username": "owner", "password": "strong_owner_password"})
        test_client.cookies.clear()
        yield test_client

    get_settings.cache_clear()


@pytest.mark.parametrize(
    "method,path",
    [
        ("GET", "/api/v1/system/hardware"),
        ("GET", "/api/v1/system/metrics"),
        ("GET", "/api/v1/containers"),
        ("GET", "/api/v1/projects"),
        ("GET", "/api/v1/databases"),
        ("GET", "/api/v1/backups"),
        ("GET", "/api/v1/storage/overview"),
        ("GET", "/api/v1/networking/status"),
        ("GET", "/api/v1/domains"),
        ("GET", "/api/v1/settings"),
        ("GET", "/api/v1/audit-logs"),
        ("POST", "/api/v1/containers/stop-all"),
    ],
)
def test_all_protected_endpoints_reject_anonymous_requests(client: TestClient, method: str, path: str) -> None:
    resp = client.request(method, path)
    assert resp.status_code == 401


def test_git_importer_rejects_non_https_and_shell_injection(tmp_path: Path) -> None:
    importer = load_engine_module("deployment-engine", "importer")
    for bad_url in (
        "file:///C:/Windows/System32",
        "http://github.com/user/repo.git",
        "https://github.com/user/repo.git; calc.exe",
        "ssh://git@github.com/user/repo.git",
    ):
        with pytest.raises(ValueError):
            importer.import_git_repo(bad_url, tmp_path / "dest")


def test_owner_password_never_stored_in_plaintext(client: TestClient) -> None:
    session = get_session_factory()()
    user = session.query(User).filter(User.username == "owner").first()
    assert user is not None
    assert "strong_owner_password" not in user.password_hash
    assert user.password_hash.startswith("$argon2")
    session.close()
