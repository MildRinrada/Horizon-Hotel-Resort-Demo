"""Tape chart and room-assignment suggestions (plan 11.5).

Stays are half-open intervals [check_in, check_out) on real rooms. Selling is by room type, so
short gaps between stays can leave no room free for a long stay even when the type has space.
The suggester moves stays that have not arrived yet to other rooms of the same type (never into a
conflict) to make the longest continuous free slot as long as possible, a few moves at most, and
returns them for a person to confirm (show mode never saves).
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any

from app.core.i18n import t
from seeds.demo import SeedData
from seeds.operations import Booking

MAX_CHART_DAYS = 31
MAX_MOVES = 3
CHANNEL_GROUP = {"direct": "direct", "booking_com": "ota", "agoda": "ota", "expedia": "ota", "phone": "phone"}

Interval = tuple[date, date]


def _stays(data: SeedData) -> dict[str, list[Booking]]:
    by_room: dict[str, list[Booking]] = {}
    for b in data.ops.bookings:
        if b.room and b.occupies:
            by_room.setdefault(b.room, []).append(b)
    return by_room


def chart(data: SeedData, start: date, end: date, lang: str) -> dict[str, Any]:
    by_room = _stays(data)
    groups = []
    for rt in sorted(data.room_types, key=lambda r: r["sort_order"]):
        rooms = []
        for number in rt["room_numbers"]:
            blocks: list[dict[str, Any]] = []
            for b in by_room.get(number, []):
                if b.check_out <= start or b.check_in >= end:
                    continue
                blocks.append({"kind": "booking", "code": b.code, "guest": b.guest, "start": b.check_in.isoformat(),
                               "end": b.check_out.isoformat(), "nights": b.nights, "status": b.status,
                               "channel": CHANNEL_GROUP[b.channel], "movable": b.check_in > data.d0})
            for o in data.out_of_order:
                if o["room"] == number and o["to"] > start and o["from"] < end:
                    blocks.append({"kind": "out_of_order", "code": None, "guest": None, "start": o["from"].isoformat(),
                                   "end": o["to"].isoformat(), "nights": (o["to"] - o["from"]).days,
                                   "status": "out_of_order", "channel": None, "movable": False})
            blocks.sort(key=lambda x: x["start"])
            rooms.append({"number": number, "blocks": blocks})
        groups.append({"slug": rt["slug"], "name": t(rt["name"], lang), "rooms": rooms})
    return {"from": start.isoformat(), "to": end.isoformat(), "today": data.d0.isoformat(), "groups": groups}


def _longest_free(busy: list[Interval], start: date, end: date) -> tuple[int, date | None]:
    """Longest run of free nights inside [start, end) and where it begins."""
    best, best_at, cursor = 0, None, start
    for a, b in sorted(busy):
        if b <= cursor:
            continue
        gap = (min(a, end) - cursor).days
        if gap > best:
            best, best_at = gap, cursor
        cursor = max(cursor, b)
        if cursor >= end:
            break
    if (end - cursor).days > best:
        best, best_at = (end - cursor).days, cursor
    return best, best_at


def _fits(busy: list[Interval], a: date, b: date) -> bool:
    return all(b2 <= a or a2 >= b for a2, b2 in busy)


def suggest(data: SeedData, start: date, end: date, lang: str) -> list[dict[str, Any]]:
    window_start = max(start, data.d0 + timedelta(days=1))  # tonight's rooms are already settled
    if window_start >= end:
        return []
    by_room = _stays(data)
    out = []
    for rt in data.room_types:
        rooms = rt["room_numbers"]
        busy: dict[str, list[Interval]] = {r: [(b.check_in, b.check_out) for b in by_room.get(r, [])] for r in rooms}
        for o in data.out_of_order:
            if o["room"] in busy:
                busy[o["room"]].append((o["from"], o["to"]))
        movable = [b for r in rooms for b in by_room.get(r, [])
                   if b.check_in > data.d0 and b.check_in < end and b.check_out > window_start]

        def longest_all() -> tuple[int, str, date | None]:
            best = (0, rooms[0], None)
            for r in rooms:
                n, at = _longest_free(busy[r], window_start, end)
                if n > best[0]:
                    best = (n, r, at)
            return best

        before = longest_all()
        moves: list[dict[str, Any]] = []
        moved: set[str] = set()  # each stay moves at most once

        for _ in range(MAX_MOVES):
            current = longest_all()
            choice = None
            for b in movable:
                if b.code in moved:
                    continue
                src = b.room
                for dst in rooms:
                    if dst == src or not _fits(busy[dst], b.check_in, b.check_out):
                        continue
                    busy[src].remove((b.check_in, b.check_out))
                    busy[dst].append((b.check_in, b.check_out))
                    gain = longest_all()[0] - current[0]
                    busy[dst].remove((b.check_in, b.check_out))
                    busy[src].append((b.check_in, b.check_out))
                    if gain > 0 and (choice is None or gain > choice[0]):
                        choice = (gain, b, src, dst)
            if choice is None:
                break
            _, b, src, dst = choice
            busy[src].remove((b.check_in, b.check_out))
            busy[dst].append((b.check_in, b.check_out))
            moved.add(b.code)
            moves.append({"code": b.code, "guest": b.guest, "from_room": src, "to_room": dst,
                          "check_in": b.check_in.isoformat(), "check_out": b.check_out.isoformat()})
        after = longest_all()
        if moves and after[0] > before[0]:
            out.append({
                "room_type": {"slug": rt["slug"], "name": t(rt["name"], lang)},
                "moves": moves,
                "longest_before": before[0],
                "longest_after": after[0],
                "slot": {"room": after[1], "from": after[2].isoformat() if after[2] else None,
                         "to": (after[2] + timedelta(days=after[0])).isoformat() if after[2] else None},
            })
    out.sort(key=lambda s: s["longest_after"] - s["longest_before"], reverse=True)
    return out
