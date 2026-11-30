"""Venue sessions, computed in each venue's own time zone (the venue clock is the one that matters)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

from marketlab.models import Venue


@dataclass(frozen=True)
class SessionState:
    open: bool
    next_open: datetime | None
    next_close: datetime | None


def is_trading_day(venue: Venue, day: date) -> bool:
    return venue.always_open or (day.weekday() < 5 and day not in venue.holidays)


def session_bounds(venue: Venue, day: date) -> tuple[datetime, datetime]:
    """The open and close of `day` in UTC, using the venue's local wall times."""
    tz = ZoneInfo(venue.tz)
    opens = datetime.combine(day, venue.open, tzinfo=tz).astimezone(UTC)
    closes = datetime.combine(day, venue.close, tzinfo=tz).astimezone(UTC)
    return opens, closes


def venue_state(venue: Venue, at: datetime) -> SessionState:
    """Whether `venue` is open at the aware datetime `at`, and its next open and close (UTC).

    A session includes its opening minute and excludes its closing one.
    """
    if venue.always_open:
        return SessionState(True, None, None)
    local_day = at.astimezone(ZoneInfo(venue.tz)).date()
    if is_trading_day(venue, local_day):
        opens, closes = session_bounds(venue, local_day)
        if opens <= at < closes:
            return SessionState(True, None, closes)
        if at < opens:
            return SessionState(False, opens, closes)
    day = local_day + timedelta(days=1)
    while not is_trading_day(venue, day):
        day += timedelta(days=1)
    opens, closes = session_bounds(venue, day)
    return SessionState(False, opens, closes)
