"""Command line entry: serve the exchange and admin APIs on their two ports, from one process."""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
from pathlib import Path

import uvicorn

from marketlab.app import Settings, create_apps
from marketlab.keys import load_or_create_keys
from marketlab.scenario import ScenarioError

DEFAULT_SCENARIOS = Path(__file__).resolve().parents[2] / "scenarios"


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="marketlab", description="MarketLab practice exchange")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--exchange-port", type=int, default=7400)
    parser.add_argument("--admin-port", type=int, default=7401)
    parser.add_argument("--db", type=Path, default=Path("data/marketlab.sqlite"))
    parser.add_argument("--scenarios", type=Path, default=DEFAULT_SCENARIOS)
    parser.add_argument("--secrets", type=Path, default=Path("secrets"))
    parser.add_argument(
        "--startup-scenario", default="FREE-PLAY",
        help="scenario to load and start at once, so the API answers without an admin call; 'none' for nothing",
    )
    return parser


async def _serve(exchange, admin, host: str, exchange_port: int, admin_port: int) -> None:
    servers = [
        uvicorn.Server(uvicorn.Config(exchange, host=host, port=exchange_port, log_level="warning")),
        uvicorn.Server(uvicorn.Config(admin, host=host, port=admin_port, log_level="warning")),
    ]
    await asyncio.gather(*(server.serve() for server in servers))


def main(argv: list[str] | None = None) -> int:
    args = _parser().parse_args(argv)
    admin_token = os.environ.get("ML_ADMIN_TOKEN", "")
    if not admin_token:
        print("MarketLab refused to start: set ML_ADMIN_TOKEN to the admin token the grading kit will use.", file=sys.stderr)
        return 2
    keys = load_or_create_keys(args.secrets, os.environ)
    startup = None if args.startup_scenario.lower() == "none" else args.startup_scenario
    settings = Settings(keys=keys, admin_token=admin_token, db_path=args.db, scenarios_dir=args.scenarios, startup_scenario=startup)
    try:
        exchange, admin = create_apps(settings)
    except ScenarioError as error:
        print(f"MarketLab refused to start: the start-up scenario cannot be loaded ({error}).", file=sys.stderr)
        return 2
    print(f"MarketLab exchange on http://{args.host}:{args.exchange_port}, admin on http://{args.host}:{args.admin_port}")
    asyncio.run(_serve(exchange, admin, args.host, args.exchange_port, args.admin_port))
    return 0


if __name__ == "__main__":
    sys.exit(main())
