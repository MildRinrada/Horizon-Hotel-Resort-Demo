"""Pricing engine: pure functions, no I/O (plan 11.3).

Rules this module enforces (see docs/adr):
  * ADR-0001  money is an int of minor units (satang) plus a currency code; never float.
  * ADR-0002  a stay is the half-open date range [check_in, check_out).
  * ADR-0003  rounding lives ONLY in `round_minor`; tax order is service charge then VAT
              on (room + service); when prices are tax-inclusive, the last tax line absorbs
              the rounding residual so the lines always add up to the displayed total.
  * ADR-0009  derived rates (e.g. Non-refundable = Flexible x 0.9) are rounded per night.

The same functions are used by search, quote and booking so the price shown is the
price charged (plan rule 14).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta, timezone
from decimal import ROUND_HALF_UP, Decimal
from typing import Literal, Sequence
from zoneinfo import ZoneInfo

# ---------------------------------------------------------------- money & rounding


def round_minor(amount: Decimal | int, unit_minor: int) -> int:
    """The ONE rounding rule of the system (ADR-0003): half-up to a multiple of `unit_minor`.

    unit_minor=100 rounds THB to whole baht; unit_minor=1 keeps satang precision.
    """
    if unit_minor <= 0:
        raise ValueError("unit_minor must be positive")
    q = (Decimal(amount) / unit_minor).quantize(Decimal(1), rounding=ROUND_HALF_UP)
    return int(q) * unit_minor


@dataclass(frozen=True)
class Money:
    amount_minor: int
    currency: str

    def __post_init__(self) -> None:
        if not isinstance(self.amount_minor, int) or isinstance(self.amount_minor, bool):
            raise TypeError("amount_minor must be int (minor units), never float")


# ---------------------------------------------------------------- dates


def stay_nights(check_in: date, check_out: date) -> list[date]:
    """Nights of a stay: every date in [check_in, check_out) (ADR-0002)."""
    if check_out <= check_in:
        raise ValueError("check_out must be after check_in")
    return [check_in + timedelta(days=i) for i in range((check_out - check_in).days)]


# ---------------------------------------------------------------- taxes


@dataclass(frozen=True)
class TaxRule:
    code: str
    label: str
    rate: Decimal  # 0.10 for 10 %
    order_index: int
    compound: bool  # True: base includes previous tax lines (VAT on room + service)


THAI_DEFAULT_TAXES: tuple[TaxRule, ...] = (
    TaxRule("SERVICE_10", "Service charge 10%", Decimal("0.10"), 1, compound=False),
    TaxRule("VAT_7", "VAT 7%", Decimal("0.07"), 2, compound=True),
)


@dataclass(frozen=True)
class TaxLine:
    code: str
    label: str
    amount_minor: int


@dataclass(frozen=True)
class PriceBreakdown:
    """What the guest sees: room subtotal + tax lines = total (always exact)."""

    currency: str
    room_minor: int
    taxes: tuple[TaxLine, ...]
    total_minor: int
    nightly_minor: tuple[int, ...] = field(default=())  # as stored (incl. or excl. taxes)

    def __post_init__(self) -> None:
        if self.room_minor + sum(t.amount_minor for t in self.taxes) != self.total_minor:
            raise AssertionError("breakdown does not add up to total")


def _tax_multiplier(rules: Sequence[TaxRule]) -> Decimal:
    """Total multiplier, e.g. 1.10 x 1.07 = 1.177 for Thai defaults."""
    room = Decimal(1)
    acc = Decimal(0)
    for r in sorted(rules, key=lambda r: r.order_index):
        base = room + acc if r.compound else room
        acc += base * r.rate
    return room + acc


def price_stay(
    nightly_minor: Sequence[int],
    *,
    currency: str = "THB",
    taxes: Sequence[TaxRule] = THAI_DEFAULT_TAXES,
    prices_include_taxes: bool = True,
    unit_minor: int = 100,
) -> PriceBreakdown:
    """Price a stay from per-night amounts.

    prices_include_taxes=True (seed story 20.4): nightly amounts are what the guest pays;
    we back out the room amount and split taxes, residual on the last tax line.
    prices_include_taxes=False (API example 10.2): nightly amounts are net; taxes are added.
    """
    if not nightly_minor:
        raise ValueError("a stay has at least one night")
    if any(not isinstance(n, int) or n < 0 for n in nightly_minor):
        raise ValueError("nightly amounts must be non-negative ints (minor units)")

    rules = sorted(taxes, key=lambda r: r.order_index)
    stay_sum = sum(nightly_minor)

    if prices_include_taxes:
        total = stay_sum
        room = round_minor(Decimal(total) / _tax_multiplier(rules), unit_minor)
    else:
        room = stay_sum

    lines: list[TaxLine] = []
    running = 0
    for i, r in enumerate(rules):
        last = i == len(rules) - 1
        if prices_include_taxes and last:
            amount = total - room - running  # residual: lines always sum to the shown total
        else:
            base = room + running if r.compound else room
            amount = round_minor(Decimal(base) * r.rate, unit_minor)
        lines.append(TaxLine(r.code, r.label, amount))
        running += amount

    if not prices_include_taxes:
        total = room + running

    return PriceBreakdown(currency, room, tuple(lines), total, tuple(nightly_minor))


@dataclass(frozen=True)
class ItemizedPrice:
    """A basket of tax-inclusive items (room, extras): net line per item, then the tax lines, then the total."""

    currency: str
    lines: tuple[tuple[str, int], ...]  # (item key, net amount)
    taxes: tuple[TaxLine, ...]
    total_minor: int

    def __post_init__(self) -> None:
        if sum(a for _, a in self.lines) + sum(t.amount_minor for t in self.taxes) != self.total_minor:
            raise AssertionError("itemized price does not add up to total")


def price_items(
    items: Sequence[tuple[str, int]],
    *,
    currency: str = "THB",
    taxes: Sequence[TaxRule] = THAI_DEFAULT_TAXES,
    unit_minor: int = 100,
) -> ItemizedPrice:
    """Split tax-inclusive items into net lines plus one set of tax lines (same rules as `price_stay`).

    Each item's net is backed out on its own; the tax lines are computed on the sum of the nets and the
    last one absorbs the residual, so a single item gives exactly what `price_stay` gives.
    """
    if not items:
        raise ValueError("at least one item")
    if any(not isinstance(a, int) or a < 0 for _, a in items):
        raise ValueError("item amounts must be non-negative ints (minor units)")
    rules = sorted(taxes, key=lambda r: r.order_index)
    mult = _tax_multiplier(rules)
    nets = tuple((k, round_minor(Decimal(a) / mult, unit_minor)) for k, a in items)
    total = sum(a for _, a in items)
    room = sum(a for _, a in nets)
    lines: list[TaxLine] = []
    running = 0
    for i, r in enumerate(rules):
        if i == len(rules) - 1:
            amount = total - room - running
        else:
            base = room + running if r.compound else room
            amount = round_minor(Decimal(base) * r.rate, unit_minor)
        lines.append(TaxLine(r.code, r.label, amount))
        running += amount
    return ItemizedPrice(currency, nets, tuple(lines), total)


# ---------------------------------------------------------------- derived rates


def derive_rate(parent_minor: int, *, percent_off: Decimal, unit_minor: int = 100) -> int:
    """Derived rate plan per night, e.g. Non-refundable = Flexible minus 10 % (ADR-0009)."""
    return round_minor(Decimal(parent_minor) * (Decimal(1) - percent_off), unit_minor)


# ---------------------------------------------------------------- cancellation


@dataclass(frozen=True)
class PenaltyStage:
    until_utc: datetime | None  # None = applies from here on (no-show)
    penalty_minor: int
    kind: Literal["free", "one_night", "full_stay"]


@dataclass(frozen=True)
class FlexiblePolicy:
    """'Flexible with breakfast' in the seed story: free until 23:59 property time,
    `free_days_before` days before check-in, then the first night, no-show = full stay."""

    free_days_before: int = 3


def cancellation_timeline(
    *,
    check_in: date,
    nightly_incl_minor: Sequence[int],
    property_tz: str,
    booked_at_utc: datetime,
    policy: FlexiblePolicy | None,
    check_in_time: time = time(14, 0),
) -> list[PenaltyStage]:
    """Penalty timeline in money terms (plan 7.5, 20.3 [D-SELECT]).

    policy=None means non-refundable: full stay from booking.
    If the booking is made after the free deadline, there is no 'free' stage (plan 20.4).
    """
    if booked_at_utc.tzinfo is None:
        raise ValueError("booked_at_utc must be timezone-aware")
    total = sum(nightly_incl_minor)
    tz = ZoneInfo(property_tz)

    if policy is None:
        return [PenaltyStage(None, total, "full_stay")]

    free_until_local = datetime.combine(
        check_in - timedelta(days=policy.free_days_before), time(23, 59), tzinfo=tz
    )
    free_until = free_until_local.astimezone(timezone.utc)
    arrival = datetime.combine(check_in, check_in_time, tzinfo=tz).astimezone(timezone.utc)

    stages: list[PenaltyStage] = []
    if booked_at_utc <= free_until:
        stages.append(PenaltyStage(free_until, 0, "free"))
    stages.append(PenaltyStage(arrival, nightly_incl_minor[0], "one_night"))
    stages.append(PenaltyStage(None, total, "full_stay"))
    return stages


# ---------------------------------------------------------------- restrictions (11.4)


@dataclass(frozen=True)
class DayRestriction:
    min_los: int = 1
    max_los: int | None = None
    cta: bool = False  # closed to arrival
    ctd: bool = False  # closed to departure
    closed: bool = False  # stop sell for this rate


def restriction_violation(
    check_in: date,
    check_out: date,
    by_date: dict[date, DayRestriction],
) -> str | None:
    """Return an error code or None. LOS is read from the ARRIVAL date (ADR-0005)."""
    nights = stay_nights(check_in, check_out)
    default = DayRestriction()
    arrival = by_date.get(check_in, default)
    if arrival.cta:
        return "RESTRICTION_CTA"
    if by_date.get(check_out, default).ctd:
        return "RESTRICTION_CTD"
    if any(by_date.get(d, default).closed for d in nights):
        return "RESTRICTION_CLOSED"
    if len(nights) < arrival.min_los:
        return "RESTRICTION_MIN_LOS"
    if arrival.max_los is not None and len(nights) > arrival.max_los:
        return "RESTRICTION_MAX_LOS"
    return None
