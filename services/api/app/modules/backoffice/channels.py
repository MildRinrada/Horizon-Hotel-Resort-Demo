"""Channel status, sync log and the two demo simulations (plan 7.6, 10.4, 11.1, 11.8).

All channel connections are simulated (rule 11: OTA names as text, labelled "simulated").
The simulations work on copies: they show what the engine would do and never change the shared demo.
"""

from __future__ import annotations

import threading
import time
from datetime import date, datetime, timedelta
from typing import Any

from app.core.i18n import t
from app.modules.pricing.domain import price_stay
from seeds.demo import SeedData, InventoryDay
from seeds.operations import CHANNELS, SyncJob

KINDS = ("availability", "rate", "reservation")
CHANNEL_NAMES = {c["key"]: c["name"] for c in CHANNELS}
SYNCED = [c for c in CHANNELS if c["key"] != "phone"]  # phone and walk-in is not a connection


def visible_jobs(data: SeedData, now_utc: datetime) -> list[SyncJob]:
    return [j for j in data.ops.sync_jobs if j.at <= now_utc]


def job(j: SyncJob, data: SeedData, lang: str) -> dict[str, Any]:
    rt = next((r for r in data.room_types if r["slug"] == j.room_type), None)
    return {
        "id": j.id,
        "at": j.at.isoformat(),
        "channel": {"key": j.channel, "name": CHANNEL_NAMES[j.channel]},
        "kind": j.kind,
        "room_type": {"slug": rt["slug"], "name": t(rt["name"], lang)} if rt else None,
        "status": j.status,
        "latency_ms": j.latency_ms,
        "attempts": j.attempts,
        "max_attempts": j.max_attempts,
        "next_retry_at": j.next_retry_at.isoformat() if j.next_retry_at else None,
    }


def channels(data: SeedData, now_utc: datetime) -> list[dict[str, Any]]:
    jobs = visible_jobs(data, now_utc)
    out = []
    for c in SYNCED:
        mine = [j for j in jobs if j.channel == c["key"]]
        ok = [j for j in mine if j.status == "success"]
        out.append({
            "key": c["key"],
            "name": c["name"],
            "kind": c["kind"],
            "simulated": c["kind"] == "ota",
            "status": "connected",
            "last_sync_at": ok[0].at.isoformat() if ok else None,
            "mapped": len(data.room_types),
            "room_types": len(data.room_types),
            "failed": sum(1 for j in mine if j.status == "failed"),
        })
    return out


def simulate_retry(j: SyncJob) -> dict[str, Any]:
    """Exponential backoff in the worker would get here on attempt n+1; the demo shows that outcome."""
    return {"id": j.id, "status": "success", "attempts": j.attempts + 1, "latency_ms": 1180, "saved": False}


def simulate_ota_booking(data: SeedData, channel: str, slug: str, check_in: date, check_out: date) -> dict[str, Any]:
    nights = [check_in + timedelta(days=i) for i in range((check_out - check_in).days)]
    inv = [data.inventory.get((slug, n)) for n in nights]
    if any(i is None for i in inv):
        return {"result": "out_of_range"}
    free = min(i.available for i in inv)
    if free == 0:
        sold = [n.isoformat() for n, i in zip(nights, inv) if i.available == 0]
        return {"result": "sold_out", "sold_out_nights": sold, "available_before": 0, "available_after": 0}
    nightly = [data.rates[("FLEX_BB", slug, n)] for n in nights]
    br = price_stay(nightly, currency=data.hotel["property"]["currency"])
    return {
        "result": "confirmed",
        "channel": {"key": channel, "name": CHANNEL_NAMES[channel]},
        "nights": len(nights),
        "total": {"amount_minor": br.total_minor, "currency": br.currency},
        "available_before": free,
        "available_after": free - 1,
        "pushed_to": [c["name"] for c in SYNCED if c["key"] != channel],
        "saved": False,
    }


def simulate_race(guests: int) -> dict[str, Any]:
    """`guests` threads try to take the last room at once (11.1): check-and-take under one lock.

    Runs for real on a private copy of an inventory day with one room left.
    """
    day = InventoryDay(total=1)
    lock = threading.Lock()
    gate = threading.Barrier(guests)
    results: list[str] = []

    def book() -> None:
        gate.wait()  # everyone starts together
        with lock:  # the database does this with SELECT ... FOR UPDATE / a conditional UPDATE
            if day.available > 0:
                day.sold += 1
                results.append("confirmed")
            else:
                results.append("sold_out")

    started = time.perf_counter()
    threads = [threading.Thread(target=book) for _ in range(guests)]
    for th in threads:
        th.start()
    for th in threads:
        th.join()
    return {
        "attempts": guests,
        "confirmed": results.count("confirmed"),
        "sold_out": results.count("sold_out"),
        "overbookings": max(day.sold - day.total, 0),
        "duration_ms": round((time.perf_counter() - started) * 1000, 1),
    }
