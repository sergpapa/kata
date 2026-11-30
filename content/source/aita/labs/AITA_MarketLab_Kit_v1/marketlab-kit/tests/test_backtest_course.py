"""GN3, BT5 and BT8 on the course market: the effects the S03 labs show must really be there."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta

import pytest

from handmade import final_equity
from marketlab.backtest import course_dataset, run_backtest
from marketlab.generator import regimes

LIVE_START = datetime(2026, 1, 5, tzinfo=UTC)


@pytest.fixture(scope="module")
def course():
    return {seed: course_dataset(seed, LIVE_START) for seed in (7, 8, 9)}


# BT8 the cutoff


def test_the_course_dataset_ends_with_the_history(course):
    assert course[7].last_day == date(2025, 12, 31)
    assert "GLDN.ML" not in course[7].listed_now and "USX5.ML" in course[7].listed_now


def test_an_earlier_cutoff_hides_everything_after_it():
    early = course_dataset(7, datetime(2024, 1, 1, tzinfo=UTC))
    assert early.last_day == date(2023, 12, 31)
    assert all(b.ts.date() <= early.last_day for bars in early.bars.values() for b in bars)
    assert early.actions.get("RHNM.ML", []) == [], "the June 2024 split has not happened yet"
    assert [a.kind for a in early.actions["AEGS.ML"]] == ["dividend"]
    assert "CSKT.ML" in early.listed_now and "GLDN.ML" not in early.listed_now


def test_no_backtest_output_is_later_than_the_last_day(course):
    result = run_backtest({"template": "equal_weight", "params": {"universe": "USNY", "rebalance_days": 21}}, course[7])
    assert result["equity_curve"][-1]["date"] <= "2025-12-31"
    assert all(t["date"] <= "2025-12-31" for t in result["trades"])


# GN3 shines in-sample, fails out-of-sample


@pytest.mark.parametrize("seed", [7, 8, 9])
def test_trend_rule_shines_in_the_trend_and_fails_in_the_range_after_it(course, seed):
    # EUX6.ML, not USX5.ML: in a EUR account a USD ETF's result is also a currency bet (owner-approved).
    trend, ranging = regimes(seed)[0], regimes(seed)[1]
    body = {
        "template": "sma_cross",
        "params": {"symbol": "EUX6.ML", "fast": 10, "slow": 50},
        "from": trend.start.isoformat(),
        "to": (ranging.end - timedelta(days=1)).isoformat(),
        "walk_forward": {
            "train_days": (trend.end - trend.start).days,
            "test_days": (ranging.end - ranging.start).days,
            "param_sets": 20,
        },
    }
    (window,) = run_backtest(body, course[seed])["walk_forward"]["windows"]
    assert window["train_metrics"]["sharpe"] >= 1.0
    assert window["test_metrics"]["sharpe"] is not None and window["test_metrics"]["sharpe"] < 0


# BT5 each bias switch moves the curve the way the T13 lab says


@pytest.mark.parametrize("seed", [7, 8, 9])
@pytest.mark.parametrize("symbol", ["USX5.ML", "NWRB.ML", "AEGS.ML"])
@pytest.mark.parametrize(
    ("template", "params"),
    [("sma_cross", {"fast": 5, "slow": 20}), ("breakout", {"lookback": 20, "exit_lookback": 10})],
)
def test_lookahead_flatters_trend_rules(course, seed, symbol, template, params):
    body = {"template": template, "params": {"symbol": symbol, **params}}
    honest = run_backtest(body, course[seed])
    biased = run_backtest({**body, "bias": {"lookahead": True}}, course[seed])
    assert final_equity(biased) > final_equity(honest)


@pytest.mark.parametrize("seed", [7, 8, 9])
def test_survivorship_flatters_an_equal_weight_us_portfolio(course, seed):
    body = {"template": "equal_weight", "params": {"universe": "USNY", "rebalance_days": 21}}
    honest = run_backtest(body, course[seed])
    biased = run_backtest({**body, "bias": {"survivorship": True}}, course[seed])
    assert {"GLDN.ML", "CSKT.ML"} <= {t["symbol"] for t in honest["trades"]}
    assert not {"GLDN.ML", "CSKT.ML"} & {t["symbol"] for t in biased["trades"]}
    assert final_equity(biased) > final_equity(honest)


def test_zero_costs_flatters_an_active_rule(course):
    body = {"template": "sma_cross", "params": {"symbol": "USX5.ML", "fast": 5, "slow": 20}}
    honest = run_backtest(body, course[7])
    biased = run_backtest({**body, "bias": {"zero_costs": True}}, course[7])
    assert honest["metrics"]["fees_eur"] > 0 and biased["metrics"]["fees_eur"] == 0
    assert final_equity(biased) > final_equity(honest)


def _equity_on(result, day: str) -> tuple[float, float]:
    curve = result["equity_curve"]
    n = next(i for i, p in enumerate(curve) if p["date"] == day)
    return curve[n - 1]["equity_eur"], curve[n]["equity_eur"]


def test_unadjusted_prices_turn_the_split_into_a_crash(course):
    body = {"template": "equal_weight", "params": {"universe": ["RHNM.ML"], "rebalance_days": 252}}
    before, after = _equity_on(run_backtest({**body, "bias": {"unadjusted_prices": True}}, course[7]), "2024-06-03")
    assert after <= before * 0.6
    before, after = _equity_on(run_backtest(body, course[7]), "2024-06-03")
    assert after >= before * 0.85


def test_sweep_flatters_the_reported_sharpe(course):
    body = {"template": "sma_cross", "params": {"symbol": "USX5.ML", "fast": 5, "slow": 20}}
    single = run_backtest(body, course[7])
    swept = run_backtest({**body, "bias": {"sweep": 30}}, course[7])
    assert swept["metrics"]["parameter_sets_tried"] == 30
    assert single["metrics"]["sharpe"] is not None
    assert swept["metrics"]["sharpe"] > single["metrics"]["sharpe"]
    assert swept["params"] != swept["requested_params"]
