"""Prices for one run: the daily history plus the live minute bars, served without leaking the future.

A bar becomes visible only once its `end` has passed, and a quote is built from the last visible
bar, so nothing a bot can read was unknowable at that virtual time (MarketLab spec §2, principle 2).
"""

from __future__ import annotations

import bisect
from datetime import date, datetime, timedelta
from decimal import ROUND_CEILING, ROUND_FLOOR, Decimal
from zoneinfo import ZoneInfo

from marketlab.adjust import adjusted_bars
from marketlab.generator import cached_history, corporate_actions, live_segment
from marketlab.instruments import load_instruments, load_venues
from marketlab.models import Bar, CorporateAction
from marketlab.sessions import session_bounds, venue_state

_EDGE_MINUTES = 15
_EDGE_WIDENING = 3


class MarketData:
    """The live segment starts at midnight UTC of the scenario's first day, so the hours before the
    scenario start already have bars a bot can read."""

    def __init__(self, seed: int, start: datetime, end: datetime) -> None:
        self.seed = seed
        self.live_start = start.replace(hour=0, minute=0, second=0, microsecond=0)
        minutes = int((end - self.live_start).total_seconds() // 60) + 60
        self.daily = cached_history(seed)
        self.actions = corporate_actions(seed, self.daily)
        self.minute = live_segment(seed, self.live_start, minutes, history=self.daily)
        self._minute_ends = {s: [b.end for b in bars] for s, bars in self.minute.items()}
        self._adjusted: dict[tuple[str, str, date], list[Bar]] = {}

    def actions_until(self, symbol: str, now: datetime) -> list[CorporateAction]:
        """The symbol's corporate actions whose ex-date has arrived."""
        return [a for a in self.actions.get(symbol, []) if a.ex_date <= now.date()]

    def last_bar(self, symbol: str, now: datetime) -> Bar:
        ends = self._minute_ends[symbol]
        n = bisect.bisect_right(ends, now)
        if n:
            return self.minute[symbol][n - 1]
        return self.daily[symbol][-1]

    def quote(self, symbol: str, now: datetime) -> dict:
        instrument = load_instruments()[symbol]
        bar = self.last_bar(symbol, now)
        half = Decimal(str(instrument.base_spread_bps)) / Decimal(20000) * self._widening(symbol, now)
        tick = instrument.tick
        bid = (bar.close * (1 - half)).quantize(tick, rounding=ROUND_FLOOR)
        ask = (bar.close * (1 + half)).quantize(tick, rounding=ROUND_CEILING)
        if ask - bid < tick:
            ask = bid + tick
        return {"symbol": symbol, "bid": bid, "ask": ask, "last": bar.close, "bid_size": 500, "ask_size": 500, "ts": bar.end}

    def _widening(self, symbol: str, now: datetime) -> Decimal:
        """Spreads widen to 3x in a session's first and last 15 minutes (slice spec, assumptions)."""
        venue = load_venues().get(load_instruments()[symbol].venue or "")
        if venue is None or venue.always_open or not venue_state(venue, now).open:
            return Decimal(1)
        opens, closes = session_bounds(venue, now.astimezone(ZoneInfo(venue.tz)).date())
        edge = timedelta(minutes=_EDGE_MINUTES)
        return Decimal(_EDGE_WIDENING) if now - opens < edge or closes - now <= edge else Decimal(1)

    def mid(self, symbol: str, now: datetime) -> Decimal:
        q = self.quote(symbol, now)
        return (q["bid"] + q["ask"]) / 2

    def bars(
        self, symbol: str, tf: str, now: datetime, start: datetime | None, until: datetime | None, adjusted: bool = False
    ) -> list[Bar]:
        """Completed bars up to `now`. Adjusted bars apply only the corporate actions that have happened."""
        source = self.minute[symbol] if tf == "1m" else self.daily[symbol]
        if adjusted:
            key = (symbol, tf, now.date())
            if key not in self._adjusted:
                self._adjusted[key] = adjusted_bars(source, self.actions.get(symbol, []), now.date())
            source = self._adjusted[key]
        limit = min(now, until) if until else now
        return [b for b in source if b.end <= limit and (start is None or b.ts >= start)]

    def completed_minutes(self, symbol: str, after: datetime, now: datetime) -> list[Bar]:
        """Minute bars that completed in (after, now], oldest first: what the matcher has not yet seen."""
        ends = self._minute_ends[symbol]
        lo, hi = bisect.bisect_right(ends, after), bisect.bisect_right(ends, now)
        return self.minute[symbol][lo:hi]
