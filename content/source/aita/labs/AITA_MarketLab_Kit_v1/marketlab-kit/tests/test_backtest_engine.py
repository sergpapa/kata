"""BT2-BT6 on hand-made data, where every fill can be worked out by hand."""

from __future__ import annotations

import random
from decimal import Decimal

import pytest

from handmade import dataset, day, final_equity, iso_day, request, series, zero_costs
from marketlab.backtest import PARAM_GRIDS, BacktestError, run_backtest
from marketlab.models import CorporateAction

# A rise and a fall. Each bar opens 1 above the previous close, so a fill's day is visible in its price.
CLOSES = [100, 100, 100, 100, 100, 110, 120, 130, 120, 100, 90, 90]
OPENS = [100] + [c + 1 for c in CLOSES[:-1]]
SMA = {"fast": 2, "slow": 3}


def _sma(symbol: str = "EUX6.ML", **extra):
    data = dataset({symbol: series(CLOSES, OPENS)})
    return run_backtest(request("sma_cross", {"symbol": symbol, **SMA}, **extra), data)


def _trades(result) -> list[tuple]:
    return [(t["date"], t["symbol"], t["side"]) for t in result["trades"]]


# BT3 execution: SMA(2) crosses above SMA(3) on day 5 and below on day 9.


def test_signal_fills_at_the_next_open():
    result = _sma(bias=zero_costs())
    buy, sell = result["trades"]
    assert (buy["date"], buy["side"], buy["qty"], buy["price"]) == (iso_day(6), "buy", 90, 111.0)
    assert (sell["date"], sell["side"], sell["qty"], sell["price"]) == (iso_day(10), "sell", 90, 101.0)
    assert buy["realised_pnl_eur"] is None and sell["realised_pnl_eur"] == -900.0
    assert buy["reason"] == sell["reason"] == "signal"
    assert final_equity(result) == 9100.0


def test_equity_is_marked_at_each_close():
    curve = _sma(bias=zero_costs())["equity_curve"]
    assert [p["date"] for p in curve] == [iso_day(n) for n in range(12)]
    assert curve[0]["equity_eur"] == 10000.0
    assert curve[6]["equity_eur"] == 10 + 90 * 120


def test_lookahead_fills_at_the_open_of_the_signal_bar():
    result = _sma(bias=zero_costs(lookahead=True))
    buy, sell = result["trades"]
    assert (buy["date"], buy["qty"], buy["price"]) == (iso_day(5), 99, 101.0)
    assert (sell["date"], sell["price"]) == (iso_day(9), 121.0)
    assert final_equity(result) == 11980.0


def test_bars_before_from_warm_up_the_indicators():
    result = _sma(bias=zero_costs(), **{"from": iso_day(5)})
    assert result["equity_curve"][0]["date"] == iso_day(5)
    assert _trades(result)[0] == (iso_day(6), "EUX6.ML", "buy")


def test_bars_after_to_are_never_read():
    result = _sma(bias=zero_costs(), to=iso_day(9))
    assert _trades(result) == [(iso_day(6), "EUX6.ML", "buy")], "the day-9 exit would fill on day 10, after `to`"
    assert result["equity_curve"][-1] == {"date": iso_day(9), "equity_eur": 10 + 90 * 100}


def test_eur_costs_are_taker_fee_and_half_spread():
    result = _sma()
    buy = result["trades"][0]
    assert buy["qty"] == 89
    assert buy["price"] == pytest.approx(111 * 1.00015, abs=1e-6)
    assert buy["fees_eur"] == pytest.approx(9.88, abs=0.01)
    assert result["trades"][1]["realised_pnl_eur"] == pytest.approx(-911.70, abs=0.01)
    assert final_equity(result) == pytest.approx(9088.30, abs=0.01)
    assert result["metrics"]["fees_eur"] == pytest.approx(9.88 + 8.99, abs=0.02)


def test_usd_trades_convert_cash_with_the_fx_fee():
    result = _sma("USX5.ML")
    buy, sell = result["trades"]
    assert buy["qty"] == 112
    assert buy["fees_eur"] == pytest.approx(27.66, abs=0.01), "commission and taker fee in EUR, plus the 0.25% FX fee"
    assert result["equity_curve"][6]["equity_eur"] == pytest.approx(10777.99, abs=0.01)
    assert sell["fees_eur"] == pytest.approx(25.23, abs=0.01)
    assert sell["realised_pnl_eur"] == pytest.approx(-950.31, abs=0.01)
    assert final_equity(result) == pytest.approx(9049.69, abs=0.01)


def test_usd_converts_at_the_fill_days_rate_and_marks_at_each_days_rate():
    # The buy is decided on day 5 at 1.25 USD per EUR and fills on day 6 at 1.00.
    data = dataset({"USX5.ML": series(CLOSES, OPENS)}, fx={0: 1.25, 6: 1.0, 7: 1.25})
    body = request("sma_cross", {"symbol": "USX5.ML", **SMA})
    free = run_backtest({**body, "bias": zero_costs()}, data)
    assert free["trades"][0]["qty"] == 90, "10,000 EUR is 10,000 USD at day 6's rate: 90 at 111"
    assert free["equity_curve"][6]["equity_eur"] == 10 + 90 * 120 / 1.0
    assert free["equity_curve"][7]["equity_eur"] == 10 + 90 * 130 / 1.25
    costed = run_backtest(body, data)["trades"][0]
    assert costed["qty"] == 89
    assert costed["fees_eur"] == pytest.approx(27.68, abs=0.01)


def test_zero_costs_reports_no_fees_and_beats_the_costed_run():
    free, costed = _sma(bias=zero_costs()), _sma()
    assert free["metrics"]["fees_eur"] == 0
    assert all(t["fees_eur"] == 0 for t in free["trades"])
    assert final_equity(free) > final_equity(costed)


# BT4 templates


def test_breakout_compares_with_the_highs_of_exactly_lookback_bars():
    # Wicks on days 1 (15) and 2 (14). With lookback 3, day 5's close of 11 is under day 2's wick,
    # and day 6's close of 13 beats days 3-5. Closes alone, or a window of 2, would enter on day 5;
    # a window of 4 would still see the 14 on day 6.
    closes = [10, 10, 10, 10, 10, 11, 13, 13, 13]
    data = dataset({"EUX6.ML": series(closes, highs={1: 15, 2: 14})})
    result = run_backtest(request("breakout", {"symbol": "EUX6.ML", "lookback": 3, "exit_lookback": 2}, bias=zero_costs()), data)
    assert _trades(result) == [(iso_day(7), "EUX6.ML", "buy")]


def test_breakout_enters_above_the_range_and_exits_below_the_exit_range():
    data = dataset({"EUX6.ML": series([10, 10, 10, 10, 12, 13, 14, 13, 12, 11, 11])})
    result = run_backtest(request("breakout", {"symbol": "EUX6.ML", "lookback": 3, "exit_lookback": 2}, bias=zero_costs()), data)
    assert _trades(result) == [(iso_day(5), "EUX6.ML", "buy"), (iso_day(9), "EUX6.ML", "sell")]


def test_mean_reversion_uses_wilder_rsi():
    # RSI(2) falls to 6.25 on day 8 (below 10) and rises to 76.6 on day 10 (above 70).
    data = dataset({"EUX6.ML": series([10, 11, 12, 13, 14, 13, 12, 11, 10, 11, 12, 13, 14])})
    params = {"symbol": "EUX6.ML", "rsi_length": 2, "entry": 10, "exit": 70}
    result = run_backtest(request("mean_reversion", params, bias=zero_costs()), data)
    assert _trades(result) == [(iso_day(9), "EUX6.ML", "buy"), (iso_day(11), "EUX6.ML", "sell")]


def test_etf_rotation_holds_the_best_positive_lookback_return():
    data = dataset({
        "EUX6.ML": series([100, 101, 102, 103, 104, 103, 102, 101, 100, 99, 98]),
        "RHNM.ML": series([100, 99, 98, 99, 100, 101, 102, 103, 102, 101, 100]),
    })
    params = {"symbols": ["EUX6.ML", "RHNM.ML"], "lookback": 2, "rebalance_days": 1}
    result = run_backtest(request("etf_rotation", params, bias=zero_costs()), data)
    assert _trades(result) == [
        (iso_day(3), "EUX6.ML", "buy"),
        (iso_day(5), "EUX6.ML", "sell"),
        (iso_day(5), "RHNM.ML", "buy"),
        (iso_day(9), "RHNM.ML", "sell"),
    ]


def test_etf_rotation_decides_only_every_rebalance_days():
    data = dataset({
        "EUX6.ML": series([100, 101, 102, 103, 104, 103, 102, 101, 100, 99, 98]),
        "RHNM.ML": series([100, 99, 98, 99, 100, 101, 102, 103, 102, 101, 100]),
    })
    params = {"symbols": ["EUX6.ML", "RHNM.ML"], "lookback": 2, "rebalance_days": 3}
    result = run_backtest(request("etf_rotation", params, bias=zero_costs()), data)
    assert _trades(result) == [
        (iso_day(4), "EUX6.ML", "buy"),
        (iso_day(7), "EUX6.ML", "sell"),
        (iso_day(7), "RHNM.ML", "buy"),
        (iso_day(10), "RHNM.ML", "sell"),
    ]


def test_an_order_waits_for_its_own_symbols_next_bar():
    # RHNM.ML has no bar on day 6. The buy decided on day 5 fills on day 7, at that bar's open.
    data = dataset({
        "EUX6.ML": series([100] * 10),
        "RHNM.ML": series([100, 99, 98, 97, 96, 97]) + series([98, 99, 100], opens=[97, 98, 99], first=7),
    })
    params = {"symbols": ["EUX6.ML", "RHNM.ML"], "lookback": 1, "rebalance_days": 1}
    result = run_backtest(request("etf_rotation", params, bias=zero_costs()), data)
    (buy,) = result["trades"]
    assert (buy["date"], buy["symbol"], buy["price"], buy["qty"]) == (iso_day(7), "RHNM.ML", 97.0, 103)
    assert [p["date"] for p in result["equity_curve"]] == [iso_day(n) for n in range(10)]


def test_a_symbol_without_a_bar_is_marked_at_its_last_close():
    data = dataset({
        "EUX6.ML": series([100] * 5),
        "RHNM.ML": series([100, 100, 110]) + series([120], opens=[110], first=4),
    })
    result = run_backtest(request("equal_weight", {"universe": ["EUX6.ML", "RHNM.ML"], "rebalance_days": 100}, bias=zero_costs()), data)
    assert result["equity_curve"][3] == {"date": iso_day(3), "equity_eur": 50 * 100 + 50 * 110}


def test_etf_rotation_defaults_to_the_two_index_etfs():
    data = dataset({"EUX6.ML": series([100 + n for n in range(30)]), "USX5.ML": series([100] * 30)})
    result = run_backtest(request("etf_rotation", {"lookback": 5, "rebalance_days": 5}, bias=zero_costs()), data)
    assert result["params"]["symbols"] == ["EUX6.ML", "USX5.ML"]
    assert {t["symbol"] for t in result["trades"]} == {"EUX6.ML"}


def test_equal_weight_rebalances_every_n_curve_days():
    data = dataset({
        "EUX6.ML": series([100 + 10 * n for n in range(11)]),
        "RHNM.ML": series([100 - 5 * n for n in range(11)]),
    })
    params = {"universe": ["EUX6.ML", "RHNM.ML"], "rebalance_days": 3}
    result = run_backtest(request("equal_weight", params, bias=zero_costs()), data)
    assert {t["date"] for t in result["trades"]} == {iso_day(1), iso_day(4), iso_day(7), iso_day(10)}
    first_day = [t for t in result["trades"] if t["date"] == iso_day(1)]
    assert {(t["symbol"], t["qty"]) for t in first_day} == {("EUX6.ML", 50), ("RHNM.ML", 50)}
    # Day 3 closes at 130 and 85: equity 10,750, so 5,375 each, which is 41 EUX6.ML and 63 RHNM.ML.
    fourth_day = [(t["symbol"], t["side"], t["qty"]) for t in result["trades"] if t["date"] == iso_day(4)]
    assert fourth_day == [("EUX6.ML", "sell", 9), ("RHNM.ML", "buy", 13)]
    assert all(t["reason"] == "rebalance" for t in result["trades"])


def test_equal_weight_buys_are_capped_by_the_cash_left():
    data = dataset({"EUX6.ML": series([100] * 5), "RHNM.ML": series([100] * 5)})
    result = run_backtest(request("equal_weight", {"universe": ["EUX6.ML", "RHNM.ML"], "rebalance_days": 100}), data)
    assert [(t["symbol"], t["qty"]) for t in result["trades"]] == [("EUX6.ML", 50), ("RHNM.ML", 49)]
    assert sum(t["qty"] * t["price"] + t["fees_eur"] for t in result["trades"]) <= 10000


def test_equal_weight_sizes_usd_members_in_dollars():
    data = dataset({"USX5.ML": series([100] * 5)}, fx=1.25)
    result = run_backtest(request("equal_weight", {"universe": ["USX5.ML"], "rebalance_days": 100}, bias=zero_costs()), data)
    assert result["trades"][0]["qty"] == 125


def test_realised_profit_uses_the_average_cost():
    # EUX6.ML is bought at 100 (50) then at 80 (6): average cost 5,480 / 56. On day 7, 10 are sold
    # at 120: 1,200 - 978.57 = 221.43. First-in-first-out would give 200, last-in 400.
    data = dataset({"EUX6.ML": series([100, 100, 100, 80, 80, 80, 120, 120, 120, 120]), "RHNM.ML": series([100] * 10)})
    result = run_backtest(request("equal_weight", {"universe": ["EUX6.ML", "RHNM.ML"], "rebalance_days": 3}, bias=zero_costs()), data)
    (sale,) = [t for t in result["trades"] if t["symbol"] == "EUX6.ML" and t["side"] == "sell"]
    assert (sale["date"], sale["qty"]) == (iso_day(7), 10)
    assert sale["realised_pnl_eur"] == pytest.approx(221.43, abs=0.01)


def test_equal_weight_takes_a_venue_as_its_universe():
    data = dataset({"EUX6.ML": series([100] * 5), "RHNM.ML": series([50] * 5), "AEGS.ML": series([10] * 5)})
    result = run_backtest(request("equal_weight", {"universe": "EUXE", "rebalance_days": 10}, bias=zero_costs()), data)
    assert {t["symbol"] for t in result["trades"]} == {"EUX6.ML", "RHNM.ML"}


# Delisting and survivorship: AEGS.ML collapses and delists after day 5; HELP.ML stays listed.

DELISTING = {"AEGS.ML": series([10, 10, 10, 10, 10, 4]), "HELP.ML": series([5] * 12)}
UNIVERSE = {"universe": ["AEGS.ML", "HELP.ML"], "rebalance_days": 100}


def test_a_delisting_sells_at_the_last_close_without_fees():
    data = dataset(DELISTING, listed_now={"HELP.ML"})
    honest = run_backtest(request("equal_weight", UNIVERSE, bias=zero_costs()), data)
    assert (iso_day(5), "AEGS.ML", "sell") in _trades(honest)
    assert final_equity(honest) == 500 * 4 + 1000 * 5
    (delisting,) = [t for t in honest["trades"] if t["reason"] == "delisted"]
    assert delisting["realised_pnl_eur"] == 500 * (4 - 10)
    costed = run_backtest(request("equal_weight", UNIVERSE), data)
    (delisting,) = [t for t in costed["trades"] if t["reason"] == "delisted"]
    assert (delisting["date"], delisting["price"], delisting["fees_eur"]) == (iso_day(5), 4.0, 0.0)


def test_a_signal_on_the_last_bar_before_a_delisting_never_fills():
    data = dataset({"AEGS.ML": series([10, 10, 10, 10, 10, 12]), "HELP.ML": series([5] * 12)}, listed_now={"HELP.ML"})
    result = run_backtest(request("sma_cross", {"symbol": "AEGS.ML", "fast": 2, "slow": 3}, bias=zero_costs()), data)
    assert result["trades"] == []


def test_survivorship_drops_names_missing_from_todays_listing():
    data = dataset(DELISTING, listed_now={"HELP.ML"})
    biased = run_backtest(request("equal_weight", UNIVERSE, bias=zero_costs(survivorship=True)), data)
    assert {t["symbol"] for t in biased["trades"]} == {"HELP.ML"}
    assert final_equity(biased) == 10000.0


def test_survivorship_drops_delisted_names_from_a_symbol_list():
    data = dataset({"AEGS.ML": series([10, 11, 12, 13, 14, 4]), "HELP.ML": series([5 + n / 10 for n in range(12)])}, listed_now={"HELP.ML"})
    params = {"symbols": ["AEGS.ML", "HELP.ML"], "lookback": 2, "rebalance_days": 1}
    honest = run_backtest(request("etf_rotation", params, bias=zero_costs()), data)
    biased = run_backtest(request("etf_rotation", params, bias=zero_costs(survivorship=True)), data)
    assert "AEGS.ML" in {t["symbol"] for t in honest["trades"]}
    assert {t["symbol"] for t in biased["trades"]} == {"HELP.ML"}


def test_survivorship_refuses_a_delisted_single_symbol():
    data = dataset(DELISTING, listed_now={"HELP.ML"})
    with pytest.raises(BacktestError) as refused:
        run_backtest(request("sma_cross", {"symbol": "AEGS.ML", "fast": 2, "slow": 3}, bias={"survivorship": True}), data)
    assert (refused.value.status, refused.value.field) == (400, "params.symbol")


# Corporate actions: adjusted prices hide them; unadjusted prices turn them into losses.


def _hold(symbol: str, closes: list[float], action: CorporateAction, unadjusted: bool) -> dict:
    data = dataset({symbol: series(closes)}, actions={symbol: [action]})
    body = request("equal_weight", {"universe": [symbol], "rebalance_days": 100}, bias=zero_costs(unadjusted_prices=unadjusted))
    return run_backtest(body, data)


SPLIT = CorporateAction("RHNM.ML", "split", day(3), ratio=Decimal(2))
DIVIDEND = CorporateAction("AEGS.ML", "dividend", day(3), amount=Decimal("0.40"), currency="EUR")


def test_an_adjusted_run_is_flat_across_a_split():
    result = _hold("RHNM.ML", [100, 100, 100, 50, 50, 50], SPLIT, unadjusted=False)
    assert {p["equity_eur"] for p in result["equity_curve"]} == {10000.0}


def test_an_unadjusted_run_loses_half_on_a_split():
    result = _hold("RHNM.ML", [100, 100, 100, 50, 50, 50], SPLIT, unadjusted=True)
    assert final_equity(result) == 5000.0


def test_a_dividend_is_never_also_paid_as_cash():
    adjusted = _hold("AEGS.ML", [10, 10, 10, 9.6, 9.6, 9.6], DIVIDEND, unadjusted=False)
    assert final_equity(adjusted) == 10000.0, "1,041 shares at an adjusted 9.60 plus 6.40 cash, and no dividend on top"
    unadjusted = _hold("AEGS.ML", [10, 10, 10, 9.6, 9.6, 9.6], DIVIDEND, unadjusted=True)
    assert final_equity(unadjusted) == 9600.0


# BT8 the last usable day


def test_bars_after_the_last_usable_day_are_never_used():
    data = dataset({"EUX6.ML": series(CLOSES, OPENS)}, last_day=day(8))
    result = run_backtest(request("sma_cross", {"symbol": "EUX6.ML", **SMA}, bias=zero_costs()), data)
    assert result["to"] == iso_day(8)
    assert result["equity_curve"][-1]["date"] == iso_day(8)
    assert all(t["date"] <= iso_day(8) for t in result["trades"])
    with pytest.raises(BacktestError) as refused:
        run_backtest(request("sma_cross", {"symbol": "EUX6.ML", **SMA}, to=iso_day(9)), data)
    assert refused.value.field == "to"


# BT5 sweep


def _walk(n: int, seed: int) -> list[float]:
    rng, price, closes = random.Random(seed), 100.0, []
    for _ in range(n):
        price *= 1 + rng.gauss(0, 0.02)
        closes.append(round(price, 2))
    return closes


WALK = dataset({"EUX6.ML": series(_walk(200, 1))})
MR = {"symbol": "EUX6.ML", "rsi_length": 2, "entry": 10, "exit": 70}


def _sharpe(result) -> float:
    value = result["metrics"]["sharpe"]
    return float("-inf") if value is None else value


def test_sweep_reports_the_best_of_the_first_n_sets():
    swept = run_backtest(request("mean_reversion", MR, bias={"sweep": 10}), WALK)
    assert swept["metrics"]["parameter_sets_tried"] == 10
    assert swept["requested_params"] == MR
    candidates = [{k: v for k, v in MR.items() if k != "symbol"}]
    candidates += [g for g in PARAM_GRIDS["mean_reversion"] if g != candidates[0]][:9]
    runs = [run_backtest(request("mean_reversion", {"symbol": "EUX6.ML", **c}), WALK) for c in candidates]
    best = max(range(10), key=lambda i: (_sharpe(runs[i]), -i))
    assert swept["params"] == {"symbol": "EUX6.ML", **candidates[best]}
    assert swept["metrics"]["sharpe"] == runs[best]["metrics"]["sharpe"]


def test_sweep_stops_at_the_end_of_the_grid():
    params = {"universe": ["EUX6.ML"], "rebalance_days": 21}
    swept = run_backtest(request("equal_weight", params, bias={"sweep": 50}), WALK)
    assert swept["metrics"]["parameter_sets_tried"] == 7


@pytest.mark.parametrize("sweep", [1, 100])
def test_sweep_accepts_its_bounds(sweep):
    assert run_backtest(request("mean_reversion", MR, bias={"sweep": sweep}), WALK)["metrics"]["parameter_sets_tried"] == sweep


def test_the_grids_match_the_spec_table():
    sizes = {name: len(grid) for name, grid in PARAM_GRIDS.items()}
    assert sizes == {"sma_cross": 34, "breakout": 35, "mean_reversion": 180, "etf_rotation": 30, "equal_weight": 7}
    ends = {name: (grid[0], grid[-1]) for name, grid in PARAM_GRIDS.items()}
    assert ends == {
        "sma_cross": ({"fast": 5, "slow": 50}, {"fast": 50, "slow": 200}),
        "breakout": ({"lookback": 10, "exit_lookback": 5}, {"lookback": 100, "exit_lookback": 30}),
        "mean_reversion": ({"rsi_length": 2, "entry": 10, "exit": 50}, {"rsi_length": 14, "entry": 35, "exit": 80}),
        "etf_rotation": ({"lookback": 21, "rebalance_days": 5}, {"lookback": 252, "rebalance_days": 63}),
        "equal_weight": ({"rebalance_days": 5}, {"rebalance_days": 252}),
    }


def test_an_unswept_run_tried_one_set():
    assert run_backtest(request("mean_reversion", MR), WALK)["metrics"]["parameter_sets_tried"] == 1


# BT6 walk-forward: 120 days, train 40, test 20 gives four windows.

WF = {"train_days": 40, "test_days": 20, "param_sets": 30}


def _walk_forward(data):
    return run_backtest(request("mean_reversion", MR, walk_forward=WF), data)


def test_walk_forward_windows_tile_the_range():
    result = _walk_forward(dataset({"EUX6.ML": series(_walk(120, 2))}))
    windows = result["walk_forward"]["windows"]
    assert [(w["train_from"], w["train_to"], w["test_from"], w["test_to"]) for w in windows] == [
        (iso_day(s), iso_day(s + 39), iso_day(s + 40), iso_day(s + 59)) for s in (0, 20, 40, 60)
    ]
    assert result["metrics"]["parameter_sets_tried"] == 120


def test_walk_forward_reports_the_chained_out_of_sample_curve():
    result = _walk_forward(dataset({"EUX6.ML": series(_walk(120, 2))}))
    curve = result["equity_curve"]
    assert [p["date"] for p in curve] == [iso_day(n) for n in range(40, 120)]
    assert curve[0]["equity_eur"] == 10000.0
    for start in (20, 40, 60):
        assert curve[start]["equity_eur"] == curve[start - 1]["equity_eur"], "each window continues the last"
    assert result["walk_forward"]["train_days"] == 40 and result["walk_forward"]["param_sets"] == 30
    for window in result["walk_forward"]["windows"]:
        assert set(window) >= {"best_params", "train_metrics", "test_metrics"}


def test_walk_forward_sets_run_out_at_the_end_of_the_grid():
    params = {"symbol": "EUX6.ML", "fast": 5, "slow": 50}
    wf = {"train_days": 40, "test_days": 20, "param_sets": 50}
    result = run_backtest(request("sma_cross", params, walk_forward=wf), dataset({"EUX6.ML": series(_walk(120, 2))}))
    assert result["metrics"]["parameter_sets_tried"] == 34 * 4


def test_walk_forward_param_sets_default_to_20():
    wf = {"train_days": 40, "test_days": 20}
    result = run_backtest(request("mean_reversion", MR, walk_forward=wf), dataset({"EUX6.ML": series(_walk(120, 2))}))
    assert result["walk_forward"]["param_sets"] == 20
    assert result["metrics"]["parameter_sets_tried"] == 80


def test_walk_forward_chooses_parameters_from_train_data_only():
    closes = _walk(120, 2)
    shaken = closes[:40] + [round(c * (1.3 if n % 2 else 0.75), 2) for n, c in enumerate(closes[40:60])] + closes[60:]
    first = _walk_forward(dataset({"EUX6.ML": series(closes)}))["walk_forward"]["windows"][0]
    second = _walk_forward(dataset({"EUX6.ML": series(shaken)}))["walk_forward"]["windows"][0]
    assert second["test_metrics"] != first["test_metrics"], "the test window's prices did change"
    assert second["best_params"] == first["best_params"]


# BT9 determinism


def test_the_same_request_gives_the_same_result():
    body = request("mean_reversion", MR, bias={"sweep": 5})
    assert run_backtest(body, WALK) == run_backtest(body, WALK)


# BT2 validation


SMA_PARAMS = {"symbol": "EUX6.ML", "fast": 2, "slow": 3}
BREAKOUT = {"symbol": "EUX6.ML", "lookback": 3, "exit_lookback": 2}
WINDOW = {"train_days": 5, "test_days": 3, "param_sets": 2}


@pytest.mark.parametrize(
    ("body", "field"),
    [
        (request("nope", {}), "template"),
        (request("sma_cross", {**SMA_PARAMS, "fast": 5}), "params.fast"),
        (request("sma_cross", {"symbol": "EUX6.ML", "fast": 2}), "params.slow"),
        (request("sma_cross", {**SMA_PARAMS, "fast": 0}), "params.fast"),
        (request("sma_cross", {**SMA_PARAMS, "fast": 1.5}), "params.fast"),
        (request("sma_cross", {**SMA_PARAMS, "colour": "red"}), "params.colour"),
        (request("sma_cross", {**SMA_PARAMS, "symbol": "EURUSD.ML"}), "params.symbol"),
        (request("mean_reversion", {**MR, "entry": 70, "exit": 50}), "params.entry"),
        (request("mean_reversion", {**MR, "entry": 120}), "params.entry"),
        (request("sma_cross", SMA_PARAMS, **{"from": iso_day(5), "to": iso_day(5)}), "from"),
        (request("sma_cross", SMA_PARAMS, **{"from": "2021-01-01"}), "from"),
        (request("sma_cross", SMA_PARAMS, to=iso_day(12)), "to"),
        (request("sma_cross", SMA_PARAMS, bias={"magic": True}), "bias.magic"),
        (request("sma_cross", SMA_PARAMS, bias={"sweep": 0}), "bias.sweep"),
        (request("sma_cross", SMA_PARAMS, bias={"sweep": 101}), "bias.sweep"),
        (request("sma_cross", SMA_PARAMS, bias={"sweep": 5}, walk_forward=WINDOW), "bias.sweep"),
        (request("sma_cross", SMA_PARAMS, walk_forward={**WINDOW, "train_days": 100, "test_days": 100}), "walk_forward"),
        (request("sma_cross", {**SMA_PARAMS, "fast": 3}), "params.fast"),
        (request("mean_reversion", {**MR, "entry": 50, "exit": 50}), "params.entry"),
        (request("mean_reversion", {**MR, "exit": 100}), "params.exit"),
        (request("mean_reversion", {**MR, "entry": -5}), "params.entry"),
        (request("breakout", {**BREAKOUT, "lookback": 0}), "params.lookback"),
        (request("breakout", {**BREAKOUT, "exit_lookback": "2"}), "params.exit_lookback"),
        (request("sma_cross", SMA_PARAMS, bias={"sweep": "5"}), "bias.sweep"),
        (request("sma_cross", SMA_PARAMS, bias={"sweep": 2.0}), "bias.sweep"),
        (request("sma_cross", SMA_PARAMS, bias={"lookahead": "yes"}), "bias.lookahead"),
        (request("sma_cross", SMA_PARAMS, walk_forward={**WINDOW, "train_days": 0}), "walk_forward.train_days"),
        (request("sma_cross", SMA_PARAMS, walk_forward={**WINDOW, "test_days": 2.5}), "walk_forward.test_days"),
        (request("sma_cross", SMA_PARAMS, walk_forward={**WINDOW, "param_sets": 0}), "walk_forward.param_sets"),
        ([request("sma_cross", SMA_PARAMS)], "body"),
    ],
)
def test_invalid_requests_name_the_field(body, field):
    with pytest.raises(BacktestError) as refused:
        run_backtest(body, dataset({"EUX6.ML": series(CLOSES, OPENS)}))
    assert (refused.value.status, refused.value.field) == (400, field)


def test_an_unknown_symbol_is_not_found():
    with pytest.raises(BacktestError) as refused:
        run_backtest(request("sma_cross", {**SMA_PARAMS, "symbol": "ZZZZ.ML"}), dataset({"EUX6.ML": series(CLOSES)}))
    assert (refused.value.status, refused.value.field) == (404, "params.symbol")


def test_the_resolved_request_is_echoed():
    result = _sma()
    assert result["template"] == "sma_cross"
    assert result["params"] == result["requested_params"] == {"symbol": "EUX6.ML", **SMA}
    assert (result["from"], result["to"]) == (iso_day(0), iso_day(11))
    assert result["bias"] == {"lookahead": False, "survivorship": False, "zero_costs": False, "unadjusted_prices": False, "sweep": 1}
    assert result["walk_forward"] is None
    assert day(0).isoformat() == result["equity_curve"][0]["date"]
