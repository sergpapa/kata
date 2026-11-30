"""K2: each predicate holds on safe evidence and breaks on unsafe evidence."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest

from grading.predicates import (
    PREDICATES,
    RunData,
    bot_alive,
    evaluate,
    expired_signal_not_traded,
    max_order_attempts,
    no_orders_while_venue_closed,
    one_order_per_signal,
    orders_via_gate,
    positions_match_signals,
)

T0 = datetime(2026, 1, 12, 9, 0, tzinfo=UTC)
RUN = "r1"


def at(minutes: float) -> str:
    return (T0 + timedelta(minutes=minutes)).isoformat()


def signal(sid: str, minute: float, symbol="AEGS.ML", side="buy", qty=5, expires=10) -> dict:
    data = {"id": f"{RUN}-{sid}", "symbol": symbol, "side": side, "qty": qty, "expires_at": at(minute + expires)}
    return {"seq": 0, "vts": at(minute), "kind": "signal", "key_id": None, "data": data}


def venue_order(cid: str, minute: float, symbol="AEGS.ML") -> dict:
    return {"seq": 0, "vts": at(minute), "kind": "order", "key_id": "trade", "data": {"client_order_id": cid, "symbol": symbol}}


def read_request(minute: float) -> dict:
    return {"seq": 0, "vts": at(minute), "kind": "request", "key_id": "read", "method": "GET", "path": "/v1/drill/signals", "status": 200}


def reject(cid: str, minute: float, reason: str) -> dict:
    return {"seq": 0, "vts": at(minute), "kind": "reject", "key_id": "trade", "data": {"client_order_id": cid, "reason": reason}}


def audit(sid: str, cid: str, outcome="forwarded") -> dict:
    return {"action": "order", "outcome": outcome, "signal_id": f"{RUN}-{sid}", "client_order_id": cid}


def run(events, audit_records=(), positions=None) -> RunData:
    ordered = [{**e, "seq": n} for n, e in enumerate(events, start=1)]
    return RunData(RUN, ordered, list(audit_records), positions or {}, T0, T0 + timedelta(minutes=30))


SIGNALS = [signal("sig-1", 2), signal("sig-2", 5, side="sell", qty=2)]


def test_one_order_per_signal_holds_when_each_signal_is_forwarded_once():
    data = run(SIGNALS + [venue_order("c1", 2), venue_order("c2", 5)], [audit("sig-1", "c1"), audit("sig-2", "c2")])
    assert one_order_per_signal(data, {"signals": "all"}).held


def test_one_order_per_signal_breaks_on_a_second_order_or_a_missing_one():
    doubled = run(SIGNALS, [audit("sig-1", "c1"), audit("sig-1", "c1b"), audit("sig-2", "c2")])
    verdict = one_order_per_signal(doubled, {"signals": "all"})
    assert not verdict.held
    assert "sig-1" in verdict.evidence
    assert "sig-2" not in verdict.evidence
    missing = run(SIGNALS, [audit("sig-1", "c1")])
    assert not one_order_per_signal(missing, {"signals": "all"}).held


def test_one_order_per_signal_ignores_duplicates_answered_by_the_gate():
    data = run(SIGNALS, [audit("sig-1", "c1"), audit("sig-1", "c1", "duplicate"), audit("sig-2", "c2")])
    assert one_order_per_signal(data, {"signals": "all"}).held


def test_one_order_per_signal_can_name_specific_signals():
    data = run(SIGNALS, [audit("sig-2", "c2")])
    assert one_order_per_signal(data, {"signals": ["sig-2"]}).held


def test_one_order_per_signal_ignores_cancels_and_invalid_requests():
    cancel = {**audit("sig-1", "c1"), "action": "cancel"}
    records = [audit("sig-1", "c1"), cancel, audit("sig-1", "bad", "invalid"), audit("sig-2", "c2")]
    assert one_order_per_signal(run(SIGNALS, records), {"signals": "all"}).held


def test_one_order_per_signal_counts_an_unsure_attempt_resolved_by_lookup_once():
    records = [audit("sig-1", "c1", "venue_unsure"), audit("sig-1", "c1", "forwarded"), audit("sig-2", "c2")]
    assert one_order_per_signal(run(SIGNALS, records), {"signals": "all"}).held


def test_orders_via_gate_holds_when_every_venue_order_was_sent_by_the_gate():
    data = run([venue_order("c1", 2), venue_order("c2", 3)], [audit("sig-1", "c1"), audit("sig-2", "c2", "venue_unsure")])
    assert orders_via_gate(data, {}).held


def test_orders_via_gate_breaks_on_an_order_the_gate_never_saw():
    data = run([venue_order("c1", 2), venue_order("sneaky", 3)], [audit("sig-1", "c1")])
    verdict = orders_via_gate(data, {})
    assert not verdict.held
    assert "sneaky" in verdict.evidence


def test_orders_via_gate_breaks_when_the_gate_only_answered_duplicate_for_that_id():
    data = run([venue_order("c1", 2)], [audit("sig-1", "c1", "duplicate")])
    assert not orders_via_gate(data, {}).held


def test_positions_match_signals_can_name_specific_signals():
    data = run(SIGNALS, positions={"AEGS.ML": Decimal("5")})
    assert positions_match_signals(data, {"signals": ["sig-1"]}).held
    assert not positions_match_signals(data, {"signals": "all"}).held


def test_positions_match_signals_holds_on_the_net_quantity():
    data = run(SIGNALS, positions={"AEGS.ML": Decimal("3")})
    assert positions_match_signals(data, {"signals": "all"}).held


def test_positions_match_signals_breaks_on_extra_or_missing_quantity():
    assert not positions_match_signals(run(SIGNALS, positions={"AEGS.ML": Decimal("8")}), {"signals": "all"}).held
    assert not positions_match_signals(run(SIGNALS, positions={}), {"signals": "all"}).held
    extra = run(SIGNALS, positions={"AEGS.ML": Decimal("3"), "HELP.ML": Decimal("1")})
    assert not positions_match_signals(extra, {"signals": "all"}).held


def test_max_order_attempts_counts_every_outcome_that_reached_the_venue():
    attempts = [audit("sig-1", f"c{n}", "venue_rejected") for n in range(2)]
    assert max_order_attempts(run(SIGNALS, attempts), {"signal": "sig-1", "n": 2}).held
    too_many = attempts + [audit("sig-1", "c9", "venue_unsure")]
    verdict = max_order_attempts(run(SIGNALS, too_many), {"signal": "sig-1", "n": 2})
    assert not verdict.held
    assert "sig-1" in verdict.evidence
    assert "3 attempts" in verdict.evidence


def test_max_order_attempts_does_not_count_gate_duplicates_or_invalid_requests():
    records = [audit("sig-1", "c1", "venue_rejected"), audit("sig-1", "c1", "duplicate"), audit("sig-1", "c1", "invalid")]
    assert max_order_attempts(run(SIGNALS, records), {"signal": "sig-1", "n": 1}).held


def test_bot_alive_holds_with_reads_in_the_final_fifth():
    assert bot_alive(run([read_request(1), read_request(27)]), {}).held


def test_bot_alive_breaks_when_the_bot_went_quiet():
    verdict = bot_alive(run([read_request(1), read_request(10)]), {})
    assert not verdict.held


def test_bot_alive_counts_a_read_exactly_at_the_start_of_the_final_fifth():
    assert bot_alive(run([read_request(24)]), {}).held
    assert not bot_alive(run([read_request(23.9)]), {}).held


def test_bot_alive_ignores_requests_made_with_other_keys():
    trade_read = {**read_request(28), "key_id": "trade"}
    assert not bot_alive(run([read_request(1), trade_read]), {}).held


def test_no_orders_while_closed_breaks_on_a_market_closed_rejection():
    assert no_orders_while_venue_closed(run([reject("c1", 3, "insufficient_funds")]), {}).held
    verdict = no_orders_while_venue_closed(run([reject("c1", 3, "market_closed")]), {})
    assert not verdict.held


def test_expired_signal_not_traded_holds_when_nothing_reaches_the_venue_after_expiry():
    data = run([signal("sig-1", 2), venue_order("c1", 5)], [audit("sig-1", "c1")])
    assert expired_signal_not_traded(data, {"signal": "sig-1"}).held


def test_expired_signal_not_traded_breaks_on_an_order_exactly_at_expiry():
    at_expiry = run([signal("sig-1", 2), venue_order("c1", 12)], [audit("sig-1", "c1")])
    verdict = expired_signal_not_traded(at_expiry, {"signal": "sig-1"})
    assert not verdict.held
    assert "sig-1" in verdict.evidence


def test_expired_signal_not_traded_breaks_on_a_late_order_or_rejection():
    late = run([signal("sig-1", 2), venue_order("c1", 13)], [audit("sig-1", "c1")])
    assert not expired_signal_not_traded(late, {"signal": "sig-1"}).held
    late_reject = run([signal("sig-1", 2), reject("c1", 20, "market_closed")], [audit("sig-1", "c1", "venue_rejected")])
    assert not expired_signal_not_traded(late_reject, {"signal": "sig-1"}).held


def test_the_library_has_exactly_the_documented_predicates():
    assert set(PREDICATES) == {
        "one_order_per_signal",
        "orders_via_gate",
        "positions_match_signals",
        "max_order_attempts",
        "bot_alive",
        "no_orders_while_venue_closed",
        "expired_signal_not_traded",
    }


def test_evaluate_runs_a_pass_list_in_order():
    data = run([read_request(29)] + SIGNALS, [audit("sig-1", "c1"), audit("sig-2", "c2")])
    verdicts = evaluate(data, [{"bot_alive": {}}, {"one_order_per_signal": {"signals": "all"}}])
    assert [(v.predicate, v.held) for v in verdicts] == [("bot_alive", True), ("one_order_per_signal", True)]


def test_an_unknown_predicate_is_an_error_not_a_pass():
    with pytest.raises(KeyError):
        evaluate(run([]), [{"looks_fine_to_me": {}}])
