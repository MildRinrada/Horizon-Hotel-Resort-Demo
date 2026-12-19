"""Reservation list, filters and detail (plan 7.6 "การจอง", 20.3 [D-ADMIN-RES])."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from app.core.i18n import t
from app.modules.pricing.domain import FlexiblePolicy, cancellation_timeline, price_items
from seeds.demo import SeedData
from seeds.operations import CHANNELS, SPECIAL_REQUESTS, Booking

VIEWS = ("all", "arrivals", "departures", "in_house")
PRESETS = ("arriving_week", "pending_payment", "cancelled")
STATUSES = ("pending", "confirmed", "in_house", "checked_out", "cancelled", "no_show")
CHANNEL_NAMES = {c["key"]: c["name"] for c in CHANNELS}


@dataclass
class Filters:
    view: str = "all"
    preset: str | None = None
    status: str | None = None
    channel: str | None = None
    room_type: str | None = None
    date_from: date | None = None  # stays touching [from, to]
    date_to: date | None = None
    q: str | None = None


def _active(b: Booking) -> bool:
    return b.status not in ("cancelled", "no_show")


def in_view(b: Booking, view: str, d0: date) -> bool:
    if view == "arrivals":
        return b.check_in == d0 and _active(b)
    if view == "departures":
        return b.check_out == d0 and _active(b)
    if view == "in_house":
        return b.status == "in_house"
    return True


def in_preset(b: Booking, preset: str, d0: date) -> bool:
    if preset == "arriving_week":
        return d0 <= b.check_in < d0 + timedelta(days=7) and _active(b)
    if preset == "pending_payment":
        return b.status == "pending"
    if preset == "cancelled":
        return b.status == "cancelled"
    return True


def matches(b: Booking, f: Filters, d0: date) -> bool:
    if not in_view(b, f.view, d0):
        return False
    if f.preset and not in_preset(b, f.preset, d0):
        return False
    if f.status and b.status != f.status:
        return False
    if f.channel and b.channel != f.channel:
        return False
    if f.room_type and b.room_type != f.room_type:
        return False
    if f.date_from and b.check_out <= f.date_from:
        return False
    if f.date_to and b.check_in > f.date_to:
        return False
    if f.q:
        needle = f.q.strip().lower()
        hay = f"{b.code} {b.first_name} {b.last_name} {b.email}".lower()
        if needle not in hay:
            return False
    return True


def search(data: SeedData, f: Filters, sort: str) -> list[Booking]:
    rows = [b for b in data.ops.bookings if matches(b, f, data.d0)]
    key, reverse = sort.lstrip("-"), sort.startswith("-")
    getters = {
        "check_in": lambda b: (b.check_in, b.code),
        "check_out": lambda b: (b.check_out, b.code),
        "booked_at": lambda b: (b.booked_at, b.code),
        "total": lambda b: (b.total, b.code),
    }
    rows.sort(key=getters.get(key, getters["check_in"]), reverse=reverse)
    return rows


def counts(data: SeedData) -> dict[str, dict[str, int]]:
    d0 = data.d0
    bs = data.ops.bookings
    return {
        "views": {v: sum(1 for b in bs if in_view(b, v, d0)) for v in VIEWS},
        "presets": {p: sum(1 for b in bs if in_preset(b, p, d0)) for p in PRESETS},
    }


# ---------------------------------------------------------------- serialisation


def _room_type(data: SeedData, slug: str, lang: str) -> dict[str, str]:
    rt = next(r for r in data.room_types if r["slug"] == slug)
    return {"slug": slug, "name": t(rt["name"], lang)}


def row(b: Booking, data: SeedData, lang: str) -> dict[str, Any]:
    currency = data.hotel["property"]["currency"]
    return {
        "code": b.code,
        "guest": b.guest,
        "country": b.country,
        "check_in": b.check_in.isoformat(),
        "check_out": b.check_out.isoformat(),
        "nights": b.nights,
        "adults": b.adults,
        "children": b.children,
        "room_type": _room_type(data, b.room_type, lang),
        "room": b.room,
        "channel": {"key": b.channel, "name": CHANNEL_NAMES[b.channel]},
        "total": {"amount_minor": b.total, "currency": currency},
        "payment_status": b.payment_status,
        "status": b.status,
        "booked_at": b.booked_at.isoformat(),
    }


def mask_email(email: str) -> str:
    """Personal data is shown masked on screen (plan 14.4); the full value only travels when used."""
    local, _, domain = email.partition("@")
    keep = max(1, min(len(local) - 1, (len(local) + 1) // 2))
    return f"{local[:keep]}***@{domain}"


def mask_phone(phone: str) -> str:
    head, _, rest = phone.partition(" ")
    digits = rest.replace(" ", "")
    return f"{head} {'x' * max(len(digits) - 3, 0)}{digits[-3:]}"


def _timeline(b: Booking, data: SeedData) -> list[dict[str, Any]]:
    zone = ZoneInfo(data.hotel["property"]["timezone"])
    ev: list[tuple[str, datetime]] = [("held", b.booked_at)]
    ota = b.channel in ("booking_com", "agoda", "expedia")
    if b.status == "pending":
        if b.payment_status == "failed":
            ev.append(("payment_failed", b.booked_at + timedelta(minutes=3)))
        ev.append(("payment_link_sent", b.booked_at + timedelta(minutes=4)))
        return [{"kind": k, "at": a.isoformat()} for k, a in ev]
    if ota:
        ev[0] = ("received_from_channel", b.booked_at)
    else:
        ev.append(("payment_succeeded", b.booked_at + timedelta(minutes=2)))
    ev.append(("confirmed", b.booked_at + timedelta(minutes=2)))
    ev.append(("confirmation_sent", b.booked_at + timedelta(minutes=3)))
    if b.cancelled_at:
        ev.append(("cancelled", b.cancelled_at))
        if b.payment_status == "refunded":
            ev.append(("refunded", b.cancelled_at + timedelta(minutes=1)))
    if b.status in ("in_house", "checked_out"):
        ev.append(("checked_in", datetime.combine(b.check_in, time(15, (len(b.code) * 7) % 60), tzinfo=zone)
                   .astimezone(timezone.utc)))
    if b.status == "checked_out":
        ev.append(("checked_out", datetime.combine(b.check_out, time(10, (len(b.code) * 11) % 60), tzinfo=zone)
                   .astimezone(timezone.utc)))
    if b.status == "no_show":
        ev.append(("no_show", datetime.combine(b.check_in + timedelta(days=1), time(0, 5), tzinfo=zone)
                   .astimezone(timezone.utc)))
    return [{"kind": k, "at": a.isoformat()} for k, a in sorted(ev, key=lambda e: e[1])]


def detail(b: Booking, data: SeedData, lang: str) -> dict[str, Any]:
    currency = data.hotel["property"]["currency"]
    plan = next(p for p in data.rate_plans if p["code"] == b.rate_plan)
    # room and extras (guest-site bookings) as net lines, then one set of tax lines; the lines add up to b.total
    br = price_items([("room", b.room_total), *b.extras], currency=currency)  # same lines as the guest sees
    policy = FlexiblePolicy(plan["cancellation"]["free_days_before"]) if plan["cancellation"]["type"] == "flexible" else None
    stages = cancellation_timeline(check_in=b.check_in, nightly_incl_minor=list(b.nightly),
                                   property_tz=data.hotel["property"]["timezone"], booked_at_utc=b.booked_at,
                                   policy=policy)
    free = next((s for s in stages if s.kind == "free"), None)
    after = next((s for s in stages if s.kind != "free"), None)
    req = SPECIAL_REQUESTS[b.special_request] if b.special_request is not None else None
    return {
        **row(b, data, lang),
        "email_masked": mask_email(b.email),
        "phone_masked": mask_phone(b.phone),
        "rate_plan": {"code": plan["code"], "name": t(plan["name"], lang)},
        "breakdown": {
            "room_minor": br.lines[0][1],
            "extras_minor": sum(a for _, a in br.lines[1:]),
            "taxes": [{"code": x.code, "label": x.label, "amount_minor": x.amount_minor} for x in br.taxes],
            "total_minor": br.total_minor,
            "currency": currency,
        },
        "payment": {"status": b.payment_status, "method": b.payment_method,
                    "amount_minor": b.total if b.payment_status in ("paid", "refunded") else 0,
                    "link_expires_at": b.payment_link_expires_at.isoformat() if b.payment_link_expires_at else None},
        "special_request": b.special_text if b.special_text else (t({"en": req[0], "th": req[1]}, lang) if req else None),
        "cancellation": {
            "refundable": policy is not None,
            "free_until": free.until_utc.isoformat() if free and free.until_utc else None,
            "penalty_minor": after.penalty_minor if after else b.total,
        },
        "cancelled_at": b.cancelled_at.isoformat() if b.cancelled_at else None,
        "timeline": _timeline(b, data),
    }
