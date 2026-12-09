"""Link goals to work items and record completed focus sessions."""
from alembic import op
import sqlalchemy as sa

revision = "20261209_0006"
down_revision = "20260820_0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    for table in ("tasks", "habits"):
        with op.batch_alter_table(table) as batch:
            batch.add_column(sa.Column("goal_id", sa.Integer(), nullable=True))
            batch.create_foreign_key(f"fk_{table}_goal", "goals", ["goal_id"], ["id"], ondelete="SET NULL")
    op.create_table(
        "focus_sessions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("session_key", sa.String(36), nullable=False),
        sa.Column("session_date", sa.Date(), nullable=False),
        sa.Column("minutes", sa.Integer(), nullable=False),
        sa.Column("task_id", sa.Integer(), sa.ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True),
        sa.UniqueConstraint("user_id", "session_key", name="uq_focus_session_key"),
    )
    op.create_index("ix_focus_sessions_user_id", "focus_sessions", ["user_id"])


def downgrade() -> None:
    op.drop_table("focus_sessions")
    for table in ("tasks", "habits"):
        with op.batch_alter_table(table) as batch:
            batch.drop_constraint(f"fk_{table}_goal", type_="foreignkey")
            batch.drop_column("goal_id")
