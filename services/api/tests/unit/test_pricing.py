"""Unit tests for the pricing engine. Expected values come from the plan (20.2, 20.3, 20.4, 10.2),
never from mockup images."""

from datetime import date, datetime, timezone
from decimal import Decimal

import pytest

from app.modules.pricing.domain import (
    DayRestriction,
    FlexiblePolicy,
    Money,
    cancellation_timeline,
    derive_rate,
    price_stay,
    restriction_violation,
    round_minor,
    stay_nights,
)

B = 100  # 1 baht in satang


# ---- seed story room prices (incl. 10 % service + 7 % VAT), plan 20.4
DELUXE = 6_900 * B
OCEAN = 11_900 * B
VILLA = 18_900 * B
VILLA_SAT = 21_500 * B
RESIDENCE = 28_900 * B


def test_seed_breakdown_20700_matches_plan_exactly():
    # plan 20.4: ฿20,700 = Room ฿17,587 + Service ฿1,759 + VAT ฿1,354
    p = price_stay([DELUXE] * 3)
    assert p.total_minor == 20_700 * B
    assert p.room_minor == 17_587 * B
    assert [t.amount_minor for t in p.taxes] == [1_759 * B, 1_354 * B]
    assert [t.code for t in p.taxes] == ["SERVICE_10", "VAT_7"]


@pytest.mark.parametrize(
    "nightly,expected_total_baht",
    [
        # corrected values from plan 20.2 table (images were wrong)
        ([OCEAN] * 4, 47_600),  # Emily Wong
        ([RESIDENCE] * 5, 144_500),  # Robert Miller
        ([VILLA, VILLA, VILLA_SAT], 59_300),  # David Kim, includes a Saturday night
        ([OCEAN] * 2, 23_800),  # Mark Brown / Tanawat P.
        ([OCEAN] * 3, 35_700),  # [D-SELECT]
    ],
)
def test_totals_from_corrected_table(nightly, expected_total_baht):
    assert price_stay(nightly).total_minor == expected_total_baht * B


@pytest.mark.parametrize("nights", range(1, 15))
@pytest.mark.parametrize("rate", [DELUXE, OCEAN, VILLA, VILLA_SAT, RESIDENCE, 6_210 * B, 19_350 * B])
def test_inclusive_breakdown_always_adds_up_and_is_whole_baht(rate, nights):
    p = price_stay([rate] * nights)
    assert p.room_minor + sum(t.amount_minor for t in p.taxes) == p.total_minor == rate * nights
    assert all(x % B == 0 for x in [p.room_minor, *(t.amount_minor for t in p.taxes)])


def test_exclusive_example_from_api_section_10_2_in_satang():
    # 4,200 + 4,200 + 4,800 net; service 10 %; VAT 7 % on (room + service)
    p = price_stay([420_000, 420_000, 480_000], prices_include_taxes=False, unit_minor=1)
    assert p.room_minor == 1_320_000
    assert [t.amount_minor for t in p.taxes] == [132_000, 101_640]
    assert p.total_minor == 1_553_640


def test_non_refundable_is_derived_per_night():
    assert derive_rate(DELUXE, percent_off=Decimal("0.10")) == 6_210 * B
    assert derive_rate(OCEAN, percent_off=Decimal("0.10")) == 10_710 * B
    assert derive_rate(VILLA, percent_off=Decimal("0.10")) == 17_010 * B
    assert derive_rate(VILLA_SAT, percent_off=Decimal("0.10")) == 19_350 * B
    nr = [derive_rate(DELUXE, percent_off=Decimal("0.10"))] * 3
    assert price_stay(nr).total_minor == 18_630 * B  # [D-SELECT]


def test_round_minor_half_up():
    assert round_minor(Decimal("150"), 100) == 200
    assert round_minor(Decimal("149.99"), 100) == 100
    assert round_minor(Decimal("1758708.58"), 1) == 1758709


def test_money_rejects_float():
    with pytest.raises(TypeError):
        Money(20700.0, "THB")  # type: ignore[arg-type]


def test_stay_nights_half_open():
    assert stay_nights(date(2027, 3, 19), date(2027, 3, 22)) == [
        date(2027, 3, 19),
        date(2027, 3, 20),
        date(2027, 3, 21),
    ]
    with pytest.raises(ValueError):
        stay_nights(date(2027, 3, 22), date(2027, 3, 22))


# ---- cancellation (plan 20.3 [D-SELECT], 20.4)


def _utc(*a):
    return datetime(*a, tzinfo=timezone.utc)


def test_flexible_timeline_in_money_and_time():
    tl = cancellation_timeline(
        check_in=date(2027, 3, 19),
        nightly_incl_minor=[DELUXE] * 3,
        property_tz="Asia/Bangkok",
        booked_at_utc=_utc(2027, 3, 2, 3, 0),  # D-16 (Kanya Srisuk)
        policy=FlexiblePolicy(),
    )
    assert [s.kind for s in tl] == ["free", "one_night", "full_stay"]
    # "Free until 16 Mar 2027, 23:59 (Thailand time)" == 16:59 UTC
    assert tl[0].until_utc == _utc(2027, 3, 16, 16, 59)
    assert tl[1].penalty_minor == 6_900 * B  # "Then ฿6,900"
    assert tl[2].penalty_minor == 20_700 * B  # "No-show ฿20,700"


def test_booking_after_free_deadline_has_no_free_stage():
    tl = cancellation_timeline(
        check_in=date(2027, 3, 19),
        nightly_incl_minor=[DELUXE] * 3,
        property_tz="Asia/Bangkok",
        booked_at_utc=_utc(2027, 3, 18, 2, 0),  # booked on D0, deadline already passed
        policy=FlexiblePolicy(),
    )
    assert [s.kind for s in tl] == ["one_night", "full_stay"]


def test_non_refundable_is_full_stay_from_booking():
    tl = cancellation_timeline(
        check_in=date(2027, 3, 19),
        nightly_incl_minor=[6_210 * B] * 3,
        property_tz="Asia/Bangkok",
        booked_at_utc=_utc(2027, 3, 1),
        policy=None,
    )
    assert len(tl) == 1 and tl[0].penalty_minor == 18_630 * B


def test_naive_datetime_rejected():
    with pytest.raises(ValueError):
        cancellation_timeline(
            check_in=date(2027, 3, 19),
            nightly_incl_minor=[DELUXE],
            property_tz="Asia/Bangkok",
            booked_at_utc=datetime(2027, 3, 1),
            policy=None,
        )


# ---- restrictions (plan 11.4, ADR-0005: LOS from arrival date)


def test_restrictions():
    d = date(2027, 4, 2)
    r = {d: DayRestriction(min_los=2)}
    assert restriction_violation(d, date(2027, 4, 3), r) == "RESTRICTION_MIN_LOS"
    assert restriction_violation(d, date(2027, 4, 4), r) is None
    assert restriction_violation(d, date(2027, 4, 4), {d: DayRestriction(cta=True)}) == "RESTRICTION_CTA"
    assert (
        restriction_violation(d, date(2027, 4, 4), {date(2027, 4, 4): DayRestriction(ctd=True)})
        == "RESTRICTION_CTD"
    )
    assert (
        restriction_violation(d, date(2027, 4, 4), {date(2027, 4, 3): DayRestriction(closed=True)})
        == "RESTRICTION_CLOSED"
    )
    # a min_los on a night *inside* the stay does not apply (arrival-based rule)
    assert restriction_violation(d, date(2027, 4, 3), {date(2027, 4, 3): DayRestriction(min_los=5)}) is None
