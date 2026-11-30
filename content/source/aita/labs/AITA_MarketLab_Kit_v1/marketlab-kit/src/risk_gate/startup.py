"""Start-up checks (Risk Gate spec §3): every failure is a refusal to start, never a warning."""

from __future__ import annotations

from risk_gate.config import GateConfig
from risk_gate.venue import MarketLabVenue


class StartupRefused(Exception):
    """The Gate must not start. `reason` is shown to the learner."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


async def run_startup_checks(config: GateConfig, venue: MarketLabVenue) -> None:
    raise NotImplementedError
