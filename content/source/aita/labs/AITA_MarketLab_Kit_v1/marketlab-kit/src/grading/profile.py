"""The learner's grading profile, `grading.yaml` (MarketLab spec §9.2)."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path


class ProfileError(ValueError):
    """The profile cannot be used; nothing runs."""


@dataclass(frozen=True)
class Profile:
    bot_start: str
    bot_stop: str
    bot_warmup_s: float
    exchange_url: str
    admin_url: str
    admin_token: str
    gate_url: str
    gate_read_token: str
    gate_implementation: str
    path: str


def load_profile(path: Path, env: Mapping[str, str] = os.environ) -> Profile:
    """The kit holds no MarketLab read key: it reads MarketLab only through the admin API, so every
    read-key request in the event log is the bot's (slice spec, PRE B5)."""
    raise NotImplementedError
