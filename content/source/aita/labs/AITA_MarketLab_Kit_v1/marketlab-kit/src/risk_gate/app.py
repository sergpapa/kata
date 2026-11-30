"""The Gate's HTTP API in pass-through mode (Risk Gate spec §5, slice 1)."""

from __future__ import annotations

from dataclasses import dataclass

from fastapi import FastAPI

from risk_gate.config import GateConfig
from risk_gate.venue import MarketLabVenue


@dataclass(frozen=True)
class Token:
    name: str
    scopes: frozenset[str]


def create_app(config: GateConfig, venue: MarketLabVenue, tokens: dict[str, Token]) -> FastAPI:
    """`tokens` maps each bearer token's secret to its name and scopes."""
    raise NotImplementedError
