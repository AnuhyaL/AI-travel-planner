"""Collects every route module into one router mounted at /api."""

from fastapi import APIRouter

from app.api.routes import auth, health, places, planning, trips, users

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, tags=["auth"])
api_router.include_router(users.router, tags=["users"])
api_router.include_router(trips.router, tags=["trips"])
api_router.include_router(planning.router, tags=["planning"])
api_router.include_router(places.router, tags=["places"])
