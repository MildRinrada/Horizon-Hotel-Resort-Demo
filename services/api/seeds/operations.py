"""Back-office sample data for the demo (plan 20.4 "ฉากหลังบ้าน"): bookings and channel sync log.

Everything here is generated, fictional and deterministic for a given D0, so every admin page tells
the same story as the guest site:

  * every stay sits in a real room (room numbers from the catalog), so the tape chart has no overlaps;
  * future stays are counted into `inventory.sold` / `held`, so the guest site sells what is left;
  * the scenes the plan fixes are placed first: the main booking (20.4), all Pool Villas sold on
    nights D+14..D+16, OS03 out of order D0..D+5, two bookings waiting for payment and one
    failed Agoda sync;
  * occupancy, ADR and channel mix are *outcomes* of the generator (seasonality, a booking curve and
    channel weights), never typed-in results (rule 29). The mockup numbers are only what it aims near.

Guests are invented; emails use example.com and phone numbers use the unassigned 00 000 range.
Money is int satang (ADR-0001); every total is priced by the pricing engine (rule 14).
"""

from __future__ import annotations

import math
import random
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from app.modules.pricing.domain import price_stay

HISTORY_DAYS = 365
FUTURE_DAYS = 60

CHANNELS: list[dict[str, Any]] = [
    # weights aim near the mockup's revenue mix; the dashboard computes the real split
    {"key": "direct", "name": "Direct website", "kind": "direct", "weight": 37},
    {"key": "booking_com", "name": "Booking.com", "kind": "ota", "weight": 27},
    {"key": "agoda", "name": "Agoda", "kind": "ota", "weight": 23},
    {"key": "expedia", "name": "Expedia", "kind": "ota", "weight": 9},
    {"key": "phone", "name": "Phone and walk-in", "kind": "offline", "weight": 4},
]

# Krabi: high season November to April (month -> base occupancy)
SEASON = {1: .90, 2: .91, 3: .86, 4: .78, 5: .56, 6: .50, 7: .58, 8: .60, 9: .46, 10: .55, 11: .76, 12: .89}
TYPE_BIAS = {"deluxe-garden": 0.0, "ocean-view-suite": .02, "pool-villa": .03, "two-bedroom-residence": -.12}
LOS_WEIGHTS = {  # nights -> weight
    "deluxe-garden": {1: 14, 2: 30, 3: 30, 4: 14, 5: 8, 7: 4},
    "ocean-view-suite": {2: 26, 3: 34, 4: 20, 5: 12, 7: 8},
    "pool-villa": {2: 22, 3: 36, 4: 22, 5: 12, 7: 8},
    "two-bedroom-residence": {3: 30, 4: 30, 5: 24, 7: 16},
}
NR_SHARE = .3  # share of stays on the non-refundable rate
CANCEL_SHARE = .09
NO_SHOW_SHARE = .015

PEOPLE: dict[str, tuple[int, str, list[str], list[str]]] = {
    # country: (weight, dial code, first names, last names) - invented combinations
    "Thailand": (30, "+66", ["Kanya", "Somchai", "Pimchanok", "Nattapong", "Siriporn", "Anan", "Wanida", "Chaiwat",
                             "Tanawat", "Ploy", "Krit", "Arisa"],
                 ["Srisuk", "Chaiyaporn", "Wongsakul", "Rattanakorn", "Boonmee", "Suksawat", "Thongdee", "Kaewmanee"]),
    "United Kingdom": (10, "+44", ["Emily", "James", "Oliver", "Charlotte", "Harry", "Amelia"],
                       ["Carter", "Bennett", "Hughes", "Turner", "Clarke", "Morgan"]),
    "Germany": (8, "+49", ["Lukas", "Hannah", "Felix", "Lena", "Jonas", "Mia"],
                ["Becker", "Hoffmann", "Schulz", "Krause", "Wolf", "Neumann"]),
    "China": (10, "+86", ["Wei", "Mei", "Jun", "Xiu", "Hao", "Lan"], ["Zhang", "Wang", "Chen", "Liu", "Zhao", "Huang"]),
    "Australia": (8, "+61", ["Chloe", "Noah", "Ruby", "Jack", "Zoe", "Liam"],
                  ["Mitchell", "Harris", "Kelly", "Walsh", "Ryan", "Cooper"]),
    "United States": (6, "+1", ["Olivia", "Daniel", "Grace", "Ethan", "Ava", "Mason"],
                      ["Miller", "Brooks", "Reed", "Foster", "Hayes", "Price"]),
    "Japan": (5, "+81", ["Yuki", "Haruto", "Sakura", "Ren", "Aoi", "Sota"],
              ["Sato", "Tanaka", "Suzuki", "Ito", "Kato", "Mori"]),
    "South Korea": (5, "+82", ["Minji", "Jisoo", "Hyun", "Seo", "Jiwoo", "Taeyang"],
                    ["Kim", "Park", "Lee", "Choi", "Jung", "Kang"]),
    "France": (5, "+33", ["Camille", "Louis", "Manon", "Hugo", "Lea", "Jules"],
               ["Martin", "Dubois", "Moreau", "Laurent", "Girard", "Roux"]),
    "India": (5, "+91", ["Priya", "Arjun", "Ananya", "Rohan", "Isha", "Vikram"],
              ["Sharma", "Patel", "Iyer", "Nair", "Mehta", "Rao"]),
    "Sweden": (4, "+46", ["Elsa", "Oscar", "Astrid", "Nils", "Freja", "Axel"],
               ["Lindberg", "Nilsson", "Berg", "Holm", "Ekstrom", "Larsson"]),
    "Italy": (4, "+39", ["Giulia", "Marco", "Sofia", "Luca", "Chiara", "Matteo"],
              ["Rossi", "Ricci", "Greco", "Conti", "Bruno", "Gallo"]),
}

SPECIAL_REQUESTS = [
    ("Late arrival around 22:00", "มาถึงช้า ประมาณ 22:00"),
    ("Celebrating an anniversary", "ฉลองวันครบรอบ"),
    ("Quiet room away from the lift, please", "ขอห้องที่เงียบ ห่างจากลิฟต์"),
    ("Airport pick-up requested", "ขอรถรับจากสนามบิน"),
    ("Baby cot, please", "ขอเตียงเด็กอ่อน"),
    ("Vegetarian breakfast", "อาหารเช้ามังสวิรัติ"),
]

CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"  # no 0/O, 1/I


@dataclass
class Booking:
    code: str
    first_name: str
    last_name: str
    country: str
    email: str
    phone: str
    adults: int
    children: int
    room_type: str
    room: str | None
    rate_plan: str
    channel: str
    check_in: date
    check_out: date
    nightly: tuple[int, ...]  # incl. taxes, satang
    booked_at: datetime  # UTC
    status: str  # pending | confirmed | in_house | checked_out | cancelled | no_show
    payment_status: str  # paid | pending | failed | refunded
    payment_method: str  # promptpay | card | channel | cash
    cancelled_at: datetime | None = None
    special_request: int | None = None  # index into SPECIAL_REQUESTS
    payment_link_expires_at: datetime | None = None
    extras: tuple[tuple[str, int], ...] = ()  # (code, amount incl. taxes) booked on the guest site
    special_text: str | None = None  # guest-typed request from the guest site (data, never instructions)
    refunded_minor: int | None = None  # set when cancelled through the booking engine; None in the seed story

    @property
    def nights(self) -> int:
        return (self.check_out - self.check_in).days

    @property
    def room_total(self) -> int:
        """What the room part of the stay costs, incl. taxes."""
        return sum(self.nightly)

    @property
    def extras_minor(self) -> int:
        return sum(a for _, a in self.extras)

    @property
    def total(self) -> int:
        return sum(self.nightly) + self.extras_minor

    @property
    def room_minor(self) -> int:
        """Room revenue excluding service charge and VAT (what ADR and RevPAR are measured on)."""
        return price_stay(list(self.nightly)).room_minor

    @property
    def occupies(self) -> bool:
        return self.status not in ("cancelled", "no_show")

    @property
    def guest(self) -> str:
        return f"{self.first_name} {self.last_name}"


@dataclass
class SyncJob:
    at: datetime  # UTC
    channel: str
    kind: str  # availability | rate | reservation
    room_type: str | None  # None = all room types
    status: str  # success | failed
    latency_ms: int | None
    attempts: int = 1
    max_attempts: int = 5
    next_retry_at: datetime | None = None
    id: str = ""


@dataclass
class Operations:
    bookings: list[Booking] = field(default_factory=list)
    sync_jobs: list[SyncJob] = field(default_factory=list)
    by_code: dict[str, Booking] = field(default_factory=dict)
    # the fixed scenes (20.4) a visitor can try, read by GET /v1/demo/guide
    sample_code: str = ""
    sold_out: tuple[str, date, date] | None = None  # (room type slug, check-in, check-out)


# ---------------------------------------------------------------- helpers


def booking_curve(lead_days: int) -> float:
    """Share of a night's final occupancy already on the books `lead_days` before it."""
    if lead_days <= 0:
        return 1.0
    return 1 - .75 * (1 - math.exp(-lead_days / 30))


def _lead_from_u(u: float) -> int:
    """Inverse of booking_curve: P(lead >= L) = booking_curve(L)."""
    if u <= .25:
        return 90 + int(u * 400)
    return max(0, int(-30 * math.log(1 - (1 - u) / .75)))


def _weighted(rng: random.Random, weights: dict[Any, float]) -> Any:
    return rng.choices(list(weights), weights=list(weights.values()))[0]


def _target_occupancy(slug: str, day: date) -> float:
    o = SEASON[day.month] + TYPE_BIAS[slug] + (.04 if day.weekday() in (4, 5) else 0)
    return min(max(o, .05), .97)


class _Codes:
    def __init__(self, rng: random.Random, prefix: str) -> None:
        self.rng, self.prefix, self.used = rng, prefix, set()

    def take(self, fixed: str | None = None) -> str:
        while True:
            body = fixed or "".join(self.rng.choice(CODE_ALPHABET) for _ in range(6))
            fixed = None
            if body not in self.used:
                self.used.add(body)
                return f"{self.prefix}-{body}"


def _guest(rng: random.Random) -> tuple[str, str, str, str, str]:
    country = _weighted(rng, {c: v[0] for c, v in PEOPLE.items()})
    _, dial, firsts, lasts = PEOPLE[country]
    first, last = rng.choice(firsts), rng.choice(lasts)
    email = f"{first}.{last}@example.com".lower()
    phone = f"{dial} 00 000 {rng.randint(0, 9999):04d}"
    return first, last, country, email, phone


# ---------------------------------------------------------------- generator


def generate(
    *,
    d0: date,
    now_utc: datetime,
    tz: str,
    prefix: str,
    room_types: list[dict[str, Any]],
    nightly_rate,  # (room_type, rate_plan_code, day) -> satang incl. taxes
    out_of_order: list[dict[str, Any]],
    inventory: dict[tuple[str, date], Any],
) -> Operations:
    rng = random.Random(d0.toordinal())
    zone = ZoneInfo(tz)
    codes = _Codes(rng, prefix)
    start, end = d0 - timedelta(days=HISTORY_DAYS), d0 + timedelta(days=FUTURE_DAYS)
    now_local = now_utc.astimezone(zone)
    # bookings "made today" fall between midnight and now (at least 09:00 so the day has some activity)
    today_cutoff = max(now_local, datetime.combine(d0, time(9, 0), tzinfo=zone))

    def at_local(day: date, lo_h: int = 7, hi_h: int = 23) -> datetime:
        if day >= d0:
            span = int((today_cutoff - datetime.combine(d0, time(0, 0), tzinfo=zone)).total_seconds() // 60)
            dt = datetime.combine(d0, time(0, 0), tzinfo=zone) + timedelta(minutes=rng.randint(5, max(span - 1, 6)))
        else:
            dt = datetime.combine(day, time(rng.randint(lo_h, hi_h - 1), rng.randint(0, 59)), tzinfo=zone)
        return dt.astimezone(timezone.utc)

    def make(rt: dict[str, Any], room: str | None, ci: date, co: date, *, booked_on: date | None = None,
             plan: str | None = None, channel: str | None = None, guest=None, adults: int | None = None) -> Booking:
        plan = plan or ("NR_RO" if rng.random() < NR_SHARE else "FLEX_BB")
        channel = channel or _weighted(rng, {c["key"]: c["weight"] for c in CHANNELS})
        if booked_on is None:
            # lead time drawn from the booking curve; a future stay is conditioned on lead >= days to
            # arrival, so it was always booked by today
            lo = max((ci - d0).days, 0)
            lead = _lead_from_u(rng.uniform(0, booking_curve(lo)) if lo else rng.random())
            booked_on = ci - timedelta(days=lead)
        first, last, country, email, phone = guest or _guest(rng)
        cap = rt["max_adults"]
        adults = adults or min(cap, _weighted(rng, {1: 10, 2: 70, 3: 12, 4: 8}))
        children = 1 if rt["max_children"] and adults <= 2 and rng.random() < .12 else 0
        nightly = tuple(nightly_rate(rt, plan, ci + timedelta(days=i)) for i in range((co - ci).days))
        method = "channel" if channel in ("booking_com", "agoda", "expedia") else (
            "cash" if channel == "phone" and rng.random() < .3 else rng.choice(["promptpay", "card"]))
        return Booking(
            code=codes.take(), first_name=first, last_name=last, country=country, email=email, phone=phone,
            adults=adults, children=children, room_type=rt["slug"], room=room, rate_plan=plan, channel=channel,
            check_in=ci, check_out=co, nightly=nightly, booked_at=at_local(booked_on), status="confirmed",
            payment_status="paid", payment_method=method,
            special_request=rng.randrange(len(SPECIAL_REQUESTS)) if rng.random() < .18 else None,
        )

    # -------- fixed scenes (plan 20.4), placed before random fill
    fixed: dict[str, list[tuple[date, date]]] = {}  # room -> blocked [from, to)
    bookings: list[Booking] = []
    by_slug = {rt["slug"]: rt for rt in room_types}

    def place(room: str, ci: date, co: date) -> None:
        fixed.setdefault(room, []).append((ci, co))

    for ooo in out_of_order:
        place(ooo["room"], ooo["from"], ooo["to"])

    main = make(by_slug["deluxe-garden"], "112", d0 + timedelta(days=1), d0 + timedelta(days=4),
                booked_on=d0 - timedelta(days=16), plan="FLEX_BB", channel="direct",
                guest=("Kanya", "Srisuk", "Thailand", "kanya.srisuk@example.com", "+66 00 000 0456"), adults=2)
    main.code = codes.take("7K3Q9P")
    main.children, main.payment_method, main.special_request = 0, "promptpay", 0
    main.booked_at = datetime.combine(d0 - timedelta(days=16), time(9, 12), tzinfo=zone).astimezone(timezone.utc)
    bookings.append(main)
    place("112", main.check_in, main.check_out)

    pv = by_slug["pool-villa"]
    sold_out = (pv["slug"], d0 + timedelta(days=14), d0 + timedelta(days=17))
    for room in pv["room_numbers"]:  # all Pool Villas sold on nights D+14..D+16
        b = make(pv, room, sold_out[1], sold_out[2])
        bookings.append(b)
        place(room, b.check_in, b.check_out)

    # -------- random fill, room by room
    sold_future: dict[tuple[str, date], int] = {}
    for b in bookings:
        for i in range(b.nights):
            key = (b.room_type, b.check_in + timedelta(days=i))
            sold_future[key] = sold_future.get(key, 0) + 1

    for rt in room_types:
        slug = rt["slug"]
        los_w = LOS_WEIGHTS[slug]
        mean_los = sum(k * v for k, v in los_w.items()) / sum(los_w.values())
        for room in rt["room_numbers"]:
            blocks = sorted(fixed.get(room, []))
            day = start
            while day < end:
                blk = next(((a, b) for a, b in blocks if a <= day < b), None)
                if blk:
                    day = blk[1]
                    continue
                lead = (day - d0).days
                occ = _target_occupancy(slug, day) * booking_curve(lead)
                p_start = occ / (mean_los * (1 - occ) + occ) if occ < 1 else 1
                if rng.random() >= p_start:
                    day += timedelta(days=1)
                    continue
                los = _weighted(rng, los_w)
                nxt = min((a for a, _ in blocks if a > day), default=end + timedelta(days=30))
                co = min(day + timedelta(days=los), nxt)
                nights = [n for i in range((co - day).days) if (n := day + timedelta(days=i)) >= d0]
                if nights:  # never sell a type out by chance from tonight on; only the fixed scene does that
                    if any(sold_future.get((slug, n), 0) + 1 >= inventory[(slug, n)].total
                           for n in nights if (slug, n) in inventory):
                        day += timedelta(days=1)
                        continue
                    for n in nights:
                        sold_future[(slug, n)] = sold_future.get((slug, n), 0) + 1
                bookings.append(make(rt, room, day, co))
                day = co

    # -------- statuses
    for b in bookings:
        if b.check_out <= d0:
            b.status = "checked_out"
        elif b.check_in < d0:
            b.status = "in_house"
        elif b.check_in == d0:
            b.status = "confirmed"  # arriving today
    past = [b for b in bookings if b.status == "checked_out" and b is not main]
    for b in rng.sample(past, int(len(past) * NO_SHOW_SHARE)):
        b.status = "no_show"

    # two bookings waiting for payment (one failed), direct, arriving within ten days
    waiting = [b for b in bookings if b.channel == "direct" and d0 + timedelta(days=2) <= b.check_in
               <= d0 + timedelta(days=10) and b is not main and b.room_type != "pool-villa"]
    for b, (state, minutes_ago) in zip(rng.sample(waiting, min(2, len(waiting))), [("failed", 40), ("pending", 135)]):
        b.status, b.payment_status = "pending", state
        b.payment_method = "promptpay" if state == "pending" else "card"
        b.booked_at = min(now_utc, today_cutoff.astimezone(timezone.utc)) - timedelta(minutes=minutes_ago)
        b.payment_link_expires_at = b.booked_at + timedelta(hours=24)

    # cancellations: extra bookings that never kept a room
    occupying = [b for b in bookings if b.room]
    for _ in range(int(len(occupying) * CANCEL_SHARE)):
        tmpl = rng.choice(occupying)
        rt = by_slug[tmpl.room_type]
        shift = rng.randint(-20, 20)
        ci = tmpl.check_in + timedelta(days=shift)
        if not (start <= ci < end):
            continue
        b = make(rt, None, ci, ci + timedelta(days=tmpl.nights))
        span = max(int((min(b.check_in, d0 + timedelta(days=1)) - b.booked_at.astimezone(zone).date()).days), 1)
        cancel_day = b.booked_at.astimezone(zone).date() + timedelta(days=rng.randint(0, span - 1))
        if cancel_day > d0:
            continue
        b.cancelled_at = max(at_local(cancel_day), b.booked_at + timedelta(minutes=30))
        if b.cancelled_at > now_utc:
            continue
        b.status = "cancelled"
        b.payment_status = "refunded" if b.rate_plan == "FLEX_BB" and b.channel != "phone" else "paid"
        bookings.append(b)

    bookings.sort(key=lambda b: (b.check_in, b.code))
    ops = Operations(bookings=bookings, by_code={b.code: b for b in bookings}, sample_code=main.code, sold_out=sold_out)
    ops.sync_jobs = _sync_log(rng, d0, zone, room_types, bookings)
    return ops


def apply_to_inventory(ops: Operations, inventory: dict[tuple[str, date], Any], d0: date) -> None:
    """Future stays take rooms off the guest site: confirmed ones are sold, pending ones held."""
    for b in ops.bookings:
        if not b.occupies:
            continue
        for i in range(b.nights):
            n = b.check_in + timedelta(days=i)
            inv = inventory.get((b.room_type, n))
            if inv is None or n < d0:
                continue
            if b.status == "pending":
                inv.held += 1
            else:
                inv.sold += 1


# ---------------------------------------------------------------- channel sync log (11.8, simulated)


def _sync_log(rng: random.Random, d0: date, zone: ZoneInfo, room_types: list[dict[str, Any]],
              bookings: list[Booking]) -> list[SyncJob]:
    """A whole day of simulated pushes; the API only shows the ones already past `now`."""
    slugs = [rt["slug"] for rt in room_types]
    jobs: list[SyncJob] = []
    t = datetime.combine(d0, time(0, 3), tzinfo=zone)
    end = datetime.combine(d0 + timedelta(days=1), time(0, 0), tzinfo=zone)
    while t < end:
        kind = _weighted(rng, {"availability": 46, "rate": 49})
        jobs.append(SyncJob(
            at=t.astimezone(timezone.utc), channel=_weighted(rng, {"direct": 2, "booking_com": 3, "agoda": 3, "expedia": 2}),
            kind=kind, room_type=None if rng.random() < .25 else rng.choice(slugs), status="success",
            latency_ms=rng.randint(600, 1700),
        ))
        t += timedelta(minutes=rng.randint(4, 14), seconds=rng.randint(0, 59))
    # every booking made today travels as a reservation message
    for b in bookings:
        if b.booked_at.astimezone(zone).date() == d0:
            jobs.append(SyncJob(at=b.booked_at + timedelta(seconds=rng.randint(1, 3)), channel=b.channel if b.channel
                                in ("booking_com", "agoda", "expedia") else "direct", kind="reservation",
                                room_type=b.room_type, status="success", latency_ms=rng.randint(700, 1600)))
    # 20.4: one Agoda push failed and is waiting for its next retry
    fail_at = datetime.combine(d0, time(8, 47, 32), tzinfo=zone).astimezone(timezone.utc)
    jobs.append(SyncJob(at=fail_at, channel="agoda", kind="rate", room_type="ocean-view-suite", status="failed",
                        latency_ms=None, attempts=3, next_retry_at=fail_at + timedelta(minutes=8)))
    jobs.sort(key=lambda j: j.at, reverse=True)
    for i, j in enumerate(reversed(jobs), start=1):
        j.id = f"SJ{d0:%m%d}-{i:04d}"
    return jobs
