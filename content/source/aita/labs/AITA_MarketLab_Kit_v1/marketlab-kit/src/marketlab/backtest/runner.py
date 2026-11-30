"""Validate a backtest request and run it (slice 2 spec, BT1-BT6)."""

from __future__ import annotations

from marketlab.backtest.dataset import Dataset


def run_backtest(request: dict, data: Dataset) -> dict:
    """Run one backtest request over `data` and return the result body, without its `id`."""
    raise NotImplementedError
