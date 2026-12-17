"""Pydantic schemas for Core Agent API contracts."""

from __future__ import annotations

from pydantic import BaseModel, Field


class SetupRequest(BaseModel):
    username: str = Field(min_length=2, max_length=64, pattern=r"^[a-zA-Z0-9_-]+$")
    password: str = Field(min_length=6, max_length=128)


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class AuthResponse(BaseModel):
    token: str
    username: str
    expires_at: str


class AuthStatusResponse(BaseModel):
    initialized: bool
    authenticated: bool
    username: str | None = None


class SettingsUpdateRequest(BaseModel):
    max_cpu_percent: int | None = Field(default=None, ge=10, le=90)
    max_memory_percent: int | None = Field(default=None, ge=20, le=90)
    max_concurrent_builds: int | None = Field(default=None, ge=1, le=4)
    lan_access_enabled: bool | None = None

