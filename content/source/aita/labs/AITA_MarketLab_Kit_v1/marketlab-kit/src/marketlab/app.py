"""The two MarketLab web apps: the exchange API (bots, the Gate) and the admin API (the grading kit).

They share one engine, but only the admin app serves /admin, and it listens on its own port, so a
bot has no route to the scenario controls (MarketLab spec §3).
"""

from __future__ import annotations

import hmac
import json
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from marketlab.book import OrderError, num
from marketlab.engine import Engine, NoRun, Run
from marketlab.eventlog import EventLog, iso
from marketlab.instruments import load_instruments, load_venues
from marketlab.keys import ApiKey
from marketlab.scenario import ScenarioError
from marketlab.sessions import venue_state


@dataclass(frozen=True)
class Settings:
    keys: dict[str, ApiKey]
    admin_token: str
    db_path: Path
    scenarios_dir: Path
    startup_scenario: str | None


def secret_matches(secret: str, presented: str) -> bool:
    """Constant-time comparison that also copes with non-ASCII headers (Starlette decodes headers as
    latin-1; comparing such strings directly raises instead of failing)."""
    return hmac.compare_digest(secret.encode("utf-8"), presented.encode("latin-1", errors="replace"))


def _error(status: int, code: str, message: str, **extra) -> JSONResponse:
    return JSONResponse({"code": code, "message": message, **extra}, status_code=status)


def _parse_time(value: str | None) -> datetime | None:
    """Parse an ISO time from a query string. An unencoded `+` arrives as a space, so put it back."""
    if not value:
        return None
    text = value.strip().replace(" ", "+").replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        raise OrderError(400, "invalid_request", f"not an ISO 8601 time: {value!r}") from None
    if parsed.tzinfo is None:
        raise OrderError(400, "invalid_request", "times must carry a time zone, e.g. 2026-01-12T09:00:00Z")
    return parsed


def _bar(bar) -> dict:
    return {"ts": iso(bar.ts), "end": iso(bar.end), "open": num(bar.open), "high": num(bar.high),
            "low": num(bar.low), "close": num(bar.close), "volume": bar.volume}


def create_apps(settings: Settings) -> tuple[FastAPI, FastAPI]:
    """Return (exchange_app, admin_app). They share one engine; only the admin app serves /admin."""
    log = EventLog(settings.db_path)
    engine = Engine(log, settings.scenarios_dir)
    by_secret = {key.secret: key for key in settings.keys.values()}
    exchange = FastAPI(title="MarketLab exchange", docs_url=None, redoc_url=None, openapi_url=None)
    admin = FastAPI(title="MarketLab admin", docs_url=None, redoc_url=None, openapi_url=None)

    def handle(request: Request, scope: str, work, body: dict | None = None, needs_run: bool = True) -> JSONResponse:
        """Authenticate, catch up the run, do the work, and log the request with its outcome."""
        with engine.lock:
            key = next((k for s, k in by_secret.items() if secret_matches(s, request.headers.get("X-ML-Key", ""))), None)
            run = engine.run
            now = run.catch_up() if run else None
            if key is None:
                response = _error(401, "unauthorized", "missing or unknown API key")
            elif scope not in key.scopes:
                response = _error(403, "forbidden_scope", f"this key lacks the {scope} scope")
            elif run is None and needs_run:
                response = _error(503, "unavailable", "no scenario is loaded")
            else:
                try:
                    status, payload = work(run, now, key)
                    response = JSONResponse(payload, status_code=status)
                except OrderError as error:
                    response = JSONResponse(error.body(), status_code=error.status)
            log_time = now or datetime.fromisoformat("1970-01-01T00:00:00+00:00")
            log.append("request", log_time, body, key.name if key else None, request.method, request.url.path, response.status_code)
            return response

    @exchange.get("/v1/clock")
    def clock(request: Request):
        def work(run: Run, now, key):
            venues = {}
            for code, venue in load_venues().items():
                state = venue_state(venue, now)
                venues[code] = {"open": state.open, "next_open": iso(state.next_open) if state.next_open else None,
                                "next_close": iso(state.next_close) if state.next_close else None}
            return 200, {"now": iso(now), "venues": venues}
        return handle(request, "read", work)

    @exchange.get("/v1/keys/self")
    def keys_self(request: Request):
        work = lambda run, now, key: (200, {"name": key.name, "scopes": sorted(key.scopes)})  # noqa: E731
        return handle(request, "read", work, needs_run=False)

    @exchange.get("/v1/instruments")
    def instruments(request: Request):
        def work(run, now, key):
            listed = [{"symbol": i.symbol, "kind": i.kind, "venue": i.venue, "currency": i.currency, "tick": num(i.tick),
                       "lot": num(i.lot), "tradable": i.tradable, "status": "listed"} for i in load_instruments().values()]
            return 200, {"instruments": listed}
        return handle(request, "read", work)

    @exchange.get("/v1/quotes/{symbol}")
    def quotes(request: Request, symbol: str):
        def work(run: Run, now, key):
            if symbol not in load_instruments():
                raise OrderError(404, "not_found", f"unknown symbol {symbol}")
            q = run.market.quote(symbol, now)
            return 200, {**{k: num(q[k]) for k in ("bid", "ask", "last")}, "symbol": symbol,
                         "bid_size": q["bid_size"], "ask_size": q["ask_size"], "ts": iso(q["ts"])}
        return handle(request, "read", work)

    @exchange.get("/v1/bars/{symbol}")
    def bars(request: Request, symbol: str, tf: str = "1m"):
        def work(run: Run, now, key):
            if symbol not in load_instruments():
                raise OrderError(404, "not_found", f"unknown symbol {symbol}")
            if tf not in ("1m", "1d"):
                raise OrderError(400, "invalid_request", "tf must be 1m or 1d")
            start, until = _parse_time(request.query_params.get("from")), _parse_time(request.query_params.get("to"))
            return 200, {"bars": [_bar(b) for b in run.market.bars(symbol, tf, now, start, until)]}
        return handle(request, "read", work)

    @exchange.get("/v1/account")
    def account(request: Request):
        return handle(request, "read", lambda run, now, key: (200, run.book.account_view(now)))

    @exchange.get("/v1/positions")
    def positions(request: Request):
        return handle(request, "read", lambda run, now, key: (200, {"positions": run.book.positions_view(now)}))

    @exchange.post("/v1/orders")
    async def place_order(request: Request):
        raw = await request.body()
        try:
            body = json.loads(raw)
        except ValueError:
            body = None

        def work(run: Run, now, key):
            if body is None:
                raise OrderError(400, "invalid_request", "the body must be JSON")
            order = run.book.validate(body)
            return 201, run.book.view(run.book.place(order, now, key.name))
        return handle(request, "trade", work, body if isinstance(body, dict) else None)

    @exchange.get("/v1/orders")
    def list_orders(request: Request, status: str = "all"):
        def work(run: Run, now, key):
            records = run.book.open_orders() if status == "open" else list(run.book.orders.values())
            return 200, {"orders": [run.book.view(r) for r in records]}
        return handle(request, "read", work)

    @exchange.get("/v1/orders/by-client-id/{client_order_id}")
    def by_client_id(request: Request, client_order_id: str):
        def work(run: Run, now, key):
            ids = run.book.by_client_id.get(client_order_id)
            if not ids:
                raise OrderError(404, "not_found", "no order has that client order ID")
            return 200, {**run.book.view(run.book.orders[ids[0]]), "duplicates": len(ids) - 1}
        return handle(request, "read", work)

    @exchange.get("/v1/orders/{order_id}")
    def get_order(request: Request, order_id: str):
        def work(run: Run, now, key):
            if order_id not in run.book.orders:
                raise OrderError(404, "not_found", "unknown order")
            return 200, run.book.view(run.book.orders[order_id])
        return handle(request, "read", work)

    @exchange.delete("/v1/orders/{order_id}")
    def cancel_order(request: Request, order_id: str):
        def work(run: Run, now, key):
            if order_id not in run.book.orders:
                raise OrderError(404, "not_found", "unknown order")
            return 200, run.book.view(run.book.cancel(run.book.orders[order_id], now, key.name))
        return handle(request, "trade", work)

    @exchange.delete("/v1/orders")
    def cancel_all(request: Request):
        def work(run: Run, now, key):
            cancelled = [run.book.view(run.book.cancel(r, now, key.name)) for r in run.book.open_orders()]
            return 200, {"cancelled": cancelled}
        return handle(request, "trade", work)

    @exchange.get("/v1/drill/signals")
    def drill_signals(request: Request):
        def work(run: Run, now, key):
            since = _parse_time(request.query_params.get("since"))
            signals = [s for s in run.published if since is None or _parse_time(s["published_at"]) > since]
            return 200, {"signals": signals}
        return handle(request, "read", work)

    _register_admin(admin, engine, log, settings.admin_token)
    return exchange, admin


def _register_admin(admin: FastAPI, engine: Engine, log: EventLog, token: str) -> None:
    def authorised(request: Request) -> bool:
        return secret_matches(token, request.headers.get("X-ML-Admin", ""))

    def guarded(work):
        def endpoint(request: Request, payload: dict):
            if not authorised(request):
                return _error(401, "unauthorized", "missing or wrong admin token")
            with engine.lock:
                try:
                    return work(payload)
                except NoRun:
                    return _error(409, "no_run", "no scenario is loaded")
        return endpoint

    def status_view(run: Run) -> dict:
        now = run.catch_up()
        return {"scenario": run.scenario.id, "run_id": run.run_id, "state": run.state(), "now": iso(now), "end": iso(run.end)}

    def load(payload: dict):
        try:
            run = engine.load(str(payload.get("id", "")), bool(payload.get("manual_clock")), payload.get("pacing_s_per_virtual_min"))
        except ScenarioError as error:
            return _error(404, "not_found", str(error))
        return {"run_id": run.run_id, "scenario": run.scenario.id, "start": iso(run.scenario.start), "end": iso(run.end)}

    def start(payload: dict):
        run = engine.current()
        run.clock.start()
        return status_view(run)

    def advance(payload: dict):
        run = engine.current()
        try:
            run.clock.advance(float(payload.get("minutes", 0)))
        except RuntimeError as error:
            return _error(409, "paced_clock", str(error))
        return status_view(run)

    def events(payload: dict):
        engine.current().catch_up()
        return {"events": log.since(int(payload.get("since_seq", 0)))}

    def account(payload: dict):
        run = engine.current()
        now = run.catch_up()
        return {**run.book.account_view(now), "positions": run.book.positions_view(now)}

    async def body_of(request: Request) -> dict:
        raw = await request.body()
        try:
            data = json.loads(raw) if raw else {}
        except ValueError:
            data = {}
        return data if isinstance(data, dict) else {}

    for path, work in (("/admin/scenario", load), ("/admin/start", start), ("/admin/clock/advance", advance)):
        handler = guarded(work)

        async def post(request: Request, handler=handler):
            return handler(request, await body_of(request))
        admin.post(path)(post)

    for path, work in (("/admin/status", lambda p: status_view(engine.current())), ("/admin/events", events), ("/admin/account", account)):
        handler = guarded(work)

        def get(request: Request, handler=handler):
            return handler(request, dict(request.query_params))
        admin.get(path)(get)
