"""Tools API routes."""

import uuid

from fastapi import APIRouter, status

from app.api.deps import CurrentUser, DBSession
from app.schemas.tool import ToolCreate, ToolResponse
from app.services import tool_service

router = APIRouter(prefix="/tools", tags=["Tools"])


@router.get("", response_model=list[ToolResponse])
async def list_tools(current_user: CurrentUser, db: DBSession) -> list[ToolResponse]:
    """List all available tools (built-in and custom)."""
    tools = await tool_service.list_tools(db)
    return [
        ToolResponse(
            id=t.id,
            name=t.name,
            description=t.description,
            schema=t.schema_,
            is_builtin=t.is_builtin,
            created_at=t.created_at,
        )
        for t in tools
    ]


@router.get("/{tool_id}", response_model=ToolResponse)
async def get_tool(tool_id: uuid.UUID, current_user: CurrentUser, db: DBSession) -> ToolResponse:
    """Get a tool by ID."""
    tool = await tool_service.get_tool(db, tool_id)
    return ToolResponse(
        id=tool.id,
        name=tool.name,
        description=tool.description,
        schema=tool.schema_,
        is_builtin=tool.is_builtin,
        created_at=tool.created_at,
    )


@router.post("", response_model=ToolResponse, status_code=status.HTTP_201_CREATED)
async def create_tool(
    payload: ToolCreate,
    current_user: CurrentUser,
    db: DBSession,
) -> ToolResponse:
    """Create a custom tool."""
    tool = await tool_service.create_tool(db, payload)
    return ToolResponse(
        id=tool.id,
        name=tool.name,
        description=tool.description,
        schema=tool.schema_,
        is_builtin=tool.is_builtin,
        created_at=tool.created_at,
    )
