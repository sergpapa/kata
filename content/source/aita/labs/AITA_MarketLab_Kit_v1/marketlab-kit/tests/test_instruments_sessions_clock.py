"""ML3 instruments, ML4 sessions and the virtual clock."""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal

import pytest

from marketlab.clock import VirtualClock
from marketlab.instruments import load_instruments, load_venues
from marketlab.models import Venue
from marketlab.sessions import venue_state

EXPECTED = {
    "AEGS.ML": ("EUAX", "EUR"),
    "HELP.ML": ("EUAX", "EUR"),
    "RHNM.ML": ("EUXE", "EUR"),
    "EUX6.ML": ("EUXE", "EUR"),
    "NWRB.ML": ("USNY", "USD"),
    "CSKT.ML": ("USNY", "USD"),
    "GLDN.ML": ("USNY", "USD"),
    "USX5.ML": ("USNY", "USD"),
    "BTX-USD.ML": ("CRYP", "USD"),
    "ETX-USD.ML": ("CRYP", "USD"),
}


def test_instruments_match_the_spec_table():
    instruments = load_instruments()
    assert set(instruments) == set(EXPECTED) | {"EURUSD.ML"}
    for symbol, (venue, currency) in EXPECTED.items():
        assert (instruments[symbol].venue, instruments[symbol].currency) == (venue, currency)
        assert instruments[symbol].tradable
    assert not instruments["EURUSD.ML"].tradable


def test_ticks_and_lots_follow_the_trading_rules():
    instruments = load_instruments()
    for symbol, (venue, _) in EXPECTED.items():
        expected_lot = Decimal("0.0001") if venue == "CRYP" else Decimal("1")
        assert (instruments[symbol].tick, instruments[symbol].lot) == (Decimal("0.01"), expected_lot), symbol
    assert instruments["EURUSD.ML"].tick == Decimal("0.0001")


def test_every_symbol_ends_in_ml_so_none_can_be_mistaken_for_a_real_ticker():
    assert all(symbol.endswith(".ML") for symbol in load_instruments())


def test_venues_match_the_spec_sessions():
    venues = load_venues()
    assert (venues["EUAX"].tz, venues["EUAX"].open, venues["EUAX"].close) == ("Europe/Athens", time(10), time(17, 20))
    assert (venues["EUXE"].tz, venues["EUXE"].open, venues["EUXE"].close) == ("Europe/Berlin", time(9), time(17, 30))
    assert (venues["USNY"].tz, venues["USNY"].open, venues["USNY"].close) == ("America/New_York", time(9, 30), time(16))
    assert venues["CRYP"].always_open


ATHENS_VENUE = Venue("TEST", "Europe/Athens", time(10), time(17, 20), holidays=frozenset({date(2026, 1, 6)}))
NY_VENUE = Venue("TESTNY", "America/New_York", time(9, 30), time(16))


def test_open_venue_reports_its_close_in_utc():
    state = venue_state(ATHENS_VENUE, datetime(2026, 1, 12, 9, 0, tzinfo=UTC))
    assert state.open
    assert state.next_close == datetime(2026, 1, 12, 15, 20, tzinfo=UTC)


def test_closed_venue_after_hours_reports_next_morning():
    state = venue_state(ATHENS_VENUE, datetime(2026, 1, 12, 16, 0, tzinfo=UTC))
    assert not state.open
    assert state.next_open == datetime(2026, 1, 13, 8, 0, tzinfo=UTC)


def test_weekend_is_closed_until_monday():
    state = venue_state(ATHENS_VENUE, datetime(2026, 1, 17, 10, 0, tzinfo=UTC))
    assert not state.open
    assert state.next_open == datetime(2026, 1, 19, 8, 0, tzinfo=UTC)


def test_holiday_is_closed():
    state = venue_state(ATHENS_VENUE, datetime(2026, 1, 6, 9, 0, tzinfo=UTC))
    assert not state.open
    assert state.next_open == datetime(2026, 1, 7, 8, 0, tzinfo=UTC)


def test_new_york_follows_its_own_daylight_saving():
    assert venue_state(NY_VENUE, datetime(2026, 1, 12, 14, 45, tzinfo=UTC)).open
    assert not venue_state(NY_VENUE, datetime(2026, 1, 12, 14, 15, tzinfo=UTC)).open
    assert venue_state(NY_VENUE, datetime(2026, 7, 13, 13, 45, tzinfo=UTC)).open


def test_session_boundaries_open_inclusive_close_exclusive():
    assert venue_state(ATHENS_VENUE, datetime(2026, 1, 12, 8, 0, tzinfo=UTC)).open
    assert not venue_state(ATHENS_VENUE, datetime(2026, 1, 12, 15, 20, tzinfo=UTC)).open


def test_crypto_is_always_open():
    state = venue_state(load_venues()["CRYP"], datetime(2026, 1, 17, 3, 0, tzinfo=UTC))
    assert state.open


START = datetime(2026, 1, 12, 9, 0, tzinfo=UTC)


class FakeWall:
    def __init__(self) -> None:
        self.t = 1000.0

    def __call__(self) -> float:
        return self.t


def test_manual_clock_moves_only_when_advanced():
    clock = VirtualClock(START, pacing_s_per_vmin=None)
    assert clock.now() == START
    clock.advance(30)
    assert clock.now() == START + timedelta(minutes=30)


def test_paced_clock_is_paused_until_started_then_follows_the_wall():
    wall = FakeWall()
    clock = VirtualClock(START, pacing_s_per_vmin=5, wall=wall)
    wall.t += 50
    assert clock.now() == START
    assert not clock.running
    clock.start()
    wall.t += 10
    assert clock.running
    assert clock.now() == START + timedelta(minutes=2)


def test_paced_clock_cannot_be_advanced_by_hand():
    clock = VirtualClock(START, pacing_s_per_vmin=5, wall=FakeWall())
    with pytest.raises(RuntimeError):
        clock.advance(10)
