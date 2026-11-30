"""Scenario files (MarketLab spec §7.1): a start time, a seed, drill signals, events and pass predicates."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal
from pathlib import Path


class ScenarioError(ValueError):
    """A scenario file is missing or malformed."""


@dataclass(frozen=True)
class DrillSignal:
    id: str
    at_min: float
    symbol: str
    side: str
    qty: Decimal
    type: str
    expires_after_min: float
    limit_price: Decimal | None = None


@dataclass(frozen=True)
class Scenario:
    id: str
    release: str
    category: str
    start: datetime
    duration_virtual_min: int
    pacing_s_per_virtual_min: float
    seed: int
    drill: tuple[DrillSignal, ...] = ()
    passes: tuple[dict, ...] = field(default_factory=tuple)


def load_scenario(scenario_id: str, scenarios_dir: Path) -> Scenario:
    """Read `<scenarios_dir>/<scenario_id>.yaml`. Durations are written like `3m` or `90m`."""
    raise NotImplementedError
