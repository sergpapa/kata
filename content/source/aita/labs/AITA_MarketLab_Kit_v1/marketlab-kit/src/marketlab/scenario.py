"""Scenario files (MarketLab spec §7.1): a start time, a seed, drill signals, events and pass predicates."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal
from pathlib import Path

import yaml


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


_DURATION = re.compile(r"^\s*(\d+(?:\.\d+)?)\s*m\s*$")
_SAFE_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]*$")


def _minutes(value: object, where: str) -> float:
    if isinstance(value, (int, float)):
        return float(value)
    match = _DURATION.match(str(value))
    if not match:
        raise ScenarioError(f"{where}: expected a duration like '3m', got {value!r}")
    return float(match.group(1))


def _signal(entry: dict, where: str) -> DrillSignal:
    try:
        raw = entry["signal"]
        limit = raw.get("limit_price")
        return DrillSignal(
            id=str(raw["id"]),
            at_min=_minutes(entry["at"], f"{where}.at"),
            symbol=str(raw["symbol"]),
            side=str(raw["side"]),
            qty=Decimal(str(raw["qty"])),
            type=str(raw["type"]),
            expires_after_min=_minutes(raw["expires_after"], f"{where}.expires_after"),
            limit_price=Decimal(str(limit)) if limit is not None else None,
        )
    except KeyError as missing:
        raise ScenarioError(f"{where}: missing {missing}") from None


def is_scenario_id(name: str) -> bool:
    """Whether `name` could be a scenario ID; other files in the folder are not scenarios."""
    return bool(_SAFE_ID.match(name))


def load_scenario(scenario_id: str, scenarios_dir: Path) -> Scenario:
    """Read `<scenarios_dir>/<scenario_id>.yaml`. Durations are written like `3m` or `90m`."""
    if not _SAFE_ID.match(scenario_id):
        raise ScenarioError(f"not a scenario ID: {scenario_id!r}")
    path = scenarios_dir / f"{scenario_id}.yaml"
    if not path.is_file():
        raise ScenarioError(f"no scenario {scenario_id} in {scenarios_dir}")
    try:
        data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    except yaml.YAMLError as error:
        raise ScenarioError(f"{scenario_id}: not valid YAML ({error.__class__.__name__})") from None
    if not isinstance(data, dict):
        raise ScenarioError(f"{scenario_id}: a scenario file must be a mapping")
    try:
        start = datetime.fromisoformat(str(data["start"]).replace("Z", "+00:00"))
        if start.tzinfo is None:
            raise ScenarioError(f"{scenario_id}: start must carry a time zone")
        return Scenario(
            id=str(data["id"]),
            release=str(data["release"]),
            category=str(data["category"]),
            start=start,
            duration_virtual_min=int(data["duration_virtual_min"]),
            pacing_s_per_virtual_min=float(data["pacing_s_per_virtual_min"]),
            seed=int(data["seed"]),
            drill=tuple(_signal(e, f"{scenario_id}.drill[{n}]") for n, e in enumerate(data.get("drill") or [])),
            passes=tuple(dict(p) for p in data.get("pass") or []),
        )
    except (KeyError, TypeError, ValueError) as problem:
        raise ScenarioError(f"{scenario_id}: missing or malformed field ({problem})") from None
