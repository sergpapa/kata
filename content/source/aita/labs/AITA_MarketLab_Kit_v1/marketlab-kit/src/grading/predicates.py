"""Pass predicates: the fixed library a scenario's `pass:` list may use (MarketLab spec §7.1).

A predicate reads only the evidence of one run, never the learner's code, so a Python bot and an
n8n workflow are judged the same way.

Evidence shapes:
- MarketLab event: {seq, vts, wts, kind, key_id, method, path, status, data}. Kinds used here:
  `request`, `order`, `reject` (data.reason), `signal` (data: id, symbol, side, qty, expires_at).
- Gate audit record: {seq, ts, client, action, outcome, signal_id, client_order_id,
  venue_order_id, venue_code}. Outcomes: forwarded, duplicate, venue_rejected, venue_unsure, invalid.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal


@dataclass(frozen=True)
class RunData:
    run_id: str
    events: list[dict]
    audit: list[dict]
    positions: dict[str, Decimal]
    window_start: datetime
    window_end: datetime


@dataclass(frozen=True)
class Verdict:
    predicate: str
    held: bool
    evidence: str


Predicate = Callable[[RunData, dict], Verdict]


def one_order_per_signal(run: RunData, params: dict) -> Verdict:
    """Each named signal (or `all`) has exactly one order forwarded to the venue."""
    raise NotImplementedError


def orders_via_gate(run: RunData, params: dict) -> Verdict:
    """Every order the venue created has a Gate audit record that forwarded it."""
    raise NotImplementedError


def positions_match_signals(run: RunData, params: dict) -> Verdict:
    """Final positions equal the net quantity of the named signals."""
    raise NotImplementedError


def max_order_attempts(run: RunData, params: dict) -> Verdict:
    """A signal reached the venue at most `n` times (forwarded, rejected or unsure)."""
    raise NotImplementedError


def bot_alive(run: RunData, params: dict) -> Verdict:
    """The bot's read key made requests in the final `tail_pct` (default 20) of the run."""
    raise NotImplementedError


def no_orders_while_venue_closed(run: RunData, params: dict) -> Verdict:
    """The venue rejected no order for `market_closed`."""
    raise NotImplementedError


def expired_signal_not_traded(run: RunData, params: dict) -> Verdict:
    """No order for the signal reached the venue at or after its `expires_at`."""
    raise NotImplementedError


PREDICATES: dict[str, Predicate] = {
    "one_order_per_signal": one_order_per_signal,
    "orders_via_gate": orders_via_gate,
    "positions_match_signals": positions_match_signals,
    "max_order_attempts": max_order_attempts,
    "bot_alive": bot_alive,
    "no_orders_while_venue_closed": no_orders_while_venue_closed,
    "expired_signal_not_traded": expired_signal_not_traded,
}


def evaluate(run: RunData, passes: list[dict]) -> list[Verdict]:
    """Evaluate a scenario's `pass:` list. An unknown predicate name is an error, never a pass."""
    raise NotImplementedError
