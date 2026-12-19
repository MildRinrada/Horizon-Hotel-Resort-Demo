"""Dashboard numbers (plan 7.6): occupancy, ADR, RevPAR, revenue, channel mix and a pickup forecast.

Definitions (industry standard, shown in the UI as tooltips):
  * room revenue excludes service charge and VAT (prices are stored tax-inclusive, ADR-0003);
  * occupancy = rooms occupied / rooms available, where out-of-order rooms are not available;
  * ADR = room revenue / rooms occupied; RevPAR = room revenue / rooms available;
  * a no-show is not an occupied room; a cancelled booking never is.
Forecast: additive pickup. For each lead time L we average how many rooms the last 90 nights picked
up between L days out and the night itself, and add that to what is on the books now.
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from statistics import mean, pstdev
from zoneinfo import ZoneInfo

from seeds.demo import SeedData
from seeds.operations import CHANNELS, Booking

FORECAST_DAYS = 30
PICKUP_HISTORY = 90


@dataclass
class NightStats:
    occupied: int = 0
    revenue_minor: float = 0.0  # excl. taxes; summed as float, rounded once when reported


def _night_index(data: SeedData) -> tuple[dict[date, NightStats], dict[tuple[date, str], float]]:
    nights: dict[date, NightStats] = defaultdict(NightStats)
    by_channel: dict[tuple[date, str], float] = defaultdict(float)
    for b in data.ops.bookings:
        if not b.occupies:
            continue
        net_share = b.room_minor / b.room_total
        for i, amount in enumerate(b.nightly):
            n = b.check_in + timedelta(days=i)
            s = nights[n]
            s.occupied += 1
            s.revenue_minor += amount * net_share
            by_channel[(n, b.channel)] += amount * net_share
    return nights, by_channel


def total_rooms(data: SeedData) -> int:
    return sum(rt["units"] for rt in data.room_types)


def available_rooms(data: SeedData, night: date) -> int:
    ooo = sum(1 for o in data.out_of_order if o["from"] <= night < o["to"])
    return total_rooms(data) - ooo


def _period(nights: dict[date, NightStats], data: SeedData, start: date, end: date) -> dict[str, float]:
    days = [start + timedelta(days=i) for i in range((end - start).days)]
    occ = sum(nights[d].occupied for d in days if d in nights)
    rev = sum(nights[d].revenue_minor for d in days if d in nights)
    avail = sum(available_rooms(data, d) for d in days)
    return {"occupied": occ, "revenue": rev, "available": avail,
            "adr": rev / occ if occ else 0.0, "revpar": rev / avail if avail else 0.0}


def _month_back(d: date) -> date:
    """Same day one month earlier, clamped to that month's length."""
    first = d.replace(day=1)
    prev_last = first - timedelta(days=1)
    return prev_last.replace(day=min(d.day, prev_last.day))


def _pct_change(now: float, before: float) -> float | None:
    return round((now - before) / before * 100, 1) if before else None


def kpis(data: SeedData) -> dict:
    d0 = data.d0
    nights, by_channel = _night_index(data)

    tonight_occ = nights[d0].occupied if d0 in nights else 0
    tonight_avail = available_rooms(data, d0)
    four_weeks = d0 - timedelta(days=28)
    before_pct = (nights[four_weeks].occupied if four_weeks in nights else 0) / available_rooms(data, four_weeks) * 100
    tonight_pct = tonight_occ / tonight_avail * 100

    # month to date = nights from the 1st up to and including tonight
    mtd = _period(nights, data, d0.replace(day=1), d0 + timedelta(days=1))
    prev_end = _month_back(d0)
    prev = _period(nights, data, prev_end.replace(day=1), prev_end + timedelta(days=1))

    totals: dict[str, float] = defaultdict(float)
    for (n, ch), amount in by_channel.items():
        if d0.replace(day=1) <= n <= d0:
            totals[ch] += amount
    mix_total = sum(totals.values())
    mix = [{"key": c["key"], "name": c["name"], "amount_minor": round(totals[c["key"]]),
            "share_pct": round(totals[c["key"]] / mix_total * 100, 1) if mix_total else 0.0}
           for c in CHANNELS]

    return {
        "occupancy_tonight": {"pct": round(tonight_pct, 1), "occupied": tonight_occ, "available": tonight_avail,
                              "total_rooms": total_rooms(data), "delta_pp": round(tonight_pct - before_pct, 1),
                              "compared_to": four_weeks.isoformat()},
        "adr": {"amount_minor": round(mtd["adr"]), "delta_pct": _pct_change(mtd["adr"], prev["adr"])},
        "revpar": {"amount_minor": round(mtd["revpar"]), "delta_pct": _pct_change(mtd["revpar"], prev["revpar"])},
        "revenue_mtd": {"amount_minor": round(mtd["revenue"]), "delta_pct": _pct_change(mtd["revenue"], prev["revenue"])},
        "period": {"from": d0.replace(day=1).isoformat(), "to": d0.isoformat(),
                   "compare_from": prev_end.replace(day=1).isoformat(), "compare_to": prev_end.isoformat()},
        "channel_mix": {"total_minor": round(mix_total), "items": mix},
    }


def _on_books(b: Booking, as_of: date, zone: ZoneInfo) -> bool:
    """Was this booking held on `as_of` (property date)? Cancelled ones count until their cancel date."""
    if b.booked_at.astimezone(zone).date() > as_of:
        return False
    return b.cancelled_at is None or b.cancelled_at.astimezone(zone).date() > as_of


def forecast(data: SeedData, days: int = FORECAST_DAYS) -> list[dict]:
    d0 = data.d0
    zone = ZoneInfo(data.hotel["property"]["timezone"])
    covering: dict[date, list[Booking]] = defaultdict(list)
    for b in data.ops.bookings:
        # cancelled stays stay in: they were on the books for a while, which is part of real pickup
        if b.check_out <= d0 - timedelta(days=PICKUP_HISTORY + 1) or b.check_in > d0 + timedelta(days=days):
            continue
        for i in range(b.nights):
            covering[b.check_in + timedelta(days=i)].append(b)

    # pickup[L]: rooms gained between L days out and the night, over the last PICKUP_HISTORY nights
    pickup: dict[int, list[int]] = defaultdict(list)
    for k in range(1, PICKUP_HISTORY + 1):
        night = d0 - timedelta(days=k)
        final = sum(1 for b in covering[night] if b.status != "cancelled")
        for lead in range(1, days):
            otb = sum(1 for b in covering[night] if _on_books(b, night - timedelta(days=lead), zone))
            pickup[lead].append(final - otb)

    out = []
    for i in range(days):
        night = d0 + timedelta(days=i)
        avail = available_rooms(data, night)
        booked = sum(1 for b in covering[night] if b.occupies)
        if i == 0:
            fc, lo, hi = booked, booked, booked
        else:
            m, sd = mean(pickup[i]), pstdev(pickup[i])
            fc = min(booked + max(m, 0), avail)
            lo, hi = min(booked + max(m - sd, 0), avail), min(booked + m + sd, avail)
        out.append({"date": night.isoformat(), "available": avail, "booked": booked,
                    "booked_pct": round(booked / avail * 100, 1), "forecast_pct": round(fc / avail * 100, 1),
                    "low_pct": round(lo / avail * 100, 1), "high_pct": round(hi / avail * 100, 1)})
    return out


def sold_out_ranges(data: SeedData, days: int = FORECAST_DAYS) -> list[dict]:
    """Room types with no room left to sell, grouped into ranges of nights."""
    out = []
    for rt in data.room_types:
        run: list[date] = []
        for i in range(days + 1):
            night = data.d0 + timedelta(days=i)
            inv = data.inventory.get((rt["slug"], night))
            if inv is not None and inv.available == 0 and i < days:
                run.append(night)
            elif run:
                out.append({"room_type": rt, "from": run[0], "to": run[-1] + timedelta(days=1)})
                run = []
    return out


def recent_activity(data: SeedData, now_utc: datetime, limit: int = 6) -> list[dict]:
    events = []
    for b in data.ops.bookings:
        if b.booked_at <= now_utc:
            events.append({"kind": "booked", "at": b.booked_at, "booking": b})
        if b.cancelled_at and b.cancelled_at <= now_utc:
            events.append({"kind": "cancelled", "at": b.cancelled_at, "booking": b})
    events.sort(key=lambda e: e["at"], reverse=True)
    return events[:limit]
