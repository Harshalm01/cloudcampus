"""Background execution runner for Python, Node.js, Vite, FastAPI, Java, and C/C++."""

from __future__ import annotations

import shutil
import subprocess
import sys
import threading
import time
import uuid
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path

from core.studio.languages.tooling import _resolve_tool_path


@dataclass
class RunSession:
    id: str
    command: str
    cwd: str
    status: str  # running | exited | failed | stopped
    pid: int | None = None
    exit_code: int | None = None
    started_at: float = field(default_factory=time.time)
    logs: deque[str] = field(default_factory=lambda: deque(maxlen=1000))
    proc: subprocess.Popen[str] | None = None


class ExecutionRunner:
    """Manages independent workspace run sessions with clean process termination."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._runs: dict[str, RunSession] = {}

    def infer_command(self, workspace: Path, file_path: str | None = None) -> list[str]:
        if file_path:
            ext = Path(file_path).suffix.lower()
            full = (workspace / file_path).resolve()
            if ext == ".py":
                return [sys.executable, str(full)]
            if ext in (".js", ".mjs", ".cjs"):
                node = shutil.which("node") or "node"
                return [node, str(full)]
            if ext == ".java":
                javac = shutil.which("javac")
                java = shutil.which("java")
                if not javac or not java:
                    raise RuntimeError("JDK (javac/java) is not installed.")
                return ["__java__", str(full)]
            if ext == ".c":
                gcc = _resolve_tool_path("gcc")
                if not gcc:
                    raise RuntimeError("GCC compiler is not installed.")
                return ["__c__", str(full)]
            if ext in (".cpp", ".cc"):
                gpp = _resolve_tool_path("g++")
                if not gpp:
                    raise RuntimeError("G++ compiler is not installed.")
                return ["__cpp__", str(full)]

        if (workspace / "package.json").is_file():
            npm = shutil.which("npm") or "npm"
            return [npm, "run", "dev"]
        if (workspace / "requirements.txt").is_file() and (workspace / "main.py").is_file():
            text = (workspace / "requirements.txt").read_text(encoding="utf-8", errors="ignore").lower()
            if "fastapi" in text:
                return [sys.executable, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8080"]
        if (workspace / "main.py").is_file():
            return [sys.executable, "main.py"]
        if (workspace / "app.py").is_file():
            return [sys.executable, "app.py"]
        raise ValueError("Unable to infer run command. Select a file or configure a custom command.")

    def start_run(self, workspace: Path, file_path: str | None = None, custom_args: list[str] | None = None) -> RunSession:
        args = custom_args if custom_args else self.infer_command(workspace, file_path)
        run_id = str(uuid.uuid4())

        # Handle compile-and-run languages cleanly
        if args and args[0] == "__java__":
            src = Path(args[1])
            comp = subprocess.run(
                [shutil.which("javac") or "javac", src.name],
                cwd=str(src.parent),
                capture_output=True,
                text=True,
                timeout=30,
                shell=False,
            )
            if comp.returncode != 0:
                sess = RunSession(id=run_id, command=f"javac {src.name}", cwd=str(src.parent), status="failed", exit_code=comp.returncode)
                sess.logs.extend((comp.stderr or comp.stdout).splitlines())
                with self._lock:
                    self._runs[run_id] = sess
                return sess
            args = [shutil.which("java") or "java", src.stem]
            run_cwd = src.parent
        elif args and args[0] in ("__c__", "__cpp__"):
            compiler = _resolve_tool_path("gcc" if args[0] == "__c__" else "g++")
            src = Path(args[1])
            out_exe = src.with_suffix(".exe")
            comp = subprocess.run(
                [compiler or "gcc", src.name, "-o", out_exe.name],
                cwd=str(src.parent),
                capture_output=True,
                text=True,
                timeout=30,
                shell=False,
            )
            if comp.returncode != 0:
                sess = RunSession(id=run_id, command=f"{compiler} {src.name}", cwd=str(src.parent), status="failed", exit_code=comp.returncode)
                sess.logs.extend((comp.stderr or comp.stdout).splitlines())
                with self._lock:
                    self._runs[run_id] = sess
                return sess
            args = [str(out_exe)]
            run_cwd = src.parent
        else:
            run_cwd = workspace

        proc = subprocess.Popen(
            args,
            cwd=str(run_cwd),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
            shell=False,
        )
        sess = RunSession(
            id=run_id,
            command=" ".join(args),
            cwd=str(run_cwd),
            status="running",
            pid=proc.pid,
            proc=proc,
        )
        with self._lock:
            self._runs[run_id] = sess

        def _reader() -> None:
            assert proc.stdout is not None
            for line in iter(proc.stdout.readline, ""):
                if not line:
                    break
                sess.logs.append(line.rstrip("\r\n"))
            rc = proc.wait()
            sess.exit_code = rc
            if sess.status == "running":
                sess.status = "exited" if rc == 0 else "failed"

        threading.Thread(target=_reader, daemon=True).start()
        return sess

    def stop_run(self, run_id: str) -> RunSession | None:
        with self._lock:
            sess = self._runs.get(run_id)
        if not sess:
            return None
        if sess.proc and sess.proc.poll() is None:
            sess.status = "stopped"
            sess.proc.terminate()
            try:
                sess.proc.wait(timeout=3.0)
            except subprocess.TimeoutExpired:
                sess.proc.kill()
        return sess

    def get_run(self, run_id: str) -> RunSession | None:
        with self._lock:
            return self._runs.get(run_id)

    def stop_all(self) -> None:
        with self._lock:
            ids = list(self._runs.keys())
        for rid in ids:
            self.stop_run(rid)


_runner = ExecutionRunner()


def get_execution_runner() -> ExecutionRunner:
    return _runner

