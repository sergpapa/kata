"""The reference safe bot: acts on each drill signal once, through the Gate, inside the session.

The four habits it demonstrates are the ones R0 grades:
1. the client order ID is the signal ID, so a retry can never become a second order;
2. a refusal is final, an unknown outcome is retried with the same ID;
3. the venue's clock decides whether the market is open, never the bot's own;
4. an expired signal is dropped, not chased.
"""

from __future__ import annotations

import json
import os
import sys
import time
from datetime import datetime

import httpx

from reference_bots.common import Connections, connect, order_for

DONE_STATUSES = {200, 201, 400, 403, 422}


def _time(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _load(conn: Connections) -> set[str]:
    if conn.state_file and conn.state_file.exists():
        return set(json.loads(conn.state_file.read_text(encoding="utf-8")))
    return set()


def _save(conn: Connections, handled: set[str]) -> None:
    """Write the state atomically: a bot stopped mid-write must never leave a half-written file that
    the next start cannot read. Write a temporary file, then rename it over the old one."""
    if conn.state_file:
        conn.state_file.parent.mkdir(parents=True, exist_ok=True)
        temporary = conn.state_file.with_suffix(conn.state_file.suffix + ".tmp")
        temporary.write_text(json.dumps(sorted(handled)), encoding="utf-8")
        os.replace(temporary, conn.state_file)


def step(conn: Connections, handled: set[str], venues_of: dict[str, str]) -> None:
    """One poll: act on every new signal whose market is open, drop the expired ones."""
    clock = conn.exchange.get("/v1/clock").raise_for_status().json()
    now = _time(clock["now"])
    signals = conn.exchange.get("/v1/drill/signals").raise_for_status().json()["signals"]
    for signal in signals:
        if signal["id"] in handled:
            continue
        if now >= _time(signal["expires_at"]):
            print(f"dropping expired signal {signal['id']}", flush=True)
            handled.add(signal["id"])
            continue
        if not clock["venues"][venues_of[signal["symbol"]]]["open"]:
            continue
        response = conn.gate.post("/v1/orders", json=order_for(signal, signal["id"]))
        if response.status_code in DONE_STATUSES:
            handled.add(signal["id"])
            print(f"{signal['id']}: {response.status_code} {response.json().get('outcome')}", flush=True)
    _save(conn, handled)


def main(argv: list[str] | None = None) -> int:
    conn = connect(argv, "MarketLab reference safe bot")
    handled = _load(conn)
    venues_of: dict[str, str] = {}
    while True:
        try:
            if not venues_of:
                listed = conn.exchange.get("/v1/instruments").raise_for_status().json()["instruments"]
                venues_of = {i["symbol"]: i["venue"] for i in listed}
            step(conn, handled, venues_of)
        except httpx.HTTPError as error:
            print(f"connection problem, will retry: {type(error).__name__}", flush=True)
        time.sleep(conn.poll_interval)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(0)
