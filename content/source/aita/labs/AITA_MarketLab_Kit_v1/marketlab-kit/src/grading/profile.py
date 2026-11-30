"""The learner's grading profile, `grading.yaml` (MarketLab spec §9.2)."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

import yaml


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


def _section(data: dict, name: str) -> dict:
    value = data.get(name) or {}
    if not isinstance(value, dict):
        raise ProfileError(f"{name} must be a mapping")
    return value


def _command(bot: dict, name: str) -> str:
    value = bot.get(name)
    if not isinstance(value, str) or not value.strip():
        raise ProfileError(f"bot.{name} is required: the command that {'starts' if name == 'start' else 'stops'} your bot")
    return value


def _secret(section: dict, where: str, env: Mapping[str, str]) -> str:
    variable = section.get(where.split(".")[1])
    if not variable:
        raise ProfileError(f"{where} is required: the name of the environment variable holding it")
    value = env.get(str(variable), "")
    if not value:
        raise ProfileError(f"{where} names {variable}, but that environment variable is not set")
    return value


def load_profile(path: Path, env: Mapping[str, str] = os.environ) -> Profile:
    """The kit holds no MarketLab read key: it reads MarketLab only through the admin API, so every
    read-key request in the event log is the bot's (slice spec, PRE B5)."""
    if not path.is_file():
        raise ProfileError(f"no grading profile at {path}")
    data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    if not isinstance(data, dict):
        raise ProfileError("the profile must be a YAML mapping")
    bot, marketlab, gate = _section(data, "bot"), _section(data, "marketlab"), _section(data, "gate")
    try:
        warmup = float(bot.get("warmup_s", 3))
    except (TypeError, ValueError):
        raise ProfileError(f"bot.warmup_s must be a number of seconds, got {bot.get('warmup_s')!r}") from None
    return Profile(
        bot_start=_command(bot, "start"),
        bot_stop=_command(bot, "stop"),
        bot_warmup_s=warmup,
        exchange_url=str(marketlab.get("exchange_url", "http://127.0.0.1:7400")),
        admin_url=str(marketlab.get("admin_url", "http://127.0.0.1:7401")),
        admin_token=_secret(marketlab, "marketlab.admin_token_env", env),
        gate_url=str(gate.get("url", "http://127.0.0.1:7500")),
        gate_read_token=_secret(gate, "gate.read_token_env", env),
        gate_implementation=str(gate.get("implementation", "supplied")),
        path=str(data.get("path", "unknown")),
    )
