"""Add per-user nullable mvp_usage_limit override to users."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d5e6f7a8b9c0"
down_revision: Union[str, Sequence[str], None] = "c4d5e6f7a8b9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("mvp_usage_limit", sa.Integer(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("users", "mvp_usage_limit")
