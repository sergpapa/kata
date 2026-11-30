"""One backtest run: walk the days, fill yesterday's decisions at today's open, decide at today's
close, sell delisted holdings, and mark the equity (slice 2 spec, BT3)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from marketlab.backtest.errors import BacktestError, NoBars
from marketlab.backtest.portfolio import Costs, Portfolio
from marketlab.backtest.prices import FX, PriceBook
from marketlab.backtest.strategies import EqualWeight, Order, Rotation, SingleSymbol
from marketlab.backtest.validate import universe_members
from marketlab.instruments import load_instruments


@dataclass(frozen=True)
class RunResult:
    """One parameter set's run: daily EUR equity, the trade rows, each sale's realised profit, fees paid."""

    curve: list[tuple[date, float]]
    trades: list[dict]
    realised: list[float]
    fees: float


def _symbols(template: str, params: dict, book: PriceBook, survivorship: bool) -> list[str]:
    if template in ("sma_cross", "breakout", "mean_reversion"):
        return [params["symbol"]]
    names = params["symbols"] if template == "etf_rotation" else universe_members(params["universe"], book.data)
    if survivorship:
        names = [s for s in names if s in book.data.listed_now]
    if not names:
        field = "params.symbols" if template == "etf_rotation" else "params.universe"
        raise BacktestError(400, field, "no instrument in it is in today's listing, and the survivorship switch is on")
    return names


class _Run:
    def __init__(self, template: str, params: dict, bias: dict, book: PriceBook, start: date, end: date) -> None:
        self.lookahead = bias["lookahead"]
        symbols = _symbols(template, params, book, bias["survivorship"])
        self.series = {s: book.series(s, not bias["unadjusted_prices"]).until(end) for s in symbols}
        self.index = {s: {d: i for i, d in enumerate(series.dates)} for s, series in self.series.items()}
        self.fx = book.series(FX, False).until(end)
        self.days = sorted({d for series in self.series.values() for d in series.dates if d >= start})
        if not self.days:
            raise NoBars(f"no bars between {start} and {end}")
        delistings = {s: book.delisted_after(s) for s in symbols}
        self.delistings = {s: d for s, d in delistings.items() if d is not None}
        self.portfolio = Portfolio(Costs(bias["zero_costs"]))
        if template == "etf_rotation":
            self.strategy = Rotation(params, self.series, set(book.data.listed_now))
        elif template == "equal_weight":
            self.strategy = EqualWeight(params, self.series, set(book.data.listed_now))
        else:
            self.strategy = SingleSymbol(template, params, self.series[symbols[0]])

    def rate(self, day: date) -> float:
        i = self.fx.last_index(day)
        return self.fx.close[0 if i is None else i]

    def equity(self, day: date) -> float:
        total, rate = self.portfolio.cash, self.rate(day)
        for symbol, (qty, _) in self.portfolio.holdings.items():
            s = self.series[symbol]
            value = qty * s.close[s.last_index(day)]
            total += value / rate if load_instruments()[symbol].currency == "USD" else value
        return total

    def execute(self, orders: list[Order], day: date) -> None:
        """Fill orders at the open of `day`, sells before buys so the cash is there for the buys."""
        rate, sells, buys = self.rate(day), [], []
        for symbol, kind, qty in orders:
            held = self.portfolio.held(symbol)
            if kind == "exit" or (kind == "target" and qty < held):
                sells.append((symbol, None if kind == "exit" else held - qty))
            elif kind == "all_in" or (kind == "target" and qty > held):
                buys.append((symbol, None if kind == "all_in" else qty - held))
        for symbol, qty in sells:
            price = self.series[symbol].open[self.index[symbol][day]]
            self.portfolio.sell(symbol, day, price, rate, "signal" if qty is None else "rebalance", qty=qty)
        for symbol, qty in buys:
            price = self.series[symbol].open[self.index[symbol][day]]
            self.portfolio.buy(symbol, day, price, rate, "signal" if qty is None else "rebalance", at_most=qty)

    def run(self) -> RunResult:
        pending: dict[str, Order] = {}
        curve: list[tuple[date, float]] = []
        for k, day in enumerate(self.days):
            due = [order for symbol, order in pending.items() if day in self.index[symbol]]
            for symbol, _, _ in due:
                del pending[symbol]
            self.execute(due, day)
            decided = self.strategy.decide(day, k, lambda: self.equity(day), self.rate(day))
            if self.lookahead:
                self.execute([o for o in decided if day in self.index[o[0]]], day)
                decided = [o for o in decided if day not in self.index[o[0]]]
            pending.update({order[0]: order for order in decided})
            for symbol, last in self.delistings.items():
                if last == day:
                    pending.pop(symbol, None)
                    close = self.series[symbol].close[self.index[symbol][day]]
                    self.portfolio.sell(symbol, day, close, self.rate(day), "delisted", free=True)
            curve.append((day, self.equity(day)))
        p = self.portfolio
        return RunResult(curve, p.trades, p.realised, p.fees)


def simulate(template: str, params: dict, bias: dict, book: PriceBook, start: date, end: date) -> RunResult:
    """Run one parameter set from `start` to `end`, reading no bar after `end`."""
    return _Run(template, params, bias, book, start, end).run()

