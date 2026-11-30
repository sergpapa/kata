"""What a backtest may read: daily history up to the day before the live segment (principle 2)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from functools import lru_cache

from marketlab.generator import HISTORY_END, cached_history, corporate_actions
from marketlab.instruments import load_instruments
from marketlab.models import Bar, CorporateAction


@dataclass(frozen=True)
class Dataset:
    """Raw daily bars by symbol (including EURUSD.ML), corporate actions by symbol, the symbols listed
    at the cutoff, and the last day a backtest may use."""

    bars: Mapping[str, list[Bar]]
    actions: Mapping[str, list[CorporateAction]]
    listed_now: frozenset[str]
    last_day: date


@lru_cache(maxsize=8)
def course_dataset(seed: int, cutoff: datetime) -> Dataset:
    """The generated market for `seed`, cut off before `cutoff` (the start of the live segment).

    Nothing dated on or after the cutoff's day survives: not a bar, not a corporate action, and not
    a delisting, so a backtest cannot learn what has not happened yet.
    """
    last_day = min(HISTORY_END, cutoff.date() - timedelta(days=1))
    history = cached_history(seed)
    bars = {symbol: [b for b in series if b.ts.date() <= last_day] for symbol, series in history.items()}
    actions = {
        symbol: [a for a in found if a.ex_date <= last_day]
        for symbol, found in corporate_actions(seed, history).items()
    }
    listed = frozenset(
        symbol for symbol, i in load_instruments().items()
        if i.tradable and (i.delisted_on is None or i.delisted_on > cutoff.date())
    )
    return Dataset(bars, actions, listed, last_day)
