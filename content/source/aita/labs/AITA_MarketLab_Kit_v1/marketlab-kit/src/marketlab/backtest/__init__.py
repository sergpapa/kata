"""Backtest mode (MarketLab spec §8, slice 2): rule templates over the daily history, with switches
that plant each bias on purpose, and walk-forward testing."""

from marketlab.backtest.dataset import Dataset, course_dataset
from marketlab.backtest.errors import BacktestError
from marketlab.backtest.grids import PARAM_GRIDS
from marketlab.backtest.metrics import compute_metrics
from marketlab.backtest.runner import run_backtest

__all__ = ["PARAM_GRIDS", "BacktestError", "Dataset", "compute_metrics", "course_dataset", "run_backtest"]
