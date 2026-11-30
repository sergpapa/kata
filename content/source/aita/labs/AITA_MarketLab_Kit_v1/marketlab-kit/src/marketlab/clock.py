"""MarketLab's virtual clock (MarketLab spec §5)."""

from __future__ import annotations

import time
from collections.abc import Callable
from datetime import datetime


class VirtualClock:
    """Virtual time that is either advanced by hand (manual) or paced against the wall clock.

    Paced mode maps `pacing_s_per_vmin` wall seconds to one virtual minute, so a scenario that spans
    a trading session plays out in a few wall-clock minutes. The clock is paused until `start()`.
    """

    def __init__(
        self,
        start: datetime,
        pacing_s_per_vmin: float | None,
        wall: Callable[[], float] = time.monotonic,
    ) -> None:
        raise NotImplementedError

    @property
    def running(self) -> bool:
        raise NotImplementedError

    def start(self) -> None:
        raise NotImplementedError

    def now(self) -> datetime:
        raise NotImplementedError

    def advance(self, minutes: float) -> None:
        """Move a manual clock forward. A paced clock refuses, because the wall clock drives it."""
        raise NotImplementedError
