"""RFC 9457 Problem Details with a machine-readable `code` (plan 10.1)."""

from __future__ import annotations

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class ApiProblem(Exception):
    def __init__(self, status: int, code: str, title: str, detail: str | None = None) -> None:
        super().__init__(title)
        self.status, self.code, self.title, self.detail = status, code, title, detail


def _problem(status: int, code: str, title: str, detail: str | None, instance: str) -> JSONResponse:
    body = {"type": f"https://errors.example/{code.lower()}", "title": title, "status": status, "code": code,
            "instance": instance}
    if detail:
        body["detail"] = detail
    return JSONResponse(body, status_code=status, media_type="application/problem+json")


async def api_problem_handler(request: Request, exc: ApiProblem) -> JSONResponse:
    return _problem(exc.status, exc.code, exc.title, exc.detail, request.url.path)


async def validation_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0] if exc.errors() else {}
    loc = ".".join(str(p) for p in first.get("loc", []))
    return _problem(422, "VALIDATION_ERROR", "Invalid request", f"{loc}: {first.get('msg', '')}", request.url.path)
