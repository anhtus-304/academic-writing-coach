"""add user profile fields

Revision ID: e9b2c3d4e5f6
Revises: c8e1f2a3b4c5, f3a91c2d7b64
Create Date: 2026-10-02 14:35:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e9b2c3d4e5f6'
down_revision: Union[str, Sequence[str], None] = ('c8e1f2a3b4c5', 'f3a91c2d7b64')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add new profile fields to users table if they don't exist
    for col_name in ['phone', 'university', 'faculty', 'student_id', 'bio']:
        op.execute(sa.text(f"ALTER TABLE users ADD COLUMN IF NOT EXISTS {col_name} VARCHAR;"))


def downgrade() -> None:
    for col_name in ['phone', 'university', 'faculty', 'student_id', 'bio']:
        op.drop_column('users', col_name)
