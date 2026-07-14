"""Async Redis client and FastAPI dependency."""

from collections.abc import AsyncGenerator
from typing import Optional

import redis.asyncio as aioredis

from app.core.config import settings

# Module-level client — initialized in lifespan
_redis_client: Optional[aioredis.Redis] = None  # type: ignore[type-arg]


async def init_redis() -> None:
    """Initialize the Redis connection pool. Called in app lifespan."""
    global _redis_client
    _redis_client = aioredis.from_url(
        settings.REDIS_URL,
        encoding="utf-8",
        decode_responses=True,
        max_connections=20,
    )
    # Verify connection
    await _redis_client.ping()


async def close_redis() -> None:
    """Close the Redis connection pool. Called in app lifespan teardown."""
    global _redis_client
    if _redis_client:
        await _redis_client.aclose()
        _redis_client = None


def get_redis_client() -> aioredis.Redis:  # type: ignore[type-arg]
    """Return the module-level Redis client (not a dependency)."""
    if _redis_client is None:
        raise RuntimeError("Redis client not initialized. Call init_redis() first.")
    return _redis_client


async def get_redis() -> AsyncGenerator[aioredis.Redis, None]:  # type: ignore[type-arg]
    """FastAPI dependency — yields the Redis client."""
    client = get_redis_client()
    try:
        yield client
    finally:
        pass  # Connection is pooled; do not close here
