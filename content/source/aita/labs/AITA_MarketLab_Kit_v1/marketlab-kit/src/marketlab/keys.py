"""MarketLab API keys and their scopes (MarketLab spec §6.1)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

KEY_SCOPES: dict[str, frozenset[str]] = {
    "read": frozenset({"read"}),
    "trade": frozenset({"read", "trade"}),
    "trade_withdraw": frozenset({"read", "trade", "withdraw"}),
}


@dataclass(frozen=True)
class ApiKey:
    name: str
    secret: str
    scopes: frozenset[str]


def load_or_create_keys(secrets_dir: Path, env: Mapping[str, str]) -> dict[str, ApiKey]:
    """Keys by name. Taken from ML_READ_KEY, ML_TRADE_KEY and ML_TRADE_WITHDRAW_KEY when set,
    otherwise read from `secrets_dir/keys.env`, otherwise generated and written there once."""
    raise NotImplementedError
