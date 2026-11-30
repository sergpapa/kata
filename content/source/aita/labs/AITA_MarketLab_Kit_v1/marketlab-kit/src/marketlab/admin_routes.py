"""The admin API (MarketLab spec §3): what the grading kit and lessons use to load scenarios, drive
the clock and read the event log. It is served on its own port behind the admin token; the exchange
port never serves /admin, so a bot has no route to the scenario controls."""

from __future__ import annotations

import json

from fastapi import FastAPI, Request

from marketlab.engine import Engine, NoRun, Run
from marketlab.eventlog import EventLog, iso
from marketlab.http_common import error, secret_matches
from marketlab.scenario import ScenarioError


def register_admin(admin: FastAPI, engine: Engine, log: EventLog, token: str) -> None:
    """Add the /admin routes. Every one needs the admin token, and runs under the engine lock."""

    def authorised(request: Request) -> bool:
        return secret_matches(token, request.headers.get("X-ML-Admin", ""))

    def guarded(work):
        def endpoint(request: Request, payload: dict):
            if not authorised(request):
                return error(401, "unauthorized", "missing or wrong admin token")
            with engine.lock:
                try:
                    return work(payload)
                except NoRun:
                    return error(409, "no_run", "no scenario is loaded")
        return endpoint

    def status_view(run: Run) -> dict:
        now = run.catch_up()
        return {"scenario": run.scenario.id, "run_id": run.run_id, "state": run.state(), "now": iso(now), "end": iso(run.end)}

    def load(payload: dict):
        try:
            run = engine.load(str(payload.get("id", "")), bool(payload.get("manual_clock")), payload.get("pacing_s_per_virtual_min"))
        except ScenarioError as problem:
            return error(404, "not_found", str(problem))
        return {"run_id": run.run_id, "scenario": run.scenario.id, "start": iso(run.scenario.start), "end": iso(run.end)}

    def start(payload: dict):
        run = engine.current()
        run.clock.start()
        return status_view(run)

    def advance(payload: dict):
        run = engine.current()
        try:
            run.clock.advance(float(payload.get("minutes", 0)))
        except RuntimeError as problem:
            return error(409, "paced_clock", str(problem))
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
