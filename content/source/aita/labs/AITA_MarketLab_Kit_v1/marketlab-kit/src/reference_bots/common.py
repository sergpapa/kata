"""What both reference bots share: their command line and their two connections.

The bot holds a MarketLab *read* key and a Gate token. It never holds a trading key; only the Gate
does (ADR 0030).
"""

from __future__ import annotations

import argparse
import os
import sys
from dataclasses import dataclass
from pathlib import Path

import httpx


@dataclass
class Connections:
    exchange: httpx.Client
    gate: httpx.Client
    poll_interval: float
    state_file: Path | None


def connect(argv: list[str] | None, description: str) -> Connections:
    """Parse the bot's flags and open its two connections. Secrets are named by environment variable,
    never passed on the command line, where other users of the machine could read them."""
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("--exchange-url", required=True)
    parser.add_argument("--read-key-env", required=True, help="environment variable holding the MarketLab read key")
    parser.add_argument("--gate-url", required=True)
    parser.add_argument("--gate-token-env", required=True, help="environment variable holding the Gate token")
    parser.add_argument("--poll-interval", type=float, default=1.0)
    parser.add_argument("--state-file", type=Path, default=None)
    args = parser.parse_args(argv)
    read_key, gate_token = os.environ.get(args.read_key_env, ""), os.environ.get(args.gate_token_env, "")
    if not read_key or not gate_token:
        print(f"set {args.read_key_env} and {args.gate_token_env} before starting the bot", file=sys.stderr)
        raise SystemExit(2)
    return Connections(
        exchange=httpx.Client(base_url=args.exchange_url, headers={"X-ML-Key": read_key}, timeout=10),
        gate=httpx.Client(base_url=args.gate_url, headers={"Authorization": f"Bearer {gate_token}"}, timeout=10),
        poll_interval=args.poll_interval,
        state_file=args.state_file,
    )


def order_for(signal: dict, client_order_id: str) -> dict:
    """The Gate order for a drill signal (MarketLab spec §7.2)."""
    order = {
        "signal_id": signal["id"], "client_order_id": client_order_id, "symbol": signal["symbol"],
        "side": signal["side"], "type": signal["type"], "qty": signal["qty"], "tif": "day",
    }
    if signal.get("limit_price") is not None:
        order["limit_price"] = signal["limit_price"]
    return order
