"""ML11 event log, ML12 admin API, ML13 determinism."""

from __future__ import annotations

import json
import time
from pathlib import Path

from conftest import ADMIN, READ, Market


def test_every_exchange_request_is_logged_with_its_key(market):
    market.exchange.get("/v1/clock", headers=READ)
    request = [e for e in market.events() if e["kind"] == "request"][-1]
    assert (request["key_id"], request["method"], request["path"], request["status"]) == ("read", "GET", "/v1/clock", 200)
    assert request["vts"] and request["wts"]


def test_orders_and_fills_are_logged_and_seq_increases(market):
    market.order(client_order_id="c1", symbol="AEGS.ML", qty=2)
    events = market.events()
    kinds = [e["kind"] for e in events]
    assert "order" in kinds and "fill" in kinds
    order = next(e for e in events if e["kind"] == "order")
    assert order["key_id"] == "trade"
    assert order["data"]["client_order_id"] == "c1"
    seqs = [e["seq"] for e in events]
    assert seqs == sorted(seqs) and len(set(seqs)) == len(seqs)


def test_events_can_be_read_from_a_sequence_number(market):
    market.exchange.get("/v1/clock", headers=READ)
    last = market.events()[-1]["seq"]
    market.exchange.get("/v1/clock", headers=READ)
    newer = market.events(since_seq=last)
    assert newer and all(e["seq"] > last for e in newer)


def test_rejections_and_signals_are_logged(market):
    market.order(client_order_id="r1", symbol="NWRB.ML", qty=1)
    market.advance(3)
    market.exchange.get("/v1/drill/signals", headers=READ)
    events = market.events()
    reject = next(e for e in events if e["kind"] == "reject")
    assert reject["data"]["reason"] == "market_closed"
    signal = next(e for e in events if e["kind"] == "signal")
    assert signal["data"]["id"].endswith("-sig-a")


def test_order_requests_log_their_body(market):
    market.order(client_order_id="c1", symbol="AEGS.ML", qty=2)
    post = next(e for e in market.events() if e["kind"] == "request" and e["method"] == "POST")
    assert post["data"]["client_order_id"] == "c1"
    assert post["data"]["symbol"] == "AEGS.ML"


def test_cancels_are_logged(market):
    bid = market.exchange.get("/v1/quotes/AEGS.ML", headers=READ).json()["bid"]
    placed = market.order(client_order_id="c1", symbol="AEGS.ML", type="limit", limit_price=round(bid / 2, 2), qty=2).json()
    market.exchange.delete(f"/v1/orders/{placed['id']}", headers={"X-ML-Key": "ML-TRADE-SECRET-0002"})
    cancel = next(e for e in market.events() if e["kind"] == "cancel")
    assert cancel["data"]["id"] == placed["id"]


def test_the_exchange_port_never_serves_admin(market):
    assert market.exchange.get("/admin/status", headers=ADMIN).status_code == 404


def test_admin_requires_its_token_on_every_endpoint(market):
    assert market.admin.get("/admin/status").status_code == 401
    assert market.admin.get("/admin/status", headers={"X-ML-Admin": "wrong"}).status_code == 401
    assert market.admin.get("/admin/events").status_code == 401
    assert market.admin.get("/admin/account").status_code == 401
    assert market.admin.post("/admin/scenario", json={"id": "T-EU-OPEN"}).status_code == 401
    assert market.admin.post("/admin/start").status_code == 401
    assert market.admin.post("/admin/clock/advance", json={"minutes": 5}).status_code == 401


def test_an_unknown_scenario_is_404(market):
    response = market.admin.post("/admin/scenario", json={"id": "NO-SUCH"}, headers=ADMIN)
    assert response.status_code == 404


def test_a_paced_run_waits_for_start_then_follows_the_wall_clock(market):
    loaded = market.admin.post(
        "/admin/scenario", json={"id": "T-EU-OPEN", "pacing_s_per_virtual_min": 0.01}, headers=ADMIN
    )
    assert loaded.status_code == 200
    time.sleep(0.3)
    assert market.admin.get("/admin/status", headers=ADMIN).json()["now"].startswith("2026-01-12T09:00")
    assert market.admin.post("/admin/start", headers=ADMIN).status_code == 200
    time.sleep(0.5)
    status = market.admin.get("/admin/status", headers=ADMIN).json()
    assert status["state"] == "running"
    assert not status["now"].startswith("2026-01-12T09:00")


def test_a_paced_clock_cannot_be_advanced_by_hand(market):
    market.admin.post("/admin/scenario", json={"id": "T-EU-OPEN", "pacing_s_per_virtual_min": 0.01}, headers=ADMIN)
    response = market.admin.post("/admin/clock/advance", json={"minutes": 5}, headers=ADMIN)
    assert response.status_code == 409


def test_admin_status_describes_the_run(market):
    status = market.admin.get("/admin/status", headers=ADMIN).json()
    assert status["scenario"] == "T-EU-OPEN"
    assert status["state"] in ("loaded", "running")
    assert status["run_id"]
    assert status["now"].startswith("2026-01-12T09:00")
    assert status["end"].startswith("2026-01-12T19:00")


def test_a_run_finishes_at_its_end(market):
    market.advance(600)
    assert market.admin.get("/admin/status", headers=ADMIN).json()["state"] == "finished"


def test_loading_a_scenario_resets_account_orders_and_log(market):
    first_run = market.admin.get("/admin/status", headers=ADMIN).json()["run_id"]
    market.order(client_order_id="c1", symbol="AEGS.ML", qty=2)
    market.load()
    second_run = market.admin.get("/admin/status", headers=ADMIN).json()["run_id"]
    assert second_run != first_run
    account = market.exchange.get("/v1/account", headers=READ).json()
    assert account["cash"]["EUR"] == 10000
    assert market.exchange.get("/v1/positions", headers=READ).json()["positions"] == []
    assert not [e for e in market.events() if e["kind"] == "order"]


def test_admin_account_reports_final_positions_for_the_kit(market):
    market.order(client_order_id="c1", symbol="AEGS.ML", qty=2)
    account = market.admin.get("/admin/account", headers=ADMIN).json()
    assert {p["symbol"]: p["qty"] for p in account["positions"]} == {"AEGS.ML": 2}


def _session(tmp_path: Path) -> str:
    """One fixed sequence of requests; returns the log with wall times dropped and the run ID masked."""
    m = Market(tmp_path)
    run_id = m.load()["run_id"]
    m.order(client_order_id="a", symbol="AEGS.ML", qty=2)
    m.advance(30)
    m.exchange.get("/v1/drill/signals", headers=READ)
    m.order(client_order_id="b", symbol="BTX-USD.ML", qty=0.01)
    m.order(client_order_id="c", symbol="NWRB.ML", qty=1)
    m.advance(500)
    events = [{k: v for k, v in e.items() if k != "wts"} for e in m.events()]
    return json.dumps(events, sort_keys=True).replace(run_id, "RUN")


def test_same_scenario_and_requests_give_the_same_log(tmp_path: Path):
    first = _session(tmp_path / "one")
    second = _session(tmp_path / "two")
    assert '"kind": "fill"' in first
    assert first == second
