"""Back-office API in show mode (plan 10.3, 10.4; shapes in api/openapi.yaml).

Show mode: read-only over generated data, and every "action" is a preview or a simulation
that saves nothing. There is no sign-in: this is a portfolio demo of a made-up hotel.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.api.public import Data, Lang
from app.core.errors import ApiProblem
from app.core.i18n import t
from app.core.store import Store, get_store
from app.modules.backoffice import ari, channels, reports, reservations, tape_chart
from seeds.demo import SeedData


def now_dep(store: Store = Depends(get_store)) -> datetime:
    return store.clock.now_utc()


Now = Annotated[datetime, Depends(now_dep)]

admin = APIRouter(prefix="/v1/admin", tags=["admin"])
demo = APIRouter(prefix="/v1/demo", tags=["demo"])


def _range(data: SeedData, start: date | None, end: date | None, default_days: int, max_days: int) -> tuple[date, date]:
    start = start or data.d0
    end = end or start + timedelta(days=default_days)
    if end <= start or (end - start).days > max_days:
        raise ApiProblem(422, "VALIDATION_ERROR", "Invalid date range", f"to must be after from, at most {max_days} days")
    return start, end


def _rt_or_404(data: SeedData, slug: str) -> dict[str, Any]:
    rt = next((r for r in data.room_types if r["slug"] == slug), None)
    if rt is None:
        raise ApiProblem(404, "ROOM_TYPE_NOT_FOUND", "Room type not found")
    return rt


# ---------------------------------------------------------------- dashboard


@admin.get("/dashboard")
def dashboard(data: Data, lang: Lang, now: Now) -> dict[str, Any]:
    d0 = data.d0
    bs = data.ops.bookings
    arrivals = [b for b in bs if reservations.in_view(b, "arrivals", d0)]
    departures = [b for b in bs if reservations.in_view(b, "departures", d0)]
    in_house = [b for b in bs if reservations.in_view(b, "in_house", d0)]
    jobs = channels.visible_jobs(data, now)
    failed = [j for j in jobs if j.status == "failed"]
    pending = [b for b in bs if b.status == "pending"]
    attention: list[dict[str, Any]] = [
        {"kind": "sync_failed", "job": channels.job(j, data, lang)} for j in failed
    ] + [
        {"kind": "sold_out", "room_type": {"slug": s["room_type"]["slug"], "name": t(s["room_type"]["name"], lang)},
         "from": s["from"].isoformat(), "to": s["to"].isoformat()}
        for s in reports.sold_out_ranges(data)
    ]
    if pending:
        attention.append({"kind": "pending_payment", "count": len(pending), "codes": [b.code for b in pending]})
    return {
        "today": d0.isoformat(),
        "now": now.isoformat(),
        "currency": data.hotel["property"]["currency"],
        "kpis": reports.kpis(data),
        "today_lists": {
            "arrivals": [reservations.row(b, data, lang) for b in arrivals],
            "departures": [reservations.row(b, data, lang) for b in departures],
            "in_house": [reservations.row(b, data, lang) for b in in_house],
        },
        "forecast": reports.forecast(data),
        "attention": attention,
        "activity": [
            {"kind": e["kind"], "at": e["at"].isoformat(), "booking": reservations.row(e["booking"], data, lang)}
            for e in reports.recent_activity(data, now)
        ],
    }


# ---------------------------------------------------------------- reservations


@admin.get("/bookings")
def list_bookings(
    data: Data,
    lang: Lang,
    view: Literal["all", "arrivals", "departures", "in_house"] = "all",
    preset: Literal["arriving_week", "pending_payment", "cancelled"] | None = None,
    status: Literal["pending", "confirmed", "in_house", "checked_out", "cancelled", "no_show"] | None = None,
    channel: Literal["direct", "booking_com", "agoda", "expedia", "phone"] | None = None,
    room_type: str | None = Query(None, max_length=64),
    date_from: date | None = Query(None, alias="from"),
    date_to: date | None = Query(None, alias="to"),
    q: str | None = Query(None, max_length=80),
    sort: Literal["check_in", "-check_in", "check_out", "-check_out", "booked_at", "-booked_at", "total", "-total"]
    = "check_in",
    page: int = Query(1, ge=1, le=10_000),
    per_page: int = Query(10, ge=5, le=50),
) -> dict[str, Any]:
    f = reservations.Filters(view=view, preset=preset, status=status, channel=channel, room_type=room_type,
                             date_from=date_from, date_to=date_to, q=q)
    rows = reservations.search(data, f, sort)
    start = (page - 1) * per_page
    return {
        "items": [reservations.row(b, data, lang) for b in rows[start:start + per_page]],
        "total": len(rows),
        "page": page,
        "per_page": per_page,
        **reservations.counts(data),
    }


@admin.get("/bookings/{code}")
def get_booking(code: str, data: Data, lang: Lang) -> dict[str, Any]:
    b = data.ops.by_code.get(code.upper())
    if b is None:
        raise ApiProblem(404, "BOOKING_NOT_FOUND", "Booking not found")
    return reservations.detail(b, data, lang)


# ---------------------------------------------------------------- rates & availability


@admin.get("/ari")
def get_ari(
    data: Data, lang: Lang,
    date_from: date | None = Query(None, alias="from"), date_to: date | None = Query(None, alias="to"),
) -> dict[str, Any]:
    start, end = _range(data, date_from, date_to, 14, ari.MAX_GRID_DAYS)
    if start < data.d0 or end > data.d0 + timedelta(days=data.horizon_days + 1):
        raise ApiProblem(422, "VALIDATION_ERROR", "Dates outside the selling window")
    return {"today": data.d0.isoformat(), **ari.grid(data, start, end, lang)}


class AriPreviewIn(BaseModel):
    """AriBulkEdit in api/openapi.yaml."""

    date_from: date = Field(alias="from")
    date_to: date = Field(alias="to")
    weekdays: list[int] = Field(min_length=1, max_length=7)  # ISO, 1 = Monday
    room_type_slugs: list[str] = Field(min_length=1, max_length=20)
    rate_plan_code: str = "FLEX_BB"
    price_minor: int | None = Field(None, ge=0, le=100_000_000)
    rooms_to_sell: int | None = Field(None, ge=0, le=500)
    min_los: int | None = Field(None, ge=1, le=30)
    cta: bool = False
    stop_sell: bool = False


@admin.post("/ari/preview")
def ari_preview(body: AriPreviewIn, data: Data, lang: Lang) -> dict[str, Any]:
    if body.date_to < body.date_from or (body.date_to - body.date_from).days > 366:
        raise ApiProblem(422, "VALIDATION_ERROR", "Invalid date range")
    if any(w < 1 or w > 7 for w in body.weekdays):
        raise ApiProblem(422, "VALIDATION_ERROR", "Weekdays are 1 (Monday) to 7 (Sunday)")
    if body.rate_plan_code != "FLEX_BB":
        # derived plans follow their parent (ADR-0009); only the parent price is edited
        raise ApiProblem(422, "DERIVED_RATE_PLAN", "Edit the parent rate; derived rates follow it")
    for slug in body.room_type_slugs:
        _rt_or_404(data, slug)
    e = ari.BulkEdit(date_from=body.date_from, date_to=body.date_to,
                     weekdays=sorted({w - 1 for w in body.weekdays}),
                     room_types=list(dict.fromkeys(body.room_type_slugs)), flex_price_minor=body.price_minor,
                     rooms_to_sell=body.rooms_to_sell, min_stay=body.min_los,
                     close_to_arrival=body.cta, stop_sell=body.stop_sell)
    return ari.preview(data, e, lang)


# ---------------------------------------------------------------- tape chart


@admin.get("/tape-chart")
def get_tape_chart(
    data: Data, lang: Lang,
    date_from: date | None = Query(None, alias="from"), date_to: date | None = Query(None, alias="to"),
) -> dict[str, Any]:
    start, end = _range(data, date_from, date_to, 14, tape_chart.MAX_CHART_DAYS)
    return tape_chart.chart(data, start, end, lang)


class RangeIn(BaseModel):
    date_from: date = Field(alias="from")
    date_to: date = Field(alias="to")


@admin.post("/tape-chart/suggest")
def tape_chart_suggest(body: RangeIn, data: Data, lang: Lang) -> dict[str, Any]:
    start, end = _range(data, body.date_from, body.date_to, 14, tape_chart.MAX_CHART_DAYS)
    return {"suggestions": tape_chart.suggest(data, start, end, lang), "saved": False}


# ---------------------------------------------------------------- channels


@admin.get("/channels")
def get_channels(data: Data, now: Now) -> list[dict[str, Any]]:
    return channels.channels(data, now)


@admin.get("/channel/sync-jobs")
def list_sync_jobs(
    data: Data, lang: Lang, now: Now,
    kind: Literal["availability", "rate", "reservation"] | None = None,
    status: Literal["success", "failed"] | None = None,
    page: int = Query(1, ge=1, le=10_000),
    per_page: int = Query(8, ge=5, le=50),
) -> dict[str, Any]:
    jobs = channels.visible_jobs(data, now)
    rows = [j for j in jobs if (kind is None or j.kind == kind) and (status is None or j.status == status)]
    start = (page - 1) * per_page
    return {
        "items": [channels.job(j, data, lang) for j in rows[start:start + per_page]],
        "total": len(rows),
        "page": page,
        "per_page": per_page,
        "counts": {"all": len(jobs), **{k: sum(1 for j in jobs if j.kind == k) for k in channels.KINDS}},
    }


@admin.post("/channel/sync-jobs/{job_id}/retry")
def retry_sync_job(job_id: str, data: Data, now: Now) -> dict[str, Any]:
    j = next((j for j in channels.visible_jobs(data, now) if j.id == job_id), None)
    if j is None:
        raise ApiProblem(404, "SYNC_JOB_NOT_FOUND", "Sync job not found")
    if j.status != "failed":
        raise ApiProblem(409, "SYNC_JOB_NOT_FAILED", "Only a failed job can be retried")
    return channels.simulate_retry(j)


# ---------------------------------------------------------------- demo simulations (10.4)


class OtaBookingIn(BaseModel):
    channel: Literal["booking_com", "agoda", "expedia"]
    room_type: str = Field(max_length=64)
    check_in: date
    check_out: date


@demo.post("/simulate/ota-booking")
def simulate_ota_booking(body: OtaBookingIn, data: Data) -> dict[str, Any]:
    _rt_or_404(data, body.room_type)
    if body.check_out <= body.check_in or (body.check_out - body.check_in).days > 30 or body.check_in < data.d0:
        raise ApiProblem(422, "VALIDATION_ERROR", "Invalid stay dates")
    return channels.simulate_ota_booking(data, body.channel, body.room_type, body.check_in, body.check_out)


class RaceIn(BaseModel):
    attempts: int = Field(50, ge=2, le=50)


@demo.post("/simulate/race")
def simulate_race(body: RaceIn | None = None) -> dict[str, Any]:
    return channels.simulate_race((body or RaceIn()).attempts)

