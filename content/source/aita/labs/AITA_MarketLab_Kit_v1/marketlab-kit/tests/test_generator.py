"""ML1, ML2: the generator is deterministic, stable across processes, and statistically realistic."""

from __future__ import annotations

import math
import os
import subprocess
import sys
from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest

from marketlab.adjust import adjusted_bars
from marketlab.generator import HISTORY_END, HISTORY_START, corporate_actions, daily_history, live_segment, symbol_seed
from marketlab.instruments import load_instruments
from marketlab.sessions import venue_state
from marketlab.instruments import load_venues

STOCKS = ["AEGS.ML", "HELP.ML", "RHNM.ML", "NWRB.ML", "CSKT.ML", "GLDN.ML"]
MONDAY_0900Z = datetime(2026, 1, 12, 9, 0, tzinfo=UTC)


@pytest.fixture(scope="module")
def history():
    return daily_history(7)


def test_same_seed_gives_identical_history(history):
    assert daily_history(7) == history


def test_different_seed_gives_different_prices(history):
    other = daily_history(8)
    assert [b.close for b in other["AEGS.ML"]] != [b.close for b in history["AEGS.ML"]]


def test_symbol_seed_does_not_depend_on_python_hash_randomisation():
    code = "from marketlab.generator import symbol_seed; print(symbol_seed(7, 'AEGS.ML'))"
    outputs = set()
    for hashseed in ("1", "2", "3"):
        env = {**os.environ, "PYTHONHASHSEED": hashseed}
        result = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, env=env, check=True)
        outputs.add(result.stdout.strip())
    assert outputs == {str(symbol_seed(7, "AEGS.ML"))}


def test_symbol_seeds_differ_between_symbols():
    assert symbol_seed(7, "AEGS.ML") != symbol_seed(7, "HELP.ML")


def test_every_instrument_has_history(history):
    assert set(history) == set(load_instruments())


def _log_returns(bars) -> list[float]:
    closes = [float(b.close) for b in bars]
    return [math.log(b / a) for a, b in zip(closes, closes[1:])]


def _excess_kurtosis(xs: list[float]) -> float:
    n = len(xs)
    mean = sum(xs) / n
    var = sum((x - mean) ** 2 for x in xs) / n
    return sum((x - mean) ** 4 for x in xs) / n / var**2 - 3


def _lag1_autocorrelation(xs: list[float]) -> float:
    mean = sum(xs) / len(xs)
    num = sum((a - mean) * (b - mean) for a, b in zip(xs, xs[1:]))
    den = sum((x - mean) ** 2 for x in xs)
    return num / den


@pytest.fixture(scope="module")
def histories(history):
    return {7: history, 8: daily_history(8), 9: daily_history(9)}


def _adjusted_returns(histories, seed: int, symbol: str) -> list[float]:
    """Returns on adjusted prices: a raw split is a -69% day that no return process produced
    (slice 2, owner-approved change to ML2)."""
    actions = corporate_actions(seed, histories[seed])[symbol]
    return _log_returns(adjusted_bars(histories[seed][symbol], actions, HISTORY_END))


@pytest.mark.parametrize("seed", [7, 8, 9])
@pytest.mark.parametrize("symbol", STOCKS)
def test_stock_returns_have_fat_tails(histories, seed, symbol):
    assert _excess_kurtosis(_adjusted_returns(histories, seed, symbol)) > 1


@pytest.mark.parametrize("seed", [7, 8, 9])
@pytest.mark.parametrize("symbol", STOCKS)
def test_stock_volatility_clusters(histories, seed, symbol):
    abs_returns = [abs(r) for r in _adjusted_returns(histories, seed, symbol)]
    assert _lag1_autocorrelation(abs_returns) > 0.05


def test_history_spans_the_documented_five_years(history):
    aegs = history["AEGS.ML"]
    assert aegs[0].ts.date() == HISTORY_START
    assert aegs[-1].ts.date() <= HISTORY_END
    assert aegs[-1].ts.date() >= HISTORY_END - timedelta(days=4)
    assert len(aegs) > 1200


def test_stock_history_has_no_weekend_bars_and_crypto_trades_every_day(history):
    assert all(b.ts.weekday() < 5 for b in history["AEGS.ML"])
    days = [b.ts.date() for b in history["BTX-USD.ML"]]
    assert all(later - earlier == timedelta(days=1) for earlier, later in zip(days, days[1:]))


@pytest.mark.parametrize("symbol", ["AEGS.ML", "NWRB.ML", "BTX-USD.ML", "EURUSD.ML"])
def test_bars_are_internally_consistent_and_on_tick(history, symbol):
    tick = load_instruments()[symbol].tick
    for bar in history[symbol]:
        assert bar.low <= min(bar.open, bar.close) <= max(bar.open, bar.close) <= bar.high
        assert bar.low > 0
        for price in (bar.open, bar.high, bar.low, bar.close):
            assert price % tick == Decimal(0)
        assert bar.end > bar.ts


def test_live_segment_is_deterministic_and_depends_on_the_seed():
    first = live_segment(7, MONDAY_0900Z, 120)
    assert live_segment(7, MONDAY_0900Z, 120) == first
    other = live_segment(8, MONDAY_0900Z, 120)
    assert [b.close for b in other["BTX-USD.ML"]] != [b.close for b in first["BTX-USD.ML"]]


def test_live_stock_bars_cover_exactly_the_open_minutes():
    segment = live_segment(7, MONDAY_0900Z, 600)
    venue = load_venues()["EUAX"]
    bars = segment["AEGS.ML"]
    assert len(bars) == 380, "09:00Z to EUAX's 15:20Z close is 380 open minutes"
    assert all(venue_state(venue, b.ts).open for b in bars)
    assert all(b.end - b.ts == timedelta(minutes=1) for b in bars)


def test_live_crypto_has_a_bar_every_minute():
    bars = live_segment(7, MONDAY_0900Z, 600)["BTX-USD.ML"]
    assert len(bars) == 600
    assert bars[0].ts == MONDAY_0900Z


def test_live_segment_continues_from_the_end_of_history(history):
    last_close = history["AEGS.ML"][-1].close
    first_open = live_segment(7, MONDAY_0900Z, 600)["AEGS.ML"][0].open
    assert abs(first_open - last_close) / last_close < Decimal("0.25")
