"""Back-adjusted prices (MarketLab spec §4.3): raw bars are what traded; adjusted bars remove the jumps
that splits and dividends cause, so a backtest does not mistake them for moves."""

from __future__ import annotations

from datetime import date

from marketlab.models import Bar, CorporateAction


def adjusted_bars(bars: list[Bar], actions: list[CorporateAction], as_of: date) -> list[Bar]:
    """Back-adjust `bars` for the `actions` whose ex-date is on or before `as_of`."""
    raise NotImplementedError
