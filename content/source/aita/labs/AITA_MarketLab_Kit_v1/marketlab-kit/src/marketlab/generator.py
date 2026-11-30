"""Seeded synthetic market data (ADR 0032, MarketLab spec §4).

Everything here is a pure function of the seed, so every learner sees the same market and every
grading run can be replayed. Returns follow GARCH(1,1) volatility with Student-t shocks: that pairing
is the simplest model that gives both fat tails and volatility clustering, the two properties that
make naive backtests and naive position sizing fail (MarketLab spec §4.3). On top of that sit the
features that make backtests lie: regimes, a split, a dividend and two delistings.
"""

from __future__ import annotations

import math
import random
from datetime import UTC, date, datetime, timedelta
from decimal import ROUND_HALF_EVEN, Decimal
from functools import lru_cache

from marketlab.instruments import DISTRESS, DIVIDENDS, SPLITS, load_instruments, load_venues
from marketlab.models import Bar, CorporateAction, Instrument
from marketlab.regimes import HISTORY_END, HISTORY_START, Regime, regimes, symbol_seed
from marketlab.sessions import is_trading_day, session_bounds, venue_state

__all__ = [
    "HISTORY_END", "HISTORY_START", "Regime", "cached_history", "corporate_actions", "daily_history", "live_segment",
    "regimes", "symbol_seed",
]

GARCH_ALPHA = 0.08
GARCH_BETA = 0.90
T_DEGREES = 4
MARKET_ANNUAL_VOL = 0.15

# Regime behaviour of the market factor, per calendar day.
TREND_DRIFT = 0.35 / 252
RANGE_PULLBACK = math.log(0.88)  # a range settles 12% below where the trend left off
RANGE_REVERSION = 0.06
RANGE_CALM = 0.8  # a range's shocks are this share of the GARCH shock
CRISIS_FALL = math.log(0.6)
CRISIS_VOL = 3.0  # a crisis adds shocks of this many long-run daily volatilities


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
    """One log return per calendar day. Trends drift up; ranges are calmer and revert towards a level
    below where the trend left off; a crisis falls hard and adds its own shocks on top of GARCH's.

    The crisis shocks come from a separate stream and do not feed the GARCH variance, so a crisis is
    reliably violent whatever volatility it inherits, without making GARCH explode."""
    rng = random.Random(symbol_seed(seed, "__market__"))
    crisis_rng = random.Random(symbol_seed(seed, "__crisis__"))
    garch = _Garch(rng, MARKET_ANNUAL_VOL**2 / 252)
    daily_sd = MARKET_ANNUAL_VOL / math.sqrt(252)
    factor: dict[date, float] = {}
    level = 0.0
    for period in regimes(seed):
        anchor, days = level + RANGE_PULLBACK, (period.end - period.start).days
        day = period.start
        while day < period.end:
            shock = garch.next()
            if period.kind == "trending":
                move = TREND_DRIFT + shock
            elif period.kind == "ranging":
                move = -RANGE_REVERSION * (level - anchor) + RANGE_CALM * shock
            else:
                move = CRISIS_FALL / days + shock + CRISIS_VOL * daily_sd * _student_t(crisis_rng)
            factor[day] = move
            level += move
            day += timedelta(days=1)
    return factor


CRASH_DAYS = 3


def _distress(seed: int, instrument: Instrument) -> tuple[date, float, dict[date, float]]:
    """The collapse before a delisting: (start, per-trading-day drift, crash day -> jump).

    Half the fall is a steady drift and half comes on a few seeded crash days, the way a failing
    company's news arrives. The crash days feed the GARCH variance, so turbulence follows each one.
    """
    if instrument.delisted_on is None or instrument.symbol not in DISTRESS:
        return date.max, 0.0, {}
    days, fall = DISTRESS[instrument.symbol]
    venue = load_venues()[instrument.venue]
    start = instrument.delisted_on - timedelta(days=days)
    trading = [d for d in (start + timedelta(days=n) for n in range(days)) if is_trading_day(venue, d)]
    half = math.log(1 - fall) / 2
    crashes = random.Random(symbol_seed(seed, f"{instrument.symbol}#distress")).sample(trading, CRASH_DAYS)
    return start, half / len(trading), {d: half / CRASH_DAYS for d in crashes}


def _bounds(venue, day: date) -> tuple[datetime, datetime] | None:
    """The bar's start and end, or None when the venue does not trade that day."""
    if venue is None:
        if day.weekday() >= 5:
            return None
    elif not venue.always_open:
        return session_bounds(venue, day) if is_trading_day(venue, day) else None
    midnight = datetime.combine(day, datetime.min.time(), UTC)
    return midnight, midnight + timedelta(days=1)


def _daily_bars(seed: int, instrument: Instrument, market: dict[date, float]) -> list[Bar]:
    rng = random.Random(symbol_seed(seed, instrument.symbol))
    idio_var = max(_daily_var(instrument) - instrument.beta**2 * MARKET_ANNUAL_VOL**2 / 252, 1e-8)
    garch = _Garch(rng, idio_var)
    venue = load_venues().get(instrument.venue or "")
    gaps = venue is not None and not venue.always_open
    sigma = math.sqrt(_daily_var(instrument))
    split, dividend = SPLITS.get(instrument.symbol), DIVIDENDS.get(instrument.symbol)
    distress_start, distress_drift, crashes = _distress(seed, instrument)
    last_day = min(HISTORY_END, instrument.delisted_on - timedelta(days=1)) if instrument.delisted_on else HISTORY_END
    close, bars, day = float(instrument.start_price), [], HISTORY_START
    while day <= last_day:
        bounds = _bounds(venue, day)
        if bounds is not None:
            if split is not None and day == split[0]:
                close /= float(split[1])
            if dividend is not None and day == dividend[0]:
                close -= float(dividend_amount(bars[-1].close, dividend[1]))
            r = instrument.beta * market[day] + garch.next()
            if day >= distress_start:
                r += distress_drift + crashes.get(day, 0.0)
                garch.last += crashes.get(day, 0.0)
            open_ = close * math.exp(0.3 * r if gaps else 0.0)
            wick = abs(rng.gauss(0, 1)) * sigma * 0.5
            volume = int(100_000 * (1 + abs(r) / sigma) * rng.uniform(0.7, 1.3))
            bars.append(_bar(*bounds, open_, close * math.exp(r), wick, volume, instrument.tick))
            close = float(bars[-1].close)
        day += timedelta(days=1)
    return bars


def dividend_amount(previous_close: Decimal, dividend_yield: Decimal) -> Decimal:
    """The cash dividend: a share of the previous raw close, to the cent."""
    return (previous_close * dividend_yield).quantize(Decimal("0.01"), rounding=ROUND_HALF_EVEN)


def daily_history(seed: int) -> dict[str, list[Bar]]:
    """Raw daily bars from HISTORY_START to HISTORY_END (or the delisting) on each venue's trading days."""
    market = _market_factor(seed)
    return {symbol: _daily_bars(seed, instrument, market) for symbol, instrument in load_instruments().items()}


@lru_cache(maxsize=4)
def cached_history(seed: int) -> dict[str, list[Bar]]:
    """`daily_history`, generated once per seed per process. Callers must not modify the lists."""
    return daily_history(seed)


def corporate_actions(seed: int, history_bars: dict[str, list[Bar]] | None = None) -> dict[str, list[CorporateAction]]:
    """Every split and dividend in the history, by symbol, oldest first. Symbols without one map to []."""
    bars = history_bars or cached_history(seed)
    instruments = load_instruments()
    actions: dict[str, list[CorporateAction]] = {symbol: [] for symbol in instruments}
    for symbol, (ex_date, ratio) in SPLITS.items():
        actions[symbol].append(CorporateAction(symbol, "split", ex_date, ratio=ratio))
    for symbol, (ex_date, dividend_yield) in DIVIDENDS.items():
        previous = [b for b in bars[symbol] if b.ts.date() < ex_date][-1]
        amount = dividend_amount(previous.close, dividend_yield)
        actions[symbol].append(CorporateAction(symbol, "dividend", ex_date, amount=amount, currency=instruments[symbol].currency))
    for symbol in actions:
        actions[symbol].sort(key=lambda a: a.ex_date)
    return actions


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
    Instruments delisted by `start` have none. Pass `history` (the same seed's daily_history) to
    avoid generating it twice.
    """
    history = history or cached_history(seed)
    segment: dict[str, list[Bar]] = {}
    for symbol, instrument in load_instruments().items():
        if instrument.delisted_on is not None and instrument.delisted_on <= start.date():
            segment[symbol] = []
            continue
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
