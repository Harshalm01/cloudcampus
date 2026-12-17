"""Integration test verifying Core Agent serves the built web dashboard."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from core.config import get_settings


def test_core_agent_serves_dashboard_and_api(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    dist_index = Path(__file__).resolve().parents[2] / "apps" / "web-dashboard" / "dist" / "index.html"
    if not dist_index.is_file():
        pytest.skip("web-dashboard dist/index.html not built yet")

    monkeypatch.setenv("CAMPUSCLOUD_DATA_DIR", str(tmp_path))
    get_settings.cache_clear()

    from core.api.app import create_app

    app = create_app()
    with TestClient(app) as client:
        html_resp = client.get("/")
        assert html_resp.status_code == 200
        assert "CAMPUS CLOUD" in html_resp.text

        health_resp = client.get("/api/v1/health")
        assert health_resp.status_code == 200
        assert health_resp.json()["status"] == "ok"

    get_settings.cache_clear()

