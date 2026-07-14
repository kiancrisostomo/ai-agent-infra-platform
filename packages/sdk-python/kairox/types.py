# ─────────────────────────────────────────────────────────────
# Kairox Python SDK — Type Definitions
# ─────────────────────────────────────────────────────────────

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Optional


# ─── Enums ─────────────────────────────────────────────────

class AgentStatus(str, Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    DEPRECATED = "deprecated"
    ARCHIVED = "archived"


class SessionState(str, Enum):
    CREATED = "created"
    RUNNING = "running"
    WAITING = "waiting"
    SUSPENDED = "suspended"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class StepType(str, Enum):
    LLM_CALL = "llm_call"
    TOOL_CALL = "tool_call"
    MEMORY_READ = "memory_read"
    MEMORY_WRITE = "memory_write"
    HUMAN_INPUT = "human_input"
    DECISION = "decision"
    GUARDRAIL_CHECK = "guardrail_check"
    CHECKPOINT = "checkpoint"


class MemoryTier(str, Enum):
    WORKING = "working"
    EPISODIC = "episodic"
    SEMANTIC = "semantic"
    PROCEDURAL = "procedural"


# ─── Data Classes ──────────────────────────────────────────

@dataclass(frozen=True)
class TokenUsage:
    input_tokens: int = 0
    output_tokens: int = 0
    total_tokens: int = 0
    cost_usd: float = 0.0


@dataclass(frozen=True)
class Agent:
    id: str
    name: str
    model: str
    status: AgentStatus
    created_at: str
    updated_at: str
    project_id: Optional[str] = None
    version: str = "0.1.0"
    system_prompt: Optional[str] = None
    tools: list[str] = field(default_factory=list)
    memory: dict[str, Any] = field(default_factory=dict)
    guardrails: dict[str, Any] = field(default_factory=dict)
    model_params: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class Session:
    id: str
    agent_id: str
    state: SessionState
    created_at: str
    input: dict[str, Any] = field(default_factory=dict)
    output: Optional[dict[str, Any]] = None
    error: Optional[dict[str, Any]] = None
    token_usage: TokenUsage = field(default_factory=TokenUsage)
    parent_session_id: Optional[str] = None
    metadata: dict[str, Any] = field(default_factory=dict)
    started_at: Optional[str] = None
    completed_at: Optional[str] = None


@dataclass(frozen=True)
class Step:
    id: str
    session_id: str
    sequence_num: int
    type: StepType
    created_at: str
    input: dict[str, Any] = field(default_factory=dict)
    output: Optional[dict[str, Any]] = None
    duration_ms: Optional[int] = None
    token_usage: Optional[TokenUsage] = None
    error: Optional[dict[str, Any]] = None


@dataclass(frozen=True)
class MemoryEntry:
    id: str
    agent_id: str
    tier: MemoryTier
    content: dict[str, Any]
    created_at: str
    session_id: Optional[str] = None
    namespace: str = "default"
    importance: float = 0.5
    access_count: int = 0
    last_accessed: Optional[str] = None
    expires_at: Optional[str] = None
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class MemorySearchResult:
    entry: MemoryEntry
    score: float


@dataclass(frozen=True)
class Tool:
    id: str
    name: str
    input_schema: dict[str, Any]
    created_at: str
    version: str = "1.0.0"
    description: Optional[str] = None
    output_schema: Optional[dict[str, Any]] = None
    endpoint_url: Optional[str] = None
    sandbox: bool = False
    timeout_ms: int = 30000
    is_public: bool = False


@dataclass(frozen=True)
class Usage:
    total_sessions: int
    total_tokens: int
    total_cost_usd: float
    period: dict[str, str] = field(default_factory=dict)


@dataclass(frozen=True)
class UsageBreakdownEntry:
    group: str
    sessions: int
    input_tokens: int
    output_tokens: int
    total_tokens: int
    cost_usd: float


@dataclass(frozen=True)
class UsageBreakdown:
    entries: list[UsageBreakdownEntry] = field(default_factory=list)
    period: dict[str, str] = field(default_factory=dict)


@dataclass(frozen=True)
class PaginatedResponse:
    data: list[Any]
    has_more: bool
    next_cursor: Optional[str] = None


# ─── Streaming Events ─────────────────────────────────────

@dataclass(frozen=True)
class ThinkingEvent:
    type: str = "thinking"
    content: str = ""


@dataclass(frozen=True)
class ToolCallEvent:
    tool: str
    input: dict[str, Any]
    step_id: str
    type: str = "tool_call"


@dataclass(frozen=True)
class ToolResultEvent:
    tool: str
    output: dict[str, Any]
    step_id: str
    duration_ms: int
    type: str = "tool_result"


@dataclass(frozen=True)
class MessageEvent:
    content: str
    is_partial: bool = False
    type: str = "message"


@dataclass(frozen=True)
class DoneEvent:
    usage: TokenUsage
    total_steps: int
    duration_ms: int
    type: str = "done"


@dataclass(frozen=True)
class ErrorEvent:
    code: str
    message: str
    is_retryable: bool = False
    type: str = "error"


SessionEvent = ThinkingEvent | ToolCallEvent | ToolResultEvent | MessageEvent | DoneEvent | ErrorEvent
