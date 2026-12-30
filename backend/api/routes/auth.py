from fastapi import APIRouter, Depends, HTTPException, status, Response
from fastapi.responses import RedirectResponse, JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
try:
    from backend.database import get_db
    from backend.security import create_access_token
    from backend.models.user import User
    from backend.services.auth_service import GoogleAuthService
    from backend.api.dependencies import get_current_user
    from backend.config import settings
    from backend.schemas.user_schemas import UserProfileUpdate, UserProfileFull
    from backend.services.mvp_quota_service import effective_quota_limit
except ImportError:
    from database import get_db
    from security import create_access_token
    from models.user import User
    from services.auth_service import GoogleAuthService
    from api.dependencies import get_current_user
    from config import settings
    from schemas.user_schemas import UserProfileUpdate, UserProfileFull
    from services.mvp_quota_service import effective_quota_limit

import uuid, secrets

router = APIRouter(prefix="/auth", tags=["auth"])
google_auth_service = GoogleAuthService()

class DevLoginRequest(BaseModel):
    email: str = "demo@student.edu.vn"
    name: str = "Thúy Vi"

@router.get("/google/login")
async def google_login():
    state = secrets.token_urlsafe(16)
    auth_url = google_auth_service.get_authorization_url(state)
    return RedirectResponse(auth_url)

@router.get("/google/callback")
async def google_callback(code: str, db: AsyncSession = Depends(get_db)):
    try:
        token_data = await google_auth_service.fetch_token(code)
        user_info = await google_auth_service.get_user_info(token_data["access_token"])
    except Exception:
        raise HTTPException(status_code=400, detail="Google authentication failed")

    google_id = user_info.get("sub")
    email = user_info.get("email")
    name = user_info.get("name")
    picture = user_info.get("picture")

    if not email:
        raise HTTPException(status_code=400, detail="Email not found")

    result = await db.execute(
        select(User).where((User.google_id == google_id) | (User.email == email))
    )
    user = result.scalar_one_or_none()

    if not user:
        user = User(
            id=str(uuid.uuid4()),
            email=email,
            display_name=name,
            google_id=google_id,
            avatar_url=picture,
            credit_balance=0
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
    else:
        if not user.google_id:
            user.google_id = google_id
        user.avatar_url = picture
        user.display_name = name
        await db.commit()
        await db.refresh(user)

    access_token = create_access_token(data={"sub": user.id, "email": user.email})
    frontend_url = "http://localhost:3000"
    if settings.BACKEND_CORS_ORIGINS:
        frontend_url = str(settings.BACKEND_CORS_ORIGINS[0]).rstrip("/")

    # Redirect to Frontend dashboard without exposing token on URL
    response = RedirectResponse(url=f"{frontend_url}/dashboard", status_code=status.HTTP_302_FOUND)
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=False,  # Set to True when HTTPS is enabled
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/"
    )
    return response

@router.post("/dev-login")
async def dev_login(data: DevLoginRequest = DevLoginRequest(), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(User).where(User.email == data.email)
    )
    user = result.scalar_one_or_none()

    if not user:
        user = User(
            id=str(uuid.uuid4()),
            email=data.email,
            display_name=data.name,
            avatar_url="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100",
            credit_balance=0
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
    elif data.name and user.display_name != data.name:
        # Keep the local identity fresh on every dev login (same behaviour as the
        # Google callback, which refreshes ``display_name`` for existing users).
        user.display_name = data.name
        await db.commit()
        await db.refresh(user)

    access_token = create_access_token(data={"sub": user.id, "email": user.email})
    response_content = {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email,
            "name": user.display_name,
            "avatar_url": user.avatar_url,
            "credits": 0,
            "mvp_usage_count": user.mvp_usage_count or 0,
            "mvp_usage_limit": effective_quota_limit(user),
        }
    }
    response = JSONResponse(content=response_content)
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=False,
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/"
    )
    return response

@router.post("/logout")
async def logout():
    response = JSONResponse(content={"message": "Đăng xuất thành công"})
    response.delete_cookie(key="access_token", path="/")
    return response

@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "email": current_user.email,
        "name": current_user.display_name,
        "display_name": current_user.display_name,
        "avatar_url": current_user.avatar_url,
        "phone": current_user.phone,
        "university": current_user.university,
        "faculty": current_user.faculty,
        "student_id": current_user.student_id,
        "bio": current_user.bio,
        "credits": 0,
        "credit_balance": 0,
        "mvp_usage_count": current_user.mvp_usage_count or 0,
        "mvp_usage_limit": effective_quota_limit(current_user),
        "created_at": current_user.created_at.isoformat() if current_user.created_at else None,
    }

@router.get("/me/full", response_model=UserProfileFull)
async def get_me_full(current_user: User = Depends(get_current_user)):
    return UserProfileFull(
        id=current_user.id,
        email=current_user.email,
        name=current_user.display_name,
        display_name=current_user.display_name,
        avatar_url=current_user.avatar_url,
        phone=current_user.phone,
        university=current_user.university,
        faculty=current_user.faculty,
        student_id=current_user.student_id,
        bio=current_user.bio,
        credit_balance=0,
        mvp_usage_count=current_user.mvp_usage_count or 0,
        mvp_usage_limit=effective_quota_limit(current_user),
        created_at=current_user.created_at.isoformat() if current_user.created_at else None,
    )

@router.put("/me")
async def update_profile(
    data: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if data.display_name is not None:
        current_user.display_name = data.display_name
    if data.phone is not None:
        current_user.phone = data.phone
    if data.university is not None:
        current_user.university = data.university
    if data.faculty is not None:
        current_user.faculty = data.faculty
    if data.student_id is not None:
        current_user.student_id = data.student_id
    if data.bio is not None:
        current_user.bio = data.bio

    await db.commit()
    await db.refresh(current_user)

    return {
        "id": current_user.id,
        "email": current_user.email,
        "name": current_user.display_name,
        "display_name": current_user.display_name,
        "avatar_url": current_user.avatar_url,
        "phone": current_user.phone,
        "university": current_user.university,
        "faculty": current_user.faculty,
        "student_id": current_user.student_id,
        "bio": current_user.bio,
        "credits": 0,
        "credit_balance": 0,
        "mvp_usage_count": current_user.mvp_usage_count or 0,
        "mvp_usage_limit": effective_quota_limit(current_user),
        "created_at": current_user.created_at.isoformat() if current_user.created_at else None,
        "message": "Cập nhật thông tin thành công"
    }

@router.delete("/me")
async def delete_account(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    await db.delete(current_user)
    await db.commit()
    response = JSONResponse(content={"message": "Tài khoản đã được xóa"})
    response.delete_cookie(key="access_token", path="/")
    return response
