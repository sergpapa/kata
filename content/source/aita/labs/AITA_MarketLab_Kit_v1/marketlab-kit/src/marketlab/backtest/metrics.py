"""Backtest metrics (slice 2 spec, BT7)."""

from __future__ import annotations

from datetime import date


def compute_metrics(equity: list[tuple[date, float]], realised: list[float]) -> dict:
    """CAGR, Sharpe, Sortino, maximum drawdown and profit factor from daily equity and realised P&L."""
    raise NotImplementedError
