"""Booking engine of the guest site: prices from the seed story, holds, the state machine, money (plan 7.2, 10, 11)."""

import threading
from datetime import date, datetime, timedelta, timezone
from itertools import count
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.core.clock import Clock
from app.core.store import Store, set_store
from app.main import app

D0 = date(2027, 3, 18)
TZ = ZoneInfo("Asia/Bangkok")
_keys = count()


class MovableClock(Clock):
    """Stays on D0 (so the seed does not rebuild) while the time of day can move forward."""

    def __init__(self) -> None:
        super().__init__("Asia/Bangkok", fixed_d0=D0)
        self.t = datetime(2027, 3, 18, 12, tzinfo=TZ).astimezone(timezone.utc)

    def now_utc(self) -> datetime:
        return self.t


@pytest.fixture()
def env():
    clock = MovableClock()
    store = Store(clock)
    set_store(store)
    return TestClient(app), store, clock


def d(n: int) -> str:
    return (D0 + timedelta(days=n)).isoformat()


def key() -> dict[str, str]:
    return {"Idempotency-Key": f"test-key-{next(_keys):08d}-xxxx"}


GUEST = {"first_name": "Mali", "last_name": "Test", "email": "mali.test@example.com", "country": "TH"}


def search(c, ci=14, co=17, **kw):
    r = c.get("/v1/availability", params={"check_in": d(ci), "check_out": d(co), "adults": 2, **kw},
              headers={"Accept-Language": "en"})
    assert r.status_code == 200, r.text
    return r.json()


def offer(res, slug, plan="FLEX_BB"):
    return next(o for o in res["offers"] if o["room_type"]["slug"] == slug and o["rate_plan"]["code"] == plan)


def book(c, offer_id, extras=(), method="promptpay"):
    q = c.post("/v1/quotes", json={"offer_id": offer_id, "extras": list(extras)}).json()
    h = c.post("/v1/holds", json={"quote_id": q["quote_id"]}, headers=key())
    assert h.status_code == 201, h.text
    b = c.post("/v1/bookings", json={"hold_id": h.json()["hold_id"], "guest": GUEST, "payment_method": method,
                                     "accept_policy": True}, headers=key())
    assert b.status_code == 201, b.text
    return q, h.json(), b.json()


def pay(c, b, outcome="succeeded"):
    return c.post(f"/v1/demo/payments/{b['code']}", json={"token": b["access_token"], "outcome": outcome}, headers=key())


# ---------------------------------------------------------------- search (20.4 guest scene)


def test_seed_story_prices_and_sold_out_pool_villa(env):
    c, store, _ = env
    res = search(c)
    dg = offer(res, "deluxe-garden")
    # 20.4: Deluxe Garden 3 nights = ฿20,700 = 17,587 + 1,759 + 1,354; Non-refundable 10% less per night
    assert (dg["total_minor"], dg["room_minor"]) == (2_070_000, 1_758_700)
    assert [x["amount_minor"] for x in dg["taxes_fees"]] == [175_900, 135_400]
    assert offer(res, "deluxe-garden", "NR_RO")["total_minor"] == 3 * 621_000
    assert dg["payment"] == {"type": "full", "due_now_minor": 2_070_000}
    # free until 23:59 property time, 3 days before arrival; then the first night; no-show the whole stay
    tl = dg["cancellation"]["timeline"]
    assert dg["cancellation"]["free_until"] == datetime.combine(D0 + timedelta(days=11), datetime.min.time().replace(
        hour=23, minute=59), tzinfo=TZ).astimezone(timezone.utc).isoformat()
    assert [(s["kind"], s["penalty_minor"]) for s in tl] == [("free", 0), ("one_night", 690_000), ("full_stay", 2_070_000)]
    nr = offer(res, "deluxe-garden", "NR_RO")["cancellation"]
    assert nr["kind"] == "non_refundable" and nr["free_until"] is None

    pv = next(u for u in res["unavailable"] if u["room_type_slug"] == "pool-villa")
    assert pv["reason"] == "SOLD_OUT" and pv["nearest_available"]
    for alt in pv["nearest_available"]:  # each alternative can really be sold, at the engine's price
        again = search(c, (date.fromisoformat(alt["check_in"]) - D0).days, (date.fromisoformat(alt["check_out"]) - D0).days)
        assert offer(again, "pool-villa")["total_minor"] == alt["total_minor"]


def test_occupancy_and_validation(env):
    c, _, _ = env
    res = search(c, adults=4)
    assert {u["room_type_slug"] for u in res["unavailable"] if u["reason"] == "OCCUPANCY_EXCEEDED"} >= {"deluxe-garden"}
    assert offer(search(c, adults=4, rooms=2), "deluxe-garden")["total_minor"] == 2 * 2_070_000
    bad = c.get("/v1/availability", params={"check_in": d(-1), "check_out": d(2), "adults": 2})
    assert bad.status_code == 422 and bad.json()["code"] == "VALIDATION_ERROR"


# ---------------------------------------------------------------- quote, hold, booking, payment


def test_extras_are_priced_by_the_engine(env):
    c, _, _ = env
    res = search(c)
    flex, nr = offer(res, "deluxe-garden"), offer(res, "deluxe-garden", "NR_RO")
    assert "breakfast" not in {x["code"] for x in c.get("/v1/extras", params={"offer_id": flex["offer_id"]}).json()}
    extras = {x["code"]: x for x in c.get("/v1/extras", params={"offer_id": nr["offer_id"]}).json()}
    assert extras["breakfast"]["quantity"] == 2 * 3  # per adult per night
    assert extras["breakfast"]["amount_minor"] == 6 * extras["breakfast"]["unit_amount_minor"]
    q = c.post("/v1/quotes", json={"offer_id": nr["offer_id"], "extras": ["breakfast", "airport_transfer"]}).json()
    assert q["total_minor"] == nr["total_minor"] + extras["breakfast"]["amount_minor"] + extras["airport_transfer"]["amount_minor"]
    assert sum(x["amount_minor"] for x in q["lines"] + q["taxes_fees"]) == q["total_minor"]
    bad = c.post("/v1/quotes", json={"offer_id": flex["offer_id"], "extras": ["breakfast"]})
    assert bad.status_code == 422


def test_full_flow_moves_inventory_and_shows_in_back_office(env):
    c, store, _ = env
    inv = store.data.inventory[("deluxe-garden", D0 + timedelta(days=14))]
    before = (inv.sold, inv.held)
    q, h, b = book(c, offer(search(c), "deluxe-garden")["offer_id"], extras=["celebration"])
    assert (inv.sold, inv.held) == (before[0], before[1] + 1)
    assert b["status"] == "pending_payment" and b["total_minor"] == q["total_minor"] and b["access_token"]
    admin = c.get(f"/v1/admin/bookings/{b['code']}").json()
    assert (admin["status"], admin["channel"]["key"], admin["total"]["amount_minor"]) == ("pending", "direct", q["total_minor"])
    # the back office shows the same net lines and taxes as the guest
    assert admin["breakdown"]["taxes"] == b["taxes_fees"]

    r = pay(c, b)
    assert r.status_code == 200 and r.json()["status"] == "confirmed" and r.json()["paid_minor"] == q["total_minor"]
    assert (inv.sold, inv.held) == (before[0] + 1, before[1])
    room = c.get(f"/v1/admin/bookings/{b['code']}").json()["room"]
    assert room and room.isdigit()
    clash = [o for o in store.data.ops.bookings if o.room == room and o.occupies and o.code != b["code"]
             and o.check_in < D0 + timedelta(days=17) and D0 + timedelta(days=14) < o.check_out]
    assert not clash

    cq = c.get(f"/v1/bookings/{b['code']}/cancellation-quote", params={"token": b["access_token"]}).json()
    assert cq["penalty"]["amount_minor"] == 0 and cq["refund"]["amount_minor"] == q["total_minor"] and cq["can_cancel"]
    x = c.post(f"/v1/bookings/{b['code']}/cancel", json={"token": b["access_token"]}, headers=key())
    assert x.status_code == 200 and x.json()["status"] == "cancelled" and x.json()["refunded_minor"] == q["total_minor"]
    assert (inv.sold, inv.held) == before


def test_failed_payment_can_be_retried(env):
    c, _, _ = env
    _, _, b = book(c, offer(search(c), "ocean-view-suite")["offer_id"], method="card")
    r = pay(c, b, "failed").json()
    assert (r["status"], r["payment_status"]) == ("pending_payment", "failed")
    assert pay(c, b).json()["status"] == "confirmed"
    assert pay(c, b).status_code == 409  # paid once only


def test_hold_expires_and_releases_rooms(env):
    c, store, clock = env
    inv = store.data.inventory[("deluxe-garden", D0 + timedelta(days=14))]
    held = inv.held
    _, h, b = book(c, offer(search(c), "deluxe-garden")["offer_id"])
    assert inv.held == held + 1
    clock.t += timedelta(minutes=16)
    r = pay(c, b)
    assert r.status_code == 409 and r.json()["code"] == "HOLD_EXPIRED"
    assert inv.held == held
    assert c.get(f"/v1/admin/bookings/{b['code']}").status_code == 404  # a lapsed cart is not a stay
    assert c.get(f"/v1/bookings/{b['code']}", params={"token": b["access_token"]}).json()["status"] == "expired"


def test_price_change_between_quote_and_hold_is_refused(env):
    c, store, _ = env
    o = offer(search(c), "deluxe-garden")
    q = c.post("/v1/quotes", json={"offer_id": o["offer_id"]}).json()
    store.data.rates[("FLEX_BB", "deluxe-garden", D0 + timedelta(days=15))] += 100_00
    r = c.post("/v1/holds", json={"quote_id": q["quote_id"]}, headers=key())
    assert r.status_code == 409 and r.json()["code"] == "QUOTE_EXPIRED"


def test_idempotency(env):
    c, _, _ = env
    o = offer(search(c), "deluxe-garden")
    q1 = c.post("/v1/quotes", json={"offer_id": o["offer_id"]}).json()
    q2 = c.post("/v1/quotes", json={"offer_id": o["offer_id"]}).json()
    k = key()
    first = c.post("/v1/holds", json={"quote_id": q1["quote_id"]}, headers=k).json()
    again = c.post("/v1/holds", json={"quote_id": q1["quote_id"]}, headers=k).json()
    assert first["hold_id"] == again["hold_id"]
    other = c.post("/v1/holds", json={"quote_id": q2["quote_id"]}, headers=k)
    assert other.status_code == 422 and other.json()["code"] == "IDEMPOTENCY_KEY_REUSED"
    assert c.post("/v1/holds", json={"quote_id": q2["quote_id"]}).json()["code"] == "VALIDATION_ERROR"


def test_last_room_is_held_exactly_once(env):
    """Rule 12: 50 concurrent requests for the last unit, exactly one succeeds."""
    c, store, _ = env
    engine = store.engine
    slug, night = "two-bedroom-residence", D0 + timedelta(days=40)
    inv = store.data.inventory[(slug, night)]
    inv.sold = inv.total - inv.held - 1  # one unit left
    o = offer(search(c, 40, 41), slug)
    quotes = [engine.create_quote(o["offer_id"], []) for _ in range(50)]
    barrier, wins, losses = threading.Barrier(50), [], []

    def attempt(qid: str) -> None:
        barrier.wait()
        try:
            wins.append(engine.create_hold(qid))
        except Exception as e:  # noqa: BLE001 - counting refusals
            losses.append(getattr(e, "code", str(e)))

    threads = [threading.Thread(target=attempt, args=(q.id,)) for q in quotes]
    for th in threads:
        th.start()
    for th in threads:
        th.join()
    assert len(wins) == 1 and losses == ["ROOM_SOLD_OUT"] * 49
    assert inv.sold + inv.held == inv.total


# ---------------------------------------------------------------- access and cancellation rules


def test_access_needs_code_and_email_or_token(env):
    c, _, _ = env
    ok = c.get("/v1/bookings/hzn-7k3q9p", params={"email": "KANYA.SRISUK@example.com"})
    assert ok.status_code == 200 and ok.json()["total_minor"] == 2_070_000 and ok.json()["access_token"]
    assert "srisuk" not in ok.json()["guest"]["email_masked"]
    assert c.get("/v1/bookings/HZN-7K3Q9P", params={"email": "someone@example.com"}).status_code == 404
    assert c.get("/v1/bookings/HZN-7K3Q9P", params={"token": "x" * 32}).status_code == 404
    assert c.get("/v1/bookings/HZN-7K3Q9P").status_code == 404
    tok = ok.json()["access_token"]
    assert c.get("/v1/bookings/HZN-7K3Q9P", params={"token": tok}).json()["code"] == "HZN-7K3Q9P"


def test_non_refundable_and_ota_rules(env):
    c, store, _ = env
    _, _, b = book(c, offer(search(c), "deluxe-garden", "NR_RO")["offer_id"])
    pay(c, b)
    cq = c.get(f"/v1/bookings/{b['code']}/cancellation-quote", params={"token": b["access_token"]}).json()
    assert cq["refund"]["amount_minor"] == 0 and cq["penalty"]["amount_minor"] == b["total_minor"]

    ota = next(o for o in store.data.ops.bookings if o.channel == "agoda" and o.status == "confirmed" and o.check_in > D0)
    tok = c.get(f"/v1/bookings/{ota.code}", params={"email": ota.email}).json()["access_token"]
    r = c.get(f"/v1/bookings/{ota.code}/cancellation-quote", params={"token": tok}).json()
    assert r["can_cancel"] is False and r["blocked_reason"] == "channel"
    x = c.post(f"/v1/bookings/{ota.code}/cancel", json={"token": tok}, headers=key())
    assert x.status_code == 409 and x.json()["code"] == "INVALID_STATE_TRANSITION"


def test_booking_input_is_validated(env):
    c, _, _ = env
    q = c.post("/v1/quotes", json={"offer_id": offer(search(c), "deluxe-garden")["offer_id"]}).json()
    h = c.post("/v1/holds", json={"quote_id": q["quote_id"]}, headers=key()).json()
    body = {"hold_id": h["hold_id"], "guest": GUEST, "payment_method": "promptpay", "accept_policy": False}
    assert c.post("/v1/bookings", json=body, headers=key()).status_code == 422
    body = {**body, "accept_policy": True, "guest": {**GUEST, "country": "Thailand"}}
    assert c.post("/v1/bookings", json=body, headers=key()).status_code == 422
    body = {**body, "guest": GUEST, "total_minor": 1}  # a client price is ignored (OWASP API3)
    r = c.post("/v1/bookings", json=body, headers=key())
    assert r.status_code == 201 and r.json()["total_minor"] == q["total_minor"]


def test_demo_guide_points_at_scenes_that_work(env):
    """Every hint on the demo guide page leads somewhere real: the sold-out dates are sold out,
    the suggested stay has every room type on sale, and the sample booking opens with its email."""
    c, _, _ = env
    g = c.get("/v1/demo/guide", headers={"Accept-Language": "en"}).json()
    so = g["sold_out"]
    res = c.get("/v1/availability", params={"check_in": so["check_in"], "check_out": so["check_out"],
                                            "adults": so["adults"]}).json()
    assert any(u["room_type_slug"] == so["room_type"]["slug"] and u["reason"] == "SOLD_OUT" for u in res["unavailable"])
    ts = g["try_stay"]
    res = c.get("/v1/availability", params={"check_in": ts["check_in"], "check_out": ts["check_out"],
                                            "adults": ts["adults"]}).json()
    assert res["unavailable"] == [] and res["offers"]
    sb = g["sample_booking"]
    assert c.get(f"/v1/bookings/{sb['code']}", params={"email": sb["email"]}).status_code == 200
    assert sb["email"].endswith("@example.com")


def test_shared_sample_booking_cannot_be_cancelled(env):
    """The guide sends everyone to the sample booking, so one visitor cannot spoil it for the next."""
    c, store, _ = env
    sb = c.get("/v1/demo/guide").json()["sample_booking"]
    token = c.get(f"/v1/bookings/{sb['code']}", params={"email": sb["email"]}).json()["access_token"]
    q = c.get(f"/v1/bookings/{sb['code']}/cancellation-quote", params={"token": token}).json()
    assert q["can_cancel"] is False and q["blocked_reason"] == "sample"
    r = c.post(f"/v1/bookings/{sb['code']}/cancel", json={"token": token},
               headers={"Idempotency-Key": "sample-cancel-attempt-0001"})
    assert r.status_code == 409
    assert store.data.ops.by_code[sb["code"]].status == "confirmed"


def test_cancelling_a_seed_booking_reports_its_refund(env):
    """Bookings from the seed story (not made on the guest site) report the refund they really got."""
    c, store, _ = env
    d0 = store.data.d0
    ops = store.data.ops
    b = next(x for x in ops.bookings if x.channel == "direct" and x.status == "confirmed" and x.rate_plan == "FLEX_BB"
             and x.check_in > d0 + timedelta(days=20) and x.code != ops.sample_code
             and x.payment_status == "paid" and not x.extras)
    token = c.get(f"/v1/bookings/{b.code}", params={"email": b.email}).json()["access_token"]
    q = c.get(f"/v1/bookings/{b.code}/cancellation-quote", params={"token": token}).json()
    assert q["can_cancel"] and q["refund"]["amount_minor"] > 0
    r = c.post(f"/v1/bookings/{b.code}/cancel", json={"token": token},
               headers={"Idempotency-Key": "seed-cancel-refund-0001"})
    assert r.status_code == 200, r.text
    out = r.json()
    assert out["status"] == "cancelled"
    assert out["refunded_minor"] == q["refund"]["amount_minor"]
