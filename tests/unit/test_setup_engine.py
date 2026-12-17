"""Comprehensive unit tests for the Smart Setup & Environment Readiness Engine (16 scenarios)."""

from __future__ import annotations

import shutil
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from agent.docker.client import DockerCommandError, DockerUnavailableError
from core.api.app import create_app
from core.config import get_settings
from core.setup import detector, installer, state as setup_state


@pytest.fixture()
def isolated_data_dir(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("CAMPUSCLOUD_DATA_DIR", str(tmp_path))
    get_settings.cache_clear()
    yield tmp_path
    get_settings.cache_clear()


def _mock_all_healthy(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(detector, "check_pending_reboot", lambda: False)
    monkeypatch.setattr(
        shutil,
        "disk_usage",
        lambda _p: SimpleNamespace(total=100 * 1024**3, used=20 * 1024**3, free=80 * 1024**3),
    )
    monkeypatch.setattr(
        shutil,
        "which",
        lambda cmd: f"C:\\Tools\\{cmd}.exe",
    )

    def fake_run_cmd(args, timeout=5.0):
        joined = " ".join(args).lower()
        if "wsl" in joined:
            return 0, "WSL version: 2.3.26.0", ""
        if "git" in joined:
            return 0, "git version 2.50.1", ""
        if "node" in joined:
            return 0, "v24.4.1", ""
        if "cloudflared" in joined:
            return 0, "cloudflared version 2026.12.1", ""
        if "javac" in joined:
            return 0, "javac 21.0.12", ""
        if "gcc" in joined:
            return 0, "gcc 14.2.0", ""
        return 0, "1.0.0", ""

    monkeypatch.setattr(detector, "_run_cmd", fake_run_cmd)
    fake_docker = MagicMock()
    fake_docker.info.return_value = {"server_version": "29.10.2"}
    fake_docker.list_containers.return_value = []
    monkeypatch.setattr(detector, "DockerClient", lambda timeout_seconds=5.0: fake_docker)


def test_01_fresh_windows_no_dependencies(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(detector, "check_pending_reboot", lambda: False)
    monkeypatch.setattr(shutil, "which", lambda _cmd: None)
    report = detector.scan_environment()
    assert report["mandatory_passed"] is False
    assert report["can_unlock_dashboard"] is False
    deps = {d["id"]: d for d in report["dependencies"]}
    assert deps["container_engine"]["status"] == "missing"


def test_02_existing_container_engine_healthy(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)
    report = detector.scan_environment()
    assert report["mandatory_passed"] is True
    deps = {d["id"]: d for d in report["dependencies"]}
    assert deps["container_engine"]["status"] == "ready"
    assert deps["container_engine"]["installed_version"] == "29.10.2"


def test_03_missing_container_engine(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)
    orig_which = shutil.which
    monkeypatch.setattr(shutil, "which", lambda c: None if c == "docker" else orig_which(c))
    report = detector.scan_environment()
    deps = {d["id"]: d for d in report["dependencies"]}
    assert deps["container_engine"]["status"] == "missing"
    assert report["mandatory_passed"] is False


def test_04_missing_wsl2(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)
    monkeypatch.setattr(detector.os, "name", "nt")
    orig_which = shutil.which
    monkeypatch.setattr(shutil, "which", lambda c: None if c in ("wsl", "wsl.exe") else orig_which(c))
    report = detector.scan_environment()
    deps = {d["id"]: d for d in report["dependencies"]}
    assert deps["wsl2"]["status"] == "missing"
    assert report["mandatory_passed"] is False


def test_05_outdated_dependency(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)
    fake_docker = MagicMock()
    fake_docker.info.return_value = {"server_version": "19.03.1"}
    monkeypatch.setattr(detector, "DockerClient", lambda timeout_seconds=5.0: fake_docker)
    report = detector.scan_environment()
    deps = {d["id"]: d for d in report["dependencies"]}
    assert deps["container_engine"]["status"] == "outdated"
    assert report["mandatory_passed"] is False


def test_06_partially_installed_wsl(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)
    monkeypatch.setattr(detector.os, "name", "nt")
    monkeypatch.setattr(detector, "_run_cmd", lambda args, timeout=5.0: (1, "", "WSL kernel missing"))
    report = detector.scan_environment()
    deps = {d["id"]: d for d in report["dependencies"]}
    assert deps["wsl2"]["status"] == "missing"


def test_07_failed_download_without_winget(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(shutil, "which", lambda _cmd: None)
    cmd, msg = installer.resolve_allowlisted_command("git", "optional_missing")
    assert cmd is None
    assert "https://git-scm.com" in msg


def test_08_failed_installation_exit_code(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)
    orig_which = shutil.which
    monkeypatch.setattr(shutil, "which", lambda c: None if c == "git" else orig_which(c))
    monkeypatch.setattr(installer.shutil, "which", lambda c: "winget.exe" if c == "winget" else None)

    fake_proc = MagicMock()
    fake_proc.stdout = iter(["Download failed\n"])
    fake_proc.wait.return_value = 1
    monkeypatch.setattr(installer.subprocess, "Popen", lambda *a, **kw: fake_proc)

    mgr = installer.SetupInstallManager()
    mgr.start_install(target_ids=["git"])
    # Wait briefly for thread
    import time
    for _ in range(20):
        st = mgr.get_status()
        if not st["running"]:
            break
        time.sleep(0.05)
    assert mgr.get_status()["results"]["git"] == "failed"


def test_09_restart_required_installation(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)
    orig_which = shutil.which
    monkeypatch.setattr(shutil, "which", lambda c: None if c == "git" else orig_which(c))
    monkeypatch.setattr(installer.shutil, "which", lambda c: "winget.exe" if c == "winget" else None)

    fake_proc = MagicMock()
    fake_proc.stdout = iter(["Reboot required\n"])
    fake_proc.wait.return_value = 3010
    monkeypatch.setattr(installer.subprocess, "Popen", lambda *a, **kw: fake_proc)

    mgr = installer.SetupInstallManager()
    mgr.start_install(target_ids=["git"])
    import time
    for _ in range(20):
        if not mgr.get_status()["running"]:
            break
        time.sleep(0.05)
    st = mgr.get_status()
    assert st["restart_required"] is True
    assert st["results"]["git"] == "restart_required"
    assert "git" in setup_state.load_setup_state().pending_restart_ids


def test_10_insufficient_disk_space(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)
    monkeypatch.setattr(
        shutil,
        "disk_usage",
        lambda _p: SimpleNamespace(total=100 * 1024**3, used=99 * 1024**3, free=100 * 1024**2),
    )
    report = detector.scan_environment()
    deps = {d["id"]: d for d in report["dependencies"]}
    assert deps["windows_host"]["status"] == "unhealthy"
    assert report["mandatory_passed"] is False


def test_11_insufficient_permissions(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)

    def fail_write(self, *a, **kw):
        raise PermissionError("Access denied")

    monkeypatch.setattr(Path, "write_text", fail_write)
    report = detector.scan_environment()
    deps = {d["id"]: d for d in report["dependencies"]}
    assert deps["windows_host"]["status"] == "unhealthy"
    assert report["mandatory_passed"] is False


def test_12_engine_installed_not_running(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)
    fake_docker = MagicMock()
    fake_docker.info.side_effect = DockerUnavailableError("Daemon stopped")
    monkeypatch.setattr(detector, "DockerClient", lambda timeout_seconds=5.0: fake_docker)
    report = detector.scan_environment()
    deps = {d["id"]: d for d in report["dependencies"]}
    assert deps["container_engine"]["status"] == "not_running"
    assert report["mandatory_passed"] is False


def test_13_engine_running_cannot_list_or_run_containers(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)
    fake_docker = MagicMock()
    fake_docker.info.return_value = {"server_version": "29.10.2"}
    fake_docker.list_containers.side_effect = DockerCommandError("Container runtime error")
    monkeypatch.setattr(detector, "DockerClient", lambda timeout_seconds=5.0: fake_docker)
    report = detector.scan_environment()
    deps = {d["id"]: d for d in report["dependencies"]}
    assert deps["container_engine"]["status"] == "unhealthy"
    assert report["mandatory_passed"] is False


def test_14_and_15_all_satisfied_and_optional_skipped(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)
    orig_which = shutil.which
    monkeypatch.setattr(shutil, "which", lambda c: None if c == "java_jdk" or c == "javac" else orig_which(c))
    monkeypatch.setattr("core.api.routes_setup.scan_environment", detector.scan_environment)

    client = TestClient(create_app())
    skip_res = client.post("/api/v1/setup/skip-optional", json={"dependency_id": "java_jdk", "skip": True})
    assert skip_res.status_code == 200
    assert "java_jdk" in skip_res.json()["state"]["skipped_optional"]

    comp_res = client.post("/api/v1/setup/complete")
    assert comp_res.status_code == 200
    assert comp_res.json()["can_unlock_dashboard"] is True


def test_16_reopen_after_interrupted_setup(isolated_data_dir: Path, monkeypatch: pytest.MonkeyPatch):
    _mock_all_healthy(monkeypatch)
    setup_state.save_setup_state(
        setup_state.SetupState(
            completed=False,
            pending_restart_ids=["wsl2"],
            incomplete_plan=["wsl2", "container_engine"],
        )
    )
    client = TestClient(create_app())
    scan_res = client.post("/api/v1/setup/scan")
    assert scan_res.status_code == 200
    # Once wsl2 is healthy on reopen, pending_restart_ids clears automatically
    assert scan_res.json()["state"]["pending_restart_ids"] == []

