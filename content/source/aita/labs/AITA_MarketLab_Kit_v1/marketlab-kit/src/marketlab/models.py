"""Plain data shapes shared by the generator, the engine and the API.

Money and prices are Decimal inside MarketLab so that fees and cash never drift; the API serialises
them as JSON numbers (v1).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, time
from decimal import Decimal


@dataclass(frozen=True)
class Venue:
    code: str
    tz: str
    open: time
    close: time
    always_open: bool = False
    holidays: frozenset[date] = field(default_factory=frozenset)


@dataclass(frozen=True)
class Instrument:
    symbol: str
    kind: str
    venue: str | None
    currency: str
    tick: Decimal
    lot: Decimal
    start_price: Decimal
    annual_vol: float
    beta: float
    base_spread_bps: float
    tradable: bool = True
    delisted_on: date | None = None


@dataclass(frozen=True)
class CorporateAction:
    """A split (`ratio` new shares per old share) or a cash dividend (`amount` per share), effective
    from the start of `ex_date`. Raw bars change on that day; adjusted bars change every earlier day."""

    symbol: str
    kind: str
    ex_date: date
    ratio: Decimal | None = None
    amount: Decimal | None = None
    currency: str | None = None


@dataclass(frozen=True)
class Bar:
    """One bar. `ts` is its start; `end` is when it became complete and therefore visible."""

    ts: datetime
    end: datetime
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal
    volume: int
