"""Real local detection of compilers, runtimes, LSPs, debuggers, and PTY support."""

from __future__ import annotations

import importlib.util
import os
import shutil
import subprocess
import sys
from pathlib import Path


def _resolve_tool_path(name: str) -> str | None:
    path = shutil.which(name)
    if path:
        return path
    if os.name == "nt":
        venv_exe = Path(sys.executable).parent / f"{name}.exe"
        if venv_exe.is_file():
            return str(venv_exe)
    if os.name == "nt" and name in ("gcc", "g++", "gdb"):
        exe_name = f"{name}.exe"
        local_app = Path(os.environ.get("LOCALAPPDATA", ""))
        winget_pkgs = local_app / "Microsoft" / "WinGet" / "Packages"
        if winget_pkgs.is_dir():
            for pkg in winget_pkgs.glob("BrechtSanders.WinLibs*"):
                cand = pkg / "mingw64" / "bin" / exe_name
                if cand.is_file():
                    return str(cand)
        for fallback in (Path("C:/mingw64/bin") / exe_name, Path("C:/msys64/ucrt64/bin") / exe_name):
            if fallback.is_file():
                return str(fallback)
    return None


def _check_bin(name: str, version_args: list[str] | None = None) -> dict:
    path = _resolve_tool_path(name)
    if not path:
        return {"installed": False, "path": None, "version": None}
    args = version_args if version_args is not None else ["--version"]
    version = None
    try:
        proc = subprocess.run([path, *args], capture_output=True, text=True, timeout=3.0, shell=False)
        out = (proc.stdout or proc.stderr or "").strip()
        if out:
            version = out.splitlines()[0]
    except Exception:
        pass
    return {"installed": True, "path": path, "version": version}


def detect_studio_tooling() -> dict:
    """Inspect actual installed language runtimes, compilers, LSPs, and debuggers."""
    py_ok = True
    node_info = _check_bin("node", ["-v"])
    java_info = _check_bin("javac", ["-version"])
    gcc_info = _check_bin("gcc", ["--version"])
    gpp_info = _check_bin("g++", ["--version"])
    git_info = _check_bin("git", ["--version"])
    pyright_info = _check_bin("pyright", ["--version"])
    ts_lsp_info = _check_bin("typescript-language-server", ["--version"])
    gdb_info = _check_bin("gdb", ["--version"])
    debugpy_ok = importlib.util.find_spec("debugpy") is not None
    winpty_ok = importlib.util.find_spec("winpty") is not None

    return {
        "runtimes": {
            "python": {"installed": py_ok, "path": sys.executable, "version": sys.version.split()[0]},
            "node": node_info,
            "java": java_info,
            "gcc": gcc_info,
            "gpp": gpp_info,
            "git": git_info,
        },
        "language_servers": {
            "pyright": pyright_info,
            "typescript": ts_lsp_info,
        },
        "debuggers": {
            "debugpy": {"installed": debugpy_ok},
            "node_inspector": {"installed": node_info["installed"]},
            "gdb": gdb_info,
        },
        "pty": {
            "pywinpty": {"installed": winpty_ok, "version": "ConPTY" if winpty_ok else None},
            "powershell": _check_bin("powershell", ["-NoProfile", "-Command", "$PSVersionTable.PSVersion.ToString()"]),
        },
    }

