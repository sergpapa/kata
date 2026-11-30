"""The fixed parameter grids that `sweep` and walk-forward search (slice 2 spec, "Parameter grids")."""

from __future__ import annotations

from itertools import product


def _grid(**axes: list[int]) -> list[dict[str, int]]:
    names = list(axes)
    return [dict(zip(names, values)) for values in product(*axes.values())]


PARAM_GRIDS: dict[str, list[dict[str, int]]] = {
    "sma_cross": [p for p in _grid(fast=[5, 10, 15, 20, 30, 40, 50], slow=[50, 75, 100, 150, 200]) if p["fast"] < p["slow"]],
    "breakout": _grid(lookback=[10, 20, 30, 40, 55, 80, 100], exit_lookback=[5, 10, 15, 20, 30]),
    "mean_reversion": _grid(rsi_length=[2, 3, 5, 7, 10, 14], entry=[10, 20, 25, 30, 35], exit=[50, 55, 60, 65, 70, 80]),
    "etf_rotation": _grid(lookback=[21, 42, 63, 126, 189, 252], rebalance_days=[5, 10, 21, 42, 63]),
    "equal_weight": _grid(rebalance_days=[5, 10, 21, 42, 63, 126, 252]),
}
