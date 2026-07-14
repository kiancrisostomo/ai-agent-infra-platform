"""Application configuration via pydantic-settings."""

from functools import lru_cache
from typing import Annotated

from pydantic import AnyHttpUrl, BeforeValidator, PostgresDsn, RedisDsn
from pydantic_settings import BaseSettings, SettingsConfigDict


def _parse_cors(v: str | list[str]) -> list[str]:
    """Parse CORS origins from string or list."""
    if isinstance(v, list):
        return v
    import json
    try:
        return json.loads(v)
    except Exception:
        return [origin.strip() for origin in v.split(",") if origin.strip()]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── App ────────────────────────────────────────────────────────
    APP_NAME: str = "Kairox API"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: str = "development"
    LOG_LEVEL: str = "INFO"
    DEBUG: bool = False

    # ── Database ───────────────────────────────────────────────────
    DATABASE_URL: str = "postgresql+asyncpg://kairox:kairox_secret@localhost:5432/kairox"

    # ── Redis ──────────────────────────────────────────────────────
    REDIS_URL: str = "redis://:redis_secret@localhost:6379/0"

    # ── Qdrant ─────────────────────────────────────────────────────
    QDRANT_URL: str = "http://localhost:6333"
    QDRANT_API_KEY: str = ""
    QDRANT_COLLECTION: str = "kairox_memory"
    EMBEDDING_DIM: int = 1536  # text-embedding-3-small

    # ── Security ───────────────────────────────────────────────────
    SECRET_KEY: str = "change-me-to-a-real-secret-key-minimum-32-chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # ── LLM Providers ──────────────────────────────────────────────
    OPENAI_API_KEY: str = ""
    ANTHROPIC_API_KEY: str = ""
    DEFAULT_MODEL: str = "gpt-4o"
    EMBEDDING_MODEL: str = "text-embedding-3-small"

    # ── CORS ───────────────────────────────────────────────────────
    BACKEND_CORS_ORIGINS: Annotated[list[str], BeforeValidator(_parse_cors)] = [
        "http://localhost:3000",
        "http://localhost:8000",
    ]

    # ── Pagination ─────────────────────────────────────────────────
    DEFAULT_PAGE_SIZE: int = 20
    MAX_PAGE_SIZE: int = 100

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"

    @property
    def is_test(self) -> bool:
        return self.ENVIRONMENT == "test"


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()


settings = get_settings()
