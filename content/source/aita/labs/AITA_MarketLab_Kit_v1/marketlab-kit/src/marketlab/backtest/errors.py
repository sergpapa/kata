"""The one error a backtest request can raise."""

from __future__ import annotations


class BacktestError(ValueError):
    """A request the backtester refuses: `status` is the HTTP status, `field` the field to blame."""

    def __init__(self, status: int, field: str, message: str) -> None:
        super().__init__(message)
        self.status, self.field, self.message = status, field, message
