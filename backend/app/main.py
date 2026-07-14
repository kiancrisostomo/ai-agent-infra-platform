"""Kairox FastAPI application entry point."""

import logging
import uuid
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.database import engine
from app.core.exceptions import KairoxError
from app.core.redis import close_redis, init_redis
from app.services.memory_service import ensure_qdrant_collection
from app.services.tool_service import seed_builtin_tools

logging.basicConfig(level=settings.LOG_LEVEL.upper())
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan — startup and shutdown logic."""
    logger.info("🚀 Starting Kairox API...")

    # Initialize Redis connection pool
    await init_redis()
    logger.info("✅ Redis connected")

    # Initialize Qdrant collection
    try:
        await ensure_qdrant_collection()
        logger.info("✅ Qdrant collection ready")
    except Exception as e:
        logger.warning(f"⚠️  Qdrant unavailable: {e}. Memory embedding disabled.")

    # Seed built-in tools
    from app.core.database import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        try:
            await seed_builtin_tools(db)
            await db.commit()
            logger.info("✅ Built-in tools seeded")
        except Exception as e:
            await db.rollback()
            logger.warning(f"⚠️  Tool seeding failed: {e}")

    logger.info("🎯 Kairox API is ready")
    yield

    # Shutdown
    await close_redis()
    await engine.dispose()
    logger.info("👋 Kairox API shut down")


# ── Application factory ───────────────────────────────────────────
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "Kairox — AI Agent Infrastructure Platform. "
        "The standard backend for autonomous AI agents."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Request ID middleware ─────────────────────────────────────────
@app.middleware("http")
async def add_request_id(request: Request, call_next):
    request_id = str(uuid.uuid4())
    request.state.request_id = request_id
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    return response


# ── Global exception handlers ─────────────────────────────────────
@app.exception_handler(KairoxError)
async def kairox_error_handler(request: Request, exc: KairoxError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail, "request_id": getattr(request.state, "request_id", None)},
    )


@app.exception_handler(Exception)
async def generic_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception(f"Unhandled error on {request.method} {request.url}: {exc}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected error occurred.", "request_id": getattr(request.state, "request_id", None)},
    )


# ── Health check ─────────────────────────────────────────────────
@app.get("/health", tags=["Health"], include_in_schema=False)
async def health_check() -> dict[str, Any]:
    return {
        "status": "healthy",
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
    }


# ── Routes ───────────────────────────────────────────────────────
app.include_router(api_router)
