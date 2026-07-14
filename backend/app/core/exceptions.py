"""Custom application exceptions with HTTP status codes."""

from fastapi import HTTPException, status


class KairoxError(Exception):
    """Base application error."""
    status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR
    detail: str = "An unexpected error occurred"

    def __init__(self, detail: str | None = None) -> None:
        self.detail = detail or self.__class__.detail
        super().__init__(self.detail)

    def to_http_exception(self) -> HTTPException:
        return HTTPException(status_code=self.status_code, detail=self.detail)


class NotFoundError(KairoxError):
    """Resource not found — 404."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Resource not found"


class UnauthorizedError(KairoxError):
    """Authentication required — 401."""
    status_code = status.HTTP_401_UNAUTHORIZED
    detail = "Authentication required"


class ForbiddenError(KairoxError):
    """Insufficient permissions — 403."""
    status_code = status.HTTP_403_FORBIDDEN
    detail = "You do not have permission to perform this action"


class ConflictError(KairoxError):
    """Resource conflict — 409."""
    status_code = status.HTTP_409_CONFLICT
    detail = "Resource already exists"


class ValidationError(KairoxError):
    """Input validation error — 422."""
    status_code = status.HTTP_422_UNPROCESSABLE_ENTITY
    detail = "Validation error"


class ServiceUnavailableError(KairoxError):
    """External service unavailable — 503."""
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    detail = "Service temporarily unavailable"
