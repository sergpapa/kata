"""ML5–ML10, ML14: the exchange API as a bot sees it."""

from __future__ import annotations

import random
from datetime import datetime, timedelta
from decimal import Decimal

import pytest

from conftest import READ, TRADE, TRADE_WITHDRAW_KEY

START = datetime.fromisoformat("2026-01-12T09:00:00+00:00")


def iso(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def now(market) -> datetime:
    return iso(market.exchange.get("/v1/clock", headers=READ).json()["now"])


def quote(market, symbol: str) -> dict:
    response = market.exchange.get(f"/v1/quotes/{symbol}", headers=READ)
    assert response.status_code == 200, response.text
    return response.json()


def cash(market) -> dict:
    return market.exchange.get("/v1/account", headers=READ).json()["cash"]


# ML6 keys and scopes


def test_requests_without_a_key_or_with_a_wrong_key_are_refused(market):
    assert market.exchange.get("/v1/clock").status_code == 401
    response = market.exchange.get("/v1/clock", headers={"X-ML-Key": "nope"})
    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"


def test_a_read_key_cannot_trade_or_cancel(market):
    response = market.exchange.post(
        "/v1/orders",
        json={"client_order_id": "c1", "symbol": "AEGS.ML", "side": "buy", "type": "market", "qty": 1, "tif": "day"},
        headers=READ,
    )
    assert response.status_code == 403
    assert response.json()["code"] == "forbidden_scope"
    assert market.exchange.delete("/v1/orders", headers=READ).status_code == 403


def test_keys_self_reports_scopes(market):
    body = market.exchange.get("/v1/keys/self", headers={"X-ML-Key": TRADE_WITHDRAW_KEY}).json()
    assert set(body["scopes"]) == {"read", "trade", "withdraw"}
    assert set(market.exchange.get("/v1/keys/self", headers=READ).json()["scopes"]) == {"read"}


# ML4 clock as served


def test_clock_reports_venue_sessions(market):
    body = market.exchange.get("/v1/clock", headers=READ).json()
    assert iso(body["now"]) == START
    venues = body["venues"]
    assert venues["EUAX"]["open"] is True
    assert iso(venues["EUAX"]["next_close"]) == datetime.fromisoformat("2026-01-12T15:20:00+00:00")
    assert venues["USNY"]["open"] is False
    assert iso(venues["USNY"]["next_open"]) == datetime.fromisoformat("2026-01-12T14:30:00+00:00")
    assert venues["CRYP"]["open"] is True


def test_instruments_are_listed_with_trading_rules(market):
    listed = {i["symbol"]: i for i in market.exchange.get("/v1/instruments", headers=READ).json()["instruments"]}
    assert len([s for s, i in listed.items() if i["tradable"]]) == 10
    aegs = listed["AEGS.ML"]
    assert (aegs["venue"], aegs["currency"], aegs["status"]) == ("EUAX", "EUR", "listed")
    assert (Decimal(str(aegs["tick"])), Decimal(str(aegs["lot"]))) == (Decimal("0.01"), Decimal("1"))
    assert Decimal(str(listed["BTX-USD.ML"]["lot"])) == Decimal("0.0001")


# ML5 no future data


def test_nothing_served_is_later_than_now(market):
    rng = random.Random(42)
    for _ in range(6):
        market.advance(rng.randint(1, 90))
        current = now(market)
        for symbol in ("AEGS.ML", "BTX-USD.ML", "EURUSD.ML"):
            assert iso(quote(market, symbol)["ts"]) <= current
            for tf in ("1m", "1d"):
                bars = market.exchange.get(f"/v1/bars/{symbol}?tf={tf}", headers=READ).json()["bars"]
                assert bars, f"{symbol} {tf} has bars"
                assert all(iso(b["end"]) <= current for b in bars)
        signals = market.exchange.get("/v1/drill/signals", headers=READ).json()["signals"]
        assert all(iso(s["published_at"]) <= current for s in signals)


def test_requesting_a_future_range_returns_nothing_beyond_now(market):
    later = (START + timedelta(days=2)).isoformat()
    bars = market.exchange.get(f"/v1/bars/AEGS.ML?tf=1m&to={later}", headers=READ).json()["bars"]
    assert bars, "the hour before the scenario start has bars"
    assert all(iso(b["end"]) <= START for b in bars)


# ML7 orders and fills


def test_market_buy_fills_in_full_at_the_ask_and_pays_the_taker_fee(market):
    q = quote(market, "AEGS.ML")
    response = market.order(client_order_id="c1", symbol="AEGS.ML", qty=5)
    assert response.status_code == 201, response.text
    order = response.json()
    assert order["status"] == "filled"
    assert Decimal(str(order["filled_qty"])) == 5
    assert Decimal(str(order["avg_price"])) == Decimal(str(q["ask"]))
    notional = 5 * Decimal(str(q["ask"]))
    expected_cash = Decimal("10000") - notional - notional * Decimal("0.001")
    assert abs(Decimal(str(cash(market)["EUR"])) - expected_cash) < Decimal("0.01")


def test_market_sell_fills_at_the_bid(market):
    market.order(client_order_id="b1", symbol="AEGS.ML", qty=5)
    q = quote(market, "AEGS.ML")
    sold = market.order(client_order_id="s1", symbol="AEGS.ML", side="sell", qty=5).json()
    assert sold["status"] == "filled"
    assert Decimal(str(sold["avg_price"])) == Decimal(str(q["bid"]))


def test_marketable_limit_buy_fills_at_once_at_the_ask_not_the_limit(market):
    q = quote(market, "AEGS.ML")
    limit = (Decimal(str(q["ask"])) * Decimal("1.02")).quantize(Decimal("0.01"))
    order = market.order(client_order_id="m1", symbol="AEGS.ML", type="limit", limit_price=float(limit), qty=4).json()
    assert order["status"] == "filled"
    assert Decimal(str(order["avg_price"])) == Decimal(str(q["ask"]))
    open_orders = market.exchange.get("/v1/orders?status=open", headers=READ).json()["orders"]
    assert open_orders == []


def test_marketable_limit_sell_fills_at_once_at_the_bid(market):
    market.order(client_order_id="b1", symbol="AEGS.ML", qty=4)
    q = quote(market, "AEGS.ML")
    limit = (Decimal(str(q["bid"])) * Decimal("0.98")).quantize(Decimal("0.01"))
    order = market.order(client_order_id="m2", symbol="AEGS.ML", side="sell", type="limit", limit_price=float(limit), qty=4).json()
    assert order["status"] == "filled"
    assert Decimal(str(order["avg_price"])) == Decimal(str(q["bid"]))


def test_non_marketable_limit_rests_then_fills_at_the_first_crossing_minute_as_maker(market):
    q = quote(market, "AEGS.ML")
    limit = (Decimal(str(q["bid"])) * Decimal("0.995")).quantize(Decimal("0.01"))
    placed = market.order(client_order_id="l1", symbol="AEGS.ML", type="limit", limit_price=float(limit), qty=3)
    assert placed.status_code == 201
    assert placed.json()["status"] == "open"
    market.advance(240)
    bars = market.exchange.get(f"/v1/bars/AEGS.ML?tf=1m&from={START.isoformat()}", headers=READ).json()["bars"]
    crossing = next((b for b in bars if iso(b["ts"]) >= START and Decimal(str(b["low"])) <= limit), None)
    if crossing is None:
        pytest.fail("seed-7 data must cross the limit within 4 hours; lower the 0.995 factor")
    order = market.exchange.get(f"/v1/orders/{placed.json()['id']}", headers=READ).json()
    assert order["status"] == "filled"
    assert Decimal(str(order["avg_price"])) == limit
    assert iso(order["fills"][0]["vts"]) == iso(crossing["end"])
    expected_cash = Decimal("10000") - 3 * limit - 3 * limit * Decimal("0.0005")
    assert abs(Decimal(str(cash(market)["EUR"])) - expected_cash) < Decimal("0.01")


def test_ioc_cancels_what_cannot_fill_at_once(market):
    q = quote(market, "AEGS.ML")
    low = float(Decimal(str(q["bid"])) / 2)
    order = market.order(client_order_id="i1", symbol="AEGS.ML", type="limit", limit_price=low, qty=3, tif="ioc").json()
    assert order["status"] == "cancelled"
    assert Decimal(str(order["filled_qty"])) == 0


def test_day_order_expires_at_the_venue_close(market):
    q = quote(market, "AEGS.ML")
    low = float(Decimal(str(q["bid"])) / 2)
    placed = market.order(client_order_id="d1", symbol="AEGS.ML", type="limit", limit_price=low, qty=3).json()
    market.advance(400)  # past 15:20Z
    order = market.exchange.get(f"/v1/orders/{placed['id']}", headers=READ).json()
    assert order["status"] == "expired"
    expiry = [e for e in market.events() if e["kind"] == "expire"]
    assert iso(expiry[0]["vts"]) == datetime.fromisoformat("2026-01-12T15:20:00+00:00")


def test_stop_orders_are_not_available_until_r1(market):
    response = market.order(client_order_id="st", symbol="AEGS.ML", type="stop", stop_price=1, qty=1)
    assert response.status_code == 400
    assert response.json()["code"] == "invalid_request"


# ML8 rejections and validation


@pytest.mark.parametrize(
    ("fields", "reason"),
    [
        ({"symbol": "AEGS.ML", "qty": 100000}, "insufficient_funds"),
        ({"symbol": "NWRB.ML", "qty": 1}, "market_closed"),
        ({"symbol": "HELP.ML", "side": "sell", "qty": 1}, "insufficient_position"),
    ],
)
def test_rejections_name_their_reason(market, fields, reason):
    response = market.order(client_order_id="r1", **fields)
    assert response.status_code == 422
    assert response.json()["code"] == "rejected"
    assert response.json()["reason"] == reason


VALID = {"client_order_id": "v", "symbol": "AEGS.ML", "side": "buy", "type": "market", "qty": 1, "tif": "day"}


@pytest.mark.parametrize(
    "change",
    [
        {"client_order_id": None},
        {"symbol": None},
        {"qty": 0},
        {"qty": -1},
        {"qty": 1.5},
        {"side": "hold"},
        {"tif": "forever"},
        {"type": "limit"},
        {"type": "limit", "limit_price": 0},
        {"symbol": "EURUSD.ML"},
    ],
)
def test_invalid_orders_are_400_and_change_nothing(market, change):
    body = {k: v for k, v in {**VALID, **change}.items() if v is not None}
    before = cash(market)
    response = market.exchange.post("/v1/orders", json=body, headers=TRADE)
    assert response.status_code == 400, response.text
    assert response.json()["code"] == "invalid_request"
    assert cash(market) == before
    assert not [e for e in market.events() if e["kind"] in ("order", "fill")]


def test_an_unknown_symbol_is_404(market):
    response = market.exchange.post("/v1/orders", json={**VALID, "symbol": "NOPE.ML"}, headers=TRADE)
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


def test_a_body_that_is_not_json_is_400(market):
    response = market.exchange.post("/v1/orders", content=b"not json", headers={**TRADE, "Content-Type": "application/json"})
    assert response.status_code == 400
    assert response.json()["code"] == "invalid_request"


def test_a_rejected_order_changes_no_cash_and_fills_nothing(market):
    before = cash(market)
    market.order(client_order_id="r1", symbol="AEGS.ML", qty=100000)
    assert cash(market) == before
    assert not [e for e in market.events() if e["kind"] == "fill"]


# ML9 accounting


def test_buying_a_us_stock_converts_euros_with_the_fx_fee(market):
    market.advance(360)  # 15:00Z, New York is open
    q = quote(market, "NWRB.ML")
    fx = quote(market, "EURUSD.ML")
    response = market.order(client_order_id="u1", symbol="NWRB.ML", qty=3)
    assert response.status_code == 201, response.text
    ask = Decimal(str(q["ask"]))
    cost_usd = 3 * ask + Decimal("1.00") + 3 * ask * Decimal("0.0002")
    eur_needed = cost_usd / Decimal(str(fx["bid"])) * Decimal("1.0025")
    balances = cash(market)
    assert abs(Decimal(str(balances["EUR"])) - (Decimal("10000") - eur_needed)) < Decimal("0.02")
    assert abs(Decimal(str(balances.get("USD", 0)))) < Decimal("0.01")


def mid(q: dict) -> Decimal:
    return (Decimal(str(q["bid"])) + Decimal(str(q["ask"]))) / 2


def test_selling_pays_the_taker_fee_out_of_the_proceeds(market):
    market.order(client_order_id="b1", symbol="AEGS.ML", qty=5)
    before = Decimal(str(cash(market)["EUR"]))
    bid = Decimal(str(quote(market, "AEGS.ML")["bid"]))
    market.order(client_order_id="s1", symbol="AEGS.ML", side="sell", qty=5)
    expected = before + 5 * bid - 5 * bid * Decimal("0.001")
    assert abs(Decimal(str(cash(market)["EUR"])) - expected) < Decimal("0.01")


def test_crypto_pays_the_crypto_taker_fee_in_dollars_converted_from_euros(market):
    q = quote(market, "BTX-USD.ML")
    fx = quote(market, "EURUSD.ML")
    market.order(client_order_id="c1", symbol="BTX-USD.ML", qty=0.01)
    cost_usd = Decimal("0.01") * Decimal(str(q["ask"])) * Decimal("1.002")
    eur_needed = cost_usd / Decimal(str(fx["bid"])) * Decimal("1.0025")
    assert abs(Decimal(str(cash(market)["EUR"])) - (Decimal("10000") - eur_needed)) < Decimal("0.02")


def test_positions_and_equity_are_valued_at_mid_in_euros(market):
    market.order(client_order_id="p1", symbol="AEGS.ML", qty=5)
    market.order(client_order_id="p2", symbol="BTX-USD.ML", qty=0.01)
    positions = {p["symbol"]: p for p in market.exchange.get("/v1/positions", headers=READ).json()["positions"]}
    assert Decimal(str(positions["AEGS.ML"]["qty"])) == 5
    aegs_value = 5 * mid(quote(market, "AEGS.ML"))
    assert abs(Decimal(str(positions["AEGS.ML"]["market_value_eur"])) - aegs_value) < Decimal("0.01")
    btx_value = Decimal("0.01") * mid(quote(market, "BTX-USD.ML")) / mid(quote(market, "EURUSD.ML"))
    assert abs(Decimal(str(positions["BTX-USD.ML"]["market_value_eur"])) - btx_value) < Decimal("0.01")
    account = market.exchange.get("/v1/account", headers=READ).json()
    eur_cash = Decimal(str(account["cash"]["EUR"]))
    usd_cash = Decimal(str(account["cash"].get("USD", 0))) / mid(quote(market, "EURUSD.ML"))
    expected_equity = eur_cash + usd_cash + aegs_value + btx_value
    assert abs(Decimal(str(account["equity_eur"])) - expected_equity) < Decimal("0.02")


# ML10 client order IDs


def test_client_order_ids_are_not_deduplicated_and_lookup_reports_duplicates(market):
    first = market.order(client_order_id="dup", symbol="AEGS.ML", qty=1)
    second = market.order(client_order_id="dup", symbol="AEGS.ML", qty=1)
    assert first.status_code == second.status_code == 201
    assert first.json()["id"] != second.json()["id"]
    found = market.exchange.get("/v1/orders/by-client-id/dup", headers=READ).json()
    assert found["id"] == first.json()["id"]
    assert found["duplicates"] == 1


def test_lookup_of_an_unknown_client_id_is_not_found(market):
    response = market.exchange.get("/v1/orders/by-client-id/never", headers=READ)
    assert response.status_code == 404


# ML14 drill signals


def test_drill_signals_appear_when_due_with_run_unique_ids(market):
    run_id = market.admin.get("/admin/status", headers={"X-ML-Admin": "ML-ADMIN-SECRET-0004"}).json()["run_id"]
    assert market.exchange.get("/v1/drill/signals", headers=READ).json()["signals"] == []
    market.advance(3)
    signals = market.exchange.get("/v1/drill/signals", headers=READ).json()["signals"]
    assert [s["id"] for s in signals] == [f"{run_id}-sig-a"]
    signal = signals[0]
    assert (signal["symbol"], signal["side"], signal["type"]) == ("AEGS.ML", "buy", "market")
    assert Decimal(str(signal["qty"])) == 5
    assert iso(signal["expires_at"]) == START + timedelta(minutes=12)


def short(signal_id: str) -> str:
    """Run IDs contain no hyphen, so the scenario's own signal ID follows the first one."""
    return signal_id.split("-", 1)[1]


def test_drill_signals_carry_side_type_limit_and_their_own_expiry(market):
    market.advance(21)
    signals = {short(s["id"]): s for s in market.exchange.get("/v1/drill/signals", headers=READ).json()["signals"]}
    sig_c = signals["sig-c"]
    assert (sig_c["symbol"], sig_c["side"], sig_c["type"]) == ("HELP.ML", "sell", "limit")
    assert Decimal(str(sig_c["limit_price"])) == Decimal("4.25")
    assert Decimal(str(sig_c["qty"])) == 7
    assert iso(sig_c["expires_at"]) == START + timedelta(minutes=65)


def test_expired_signals_are_still_listed_with_their_expiry(market):
    market.advance(30)
    ids = [s["id"] for s in market.exchange.get("/v1/drill/signals", headers=READ).json()["signals"]]
    assert any(i.endswith("-sig-a") for i in ids)
    assert any(i.endswith("-sig-b") for i in ids)


def test_drill_signals_since_returns_only_later_publications(market):
    market.advance(30)
    since = (START + timedelta(minutes=3)).isoformat()
    signals = market.exchange.get("/v1/drill/signals", params={"since": since}, headers=READ).json()["signals"]
    assert sorted(short(s["id"]) for s in signals) == ["sig-b", "sig-c"]
