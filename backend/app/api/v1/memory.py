"""Memory API routes."""

import uuid

from fastapi import APIRouter, Query, status

from app.api.deps import CurrentUser, DBSession
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.memory import MemoryCreate, MemoryResponse, MemorySearchRequest, MemorySearchResult
from app.services import memory_service

router = APIRouter(prefix="/memory", tags=["Memory"])


@router.post("", response_model=MemoryResponse, status_code=status.HTTP_201_CREATED)
async def store_memory(
    payload: MemoryCreate,
    current_user: CurrentUser,
    db: DBSession,
) -> MemoryResponse:
    """Store a new memory entry for an agent."""
    entry = await memory_service.store_memory(db, current_user.id, payload)
    return MemoryResponse(
        id=entry.id,
        agent_id=entry.agent_id,
        user_id=entry.user_id,
        type=entry.type.value,
        content=entry.content,
        metadata=entry.metadata_,
        created_at=entry.created_at,
    )


@router.get("", response_model=PaginatedResponse[MemoryResponse])
async def list_memories(
    current_user: CurrentUser,
    db: DBSession,
    agent_id: uuid.UUID = Query(...),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> PaginatedResponse[MemoryResponse]:
    """List memories for an agent."""
    entries, total = await memory_service.list_memories(
        db, current_user.id, agent_id, page, page_size
    )
    pages = (total + page_size - 1) // page_size
    return PaginatedResponse(
        items=[
            MemoryResponse(
                id=e.id,
                agent_id=e.agent_id,
                user_id=e.user_id,
                type=e.type.value,
                content=e.content,
                metadata=e.metadata_,
                created_at=e.created_at,
            )
            for e in entries
        ],
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


@router.post("/search", response_model=list[MemorySearchResult])
async def search_memory(
    payload: MemorySearchRequest,
    current_user: CurrentUser,
    db: DBSession,
) -> list[MemorySearchResult]:
    """Semantic search over an agent's memories."""
    return await memory_service.search_memory(
        db,
        current_user.id,
        payload.agent_id,
        payload.query,
        payload.limit,
        payload.memory_type,
    )


@router.delete("/{memory_id}", response_model=MessageResponse)
async def delete_memory(
    memory_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
) -> MessageResponse:
    """Delete a memory entry."""
    await memory_service.delete_memory(db, memory_id, current_user.id)
    return MessageResponse(message="Memory deleted successfully.")
