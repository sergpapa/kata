"""Hand-made daily data for backtest tests.

The symbols are real, so each keeps its venue, currency, lot and costs. The prices are made up, so
every expected fill can be worked out by hand. Days are consecutive calendar days from START.
"""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal

from marketlab.backtest import Dataset
from marketlab.models import Bar

START = date(2022, 1, 3)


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
