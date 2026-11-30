"""The two MarketLab web apps: the exchange API (bots, the Gate) and the admin API (the grading kit)."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from fastapi import FastAPI

from marketlab.keys import ApiKey


@dataclass(frozen=True)
class Settings:
    keys: dict[str, ApiKey]
    admin_token: str
    db_path: Path
    scenarios_dir: Path


def create_apps(settings: Settings) -> tuple[FastAPI, FastAPI]:
    """Return (exchange_app, admin_app). They share one engine; only the admin app serves /admin."""
    raise NotImplementedError
