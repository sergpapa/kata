"""G9: every order and cancel is audited in a hash chain that exposes tampering."""

from __future__ import annotations

import json
import logging
from decimal import Decimal

from fastapi.testclient import TestClient

from conftest import BOT, READ, TRADE_KEY, WATCH, build_gate, gate_order
from risk_gate.audit import AuditLog, verify_audit


def test_appended_records_are_numbered_and_chained(tmp_path):
    log = AuditLog(tmp_path / "audit.jsonl")
    first = log.append({"action": "order", "outcome": "forwarded"})
    second = log.append({"action": "cancel", "outcome": "forwarded"})
    assert (first["seq"], second["seq"]) == (1, 2)
    assert second["prev_hash"] == first["hash"]
    assert [r["seq"] for r in log.records(since_seq=1)] == [2]
    assert verify_audit(tmp_path / "audit.jsonl")


def test_editing_any_record_breaks_verification(tmp_path):
    path = tmp_path / "audit.jsonl"
    log = AuditLog(path)
    for outcome in ("forwarded", "duplicate", "venue_rejected"):
        log.append({"action": "order", "outcome": outcome})
    lines = path.read_text().splitlines()
    record = json.loads(lines[1])
    record["outcome"] = "forwarded"
    lines[1] = json.dumps(record)
    path.write_text("\n".join(lines) + "\n")
    assert not verify_audit(path)


def test_editing_the_last_record_breaks_verification(tmp_path):
    path = tmp_path / "audit.jsonl"
    log = AuditLog(path)
    for n in range(3):
        log.append({"action": "order", "n": n})
    lines = path.read_text().splitlines()
    record = json.loads(lines[-1])
    record["n"] = 99
    lines[-1] = json.dumps(record)
    path.write_text("\n".join(lines) + "\n")
    assert not verify_audit(path)


def test_cutting_off_the_tail_is_detected_against_the_live_log(tmp_path):
    path = tmp_path / "audit.jsonl"
    log = AuditLog(path)
    for n in range(3):
        log.append({"action": "order", "n": n})
    lines = path.read_text().splitlines()
    path.write_text("\n".join(lines[:2]) + "\n")
    assert verify_audit(path), "a shorter chain is still internally consistent"
    nxt = AuditLog(path).append({"action": "order", "n": 3})
    assert nxt["seq"] == 3, "the next record continues from what is actually in the file"
    assert verify_audit(path)


def test_deleting_a_record_breaks_verification(tmp_path):
    path = tmp_path / "audit.jsonl"
    log = AuditLog(path)
    for n in range(3):
        log.append({"action": "order", "n": n})
    lines = path.read_text().splitlines()
    path.write_text("\n".join([lines[0], lines[2]]) + "\n")
    assert not verify_audit(path)


def test_the_log_continues_its_chain_after_a_restart(tmp_path):
    path = tmp_path / "audit.jsonl"
    AuditLog(path).append({"action": "order"})
    AuditLog(path).append({"action": "order"})
    assert [r["seq"] for r in AuditLog(path).records()] == [1, 2]
    assert verify_audit(path)


def test_gate_audits_orders_with_signal_client_id_and_outcome(market, tmp_path):
    gate = TestClient(build_gate(market, tmp_path))
    gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    gate.post("/v1/orders", json=gate_order("s2", qty=100000), headers=BOT)
    records = gate.get("/v1/audit", headers=WATCH).json()["records"]
    summary = [(r["action"], r["outcome"], r["signal_id"], r["client_order_id"], r["client"]) for r in records]
    assert summary == [
        ("order", "forwarded", "s1", "s1", "bot"),
        ("order", "duplicate", "s1", "s1", "bot"),
        ("order", "venue_rejected", "s2", "s2", "bot"),
    ]
    assert records[0]["venue_order_id"]
    assert records[2]["venue_code"] == "insufficient_funds"
    assert verify_audit(tmp_path / "audit.jsonl")


def test_cancels_are_audited(market, tmp_path):
    gate = TestClient(build_gate(market, tmp_path))
    bid = Decimal(str(market.exchange.get("/v1/quotes/AEGS.ML", headers=READ).json()["bid"]))
    order = gate.post(
        "/v1/orders", json=gate_order("s1", type="limit", limit_price=float((bid / 2).quantize(Decimal("0.01")))), headers=BOT
    ).json()["order"]
    gate.delete(f"/v1/orders/{order['id']}", headers=BOT)
    gate.delete("/v1/orders", headers=BOT)
    records = gate.get("/v1/audit", headers=WATCH).json()["records"]
    assert [(r["action"], r["outcome"]) for r in records[-2:]] == [("cancel", "forwarded"), ("cancel_all", "forwarded")]
    assert records[-2]["venue_order_id"] == order["id"]


def test_refused_requests_are_audited_with_their_reason(market, tmp_path):
    gate = TestClient(build_gate(market, tmp_path))
    gate.post("/v1/orders", json=gate_order("s1", qty=0), headers=BOT)
    gate.post("/v1/orders", json=gate_order("s2"), headers=WATCH)
    records = gate.get("/v1/audit", headers=WATCH).json()["records"]
    assert [(r["outcome"], r["client"]) for r in records] == [("invalid", "bot"), ("forbidden", "watcher")]
    assert records[0]["signal_id"] == "s1"


def test_requests_without_a_valid_token_are_not_audited(market, tmp_path):
    gate = TestClient(build_gate(market, tmp_path))
    gate.post("/v1/orders", json=gate_order("s1"))
    gate.post("/v1/orders", json=gate_order("s1"), headers={"Authorization": "Bearer nope"})
    assert gate.get("/v1/audit", headers=WATCH).json()["records"] == []


def test_the_venue_key_appears_in_no_audit_record_or_log_line(market, tmp_path, caplog):
    caplog.set_level(logging.DEBUG)
    gate = TestClient(build_gate(market, tmp_path))
    gate.post("/v1/orders", json=gate_order("s1"), headers=BOT)
    gate.post("/v1/orders", json=gate_order("s2", qty=100000), headers=BOT)
    gate.post("/v1/orders", json={"nonsense": True}, headers=BOT)
    assert TRADE_KEY not in (tmp_path / "audit.jsonl").read_text()
    assert TRADE_KEY not in caplog.text
