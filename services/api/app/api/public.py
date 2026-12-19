"""Public read API for phase 1 (paths and shapes follow api/openapi.yaml)."""

from __future__ import annotations

from datetime import date, timedelta
from statistics import mean
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, Query

from app.core.errors import ApiProblem
from app.core.i18n import negotiate, t
from app.core.store import Store, get_store
from app.modules.rates import service as rates
from seeds.demo import SeedData

router = APIRouter(prefix="/v1", tags=["public"])

Lang = Annotated[str, Depends(lambda accept_language=Header(None): negotiate(accept_language))]


def data_dep(store: Store = Depends(get_store)) -> SeedData:
    return store.data


Data = Annotated[SeedData, Depends(data_dep)]


def _media(items: list[dict[str, Any]], lang: str) -> list[dict[str, Any]]:
    """Real photos first; empty slots are only sent while a set has no photo at all (placeholder frame)."""
    with_photo = [m for m in items if m.get("url")]
    chosen = with_photo or items[:1]
    return [{**m, "alt": t(m["alt"], lang)} for m in chosen]


def _one_media(m: dict[str, Any] | None, lang: str) -> dict[str, Any] | None:
    return None if m is None else {**m, "alt": t(m["alt"], lang)}


def _money(amount: int | None, currency: str) -> dict[str, Any] | None:
    return None if amount is None else {"amount_minor": amount, "currency": currency}


# ---------------------------------------------------------------- property


@router.get("/property")
def get_property(data: Data, lang: Lang) -> dict[str, Any]:
    b = data.hotel
    p = b["property"]
    return {
        "name": t(b["name"], lang),
        "location": t(b["location"], lang),
        "timezone": p["timezone"],
        "currency": p["currency"],
        "check_in_time": p["checkInTime"],
        "check_out_time": p["checkOutTime"],
        "star_rating": p["starRating"],
        "geo": {"lat": b["geo"]["lat"], "lng": b["geo"]["lng"]},
        "contact": {"phone": b["contact"]["phone"], "email": b["contact"]["email"],
                    "address": t(b["contact"]["address"], lang)},
        "facilities": [{"key": k, "name": t(n, lang)} for k, n in data.facilities],
        "nearby": [{"name": t(n["name"], lang), "travel_minutes": n["travel_minutes"], "mode": n["mode"],
                    "kind": n["kind"]}
                   for n in data.nearby],
        "location_media": _one_media(data.location_media, lang),
        "contact_media": _one_media(data.contact_media, lang),
        "dining_media": _one_media(data.dining_media, lang),
        "page_media": {k: _one_media(m, lang) for k, m in data.page_media.items() if m.get("url")},
        "today": data.d0.isoformat(),
    }


# ---------------------------------------------------------------- room types


def _room_type(rt: dict[str, Any], data: SeedData, lang: str) -> dict[str, Any]:
    currency = data.hotel["property"]["currency"]
    return {
        "slug": rt["slug"],
        "name": t(rt["name"], lang),
        "tagline": t(rt["tagline"], lang),
        "description": t(rt["description"], lang),
        "size_sqm": rt["size_sqm"],
        "view": t(rt["view"], lang),
        "view_key": rt["view_key"],
        "bed_config": t(rt["bed_config"], lang),
        "max_adults": rt["max_adults"],
        "max_children": rt["max_children"],
        "max_occupancy": rt["max_occupancy"],
        "amenities": rt["amenities"],
        "featured": bool(rt.get("featured")),
        "from_price": _money(rates.from_price(data, rt["slug"]), currency),
        "rate_plans": [
            {"code": rp["code"], "name": t(rp["name"], lang), "meal_plan": rp["meal_plan"],
             "refundable": rp["cancellation"]["type"] != "non_refundable"}
            for rp in data.rate_plans if rp["is_public"]
        ],
        "media": _media(rt["media"], lang),
    }


@router.get("/room-types")
def list_room_types(data: Data, lang: Lang) -> list[dict[str, Any]]:
    return [_room_type(rt, data, lang) for rt in sorted(data.room_types, key=lambda r: r["sort_order"])]


@router.get("/room-types/{slug}")
def get_room_type(slug: str, data: Data, lang: Lang) -> dict[str, Any]:
    rt = next((r for r in data.room_types if r["slug"] == slug), None)
    if rt is None:
        raise ApiProblem(404, "NOT_FOUND", "Room type not found")
    return _room_type(rt, data, lang)


# ---------------------------------------------------------------- calendar


@router.get("/calendar")
def get_calendar(
    data: Data,
    from_: Annotated[date, Query(alias="from")],
    to: date,
    adults: Annotated[int, Query(ge=1, le=10)] = 2,
    room_type: str | None = None,
) -> dict[str, Any]:
    if to <= from_:
        raise ApiProblem(422, "VALIDATION_ERROR", "Invalid range", "`to` must be after `from`")
    if (to - from_).days > rates.MAX_CALENDAR_DAYS:
        raise ApiProblem(422, "VALIDATION_ERROR", "Range too long", f"Maximum {rates.MAX_CALENDAR_DAYS} days")
    if from_ < data.d0 or to > data.d0 + timedelta(days=data.horizon_days + 1):
        raise ApiProblem(422, "VALIDATION_ERROR", "Range outside bookable window",
                         f"Bookable from {data.d0.isoformat()} for {data.horizon_days} days")
    if room_type and all(r["slug"] != room_type for r in data.room_types):
        raise ApiProblem(404, "NOT_FOUND", "Room type not found")
    days = rates.calendar(data, from_, to, adults, room_type)
    return {
        "currency": data.hotel["property"]["currency"],
        "days": [{"date": d.date.isoformat(), "status": d.status, "lowest_nightly_minor": d.lowest_nightly_minor,
                  "available_units": d.available_units} for d in days],
    }


# ---------------------------------------------------------------- content


def _offer(o: dict[str, Any], lang: str) -> dict[str, Any]:
    return {
        "slug": o["slug"], "title": t(o["title"], lang), "summary": t(o["summary"], lang), "body": t(o["body"], lang),
        "perks": [{"key": p["key"], "label": t(p["label"], lang), "media": _one_media(p.get("media"), lang)}
                  for p in o["perks"]],
        "valid_to": o["valid_to"].isoformat() if o["valid_to"] else None,
        "rate_plan_code": o["rate_plan_code"], "terms": t(o["terms"], lang), "featured": bool(o.get("featured")),
        "media": _media(o["media"], lang),
    }


@router.get("/offers")
def list_offers(data: Data, lang: Lang) -> list[dict[str, Any]]:
    return [_offer(o, lang) for o in data.offers if o["valid_to"] is None or o["valid_to"] >= data.d0]


@router.get("/offers/{slug}")
def get_offer(slug: str, data: Data, lang: Lang) -> dict[str, Any]:
    o = next((o for o in data.offers if o["slug"] == slug), None)
    if o is None or (o["valid_to"] is not None and o["valid_to"] < data.d0):
        raise ApiProblem(404, "NOT_FOUND", "Offer not found")
    return _offer(o, lang)


@router.get("/venues")
def list_venues(data: Data, lang: Lang) -> list[dict[str, Any]]:
    return [{"slug": v["slug"], "name": t(v["name"], lang), "cuisine": t(v["cuisine"], lang),
             "description": t(v["description"], lang), "hours": v["hours"],
             "dress_code": t(v["dress_code"], lang) or None, "media": _media(v["media"], lang)} for v in data.venues]


@router.get("/experiences")
def list_experiences(data: Data, lang: Lang) -> list[dict[str, Any]]:
    return [{"slug": e["slug"], "name": t(e["name"], lang), "category": e["category"],
             "description": t(e["description"], lang), "duration_minutes": e["duration_minutes"],
             "featured": bool(e.get("featured")), "media": _media(e["media"], lang)} for e in data.experiences]


def _faq_vars(data: SeedData, lang: str) -> dict[str, str]:
    p = data.hotel["property"]
    airport = next((n for n in data.nearby if n.get("kind") == "airport"), None)
    flex = next(r for r in data.rate_plans if r["cancellation"]["type"] == "flexible")
    return {
        "check_in_time": p["checkInTime"],
        "check_out_time": p["checkOutTime"],
        "timezone_label": "เวลาประเทศไทย" if lang == "th" else "Thailand time",
        "airport": t(airport["name"], lang) if airport else "",
        "airport_minutes": str(airport["travel_minutes"]) if airport else "",
        "free_days": str(flex["cancellation"]["free_days_before"]),
    }


@router.get("/faqs")
def list_faqs(data: Data, lang: Lang, category: str | None = None) -> list[dict[str, Any]]:
    v = _faq_vars(data, lang)
    return [{"question": t(f["question"], lang), "answer": t(f["answer"], lang).format(**v), "category": f["category"]}
            for f in data.faqs if category is None or f["category"] == category]


@router.get("/reviews")
def list_reviews(data: Data, lang: Lang) -> dict[str, Any]:
    items = []
    for r in data.reviews:
        stayed = data.d0.replace(day=1)
        for _ in range(r["stayed_months_ago"]):
            stayed = (stayed - timedelta(days=1)).replace(day=1)
        items.append({"author_name": r["author_name"], "country": r["country"], "rating": r["rating"],
                      "title": t(r["title"], lang), "body": t(r["body"], lang),
                      "stayed_on": stayed.strftime("%Y-%m"), "is_sample": True})
    avg = round(mean(r["rating"] for r in data.reviews), 1) if data.reviews else None
    return {"summary": {"average": avg, "count": len(items), "all_samples": True}, "items": items}


@router.get("/gallery")
def list_gallery(data: Data, lang: Lang) -> list[dict[str, Any]]:
    items = [m for m in data.gallery if m.get("url")] or data.gallery  # placeholders only before any photo exists
    return [{**m, "alt": t(m["alt"], lang)} for m in items]
