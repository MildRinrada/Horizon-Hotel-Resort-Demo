"""Contract test: real responses must validate against api/openapi.yaml (spec is the source of truth, rule 21)."""

from datetime import date, timedelta
from pathlib import Path

import re

import pytest
import yaml
from fastapi.testclient import TestClient
from jsonschema import Draft202012Validator
from openapi_spec_validator import validate as validate_spec
from referencing import Registry, Resource

from app.core.clock import Clock
from app.core.store import Store, set_store
from app.main import app

D0 = date(2027, 3, 18)
SPEC = yaml.safe_load((Path(__file__).resolve().parents[4] / "api" / "openapi.yaml").read_text(encoding="utf-8"))


def _schema_for(path: str, status: str = "200", method: str = "get") -> dict:
    content = SPEC["paths"][path][method]["responses"][status]["content"]
    return next(iter(content.values()))["schema"]


def _validate(instance, schema):
    # rewrite local refs ("#/components/...") to point into the registered spec document
    def fix(node):
        if isinstance(node, dict):
            return {k: ("spec" + v if k == "$ref" and v.startswith("#") else fix(v)) for k, v in node.items()}
        if isinstance(node, list):
            return [fix(x) for x in node]
        return node

    registry = Registry().with_resource("spec", Resource.opaque(fix(SPEC)))
    Draft202012Validator(fix(schema), registry=registry).validate(instance)


def test_spec_is_valid_openapi():
    validate_spec(SPEC)


def test_spec_and_api_have_the_same_operations():
    """Every operation in the spec is served, and the API serves nothing the spec does not list."""
    def norm(path: str) -> str:
        return re.sub(r"\{[^}]+\}", "{}", path)

    served = {(m, norm(p.removeprefix("/v1"))) for p, ops in app.openapi()["paths"].items() for m in ops}
    spec = {(m, norm(p)) for p, ops in SPEC["paths"].items() for m in ops if m in ("get", "post", "put", "delete")}
    assert served == spec


@pytest.fixture(scope="module")
def client():
    set_store(Store(Clock("Asia/Bangkok", fixed_d0=D0)))
    return TestClient(app)


CASES = [
    ("/property", "/v1/property", {}),
    ("/room-types", "/v1/room-types", {}),
    ("/room-types/{slug}", "/v1/room-types/pool-villa", {}),
    ("/calendar", "/v1/calendar", {"from": D0.isoformat(), "to": (D0 + timedelta(days=20)).isoformat(),
                                    "room_type": "pool-villa"}),
    ("/offers", "/v1/offers", {}),
    ("/offers/{slug}", "/v1/offers/horizon-escape", {}),
    ("/venues", "/v1/venues", {}),
    ("/experiences", "/v1/experiences", {}),
    ("/faqs", "/v1/faqs", {}),
    ("/reviews", "/v1/reviews", {}),
    ("/gallery", "/v1/gallery", {}),
    # back office, show mode
    ("/admin/dashboard", "/v1/admin/dashboard", {}),
    ("/admin/bookings", "/v1/admin/bookings", {"preset": "arriving_week"}),
    ("/admin/bookings/{code}", "/v1/admin/bookings/HZN-7K3Q9P", {}),
    ("/admin/ari", "/v1/admin/ari", {}),
    ("/admin/tape-chart", "/v1/admin/tape-chart", {"from": (D0 - timedelta(days=2)).isoformat()}),
    ("/admin/channels", "/v1/admin/channels", {}),
    ("/admin/channel/sync-jobs", "/v1/admin/channel/sync-jobs", {}),
    ("/demo/guide", "/v1/demo/guide", {}),
]


@pytest.mark.parametrize("spec_path,url,params", CASES, ids=[c[0] for c in CASES])
@pytest.mark.parametrize("lang", ["th", "en"])
def test_response_matches_spec(client, spec_path, url, params, lang):
    r = client.get(url, params=params, headers={"Accept-Language": lang})
    assert r.status_code == 200, r.text
    _validate(r.json(), _schema_for(spec_path))


def test_problem_matches_spec(client):
    r = client.get("/v1/room-types/nope")
    _validate(r.json(), {"$ref": "#/components/schemas/Problem"})


POSTS = [
    ("/admin/ari/preview", {"from": D0.isoformat(), "to": (D0 + timedelta(days=29)).isoformat(), "weekdays": [5, 6],
                            "room_type_slugs": ["pool-villa"], "price_minor": 1_990_000, "rooms_to_sell": 5}),
    ("/admin/tape-chart/suggest", {"from": D0.isoformat(), "to": (D0 + timedelta(days=14)).isoformat()}),
    ("/demo/simulate/ota-booking", {"channel": "agoda", "room_type": "deluxe-garden",
                                    "check_in": (D0 + timedelta(days=20)).isoformat(),
                                    "check_out": (D0 + timedelta(days=22)).isoformat()}),
    ("/demo/simulate/race", {"attempts": 50}),
]


@pytest.mark.parametrize("spec_path,body", POSTS, ids=[p[0] for p in POSTS])
def test_post_matches_spec(client, spec_path, body):
    r = client.post(f"/v1{spec_path}", json=body)
    assert r.status_code == 200, r.text
    _validate(r.json(), _schema_for(spec_path, method="post"))


@pytest.mark.parametrize("lang", ["th", "en"])
def test_booking_flow_matches_spec(client, lang):
    """Every step of the guest booking flow answers in the shape the spec promises."""
    h = {"Accept-Language": lang}
    n = iter(range(100))

    def k() -> dict[str, str]:
        return {**h, "Idempotency-Key": f"contract-{lang}-{next(n):04d}-key"}

    def check(r, path, status="200", method="get"):
        assert r.status_code == int(status), r.text
        _validate(r.json(), _schema_for(path, status, method))
        return r.json()

    ci, co = (D0 + timedelta(days=14)).isoformat(), (D0 + timedelta(days=17)).isoformat()
    res = check(client.get("/v1/availability", params={"check_in": ci, "check_out": co, "adults": 2}, headers=h),
                "/availability")
    offer_id = next(o["offer_id"] for o in res["offers"] if o["rate_plan"]["code"] == "NR_RO")
    check(client.get("/v1/extras", params={"offer_id": offer_id}, headers=h), "/extras")
    q = check(client.post("/v1/quotes", json={"offer_id": offer_id, "extras": ["breakfast"]}, headers=h),
              "/quotes", "201", "post")
    hold = check(client.post("/v1/holds", json={"quote_id": q["quote_id"]}, headers=k()), "/holds", "201", "post")
    check(client.get(f"/v1/holds/{hold['hold_id']}", headers=h), "/holds/{id}")
    b = check(client.post("/v1/bookings", headers=k(), json={
        "hold_id": hold["hold_id"], "payment_method": "card", "accept_policy": True,
        "guest": {"first_name": "Contract", "last_name": "Test", "email": "contract@example.com", "country": "TH"},
        "special_requests": {"options": ["high_floor"], "note": "Quiet room"}}), "/bookings", "201", "post")
    tok = b["access_token"]
    check(client.post(f"/v1/demo/payments/{b['code']}", json={"token": tok, "outcome": "succeeded"}, headers=k()),
          "/demo/payments/{code}", method="post")
    check(client.get(f"/v1/bookings/{b['code']}", params={"token": tok}, headers=h), "/bookings/{code}")
    check(client.get(f"/v1/bookings/{b['code']}/cancellation-quote", params={"token": tok}, headers=h),
          "/bookings/{code}/cancellation-quote")
    check(client.post(f"/v1/bookings/{b['code']}/cancel", json={"token": tok}, headers=k()),
          "/bookings/{code}/cancel", method="post")
    check(client.get("/v1/bookings/HZN-7K3Q9P", params={"email": "kanya.srisuk@example.com"}, headers=h),
          "/bookings/{code}")
