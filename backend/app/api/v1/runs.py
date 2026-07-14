"""Runs API routes — run detail and SSE streaming."""

import asyncio
import json
import uuid

from fastapi import APIRouter, HTTPException, Request, status
from fastapi.responses import StreamingResponse

from app.api.deps import CurrentUser, DBSession, RedisClient
from app.schemas.run import AgentRunResponse
from app.services import run_service

router = APIRouter(prefix="/runs", tags=["Runs"])


@router.get("/{run_id}", response_model=AgentRunResponse)
async def get_run(run_id: uuid.UUID, current_user: CurrentUser, db: DBSession) -> AgentRunResponse:
    """Get details of a specific run."""
    run = await run_service.get_run(db, run_id, current_user.id)
    return AgentRunResponse.model_validate(run)


@router.get("/{run_id}/stream")
async def stream_run(
    run_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
    redis: RedisClient,
    request: Request,
) -> StreamingResponse:
    """
    Server-Sent Events (SSE) stream for a run's live output.

    Connect via EventSource in the browser:
        const es = new EventSource('/api/v1/runs/{run_id}/stream', {
            headers: { Authorization: 'Bearer <token>' }
        });
    """
    # Verify run ownership before subscribing
    await run_service.get_run(db, run_id, current_user.id)

    channel = f"run:{run_id}"

    async def event_generator():
        pubsub = redis.pubsub()
        await pubsub.subscribe(channel)
        try:
            # Send initial connection event
            yield f"data: {json.dumps({'event': 'connected', 'data': str(run_id)})}\n\n"

            async for message in pubsub.listen():
                # Check if client disconnected
                if await request.is_disconnected():
                    break

                if message["type"] != "message":
                    continue

                raw = message["data"]
                try:
                    event = json.loads(raw)
                except (json.JSONDecodeError, TypeError):
                    continue

                if event.get("event") == "__end__":
                    yield f"data: {json.dumps({'event': 'stream_end', 'data': ''})}\n\n"
                    break

                yield f"data: {json.dumps(event)}\n\n"

                # If run is done or errored, close stream
                if event.get("event") in ("done", "error"):
                    # Small delay then close
                    await asyncio.sleep(0.1)
                    break

        except asyncio.CancelledError:
            pass
        finally:
            await pubsub.unsubscribe(channel)
            await pubsub.aclose()

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
