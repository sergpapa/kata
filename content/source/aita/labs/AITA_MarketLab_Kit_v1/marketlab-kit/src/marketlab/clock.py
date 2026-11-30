"""MarketLab's virtual clock (MarketLab spec §5)."""

from __future__ import annotations

import time
from collections.abc import Callable
from datetime import datetime, timedelta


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
        if pacing_s_per_vmin is not None and pacing_s_per_vmin <= 0:
            raise ValueError("pacing must be positive")
        self._start = start
        self._pacing = pacing_s_per_vmin
        self._wall = wall
        self._wall_started: float | None = None
        self._manual_offset = timedelta(0)

    @property
    def manual(self) -> bool:
        return self._pacing is None

    @property
    def running(self) -> bool:
        return self._wall_started is not None

    def start(self) -> None:
        if self._wall_started is None:
            self._wall_started = self._wall()

    def now(self) -> datetime:
        if self.manual or self._wall_started is None:
            return self._start + self._manual_offset
        elapsed_vmin = (self._wall() - self._wall_started) / self._pacing
        return self._start + timedelta(minutes=elapsed_vmin)

    def advance(self, minutes: float) -> None:
        """Move a manual clock forward. A paced clock refuses, because the wall clock drives it."""
        if not self.manual:
            raise RuntimeError("a paced clock cannot be advanced by hand")
        if minutes < 0:
            raise ValueError("time only moves forward")
        self._manual_offset += timedelta(minutes=minutes)
