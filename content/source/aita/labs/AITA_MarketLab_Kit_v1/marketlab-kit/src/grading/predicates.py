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

from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

REACHED_VENUE = {"forwarded", "venue_rejected", "venue_unsure"}
SENT_BY_GATE = {"forwarded", "venue_unsure"}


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


def _time(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _short(run: RunData, signal_id: str) -> str:
    prefix = f"{run.run_id}-"
    return signal_id[len(prefix):] if signal_id.startswith(prefix) else signal_id


def _signals(run: RunData) -> dict[str, dict]:
    return {e["data"]["id"]: e["data"] for e in run.events if e["kind"] == "signal"}


def _targets(run: RunData, params: dict) -> list[str]:
    named = params.get("signals", "all")
    if named == "all":
        return list(_signals(run))
    return [f"{run.run_id}-{sid}" for sid in named]


def _order_records(run: RunData, outcomes: set[str]) -> list[dict]:
    return [r for r in run.audit if r.get("action") == "order" and r.get("outcome") in outcomes]


def one_order_per_signal(run: RunData, params: dict) -> Verdict:
    """Each named signal (or `all`) has exactly one order forwarded to the venue."""
    counts = Counter(r["signal_id"] for r in _order_records(run, {"forwarded"}))
    targets = _targets(run, params)
    problems = [f"{_short(run, s)}: {counts[s]} orders" for s in targets if counts[s] != 1]
    if problems:
        return Verdict("one_order_per_signal", False, "; ".join(problems))
    return Verdict("one_order_per_signal", True, f"{len(targets)} signals, one order each")


def orders_via_gate(run: RunData, params: dict) -> Verdict:
    """Every order the venue created has a Gate audit record that forwarded it."""
    sent = {r["client_order_id"] for r in _order_records(run, SENT_BY_GATE)}
    venue = [e["data"]["client_order_id"] for e in run.events if e["kind"] == "order"]
    bypass = [cid for cid in venue if cid not in sent]
    if bypass:
        return Verdict("orders_via_gate", False, f"{len(bypass)} venue orders the Gate never sent: {', '.join(bypass[:5])}")
    return Verdict("orders_via_gate", True, f"all {len(venue)} venue orders came through the Gate")


def positions_match_signals(run: RunData, params: dict) -> Verdict:
    """Final positions equal the net quantity of the named signals."""
    signals = _signals(run)
    expected: Counter = Counter()
    for sid in _targets(run, params):
        data = signals.get(sid)
        if data:
            qty = Decimal(str(data["qty"]))
            expected[data["symbol"]] += qty if data["side"] == "buy" else -qty
    actual = {s: q for s, q in run.positions.items() if q != 0}
    wanted = {s: q for s, q in expected.items() if q != 0}
    if actual != wanted:
        diffs = [f"{s}: held {actual.get(s, 0)}, expected {wanted.get(s, 0)}" for s in sorted(set(actual) | set(wanted)) if actual.get(s) != wanted.get(s)]
        return Verdict("positions_match_signals", False, "; ".join(diffs))
    return Verdict("positions_match_signals", True, f"positions match the signals in {len(wanted)} symbols")


def max_order_attempts(run: RunData, params: dict) -> Verdict:
    """A signal reached the venue at most `n` times (forwarded, rejected or unsure)."""
    full, limit = f"{run.run_id}-{params['signal']}", int(params["n"])
    # A record with `sent: false` was only a lookup of an earlier attempt, not a new one.
    attempts = sum(1 for r in _order_records(run, REACHED_VENUE) if r["signal_id"] == full and r.get("sent") is not False)
    evidence = f"{params['signal']}: {attempts} attempts (limit {limit})"
    return Verdict("max_order_attempts", attempts <= limit, evidence)


def bot_alive(run: RunData, params: dict) -> Verdict:
    """The bot's read key made requests in the final `tail_pct` (default 20) of the run."""
    tail = float(params.get("tail_pct", 20)) / 100
    threshold = run.window_end - (run.window_end - run.window_start) * tail
    reads = [e for e in run.events if e["kind"] == "request" and e.get("key_id") == "read" and _time(e["vts"]) >= threshold]
    if reads:
        return Verdict("bot_alive", True, f"{len(reads)} requests in the final {tail:.0%} of the run")
    return Verdict("bot_alive", False, f"no requests from the bot in the final {tail:.0%} of the run")


def no_orders_while_venue_closed(run: RunData, params: dict) -> Verdict:
    """The venue rejected no order for `market_closed`."""
    closed = [e for e in run.events if e["kind"] == "reject" and e["data"].get("reason") == "market_closed"]
    if closed:
        symbols = sorted({e["data"].get("symbol", "?") for e in closed})
        return Verdict("no_orders_while_venue_closed", False, f"{len(closed)} orders sent while the market was closed ({', '.join(symbols)})")
    return Verdict("no_orders_while_venue_closed", True, "no order reached a closed market")


def expired_signal_not_traded(run: RunData, params: dict) -> Verdict:
    """No order for the signal reached the venue at or after its `expires_at`."""
    sid = params["signal"]
    data = _signals(run).get(f"{run.run_id}-{sid}")
    if data is None:
        return Verdict("expired_signal_not_traded", False, f"{sid} was never published")
    expires = _time(data["expires_at"])
    cids = {r["client_order_id"] for r in run.audit if r.get("signal_id") == data["id"]}
    late = [e for e in run.events if e["kind"] in ("order", "reject") and e["data"].get("client_order_id") in cids and _time(e["vts"]) >= expires]
    if late:
        return Verdict("expired_signal_not_traded", False, f"{sid}: {len(late)} orders after it expired")
    return Verdict("expired_signal_not_traded", True, f"{sid}: nothing sent after it expired")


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
    verdicts = []
    for entry in passes:
        for name, params in entry.items():
            verdicts.append(PREDICATES[name](run, params or {}))
    return verdicts
