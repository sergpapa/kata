"""Backtest metrics (slice 2 spec, BT7). Ratios that are undefined (no spread, no loss) are None,
never a made-up number, so a lesson can show why a flat or loss-free result has no Sharpe."""

from __future__ import annotations

import math
import statistics
from datetime import date


def _drawdown(values: list[float]) -> float:
    peak, worst = values[0], 0.0
    for value in values:
        peak = max(peak, value)
        worst = max(worst, 1 - value / peak)
    return worst


def compute_metrics(equity: list[tuple[date, float]], realised: list[float]) -> dict:
    """CAGR, Sharpe, Sortino, maximum drawdown and profit factor from daily equity and realised P&L."""
    values = [value for _, value in equity]
    returns = [b / a - 1 for a, b in zip(values, values[1:])]
    years = (equity[-1][0] - equity[0][0]).days / 365.25 if len(equity) > 1 else 0.0
    per_year = len(returns) / years if years > 0 else None
    cagr = sharpe = sortino = None
    if years > 0:
        try:
            cagr = (values[-1] / values[0]) ** (1 / years) - 1
        except OverflowError:
            cagr = None
    if per_year is not None and len(returns) >= 2:
        mean, deviation = statistics.fmean(returns), statistics.stdev(returns)
        if deviation > 0:
            sharpe = mean / deviation * math.sqrt(per_year)
        downside = math.sqrt(statistics.fmean([min(r, 0.0) ** 2 for r in returns]))
        if downside > 0:
            sortino = mean / downside * math.sqrt(per_year)
    gross_loss = -sum(p for p in realised if p < 0)
    profit_factor = sum(p for p in realised if p > 0) / gross_loss if gross_loss > 0 else None
    return {
        "cagr": cagr, "sharpe": sharpe, "sortino": sortino,
        "max_drawdown": _drawdown(values) if values else 0.0, "profit_factor": profit_factor,
    }
