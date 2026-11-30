"""BT1, BT8-BT10 and EX1-EX3 through the exchange API, in the T-EU-OPEN run (seed 7, January 2026)."""

from __future__ import annotations

import csv
import io
from decimal import ROUND_HALF_EVEN, Decimal

from conftest import READ, TRADE

SMA = {"template": "sma_cross", "params": {"symbol": "USX5.ML", "fast": 20, "slow": 100}}


def _post(market, body: dict, headers=READ):
    return market.exchange.post("/v1/backtests", json=body, headers=headers)


# BT1 request and response


def test_a_backtest_returns_201_with_the_full_result(market):
    response = _post(market, SMA)
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["id"]
    assert set(body) >= {"template", "params", "requested_params", "from", "to", "bias", "equity_curve", "trades", "metrics", "walk_forward"}
    assert (body["from"], body["to"]) == ("2021-01-04", "2025-12-31")
    assert set(body["metrics"]) >= {"cagr", "sharpe", "sortino", "max_drawdown", "profit_factor", "trades", "fees_eur", "parameter_sets_tried"}


def test_backtests_need_a_key(market):
    assert _post(market, SMA, headers={}).status_code == 401


def test_a_trade_key_may_also_backtest(market):
    assert _post(market, SMA, headers=TRADE).status_code == 201


def test_a_refused_request_names_the_field(market):
    response = _post(market, {**SMA, "params": {**SMA["params"], "fast": 200}})
    assert response.status_code == 400
    assert (response.json()["code"], response.json()["field"]) == ("invalid_request", "params.fast")


def test_an_unknown_symbol_is_404(market):
    response = _post(market, {**SMA, "params": {**SMA["params"], "symbol": "ZZZZ.ML"}})
    assert response.status_code == 404
    assert (response.json()["code"], response.json()["field"]) == ("not_found", "params.symbol")


def test_a_malformed_body_is_400(market):
    response = market.exchange.post("/v1/backtests", content=b"not json", headers=READ)
    assert response.status_code == 400 and response.json()["code"] == "invalid_request"


# BT8 the live segment is the future


def test_a_range_into_the_live_segment_is_refused(market):
    response = _post(market, {**SMA, "to": "2026-01-09"})
    assert response.status_code == 400 and response.json()["field"] == "to"


# BT9 determinism, BT10 storage


def test_the_same_request_gives_the_same_body_apart_from_its_id(market):
    first, second = _post(market, SMA).json(), _post(market, SMA).json()
    assert first.pop("id") != second.pop("id")
    assert first == second


def test_a_stored_result_can_be_read_back(market):
    created = _post(market, SMA).json()
    fetched = market.exchange.get(f"/v1/backtests/{created['id']}", headers=READ)
    assert fetched.status_code == 200 and fetched.json() == created


def test_the_trade_list_downloads_as_csv(market):
    created = _post(market, SMA).json()
    response = market.exchange.get(f"/v1/backtests/{created['id']}/trades.csv", headers=READ)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    rows = list(csv.DictReader(io.StringIO(response.text)))
    assert list(rows[0]) == ["date", "symbol", "side", "qty", "price", "fees_eur", "realised_pnl_eur", "reason"]
    assert len(rows) == len(created["trades"]) > 0
    first, trade = rows[0], created["trades"][0]
    assert (first["date"], first["symbol"], first["side"], first["reason"]) == (trade["date"], trade["symbol"], trade["side"], trade["reason"])
    assert (float(first["qty"]), float(first["price"]), float(first["fees_eur"])) == (trade["qty"], trade["price"], trade["fees_eur"])
    assert first["realised_pnl_eur"] == "", "a buy has no realised profit"


def test_an_unknown_backtest_is_404(market):
    assert market.exchange.get("/v1/backtests/bt-999", headers=READ).status_code == 404
    assert market.exchange.get("/v1/backtests/bt-999/trades.csv", headers=READ).status_code == 404


def test_loading_a_scenario_discards_stored_results(market):
    created = _post(market, SMA).json()
    market.load()
    assert market.exchange.get(f"/v1/backtests/{created['id']}", headers=READ).status_code == 404


# EX1 listing


def _instruments(market, query: str = "") -> dict[str, dict]:
    response = market.exchange.get(f"/v1/instruments{query}", headers=READ)
    assert response.status_code == 200, response.text
    return {i["symbol"]: i for i in response.json()["instruments"]}


def test_the_default_listing_leaves_out_delisted_names(market):
    listed = _instruments(market)
    assert "GLDN.ML" not in listed and "CSKT.ML" not in listed
    assert len([i for i in listed.values() if i["tradable"]]) == 8


def test_include_delisted_lists_everything_with_dates(market):
    everything = _instruments(market, "?include=delisted")
    assert len(everything) == 11
    assert all(i["listed_on"] == "2021-01-04" for i in everything.values())
    assert (everything["GLDN.ML"]["status"], everything["GLDN.ML"]["delisted_on"]) == ("delisted", "2022-09-15")
    assert (everything["CSKT.ML"]["status"], everything["CSKT.ML"]["delisted_on"]) == ("delisted", "2024-03-14")
    assert (everything["USX5.ML"]["status"], everything["USX5.ML"]["delisted_on"]) == ("listed", None)


def test_instruments_carry_their_past_corporate_actions(market):
    listed = _instruments(market)
    assert listed["RHNM.ML"]["corporate_actions"] == [{"type": "split", "ex_date": "2024-06-03", "ratio": 2}]
    (dividend,) = listed["AEGS.ML"]["corporate_actions"]
    assert (dividend["type"], dividend["ex_date"], dividend["currency"]) == ("dividend", "2023-05-15", "EUR")
    previous = _aegs_around_the_dividend(market)[0]
    expected = (Decimal(str(previous["close"])) * Decimal("0.04")).quantize(Decimal("0.01"), rounding=ROUND_HALF_EVEN)
    assert Decimal(str(dividend["amount"])) == expected
    assert listed["HELP.ML"]["corporate_actions"] == []


# EX2 adjusted bars


def _daily(market, symbol: str, query: str = "") -> list[dict]:
    response = market.exchange.get(f"/v1/bars/{symbol}?tf=1d&from=2024-05-27T00:00:00Z&to=2024-06-08T00:00:00Z{query}", headers=READ)
    assert response.status_code == 200, response.text
    return response.json()["bars"]


def _split_ratio(bars: list[dict]) -> float:
    n = next(i for i, b in enumerate(bars) if b["ts"].startswith("2024-06-03"))
    return bars[n]["close"] / bars[n - 1]["close"]


def test_bars_are_raw_by_default(market):
    assert _split_ratio(_daily(market, "RHNM.ML")) < 0.6
    assert _daily(market, "RHNM.ML") == _daily(market, "RHNM.ML", "&adjusted=false")


def test_adjusted_bars_remove_the_split(market):
    raw, adjusted = _daily(market, "RHNM.ML"), _daily(market, "RHNM.ML", "&adjusted=true")
    assert 0.8 < _split_ratio(adjusted) < 1.2
    for r, a in zip(raw, adjusted):
        expected = r["close"] / 2 if r["ts"] < "2024-06-03" else r["close"]
        assert abs(a["close"] - expected) <= 0.0001


def _aegs_around_the_dividend(market, query: str = "") -> list[dict]:
    """The last raw bar before the ex-date, then the ex-date bar and two after it."""
    url = f"/v1/bars/AEGS.ML?tf=1d&from=2023-05-12T00:00:00Z&to=2023-05-18T00:00:00Z{query}"
    return market.exchange.get(url, headers=READ).json()["bars"]


def test_adjusted_bars_remove_the_dividend(market):
    raw, adjusted = _aegs_around_the_dividend(market), _aegs_around_the_dividend(market, "&adjusted=true")
    (dividend,) = _instruments(market)["AEGS.ML"]["corporate_actions"]
    factor = 1 - dividend["amount"] / raw[0]["close"]
    assert raw[1]["ts"].startswith("2023-05-15")
    assert abs(adjusted[0]["close"] - raw[0]["close"] * factor) <= 0.0001
    assert adjusted[1:] == raw[1:]


def test_adjusted_must_be_true_or_false(market):
    response = market.exchange.get("/v1/bars/RHNM.ML?tf=1d&adjusted=maybe", headers=READ)
    assert response.status_code == 400 and response.json()["code"] == "invalid_request"


# EX3 delisted symbols


def test_a_delisted_quote_is_404_naming_the_date(market):
    response = market.exchange.get("/v1/quotes/GLDN.ML", headers=READ)
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"
    assert "2022-09-15" in response.json()["message"]


def test_a_delisted_order_is_rejected_and_logged(market):
    response = market.order(client_order_id="dl-1", symbol="GLDN.ML", qty=1)
    assert response.status_code == 422
    assert (response.json()["code"], response.json()["reason"]) == ("rejected", "delisted")
    rejects = [e for e in market.events() if e["kind"] == "reject"]
    assert rejects[-1]["data"]["reason"] == "delisted"


def test_delisted_daily_history_is_still_served(market):
    response = market.exchange.get("/v1/bars/GLDN.ML?tf=1d", headers=READ)
    bars = response.json()["bars"]
    assert bars and bars[-1]["ts"] < "2022-09-15"
    assert Decimal(str(bars[-1]["close"])) > 0
