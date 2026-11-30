"""What a backtest may read: daily history up to the day before the live segment (principle 2)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, datetime

from marketlab.models import Bar, CorporateAction


@dataclass(frozen=True)
class Dataset:
    """Raw daily bars by symbol (including EURUSD.ML), corporate actions by symbol, the symbols listed
    at the cutoff, and the last day a backtest may use."""

    bars: Mapping[str, list[Bar]]
    actions: Mapping[str, list[CorporateAction]]
    listed_now: frozenset[str]
    last_day: date


def course_dataset(seed: int, cutoff: datetime) -> Dataset:
    """The generated market for `seed`, cut off before `cutoff` (the start of the live segment)."""
    raise NotImplementedError
