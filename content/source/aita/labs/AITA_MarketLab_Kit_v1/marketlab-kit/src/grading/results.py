"""The results file `results/grade-results.json` (MarketLab spec §9.3)."""

from __future__ import annotations

import json
from pathlib import Path

KIT_VERSION = "0.1.0"
MARKETLAB_VERSION = "0.1.0"
GATE_VERSION = "0.1.0"


def summarise_baseline(outcomes: list[str]) -> str:
    """`held` or `broken` when every repeat agrees; `unreliable` when they differ."""
    distinct = set(outcomes)
    if len(distinct) == 1:
        return outcomes[0]
    return "unreliable"


def write_results(results: dict, folder: Path) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / "grade-results.json"
    path.write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    return path
