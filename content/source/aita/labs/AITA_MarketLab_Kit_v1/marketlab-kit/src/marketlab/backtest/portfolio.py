"""A backtest's account: EUR cash, holdings at average cost, and every fill with its costs.

Cash is held in EUR only. Each USD trade converts at that day's EURUSD.ML close plus the FX fee, so
an EU-US rotation never strands money in dollars (slice 2 spec, "Spec changes").
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import date

from marketlab.instruments import FEES, FX_CONVERSION_FEE, STARTING_CASH_EUR, load_instruments

_EPSILON = 1e-9


@dataclass(frozen=True)
class Costs:
    """The cost model, or none of it when the zero_costs switch is on."""

    zero: bool

    def taker(self, symbol: str) -> float:
        return 0.0 if self.zero else float(FEES[load_instruments()[symbol].venue]["taker"])

    def commission(self, symbol: str) -> float:
        return 0.0 if self.zero else float(FEES[load_instruments()[symbol].venue]["commission"])

    def half_spread(self, symbol: str) -> float:
        return 0.0 if self.zero else load_instruments()[symbol].base_spread_bps / 20000

    @property
    def fx_fee(self) -> float:
        return 0.0 if self.zero else float(FX_CONVERSION_FEE)


def _lots(amount: float, lot: float) -> float:
    return round(math.floor(amount / lot + _EPSILON) * lot, 8)


@dataclass
class Portfolio:
    """The account of one run. Cash is EUR only; `holdings` maps a symbol to [quantity, EUR cost
    including buy fees], so a sale's realised profit is at average cost. Every fill is a trade row."""

    costs: Costs
    cash: float = float(STARTING_CASH_EUR)
    holdings: dict[str, list[float]] = field(default_factory=dict)  # symbol -> [qty, cost in EUR]
    trades: list[dict] = field(default_factory=list)
    realised: list[float] = field(default_factory=list)
    fees: float = 0.0

    def held(self, symbol: str) -> float:
        return self.holdings.get(symbol, [0.0, 0.0])[0]

    def buy(self, symbol: str, day: date, quote: float, rate: float, reason: str, at_most: float | None = None) -> None:
        """Buy as many lots as the cash affords at `quote` plus slippage, capped at `at_most`."""
        instrument = load_instruments()[symbol]
        price = quote * (1 + self.costs.half_spread(symbol))
        taker, commission = self.costs.taker(symbol), self.costs.commission(symbol)
        usd = instrument.currency == "USD"
        budget = self.cash / (1 + self.costs.fx_fee) * rate if usd else self.cash
        qty = _lots((budget - commission) / (price * (1 + taker)), float(instrument.lot))
        if at_most is not None:
            qty = min(qty, at_most)
        if qty <= 0:
            return
        venue_cost = qty * price * taker + commission
        total = qty * price + venue_cost
        if usd:
            base = total / rate
            fx_fee = base * self.costs.fx_fee
            spent, fees = base + fx_fee, venue_cost / rate + fx_fee
        else:
            spent, fees = total, venue_cost
        self.cash -= spent
        position = self.holdings.setdefault(symbol, [0.0, 0.0])
        position[0] = round(position[0] + qty, 8)
        position[1] += spent
        self._record(day, symbol, "buy", qty, price, fees, None, reason)

    def sell(self, symbol: str, day: date, quote: float, rate: float, reason: str, qty: float | None = None, free: bool = False) -> None:
        """Sell `qty` (everything by default). A free sale (a delisting) pays no fee and no slippage."""
        held = self.held(symbol)
        qty = held if qty is None else min(qty, held)
        if qty <= 0:
            return
        instrument = load_instruments()[symbol]
        price = quote if free else quote * (1 - self.costs.half_spread(symbol))
        venue_cost = 0.0 if free else qty * price * self.costs.taker(symbol) + self.costs.commission(symbol)
        net = qty * price - venue_cost
        if instrument.currency == "USD":
            base = net / rate
            fx_fee = 0.0 if free else base * self.costs.fx_fee
            received, fees = base - fx_fee, venue_cost / rate + fx_fee
        else:
            received, fees = net, venue_cost
        position = self.holdings[symbol]
        cost = position[1] * qty / position[0]
        position[0], position[1] = round(position[0] - qty, 8), position[1] - cost
        if position[0] <= 0:
            del self.holdings[symbol]
        self.cash += received
        self.realised.append(received - cost)
        self._record(day, symbol, "sell", qty, price, fees, received - cost, reason)

    def _record(self, day: date, symbol: str, side: str, qty: float, price: float, fees: float, realised: float | None, reason: str) -> None:
        self.fees += fees
        self.trades.append({
            "date": day.isoformat(), "symbol": symbol, "side": side, "qty": qty, "price": round(price, 6),
            "fees_eur": round(fees, 2), "realised_pnl_eur": None if realised is None else round(realised, 2), "reason": reason,
        })
