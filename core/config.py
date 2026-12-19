"""Configuration and local data directory management for CAMPUS CLOUD."""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from cryptography.fernet import Fernet
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_data_dir() -> Path:
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        return Path(local_app_data) / "CampusCloud"
    return Path.home() / ".campuscloud"


class Settings(BaseSettings):
    """Runtime configuration for the CAMPUS CLOUD Core Agent."""

    model_config = SettingsConfigDict(
        env_prefix="CAMPUSCLOUD_",
        env_file=".env",
        extra="ignore",
    )

    app_name: str = "CAMPUS CLOUD"
    version: str = "0.1.0"
    host: str = "127.0.0.1"
    port: int = 4310
    data_dir: Path = _default_data_dir()
    session_ttl_hours: int = 168  # 7 days
    metrics_interval_seconds: float = 2.0
    google_client_id: str | None = None
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from: str | None = None
    cors_origins: list[str] = [
        "http://127.0.0.1:4310",
        "http://localhost:4310",
        "http://127.0.0.1:5173",
        "http://localhost:5173",
        "tauri://localhost",
        "http://tauri.localhost",
    ]

    @property
    def db_dir(self) -> Path:
        return self.data_dir / "db"

    @property
    def db_path(self) -> Path:
        return self.db_dir / "campuscloud.db"

    @property
    def config_dir(self) -> Path:
        return self.data_dir / "config"

    @property
    def master_key_path(self) -> Path:
        return self.config_dir / "master.key"

    @property
    def projects_dir(self) -> Path:
        return self.data_dir / "projects"

    @property
    def volumes_dir(self) -> Path:
        return self.data_dir / "volumes"

    @property
    def backups_dir(self) -> Path:
        return self.data_dir / "backups"

    @property
    def logs_dir(self) -> Path:
        return self.data_dir / "logs"

    def ensure_directories(self) -> None:
        """Create required local data directories if they do not exist."""
        for directory in (
            self.data_dir,
            self.db_dir,
            self.config_dir,
            self.projects_dir,
            self.volumes_dir,
            self.backups_dir,
            self.logs_dir / "agent",
            self.logs_dir / "builds",
            self.data_dir / "certs",
        ):
            directory.mkdir(parents=True, exist_ok=True)

    def get_or_create_master_key(self) -> bytes:
        """Load or generate the local Fernet encryption key for secrets at rest."""
        self.ensure_directories()
        if self.master_key_path.exists():
            return self.master_key_path.read_bytes().strip()
        key = Fernet.generate_key()
        self.master_key_path.write_bytes(key)
        return key


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.ensure_directories()
    return settings

