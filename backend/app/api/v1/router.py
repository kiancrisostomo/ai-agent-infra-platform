"""V1 API router — aggregates all sub-routers."""

from fastapi import APIRouter

from app.api.v1.agents import router as agents_router
from app.api.v1.auth import router as auth_router
from app.api.v1.memory import router as memory_router
from app.api.v1.runs import router as runs_router
from app.api.v1.tools import router as tools_router

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth_router)
api_router.include_router(agents_router)
api_router.include_router(runs_router)
api_router.include_router(memory_router)
api_router.include_router(tools_router)
