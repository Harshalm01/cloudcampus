"""Project framework and build requirement auto-detection."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class DetectionResult:
    framework: str  # static | react | vite | node | express | python | fastapi | dockerfile
    internal_port: int
    has_dockerfile: bool
    summary: str


def _read_package_json(project_dir: Path) -> dict | None:
    pkg_path = project_dir / "package.json"
    if not pkg_path.is_file():
        return None
    try:
        return json.loads(pkg_path.read_text(encoding="utf-8"))
    except Exception:
        return None


def _read_python_deps(project_dir: Path) -> str:
    parts: list[str] = []
    for name in ("requirements.txt", "pyproject.toml"):
        p = project_dir / name
        if p.is_file():
            try:
                parts.append(p.read_text(encoding="utf-8").lower())
            except Exception:
                pass
    return "\n".join(parts)


def detect_project(project_dir: Path) -> DetectionResult:
    """Scan a project directory and identify its framework and runtime port."""
    has_dockerfile = (project_dir / "Dockerfile").is_file()

    pkg = _read_package_json(project_dir)
    if pkg is not None:
        deps = {
            **(pkg.get("dependencies") or {}),
            **(pkg.get("devDependencies") or {}),
        }
        dep_names = {k.lower() for k in deps.keys()}

        if "vite" in dep_names:
            return DetectionResult(
                framework="vite",
                internal_port=8080,
                has_dockerfile=has_dockerfile,
                summary="Vite frontend application (builds static bundle served on port 8080)",
            )
        if "react-scripts" in dep_names or "react" in dep_names:
            return DetectionResult(
                framework="react",
                internal_port=8080,
                has_dockerfile=has_dockerfile,
                summary="React application (builds static bundle served on port 8080)",
            )
        if "express" in dep_names:
            return DetectionResult(
                framework="express",
                internal_port=8080,
                has_dockerfile=has_dockerfile,
                summary="Express.js Node server (runs on PORT=8080)",
            )
        return DetectionResult(
            framework="node",
            internal_port=8080,
            has_dockerfile=has_dockerfile,
            summary="Node.js application (runs npm start on PORT=8080)",
        )

    py_deps = _read_python_deps(project_dir)
    has_py_files = any(
        (project_dir / f).is_file()
        for f in ("requirements.txt", "pyproject.toml", "main.py", "app.py")
    )
    if has_py_files:
        if "fastapi" in py_deps:
            return DetectionResult(
                framework="fastapi",
                internal_port=8080,
                has_dockerfile=has_dockerfile,
                summary="FastAPI Python service (served via uvicorn on port 8080)",
            )
        return DetectionResult(
            framework="python",
            internal_port=8080,
            has_dockerfile=has_dockerfile,
            summary="Python application (runs main.py/app.py on port 8080)",
        )

    if (project_dir / "index.html").is_file():
        return DetectionResult(
            framework="static",
            internal_port=8080,
            has_dockerfile=has_dockerfile,
            summary="Static HTML/CSS/JS site (served via unprivileged nginx on port 8080)",
        )

    if has_dockerfile:
        return DetectionResult(
            framework="dockerfile",
            internal_port=8080,
            has_dockerfile=True,
            summary="Custom Dockerfile project",
        )

    return DetectionResult(
        framework="static",
        internal_port=8080,
        has_dockerfile=False,
        summary="Default static file serving on port 8080",
    )

