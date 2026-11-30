"""The Gate's HTTP API in pass-through mode (Risk Gate spec §5, slice 1).

Pass-through still guards the two things that cannot wait for limits: the key never leaves the Gate,
and an order whose outcome is unknown is looked up, never blindly sent again (spec §2, rule 6).
"""

from __future__ import annotations

import asyncio
import hmac
import json
import re
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from risk_gate.audit import AuditLog
from risk_gate.config import GateConfig
from risk_gate.store import FORWARDED, REJECTED, UNSURE, OrderStore
from risk_gate.venue import MarketLabVenue, VenueError, VenueTimeout

RETRY_AFTER_S = 2
# The same safe set MarketLab accepts: an ID that could change a URL path must never reach a lookup.
CLIENT_ID = re.compile(r"^[A-Za-z0-9._:-]{1,64}$")


@dataclass(frozen=True)
class Token:
    name: str
    scopes: frozenset[str]


class Invalid(Exception):
    def __init__(self, field: str, message: str) -> None:
        super().__init__(message)
        self.field, self.message = field, message


def _number(body: dict, field: str) -> Decimal:
    value = body.get(field)
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        raise Invalid(field, f"{field} must be a number")
    try:
        number = Decimal(str(value))
    except InvalidOperation:
        raise Invalid(field, f"{field} must be a number") from None
    if not number.is_finite():
        raise Invalid(field, f"{field} must be a finite number")
    if number <= 0:
        raise Invalid(field, f"{field} must be positive")
    return number


def validate(body: object) -> dict:
    """The order the Gate will forward, built from known fields only."""
    if not isinstance(body, dict):
        raise Invalid("body", "the body must be a JSON object")
    for field in ("signal_id", "client_order_id", "symbol"):
        if not isinstance(body.get(field), str) or not body[field]:
            raise Invalid(field, f"{field} is required")
    if not CLIENT_ID.match(body["client_order_id"]):
        raise Invalid("client_order_id", "client_order_id is 1-64 characters from A-Z a-z 0-9 . _ : -")
    if body.get("side") not in ("buy", "sell"):
        raise Invalid("side", "side must be buy or sell")
    if body.get("type") not in ("market", "limit"):
        raise Invalid("type", "type must be market or limit")
    if body.get("tif", "day") not in ("day", "gtc", "ioc"):
        raise Invalid("tif", "tif must be day, gtc or ioc")
    _number(body, "qty")
    order = {k: body[k] for k in ("client_order_id", "symbol", "side", "type", "qty")}
    order["tif"] = body.get("tif", "day")
    if body["type"] == "limit":
        _number(body, "limit_price")
        order["limit_price"] = body["limit_price"]
    return order


def create_app(config: GateConfig, venue: MarketLabVenue, tokens: dict[str, Token]) -> FastAPI:
    """`tokens` maps each bearer token's secret to its name and scopes."""
    app = FastAPI(title="Risk Gate", docs_url=None, redoc_url=None, openapi_url=None)
    store = OrderStore(config.store_path)
    audit = AuditLog(config.audit_path)
    order_lock = asyncio.Lock()

    def token_of(request: Request) -> Token | None:
        header = request.headers.get("Authorization", "")
        presented = (header[7:] if header.startswith("Bearer ") else "").encode("latin-1", errors="replace")
        return next((t for secret, t in tokens.items() if presented and hmac.compare_digest(secret.encode("utf-8"), presented)), None)

    def record(client: Token, action: str, outcome: str, **fields) -> None:
        audit.append({"client": client.name, "action": action, "outcome": outcome, **fields})

    def unauthorised() -> JSONResponse:
        return JSONResponse({"outcome": "unauthorized", "message": "missing or unknown token"}, status_code=401)

    def forbidden(scope: str) -> JSONResponse:
        return JSONResponse({"outcome": "forbidden", "message": f"this token lacks the {scope} scope"}, status_code=403)

    async def json_body(request: Request) -> object:
        try:
            return json.loads(await request.body())
        except ValueError:
            return None

    @app.post("/v1/orders")
    async def place(request: Request):
        client = token_of(request)
        if client is None:
            return unauthorised()
        body = await json_body(request)
        ids = {k: body.get(k) for k in ("signal_id", "client_order_id")} if isinstance(body, dict) else {}
        if "trade" not in client.scopes:
            record(client, "order", "forbidden", **ids)
            return forbidden("trade")
        try:
            order = validate(body)
        except Invalid as error:
            record(client, "order", "invalid", field=error.field, **ids)
            return JSONResponse({"outcome": "invalid", "field": error.field, "message": error.message}, status_code=400)
        async with order_lock:
            return await _place(client, body["signal_id"], order)

    async def _place(client: Token, signal_id: str, order: dict) -> JSONResponse:
        cid = order["client_order_id"]
        ids = {"signal_id": signal_id, "client_order_id": cid}
        known = store.get(cid)
        if known and known["state"] in (FORWARDED, REJECTED):
            record(client, "order", "duplicate", venue_order_id=known["body"].get("id"), sent=False, **ids)
            if known["state"] == FORWARDED:
                return JSONResponse({"outcome": "duplicate", "order": known["body"]}, status_code=200)
            return JSONResponse({**known["body"], "replayed": True}, status_code=422)
        if known:
            found = await _lookup(cid)
            if found == "unsure":
                return _unsure(client, ids, sent=False)
            if found is not None:
                return _forwarded(client, signal_id, found, ids, sent=False)
        store.put(cid, signal_id, UNSURE, 503, {})
        try:
            placed = await venue.place_order(order)
        except VenueTimeout:
            found = await _lookup(cid)
            if found is None or found == "unsure":
                return _unsure(client, ids, sent=True)
            return _forwarded(client, signal_id, found, ids, sent=True)
        except VenueError as error:
            if error.status == 429 or error.status >= 500:
                return _unsure(client, ids, sent=True, venue_status=error.status)
            body = {"outcome": "venue_rejected", "venue_code": error.code, "message": error.body.get("message", "")}
            store.put(cid, signal_id, REJECTED, 422, body)
            record(client, "order", "venue_rejected", venue_status=error.status, venue_code=error.code, sent=True, **ids)
            return JSONResponse(body, status_code=422)
        return _forwarded(client, signal_id, placed, ids, sent=True)

    async def _lookup(cid: str) -> dict | None | str:
        try:
            return await venue.order_by_client_id(cid)
        except (VenueTimeout, VenueError):
            return "unsure"

    # `sent` says whether this request actually sent the order to the venue. A lookup that finds or
    # misses an earlier order is not a new attempt, and grading must not count it as one.
    def _forwarded(client: Token, signal_id: str, placed: dict, ids: dict, sent: bool) -> JSONResponse:
        store.put(ids["client_order_id"], signal_id, FORWARDED, 201, placed)
        record(client, "order", "forwarded", venue_order_id=placed.get("id"), sent=sent, **ids)
        return JSONResponse({"outcome": "forwarded", "order": placed}, status_code=201)

    def _unsure(client: Token, ids: dict, sent: bool, venue_status: int | None = None) -> JSONResponse:
        record(client, "order", "venue_unsure", venue_status=venue_status, sent=sent, **ids)
        body = {"outcome": "venue_unsure", "retry_after_s": RETRY_AFTER_S,
                "message": "the venue's answer is unknown; retry with the same client_order_id"}
        return JSONResponse(body, status_code=503)

    async def _cancel(request: Request, action: str, call, venue_order_id: str | None = None) -> JSONResponse:
        client = token_of(request)
        if client is None:
            return unauthorised()
        if "trade" not in client.scopes:
            record(client, action, "forbidden", venue_order_id=venue_order_id)
            return forbidden("trade")
        try:
            result = await call()
        except VenueTimeout:
            record(client, action, "venue_unsure", venue_order_id=venue_order_id)
            return JSONResponse({"outcome": "venue_unsure", "retry_after_s": RETRY_AFTER_S}, status_code=503)
        except VenueError as error:
            record(client, action, "venue_rejected", venue_order_id=venue_order_id, venue_code=error.code)
            return JSONResponse({"outcome": "venue_rejected", "venue_code": error.code}, status_code=error.status)
        record(client, action, "forwarded", venue_order_id=venue_order_id)
        return JSONResponse({"outcome": "forwarded", "result": result}, status_code=200)

    @app.delete("/v1/orders/{order_id}")
    async def cancel_one(request: Request, order_id: str):
        return await _cancel(request, "cancel", lambda: venue.cancel(order_id), order_id)

    @app.delete("/v1/orders")
    async def cancel_all(request: Request):
        return await _cancel(request, "cancel_all", venue.cancel_all)

    @app.get("/v1/status")
    async def status(request: Request):
        client = token_of(request)
        if client is None:
            return unauthorised()
        base = {"mode": config.mode, "venue": config.adapter}
        try:
            positions = await venue.positions()
        except VenueTimeout:
            return JSONResponse({**base, "state": "venue_down"}, status_code=503)
        except VenueError as error:
            # The venue answered but has no positions to give (e.g. MarketLab before a scenario loads):
            # the Gate itself is ready, and says plainly what it could not read.
            return {**base, "state": "ready", "positions": None, "positions_error": error.code}
        return {**base, "state": "ready", "positions": positions}

    @app.get("/v1/audit")
    async def audit_records(request: Request, since: int = 0):
        if token_of(request) is None:
            return unauthorised()
        return {"records": audit.records(since)}

    return app
