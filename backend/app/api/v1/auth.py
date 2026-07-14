"""Auth API routes — register, login, refresh, API keys, /me."""

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DBSession
from app.core.security import (
    create_access_token,
    create_refresh_token,
    generate_api_key,
    verify_password,
    verify_token,
)
from app.models.api_key import ApiKey
from app.schemas.auth import (
    ApiKeyCreate,
    ApiKeyCreatedResponse,
    ApiKeyResponse,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
)
from app.schemas.common import MessageResponse
from app.schemas.user import UserResponse
from app.services.user_service import create_user, get_user_by_email

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest, db: DBSession) -> UserResponse:
    """Register a new user account."""
    from app.schemas.user import UserCreate
    user = await create_user(db, UserCreate(
        email=payload.email,
        password=payload.password,
        full_name=payload.full_name,
    ))
    return UserResponse.model_validate(user)


@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, db: DBSession) -> TokenResponse:
    """Authenticate with email/password and receive JWT tokens."""
    user = await get_user_by_email(db, payload.email)
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive.")

    return TokenResponse(
        access_token=create_access_token(str(user.id)),
        refresh_token=create_refresh_token(str(user.id)),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(payload: RefreshRequest, db: DBSession) -> TokenResponse:
    """Exchange a refresh token for a new access token."""
    try:
        token_payload = verify_token(payload.refresh_token, expected_type="refresh")
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc

    return TokenResponse(
        access_token=create_access_token(token_payload["sub"]),
        refresh_token=create_refresh_token(token_payload["sub"]),
    )


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: CurrentUser) -> UserResponse:
    """Return the currently authenticated user's profile."""
    return UserResponse.model_validate(current_user)


@router.post("/api-keys", response_model=ApiKeyCreatedResponse, status_code=status.HTTP_201_CREATED)
async def create_api_key(
    payload: ApiKeyCreate,
    current_user: CurrentUser,
    db: DBSession,
) -> ApiKeyCreatedResponse:
    """Create a new API key. The plain key is returned once — store it securely."""
    plain_key, key_hash = generate_api_key()

    api_key = ApiKey(
        user_id=current_user.id,
        key_hash=key_hash,
        name=payload.name,
        expires_at=payload.expires_at,
        created_at=datetime.now(tz=timezone.utc),
    )
    db.add(api_key)
    await db.flush()
    await db.refresh(api_key)

    return ApiKeyCreatedResponse(
        id=api_key.id,
        name=api_key.name,
        is_active=api_key.is_active,
        last_used_at=api_key.last_used_at,
        expires_at=api_key.expires_at,
        created_at=api_key.created_at,
        plain_key=plain_key,
    )


@router.get("/api-keys", response_model=list[ApiKeyResponse])
async def list_api_keys(current_user: CurrentUser, db: DBSession) -> list[ApiKeyResponse]:
    """List all API keys for the current user (excludes the plain key)."""
    result = await db.execute(
        select(ApiKey).where(ApiKey.user_id == current_user.id).order_by(ApiKey.created_at.desc())
    )
    keys = result.scalars().all()
    return [ApiKeyResponse.model_validate(k) for k in keys]


@router.delete("/api-keys/{key_id}", response_model=MessageResponse)
async def revoke_api_key(key_id: str, current_user: CurrentUser, db: DBSession) -> MessageResponse:
    """Revoke (deactivate) an API key."""
    import uuid as uuid_mod
    result = await db.execute(
        select(ApiKey).where(
            ApiKey.id == uuid_mod.UUID(key_id),
            ApiKey.user_id == current_user.id,
        )
    )
    api_key = result.scalar_one_or_none()
    if not api_key:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API key not found.")

    api_key.is_active = False
    await db.flush()
    return MessageResponse(message="API key revoked successfully.")
