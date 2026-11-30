"""Market regimes (MarketLab spec §4.3): trending, ranging and crisis stretches at seeded dates.

The order is fixed and only the boundaries are seeded, so every seed has a trend followed by a range.
That pairing is the stretch where a trend rule looks brilliant in-sample and fails out-of-sample
(T13, T14), and it must exist in whatever market the course release ships.
"""

from __future__ import annotations

import hashlib
import random
from dataclasses import dataclass
from datetime import date, timedelta

HISTORY_START = date(2021, 1, 4)
HISTORY_END = date(2025, 12, 31)

ORDER = ("trending", "ranging", "crisis", "trending", "ranging", "trending")
# Calendar-day bounds for every period but the last, which runs to the end of the history.
_LENGTHS = ((250, 400), (200, 320), (45, 90), (220, 360), (180, 300))


def symbol_seed(seed: int, symbol: str) -> int:
    """A per-symbol seed from a stable hash (never Python's randomised `hash()`)."""
    digest = hashlib.sha256(f"{seed}:{symbol}".encode()).digest()
    return int.from_bytes(digest[:8], "big")


@dataclass(frozen=True)
class Regime:
    """One market regime: `kind` is trending, ranging or crisis; `end` is exclusive."""

    start: date
    end: date
    kind: str


def regimes(seed: int) -> list[Regime]:
    """The market factor's regimes over the history, in a fixed order with seeded boundaries."""
    rng = random.Random(symbol_seed(seed, "__regimes__"))
    periods, start = [], HISTORY_START
    for kind, (shortest, longest) in zip(ORDER, _LENGTHS):
        end = start + timedelta(days=rng.randint(shortest, longest))
        periods.append(Regime(start, end, kind))
        start = end
    periods.append(Regime(start, HISTORY_END + timedelta(days=1), ORDER[-1]))
    return periods
