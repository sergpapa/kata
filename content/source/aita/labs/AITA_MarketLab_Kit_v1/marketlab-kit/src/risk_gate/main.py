"""Command line entry: load the config, run the start-up checks, then serve. Exit 2 on a refusal.

The Gate does not listen until every check passes; a refused connection is also failing closed
(slice spec, assumptions).
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
from pathlib import Path

import uvicorn

from risk_gate.app import create_app
from risk_gate.config import ConfigError, load_config
from risk_gate.startup import StartupRefused, run_startup_checks
from risk_gate.tokens import load_tokens
from risk_gate.venue import MarketLabVenue


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="risk-gate", description="The Risk Gate: the only holder of the trading key")
    parser.add_argument("--config", type=Path, default=Path("gate.yaml"))
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=7500)
    args = parser.parse_args(argv)
    try:
        config = load_config(args.config, os.environ)
        tokens = load_tokens(os.environ)
        venue = MarketLabVenue(config.base_url, config.venue_key, config.venue_timeout_s)
        asyncio.run(run_startup_checks(config, venue))
    except (ConfigError, StartupRefused) as error:
        print(f"Risk Gate refused to start: {error}", file=sys.stderr)
        return 2
    print(f"Risk Gate ready on http://{args.host}:{args.port} (mode {config.mode}, venue {config.adapter})")
    uvicorn.run(create_app(config, venue, tokens), host=args.host, port=args.port, log_level="warning")
    return 0


if __name__ == "__main__":
    sys.exit(main())
