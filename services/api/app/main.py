"""FastAPI entry point. Run: uvicorn app.main:app --reload --port 8100 (from services/api)."""

from __future__ import annotations

import os

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware

from app.api import admin, booking, public
from app.core.errors import ApiProblem, api_problem_handler, validation_handler

app = FastAPI(title="Horizon Hotel & Resort Demo API", version="1.0.0-demo", docs_url="/docs", openapi_url="/openapi.json")
app.add_exception_handler(ApiProblem, api_problem_handler)  # type: ignore[arg-type]
app.add_exception_handler(RequestValidationError, validation_handler)  # type: ignore[arg-type]
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o for o in os.environ.get("CORS_ORIGINS", "http://localhost:3200").split(",") if o],
    allow_methods=["GET"],
    allow_headers=["Accept-Language"],
)
app.include_router(public.router)
app.include_router(booking.router)
app.include_router(booking.demo)
app.include_router(admin.admin)
app.include_router(admin.demo)


@app.get("/healthz", include_in_schema=False)
def healthz() -> dict[str, str]:
    return {"status": "ok"}
