"""Rates & availability grid and bulk-edit preview (plan 7.6, 10.3 `GET /ari`, `POST /ari/preview`).

Show mode never saves: the preview compares the request with today's grid and reports exactly which
cells would change (20.3 [D-ADMIN-RATES]: "34 cells will change" must come from the real selection).
Non-refundable follows Flexible (ADR-0009), so a Flexible price change also moves those cells.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta
from decimal import Decimal
from typing import Any

from app.core.i18n import t
from app.modules.pricing.domain import derive_rate
from seeds.demo import SeedData

MAX_GRID_DAYS = 31


def grid(data: SeedData, start: date, end: date, lang: str) -> dict[str, Any]:
    days = [start + timedelta(days=i) for i in range((end - start).days)]
    types = []
    for rt in sorted(data.room_types, key=lambda r: r["sort_order"]):
        slug = rt["slug"]
        inv = [data.inventory[(slug, d)] for d in days]
        cover = next((m for m in rt["media"] if m.get("url")), None)
        types.append({
            "slug": slug,
            "name": t(rt["name"], lang),
            "size_sqm": rt["size_sqm"],
            "units": rt["units"],
            "media": {**cover, "alt": t(cover["alt"], lang)} if cover else None,
            "rooms_to_sell": [i.available for i in inv],
            "sold": [i.sold for i in inv],
            "held": [i.held for i in inv],
            "out_of_order": [rt["units"] - i.total for i in inv],
            "stop_sell": [i.stop_sell for i in inv],
            "min_stay": [1 for _ in days],
            "rates": {p["code"]: [data.rates[(p["code"], slug, d)] for d in days] for p in data.rate_plans},
        })
    return {
        "currency": data.hotel["property"]["currency"],
        "days": [d.isoformat() for d in days],
        "rate_plans": [{"code": p["code"], "name": t(p["name"], lang), "derived": p["derive"] is not None}
                       for p in data.rate_plans],
        "room_types": types,
    }


@dataclass
class BulkEdit:
    date_from: date
    date_to: date  # inclusive, as typed in the panel
    weekdays: list[int]  # 0 = Monday
    room_types: list[str]
    flex_price_minor: int | None = None
    rooms_to_sell: int | None = None
    min_stay: int | None = None
    close_to_arrival: bool = False
    stop_sell: bool = False
    warnings: list[dict[str, Any]] = field(default_factory=list)


def preview(data: SeedData, e: BulkEdit, lang: str) -> dict[str, Any]:
    nights = [e.date_from + timedelta(days=i) for i in range((e.date_to - e.date_from).days + 1)]
    nights = [n for n in nights if n.weekday() in e.weekdays and n >= data.d0]
    derived = [p for p in data.rate_plans if p["derive"] and p["derive"]["parent"] == "FLEX_BB"]
    c = {"price": 0, "derived_price": 0, "rooms_to_sell": 0, "min_stay": 0, "close_to_arrival": 0, "stop_sell": 0}
    warnings: list[dict[str, Any]] = []
    for slug in e.room_types:
        rt = next(r for r in data.room_types if r["slug"] == slug)
        for n in nights:
            inv = data.inventory.get((slug, n))
            if inv is None:
                continue
            if e.flex_price_minor is not None and data.rates[("FLEX_BB", slug, n)] != e.flex_price_minor:
                c["price"] += 1
                for p in derived:
                    new = derive_rate(e.flex_price_minor, percent_off=Decimal(p["derive"]["percent_off"]))
                    if data.rates[(p["code"], slug, n)] != new:
                        c["derived_price"] += 1
            if e.rooms_to_sell is not None:
                most = inv.total - inv.sold - inv.held  # rooms not yet promised to a guest
                if e.rooms_to_sell > most:
                    warnings.append({"kind": "above_free_rooms", "room_type": slug, "date": n.isoformat(),
                                     "max": most, "name": t(rt["name"], lang)})
                if inv.available != min(e.rooms_to_sell, most):
                    c["rooms_to_sell"] += 1
            if e.min_stay is not None and e.min_stay != 1:
                c["min_stay"] += 1
            if e.close_to_arrival:
                c["close_to_arrival"] += 1
            if e.stop_sell and not inv.stop_sell:
                c["stop_sell"] += 1
    return {
        "nights": len(nights),
        "first_night": nights[0].isoformat() if nights else None,
        "last_night": nights[-1].isoformat() if nights else None,
        "room_types": len(e.room_types),
        "changes": c,
        "total_cells": sum(c.values()),
        "warnings": warnings[:20],
        "warning_count": len(warnings),
        "saved": False,
    }
