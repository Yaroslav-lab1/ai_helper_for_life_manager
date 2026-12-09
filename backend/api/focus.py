from datetime import date
from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from backend.api.deps import CurrentUser, DbSession
from backend.api.tasks import owned_task
from backend.models.entities import FocusSession
from backend.schemas.common import ORMModel
from backend.services.time import today_for

router = APIRouter(prefix="/focus-sessions", tags=["Productivity"])


class FocusCreate(BaseModel):
    session_key: UUID
    minutes: int = Field(ge=1, le=1440)
    task_id: int | None = None


class FocusResponse(ORMModel):
    session_date: date
    minutes: int
    task_id: int | None


@router.get("", response_model=list[FocusResponse])
def list_sessions(user: CurrentUser, db: DbSession):
    return db.scalars(select(FocusSession).where(FocusSession.user_id == user.id).order_by(FocusSession.id)).all()


@router.post("", response_model=FocusResponse)
def finish_session(payload: FocusCreate, user: CurrentUser, db: DbSession):
    query = select(FocusSession).where(FocusSession.user_id == user.id, FocusSession.session_key == str(payload.session_key))
    existing = db.scalar(query)
    if existing is not None:
        return existing
    if payload.task_id is not None:
        owned_task(db, user.id, payload.task_id)
    session = FocusSession(user_id=user.id, session_key=str(payload.session_key), minutes=payload.minutes,
                           task_id=payload.task_id, session_date=today_for(user.timezone))
    db.add(session)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = db.scalar(query)
        if existing is None:
            raise
        return existing
    db.refresh(session)
    return session
