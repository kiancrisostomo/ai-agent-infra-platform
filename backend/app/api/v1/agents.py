"""Agents API routes — CRUD and run trigger."""

import asyncio
import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, status
from fastapi.responses import StreamingResponse

from app.api.deps import CurrentUser, DBSession, RedisClient
from app.core.config import settings
from app.runtime.graph import run_agent_stream
from app.schemas.agent import AgentCreate, AgentResponse, AgentUpdate, RunAgentRequest, RunAgentResponse
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.run import AgentRunResponse
from app.services import agent_service, run_service
from app.services.memory_service import search_memory
from app.models.memory import MemoryType

router = APIRouter(prefix="/agents", tags=["Agents"])


@router.post("", response_model=AgentResponse, status_code=status.HTTP_201_CREATED)
async def create_agent(
    payload: AgentCreate,
    current_user: CurrentUser,
    db: DBSession,
) -> AgentResponse:
    """Create a new agent."""
    agent = await agent_service.create_agent(db, current_user.id, payload)
    return AgentResponse.model_validate(agent)


@router.get("", response_model=PaginatedResponse[AgentResponse])
async def list_agents(
    current_user: CurrentUser,
    db: DBSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> PaginatedResponse[AgentResponse]:
    """List all agents for the current user."""
    agents, total = await agent_service.list_agents(db, current_user.id, page, page_size)
    pages = (total + page_size - 1) // page_size
    return PaginatedResponse(
        items=[AgentResponse.model_validate(a) for a in agents],
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


@router.get("/{agent_id}", response_model=AgentResponse)
async def get_agent(agent_id: uuid.UUID, current_user: CurrentUser, db: DBSession) -> AgentResponse:
    """Get a single agent by ID."""
    agent = await agent_service.get_agent(db, agent_id, current_user.id)
    return AgentResponse.model_validate(agent)


@router.patch("/{agent_id}", response_model=AgentResponse)
async def update_agent(
    agent_id: uuid.UUID,
    payload: AgentUpdate,
    current_user: CurrentUser,
    db: DBSession,
) -> AgentResponse:
    """Partially update an agent."""
    agent = await agent_service.get_agent(db, agent_id, current_user.id)
    updated = await agent_service.update_agent(db, agent, payload)
    return AgentResponse.model_validate(updated)


@router.delete("/{agent_id}", response_model=MessageResponse)
async def delete_agent(
    agent_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
) -> MessageResponse:
    """Delete an agent and all associated data."""
    agent = await agent_service.get_agent(db, agent_id, current_user.id)
    await agent_service.delete_agent(db, agent)
    return MessageResponse(message=f"Agent '{agent_id}' deleted successfully.")


@router.post("/{agent_id}/run", response_model=RunAgentResponse, status_code=status.HTTP_202_ACCEPTED)
async def run_agent(
    agent_id: uuid.UUID,
    payload: RunAgentRequest,
    current_user: CurrentUser,
    db: DBSession,
    background_tasks: BackgroundTasks,
    redis: RedisClient,
) -> RunAgentResponse:
    """
    Trigger an agent run. Returns a run_id immediately.
    Stream live events via GET /runs/{run_id}/stream.
    """
    agent = await agent_service.get_agent(db, agent_id, current_user.id)

    # Create run record
    run = await run_service.create_run(db, agent_id, current_user.id, payload.input)
    run_id = str(run.id)

    # Fetch memory context for the input
    memories = await search_memory(db, current_user.id, agent_id, payload.input, limit=5)
    memory_context = "\n".join([f"- {m.content}" for m in memories]) if memories else ""

    # Execute agent in background — publishes events to Redis channel
    async def _run_in_background() -> None:
        from app.core.database import AsyncSessionLocal
        from app.models.run import RunStatus

        async with AsyncSessionLocal() as bg_db:
            # Update status to RUNNING
            bg_run = await run_service.get_run(bg_db, uuid.UUID(run_id), current_user.id)
            await run_service.update_run_status(bg_db, bg_run, RunStatus.RUNNING)
            await bg_db.commit()

            full_output = ""
            error_msg = None

            async for event in run_agent_stream(
                agent_id=str(agent_id),
                run_id=run_id,
                user_id=str(current_user.id),
                input_text=payload.input,
                system_prompt=agent.system_prompt,
                model=agent.model,
                tools=agent.tools or [],
                memory_context=memory_context,
            ):
                # Publish to Redis pub/sub channel
                await redis.publish(
                    f"run:{run_id}",
                    json.dumps(event),
                )
                if event["event"] == "done":
                    data = json.loads(event["data"])
                    full_output = data.get("output", "")
                elif event["event"] == "error":
                    error_msg = event["data"]

            # Finalize run in DB
            async with AsyncSessionLocal() as final_db:
                final_run = await run_service.get_run(final_db, uuid.UUID(run_id), current_user.id)
                if error_msg:
                    await run_service.update_run_status(
                        final_db, final_run, RunStatus.FAILED, error=error_msg
                    )
                else:
                    await run_service.update_run_status(
                        final_db, final_run, RunStatus.COMPLETED, output=full_output
                    )
                await final_db.commit()

            # Publish sentinel to signal stream end
            await redis.publish(f"run:{run_id}", json.dumps({"event": "__end__", "data": ""}))

    background_tasks.add_task(_run_in_background)

    return RunAgentResponse(
        run_id=run.id,
        status="pending",
        stream_url=f"/api/v1/runs/{run_id}/stream",
    )


@router.get("/{agent_id}/runs", response_model=PaginatedResponse[AgentRunResponse])
async def list_agent_runs(
    agent_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> PaginatedResponse[AgentRunResponse]:
    """List run history for an agent."""
    await agent_service.get_agent(db, agent_id, current_user.id)  # auth check
    runs, total = await run_service.list_runs(db, current_user.id, agent_id, page, page_size)
    pages = (total + page_size - 1) // page_size
    return PaginatedResponse(
        items=[AgentRunResponse.model_validate(r) for r in runs],
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )
