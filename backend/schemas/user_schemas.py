from pydantic import BaseModel
from typing import Optional

class UserResponse(BaseModel):
    id: str
    email: str
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    credit_balance: int
    mvp_usage_count: int = 0
    mvp_usage_limit: int = 50

class UserProfileUpdate(BaseModel):
    display_name: Optional[str] = None
    phone: Optional[str] = None
    university: Optional[str] = None
    faculty: Optional[str] = None
    student_id: Optional[str] = None
    bio: Optional[str] = None

class UserProfileFull(BaseModel):
    id: str
    email: str
    name: Optional[str] = None
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    phone: Optional[str] = None
    university: Optional[str] = None
    faculty: Optional[str] = None
    student_id: Optional[str] = None
    bio: Optional[str] = None
    credit_balance: int = 0
    mvp_usage_count: int = 0
    mvp_usage_limit: int = 50
    created_at: Optional[str] = None
