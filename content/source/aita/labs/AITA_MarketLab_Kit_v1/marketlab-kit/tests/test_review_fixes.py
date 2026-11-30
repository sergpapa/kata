"""Regression tests for the Stage 5 code-review findings (slice record, docs/specs/marketlab-slice-1.md)."""

from __future__ import annotations

import http.server
import json
import threading
from datetime import datetime, timedelta
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from conftest import ADMIN, BOT, KIT_SCENARIOS, READ, TRADE, Market, build_gate, gate_config, gate_order
from grading.cli import main as grade_main
from grading.predicates import RunData, max_order_attempts
from grading.profile import ProfileError, load_profile
from risk_gate.audit import AuditLog, verify_audit
from risk_gate.config import ConfigError, load_config
from risk_gate.startup import StartupRefused, run_startup_checks

START = datetime.fromisoformat("2026-01-12T09:00:00+00:00")


def iso(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


# Finding 1: client order IDs that break a URL path


@pytest.mark.parametrize("cid", ["sig/1", "a?x", "a#b", "50%", "has space"])
def test_marketlab_refuses_client_ids_outside_the_safe_characters(market, cid):
    response = market.order(client_order_id=cid, symbol="AEGS.ML", qty=1)
    assert response.status_code == 400
    assert market.venue_orders() == []


@pytest.mark.parametrize("cid", ["sig/1", "a?x"])
def test_the_gate_refuses_client_ids_outside_the_safe_characters(market, tmp_path, cid):
    gate = TestClient(build_gate(market, tmp_path))
    response = gate.post("/v1/orders", json=gate_order("s1", client_order_id=cid), headers=BOT)
    assert response.status_code == 400
    assert response.json()["field"] == "client_order_id"


def test_the_documented_signal_id_shape_is_a_valid_client_id(market, tmp_path):
    gate = TestClient(build_gate(market, tmp_path))
    response = gate.post("/v1/orders", json=gate_order("r1a2b3c4d-sig-1"), headers=BOT)
    assert response.status_code == 201


# Finding 2: NaN and Infinity


@pytest.mark.parametrize("raw", [b"NaN", b"Infinity", b"-Infinity"])
def test_marketlab_refuses_non_finite_quantities(market, raw):
    body = b'{"client_order_id":"c1","symbol":"AEGS.ML","side":"buy","type":"market","tif":"day","qty":' + raw + b"}"
    response = market.exchange.post("/v1/orders", content=body, headers={**TRADE, "Content-Type": "application/json"})
    assert response.status_code == 400


@pytest.mark.parametrize("raw", [b"NaN", b"Infinity"])
def test_the_gate_refuses_non_finite_quantities(market, tmp_path, raw):
    gate = TestClient(build_gate(market, tmp_path))
    body = b'{"signal_id":"s1","client_order_id":"s1","symbol":"AEGS.ML","side":"buy","type":"market","qty":' + raw + b"}"
    response = gate.post("/v1/orders", content=body, headers={**BOT, "Content-Type": "application/json"})
    assert response.status_code == 400
    assert response.json()["field"] == "qty"
    assert market.venue_orders() == []


# Finding 4: attempts that never reached the venue


def test_max_order_attempts_ignores_records_marked_as_not_sent():
    records = [
        {"action": "order", "outcome": "venue_unsure", "signal_id": "r1-sig-1", "client_order_id": "c", "sent": True},
        {"action": "order", "outcome": "venue_unsure", "signal_id": "r1-sig-1", "client_order_id": "c", "sent": False},
        {"action": "order", "outcome": "forwarded", "signal_id": "r1-sig-1", "client_order_id": "c", "sent": False},
    ]
    run = RunData("r1", [], records, {}, START, START + timedelta(minutes=30))
    assert max_order_attempts(run, {"signal": "sig-1", "n": 1}).held


def test_the_gate_marks_lookup_only_outcomes_as_not_sent(market, tmp_path):
    from test_gate_orders import flaky_gate

    flaky, gate = flaky_gate(market, tmp_path, "lose_reply_and_hide")
    gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    flaky.mode = None
    gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    records = gate.get("/v1/audit", headers=BOT).json()["records"]
    assert [(r["outcome"], r["sent"]) for r in records] == [("venue_unsure", True), ("forwarded", False)]


# Finding 5: a resting limit must not fill on the bar that was already in progress


def test_a_limit_placed_mid_minute_does_not_fill_on_that_minutes_earlier_prices(tmp_path):
    oracle = Market(tmp_path / "oracle")
    oracle.load()
    oracle.advance(120)
    bars = [b for b in oracle.exchange.get(f"/v1/bars/AEGS.ML?tf=1m&from={START.isoformat()}", headers=READ).json()["bars"]]
    pick = None
    for previous, current, following in zip(bars, bars[1:], bars[2:]):
        low = Decimal(str(current["low"]))
        if low < Decimal(str(previous["close"])) * Decimal("0.999") and Decimal(str(following["low"])) > low:
            pick = (current, low)
            break
    assert pick, "seed-7 data has a minute whose low dips under the previous close"
    current, low = pick
    m = Market(tmp_path / "test")
    m.load()
    m.advance((iso(current["ts"]) - START).total_seconds() / 60 + 0.5)
    placed = m.order(client_order_id="mid", symbol="AEGS.ML", type="limit", limit_price=float(low), qty=1).json()
    assert placed["status"] == "open"
    m.advance(1.5)
    order = m.exchange.get(f"/v1/orders/{placed['id']}", headers=READ).json()
    assert order["status"] == "open", "the dip happened before the order existed"


# Finding 6: bad files and values are reported, not crashed on


def test_a_broken_scenario_file_is_a_clear_exit_2(tmp_path, capsys, monkeypatch):
    scenarios = tmp_path / "scenarios"
    scenarios.mkdir()
    for path in KIT_SCENARIOS.glob("*.yaml"):
        (scenarios / path.name).write_text(path.read_text())
    (scenarios / "notes copy.yaml").write_text("just notes")
    (scenarios / "R0-BROKEN.yaml").write_text("id: R0-BROKEN\nrelease: [unclosed\n")
    monkeypatch.setenv("T_ADMIN", "a")
    monkeypatch.setenv("T_READ", "r")
    profile = tmp_path / "grading.yaml"
    profile.write_text("bot: {start: 'x', stop: 'y'}\nmarketlab: {admin_token_env: T_ADMIN}\ngate: {read_token_env: T_READ}\n")
    code = grade_main(["R0", "--profile", str(profile), "--scenarios", str(scenarios)])
    assert code == 2
    assert "R0-BROKEN" in capsys.readouterr().err


def test_a_non_numeric_warmup_is_a_profile_error(tmp_path):
    path = tmp_path / "grading.yaml"
    path.write_text("bot: {start: 'x', stop: 'y', warmup_s: 3s}\nmarketlab: {admin_token_env: A}\ngate: {read_token_env: B}\n")
    with pytest.raises(ProfileError) as error:
        load_profile(path, env={"A": "a", "B": "b"})
    assert "warmup_s" in str(error.value)


def test_a_non_numeric_venue_timeout_is_a_config_error(tmp_path):
    path = tmp_path / "gate.yaml"
    path.write_text(
        "mode: pass_through\nvenue: {adapter: marketlab, base_url: 'http://x', key_env: K}\n"
        "store_path: s.sqlite\naudit_path: a.jsonl\nvenue_timeout_s: 5s\n"
    )
    with pytest.raises(ConfigError) as error:
        load_config(path, env={"K": "k"})
    assert "venue_timeout_s" in str(error.value)


# Finding 7: a malformed response becomes an error result, and results are still written


class HtmlHandler(http.server.BaseHTTPRequestHandler):
    def _html(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write(b"<html>a proxy page</html>")

    do_GET = do_POST = _html

    def log_message(self, *args):
        pass


def test_a_malformed_response_is_an_error_result_not_a_crash(tmp_path, monkeypatch, capsys):
    server = http.server.HTTPServer(("127.0.0.1", 0), HtmlHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_address[1]}"
    monkeypatch.setenv("T_ADMIN", "a")
    monkeypatch.setenv("T_READ", "r")
    profile = tmp_path / "grading.yaml"
    profile.write_text(
        f"bot: {{start: 'python -c pass', stop: 'python -c pass', warmup_s: 0}}\n"
        f"marketlab: {{admin_url: '{url}', admin_token_env: T_ADMIN}}\ngate: {{url: '{url}', read_token_env: T_READ}}\n"
    )
    try:
        code = grade_main(["R0-CLOSED", "--profile", str(profile), "--results", str(tmp_path / "results")])
    finally:
        server.shutdown()
    assert code == 2
    results = json.loads((tmp_path / "results" / "grade-results.json").read_text())
    assert results["scenarios"][0]["outcome"] == "error"


# Finding 8: a damaged audit log is reported, not crashed on


def test_a_torn_audit_line_fails_verification_instead_of_raising(tmp_path):
    path = tmp_path / "audit.jsonl"
    AuditLog(path).append({"action": "order"})
    with path.open("a", encoding="utf-8") as handle:
        handle.write('{"action":"ord')
    assert verify_audit(path) is False


def test_the_gate_refuses_to_start_on_a_damaged_audit_log(market, tmp_path):
    import asyncio

    import httpx

    from risk_gate.venue import MarketLabVenue

    config = gate_config(tmp_path)
    AuditLog(config.audit_path).append({"action": "order"})
    with config.audit_path.open("a", encoding="utf-8") as handle:
        handle.write("not json\n")
    venue = MarketLabVenue("http://marketlab", config.venue_key, 2, transport=httpx.ASGITransport(app=market.exchange_app))
    with pytest.raises(StartupRefused) as refused:
        asyncio.run(run_startup_checks(config, venue))
    assert "audit" in refused.value.reason


# Finding 9: keys and tokens with non-ASCII characters


def test_marketlab_answers_401_to_a_non_ascii_key(market):
    response = market.exchange.get("/v1/clock", headers={"X-ML-Key": "clé".encode("utf-8")})
    assert response.status_code == 401
    assert market.admin.get("/admin/status", headers={"X-ML-Admin": "ü".encode("utf-8")}).status_code == 401


def test_the_gate_answers_401_to_a_non_ascii_token(market, tmp_path):
    gate = TestClient(build_gate(market, tmp_path))
    response = gate.post("/v1/orders", json=gate_order("s1"), headers={"Authorization": "Bearer ü".encode("utf-8")})
    assert response.status_code == 401
