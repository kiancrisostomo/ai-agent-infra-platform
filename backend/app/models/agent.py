"""Agent ORM model."""

import uuid
from typing import TYPE_CHECKING, Any

from sqlalchemy import Boolean, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDMixin

if TYPE_CHECKING:
    from app.models.memory import MemoryEntry
    from app.models.project import Project
    from app.models.run import AgentRun


class Agent(Base, UUIDMixin, TimestampMixin):
    """AI agent configuration."""

    __tablename__ = "agents"

    project_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("projects.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    # Direct owner for agents without a project
    owner_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    system_prompt: Mapped[str] = mapped_column(Text, nullable=False, default="You are a helpful AI assistant.")
    model: Mapped[str] = mapped_column(String(100), nullable=False, default="gpt-4o")
    tools: Mapped[list[Any]] = mapped_column(JSONB, nullable=False, default=list)
    config: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    # Relationships
    project: Mapped["Project | None"] = relationship("Project", back_populates="agents")
    runs: Mapped[list["AgentRun"]] = relationship(
        "AgentRun", back_populates="agent", cascade="all, delete-orphan"
    )
    memories: Mapped[list["MemoryEntry"]] = relationship(
        "MemoryEntry", back_populates="agent", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<Agent id={self.id} name={self.name} model={self.model}>"
