"""Booking engine of the guest site (plan 7.2, 10.2, 10.5, 11.1, 11.2).

search -> quote -> hold (15 min) -> booking (pending_payment) -> payment (test mode) -> confirmed
                                                                  -> cancel (penalty from the timeline)

* Prices come only from the seed rates through the pricing engine, and a quote is a snapshot: the
  hold re-prices the stay and refuses a changed price (rule 14, "price shown = price charged").
* Inventory changes happen under one lock, checked and applied together, so the last room can only
  be held once (rule 12; plan 11.1 does the same with a conditional UPDATE in PostgreSQL).
* State changes go through the booking state machine (10.5) and take an Idempotency-Key (rule 10).
* Guest bookings also appear in the back office (`data.ops`), so the demo tells one story.
* No card data ever reaches this module (rule 23): payment is a test-mode simulation.

Everything lives in memory next to the seed data and resets with it every day (plan 8.6).
"""

from __future__ import annotations

import hashlib
import hmac
import json
import re
import secrets
import threading
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta, timezone
from typing import Any, Callable
from zoneinfo import ZoneInfo

from app.core.errors import ApiProblem
from app.core.i18n import t
from app.modules.pricing.domain import (
    FlexiblePolicy,
    PenaltyStage,
    cancellation_timeline,
    price_items,
    restriction_violation,
)
from seeds.demo import SeedData
from seeds.operations import CODE_ALPHABET, Booking

HOLD_TTL = timedelta(minutes=15)
QUOTE_TTL = timedelta(minutes=30)
IDEMPOTENCY_TTL = timedelta(hours=24)
MAX_ACTIVE_HOLDS = 200  # demo protection against bots parking rooms (plan 14, API6)
MAX_QUOTES = 5_000
MAX_ROOMS = 4
MAX_NIGHTS = 30
MAX_EXTRAS = 10
NEAREST_WINDOW_DAYS = 21
NEAREST_LIMIT = 3
SELF_SERVICE_CHANNELS = ("direct", "phone")  # OTA bookings are changed on the OTA

INCLUDES = {
    "breakfast": {"en": "Breakfast included", "th": "รวมอาหารเช้า"},
    "room_only": {"en": "Room only", "th": "ไม่รวมอาหาร"},
}
OPS_STATUS = {  # back-office status -> guest-facing status (10.5)
    "pending": "pending_payment",
    "confirmed": "confirmed",
    "in_house": "checked_in",
    "checked_out": "checked_out",
    "cancelled": "cancelled",
    "no_show": "no_show",
}
REQUEST_OPTIONS = ("late_arrival", "early_check_in", "high_floor", "twin_beds", "baby_cot", "celebration")
_OFFER = re.compile(r"^([a-z0-9-]{1,64})~([A-Z][A-Z0-9_]{1,15})~(\d{4}-\d{2}-\d{2})~(\d{4}-\d{2}-\d{2})~(\d{1,2})~(\d{1,2})~(\d)$")


def _iso(dt: datetime | None) -> str | None:
    return dt.isoformat() if dt else None


# ---------------------------------------------------------------- records


@dataclass(frozen=True)
class Stay:
    room_type: str
    rate_plan: str
    check_in: date
    check_out: date
    adults: int
    children: int
    rooms: int

    @property
    def nights(self) -> int:
        return (self.check_out - self.check_in).days

    @property
    def offer_id(self) -> str:
        """Readable and stateless: the offer is re-priced from it, never trusted (OWASP API3)."""
        return "~".join([self.room_type, self.rate_plan, self.check_in.isoformat(), self.check_out.isoformat(),
                         str(self.adults), str(self.children), str(self.rooms)])

    @staticmethod
    def parse(offer_id: str) -> "Stay":
        m = _OFFER.match(offer_id or "")
        if not m:
            raise ApiProblem(422, "VALIDATION_ERROR", "Invalid offer", "offer_id is malformed")
        try:
            ci, co = date.fromisoformat(m[3]), date.fromisoformat(m[4])
        except ValueError:
            raise ApiProblem(422, "VALIDATION_ERROR", "Invalid offer", "offer_id has an invalid date") from None
        return Stay(m[1], m[2], ci, co, int(m[5]), int(m[6]), int(m[7]))


@dataclass
class QuoteRec:
    id: str
    stay: Stay
    nightly: tuple[int, ...]  # per night, all rooms, incl. taxes
    extras: tuple[tuple[str, int, int], ...]  # (code, quantity, amount incl. taxes)
    total: int
    created_at: datetime
    expires_at: datetime
    price_hash: str


@dataclass
class HoldRec:
    id: str
    quote: QuoteRec
    created_at: datetime
    expires_at: datetime
    status: str = "active"  # active | converted | released | expired
    booking_code: str | None = None


@dataclass
class WebBooking:
    code: str
    hold: HoldRec
    token: str
    guest: dict[str, Any]
    options: tuple[str, ...]
    note: str | None
    payment_method: str
    created_at: datetime
    status: str = "pending_payment"  # pending_payment | confirmed | expired | cancelled
    payment_status: str = "pending"  # pending | paid | failed | refunded
    paid_minor: int = 0
    refunded_minor: int = 0
    cancelled_at: datetime | None = None
    ops: list[Booking] = field(default_factory=list)

    @property
    def quote(self) -> QuoteRec:
        return self.hold.quote


# ---------------------------------------------------------------- engine


class BookingEngine:
    def __init__(self, data: SeedData, now: Callable[[], datetime]) -> None:
        self.data = data
        self.now = now
        self.lock = threading.RLock()
        self.quotes: dict[str, QuoteRec] = {}
        self.holds: dict[str, HoldRec] = {}
        self.bookings: dict[str, WebBooking] = {}
        self.tokens: dict[str, str] = {}  # booking code -> access token (magic link)
        self.idem: dict[str, tuple[str, str, int, Any, datetime]] = {}
        prop = data.hotel["property"]
        self.tz = prop["timezone"]
        self.zone = ZoneInfo(self.tz)
        self.currency = prop["currency"]
        self.check_in_time = time.fromisoformat(prop["checkInTime"])
        self.prefix = data.hotel["bookingCodePrefix"]

    # ------------------------------------------------------------ lookups

    def _rt(self, slug: str) -> dict[str, Any] | None:
        return next((r for r in self.data.room_types if r["slug"] == slug), None)

    def _plan(self, code: str) -> dict[str, Any] | None:
        return next((p for p in self.data.rate_plans if p["code"] == code and p["is_public"]), None)

    def _last_night(self) -> date:
        return self.data.d0 + timedelta(days=self.data.horizon_days)

    def _check_dates(self, ci: date, co: date) -> None:
        if co <= ci:
            raise ApiProblem(422, "VALIDATION_ERROR", "Invalid stay", "check_out must be after check_in")
        if (co - ci).days > MAX_NIGHTS:
            raise ApiProblem(422, "VALIDATION_ERROR", "Stay too long", f"At most {MAX_NIGHTS} nights")
        if ci < self.data.d0 or co > self._last_night() + timedelta(days=1):
            raise ApiProblem(422, "VALIDATION_ERROR", "Dates outside the bookable window",
                             f"Bookable from {self.data.d0.isoformat()} for {self.data.horizon_days} days")

    @staticmethod
    def _check_party(adults: int, children: int, rooms: int) -> None:
        if not (1 <= rooms <= MAX_ROOMS) or adults < rooms or adults > 10 or not (0 <= children <= 10):
            raise ApiProblem(422, "VALIDATION_ERROR", "Invalid party",
                             f"1 to {MAX_ROOMS} rooms, at least one adult per room, at most 10 adults and 10 children")

    @staticmethod
    def _fits(rt: dict[str, Any], s: Stay) -> bool:
        per = lambda n: -(-n // s.rooms)  # noqa: E731 - ceil division: guests are spread over the rooms
        return (per(s.adults) <= rt["max_adults"] and per(s.children) <= rt["max_children"]
                and per(s.adults + s.children) <= rt["max_occupancy"])

    def _units(self, slug: str, ci: date, co: date) -> int | None:
        """Rooms of a type free on every night of the stay; None when a night is outside the inventory."""
        days = [self.data.inventory.get((slug, ci + timedelta(days=i))) for i in range((co - ci).days)]
        return None if any(d is None for d in days) else min(d.available for d in days)  # type: ignore[union-attr]

    def _nightly(self, s: Stay) -> tuple[int, ...]:
        return tuple(self.data.rates[(s.rate_plan, s.room_type, s.check_in + timedelta(days=i))] * s.rooms
                     for i in range(s.nights))

    def _policy(self, plan: dict[str, Any]) -> FlexiblePolicy | None:
        c = plan["cancellation"]
        return FlexiblePolicy(c["free_days_before"]) if c["type"] == "flexible" else None

    def _timeline(self, s: Stay, nightly: tuple[int, ...], booked_at: datetime) -> list[PenaltyStage]:
        plan = self._plan(s.rate_plan) or next(p for p in self.data.rate_plans if p["code"] == s.rate_plan)
        return cancellation_timeline(check_in=s.check_in, nightly_incl_minor=list(nightly), property_tz=self.tz,
                                     booked_at_utc=booked_at, policy=self._policy(plan),
                                     check_in_time=self.check_in_time)

    def _blocker(self, s: Stay) -> str | None:
        """Why this exact stay cannot be sold now (None = it can)."""
        rt = self._rt(s.room_type)
        if rt is None or self._plan(s.rate_plan) is None:
            return "NOT_FOUND"
        if not self._fits(rt, s):
            return "OCCUPANCY_EXCEEDED"
        if restriction_violation(s.check_in, s.check_out, {}):  # no restrictions in the seed yet (ARI 11.4)
            return "RESTRICTED"
        units = self._units(s.room_type, s.check_in, s.check_out)
        if units is None or units < s.rooms:
            return "SOLD_OUT"
        return None

    # ------------------------------------------------------------ housekeeping

    def sweep(self) -> None:
        """Expire holds (and their unpaid bookings) and old quotes. Phase 3 moves this to a worker (11.1)."""
        now = self.now()
        with self.lock:
            for h in list(self.holds.values()):
                if h.status == "active" and h.expires_at <= now:
                    self._release(h, "expired")
            for q in [q for q in self.quotes.values() if q.expires_at <= now]:
                del self.quotes[q.id]
            for k in [k for k, v in self.idem.items() if v[4] <= now]:
                del self.idem[k]

    def _release(self, h: HoldRec, status: str) -> None:
        s = h.quote.stay
        for i in range(s.nights):
            inv = self.data.inventory.get((s.room_type, s.check_in + timedelta(days=i)))
            if inv is not None:
                inv.held = max(inv.held - s.rooms, 0)
        h.status = status
        b = self.bookings.get(h.booking_code or "")
        if b and b.status == "pending_payment":
            b.status = "expired"
            for o in b.ops:  # an unpaid booking that lapsed was never a stay: off the back office
                self.data.ops.bookings.remove(o)
                self.data.ops.by_code.pop(o.code, None)
            b.ops = []

    def idempotent(self, key: str | None, scope: str, payload: Any, run: Callable[[], tuple[int, Any]]) -> tuple[int, Any]:
        """Same key + same request = the first response again; same key + another request = 422 (11.2)."""
        if not key or not (16 <= len(key) <= 128):
            raise ApiProblem(422, "VALIDATION_ERROR", "Idempotency-Key required", "A key of 16 to 128 characters")
        digest = hashlib.sha256(json.dumps(payload, sort_keys=True, default=str).encode()).hexdigest()
        with self.lock:
            seen = self.idem.get(key)
            if seen:
                if seen[0] != scope or seen[1] != digest:
                    raise ApiProblem(422, "IDEMPOTENCY_KEY_REUSED", "Idempotency-Key reused",
                                     "This key was used for a different request")
                return seen[2], seen[3]
            status, body = run()
            self.idem[key] = (scope, digest, status, body, self.now() + IDEMPOTENCY_TTL)
            return status, body

    # ------------------------------------------------------------ search

    def offer(self, s: Stay, lang: str, units: int) -> dict[str, Any]:
        plan = self._plan(s.rate_plan)
        assert plan is not None
        nightly = self._nightly(s)
        br = price_items([("room", sum(nightly))], currency=self.currency)
        stages = self._timeline(s, nightly, self.now())
        free = next((x for x in stages if x.kind == "free"), None)
        return {
            "offer_id": s.offer_id,
            "room_type_slug": s.room_type,
            "rate_plan": {"code": plan["code"], "name": t(plan["name"], lang), "meal_plan": plan["meal_plan"],
                          "refundable": plan["cancellation"]["type"] != "non_refundable",
                          "includes_label": t(INCLUDES[plan["meal_plan"]], lang)},
            "rooms": s.rooms,
            "nights": s.nights,
            "available_units": units,
            "nightly": [{"date": (s.check_in + timedelta(days=i)).isoformat(), "amount_minor": a}
                        for i, a in enumerate(nightly)],
            "room_minor": br.lines[0][1],
            "taxes_fees": [{"code": x.code, "label": x.label, "amount_minor": x.amount_minor} for x in br.taxes],
            "total_minor": br.total_minor,
            "cancellation": {
                "kind": "free_until" if free else ("non_refundable" if self._policy(plan) is None else "penalty_now"),
                "free_until": _iso(free.until_utc) if free else None,
                "timeline": [{"until": _iso(x.until_utc), "penalty_minor": x.penalty_minor, "kind": x.kind}
                             for x in stages],
            },
            "payment": {"type": "full", "due_now_minor": br.total_minor},
        }

    def search(self, ci: date, co: date, adults: int, children: int, rooms: int, lang: str) -> dict[str, Any]:
        self._check_dates(ci, co)
        self._check_party(adults, children, rooms)
        self.sweep()
        offers: list[dict[str, Any]] = []
        unavailable: list[dict[str, Any]] = []
        for rt in sorted(self.data.room_types, key=lambda r: r["sort_order"]):
            stays = [Stay(rt["slug"], p["code"], ci, co, adults, children, rooms)
                     for p in self.data.rate_plans if p["is_public"]]
            reason = self._blocker(stays[0])
            if reason:
                unavailable.append({"room_type_slug": rt["slug"], "reason": reason,
                                    "nearest_available": self._nearest(stays[0]) if reason == "SOLD_OUT" else []})
                continue
            units = self._units(rt["slug"], ci, co) or 0
            offers += [self.offer(s, lang, units) for s in stays]
        return {"check_in": ci.isoformat(), "check_out": co.isoformat(), "nights": (co - ci).days,
                "adults": adults, "children": children, "rooms": rooms, "currency": self.currency,
                "offers": offers, "unavailable": unavailable}

    def _nearest(self, s: Stay) -> list[dict[str, Any]]:
        """Closest stays of the same length that can be sold, priced at the best available rate (20.3)."""
        found: list[Stay] = []
        for k in range(1, NEAREST_WINDOW_DAYS + 1):
            for shift in (k, -k):
                ci = s.check_in + timedelta(days=shift)
                cand = Stay(s.room_type, s.rate_plan, ci, ci + timedelta(days=s.nights), s.adults, s.children, s.rooms)
                if ci >= self.data.d0 and cand.check_out <= self._last_night() and self._blocker(cand) is None:
                    found.append(cand)
            if len(found) >= NEAREST_LIMIT:
                break
        return [{"check_in": c.check_in.isoformat(), "check_out": c.check_out.isoformat(),
                 "total_minor": sum(self._nightly(c))}
                for c in sorted(found[:NEAREST_LIMIT], key=lambda c: c.check_in)]

    # ------------------------------------------------------------ extras and quotes

    def _stay_from_offer(self, offer_id: str) -> Stay:
        s = Stay.parse(offer_id)
        self._check_dates(s.check_in, s.check_out)
        self._check_party(s.adults, s.children, s.rooms)
        if self._rt(s.room_type) is None or self._plan(s.rate_plan) is None:
            raise ApiProblem(404, "NOT_FOUND", "Offer not found")
        return s

    def _extra_amount(self, x: dict[str, Any], s: Stay) -> tuple[int, int]:
        qty = {"per_booking": 1, "per_room": s.rooms, "per_adult_per_night": s.adults * s.nights}[x["unit"]]
        return qty, x["amount"] * qty

    def extras(self, offer_id: str, lang: str) -> list[dict[str, Any]]:
        s = self._stay_from_offer(offer_id)
        meal = self._plan(s.rate_plan)["meal_plan"]  # type: ignore[index]
        out = []
        for x in self.data.extras:
            if x.get("only_meal_plan") and x["only_meal_plan"] != meal:
                continue
            qty, amount = self._extra_amount(x, s)
            out.append({"code": x["code"], "name": t(x["name"], lang), "description": t(x["description"], lang),
                        "icon": x["icon"], "unit": x["unit"], "unit_amount_minor": x["amount"], "quantity": qty,
                        "amount_minor": amount})
        return out

    def create_quote(self, offer_id: str, extra_codes: list[str]) -> QuoteRec:
        s = self._stay_from_offer(offer_id)
        codes = list(dict.fromkeys(extra_codes))[:MAX_EXTRAS]
        allowed = {x["code"] for x in self.extras(offer_id, "en")}
        if any(c not in allowed for c in codes):
            raise ApiProblem(422, "VALIDATION_ERROR", "Unknown extra", "An extra is not offered for this stay")
        reason = self._blocker(s)
        if reason == "SOLD_OUT":
            raise ApiProblem(409, "ROOM_SOLD_OUT", "Sold out", "This room is no longer available for these dates")
        if reason:
            raise ApiProblem(409 if reason == "RESTRICTED" else 422, reason if reason != "RESTRICTED" else "RESTRICTION_CLOSED",
                             "Offer not available")
        nightly = self._nightly(s)
        by_code = {x["code"]: x for x in self.data.extras}
        extras = tuple((c, *self._extra_amount(by_code[c], s)) for c in codes)
        total = sum(nightly) + sum(a for _, _, a in extras)
        now = self.now()
        fingerprint = json.dumps([s.offer_id, nightly, extras, total])
        q = QuoteRec(id=f"q_{secrets.token_urlsafe(12)}", stay=s, nightly=nightly, extras=extras, total=total,
                     created_at=now, expires_at=now + QUOTE_TTL,
                     price_hash=hashlib.sha256(fingerprint.encode()).hexdigest()[:16])
        with self.lock:
            self.sweep()
            if len(self.quotes) >= MAX_QUOTES:
                raise ApiProblem(429, "RATE_LIMITED", "Too many open quotes", "Try again in a few minutes")
            self.quotes[q.id] = q
        return q

    def priced(self, q: QuoteRec, lang: str) -> dict[str, Any]:
        """Net lines (room, each extra), tax lines and total: the 'Your stay' box and the booking summary."""
        rt = self._rt(q.stay.room_type)
        by_code = {x["code"]: x for x in self.data.extras}
        items = [("room", sum(q.nightly))] + [(c, a) for c, _, a in q.extras]
        br = price_items(items, currency=self.currency)
        lines = [{"kind": "room", "code": q.stay.room_type, "label": t(rt["name"], lang) if rt else q.stay.room_type,
                  "quantity": q.stay.nights, "amount_minor": br.lines[0][1]}]
        for (c, qty, _), (_, net) in zip(q.extras, br.lines[1:]):
            lines.append({"kind": "extra", "code": c, "label": t(by_code[c]["name"], lang), "quantity": qty,
                          "amount_minor": net})
        return {"lines": lines,
                "taxes_fees": [{"code": x.code, "label": x.label, "amount_minor": x.amount_minor} for x in br.taxes],
                "total_minor": br.total_minor, "currency": self.currency}

    def quote_json(self, q: QuoteRec, lang: str) -> dict[str, Any]:
        s = q.stay
        units = self._units(s.room_type, s.check_in, s.check_out) or 0
        by_code = {x["code"]: x for x in self.extras(s.offer_id, lang)}
        return {
            "quote_id": q.id,
            "offer": self.offer(s, lang, units),
            "extras": [by_code[c] for c, _, _ in q.extras if c in by_code],
            **self.priced(q, lang),
            "payment": {"type": "full", "due_now_minor": q.total},
            "expires_at": _iso(q.expires_at),
            "price_hash": q.price_hash,
        }

    # ------------------------------------------------------------ holds (11.1)

    def create_hold(self, quote_id: str) -> HoldRec:
        now = self.now()
        with self.lock:
            self.sweep()
            q = self.quotes.get(quote_id)
            if q is None or q.expires_at <= now:
                raise ApiProblem(409, "QUOTE_EXPIRED", "Quote expired", "Please check the price again")
            s = q.stay
            if self._nightly(s) != q.nightly:  # the rate moved since the quote: never charge another price
                raise ApiProblem(409, "QUOTE_EXPIRED", "Price changed", "Please check the price again")
            if sum(1 for h in self.holds.values() if h.status == "active") >= MAX_ACTIVE_HOLDS:
                raise ApiProblem(429, "RATE_LIMITED", "Too many rooms on hold", "Try again in a few minutes")
            # check every night, then take them all: nothing is taken unless the whole stay fits
            if self._blocker(s) == "SOLD_OUT":
                raise ApiProblem(409, "ROOM_SOLD_OUT", "Sold out", "This room was just taken for these dates")
            for i in range(s.nights):
                self.data.inventory[(s.room_type, s.check_in + timedelta(days=i))].held += s.rooms
            h = HoldRec(id=f"h_{secrets.token_urlsafe(16)}", quote=q, created_at=now, expires_at=now + HOLD_TTL)
            self.holds[h.id] = h
            return h

    def get_hold(self, hold_id: str) -> HoldRec:
        self.sweep()
        h = self.holds.get(hold_id)
        if h is None:
            raise ApiProblem(404, "NOT_FOUND", "Hold not found")
        return h

    def release_hold(self, hold_id: str) -> None:
        with self.lock:
            h = self.holds.get(hold_id)
            if h is not None and h.status == "active" and h.booking_code is None:
                self._release(h, "released")

    def hold_json(self, h: HoldRec, lang: str) -> dict[str, Any]:
        return {"hold_id": h.id, "status": h.status, "expires_at": _iso(h.expires_at), "booking_code": h.booking_code,
                "quote": self.quote_json(h.quote, lang)}

    # ------------------------------------------------------------ bookings

    def _new_code(self) -> str:
        while True:
            code = f"{self.prefix}-{''.join(secrets.choice(CODE_ALPHABET) for _ in range(6))}"
            if code not in self.data.ops.by_code and code not in self.bookings:
                return code

    def create_booking(self, hold_id: str, guest: dict[str, Any], options: list[str], note: str | None,
                       method: str) -> WebBooking:
        now = self.now()
        with self.lock:
            h = self.get_hold(hold_id)
            if h.status != "active":
                raise ApiProblem(409, "HOLD_EXPIRED", "Hold expired", "Your rooms were released, please search again")
            if h.booking_code:  # one booking per hold; a retry with the same Idempotency-Key never gets here
                raise ApiProblem(409, "INVALID_STATE_TRANSITION", "Already booked")
            q, s = h.quote, h.quote.stay
            code = self._new_code()
            b = WebBooking(code=code, hold=h, token=secrets.token_urlsafe(24), guest=guest, options=tuple(options),
                           note=note, payment_method=method, created_at=now)
            per_room = tuple(n // s.rooms for n in q.nightly)
            extras = tuple((c, a) for c, _, a in q.extras)
            per = lambda n, i: n // s.rooms + (1 if i < n % s.rooms else 0)  # noqa: E731 - spread guests
            for i in range(s.rooms):  # one back-office record per room, like a PMS
                o = Booking(code=code if i == 0 else f"{code}-{i + 1}", first_name=guest["first_name"],
                            last_name=guest["last_name"], country=guest["country"], email=guest["email"],
                            phone=guest.get("phone") or "", adults=per(s.adults, i), children=per(s.children, i),
                            room_type=s.room_type, room=None, rate_plan=s.rate_plan, channel="direct",
                            check_in=s.check_in, check_out=s.check_out, nightly=per_room, booked_at=now,
                            status="pending", payment_status="pending", payment_method=method,
                            payment_link_expires_at=h.expires_at, extras=extras if i == 0 else (),
                            special_text=note)
                b.ops.append(o)
                self.data.ops.bookings.append(o)
                self.data.ops.by_code[o.code] = o
            h.booking_code = code
            self.bookings[code] = b
            self.tokens[code] = b.token
            return b

    def _free_room(self, slug: str, ci: date, co: date) -> str | None:
        rt = self._rt(slug)
        taken = {o.room for o in self.data.ops.bookings
                 if o.room and o.occupies and o.room_type == slug and o.check_in < co and ci < o.check_out}
        taken |= {x["room"] for x in self.data.out_of_order if x["from"] < co and ci < x["to"]}
        return next((r for r in rt["room_numbers"] if r not in taken), None) if rt else None

    def simulate_payment(self, code: str, token: str | None, outcome: str) -> WebBooking:
        """Test-mode gateway result (plan 7.5): what a webhook would report, without any money or card data."""
        with self.lock:
            self.sweep()
            b = self.bookings.get(code)
            if b is None or not token or not hmac.compare_digest(b.token, token):
                raise ApiProblem(404, "NOT_FOUND", "Booking not found")
            if b.status == "expired":
                raise ApiProblem(409, "HOLD_EXPIRED", "Payment window closed", "Your rooms were released")
            if b.status != "pending_payment":
                raise ApiProblem(409, "INVALID_STATE_TRANSITION", "Booking is not waiting for payment")
            if outcome == "failed":  # the guest may try again while the hold lasts (20.4: pending + failed)
                b.payment_status = "failed"
                for o in b.ops:
                    o.payment_status = "failed"
                return b
            s = b.quote.stay
            for i in range(s.nights):  # held -> sold in the same step as the status change (11.1)
                inv = self.data.inventory[(s.room_type, s.check_in + timedelta(days=i))]
                inv.held = max(inv.held - s.rooms, 0)
                inv.sold += s.rooms
            b.hold.status = "converted"
            b.status, b.payment_status, b.paid_minor = "confirmed", "paid", b.quote.total
            for o in b.ops:
                o.status, o.payment_status, o.payment_link_expires_at = "confirmed", "paid", None
                o.room = self._free_room(o.room_type, o.check_in, o.check_out)
            return b

    # ------------------------------------------------------------ access (OWASP API1)

    def authorize(self, code: str, email: str | None = None, token: str | None = None) -> tuple[list[Booking], WebBooking | None, bool]:
        """A booking opens with its code plus the guest's email or the magic-link token, nothing else."""
        self.sweep()
        code = (code or "").strip().upper()
        web = self.bookings.get(code)
        ops = web.ops if web and web.ops else [o for o in self.data.ops.bookings
                                                if o.code == code or o.code.startswith(f"{code}-")]
        known_email = web.guest["email"] if web else (ops[0].email if ops else None)
        ok = False
        if token and code in self.tokens:
            ok = hmac.compare_digest(self.tokens[code], token)
        elif email and known_email:
            ok = hmac.compare_digest(known_email.strip().lower().encode(), email.strip().lower().encode())
        if not ok or not (ops or web):
            raise ApiProblem(404, "NOT_FOUND", "Booking not found", "Check the booking code and email")
        return ops, web, bool(email and not token)

    def token_for(self, code: str) -> str:
        with self.lock:
            return self.tokens.setdefault(code, secrets.token_urlsafe(24))

    def _stage_now(self, stages: list[PenaltyStage]) -> PenaltyStage:
        now = self.now()
        return next(x for x in stages if x.until_utc is None or now <= x.until_utc)

    def _cancel_state(self, ops: list[Booking], web: WebBooking | None) -> dict[str, Any]:
        first = ops[0] if ops else None
        status = web.status if web else OPS_STATUS[first.status]  # type: ignore[union-attr]
        if web:
            nightly, stay, booked_at, paid = web.quote.nightly, web.quote.stay, web.created_at, web.paid_minor
            channel = "direct"
        else:
            assert first is not None
            nightly, booked_at, channel = first.nightly, first.booked_at, first.channel
            stay = Stay(first.room_type, first.rate_plan, first.check_in, first.check_out, first.adults,
                        first.children, 1)
            paid = sum(o.total for o in ops) if first.payment_status in ("paid", "refunded") else 0
        stages = self._timeline(stay, tuple(nightly), booked_at)
        arrival = datetime.combine(stay.check_in, self.check_in_time, tzinfo=self.zone).astimezone(timezone.utc)
        blocked = None
        if channel not in SELF_SERVICE_CHANNELS:
            blocked = "channel"
        elif status != "confirmed":
            blocked = "status"
        elif self.now() >= arrival:
            blocked = "arrived"
        elif first is not None and web is None and first.code == self.data.ops.sample_code:
            blocked = "sample"  # the demo guide sends every visitor here: keep it for the next one
        stage = self._stage_now(stages)
        penalty = min(stage.penalty_minor, paid)
        return {"stages": stages, "stage": stage, "penalty": penalty, "refund": max(paid - penalty, 0),
                "blocked": blocked, "channel": channel, "paid": paid}

    def cancellation_quote(self, code: str, token: str) -> dict[str, Any]:
        ops, web, _ = self.authorize(code, token=token)
        c = self._cancel_state(ops, web)
        nxt = next((x for x in c["stages"] if x.until_utc is not None and x.until_utc > self.now()), None)
        return {"penalty": {"amount_minor": c["penalty"], "currency": self.currency},
                "refund": {"amount_minor": c["refund"], "currency": self.currency},
                "valid_until": _iso(c["stage"].until_utc), "can_cancel": c["blocked"] is None,
                "blocked_reason": c["blocked"], "next_change": _iso(nxt.until_utc) if nxt else None}

    def cancel(self, code: str, token: str) -> tuple[list[Booking], WebBooking | None]:
        with self.lock:
            ops, web, _ = self.authorize(code, token=token)
            c = self._cancel_state(ops, web)
            if c["blocked"]:
                raise ApiProblem(409, "INVALID_STATE_TRANSITION", "This booking cannot be cancelled here",
                                 {"channel": "Booked through a travel site: please cancel there",
                                  "status": "Only confirmed bookings can be cancelled",
                                  "arrived": "Check-in time has passed: please contact the hotel",
                                  "sample": "The shared sample booking stays as it is: make a test booking to try"}[c["blocked"]])
            now = self.now()
            for n, o in enumerate(ops):
                o.refunded_minor = c["refund"] if n == 0 else 0  # the refund is booked once, on the first room
                for i in range(o.nights):
                    inv = self.data.inventory.get((o.room_type, o.check_in + timedelta(days=i)))
                    if inv is not None and o.check_in + timedelta(days=i) >= self.data.d0:
                        inv.sold = max(inv.sold - 1, 0)
                o.status, o.cancelled_at = "cancelled", now
                o.payment_status = "refunded" if c["refund"] else o.payment_status
            if web:
                web.status, web.cancelled_at, web.refunded_minor = "cancelled", now, c["refund"]
                web.payment_status = "refunded" if c["refund"] else web.payment_status
            return ops, web

    # ------------------------------------------------------------ guest view of a booking

    def booking_json(self, ops: list[Booking], web: WebBooking | None, lang: str,
                     with_token: bool = False) -> dict[str, Any]:
        first = ops[0] if ops else None
        if web:
            s, q = web.quote.stay, web.quote
            priced = self.priced(q, lang)
            guest = web.guest
            status, pay, method = web.status, web.payment_status, web.payment_method
            paid, refunded, booked_at, cancelled_at = web.paid_minor, web.refunded_minor, web.created_at, web.cancelled_at
            options, note, extras = list(web.options), web.note, [
                {"code": c, "name": t(next(x["name"] for x in self.data.extras if x["code"] == c), lang),
                 "quantity": qty, "amount_minor": a} for c, qty, a in q.extras]
        else:
            assert first is not None
            s = Stay(first.room_type, first.rate_plan, first.check_in, first.check_out,
                     sum(o.adults for o in ops), sum(o.children for o in ops), len(ops))
            nightly = tuple(sum(o.nightly[i] for o in ops) for i in range(first.nights))
            priced = self.priced(QuoteRec("", s, nightly, (), sum(nightly), first.booked_at, first.booked_at, ""), lang)
            guest = {"first_name": first.first_name, "last_name": first.last_name, "email": first.email,
                     "country": first.country}
            status, pay, method = OPS_STATUS[first.status], first.payment_status, first.payment_method
            paid = sum(o.total for o in ops) if pay in ("paid", "refunded") else 0
            recorded = [o.refunded_minor for o in ops if o.refunded_minor is not None]
            # cancelled here: the amount the engine refunded; refunded in the seed story: refunded in full
            refunded = sum(recorded) if recorded else (paid if pay == "refunded" else 0)
            booked_at, cancelled_at = first.booked_at, first.cancelled_at
            options, note, extras = [], None, []
        rt, plan = self._rt(s.room_type), next(p for p in self.data.rate_plans if p["code"] == s.rate_plan)
        c = self._cancel_state(ops, web)
        local, _, domain = guest["email"].partition("@")
        return {
            "code": web.code if web else first.code,  # type: ignore[union-attr]
            "status": status,
            "payment_status": pay,
            "payment_method": method,
            "check_in": s.check_in.isoformat(),
            "check_out": s.check_out.isoformat(),
            "nights": s.nights,
            "adults": s.adults,
            "children": s.children,
            "rooms": s.rooms,
            "room_type": {"slug": s.room_type, "name": t(rt["name"], lang) if rt else s.room_type},
            "rate_plan": {"code": plan["code"], "name": t(plan["name"], lang), "meal_plan": plan["meal_plan"],
                          "refundable": plan["cancellation"]["type"] != "non_refundable",
                          "includes_label": t(INCLUDES[plan["meal_plan"]], lang)},
            "guest": {"first_name": guest["first_name"], "last_name": guest["last_name"],
                      "email_masked": f"{local[:2]}***@{domain}", "country": guest["country"]},
            **priced,
            "extras": extras,
            "paid_minor": paid,
            "refunded_minor": refunded,
            "special_requests": {"options": options, "note": note},
            "cancellation": {
                "timeline": [{"until": _iso(x.until_utc), "penalty_minor": x.penalty_minor, "kind": x.kind}
                             for x in c["stages"]],
                "can_cancel": c["blocked"] is None,
                "blocked_reason": c["blocked"],
            },
            "channel": c["channel"],
            "booked_at": _iso(booked_at),
            "expires_at": _iso(web.hold.expires_at) if web and status == "pending_payment" else None,
            "cancelled_at": _iso(cancelled_at),
            "is_demo": True,  # always: a portfolio demo, no real bookings
            **({"access_token": self.token_for(web.code if web else first.code)} if with_token else {}),  # type: ignore[union-attr]
        }
