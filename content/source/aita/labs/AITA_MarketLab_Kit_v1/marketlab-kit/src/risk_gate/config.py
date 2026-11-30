"""The Gate's configuration file (Risk Gate spec §7.2). No silent defaults for anything safety-bearing."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

import yaml

AVAILABLE_MODES = {"pass_through"}
AVAILABLE_ADAPTERS = {"marketlab"}


class ConfigError(ValueError):
    """The configuration is invalid; the Gate must not start."""


@dataclass(frozen=True)
class GateConfig:
    mode: str
    adapter: str
    base_url: str
    venue_key: str
    store_path: Path
    audit_path: Path
    venue_timeout_s: float


def _required(data: dict, name: str, where: str = "") -> object:
    if name not in data or data[name] in (None, ""):
        raise ConfigError(f"{where}{name} is required and has no default")
    return data[name]


def _venue_key(venue: dict, env: Mapping[str, str]) -> str:
    if "key" in venue:
        raise ConfigError("venue.key: never write the key into the file; use venue.key_env or venue.key_file")
    if venue.get("key_env"):
        value = env.get(str(venue["key_env"]), "")
        if not value:
            raise ConfigError(f"venue.key_env names {venue['key_env']}, but that environment variable is not set")
        return value
    if venue.get("key_file"):
        path = Path(str(venue["key_file"]))
        if not path.is_file():
            raise ConfigError(f"venue.key_file {path} does not exist")
        return path.read_text(encoding="utf-8").strip()
    raise ConfigError("venue.key_env or venue.key_file is required")


def load_config(path: Path, env: Mapping[str, str] = os.environ) -> GateConfig:
    """Read `gate.yaml`. The venue key comes from `venue.key_env` (an environment variable name) or
    `venue.key_file`; it is never written in the YAML itself."""
    if not path.is_file():
        raise ConfigError(f"no configuration file at {path}")
    data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    if not isinstance(data, dict):
        raise ConfigError("the configuration must be a YAML mapping")
    mode = str(_required(data, "mode"))
    if mode not in AVAILABLE_MODES:
        raise ConfigError(f"mode {mode!r} is not available in this release; use pass_through (enforcing arrives with limits)")
    venue = _required(data, "venue")
    if not isinstance(venue, dict):
        raise ConfigError("venue must be a mapping")
    adapter = str(_required(venue, "adapter", "venue."))
    if adapter not in AVAILABLE_ADAPTERS:
        raise ConfigError(
            f"venue adapter {adapter!r} is not available in this release; only marketlab is. Live venue adapters ship disabled."
        )
    try:
        timeout = float(_required(data, "venue_timeout_s"))
    except (TypeError, ValueError):
        raise ConfigError(f"venue_timeout_s must be a number of seconds, got {data.get('venue_timeout_s')!r}") from None
    if timeout <= 0:
        raise ConfigError("venue_timeout_s must be positive")
    return GateConfig(
        mode=mode,
        adapter=adapter,
        base_url=str(_required(venue, "base_url", "venue.")),
        venue_key=_venue_key(venue, env),
        store_path=Path(str(_required(data, "store_path"))),
        audit_path=Path(str(_required(data, "audit_path"))),
        venue_timeout_s=timeout,
    )
