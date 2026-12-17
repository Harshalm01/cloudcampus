"""Entrypoint to launch the standalone CAMPUS CLOUD Core Agent."""

from __future__ import annotations

import uvicorn

from core.api.app import create_app
from core.config import get_settings

app = create_app()


def main() -> None:
    settings = get_settings()
    uvicorn.run(
        "core.main:app",
        host=settings.host,
        port=settings.port,
        reload=False,
        log_level="info",
    )


if __name__ == "__main__":
    main()

