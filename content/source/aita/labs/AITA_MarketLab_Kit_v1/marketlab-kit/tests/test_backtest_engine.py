"""BT3, BT8 and BT9 on hand-made data, where every fill can be worked out by hand."""

from __future__ import annotations

import pytest

from handmade import CLOSES, OPENS, dataset, day, final_equity, iso_day, request, series, trades_of, walk, zero_costs
from marketlab.backtest import BacktestError, run_backtest

SMA = {"fast": 2, "slow": 3}


def _sma(symbol: str = "EUX6.ML", **extra):
    data = dataset({symbol: series(CLOSES, OPENS)})
    return run_backtest(request("sma_cross", {"symbol": symbol, **SMA}, **extra), data)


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
    assert trades_of(result)[0] == (iso_day(6), "EUX6.ML", "buy")


def test_bars_after_to_are_never_read():
    result = _sma(bias=zero_costs(), to=iso_day(9))
    assert trades_of(result) == [(iso_day(6), "EUX6.ML", "buy")], "the day-9 exit would fill on day 10, after `to`"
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


WALK = dataset({"EUX6.ML": series(walk(200, 1))})
MR = {"symbol": "EUX6.ML", "rsi_length": 2, "entry": 10, "exit": 70}


# BT9 determinism


def test_the_same_request_gives_the_same_result():
    body = request("mean_reversion", MR, bias={"sweep": 5})
    assert run_backtest(body, WALK) == run_backtest(body, WALK)


def test_the_resolved_request_is_echoed():
    result = _sma()
    assert result["template"] == "sma_cross"
    assert result["params"] == result["requested_params"] == {"symbol": "EUX6.ML", **SMA}
    assert (result["from"], result["to"]) == (iso_day(0), iso_day(11))
    assert result["bias"] == {"lookahead": False, "survivorship": False, "zero_costs": False, "unadjusted_prices": False, "sweep": 1}
    assert result["walk_forward"] is None
    assert day(0).isoformat() == result["equity_curve"][0]["date"]
