"""Back office in show mode: the generated story holds together (plan 20.4) and numbers are computed."""

from collections import defaultdict
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.core.clock import Clock
from app.core.store import Store, get_store, set_store
from app.main import app

D0 = date(2027, 3, 18)


@pytest.fixture(scope="module")
def client():
    set_store(Store(Clock("Asia/Bangkok", fixed_d0=D0)))
    return TestClient(app)


def d(n: int) -> str:
    return (D0 + timedelta(days=n)).isoformat()


# ---------------------------------------------------------------- the story


def test_main_booking_matches_seed_story(client):
    b = client.get("/v1/admin/bookings/HZN-7K3Q9P", headers={"Accept-Language": "en"}).json()
    assert (b["guest"], b["country"], b["room"], b["room_type"]["slug"]) == ("Kanya Srisuk", "Thailand", "112", "deluxe-garden")
    assert (b["check_in"], b["check_out"], b["nights"], b["adults"]) == (d(1), d(4), 3, 2)
    assert b["rate_plan"]["code"] == "FLEX_BB" and b["payment"]["method"] == "promptpay"
    # 20.4: ฿20,700 = Room ฿17,587 + Service ฿1,759 + VAT ฿1,354
    assert b["breakdown"]["room_minor"] == 1_758_700
    assert [t["amount_minor"] for t in b["breakdown"]["taxes"]] == [175_900, 135_400]
    assert b["total"]["amount_minor"] == b["payment"]["amount_minor"] == 2_070_000
    assert b["special_request"] == "Late arrival around 22:00"
    assert b["timeline"][0]["at"].startswith(d(-16))  # booked on D-16, not D0
    assert b["email_masked"].endswith("***@example.com") and "srisuk" not in b["email_masked"]


def test_lowercase_code_finds_booking_and_unknown_is_404(client):
    assert client.get("/v1/admin/bookings/hzn-7k3q9p").status_code == 200
    assert client.get("/v1/admin/bookings/HZN-NOPE00").status_code == 404


def test_no_two_stays_share_a_room_night():
    data = get_store().data
    nights = defaultdict(int)
    for b in data.ops.bookings:
        if b.room and b.occupies:
            for i in range(b.nights):
                nights[(b.room, b.check_in + timedelta(days=i))] += 1
    for o in data.out_of_order:
        for i in range((o["to"] - o["from"]).days):
            nights[(o["room"], o["from"] + timedelta(days=i))] += 1
    assert max(nights.values()) == 1


def test_guest_site_sells_what_back_office_has_not_sold():
    data = get_store().data
    for n in (14, 15, 16):
        assert data.inventory[("pool-villa", D0 + timedelta(days=n))].available == 0
    # only that scene sells a type out; every other night of the next 60 keeps a room to sell
    for i in range(60):
        for rt in data.room_types:
            if rt["slug"] == "pool-villa" and i in (14, 15, 16):
                continue
            assert data.inventory[(rt["slug"], D0 + timedelta(days=i))].available >= 1, (rt["slug"], i)


def test_codes_use_hotel_prefix_and_guests_are_fictional():
    data = get_store().data
    assert all(b.code.startswith(f"{data.hotel['bookingCodePrefix']}-") for b in data.ops.bookings)
    assert all(b.email.endswith("@example.com") for b in data.ops.bookings)
    assert len({b.code for b in data.ops.bookings}) == len(data.ops.bookings)


# ---------------------------------------------------------------- dashboard


def test_dashboard_numbers_are_consistent(client):
    r = client.get("/v1/admin/dashboard").json()
    k = r["kpis"]
    occ = k["occupancy_tonight"]
    assert occ["available"] == occ["total_rooms"] - 1  # OS03 out of order tonight
    assert occ["pct"] == round(occ["occupied"] / occ["available"] * 100, 1)
    assert k["revenue_mtd"]["amount_minor"] == k["channel_mix"]["total_minor"]
    assert abs(sum(i["share_pct"] for i in k["channel_mix"]["items"]) - 100) < 0.5
    assert 0 < k["adr"]["amount_minor"] and 0 < k["revpar"]["amount_minor"] <= k["adr"]["amount_minor"]
    assert len(r["forecast"]) == 30
    tonight = r["forecast"][0]
    assert tonight["booked"] == occ["occupied"] and tonight["forecast_pct"] == tonight["booked_pct"]
    assert all(f["low_pct"] <= f["forecast_pct"] <= f["high_pct"] <= 100 and f["forecast_pct"] >= f["booked_pct"]
               for f in r["forecast"])
    kinds = {a["kind"] for a in r["attention"]}
    assert {"sync_failed", "sold_out", "pending_payment"} <= kinds
    sold = next(a for a in r["attention"] if a["kind"] == "sold_out")
    assert (sold["room_type"]["slug"], sold["from"], sold["to"]) == ("pool-villa", d(14), d(17))
    assert next(a for a in r["attention"] if a["kind"] == "pending_payment")["count"] == 2
    assert r["activity"] and r["activity"] == sorted(r["activity"], key=lambda a: a["at"], reverse=True)


def test_today_lists_match_booking_views(client):
    dash = client.get("/v1/admin/dashboard").json()["today_lists"]
    page = client.get("/v1/admin/bookings").json()
    for view in ("arrivals", "departures", "in_house"):
        assert len(dash[view]) == page["views"][view]
    assert all(b["check_in"] == d(0) for b in dash["arrivals"])


# ---------------------------------------------------------------- reservations


def test_filters_and_pagination(client):
    r = client.get("/v1/admin/bookings", params={"preset": "pending_payment"}).json()
    assert r["total"] == 2 and {b["payment_status"] for b in r["items"]} == {"pending", "failed"}
    r = client.get("/v1/admin/bookings", params={"preset": "cancelled", "per_page": 5, "page": 2}).json()
    assert r["total"] == r["presets"]["cancelled"] and len(r["items"]) == 5
    assert all(b["status"] == "cancelled" for b in r["items"])
    r = client.get("/v1/admin/bookings", params={"q": "Kanya Srisuk", "channel": "direct", "per_page": 50}).json()
    assert any(b["code"] == "HZN-7K3Q9P" for b in r["items"])
    r = client.get("/v1/admin/bookings", params={"sort": "-total", "per_page": 20}).json()
    totals = [b["total"]["amount_minor"] for b in r["items"]]
    assert totals == sorted(totals, reverse=True)
    assert client.get("/v1/admin/bookings", params={"status": "lost"}).status_code == 422


# ---------------------------------------------------------------- rates & availability


def test_ari_grid_and_preview(client):
    g = client.get("/v1/admin/ari").json()
    assert len(g["days"]) == 14 and g["days"][0] == d(0)
    pv = next(t for t in g["room_types"] if t["slug"] == "pool-villa")
    sat = next(i for i, x in enumerate(g["days"]) if date.fromisoformat(x).weekday() == 5)
    assert pv["rates"]["FLEX_BB"][sat] == 2_150_000 and pv["rates"]["NR_RO"][sat] == 1_935_000
    # preview: Fri + Sat of a 2-week range, one type, a new Flexible price
    body = {"from": d(0), "to": d(13), "weekdays": [5, 6], "room_type_slugs": ["deluxe-garden"], "price_minor": 7_200_00}
    p = client.post("/v1/admin/ari/preview", json=body).json()
    fri_sat = [x for x in g["days"] if date.fromisoformat(x).isoweekday() in (5, 6)]
    assert p["nights"] == len(fri_sat) == p["changes"]["price"] == p["changes"]["derived_price"]
    assert p["total_cells"] == 2 * len(fri_sat) and p["saved"] is False
    # setting today's price changes nothing
    same = client.post("/v1/admin/ari/preview", json={**body, "price_minor": 690_000}).json()
    assert same["total_cells"] == 0
    # more rooms than are free gives a warning, never a silent overbooking
    w = client.post("/v1/admin/ari/preview", json={"from": d(14), "to": d(16), "weekdays": [1, 2, 3, 4, 5, 6, 7],
                                                  "room_type_slugs": ["pool-villa"], "rooms_to_sell": 2}).json()
    assert w["warning_count"] == 3 and {x["max"] for x in w["warnings"]} == {0}
    assert client.post("/v1/admin/ari/preview", json={**body, "weekdays": [0]}).status_code == 422
    assert client.post("/v1/admin/ari/preview", json={**body, "rate_plan_code": "NR_RO"}).status_code == 422
    assert client.get("/v1/admin/ari", params={"from": d(-1)}).status_code == 422


# ---------------------------------------------------------------- tape chart


def test_tape_chart_and_suggestions_never_conflict(client):
    c = client.get("/v1/admin/tape-chart", params={"from": d(-2), "to": d(12)}).json()
    os03 = next(r for g in c["groups"] for r in g["rooms"] if r["number"] == "OS03")
    assert any(b["kind"] == "out_of_order" and b["start"] == d(0) and b["end"] == d(6) for b in os03["blocks"])
    pv = next(g for g in c["groups"] if g["slug"] == "pool-villa")
    assert len(pv["rooms"]) == 8
    s = client.post("/v1/admin/tape-chart/suggest", json={"from": d(0), "to": d(14)}).json()
    assert s["saved"] is False
    data = get_store().data
    for sug in s["suggestions"]:
        assert sug["longest_after"] > sug["longest_before"] and 0 < len(sug["moves"]) <= 3
        busy = defaultdict(list)
        for b in data.ops.bookings:
            if b.room and b.occupies:
                busy[b.room].append([b.code, b.check_in, b.check_out])
        for o in data.out_of_order:
            busy[o["room"]].append([None, o["from"], o["to"]])
        for m in sug["moves"]:
            stay = next(x for x in busy[m["from_room"]] if x[0] == m["code"])
            assert stay[1] > D0  # only stays that have not arrived move
            busy[m["from_room"]].remove(stay)
            assert all(b2 <= stay[1] or a2 >= stay[2] for _, a2, b2 in busy[m["to_room"]])
            busy[m["to_room"]].append(stay)


# ---------------------------------------------------------------- channels & simulations


def test_channels_sync_log_and_retry(client):
    ch = client.get("/v1/admin/channels").json()
    assert [c["name"] for c in ch] == ["Direct website", "Booking.com", "Agoda", "Expedia"]
    assert all(c["simulated"] for c in ch if c["kind"] == "ota")
    jobs = client.get("/v1/admin/channel/sync-jobs", params={"status": "failed"}).json()
    assert jobs["total"] == 1
    failed = jobs["items"][0]
    assert (failed["channel"]["key"], failed["kind"], failed["room_type"]["slug"]) == ("agoda", "rate", "ocean-view-suite")
    r = client.post(f"/v1/admin/channel/sync-jobs/{failed['id']}/retry").json()
    assert r["status"] == "success" and r["attempts"] == failed["attempts"] + 1 and r["saved"] is False
    ok = client.get("/v1/admin/channel/sync-jobs", params={"status": "success", "per_page": 5}).json()["items"][0]
    assert client.post(f"/v1/admin/channel/sync-jobs/{ok['id']}/retry").status_code == 409
    all_jobs = client.get("/v1/admin/channel/sync-jobs", params={"per_page": 50}).json()
    assert all(j["at"] <= f"{D0.isoformat()}T05:00:00+00:00" for j in all_jobs["items"])  # nothing after noon


def test_race_never_overbooks(client):
    r = client.post("/v1/demo/simulate/race", json={"attempts": 50}).json()
    assert (r["attempts"], r["confirmed"], r["sold_out"], r["overbookings"]) == (50, 1, 49, 0)


def test_ota_simulation_respects_inventory_and_saves_nothing(client):
    full = client.post("/v1/demo/simulate/ota-booking", json={"channel": "agoda", "room_type": "pool-villa",
                                                              "check_in": d(14), "check_out": d(17)}).json()
    assert full["result"] == "sold_out" and full["sold_out_nights"] == [d(14), d(15), d(16)]
    before = get_store().data.inventory[("deluxe-garden", D0 + timedelta(days=20))].available
    ok = client.post("/v1/demo/simulate/ota-booking", json={"channel": "expedia", "room_type": "deluxe-garden",
                                                            "check_in": d(20), "check_out": d(23)}).json()
    assert ok["result"] == "confirmed" and ok["total"]["amount_minor"] == 3 * 690_000
    assert "Expedia" not in ok["pushed_to"] and ok["available_after"] == ok["available_before"] - 1
    assert get_store().data.inventory[("deluxe-garden", D0 + timedelta(days=20))].available == before
