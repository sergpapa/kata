"""Hand-made daily data for backtest tests.

The symbols are real, so each keeps its venue, currency, lot and costs. The prices are made up, so
every expected fill can be worked out by hand. Days are consecutive calendar days from START.
"""

from __future__ import annotations

import random
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal

from marketlab.backtest import Dataset
from marketlab.models import Bar

START = date(2022, 1, 3)

# A rise and a fall. Each bar opens 1 above the previous close, so a fill's day is visible in its price.
# SMA(2) crosses above SMA(3) on day 5 and below on day 9.
CLOSES = [100, 100, 100, 100, 100, 110, 120, 130, 120, 100, 90, 90]
OPENS = [100] + [c + 1 for c in CLOSES[:-1]]


def day(n: int) -> date:
    return START + timedelta(days=n)


def iso_day(n: int) -> str:
    return day(n).isoformat()


def series(
    closes: list[float], opens: list[float] | None = None, first: int = 0, highs: dict[int, float] | None = None
) -> list[Bar]:
    """One bar per day from day(first). Without `opens`, each bar opens at the previous close.
    `highs` sets a wick above the body on chosen bars (by position in `closes`)."""
    bars = []
    for i, close in enumerate(closes):
        open_ = opens[i] if opens is not None else (closes[i - 1] if i else close)
        o, c = Decimal(str(open_)), Decimal(str(close))
        high = Decimal(str(highs[i])) if highs and i in highs else max(o, c)
        ts = datetime.combine(day(first + i), time(0), UTC)
        bars.append(Bar(ts, ts + timedelta(days=1), o, high, min(o, c), c, 1000))
    return bars


def dataset(
    by_symbol: dict[str, list[Bar]],
    listed_now: set[str] | None = None,
    last_day: date | None = None,
    fx: float | dict[int, float] = 1.25,
    actions: dict | None = None,
) -> Dataset:
    """A Dataset with an EURUSD.ML bar on every day any symbol trades: one constant rate, or a rate
    per day number (each day without one keeps the previous day's rate)."""
    days = sorted({b.ts.date() for bars in by_symbol.values() for b in bars})
    rates = fx if isinstance(fx, dict) else {0: fx}
    fx_bars, rate = [], Decimal(str(rates.get(0, 1.25)))
    for d in days:
        rate = Decimal(str(rates[(d - START).days])) if (d - START).days in rates else rate
        ts = datetime.combine(d, time(0), UTC)
        fx_bars.append(Bar(ts, ts + timedelta(days=1), rate, rate, rate, rate, 0))
    return Dataset(
        bars={**by_symbol, "EURUSD.ML": fx_bars},
        actions=actions or {},
        listed_now=frozenset(listed_now if listed_now is not None else by_symbol),
        last_day=last_day or days[-1],
    )


def request(template: str, params: dict, **extra) -> dict:
    return {"template": template, "params": params, **extra}


def zero_costs(**switches) -> dict:
    return {"zero_costs": True, **switches}


def final_equity(result: dict) -> float:
    return result["equity_curve"][-1]["equity_eur"]


def trades_of(result: dict) -> list[tuple]:
    """Each trade as (date, symbol, side): enough to check when and what a rule traded."""
    return [(t["date"], t["symbol"], t["side"]) for t in result["trades"]]


def walk(n: int, seed: int) -> list[float]:
    """A seeded random walk of `n` closes starting near 100, with 2% daily moves."""
    rng, price, closes = random.Random(seed), 100.0, []
    for _ in range(n):
        price *= 1 + rng.gauss(0, 0.02)
        closes.append(round(price, 2))
    return closes
