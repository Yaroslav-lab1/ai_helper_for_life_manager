from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from backend.api.deps import CurrentUser, DbSession
from backend.models.entities import ManualHealth
from backend.services.time import utc_now

router = APIRouter(prefix="/manual-health", tags=["Manual health"])
Axis = Literal["Сон", "Движение", "Тренировки", "Восстановление", "Питание", "Вода", "Спокойствие", "Самочувствие"]


class HealthScore(BaseModel):
    axis: Axis
    score: int = Field(ge=1, le=10)


@router.get("")
def read_scores(user: CurrentUser, db: DbSession):
    rows = db.scalars(select(ManualHealth).where(ManualHealth.user_id == user.id)).all()
    if not rows:
        return None
    return {"v": {row.axis: row.score for row in rows}, "ts": max(row.updated_at for row in rows)}


@router.put("")
def save_score(payload: HealthScore, user: CurrentUser, db: DbSession):
    insert = sqlite_insert if db.get_bind().dialect.name == "sqlite" else pg_insert
    values = {"score": payload.score, "updated_at": utc_now()}
    statement = insert(ManualHealth).values(user_id=user.id, axis=payload.axis, **values)
    db.execute(statement.on_conflict_do_update(index_elements=["user_id", "axis"], set_=values))
    db.commit()
    return read_scores(user, db)
