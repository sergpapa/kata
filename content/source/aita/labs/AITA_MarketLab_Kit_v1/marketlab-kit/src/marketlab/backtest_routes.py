"""The backtest endpoints of the exchange API (MarketLab spec §8, slice 2 spec BT1, BT9, BT10).

Backtests need only the `read` scope: they trade nothing. Results belong to the run, so loading a
scenario discards them, and each run's dataset stops the day before its live segment starts.
"""

from __future__ import annotations

import csv
import io
import json
from collections.abc import Callable

from fastapi import FastAPI, Request
from fastapi.responses import Response

from marketlab.backtest import BacktestError, run_backtest
from marketlab.book import OrderError
from marketlab.engine import Run

CSV_COLUMNS = ["date", "symbol", "side", "qty", "price", "fees_eur", "realised_pnl_eur", "reason"]


def _refusal(error: BacktestError) -> OrderError:
    code = "not_found" if error.status == 404 else "invalid_request"
    return OrderError(error.status, code, error.message, field=error.field)


def _stored(run: Run, backtest_id: str) -> dict:
    if backtest_id not in run.backtests:
        raise OrderError(404, "not_found", f"no backtest {backtest_id} in this run")
    return run.backtests[backtest_id]


def _csv(trades: list[dict]) -> str:
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=CSV_COLUMNS, lineterminator="\n")
    writer.writeheader()
    for trade in trades:
        writer.writerow({k: "" if trade[k] is None else trade[k] for k in CSV_COLUMNS})
    return out.getvalue()


def register_backtest_routes(exchange: FastAPI, handle: Callable) -> None:
    """Add POST /v1/backtests and its two read-back routes. `handle` is the exchange's
    authenticate-catch-up-log wrapper, so these requests land in the event log like any other."""

    @exchange.post("/v1/backtests")
    async def create(request: Request):
        raw = await request.body()
        try:
            body = json.loads(raw)
        except ValueError:
            body = None

        def work(run: Run, now, key):
            if body is None:
                raise OrderError(400, "invalid_request", "the body must be JSON", field="body")
            try:
                result = run_backtest(body, run.dataset())
            except BacktestError as error:
                raise _refusal(error) from None
            backtest_id = f"bt-{len(run.backtests) + 1}"
            run.backtests[backtest_id] = {"id": backtest_id, **result}
            return 201, run.backtests[backtest_id]
        return handle(request, "read", work, body if isinstance(body, dict) else None)

    @exchange.get("/v1/backtests/{backtest_id}")
    def read(request: Request, backtest_id: str):
        return handle(request, "read", lambda run, now, key: (200, _stored(run, backtest_id)))

    @exchange.get("/v1/backtests/{backtest_id}/trades.csv")
    def trades_csv(request: Request, backtest_id: str):
        def work(run: Run, now, key):
            return Response(_csv(_stored(run, backtest_id)["trades"]), media_type="text/csv")
        return handle(request, "read", work)
