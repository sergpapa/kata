"""The results file `results/grade-results.json` (MarketLab spec §9.3)."""

from __future__ import annotations

from pathlib import Path


def summarise_baseline(outcomes: list[str]) -> str:
    """`held` or `broken` when every repeat agrees; `unreliable` when they differ."""
    raise NotImplementedError


def write_results(results: dict, folder: Path) -> Path:
    raise NotImplementedError
