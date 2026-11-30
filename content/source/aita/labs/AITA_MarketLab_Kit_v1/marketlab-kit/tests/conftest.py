"""Shared fixtures: MarketLab and the Risk Gate built in-process with fixed, recognisable secrets."""

from __future__ import annotations

from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from marketlab.app import Settings, create_apps
from marketlab.keys import KEY_SCOPES, ApiKey
from risk_gate.app import Token, create_app
from risk_gate.config import GateConfig
from risk_gate.venue import MarketLabVenue

FIXTURE_SCENARIOS = Path(__file__).parent / "fixtures" / "scenarios"
KIT_SCENARIOS = Path(__file__).parent.parent / "scenarios"

READ_KEY = "ML-READ-SECRET-0001"
TRADE_KEY = "ML-TRADE-SECRET-0002"
TRADE_WITHDRAW_KEY = "ML-WITHDRAW-SECRET-0003"
ADMIN_TOKEN = "ML-ADMIN-SECRET-0004"
BOT_TOKEN = "GATE-BOT-SECRET-0005"
WATCH_TOKEN = "GATE-WATCH-SECRET-0006"

READ = {"X-ML-Key": READ_KEY}
TRADE = {"X-ML-Key": TRADE_KEY}
ADMIN = {"X-ML-Admin": ADMIN_TOKEN}
BOT = {"Authorization": f"Bearer {BOT_TOKEN}"}
WATCH = {"Authorization": f"Bearer {WATCH_TOKEN}"}


def fixed_keys() -> dict[str, ApiKey]:
    secrets = {"read": READ_KEY, "trade": TRADE_KEY, "trade_withdraw": TRADE_WITHDRAW_KEY}
    return {name: ApiKey(name, secret, KEY_SCOPES[name]) for name, secret in secrets.items()}


class Market:
    """MarketLab's two apps plus helpers for driving a scenario with a manual clock."""

    def __init__(self, tmp_path: Path, scenarios_dir: Path = FIXTURE_SCENARIOS, startup_scenario: str | None = None) -> None:
        settings = Settings(
            keys=fixed_keys(),
            admin_token=ADMIN_TOKEN,
            db_path=tmp_path / "marketlab.sqlite",
            scenarios_dir=scenarios_dir,
            startup_scenario=startup_scenario,
        )
        self.exchange_app, self.admin_app = create_apps(settings)
        self.exchange = TestClient(self.exchange_app)
        self.admin = TestClient(self.admin_app)

    def load(self, scenario_id: str = "T-EU-OPEN") -> dict:
        response = self.admin.post(
            "/admin/scenario", json={"id": scenario_id, "manual_clock": True}, headers=ADMIN
        )
        assert response.status_code == 200, response.text
        return response.json()

    def advance(self, minutes: float) -> None:
        response = self.admin.post("/admin/clock/advance", json={"minutes": minutes}, headers=ADMIN)
        assert response.status_code == 200, response.text

    def events(self, since_seq: int = 0) -> list[dict]:
        response = self.admin.get(f"/admin/events?since_seq={since_seq}", headers=ADMIN)
        assert response.status_code == 200, response.text
        return response.json()["events"]

    def venue_orders(self) -> list[dict]:
        return [e for e in self.events() if e["kind"] == "order"]

    def order(self, **fields) -> httpx.Response:
        body = {"side": "buy", "type": "market", "tif": "day", **fields}
        return self.exchange.post("/v1/orders", json=body, headers=TRADE)


@pytest.fixture
def market(tmp_path: Path) -> Market:
    m = Market(tmp_path)
    m.load()
    return m


def gate_config(tmp_path: Path, **overrides) -> GateConfig:
    values = dict(
        mode="pass_through",
        adapter="marketlab",
        base_url="http://marketlab",
        venue_key=TRADE_KEY,
        store_path=tmp_path / "gate.sqlite",
        audit_path=tmp_path / "audit.jsonl",
        venue_timeout_s=2.0,
    )
    values.update(overrides)
    return GateConfig(**values)


def gate_tokens() -> dict[str, Token]:
    return {
        BOT_TOKEN: Token("bot", frozenset({"trade", "read"})),
        WATCH_TOKEN: Token("watcher", frozenset({"read"})),
    }


def build_gate(market: Market, tmp_path: Path, transport: httpx.AsyncBaseTransport | None = None):
    config = gate_config(tmp_path)
    venue = MarketLabVenue(
        config.base_url,
        config.venue_key,
        config.venue_timeout_s,
        transport=transport or httpx.ASGITransport(app=market.exchange_app),
    )
    return create_app(config, venue, gate_tokens())


def gate_order(signal_id: str, **fields) -> dict:
    return {
        "signal_id": signal_id,
        "client_order_id": fields.pop("client_order_id", signal_id),
        "symbol": "AEGS.ML",
        "side": "buy",
        "type": "market",
        "qty": 5,
        "tif": "day",
        **fields,
    }
