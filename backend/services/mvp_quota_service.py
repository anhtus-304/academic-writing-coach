"""Internal usage quota for the AcademicAI MVP beta.

Credits and payment are intentionally not part of the MVP runtime. This service
keeps a small per-account usage counter so the team can control the beta safely
without exposing a purchase flow.
"""

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

try:
    from backend.config import settings
    from backend.models.user import User
except ImportError:
    from config import settings
    from models.user import User


MVP_QUOTA_MESSAGE = "Tính năng đang trong beta, liên hệ để được cấp thêm quota."


def effective_quota_limit(user: User) -> int:
    """Return the effective MVP quota limit for a user.

    Uses the per-user ``mvp_usage_limit`` override when set; otherwise falls back
    to ``settings.MVP_USAGE_LIMIT``.
    """
    override = getattr(user, "mvp_usage_limit", None)
    if override is not None:
        return max(0, int(override))
    return max(0, int(settings.MVP_USAGE_LIMIT))


async def consume_mvp_quota(
    db: AsyncSession,
    user: User,
    units: int = 1,
) -> bool:
    """Reserve internal beta usage units for one account.

    The row lock prevents two concurrent requests from reserving the same last
    unit on databases that support ``FOR UPDATE``. SQLite simply ignores it in
    the local development database.
    """
    units = max(1, int(units))
    result = await db.execute(select(User).where(User.id == user.id).with_for_update())
    locked_user = result.scalar_one_or_none() or user
    used = int(locked_user.mvp_usage_count or 0)
    limit = effective_quota_limit(locked_user)
    if limit and used + units > limit:
        return False

    locked_user.mvp_usage_count = used + units
    user.mvp_usage_count = locked_user.mvp_usage_count
    await db.flush()
    return True


def can_consume_mvp_quota(user: User, units: int = 1) -> bool:
    units = max(1, int(units))
    limit = effective_quota_limit(user)
    return not limit or int(user.mvp_usage_count or 0) + units <= limit


def quota_exhausted() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=MVP_QUOTA_MESSAGE,
    )


def quota_snapshot(user: User) -> dict[str, int]:
    return {
        "mvp_usage_count": int(user.mvp_usage_count or 0),
        "mvp_usage_limit": effective_quota_limit(user),
    }
