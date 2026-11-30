"""Venue sessions, computed in each venue's own time zone (the venue clock is the one that matters)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from marketlab.models import Venue


@dataclass(frozen=True)
class SessionState:
    open: bool
    next_open: datetime | None
    next_close: datetime | None


def venue_state(venue: Venue, at: datetime) -> SessionState:
    """Whether `venue` is open at the aware datetime `at`, and its next open and close (UTC)."""
    raise NotImplementedError
