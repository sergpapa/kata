"""The fictional venues and instruments of MarketLab (MarketLab spec §4.2, ADR 0032).

The venues' session times are modelled on real exchanges but are not a claim about them; their
holidays are a fictional calendar, deliberately different between the EU and US venues. Lessons
point here when they talk about fees, spreads or trading rules.
"""

from __future__ import annotations

from datetime import date, time
from decimal import Decimal
from functools import cache

from marketlab.models import Instrument, Venue

_EU_HOLIDAYS_2021_2026 = [
    (1, 1), (1, 6), (3, 25), (5, 1), (8, 15), (10, 28), (12, 24), (12, 25), (12, 26),
]
_DE_HOLIDAYS = [(1, 1), (5, 1), (10, 3), (12, 24), (12, 25), (12, 26), (12, 31)]
_US_HOLIDAYS = [(1, 1), (1, 19), (2, 16), (5, 25), (6, 19), (7, 3), (9, 7), (11, 26), (12, 25)]


def _calendar(days: list[tuple[int, int]]) -> frozenset[date]:
    return frozenset(date(year, month, day) for year in range(2021, 2028) for month, day in days)


@cache
def load_venues() -> dict[str, Venue]:
    """Return every venue by code: EUAX, EUXE, USNY and CRYP."""
    return {
        "EUAX": Venue("EUAX", "Europe/Athens", time(10, 0), time(17, 20), holidays=_calendar(_EU_HOLIDAYS_2021_2026)),
        "EUXE": Venue("EUXE", "Europe/Berlin", time(9, 0), time(17, 30), holidays=_calendar(_DE_HOLIDAYS)),
        "USNY": Venue("USNY", "America/New_York", time(9, 30), time(16, 0), holidays=_calendar(_US_HOLIDAYS)),
        "CRYP": Venue("CRYP", "UTC", time(0, 0), time(0, 0), always_open=True),
    }


def _stock(
    symbol: str, kind: str, venue: str, currency: str, price: str, vol: float, beta: float, spread: float, delisted_on: date | None = None
) -> Instrument:
    return Instrument(symbol, kind, venue, currency, Decimal("0.01"), Decimal("1"), Decimal(price), vol, beta, spread, delisted_on=delisted_on)


@cache
def load_instruments() -> dict[str, Instrument]:
    """Return the 10 tradable instruments plus the EURUSD.ML rate, by symbol."""
    crypto = dict(tick=Decimal("0.01"), lot=Decimal("0.0001"))
    instruments = [
        _stock("AEGS.ML", "stock", "EUAX", "EUR", "12.40", 0.32, 1.1, 8.0),
        _stock("HELP.ML", "stock", "EUAX", "EUR", "4.10", 0.18, 0.6, 10.0),
        _stock("RHNM.ML", "stock", "EUXE", "EUR", "86.00", 0.27, 1.0, 5.0),
        _stock("EUX6.ML", "etf", "EUXE", "EUR", "45.00", 0.16, 1.0, 3.0),
        _stock("NWRB.ML", "stock", "USNY", "USD", "58.00", 0.48, 1.4, 6.0),
        _stock("CSKT.ML", "stock", "USNY", "USD", "23.50", 0.30, 0.9, 7.0, delisted_on=date(2024, 3, 14)),
        _stock("GLDN.ML", "stock", "USNY", "USD", "17.80", 0.40, 0.7, 9.0, delisted_on=date(2022, 9, 15)),
        _stock("USX5.ML", "etf", "USNY", "USD", "410.00", 0.17, 1.0, 1.5),
        Instrument("BTX-USD.ML", "crypto", "CRYP", "USD", start_price=Decimal("30000"), annual_vol=0.65, beta=0.3, base_spread_bps=4.0, **crypto),
        Instrument("ETX-USD.ML", "crypto", "CRYP", "USD", start_price=Decimal("2000"), annual_vol=0.75, beta=0.3, base_spread_bps=5.0, **crypto),
        Instrument(
            "EURUSD.ML", "fx", None, "USD", Decimal("0.0001"), Decimal("1"), Decimal("1.1000"), 0.07, 0.0, 1.0, tradable=False
        ),
    ]
    return {i.symbol: i for i in instruments}


# Fee table (slice spec, assumptions): taker and maker rates as fractions of notional, plus a fixed
# per-order commission in the instrument's currency.
FEES: dict[str, dict[str, Decimal]] = {
    "EUAX": {"taker": Decimal("0.001"), "maker": Decimal("0.0005"), "commission": Decimal("0")},
    "EUXE": {"taker": Decimal("0.001"), "maker": Decimal("0.0005"), "commission": Decimal("0")},
    "USNY": {"taker": Decimal("0.0002"), "maker": Decimal("0.0002"), "commission": Decimal("1.00")},
    "CRYP": {"taker": Decimal("0.002"), "maker": Decimal("0.001"), "commission": Decimal("0")},
}
FX_CONVERSION_FEE = Decimal("0.0025")

# Corporate actions (MarketLab spec §4.3), fixed so lessons can name the dates. A split is new shares
# per old share; a dividend is a share of the previous raw close, paid in the instrument's currency.
SPLITS: dict[str, tuple[date, Decimal]] = {"RHNM.ML": (date(2024, 6, 3), Decimal(2))}
DIVIDENDS: dict[str, tuple[date, Decimal]] = {"AEGS.ML": (date(2023, 5, 15), Decimal("0.04"))}
# A delisted name collapses before it goes (calendar days before its delisting, total fall), so the
# survivorship bias a backtest can commit is large enough to see (T13).
DISTRESS: dict[str, tuple[int, float]] = {"GLDN.ML": (150, 0.92), "CSKT.ML": (300, 0.85)}
STARTING_CASH_EUR = Decimal("10000")
