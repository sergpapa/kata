"""Back-adjusted prices (MarketLab spec §4.3): raw bars are what traded; adjusted bars remove the jumps
that splits and dividends cause, so a backtest does not mistake them for moves."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from marketlab.models import Bar, CorporateAction

_ADJUSTED_TICK = Decimal("0.0001")


def _price_factor(action: CorporateAction, bars: list[Bar]) -> Decimal:
    if action.kind == "split":
        return 1 / action.ratio
    previous = [b for b in bars if b.ts.date() < action.ex_date]
    if not previous:
        return Decimal(1)
    return 1 - action.amount / previous[-1].close


def adjusted_bars(bars: list[Bar], actions: list[CorporateAction], as_of: date) -> list[Bar]:
    """Back-adjust `bars` for the `actions` whose ex-date is on or before `as_of`.

    Every bar before an ex-date is scaled: by 1/ratio for a split (volume by the ratio), by
    1 - dividend / previous raw close for a dividend. Bars from the ex-date on are what traded and
    stay as they are. Actions after `as_of` have not happened yet, so they change nothing.
    """
    applied = sorted((a for a in actions if a.ex_date <= as_of), key=lambda a: a.ex_date)
    if not applied:
        return list(bars)
    factors = [(a.ex_date, _price_factor(a, bars), a.ratio if a.kind == "split" else Decimal(1)) for a in applied]
    adjusted = []
    for bar in bars:
        price, volume = Decimal(1), Decimal(1)
        for ex_date, price_factor, volume_factor in factors:
            if bar.ts.date() < ex_date:
                price *= price_factor
                volume *= volume_factor
        if price == 1 and volume == 1:
            adjusted.append(bar)
            continue
        o, h, lo, c = (
            (p * price).quantize(_ADJUSTED_TICK) for p in (bar.open, bar.high, bar.low, bar.close)
        )
        adjusted.append(Bar(bar.ts, bar.end, o, h, lo, c, int(bar.volume * volume)))
    return adjusted
