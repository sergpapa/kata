"""The five rule templates (slice 2 spec, BT4). Each decides at a day's close what it wants to hold;
the simulator turns those wishes into fills on a later open.

An order is (symbol, kind, quantity): `all_in` buys with the cash there is, `exit` sells everything,
and `target` trades to a quantity.
"""

from __future__ import annotations

import math
from collections.abc import Callable
from datetime import date

from marketlab.backtest.prices import Series
from marketlab.instruments import load_instruments

Order = tuple[str, str, float | None]


def sma(closes: list[float], n: int) -> list[float | None]:
    """Simple moving average of the last `n` closes, including the current one."""
    out: list[float | None] = []
    total = 0.0
    for i, close in enumerate(closes):
        total += close
        if i >= n:
            total -= closes[i - n]
        out.append(total / n if i >= n - 1 else None)
    return out


def wilder_rsi(closes: list[float], n: int) -> list[float | None]:
    """Wilder's RSI: the first averages are plain means of n changes, then (previous × (n-1) + current) / n."""
    out: list[float | None] = [None] * len(closes)
    gain = loss = 0.0
    for i in range(1, len(closes)):
        change = closes[i] - closes[i - 1]
        up, down = max(change, 0.0), max(-change, 0.0)
        if i <= n:
            gain, loss = gain + up / n, loss + down / n
        else:
            gain, loss = (gain * (n - 1) + up) / n, (loss * (n - 1) + down) / n
        if i >= n:
            out[i] = 100.0 if loss == 0 else 100 - 100 / (1 + gain / loss)
    return out


class SingleSymbol:
    """sma_cross, breakout and mean_reversion: long or flat in one symbol, all in when long."""

    def __init__(self, template: str, params: dict, series: Series) -> None:
        self.symbol, self.series, self.long = params["symbol"], series, False
        self.want: Callable[[int], bool] = {
            "sma_cross": self._sma_rule, "breakout": self._breakout_rule, "mean_reversion": self._rsi_rule,
        }[template]
        self.params = params
        if template == "sma_cross":
            self.fast, self.slow = sma(series.close, params["fast"]), sma(series.close, params["slow"])
        if template == "mean_reversion":
            self.rsi = wilder_rsi(series.close, params["rsi_length"])

    def _sma_rule(self, i: int) -> bool:
        fast, slow = self.fast[i], self.slow[i]
        return fast is not None and slow is not None and fast > slow

    def _breakout_rule(self, i: int) -> bool:
        s, entry, leave = self.series, self.params["lookback"], self.params["exit_lookback"]
        if not self.long:
            return i >= entry and s.close[i] > max(s.high[i - entry:i])
        return not (i >= leave and s.close[i] < min(s.low[i - leave:i]))

    def _rsi_rule(self, i: int) -> bool:
        rsi = self.rsi[i]
        if rsi is None:
            return self.long
        return rsi < self.params["entry"] if not self.long else not rsi > self.params["exit"]

    def decide(self, day: date, k: int, equity: Callable[[], float], rate: float) -> list[Order]:
        i = self.series.last_index(day)
        want = i is not None and self.want(i)
        if want == self.long:
            return []
        self.long = want
        return [(self.symbol, "all_in" if want else "exit", None)]


def listed_on(series: Series, symbol: str, day: date, still_listed: set[str]) -> bool:
    """Point-in-time membership: traded on or before `day`, and still listed or still trading then."""
    return bool(series.dates) and series.dates[0] <= day and (symbol in still_listed or series.dates[-1] >= day)


class Rotation:
    """etf_rotation: every `rebalance_days` curve days, all in the best positive lookback return.
    A symbol that has delisted is out of the running, and a holding it forced out is forgotten."""

    def __init__(self, params: dict, series: dict[str, Series], still_listed: set[str]) -> None:
        self.params, self.series, self.still_listed, self.held = params, series, still_listed, None

    def decide(self, day: date, k: int, equity: Callable[[], float], rate: float) -> list[Order]:
        if self.held is not None and not listed_on(self.series[self.held], self.held, day, self.still_listed):
            self.held = None
        if k % self.params["rebalance_days"]:
            return []
        lookback, best, best_return = self.params["lookback"], None, 0.0
        for symbol, s in self.series.items():
            i = s.last_index(day)
            if i is None or i < lookback or not listed_on(s, symbol, day, self.still_listed):
                continue
            change = s.close[i] / s.close[i - lookback] - 1
            if change > best_return:
                best, best_return = symbol, change
        orders: list[Order] = []
        if self.held is not None and self.held != best:
            orders.append((self.held, "exit", None))
        if best is not None and best != self.held:
            orders.append((best, "all_in", None))
        self.held = best
        return orders


class EqualWeight:
    """equal_weight: every `rebalance_days` curve days, the same EUR value in every member listed that day."""

    def __init__(self, params: dict, series: dict[str, Series], still_listed: set[str]) -> None:
        self.params, self.series, self.still_listed = params, series, still_listed
        self.targets: dict[str, float] = {}

    def decide(self, day: date, k: int, equity: Callable[[], float], rate: float) -> list[Order]:
        if k % self.params["rebalance_days"]:
            return []
        members = [s for s in self.series if listed_on(self.series[s], s, day, self.still_listed)]
        if not members:
            return []
        share, targets = equity() / len(members), {}
        for symbol in members:
            instrument = load_instruments()[symbol]
            s = self.series[symbol]
            value = share * rate if instrument.currency == "USD" else share
            lot = float(instrument.lot)
            targets[symbol] = round(math.floor(value / s.close[s.last_index(day)] / lot + 1e-9) * lot, 8)
        orders = [(s, "target", q) for s, q in targets.items()]
        orders += [(s, "target", 0.0) for s in self.targets if s not in targets]
        self.targets = targets
        return orders
