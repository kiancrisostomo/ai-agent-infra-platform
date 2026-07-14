# ─────────────────────────────────────────────────────────────
# Kairox Python SDK — Client
# ─────────────────────────────────────────────────────────────
#
# Usage:
#   from kairox import Kairox
#
#   kx = Kairox(api_key="kx_live_...")
#   agent = kx.agents.create(name="my-agent", model="anthropic/claude-sonnet-4")
#   result = kx.sessions.run(agent_id=agent.id, input={"message": "Hello"})
#   print(result.output)
# ─────────────────────────────────────────────────────────────

from __future__ import annotations

import json
import time
from typing import Any, AsyncIterator, Iterator, Optional
from dataclasses import asdict

from .types import (
    Agent,
    AgentStatus,
    Session,
    SessionState,
    Step,
    MemoryEntry,
    MemoryTier,
    MemorySearchResult,
    Tool,
    Usage,
    UsageBreakdown,
    TokenUsage,
    PaginatedResponse,
    SessionEvent,
)


# ─── Errors ────────────────────────────────────────────────

class KairoxError(Exception):
    """Base error for all Kairox SDK errors."""
    pass


class APIError(KairoxError):
    """Error returned by the Kairox API."""

    def __init__(self, status: int, type: str, title: str, detail: str | None = None):
        self.status = status
        self.type = type
        self.title = title
        self.detail = detail
        super().__init__(f"{title}: {detail}" if detail else title)


class AuthenticationError(APIError):
    """Raised when the API key is invalid or missing."""
    pass


class RateLimitError(APIError):
    """Raised when rate limits are exceeded."""

    def __init__(self, status: int, type: str, title: str, detail: str | None = None, retry_after: int | None = None):
        super().__init__(status, type, title, detail)
        self.retry_after = retry_after


class NotFoundError(APIError):
    """Raised when a resource is not found."""
    pass


# ─── HTTP Client (stub — would use httpx in production) ───

class _HttpClient:
    """Internal HTTP client with retry and error handling."""

    def __init__(self, api_key: str, base_url: str, timeout: int, max_retries: int):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.max_retries = max_retries

    def request(self, method: str, path: str, **kwargs: Any) -> Any:
        # Stub — production implementation uses httpx
        raise NotImplementedError(
            "HTTP client not yet implemented. Install httpx and implement request handling."
        )

    def stream(self, path: str) -> Iterator[str]:
        # Stub — production implementation uses httpx SSE streaming
        raise NotImplementedError(
            "SSE streaming not yet implemented."
        )


# ─── Resource: Agents ──────────────────────────────────────

class AgentsResource:
    """Manage AI agents."""

    def __init__(self, client: _HttpClient):
        self._client = client

    def create(
        self,
        *,
        name: str,
        model: str,
        project_id: str | None = None,
        system_prompt: str | None = None,
        tools: list[str] | None = None,
        memory: dict[str, Any] | None = None,
        guardrails: dict[str, Any] | None = None,
        model_params: dict[str, Any] | None = None,
    ) -> Agent:
        """Create a new agent."""
        body = {"name": name, "model": model}
        if project_id: body["project_id"] = project_id
        if system_prompt: body["system_prompt"] = system_prompt
        if tools: body["tools"] = tools
        if memory: body["memory"] = memory
        if guardrails: body["guardrails"] = guardrails
        if model_params: body["model_params"] = model_params

        data = self._client.request("POST", "/agents", json=body)
        return Agent(**data)

    def get(self, agent_id: str) -> Agent:
        """Get an agent by ID."""
        data = self._client.request("GET", f"/agents/{agent_id}")
        return Agent(**data)

    def list(
        self,
        *,
        cursor: str | None = None,
        limit: int = 20,
        status: AgentStatus | None = None,
        project_id: str | None = None,
    ) -> PaginatedResponse:
        """List agents."""
        params: dict[str, Any] = {"limit": limit}
        if cursor: params["cursor"] = cursor
        if status: params["status"] = status.value
        if project_id: params["project_id"] = project_id

        data = self._client.request("GET", "/agents", params=params)
        return PaginatedResponse(
            data=[Agent(**a) for a in data["data"]],
            has_more=data["has_more"],
            next_cursor=data.get("next_cursor"),
        )

    def update(self, agent_id: str, **kwargs: Any) -> Agent:
        """Update an agent's configuration."""
        data = self._client.request("PATCH", f"/agents/{agent_id}", json=kwargs)
        return Agent(**data)

    def delete(self, agent_id: str) -> None:
        """Delete an agent (soft delete)."""
        self._client.request("DELETE", f"/agents/{agent_id}")


# ─── Resource: Sessions ───────────────────────────────────

class SessionsResource:
    """Run and manage agent sessions."""

    def __init__(self, client: _HttpClient):
        self._client = client

    def create(
        self,
        *,
        agent_id: str,
        input: dict[str, Any],
        metadata: dict[str, Any] | None = None,
    ) -> Session:
        """Start a new agent session."""
        body: dict[str, Any] = {"input": input}
        if metadata: body["metadata"] = metadata
        data = self._client.request("POST", f"/agents/{agent_id}/sessions", json=body)
        return Session(**data)

    def get(self, session_id: str) -> Session:
        """Get a session by ID."""
        data = self._client.request("GET", f"/sessions/{session_id}")
        return Session(**data)

    def list(
        self,
        agent_id: str,
        *,
        cursor: str | None = None,
        limit: int = 20,
        state: SessionState | None = None,
    ) -> PaginatedResponse:
        """List sessions for an agent."""
        params: dict[str, Any] = {"limit": limit}
        if cursor: params["cursor"] = cursor
        if state: params["state"] = state.value

        data = self._client.request("GET", f"/agents/{agent_id}/sessions", params=params)
        return PaginatedResponse(
            data=[Session(**s) for s in data["data"]],
            has_more=data["has_more"],
            next_cursor=data.get("next_cursor"),
        )

    def send_message(self, session_id: str, content: str, metadata: dict[str, Any] | None = None) -> Session:
        """Send a human-in-the-loop message to a waiting session."""
        body: dict[str, Any] = {"content": content}
        if metadata: body["metadata"] = metadata
        data = self._client.request("POST", f"/sessions/{session_id}/messages", json=body)
        return Session(**data)

    def cancel(self, session_id: str) -> Session:
        """Cancel a running session."""
        data = self._client.request("POST", f"/sessions/{session_id}/cancel")
        return Session(**data)

    def steps(self, session_id: str, *, cursor: str | None = None, limit: int = 50) -> PaginatedResponse:
        """Get execution trace for a session."""
        params: dict[str, Any] = {"limit": limit}
        if cursor: params["cursor"] = cursor

        data = self._client.request("GET", f"/sessions/{session_id}/steps", params=params)
        return PaginatedResponse(
            data=[Step(**s) for s in data["data"]],
            has_more=data["has_more"],
            next_cursor=data.get("next_cursor"),
        )

    def run(
        self,
        *,
        agent_id: str,
        input: dict[str, Any],
        metadata: dict[str, Any] | None = None,
        poll_interval: float = 1.0,
        timeout: float = 300.0,
    ) -> Session:
        """
        Run a session synchronously — starts and polls until completion.

        Args:
            agent_id: Agent to run.
            input: Input message and data.
            poll_interval: Seconds between status checks.
            timeout: Maximum seconds to wait.

        Returns:
            Completed session with output.

        Raises:
            KairoxError: If session fails or times out.
        """
        session = self.create(agent_id=agent_id, input=input, metadata=metadata)
        terminal_states = {SessionState.COMPLETED, SessionState.FAILED, SessionState.CANCELLED}
        start = time.monotonic()

        while True:
            current = self.get(session.id)
            if current.state in terminal_states:
                if current.state == SessionState.FAILED:
                    raise KairoxError(f"Session failed: {current.error}")
                return current

            if time.monotonic() - start > timeout:
                self.cancel(session.id)
                raise KairoxError(f"Session timed out after {timeout}s")

            time.sleep(poll_interval)

    def stream(self, session_id: str) -> Iterator[SessionEvent]:
        """Stream real-time execution events via SSE."""
        for data in self._client.stream(f"/sessions/{session_id}/stream"):
            if data == "[DONE]":
                return
            try:
                yield json.loads(data)
            except json.JSONDecodeError:
                continue


# ─── Resource: Memory ──────────────────────────────────────

class MemoryResource:
    """Store and search agent memory."""

    def __init__(self, client: _HttpClient):
        self._client = client

    def create(self, agent_id: str, *, tier: MemoryTier, content: dict[str, Any], **kwargs: Any) -> MemoryEntry:
        """Store a memory entry."""
        body: dict[str, Any] = {"tier": tier.value, "content": content, **kwargs}
        data = self._client.request("POST", f"/agents/{agent_id}/memory", json=body)
        return MemoryEntry(**data)

    def list(self, agent_id: str, *, tier: MemoryTier | None = None, **kwargs: Any) -> PaginatedResponse:
        """Query memory entries."""
        params: dict[str, Any] = {**kwargs}
        if tier: params["tier"] = tier.value
        data = self._client.request("GET", f"/agents/{agent_id}/memory", params=params)
        return PaginatedResponse(
            data=[MemoryEntry(**m) for m in data["data"]],
            has_more=data["has_more"],
            next_cursor=data.get("next_cursor"),
        )

    def search(
        self,
        agent_id: str,
        *,
        query: str,
        tier: MemoryTier | None = None,
        namespace: str | None = None,
        limit: int = 10,
        min_importance: float | None = None,
    ) -> list[MemorySearchResult]:
        """Semantic search over agent memory."""
        body: dict[str, Any] = {"query": query, "limit": limit}
        if tier: body["tier"] = tier.value
        if namespace: body["namespace"] = namespace
        if min_importance is not None: body["min_importance"] = min_importance

        data = self._client.request("POST", f"/agents/{agent_id}/memory/search", json=body)
        return [MemorySearchResult(entry=MemoryEntry(**r["entry"]), score=r["score"]) for r in data["results"]]

    def delete(self, agent_id: str, memory_id: str) -> None:
        """Delete a memory entry."""
        self._client.request("DELETE", f"/agents/{agent_id}/memory/{memory_id}")


# ─── Resource: Tools ───────────────────────────────────────

class ToolsResource:
    """Register and manage tools."""

    def __init__(self, client: _HttpClient):
        self._client = client

    def create(self, *, name: str, input_schema: dict[str, Any], **kwargs: Any) -> Tool:
        """Register a new tool."""
        body: dict[str, Any] = {"name": name, "input_schema": input_schema, **kwargs}
        data = self._client.request("POST", "/tools", json=body)
        return Tool(**data)

    def list(self, *, include_public: bool = True, **kwargs: Any) -> PaginatedResponse:
        """List available tools."""
        params: dict[str, Any] = {"include_public": include_public, **kwargs}
        data = self._client.request("GET", "/tools", params=params)
        return PaginatedResponse(
            data=[Tool(**t) for t in data["data"]],
            has_more=data["has_more"],
            next_cursor=data.get("next_cursor"),
        )


# ─── Resource: Usage ───────────────────────────────────────

class UsageResource:
    """Track token usage and costs."""

    def __init__(self, client: _HttpClient):
        self._client = client

    def get(self, *, start_date: str, end_date: str) -> Usage:
        """Get usage summary."""
        data = self._client.request("GET", "/usage", params={"start_date": start_date, "end_date": end_date})
        return Usage(**data)

    def breakdown(self, *, start_date: str, end_date: str, group_by: str = "agent") -> UsageBreakdown:
        """Get usage breakdown."""
        data = self._client.request(
            "GET", "/usage/breakdown",
            params={"start_date": start_date, "end_date": end_date, "group_by": group_by},
        )
        return UsageBreakdown(**data)


# ─── Main Client ──────────────────────────────────────────

class Kairox:
    """
    Kairox Python SDK client.

    Usage:
        kx = Kairox(api_key="kx_live_...")
        agent = kx.agents.create(name="my-agent", model="anthropic/claude-sonnet-4")
    """

    def __init__(
        self,
        api_key: str,
        *,
        base_url: str = "https://api.kairox.com/v1",
        timeout: int = 30,
        max_retries: int = 3,
    ):
        if not api_key:
            raise KairoxError("API key is required: Kairox(api_key='kx_live_...')")

        self._client = _HttpClient(
            api_key=api_key,
            base_url=base_url,
            timeout=timeout,
            max_retries=max_retries,
        )

        self.agents = AgentsResource(self._client)
        self.sessions = SessionsResource(self._client)
        self.memory = MemoryResource(self._client)
        self.tools = ToolsResource(self._client)
        self.usage = UsageResource(self._client)
