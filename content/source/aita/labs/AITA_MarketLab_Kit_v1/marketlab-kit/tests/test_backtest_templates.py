"""BT4 templates, delistings, survivorship and corporate actions on hand-made data."""

from __future__ import annotations

from decimal import Decimal

import pytest

from handmade import dataset, day, final_equity, iso_day, request, series, trades_of, zero_costs
from marketlab.backtest import BacktestError, run_backtest
from marketlab.models import CorporateAction


def test_breakout_compares_with_the_highs_of_exactly_lookback_bars():
    # Wicks on days 1 (15) and 2 (14). With lookback 3, day 5's close of 11 is under day 2's wick,
    # and day 6's close of 13 beats days 3-5. Closes alone, or a window of 2, would enter on day 5;
    # a window of 4 would still see the 14 on day 6.
    closes = [10, 10, 10, 10, 10, 11, 13, 13, 13]
    data = dataset({"EUX6.ML": series(closes, highs={1: 15, 2: 14})})
    result = run_backtest(request("breakout", {"symbol": "EUX6.ML", "lookback": 3, "exit_lookback": 2}, bias=zero_costs()), data)
    assert trades_of(result) == [(iso_day(7), "EUX6.ML", "buy")]


def test_breakout_enters_above_the_range_and_exits_below_the_exit_range():
    data = dataset({"EUX6.ML": series([10, 10, 10, 10, 12, 13, 14, 13, 12, 11, 11])})
    result = run_backtest(request("breakout", {"symbol": "EUX6.ML", "lookback": 3, "exit_lookback": 2}, bias=zero_costs()), data)
    assert trades_of(result) == [(iso_day(5), "EUX6.ML", "buy"), (iso_day(9), "EUX6.ML", "sell")]


def test_mean_reversion_uses_wilder_rsi():
    # RSI(2) falls to 6.25 on day 8 (below 10) and rises to 76.6 on day 10 (above 70).
    data = dataset({"EUX6.ML": series([10, 11, 12, 13, 14, 13, 12, 11, 10, 11, 12, 13, 14])})
    params = {"symbol": "EUX6.ML", "rsi_length": 2, "entry": 10, "exit": 70}
    result = run_backtest(request("mean_reversion", params, bias=zero_costs()), data)
    assert trades_of(result) == [(iso_day(9), "EUX6.ML", "buy"), (iso_day(11), "EUX6.ML", "sell")]


def test_etf_rotation_holds_the_best_positive_lookback_return():
    data = dataset({
        "EUX6.ML": series([100, 101, 102, 103, 104, 103, 102, 101, 100, 99, 98]),
        "RHNM.ML": series([100, 99, 98, 99, 100, 101, 102, 103, 102, 101, 100]),
    })
    params = {"symbols": ["EUX6.ML", "RHNM.ML"], "lookback": 2, "rebalance_days": 1}
    result = run_backtest(request("etf_rotation", params, bias=zero_costs()), data)
    assert trades_of(result) == [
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
    assert trades_of(result) == [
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
    assert (iso_day(5), "AEGS.ML", "sell") in trades_of(honest)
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


