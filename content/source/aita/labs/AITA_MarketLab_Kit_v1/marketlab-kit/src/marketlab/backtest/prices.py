"""Daily price series for a backtest, as floats, cut so that nothing after `to` can be read."""

from __future__ import annotations

import bisect
from dataclasses import dataclass
from datetime import date

from marketlab.adjust import adjusted_bars
from marketlab.backtest.dataset import Dataset

FX = "EURUSD.ML"


@dataclass(frozen=True)
class Series:
    """One symbol's bars as parallel lists, oldest first."""

    dates: list[date]
    open: list[float]
    high: list[float]
    low: list[float]
    close: list[float]

    def until(self, end: date) -> Series:
        """The bars dated on or before `end`: the only bars a run ending at `end` may see."""
        n = bisect.bisect_right(self.dates, end)
        return Series(self.dates[:n], self.open[:n], self.high[:n], self.low[:n], self.close[:n])

    def last_index(self, day: date) -> int | None:
        """The index of the last bar on or before `day`, or None before the first bar."""
        n = bisect.bisect_right(self.dates, day)
        return n - 1 if n else None


class PriceBook:
    """Builds each symbol's series once per request, adjusted or raw, and shares it between the runs
    of a sweep or a walk-forward."""

    def __init__(self, data: Dataset) -> None:
        self.data = data
        self._cache: dict[tuple[str, bool], Series] = {}

    def series(self, symbol: str, adjusted: bool) -> Series:
        key = (symbol, adjusted)
        if key not in self._cache:
            bars = self.data.bars[symbol]
            if adjusted:
                bars = adjusted_bars(bars, list(self.data.actions.get(symbol, [])), self.data.last_day)
            self._cache[key] = Series(
                [b.ts.date() for b in bars],
                [float(b.open) for b in bars],
                [float(b.high) for b in bars],
                [float(b.low) for b in bars],
                [float(b.close) for b in bars],
            )
        return self._cache[key]

    def delisted_after(self, symbol: str) -> date | None:
        """The last bar of a symbol that has left the listing, or None if it is still listed."""
        dates = self.series(symbol, False).dates
        if symbol in self.data.listed_now or not dates or dates[-1] >= self.data.last_day:
            return None
        return dates[-1]
