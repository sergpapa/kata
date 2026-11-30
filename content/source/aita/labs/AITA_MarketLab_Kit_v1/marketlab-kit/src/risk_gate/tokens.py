"""The Gate's bearer tokens, read from the environment (slice spec, "Command lines")."""

from __future__ import annotations

from collections.abc import Mapping

from risk_gate.app import Token
from risk_gate.config import ConfigError

TOKEN_VARIABLES: dict[str, tuple[str, frozenset[str]]] = {
    "GATE_TOKEN_BOT": ("bot", frozenset({"trade", "read"})),
    "GATE_TOKEN_READ": ("reader", frozenset({"read"})),
}


def load_tokens(env: Mapping[str, str]) -> dict[str, Token]:
    """Map each token secret to its Token. A missing or empty variable is a ConfigError naming it."""
    tokens: dict[str, Token] = {}
    for variable, (name, scopes) in TOKEN_VARIABLES.items():
        secret = env.get(variable, "")
        if not secret:
            raise ConfigError(f"set {variable}: the {name} token for the Gate")
        if secret in tokens:
            raise ConfigError(f"{variable} repeats another token; every client needs its own")
        tokens[secret] = Token(name, scopes)
    return tokens
