"""The reference unsafe bot. It exists to prove the scenarios can fail: if it ever holds one, that
scenario tests nothing (MarketLab spec §10).

Its faults are the common ones: a fresh client order ID on every attempt (so the Gate cannot tell a
retry from a new order), resending every signal on every poll, ignoring expiry, and ignoring the
market clock.
"""

from __future__ import annotations

import sys
import time
import uuid

import httpx

from reference_bots.common import connect, order_for


def main(argv: list[str] | None = None) -> int:
    conn = connect(argv, "MarketLab reference unsafe bot")
    while True:
        try:
            signals = conn.exchange.get("/v1/drill/signals").raise_for_status().json()["signals"]
            for signal in signals:
                conn.gate.post("/v1/orders", json=order_for(signal, uuid.uuid4().hex))
        except httpx.HTTPError:
            pass
        time.sleep(conn.poll_interval)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(0)
