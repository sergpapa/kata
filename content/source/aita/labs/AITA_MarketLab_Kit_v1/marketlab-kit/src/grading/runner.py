"""Runs scenarios against the learner's running system (MarketLab spec §9.1)."""

from __future__ import annotations

from pathlib import Path

from grading.profile import Profile


def run_grading(
    targets: list[str],
    profile: Profile,
    scenarios_dir: Path,
    repeat_baseline: int = 1,
    pacing_override: float | None = None,
) -> dict:
    """Run each target (a release like `R0`, or one scenario ID) and return the results document."""
    raise NotImplementedError
