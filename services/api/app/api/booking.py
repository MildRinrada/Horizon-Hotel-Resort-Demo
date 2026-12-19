"""Booking API of the guest site (plan 10.2; shapes in api/openapi.yaml, rules 10 to 15).

Guests cannot set prices, statuses or totals (OWASP API3): requests carry ids and choices only, and
the engine prices everything again. A booking opens with its code plus email or token (OWASP API1).
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Header, Query
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field

from app.api.public import Data, Lang, _room_type
from app.core.errors import ApiProblem
from app.core.i18n import t
from app.core.store import Store, get_store
from app.modules.booking.engine import MAX_ROOMS, REQUEST_OPTIONS, BookingEngine

router = APIRouter(prefix="/v1", tags=["booking"])
demo = APIRouter(prefix="/v1/demo", tags=["demo"])


def engine_dep(store: Store = Depends(get_store)) -> BookingEngine:
    return store.engine


Engine = Annotated[BookingEngine, Depends(engine_dep)]
IdemKey = Annotated[str | None, Header(alias="Idempotency-Key")]


def _with_room_types(offers: list[dict[str, Any]], data, lang: str) -> list[dict[str, Any]]:
    by_slug = {rt["slug"]: rt for rt in data.room_types}
    return [{**{k: v for k, v in o.items() if k != "room_type_slug"},
             "room_type": _room_type(by_slug[o["room_type_slug"]], data, lang)} for o in offers]


# ---------------------------------------------------------------- search, extras, quotes


@router.get("/availability")
def availability(
    engine: Engine,
    data: Data,
    lang: Lang,
    check_in: date,
    check_out: date,
    adults: Annotated[int, Query(ge=1, le=10)],
    children: Annotated[int, Query(ge=0, le=10)] = 0,
    rooms: Annotated[int, Query(ge=1, le=MAX_ROOMS)] = 1,
) -> dict[str, Any]:
    res = engine.search(check_in, check_out, adults, children, rooms, lang)
    return {**res, "offers": _with_room_types(res["offers"], data, lang)}


@router.get("/extras")
def list_extras(engine: Engine, lang: Lang, offer_id: Annotated[str, Query(max_length=120)]) -> list[dict[str, Any]]:
    return engine.extras(offer_id, lang)


class QuoteIn(BaseModel):
    offer_id: str = Field(max_length=120)
    extras: list[str] = Field(default_factory=list, max_length=10)


def _quote(engine: BookingEngine, q, data, lang: str) -> dict[str, Any]:
    body = engine.quote_json(q, lang)
    body["offer"] = _with_room_types([body["offer"]], data, lang)[0]
    return body


@router.post("/quotes", status_code=201)
def create_quote(body: QuoteIn, engine: Engine, data: Data, lang: Lang) -> dict[str, Any]:
    return _quote(engine, engine.create_quote(body.offer_id, body.extras), data, lang)


# ---------------------------------------------------------------- holds


class HoldIn(BaseModel):
    quote_id: str = Field(max_length=64)


def _hold(engine: BookingEngine, h, data, lang: str) -> dict[str, Any]:
    body = engine.hold_json(h, lang)
    body["quote"] = _quote(engine, h.quote, data, lang)
    return body


@router.post("/holds", status_code=201)
def create_hold(body: HoldIn, engine: Engine, data: Data, lang: Lang, key: IdemKey = None) -> JSONResponse:
    status, out = engine.idempotent(key, "hold", body.model_dump(),
                                    lambda: (201, _hold(engine, engine.create_hold(body.quote_id), data, lang)))
    return JSONResponse(out, status_code=status)


@router.get("/holds/{hold_id}")
def get_hold(hold_id: str, engine: Engine, data: Data, lang: Lang) -> dict[str, Any]:
    return _hold(engine, engine.get_hold(hold_id), data, lang)


@router.delete("/holds/{hold_id}", status_code=204)
def release_hold(hold_id: str, engine: Engine) -> Response:
    engine.release_hold(hold_id)
    return Response(status_code=204)


# ---------------------------------------------------------------- bookings


class GuestIn(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: str = Field(max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    phone: str | None = Field(default=None, max_length=40, pattern=r"^[+0-9 ()-]*$")
    country: str = Field(pattern=r"^[A-Z]{2}$")
    language: str | None = Field(default=None, max_length=8)
    marketing_consent: bool = False


class RequestsIn(BaseModel):
    options: list[Literal[REQUEST_OPTIONS]] = Field(default_factory=list, max_length=len(REQUEST_OPTIONS))  # type: ignore[valid-type]
    note: str | None = Field(default=None, max_length=500)


class BookingIn(BaseModel):
    hold_id: str = Field(max_length=64)
    guest: GuestIn
    special_requests: RequestsIn = Field(default_factory=RequestsIn)
    payment_method: Literal["promptpay", "card"]
    accept_policy: Literal[True]


@router.post("/bookings", status_code=201)
def create_booking(body: BookingIn, engine: Engine, lang: Lang, key: IdemKey = None) -> JSONResponse:
    def run() -> tuple[int, Any]:
        g = body.guest.model_dump()
        g["first_name"], g["last_name"] = g["first_name"].strip(), g["last_name"].strip()
        note = (body.special_requests.note or "").strip() or None
        b = engine.create_booking(body.hold_id, g, list(dict.fromkeys(body.special_requests.options)), note,
                                  body.payment_method)
        return 201, engine.booking_json(b.ops, b, lang, with_token=True)

    status, out = engine.idempotent(key, "booking", body.model_dump(), run)
    return JSONResponse(out, status_code=status)


@router.get("/bookings/{code}")
def get_booking(
    code: str,
    engine: Engine,
    lang: Lang,
    email: Annotated[str | None, Query(max_length=254)] = None,
    token: Annotated[str | None, Query(max_length=64)] = None,
) -> dict[str, Any]:
    ops, web, by_email = engine.authorize(code, email=email, token=token)
    return engine.booking_json(ops, web, lang, with_token=by_email)


@router.get("/bookings/{code}/cancellation-quote")
def cancellation_quote(code: str, engine: Engine, token: Annotated[str, Query(max_length=64)]) -> dict[str, Any]:
    return engine.cancellation_quote(code, token)


class TokenIn(BaseModel):
    token: str = Field(max_length=64)


@router.post("/bookings/{code}/cancel")
def cancel_booking(code: str, body: TokenIn, engine: Engine, lang: Lang, key: IdemKey = None) -> JSONResponse:
    def run() -> tuple[int, Any]:
        ops, web = engine.cancel(code, body.token)
        return 200, engine.booking_json(ops, web, lang)

    status, out = engine.idempotent(key, f"cancel:{code.upper()}", body.model_dump(), run)
    return JSONResponse(out, status_code=status)


# ---------------------------------------------------------------- test-mode payment (demo only)


class PaymentIn(BaseModel):
    token: str = Field(max_length=64)
    outcome: Literal["succeeded", "failed"]


@demo.post("/payments/{code}")
def simulate_payment(code: str, body: PaymentIn, engine: Engine, lang: Lang, key: IdemKey = None) -> JSONResponse:
    def run() -> tuple[int, Any]:
        b = engine.simulate_payment(code.upper(), body.token, body.outcome)
        return 200, engine.booking_json(b.ops, b, lang)

    status, out = engine.idempotent(key, f"pay:{code.upper()}", body.model_dump(), run)
    return JSONResponse(out, status_code=status)


GUIDE_ADULTS = 2
GUIDE_NIGHTS = 3
GUIDE_FROM_DAY, GUIDE_TO_DAY = 21, 50  # look for a calm stretch past the seeded busy weeks


@demo.get("/guide")
def demo_guide(engine: Engine, data: Data, lang: Lang) -> dict[str, Any]:
    """What a visitor can try (20.4 scenes). Every value is read from today's seed, nothing is invented."""
    d0, ops = data.d0, data.ops
    total = len(data.room_types)
    try_ci = d0 + timedelta(days=GUIDE_FROM_DAY)
    for offset in range(GUIDE_FROM_DAY, GUIDE_TO_DAY + 1):
        ci = d0 + timedelta(days=offset)
        found = engine.search(ci, ci + timedelta(days=GUIDE_NIGHTS), GUIDE_ADULTS, 0, 1, lang)
        if not found["unavailable"] and len({o["room_type_slug"] for o in found["offers"]}) == total:
            try_ci = ci
            break
    if ops.sold_out is None or ops.sample_code not in ops.by_code:
        raise ApiProblem(404, "NOT_FOUND", "Not found")
    slug, so_ci, so_co = ops.sold_out
    rt = next(r for r in data.room_types if r["slug"] == slug)
    sample = ops.by_code[ops.sample_code]
    return {
        "today": d0.isoformat(),
        "try_stay": {"check_in": try_ci.isoformat(), "check_out": (try_ci + timedelta(days=GUIDE_NIGHTS)).isoformat(),
                     "adults": GUIDE_ADULTS},
        "sold_out": {"room_type": {"slug": slug, "name": t(rt["name"], lang)}, "check_in": so_ci.isoformat(),
                     "check_out": so_co.isoformat(), "adults": GUIDE_ADULTS},
        "sample_booking": {"code": sample.code, "email": sample.email},
    }
