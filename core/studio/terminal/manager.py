"""Real Windows ConPTY terminal session manager using pywinpty."""

from __future__ import annotations

import shutil
import threading
import uuid
from dataclasses import dataclass
from pathlib import Path


@dataclass
class TerminalSession:
    id: str
    shell: str
    cwd: str
    pty: object
    alive: bool = True


class TerminalManager:
    """Manages active ConPTY terminal sessions scoped to local workspaces."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._sessions: dict[str, TerminalSession] = {}

    def _resolve_shell(self, shell: str) -> list[str]:
        s = shell.lower().strip()
        if s == "cmd":
            return [shutil.which("cmd") or "cmd.exe"]
        if s == "wsl":
            wsl = shutil.which("wsl")
            if not wsl:
                raise RuntimeError("WSL is not installed.")
            return [wsl]
        ps = shutil.which("powershell") or "powershell.exe"
        return [ps, "-NoLogo"]

    def create_session(self, cwd: Path, shell: str = "powershell", cols: int = 100, rows: int = 28) -> TerminalSession:
        from winpty import PtyProcess

        if not cwd.is_dir():
            raise ValueError(f"Workspace directory does not exist: {cwd}")

        cmd = self._resolve_shell(shell)
        pty = PtyProcess.spawn(cmd, cwd=str(cwd), dimensions=(rows, cols))
        sid = str(uuid.uuid4())
        session = TerminalSession(id=sid, shell=shell, cwd=str(cwd), pty=pty, alive=True)
        with self._lock:
            self._sessions[sid] = session
        return session

    def get_session(self, session_id: str) -> TerminalSession | None:
        with self._lock:
            return self._sessions.get(session_id)

    def list_sessions(self) -> list[dict]:
        with self._lock:
            return [
                {
                    "id": s.id,
                    "shell": s.shell,
                    "cwd": s.cwd,
                    "alive": s.alive and s.pty.isalive(),
                }
                for s in self._sessions.values()
            ]

    def resize(self, session_id: str, cols: int, rows: int) -> None:
        session = self.get_session(session_id)
        if session and session.pty.isalive():
            session.pty.setwinsize(max(10, rows), max(20, cols))

    def close_session(self, session_id: str) -> None:
        with self._lock:
            session = self._sessions.pop(session_id, None)
        if session:
            session.alive = False
            try:
                if session.pty.isalive():
                    session.pty.terminate(force=True)
            except Exception:
                pass

    def close_all(self) -> None:
        with self._lock:
            ids = list(self._sessions.keys())
        for sid in ids:
            self.close_session(sid)


_terminal_manager = TerminalManager()


def get_terminal_manager() -> TerminalManager:
    return _terminal_manager

