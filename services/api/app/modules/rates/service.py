"""Read-side rate services for phase 1: calendar and "From" prices.

Every price comes from seed rates (incl. taxes, ADR-0003) and is only ever summed or compared,
never re-derived here, so the numbers match what search/quote/booking will charge in phase 2.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any, Literal

from seeds.demo import SeedData

BAR = "FLEX_BB"  # best available rate, used for "From" prices (ADR-0010)
FROM_PRICE_WINDOW_DAYS = 30
MAX_CALENDAR_DAYS = 93

Status = Literal["available", "sold_out", "closed"]


@dataclass(frozen=True)
class CalendarDay:
    date: date
    status: Status
    lowest_nightly_minor: int | None
    available_units: int | None


def _fits(rt: dict[str, Any], adults: int) -> bool:
    return adults <= rt["max_adults"] and adults <= rt["max_occupancy"]


def from_price(data: SeedData, slug: str, window_days: int = FROM_PRICE_WINDOW_DAYS) -> int | None:
    """Lowest BAR nightly (incl. taxes) over the next `window_days` nights that are still sellable."""
    prices = [
        data.rates[(BAR, slug, day)]
        for i in range(window_days)
        if (day := data.d0 + timedelta(days=i)) and data.inventory[(slug, day)].available > 0
    ]
    return min(prices) if prices else None


def calendar(data: SeedData, start: date, end: date, adults: int, room_type: str | None) -> list[CalendarDay]:
    types = [rt for rt in data.room_types if (room_type is None or rt["slug"] == room_type) and _fits(rt, adults)]
    out: list[CalendarDay] = []
    day = start
    while day < end:
        offers = []
        units = 0
        for rt in types:
            inv = data.inventory.get((rt["slug"], day))
            if inv is None:
                continue
            units += inv.available
            if inv.available > 0:
                offers.append(data.rates[(BAR, rt["slug"], day)])
        if not types or all(data.inventory.get((rt["slug"], day)) is None for rt in types):
            out.append(CalendarDay(day, "closed", None, None))
        elif offers:
            out.append(CalendarDay(day, "available", min(offers), units if room_type else None))
        else:
            out.append(CalendarDay(day, "sold_out", None, 0 if room_type else None))
        day += timedelta(days=1)
    return out
