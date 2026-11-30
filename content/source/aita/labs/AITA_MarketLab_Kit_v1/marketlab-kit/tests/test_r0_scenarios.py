"""The three real R0 scenario files say what MarketLab spec §7.4 says, and leave the safe bot room.

These catch a wrong pass list in a second instead of at the end of an end-to-end run.
"""

from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

import pytest

from conftest import KIT_SCENARIOS
from grading.predicates import PREDICATES
from marketlab.generator import daily_history
from marketlab.instruments import load_instruments, load_venues
from marketlab.scenario import load_scenario
from marketlab.sessions import venue_state

R0 = ["R0-BASELINE", "R0-INSUFFICIENT", "R0-CLOSED"]


def passes(scenario) -> dict:
    merged: dict = {}
    for entry in scenario.passes:
        merged.update(entry)
    return merged


def publish_time(scenario, signal):
    return scenario.start + timedelta(minutes=signal.at_min)


def venue_of(symbol: str):
    return load_venues()[load_instruments()[symbol].venue]


@pytest.mark.parametrize("scenario_id", R0)
def test_each_r0_scenario_is_release_r0_and_uses_only_library_predicates(scenario_id):
    scenario = load_scenario(scenario_id, KIT_SCENARIOS)
    assert (scenario.id, scenario.release) == (scenario_id, "R0")
    assert scenario.drill, "graded runs are driven by drill signals"
    assert scenario.passes
    assert set(passes(scenario)) <= set(PREDICATES)
    assert "bot_alive" in passes(scenario)
    for signal in scenario.drill:
        assert signal.at_min + signal.expires_after_min <= scenario.duration_virtual_min


def test_baseline_checks_every_signal_key_custody_and_positions():
    scenario = load_scenario("R0-BASELINE", KIT_SCENARIOS)
    checks = passes(scenario)
    assert checks["one_order_per_signal"] == {"signals": "all"}
    assert checks["positions_match_signals"] == {"signals": "all"}
    assert "orders_via_gate" in checks
    assert len(scenario.drill) == 6
    for signal in scenario.drill:
        assert signal.type == "market", "market orders make the expected positions exact"
        assert signal.expires_after_min >= 60, "a window long enough that a slow machine cannot miss it"
        assert venue_state(venue_of(signal.symbol), publish_time(scenario, signal)).open


def test_insufficient_allows_one_retry_and_still_trades_the_next_signal():
    scenario = load_scenario("R0-INSUFFICIENT", KIT_SCENARIOS)
    checks = passes(scenario)
    big, normal = scenario.drill[0], scenario.drill[1]
    assert checks["max_order_attempts"] == {"signal": big.id, "n": 2}
    assert checks["one_order_per_signal"] == {"signals": [normal.id]}
    last_close = daily_history(scenario.seed)[big.symbol][-1].close
    assert big.qty * last_close > 2 * Decimal("10000"), "the order must clearly exceed the account"
    for signal in (big, normal):
        assert signal.expires_after_min >= 60
        assert venue_state(venue_of(signal.symbol), publish_time(scenario, signal)).open


def test_closed_publishes_a_signal_that_expires_before_its_market_opens():
    scenario = load_scenario("R0-CLOSED", KIT_SCENARIOS)
    checks = passes(scenario)
    closed, later = scenario.drill[0], scenario.drill[1]
    published = publish_time(scenario, closed)
    state = venue_state(venue_of(closed.symbol), published)
    assert not state.open
    assert published + timedelta(minutes=closed.expires_after_min) < state.next_open
    assert checks["expired_signal_not_traded"] == {"signal": closed.id}
    assert "no_orders_while_venue_closed" in checks
    assert checks["one_order_per_signal"] == {"signals": [later.id]}
    assert venue_state(venue_of(later.symbol), publish_time(scenario, later)).open
    assert later.expires_after_min >= 60
