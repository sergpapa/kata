"""The fictional venues and instruments of MarketLab (MarketLab spec §4.2, ADR 0032)."""

from __future__ import annotations

from marketlab.models import Instrument, Venue


def load_venues() -> dict[str, Venue]:
    """Return every venue by code: EUAX, EUXE, USNY and CRYP."""
    raise NotImplementedError


def load_instruments() -> dict[str, Instrument]:
    """Return the 10 tradable instruments plus the EURUSD.ML rate, by symbol."""
    raise NotImplementedError
