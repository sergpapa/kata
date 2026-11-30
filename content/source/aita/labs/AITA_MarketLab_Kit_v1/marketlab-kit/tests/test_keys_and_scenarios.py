"""ML6 key creation and the scenario file format."""

from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path

import pytest

from marketlab.keys import load_or_create_keys
from marketlab.scenario import ScenarioError, load_scenario

from conftest import FIXTURE_SCENARIOS


def test_keys_are_generated_once_and_then_reused(tmp_path: Path):
    first = load_or_create_keys(tmp_path, env={})
    assert set(first) == {"read", "trade", "trade_withdraw"}
    assert (tmp_path / "keys.env").exists()
    second = load_or_create_keys(tmp_path, env={})
    assert {k: v.secret for k, v in first.items()} == {k: v.secret for k, v in second.items()}
    assert len({k.secret for k in first.values()}) == 3


def test_keys_have_the_documented_scopes(tmp_path: Path):
    keys = load_or_create_keys(tmp_path, env={})
    assert keys["read"].scopes == {"read"}
    assert keys["trade"].scopes == {"read", "trade"}
    assert keys["trade_withdraw"].scopes == {"read", "trade", "withdraw"}


def test_keys_from_the_environment_win_and_nothing_is_written(tmp_path: Path):
    env = {"ML_READ_KEY": "r1", "ML_TRADE_KEY": "t1", "ML_TRADE_WITHDRAW_KEY": "w1"}
    keys = load_or_create_keys(tmp_path, env=env)
    assert (keys["read"].secret, keys["trade"].secret, keys["trade_withdraw"].secret) == ("r1", "t1", "w1")
    assert not (tmp_path / "keys.env").exists()


def test_scenario_file_is_parsed_with_durations_in_minutes():
    scenario = load_scenario("T-EU-OPEN", FIXTURE_SCENARIOS)
    assert scenario.start == datetime(2026, 1, 12, 9, 0, tzinfo=UTC)
    assert scenario.duration_virtual_min == 600
    first = scenario.drill[0]
    assert (first.id, first.at_min, first.symbol, first.qty, first.expires_after_min) == (
        "sig-a",
        2,
        "AEGS.ML",
        Decimal("5"),
        10,
    )


def test_missing_scenario_is_an_error():
    with pytest.raises(ScenarioError):
        load_scenario("NO-SUCH-SCENARIO", FIXTURE_SCENARIOS)
