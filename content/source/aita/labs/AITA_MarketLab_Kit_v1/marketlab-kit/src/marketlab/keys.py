"""MarketLab API keys and their scopes (MarketLab spec §6.1)."""

from __future__ import annotations

import secrets
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

KEY_SCOPES: dict[str, frozenset[str]] = {
    "read": frozenset({"read"}),
    "trade": frozenset({"read", "trade"}),
    "trade_withdraw": frozenset({"read", "trade", "withdraw"}),
}
ENV_NAMES = {"read": "ML_READ_KEY", "trade": "ML_TRADE_KEY", "trade_withdraw": "ML_TRADE_WITHDRAW_KEY"}


@dataclass(frozen=True)
class ApiKey:
    name: str
    secret: str
    scopes: frozenset[str]


def _read_env_file(path: Path) -> dict[str, str]:
    values = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            name, value = line.split("=", 1)
            values[name.strip()] = value.strip()
    return values


def load_or_create_keys(secrets_dir: Path, env: Mapping[str, str]) -> dict[str, ApiKey]:
    """Keys by name. Taken from ML_READ_KEY, ML_TRADE_KEY and ML_TRADE_WITHDRAW_KEY when set,
    otherwise read from `secrets_dir/keys.env`, otherwise generated and written there once."""
    if all(env.get(var) for var in ENV_NAMES.values()):
        values = {name: env[var] for name, var in ENV_NAMES.items()}
    else:
        path = secrets_dir / "keys.env"
        if path.exists():
            stored = _read_env_file(path)
            values = {name: stored[var] for name, var in ENV_NAMES.items()}
        else:
            values = {name: f"ml-{name.replace('_', '-')}-{secrets.token_urlsafe(24)}" for name in ENV_NAMES}
            secrets_dir.mkdir(parents=True, exist_ok=True)
            lines = ["# MarketLab API keys. Generated once; keep this file private.", ""]
            lines += [f"{ENV_NAMES[name]}={value}" for name, value in values.items()]
            path.write_text("\n".join(lines) + "\n", encoding="utf-8")
            print(f"MarketLab created its API keys in {path}")
    return {name: ApiKey(name, secret, KEY_SCOPES[name]) for name, secret in values.items()}
