"""The backtest endpoints of the exchange API (MarketLab spec §8, slice 2 spec BT1, BT9, BT10).

Backtests need only the `read` scope: they trade nothing. Results belong to the run, so loading a
scenario discards them, and each run's dataset stops the day before its live segment starts.

A backtest can take seconds, so it runs in a worker thread and outside the engine lock: the bot's
requests and the grading kit's admin calls carry on meanwhile. The lock is taken twice, to read the
run's dataset and to store the result, and the second time the run is checked again: if a scenario
was loaded in between, the result belongs to a run that no longer exists and is thrown away.
"""

from __future__ import annotations

import csv
import io
import json
from typing import TYPE_CHECKING

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, Response
from starlette.concurrency import run_in_threadpool

from marketlab.backtest import BacktestError, run_backtest
from marketlab.book import OrderError
from marketlab.engine import Engine, Run

if TYPE_CHECKING:
    from marketlab.app import Exchange

CSV_COLUMNS = ["date", "symbol", "side", "qty", "price", "fees_eur", "realised_pnl_eur", "reason"]
KEPT_RESULTS = 50


def _refusal(error: BacktestError) -> JSONResponse:
    code = "not_found" if error.status == 404 else "invalid_request"
    return JSONResponse(OrderError(error.status, code, error.message, field=error.field).body(), status_code=error.status)


def _stored(run: Run, backtest_id: str) -> dict:
    if backtest_id not in run.backtests:
        raise OrderError(404, "not_found", f"no backtest {backtest_id} in this run (only the last {KEPT_RESULTS} are kept)")
    return run.backtests[backtest_id]


def _store(run: Run, result: dict) -> dict:
    """Keep the result under the next ID, dropping the oldest beyond KEPT_RESULTS."""
    run.backtests_made += 1
    backtest_id = f"bt-{run.backtests_made}"
    run.backtests[backtest_id] = {"id": backtest_id, **result}
    while len(run.backtests) > KEPT_RESULTS:
        del run.backtests[next(iter(run.backtests))]
    return run.backtests[backtest_id]


def _csv(trades: list[dict]) -> str:
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=CSV_COLUMNS, lineterminator="\n")
    writer.writeheader()
    for trade in trades:
        writer.writerow({k: "" if trade[k] is None else trade[k] for k in CSV_COLUMNS})
    return out.getvalue()


def register_backtest_routes(exchange: FastAPI, engine: Engine, plumbing: Exchange) -> None:
    """Add POST /v1/backtests and its two read-back routes. Every request lands in the event log
    like any other, except a backtest whose run was replaced while it ran."""

    def create_blocking(request: Request, body: object) -> Response:
        with engine.lock:
            gate = plumbing.authorise(request, "read")
            logged_body = body if isinstance(body, dict) else None
            if gate.refusal is not None or body is None:
                response = gate.refusal or JSONResponse(
                    OrderError(400, "invalid_request", "the body must be JSON", field="body").body(), status_code=400
                )
                plumbing.record(request, gate, logged_body, response.status_code)
                return response
            data = gate.run.dataset()
        try:
            result, status = run_backtest(body, data), 201
        except BacktestError as error:
            result, status = error, error.status
        with engine.lock:
            if engine.run is not gate.run:
                message = "a scenario was loaded while the backtest ran, so its result was discarded; send it again"
                return JSONResponse({"code": "run_changed", "message": message}, status_code=409)
            response = _refusal(result) if status != 201 else JSONResponse(_store(gate.run, result), status_code=201)
            plumbing.record(request, gate, logged_body, response.status_code)
            return response

    @exchange.post("/v1/backtests")
    async def create(request: Request):
        raw = await request.body()
        try:
            body = json.loads(raw)
        except ValueError:
            body = None
        return await run_in_threadpool(create_blocking, request, body)

    @exchange.get("/v1/backtests/{backtest_id}")
    def read(request: Request, backtest_id: str):
        return plumbing.handle(request, "read", lambda run, now, key: (200, _stored(run, backtest_id)))

    @exchange.get("/v1/backtests/{backtest_id}/trades.csv")
    def trades_csv(request: Request, backtest_id: str):
        def work(run: Run, now, key):
            return Response(_csv(_stored(run, backtest_id)["trades"]), media_type="text/csv")
        return plumbing.handle(request, "read", work)
