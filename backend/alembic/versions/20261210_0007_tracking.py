"""Sparse balance assessments, manual health, task moves and calendar exceptions."""
from alembic import op
import sqlalchemy as sa

revision = "20261210_0007"
down_revision = "20261209_0006"
branch_labels = None
depends_on = None

axes = ("health", "career", "finance", "relationships", "growth", "recreation", "environment", "contribution")


def upgrade():
    with op.batch_alter_table("balance_assessments") as batch:
        for axis in axes:
            batch.alter_column(axis, existing_type=sa.Integer(), nullable=True)
    op.create_table("manual_health",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("axis", sa.String(32), primary_key=True),
        sa.Column("score", sa.Integer(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False))
    op.create_table("task_reschedules",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("task_id", sa.Integer(), sa.ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True),
        sa.Column("old_due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("new_due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("changed_at", sa.DateTime(timezone=True), nullable=False))
    op.create_table("event_time_overrides",
        sa.Column("event_id", sa.Integer(), sa.ForeignKey("events.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("original_start", sa.DateTime(timezone=True), primary_key=True),
        sa.Column("start_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_at", sa.DateTime(timezone=True), nullable=False))


def downgrade():
    # An older schema cannot represent a missing score. Never invent or discard user data.
    missing = " OR ".join(f"{axis} IS NULL" for axis in axes)
    if op.get_bind().execute(sa.text(f"SELECT count(*) FROM balance_assessments WHERE {missing}")).scalar():
        raise RuntimeError("Partial balance assessments must be backed up and removed before downgrade")
    with op.batch_alter_table("balance_assessments") as batch:
        for axis in axes:
            batch.alter_column(axis, existing_type=sa.Integer(), nullable=False)
    for table in ("event_time_overrides", "task_reschedules", "manual_health"):
        op.drop_table(table)
