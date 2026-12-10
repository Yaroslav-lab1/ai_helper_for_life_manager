from fastapi import APIRouter

from backend.api import account, ai, auth, events, goals, habits, insights, notifications, settings, tasks
from backend.api.manual_health import router as manual_health_router
from backend.api.focus import router as focus_router
from backend.billing import api as billing

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(account.router)
api_router.include_router(events.router)
api_router.include_router(focus_router)
api_router.include_router(manual_health_router)
api_router.include_router(tasks.router)
api_router.include_router(goals.router)
api_router.include_router(habits.router)
api_router.include_router(insights.router)
api_router.include_router(settings.router)
api_router.include_router(ai.router)
api_router.include_router(notifications.router)
api_router.include_router(billing.router)
