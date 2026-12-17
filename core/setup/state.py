"""Persistent setup & restart-recovery state for CAMPUS CLOUD Desktop."""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from core.config import get_settings


@dataclass
class SetupState:
    completed: bool = False
    last_verified_at: str | None = None
    skipped_optional: list[str] = field(default_factory=list)
    pending_restart_ids: list[str] = field(default_factory=list)
    incomplete_plan: list[str] = field(default_factory=list)
    last_error: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _state_path() -> Path:
    settings = get_settings()
    settings.ensure_directories()
    return settings.data_dir / "setup_state.json"


def load_setup_state() -> SetupState:
    path = _state_path()
    if not path.is_file():
        return SetupState()
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        return SetupState(
            completed=bool(raw.get("completed", False)),
            last_verified_at=raw.get("last_verified_at"),
            skipped_optional=list(raw.get("skipped_optional", [])),
            pending_restart_ids=list(raw.get("pending_restart_ids", [])),
            incomplete_plan=list(raw.get("incomplete_plan", [])),
            last_error=raw.get("last_error"),
        )
    except Exception:
        return SetupState()


def save_setup_state(state: SetupState) -> SetupState:
    path = _state_path()
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(state.to_dict(), indent=2), encoding="utf-8")
    tmp.replace(path)
    return state


def mark_setup_completed() -> SetupState:
    state = load_setup_state()
    state.completed = True
    state.last_verified_at = datetime.now(timezone.utc).isoformat()
    state.pending_restart_ids = []
    state.incomplete_plan = []
    state.last_error = None
    return save_setup_state(state)

