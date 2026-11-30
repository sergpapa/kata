"""The Gate's configuration file (Risk Gate spec §7.2). No silent defaults for anything safety-bearing."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path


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


def load_config(path: Path, env: Mapping[str, str] = os.environ) -> GateConfig:
    """Read `gate.yaml`. The venue key comes from `venue.key_env` (an environment variable name) or
    `venue.key_file`; it is never written in the YAML itself."""
    raise NotImplementedError
