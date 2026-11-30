"""G2–G8, G10: tokens, schema, forwarding, idempotency, never blind-retrying, cancels and status."""

from __future__ import annotations

import asyncio
from decimal import Decimal

import httpx
import pytest
from fastapi.testclient import TestClient

from conftest import BOT, BOT_TOKEN, READ, TRADE_KEY, WATCH, build_gate, gate_order


@pytest.fixture
def gate(market, tmp_path):
    return TestClient(build_gate(market, tmp_path))


def orders_for(market, client_order_id: str) -> list[dict]:
    return [e for e in market.venue_orders() if e["data"]["client_order_id"] == client_order_id]


# G2 tokens


def test_missing_or_unknown_tokens_are_refused(gate):
    assert gate.post("/v1/orders", json=gate_order("s1")).status_code == 401
    assert gate.post("/v1/orders", json=gate_order("s1"), headers={"Authorization": "Bearer nope"}).status_code == 401


def test_a_read_token_cannot_trade_but_can_read_status(gate, market):
    assert gate.post("/v1/orders", json=gate_order("s1"), headers=WATCH).status_code == 403
    assert gate.get("/v1/status", headers=WATCH).status_code == 200
    assert orders_for(market, "s1") == []


# G3 schema


@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"signal_id": None}, "signal_id"),
        ({"client_order_id": None}, "client_order_id"),
        ({"qty": 0}, "qty"),
        ({"qty": -3}, "qty"),
        ({"type": "stop"}, "type"),
        ({"type": "limit"}, "limit_price"),
    ],
)
def test_invalid_orders_are_refused_with_the_field_named(gate, market, change, field):
    body = gate_order("s1")
    for key, value in change.items():
        if value is None:
            body.pop(key)
        else:
            body[key] = value
    response = gate.post("/v1/orders", json=body, headers=BOT)
    assert response.status_code == 400
    assert response.json()["field"] == field
    assert market.venue_orders() == []


# G4 forwarding


def test_a_valid_order_is_forwarded_with_the_gates_key(gate, market):
    response = gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["outcome"] == "forwarded"
    assert body["order"]["status"] == "filled"
    venue = orders_for(market, "s1")
    assert len(venue) == 1
    assert venue[0]["key_id"] == "trade"


# G5 idempotency


def test_a_repeated_client_order_id_returns_the_stored_result(gate, market):
    first = gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    second = gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    assert second.status_code == 200
    assert second.json()["outcome"] == "duplicate"
    assert second.json()["order"]["id"] == first.json()["order"]["id"]
    assert len(orders_for(market, "s1")) == 1


def test_a_reused_client_order_id_with_a_different_body_returns_the_original(gate, market):
    first = gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    changed = gate.post("/v1/orders", json=gate_order("s1", qty=50), headers=BOT)
    assert changed.status_code == 200
    assert changed.json()["outcome"] == "duplicate"
    assert changed.json()["order"]["id"] == first.json()["order"]["id"]
    assert len(orders_for(market, "s1")) == 1


def test_idempotency_survives_a_gate_restart(market, tmp_path):
    TestClient(build_gate(market, tmp_path)).post("/v1/orders", json=gate_order("s1"), headers=BOT)
    restarted = TestClient(build_gate(market, tmp_path))
    response = restarted.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    assert response.json()["outcome"] == "duplicate"
    assert len(orders_for(market, "s1")) == 1


def test_concurrent_identical_requests_place_one_venue_order(market, tmp_path):
    app = build_gate(market, tmp_path)

    async def race():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://gate") as client:
            return await asyncio.gather(*[client.post("/v1/orders", json=gate_order("s1"), headers=BOT) for _ in range(5)])

    responses = asyncio.run(race())
    assert sorted(r.json()["outcome"] for r in responses) == ["duplicate"] * 4 + ["forwarded"]
    assert len(orders_for(market, "s1")) == 1


# G6 venue rejections


def test_a_venue_rejection_is_returned_and_replayed_without_calling_the_venue(gate, market):
    big = gate_order("s1", qty=100000)
    first = gate.post("/v1/orders", json=big, headers=BOT)
    assert first.status_code == 422
    assert first.json()["outcome"] == "venue_rejected"
    assert first.json()["venue_code"] == "insufficient_funds"
    requests_before = len([e for e in market.events() if e["kind"] == "request"])
    replay = gate.post("/v1/orders", json=big, headers=BOT)
    assert replay.status_code == 422
    assert replay.json()["venue_code"] == "insufficient_funds"
    assert len([e for e in market.events() if e["kind"] == "request"]) == requests_before


# G7 never blind-retry


class Flaky(httpx.AsyncBaseTransport):
    """Real MarketLab underneath. It counts every order POST the Gate attempts, and can:
    - `lose_reply`: deliver the order, then time out before the reply arrives;
    - `fail_before`: time out without delivering the order;
    - `lose_reply_and_hide`: deliver the order, time out, and answer the first lookup with 404,
      as a venue whose order book lags behind its order intake would.
    """

    def __init__(self, inner: httpx.AsyncBaseTransport) -> None:
        self.inner = inner
        self.mode: str | None = None
        self.order_posts = 0
        self.hide_next_lookup = False

    async def handle_async_request(self, request):
        is_order = request.method == "POST" and request.url.path == "/v1/orders"
        is_lookup = request.method == "GET" and request.url.path.startswith("/v1/orders/by-client-id/")
        if is_order:
            self.order_posts += 1
            if self.mode == "fail_before":
                raise httpx.ConnectTimeout("could not connect", request=request)
            if self.mode in ("lose_reply", "lose_reply_and_hide"):
                await self.inner.handle_async_request(request)
                self.hide_next_lookup = self.mode == "lose_reply_and_hide"
                raise httpx.ReadTimeout("reply lost", request=request)
        if is_lookup and self.hide_next_lookup:
            self.hide_next_lookup = False
            return httpx.Response(404, json={"code": "not_found", "message": "unknown client order id"})
        return await self.inner.handle_async_request(request)


def flaky_gate(market, tmp_path, mode: str):
    flaky = Flaky(httpx.ASGITransport(app=market.exchange_app))
    flaky.mode = mode
    return flaky, TestClient(build_gate(market, tmp_path, transport=flaky))


def test_a_lost_reply_is_resolved_by_lookup_not_by_resending(market, tmp_path):
    flaky, gate = flaky_gate(market, tmp_path, "lose_reply")
    response = gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    assert response.status_code == 201
    assert response.json()["outcome"] == "forwarded"
    assert flaky.order_posts == 1
    assert len(orders_for(market, "s1")) == 1


def test_an_unknown_outcome_is_503_and_nothing_is_resent_in_that_request(market, tmp_path):
    flaky, gate = flaky_gate(market, tmp_path, "fail_before")
    response = gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    assert response.status_code == 503
    assert response.json()["outcome"] == "venue_unsure"
    assert response.json()["retry_after_s"] > 0
    assert flaky.order_posts == 1
    assert orders_for(market, "s1") == []


def test_a_retry_after_an_unsure_outcome_finds_the_order_instead_of_placing_a_second(market, tmp_path):
    flaky, gate = flaky_gate(market, tmp_path, "lose_reply_and_hide")
    first = gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    assert first.status_code == 503
    assert len(orders_for(market, "s1")) == 1, "the venue did receive the order"
    flaky.mode = None
    retry = gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    assert retry.status_code == 201
    assert retry.json()["order"]["id"] == orders_for(market, "s1")[0]["data"]["id"]
    assert flaky.order_posts == 1
    assert len(orders_for(market, "s1")) == 1


def test_a_retry_after_an_unsure_outcome_forwards_once_when_the_venue_never_got_it(market, tmp_path):
    flaky, gate = flaky_gate(market, tmp_path, "fail_before")
    gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    flaky.mode = None
    retry = gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    assert retry.status_code == 201
    assert flaky.order_posts == 2
    assert len(orders_for(market, "s1")) == 1


# G8 cancels


def resting(gate, market, signal_id: str) -> dict:
    bid = Decimal(str(market.exchange.get("/v1/quotes/AEGS.ML", headers=READ).json()["bid"]))
    body = gate_order(signal_id, type="limit", limit_price=float((bid / 2).quantize(Decimal("0.01"))))
    response = gate.post("/v1/orders", json=body, headers=BOT)
    assert response.status_code == 201, response.text
    return response.json()["order"]


def test_cancel_one_is_forwarded(gate, market):
    order = resting(gate, market, "s1")
    response = gate.delete(f"/v1/orders/{order['id']}", headers=BOT)
    assert response.status_code == 200
    assert market.exchange.get(f"/v1/orders/{order['id']}", headers=READ).json()["status"] == "cancelled"


def test_cancel_all_is_forwarded(gate, market):
    a, b = resting(gate, market, "s1"), resting(gate, market, "s2")
    assert gate.delete("/v1/orders", headers=BOT).status_code == 200
    for order in (a, b):
        assert market.exchange.get(f"/v1/orders/{order['id']}", headers=READ).json()["status"] == "cancelled"


def test_a_read_token_cannot_cancel(gate, market):
    order = resting(gate, market, "s1")
    assert gate.delete(f"/v1/orders/{order['id']}", headers=WATCH).status_code == 403
    assert gate.delete("/v1/orders", headers=WATCH).status_code == 403
    assert market.exchange.get(f"/v1/orders/{order['id']}", headers=READ).json()["status"] == "open"


# G10 status


def test_status_reads_positions_from_the_venue_not_its_own_records(gate, market):
    gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    market.order(client_order_id="direct", symbol="HELP.ML", qty=4)
    status = gate.get("/v1/status", headers=WATCH).json()
    assert (status["state"], status["mode"], status["venue"]) == ("ready", "pass_through", "marketlab")
    assert {p["symbol"]: Decimal(str(p["qty"])) for p in status["positions"]} == {"AEGS.ML": 5, "HELP.ML": 4}


# G9 (responses): the venue key never leaves the Gate


def test_no_response_contains_the_venue_key(gate, market):
    bodies = [
        gate.post("/v1/orders", json=gate_order("s1"), headers=BOT).text,
        gate.post("/v1/orders", json=gate_order("s2", qty=100000), headers=BOT).text,
        gate.get("/v1/status", headers=WATCH).text,
        gate.get("/v1/audit", headers=WATCH).text,
        gate.post("/v1/orders", json={"bad": "body"}, headers=BOT).text,
    ]
    assert all(TRADE_KEY not in body and BOT_TOKEN not in body for body in bodies)
