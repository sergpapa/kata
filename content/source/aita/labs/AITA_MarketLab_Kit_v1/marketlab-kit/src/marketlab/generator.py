"""Seeded synthetic market data (ADR 0032, MarketLab spec §4).

Everything here is a pure function of the seed, so every learner sees the same market and every
grading run can be replayed. Returns follow GARCH(1,1) volatility with Student-t shocks: that pairing
is the simplest model that gives both fat tails and volatility clustering, the two properties that
make naive backtests and naive position sizing fail (MarketLab spec §4.3).
"""

from __future__ import annotations

import hashlib
import math
import random
from datetime import UTC, date, datetime, timedelta
from decimal import ROUND_HALF_EVEN, Decimal

from marketlab.instruments import load_instruments, load_venues
from dataclasses import dataclass

from marketlab.models import Bar, CorporateAction, Instrument
from marketlab.sessions import is_trading_day, session_bounds, venue_state

HISTORY_START = date(2021, 1, 4)
HISTORY_END = date(2025, 12, 31)

GARCH_ALPHA = 0.08
GARCH_BETA = 0.90
T_DEGREES = 4
MARKET_ANNUAL_VOL = 0.15


def symbol_seed(seed: int, symbol: str) -> int:
    """A per-symbol seed from a stable hash (never Python's randomised `hash()`)."""
    digest = hashlib.sha256(f"{seed}:{symbol}".encode()).digest()
    return int.from_bytes(digest[:8], "big")


def _student_t(rng: random.Random) -> float:
    """A Student-t draw with T_DEGREES degrees of freedom, scaled to unit variance."""
    chi2 = sum(rng.gauss(0, 1) ** 2 for _ in range(T_DEGREES))
    return rng.gauss(0, 1) / math.sqrt(chi2 / T_DEGREES) * math.sqrt((T_DEGREES - 2) / T_DEGREES)


class _Garch:
    """GARCH(1,1) shocks whose long-run variance equals `target_var` per step."""

    def __init__(self, rng: random.Random, target_var: float) -> None:
        self.rng = rng
        self.omega = target_var * (1 - GARCH_ALPHA - GARCH_BETA)
        self.var = target_var
        self.last = 0.0

    def next(self) -> float:
        self.var = self.omega + GARCH_ALPHA * self.last**2 + GARCH_BETA * self.var
        self.last = math.sqrt(self.var) * _student_t(self.rng)
        return self.last


def _q(value: float, tick: Decimal) -> Decimal:
    price = Decimal(value).quantize(tick, rounding=ROUND_HALF_EVEN)
    return max(price, tick)


def _bar(ts, end, o: float, c: float, wick: float, volume: int, tick: Decimal) -> Bar:
    op, cl = _q(o, tick), _q(c, tick)
    high = max(_q(max(o, c) * math.exp(wick), tick), op, cl)
    low = min(_q(min(o, c) * math.exp(-wick), tick), op, cl)
    return Bar(ts, end, op, high, low, cl, volume)


def _daily_var(instrument: Instrument) -> float:
    return instrument.annual_vol**2 / 252


def _market_factor(seed: int) -> dict[date, float]:
    rng = random.Random(symbol_seed(seed, "__market__"))
    garch = _Garch(rng, MARKET_ANNUAL_VOL**2 / 252)
    day, factor = HISTORY_START, {}
    while day <= HISTORY_END:
        factor[day] = garch.next()
        day += timedelta(days=1)
    return factor


def _daily_bars(seed: int, instrument: Instrument, market: dict[date, float]) -> list[Bar]:
    rng = random.Random(symbol_seed(seed, instrument.symbol))
    idio_var = max(_daily_var(instrument) - instrument.beta**2 * MARKET_ANNUAL_VOL**2 / 252, 1e-8)
    garch = _Garch(rng, idio_var)
    venue = load_venues().get(instrument.venue or "")
    sigma = math.sqrt(_daily_var(instrument))
    close, bars, day = float(instrument.start_price), [], HISTORY_START
    while day <= HISTORY_END:
        trades = venue is None or is_trading_day(venue, day)
        if venue is not None and venue.always_open:
            ts, end = datetime.combine(day, datetime.min.time(), UTC), datetime.combine(day + timedelta(days=1), datetime.min.time(), UTC)
        elif venue is None:
            ts, end = datetime.combine(day, datetime.min.time(), UTC), datetime.combine(day + timedelta(days=1), datetime.min.time(), UTC)
            trades = day.weekday() < 5
        else:
            ts, end = session_bounds(venue, day) if trades else (None, None)
        if trades:
            r = instrument.beta * market[day] + garch.next()
            gap = 0.3 * r if venue is not None and not venue.always_open else 0.0
            open_ = close * math.exp(gap)
            new_close = close * math.exp(r)
            wick = abs(rng.gauss(0, 1)) * sigma * 0.5
            volume = int(100_000 * (1 + abs(r) / sigma) * rng.uniform(0.7, 1.3))
            bars.append(_bar(ts, end, open_, new_close, wick, volume, instrument.tick))
            close = float(bars[-1].close)
        day += timedelta(days=1)
    return bars


def daily_history(seed: int) -> dict[str, list[Bar]]:
    """Daily bars from HISTORY_START to HISTORY_END for every instrument, on its venue's trading days."""
    market = _market_factor(seed)
    return {symbol: _daily_bars(seed, instrument, market) for symbol, instrument in load_instruments().items()}


def _minutes_per_session(instrument: Instrument) -> float:
    venue = load_venues().get(instrument.venue or "")
    if venue is None or venue.always_open:
        return 1440.0
    opens, closes = session_bounds(venue, HISTORY_END)
    return (closes - opens).total_seconds() / 60


def live_segment(
    seed: int, start: datetime, minutes: int, history: dict[str, list[Bar]] | None = None
) -> dict[str, list[Bar]]:
    """One-minute bars from `start` for `minutes`, continuing from the end of the daily history.

    Stocks have bars only for minutes their venue is open; crypto and FX have a bar every minute.
    Pass `history` (the same seed's daily_history) to avoid generating it twice.
    """
    history = history or daily_history(seed)
    segment: dict[str, list[Bar]] = {}
    for symbol, instrument in load_instruments().items():
        rng = random.Random(symbol_seed(seed, f"{symbol}@{start.isoformat()}"))
        venue = load_venues().get(instrument.venue or "")
        per_session = _minutes_per_session(instrument)
        garch = _Garch(rng, _daily_var(instrument) / per_session)
        sigma_min = math.sqrt(_daily_var(instrument) / per_session)
        close = float(history[symbol][-1].close)
        bars, was_open = [], True
        for n in range(minutes):
            ts = start + timedelta(minutes=n)
            is_open = venue is None or venue_state(venue, ts).open
            if not is_open:
                was_open = False
                continue
            gap = 0.0
            if not was_open:
                gap = _student_t(rng) * math.sqrt(_daily_var(instrument)) * 0.5
                was_open = True
            open_ = close * math.exp(gap)
            new_close = open_ * math.exp(garch.next())
            wick = abs(rng.gauss(0, 1)) * sigma_min * 0.5
            volume = int(1_000 * rng.uniform(0.5, 1.5))
            bars.append(_bar(ts, ts + timedelta(minutes=1), open_, new_close, wick, volume, instrument.tick))
            close = float(bars[-1].close)
        segment[symbol] = bars
    return segment


@dataclass(frozen=True)
class Regime:
    """One market regime: `kind` is trending, ranging or crisis; `end` is exclusive."""

    start: date
    end: date
    kind: str


def regimes(seed: int) -> list[Regime]:
    """The market factor's regimes over the history, in a fixed order with seeded boundaries."""
    raise NotImplementedError


def corporate_actions(seed: int, history: dict[str, list[Bar]] | None = None) -> dict[str, list[CorporateAction]]:
    """Every split and dividend in the history, by symbol, oldest first."""
    raise NotImplementedError
