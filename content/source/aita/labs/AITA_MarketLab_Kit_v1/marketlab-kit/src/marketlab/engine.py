"""One MarketLab run: the scenario, its clock, its market and its account.

Time-driven events (signals published, resting orders filling, day orders expiring) are worked out
lazily whenever anyone looks, but always in strict virtual-time order, so the event log comes out the
same however often or rarely the bot polls (MarketLab spec §2, principle 1).
"""

from __future__ import annotations

import secrets
import threading
from datetime import datetime, timedelta
from pathlib import Path

from marketlab.backtest import Dataset, course_dataset
from marketlab.book import Book, num
from marketlab.clock import VirtualClock
from marketlab.eventlog import EventLog, iso
from marketlab.market import MarketData
from marketlab.scenario import Scenario, load_scenario


class NoRun(Exception):
    """No scenario has been loaded yet."""


class Run:
    """One loaded scenario. The run ID has no hyphen, so `<run_id>-<signal id>` splits cleanly
    (slice spec, "Event kinds")."""

    def __init__(self, scenario: Scenario, clock: VirtualClock, log: EventLog) -> None:
        self.scenario, self.clock, self.log = scenario, clock, log
        self.run_id = "r" + secrets.token_hex(4)
        self.end = scenario.start + timedelta(minutes=scenario.duration_virtual_min)
        self.market = MarketData(scenario.seed, scenario.start, self.end)
        self.book = Book(self.market, log)
        self.published: list[dict] = []
        self.finished_logged = False
        self.backtests: dict[str, dict] = {}
        self.backtests_made = 0

    def dataset(self) -> Dataset:
        """What this run's backtests may read: history up to the day before the live segment."""
        return course_dataset(self.scenario.seed, self.market.live_start)

    def now(self) -> datetime:
        return min(self.clock.now(), self.end)

    def state(self) -> str:
        now = self.now()
        if now >= self.end:
            return "finished"
        return "running" if self.clock.running or now > self.scenario.start else "loaded"

    def catch_up(self) -> datetime:
        now = self.now()
        pending: list[tuple] = []
        published = {s["id"] for s in self.published}
        for n, signal in enumerate(self.scenario.drill):
            at = self.scenario.start + timedelta(minutes=signal.at_min)
            if at <= now and f"{self.run_id}-{signal.id}" not in published:
                pending.append((at, 0, n, "signal", signal))
        for record in self.book.open_orders():
            if record["type"] == "limit":
                for bar in self.market.completed_minutes(record["symbol"], record["checked_until"], now):
                    pending.append((bar.end, 1, record["id"], "bar", (record, bar)))
            expiry = self.book.expiry(record)
            if expiry is not None and expiry <= now:
                pending.append((expiry, 2, record["id"], "expire", record))
        # At the same instant: signals first, then fills on the bar that just closed, then expiries.
        for at, _, _, kind, item in sorted(pending, key=lambda p: p[:3]):
            if kind == "signal":
                self._publish(item, at)
            elif kind == "bar" and item[0]["status"] == "open":
                self.book.try_fill_resting(*item)
            elif kind == "expire" and item["status"] == "open":
                self.book.expire(item, at)
        if now >= self.end and not self.finished_logged:
            self.finished_logged = True
            self.log.append("scenario", self.end, {"action": "end", "scenario": self.scenario.id, "run_id": self.run_id})
        return now

    def _publish(self, signal, at: datetime) -> None:
        data = {
            "id": f"{self.run_id}-{signal.id}", "symbol": signal.symbol, "side": signal.side, "qty": num(signal.qty),
            "type": signal.type, "published_at": iso(at), "expires_at": iso(at + timedelta(minutes=signal.expires_after_min)),
        }
        if signal.limit_price is not None:
            data["limit_price"] = num(signal.limit_price)
        self.published.append(data)
        self.log.append("signal", at, data)


class Engine:
    """Holds the current run behind one lock: the exchange and admin apps share it across threads."""

    def __init__(self, log: EventLog, scenarios_dir: Path) -> None:
        self.log, self.scenarios_dir = log, scenarios_dir
        self.lock = threading.RLock()
        self.run: Run | None = None

    def load(self, scenario_id: str, manual: bool, pacing: float | None, reset_log: bool = True) -> Run:
        """Replace the current run. The start-up load passes reset_log=False, so a restart never erases
        the last graded run's event log; a grading load always starts from an empty log."""
        scenario = load_scenario(scenario_id, self.scenarios_dir)
        clock = VirtualClock(scenario.start, None if manual else (pacing or scenario.pacing_s_per_virtual_min))
        with self.lock:
            if reset_log:
                self.log.reset()
            self.run = Run(scenario, clock, self.log)
            self.log.append("scenario", scenario.start, {"action": "load", "scenario": scenario.id, "run_id": self.run.run_id})
            return self.run

    def current(self) -> Run:
        if self.run is None:
            raise NoRun()
        return self.run
