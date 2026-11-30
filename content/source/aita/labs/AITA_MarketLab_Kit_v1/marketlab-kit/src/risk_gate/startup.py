"""Start-up checks (Risk Gate spec §3): every failure is a refusal to start, never a warning."""

from __future__ import annotations

import sqlite3

from risk_gate.audit import verify_audit
from risk_gate.config import GateConfig
from risk_gate.venue import MarketLabVenue, VenueError, VenueTimeout


class StartupRefused(Exception):
    """The Gate must not start. `reason` is shown to the learner."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


def _check_store(config: GateConfig) -> None:
    try:
        config.store_path.parent.mkdir(parents=True, exist_ok=True)
        with sqlite3.connect(config.store_path) as db:
            db.execute("CREATE TABLE IF NOT EXISTS startup_probe (n INTEGER)")
            db.execute("INSERT INTO startup_probe VALUES (1)")
            db.execute("DELETE FROM startup_probe")
    except (OSError, sqlite3.Error) as error:
        raise StartupRefused(f"the order store at {config.store_path} cannot be written ({error})") from None


def _check_audit(config: GateConfig) -> None:
    try:
        config.audit_path.parent.mkdir(parents=True, exist_ok=True)
        with config.audit_path.open("a", encoding="utf-8"):
            pass
    except OSError as error:
        raise StartupRefused(f"the audit log at {config.audit_path} cannot be written ({error})") from None
    if not verify_audit(config.audit_path):
        raise StartupRefused(
            f"the audit log at {config.audit_path} is damaged or was edited; move it aside to keep it as evidence, then start again"
        )


async def run_startup_checks(config: GateConfig, venue: MarketLabVenue) -> None:
    _check_store(config)
    _check_audit(config)
    try:
        # One call proves the venue is reachable and says what the key may do. It works before any
        # scenario is loaded, so the Gate can start first.
        scopes = await venue.key_scopes()
    except VenueTimeout:
        raise StartupRefused(f"the venue at {config.base_url} cannot be reached") from None
    except VenueError as error:
        if error.status in (401, 403):
            raise StartupRefused("the venue does not accept the configured key") from None
        raise StartupRefused(f"the venue answered {error.status} to the start-up check") from None
    if "withdraw" in scopes:
        raise StartupRefused("the venue key can withdraw funds; create a trade-only key with withdrawals disabled")
    if "trade" not in scopes:
        raise StartupRefused("the venue key cannot trade; the Gate needs a key with the trade scope")
