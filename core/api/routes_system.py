"""System hardware inspection and real-time metrics streaming endpoints."""

from __future__ import annotations

import asyncio
import json

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse

from agent.metrics.collector import sample_system_metrics
from agent.system.hardware import get_hardware_profile
from core.auth.service import get_current_user
from core.config import get_settings
from core.database.models import User

router = APIRouter(prefix="/api/v1/system", tags=["system"])


@router.get("/hardware")
def read_hardware(_user: User = Depends(get_current_user)) -> dict:
    return get_hardware_profile()


@router.get("/metrics")
def read_metrics(_user: User = Depends(get_current_user)) -> dict:
    return sample_system_metrics()


@router.get("/metrics/stream")
async def stream_metrics(request: Request, _user: User = Depends(get_current_user)) -> StreamingResponse:
    """Stream sampled host metrics via Server-Sent Events (SSE) while connected."""
    interval = get_settings().metrics_interval_seconds

    async def event_generator():
        while not await request.is_disconnected():
            payload = json.dumps(sample_system_metrics())
            yield f"event: metrics\ndata: {payload}\n\n"
            await asyncio.sleep(interval)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )

