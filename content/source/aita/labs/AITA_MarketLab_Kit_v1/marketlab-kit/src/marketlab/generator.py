"""Seeded synthetic market data (ADR 0032, MarketLab spec §4).

Everything here is a pure function of the seed, so every learner sees the same market and every
grading run can be replayed.
"""

from __future__ import annotations

from datetime import date, datetime

from marketlab.models import Bar

HISTORY_START = date(2021, 1, 4)
HISTORY_END = date(2025, 12, 31)


def symbol_seed(seed: int, symbol: str) -> int:
    """A per-symbol seed from a stable hash (never Python's randomised `hash()`)."""
    raise NotImplementedError


def daily_history(seed: int) -> dict[str, list[Bar]]:
    """Daily bars from HISTORY_START to HISTORY_END for every instrument, on its venue's trading days."""
    raise NotImplementedError


def live_segment(seed: int, start: datetime, minutes: int) -> dict[str, list[Bar]]:
    """One-minute bars from `start` for `minutes`, continuing from the end of the daily history.

    Stocks have bars only for minutes their venue is open; crypto and FX have a bar every minute.
    """
    raise NotImplementedError
