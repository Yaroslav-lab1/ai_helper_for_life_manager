from datetime import datetime, timedelta

from fastapi import APIRouter, HTTPException, Response, status
from sqlalchemy import delete, select
from pydantic import BaseModel

from backend.api.deps import CurrentUser, DbSession
from backend.models.entities import EventTimeOverride
from backend.models import Event
from backend.schemas.events import EventCreate, EventResponse, EventUpdate
from backend.services.recurrence import events_for_range, expand_event
from backend.services.time import to_utc

router = APIRouter(prefix="/events", tags=["Calendar"])


def owned_event(db: DbSession, user_id: int, event_id: int, *, lock: bool = False) -> Event:
    query = select(Event).where(Event.id == event_id, Event.user_id == user_id)
    event = db.scalar(query.with_for_update() if lock else query)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


@router.get("", response_model=list[EventResponse])
def list_events(user: CurrentUser, db: DbSession, start: datetime | None = None, end: datetime | None = None):
    if start is not None and end is not None:
        range_start = to_utc(start, user.timezone)
        range_end = to_utc(end, user.timezone)
        if range_end <= range_start:
            raise HTTPException(status_code=422, detail="end must be later than start")
        if range_end - range_start > timedelta(days=366):
            raise HTTPException(status_code=422, detail="Calendar range cannot exceed 366 days")
        return events_for_range(db, user.id, range_start, range_end, user.timezone)
    query = select(Event).where(Event.user_id == user.id)
    if start:
        query = query.where(Event.end_at >= to_utc(start, user.timezone))
    if end:
        query = query.where(Event.start_at <= to_utc(end, user.timezone))
    return db.scalars(query.order_by(Event.start_at)).all()


@router.get("/{event_id}", response_model=EventResponse)
def get_event(event_id: int, user: CurrentUser, db: DbSession):
    """Return the anchor for editing the whole series."""
    return owned_event(db, user.id, event_id)


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(payload: EventCreate, user: CurrentUser, db: DbSession):
    values = payload.model_dump()
    values["start_at"] = to_utc(values["start_at"], user.timezone)
    values["end_at"] = to_utc(values["end_at"], user.timezone)
    event = Event(user_id=user.id, **values)
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.patch("/{event_id}", response_model=EventResponse)
def update_event(event_id: int, payload: EventUpdate, user: CurrentUser, db: DbSession, reset_times: bool = False):
    event = owned_event(db, user.id, event_id, lock=True)
    values = payload.model_dump(exclude_unset=True)
    for key in ("start_at", "end_at"):
        if key in values and values[key] is not None:
            values[key] = to_utc(values[key], user.timezone)
    start = values.get("start_at", event.start_at)
    end = values.get("end_at", event.end_at)
    if start is None or end is None or end <= start:
        raise HTTPException(status_code=422, detail="end_at must be later than start_at")
    if reset_times or any(key in values and values[key] != getattr(event, key) for key in ("start_at", "end_at", "recurrence_rule")):
        db.execute(delete(EventTimeOverride).where(EventTimeOverride.event_id == event.id))
    for key, value in values.items():
        setattr(event, key, value)
    db.commit()
    db.refresh(event)
    return event


class OccurrenceTime(BaseModel):
    original_start: datetime
    start_at: datetime
    end_at: datetime


@router.put("/{event_id}/occurrence", status_code=204)
def set_occurrence_time(event_id: int, payload: OccurrenceTime, user: CurrentUser, db: DbSession):
    event = owned_event(db, user.id, event_id, lock=True)
    original, start, end = [to_utc(value, user.timezone) for value in
                            (payload.original_start, payload.start_at, payload.end_at)]
    if end <= start:
        raise HTTPException(422, "end_at must be later than start_at")
    matches = expand_event(event, original, original + timedelta(microseconds=1), user.timezone)
    if not event.recurrence_rule or not any(item.start_at == original for item in matches):
        raise HTTPException(404, "Occurrence not found")
    row = db.get(EventTimeOverride, (event.id, original))
    if row is None:
        row = EventTimeOverride(event_id=event.id, original_start=original)
        db.add(row)
    row.start_at, row.end_at = start, end
    db.commit()
    return Response(status_code=204)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(event_id: int, user: CurrentUser, db: DbSession):
    db.delete(owned_event(db, user.id, event_id))
    db.commit()
    return Response(status_code=204)
