"""ML9: accounting in euros, fees, currency conversion and valuation at mid."""

from __future__ import annotations

from decimal import Decimal

from conftest import READ
from test_exchange_api import cash, quote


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
