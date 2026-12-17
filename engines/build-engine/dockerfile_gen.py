"""Generate hardened, non-root Dockerfiles for supported frameworks."""

from __future__ import annotations

from pathlib import Path


def _detect_fastapi_entrypoint(project_dir: Path) -> str:
    if (project_dir / "app" / "main.py").is_file():
        return "app.main:app"
    if (project_dir / "main.py").is_file():
        return "main:app"
    if (project_dir / "app.py").is_file():
        return "app:app"
    return "main:app"


def _detect_python_entrypoint(project_dir: Path) -> str:
    if (project_dir / "app.py").is_file():
        return "app.py"
    return "main.py"


def generate_dockerfile(framework: str, project_dir: Path) -> str:
    """Return Dockerfile contents for the detected framework."""
    header = "# CAMPUSCLOUD-AUTO\n"
    if framework == "static":
        return (
            header
            + "FROM nginxinc/nginx-unprivileged:alpine\n"
            "COPY --chown=nginx:nginx . /usr/share/nginx/html\n"
            "EXPOSE 8080\n"
        )

    if framework in ("vite", "react"):
        return (
            header
            + "FROM node:20-alpine AS builder\n"
            "WORKDIR /app\n"
            "COPY package*.json ./\n"
            "RUN npm ci --no-audit --no-fund || npm install --no-audit --no-fund || npm install --legacy-peer-deps --no-audit --no-fund\n"
            "COPY . .\n"
            "RUN npm run build\n"
            "\n"
            "FROM nginxinc/nginx-unprivileged:alpine\n"
            "COPY --from=builder --chown=nginx:nginx /app/dist /usr/share/nginx/html\n"
            "EXPOSE 8080\n"
        )

    if framework in ("node", "express"):
        return (
            header
            + "FROM node:20-alpine\n"
            "WORKDIR /app\n"
            "ENV NODE_ENV=production PORT=8080\n"
            "COPY package*.json ./\n"
            "RUN npm ci --omit=dev --no-audit --no-fund || npm install --omit=dev --no-audit --no-fund || npm install --omit=dev --legacy-peer-deps --no-audit --no-fund\n"
            "COPY --chown=node:node . .\n"
            "USER node\n"
            "EXPOSE 8080\n"
            'CMD ["npm", "start"]\n'
        )

    if framework == "fastapi":
        entry = _detect_fastapi_entrypoint(project_dir)
        return (
            header
            + "FROM python:3.12-slim\n"
            "WORKDIR /app\n"
            "RUN adduser --disabled-password --gecos '' appuser\n"
            "COPY requirements*.txt ./\n"
            "RUN pip install --no-cache-dir -r requirements.txt\n"
            "COPY --chown=appuser:appuser . .\n"
            "USER appuser\n"
            "EXPOSE 8080\n"
            f'CMD ["uvicorn", "{entry}", "--host", "0.0.0.0", "--port", "8080"]\n'
        )

    if framework == "python":
        entry = _detect_python_entrypoint(project_dir)
        return (
            header
            + "FROM python:3.12-slim\n"
            "WORKDIR /app\n"
            "ENV PORT=8080\n"
            "RUN adduser --disabled-password --gecos '' appuser\n"
            "COPY requirements*.txt ./\n"
            "RUN if [ -f requirements.txt ]; then pip install --no-cache-dir -r requirements.txt; fi\n"
            "COPY --chown=appuser:appuser . .\n"
            "USER appuser\n"
            "EXPOSE 8080\n"
            f'CMD ["python", "{entry}"]\n'
        )

    raise ValueError(f"Unsupported framework for Dockerfile generation: {framework}")

