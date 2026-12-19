"""Public API against the seed story with D0 frozen to the mockups' day (Thu 18 Mar 2027, ADR-0004)."""

from datetime import date, timedelta
import re
from pathlib import Path

import pytest
import yaml
from fastapi.testclient import TestClient

from app.core.clock import Clock
from app.core.store import Store, set_store
from app.main import app

D0 = date(2027, 3, 18)
B = 100


@pytest.fixture(scope="module")
def client():
    set_store(Store(Clock("Asia/Bangkok", fixed_d0=D0)))
    return TestClient(app)


def d(n: int) -> str:
    return (D0 + timedelta(days=n)).isoformat()


def test_property_is_the_horizon_demo_hotel(client):
    r = client.get("/v1/property", headers={"Accept-Language": "en"}).json()
    assert r["name"] == "Horizon Hotel & Resort"
    assert r["contact"]["phone"] == "+66 00 000 0000"
    assert r["contact"]["email"].endswith(".example")
    assert r["check_in_time"] == "14:00" and r["timezone"] == "Asia/Bangkok"
    assert r["today"] == D0.isoformat()


def test_language_negotiation(client):
    th = client.get("/v1/room-types/pool-villa", headers={"Accept-Language": "th-TH,th;q=0.9"}).json()
    en = client.get("/v1/room-types/pool-villa", headers={"Accept-Language": "fr, en;q=0.8"}).json()
    assert th["name"] == "พูล วิลล่า" and en["name"] == "Pool Villa"


def test_from_prices_are_lowest_sellable_bar_incl_taxes(client):
    rts = {r["slug"]: r for r in client.get("/v1/room-types").json()}
    assert [s for s in rts] == ["pool-villa", "deluxe-garden", "ocean-view-suite", "two-bedroom-residence"]
    assert rts["deluxe-garden"]["from_price"] == {"amount_minor": 6_900 * B, "currency": "THB"}
    assert rts["ocean-view-suite"]["from_price"]["amount_minor"] == 11_900 * B
    assert rts["pool-villa"]["from_price"]["amount_minor"] == 18_900 * B
    assert rts["two-bedroom-residence"]["from_price"]["amount_minor"] == 28_900 * B
    # photos come from public/media/manifest.json (never cropped from mockups)
    from seeds.demo import _PHOTOS
    for m in (m for r in rts.values() for m in r["media"]):
        assert m["url"] is None or (m["url"] == _PHOTOS[m["key"]]["url"] and m["url"].startswith("/media/"))


def test_pool_villa_sold_out_d14_to_d16_only(client):
    r = client.get("/v1/calendar", params={"from": d(13), "to": d(18), "room_type": "pool-villa"}).json()
    status = {x["date"]: x["status"] for x in r["days"]}
    assert status == {d(13): "available", d(14): "sold_out", d(15): "sold_out", d(16): "sold_out", d(17): "available"}


def test_saturday_pool_villa_price(client):
    sat = next(D0 + timedelta(days=i) for i in range(7) if (D0 + timedelta(days=i)).weekday() == 5)
    r = client.get("/v1/calendar", params={"from": sat.isoformat(), "to": (sat + timedelta(days=1)).isoformat(),
                                           "room_type": "pool-villa"}).json()
    assert r["days"][0]["lowest_nightly_minor"] == 21_500 * B


def test_property_calendar_lowest_price_and_os03_out_of_order(client):
    r = client.get("/v1/calendar", params={"from": d(0), "to": d(1)}).json()
    assert r["days"][0]["lowest_nightly_minor"] == 6_900 * B
    os = client.get("/v1/calendar", params={"from": d(5), "to": d(7), "room_type": "ocean-view-suite"}).json()
    # the guest site sells what the back office has not: 14 suites, minus OS03 until D+5, minus stays
    from app.core.store import get_store

    inv = get_store().data.inventory
    assert [inv[("ocean-view-suite", D0 + timedelta(days=i))].total for i in (5, 6)] == [13, 14]  # OS03 back after D+5
    expected = [inv[("ocean-view-suite", D0 + timedelta(days=i))].available for i in (5, 6)]
    assert [x["available_units"] for x in os["days"]] == expected


def test_occupancy_filters_room_types(client):
    r = client.get("/v1/calendar", params={"from": d(0), "to": d(1), "adults": 4}).json()
    assert r["days"][0]["lowest_nightly_minor"] == 28_900 * B  # only the Residence takes 4 adults


@pytest.mark.parametrize(
    "params",
    [
        {"from": d(0), "to": d(0)},
        {"from": d(0), "to": d(120)},
        {"from": d(-1), "to": d(2)},
        {"from": "not-a-date", "to": d(2)},
    ],
)
def test_calendar_problems(client, params):
    r = client.get("/v1/calendar", params=params)
    assert r.status_code == 422
    assert r.headers["content-type"].startswith("application/problem+json")
    assert r.json()["code"] == "VALIDATION_ERROR"


def test_not_found_is_problem(client):
    r = client.get("/v1/room-types/penthouse")
    assert r.status_code == 404 and r.json()["code"] == "NOT_FOUND"


def test_reviews_are_samples_and_average_is_computed(client):
    r = client.get("/v1/reviews").json()
    assert r["summary"]["all_samples"] is True
    assert all(i["is_sample"] for i in r["items"])
    assert r["summary"]["average"] == round(sum(i["rating"] for i in r["items"]) / len(r["items"]), 1)
    assert r["items"][0]["stayed_on"] == "2027-02"


def test_faq_placeholders_filled_from_property(client):
    en = client.get("/v1/faqs", headers={"Accept-Language": "en"}).json()
    assert "14:00" in en[0]["answer"] and "12:00" in en[0]["answer"] and "{" not in "".join(f["answer"] for f in en)
    assert any("35 minutes" in f["answer"] for f in en)


def test_offers(client):
    offers = client.get("/v1/offers").json()
    assert {o["slug"] for o in offers} == {"horizon-escape", "book-direct", "non-refundable"}
    assert client.get("/v1/offers/horizon-escape").json()["valid_to"] == d(196)
    assert client.get("/v1/offers/nope").status_code == 404


def test_every_route_is_in_openapi_spec(client):
    spec = yaml.safe_load((Path(__file__).resolve().parents[4] / "api" / "openapi.yaml").read_text(encoding="utf-8"))
    # parameter names may differ ({hold_id} in code, {id} in the spec): compare the shape only
    shape = lambda p: re.sub(r"\{[^}]+\}", "{}", p)  # noqa: E731
    spec_paths = {shape("/v1" + p) for p in spec["paths"]}
    # app.routes only lists the included routers here, so read every path from the generated schema
    served = [p for p in app.openapi()["paths"] if p.startswith("/v1")]
    assert len(served) > 30, "the route list came back empty: this test would check nothing"
    missing = [p for p in served if shape(p) not in spec_paths]
    assert not missing, f"missing from api/openapi.yaml (spec first, rule 21): {missing}"
