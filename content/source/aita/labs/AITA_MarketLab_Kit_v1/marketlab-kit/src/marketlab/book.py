"""The learner's account at MarketLab: orders, fills, fees, currency conversion and positions.

Rules pinned by the slice spec ("Rules settled at PRE"): a marketable order fills at once at the ask
or bid as a taker; a resting limit fills at its own price as a maker on the first later minute bar
that crosses it; buying USD converts euros at the EURUSD bid plus 0.25%; holdings are valued at mid.
"""

from __future__ import annotations

import re
from datetime import UTC, datetime, timedelta
from decimal import Decimal, InvalidOperation

from marketlab.eventlog import EventLog, iso
from marketlab.instruments import FEES, FX_CONVERSION_FEE, STARTING_CASH_EUR, load_instruments, load_venues
from marketlab.market import MarketData
from marketlab.models import Bar
from marketlab.sessions import venue_state

FX = "EURUSD.ML"
SIDES, TYPES, TIFS = {"buy", "sell"}, {"market", "limit"}, {"day", "gtc", "ioc"}


class OrderError(Exception):
    """An API refusal: the HTTP status, the error code, and optionally the order's rejection reason or
    the request field to blame."""

    def __init__(self, status: int, code: str, message: str, reason: str | None = None, field: str | None = None) -> None:
        super().__init__(message)
        self.status, self.code, self.message, self.reason, self.field = status, code, message, reason, field

    def body(self) -> dict:
        body = {"code": self.code, "message": self.message}
        if self.reason:
            body["reason"] = self.reason
        if self.field:
            body["field"] = self.field
        return body


def _invalid(message: str) -> OrderError:
    return OrderError(400, "invalid_request", message)


CLIENT_ID = re.compile(r"^[A-Za-z0-9._:-]{1,64}$")


def _decimal(value: object, name: str) -> Decimal:
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        raise _invalid(f"{name} must be a number")
    try:
        number = Decimal(str(value))
    except InvalidOperation:
        raise _invalid(f"{name} must be a number") from None
    if not number.is_finite():
        raise _invalid(f"{name} must be a finite number")
    return number


def num(value: Decimal) -> float:
    return float(value)


class Book:
    """The account for one run. Cash is not reserved for resting orders: it is checked when an order
    is placed and again when it fills, and a resting buy that can no longer be paid for is cancelled."""

    def __init__(self, market: MarketData, log: EventLog) -> None:
        self.market, self.log = market, log
        self.cash = {"EUR": STARTING_CASH_EUR, "USD": Decimal(0)}
        self.positions: dict[str, dict] = {}
        self.orders: dict[str, dict] = {}
        self.by_client_id: dict[str, list[str]] = {}
        self.fees_paid = Decimal(0)

    # validation and placement

    def validate(self, body: object) -> dict:
        if not isinstance(body, dict):
            raise _invalid("the body must be a JSON object")
        cid = body.get("client_order_id")
        if not isinstance(cid, str) or not CLIENT_ID.match(cid):
            raise _invalid("client_order_id is required: 1-64 characters from A-Z a-z 0-9 . _ : -")
        symbol = body.get("symbol")
        if not isinstance(symbol, str):
            raise _invalid("symbol is required")
        instrument = load_instruments().get(symbol)
        if instrument is None:
            raise OrderError(404, "not_found", f"unknown symbol {symbol}")
        if not instrument.tradable:
            raise _invalid(f"{symbol} is a rate, not a tradable instrument")
        side, kind, tif = body.get("side"), body.get("type"), body.get("tif", "day")
        if side not in SIDES:
            raise _invalid("side must be buy or sell")
        if kind == "stop":
            raise _invalid("stop orders arrive with release R1")
        if kind not in TYPES:
            raise _invalid("type must be market or limit")
        if tif not in TIFS:
            raise _invalid("tif must be day, gtc or ioc")
        qty = _decimal(body.get("qty"), "qty")
        if qty <= 0 or qty % instrument.lot != 0:
            raise _invalid(f"qty must be a positive multiple of the lot size {instrument.lot}")
        limit = None
        if kind == "limit":
            if body.get("limit_price") is None:
                raise _invalid("limit orders need limit_price")
            limit = _decimal(body["limit_price"], "limit_price")
            if limit <= 0 or limit % instrument.tick != 0:
                raise _invalid(f"limit_price must be positive and on the tick size {instrument.tick}")
        return {"client_order_id": cid, "symbol": symbol, "side": side, "type": kind, "tif": tif, "qty": qty, "limit_price": limit}

    def place(self, order: dict, now: datetime, key_id: str) -> dict:
        symbol, side, qty = order["symbol"], order["side"], order["qty"]
        instrument = load_instruments()[symbol]
        if instrument.delisted_on is not None and instrument.delisted_on <= now.date():
            self._reject(order, now, key_id, "delisted", f"{symbol} was delisted on {instrument.delisted_on}")
        venue = load_venues()[instrument.venue]
        if not venue_state(venue, now).open:
            self._reject(order, now, key_id, "market_closed", f"{venue.code} is closed")
        quote = self.market.quote(symbol, now)
        touch = quote["ask"] if side == "buy" else quote["bid"]
        marketable = order["type"] == "market" or (
            order["limit_price"] >= touch if side == "buy" else order["limit_price"] <= touch
        )
        price = touch if marketable else order["limit_price"]
        if side == "sell" and qty > self._sellable(symbol):
            self._reject(order, now, key_id, "insufficient_position", "short selling is not allowed")
        if side == "buy" and not self._affordable(symbol, qty, price, "taker" if marketable else "maker", now):
            self._reject(order, now, key_id, "insufficient_funds", "not enough cash for this order and its fees")
        record = self._create(order, now, key_id)
        if marketable:
            self._fill(record, price, "taker", now)
        elif order["tif"] == "ioc":
            record["status"] = "cancelled"
            self.log.append("cancel", now, self.view(record), key_id)
        return record

    def _reject(self, order: dict, now: datetime, key_id: str, reason: str, message: str) -> None:
        data = {"client_order_id": order["client_order_id"], "symbol": order["symbol"], "reason": reason}
        self.log.append("reject", now, data, key_id)
        raise OrderError(422, "rejected", message, reason)

    def _create(self, order: dict, now: datetime, key_id: str) -> dict:
        order_id = f"ord-{len(self.orders) + 1:06d}"
        # A resting order may only fill on bars that started after it existed: the bar in progress
        # at placement holds earlier prices, and filling on them would be a look-ahead fill.
        minute = now.replace(second=0, microsecond=0)
        first_unseen_bar_end = minute if now == minute else minute + timedelta(minutes=1)
        record = {**order, "id": order_id, "status": "open", "filled_qty": Decimal(0), "avg_price": None,
                  "created_vts": now, "checked_until": first_unseen_bar_end, "fills": []}
        self.orders[order_id] = record
        self.by_client_id.setdefault(order["client_order_id"], []).append(order_id)
        self.log.append("order", now, self.view(record), key_id)
        return record

    # money

    def _fee(self, symbol: str, notional: Decimal, role: str) -> Decimal:
        table = FEES[load_instruments()[symbol].venue]
        return notional * table[role] + table["commission"]

    def _eur_for_usd(self, usd: Decimal, now: datetime) -> Decimal:
        return usd / self.market.quote(FX, now)["bid"] * (1 + FX_CONVERSION_FEE)

    def _affordable(self, symbol: str, qty: Decimal, price: Decimal, role: str, now: datetime) -> bool:
        cost = qty * price + self._fee(symbol, qty * price, role)
        if load_instruments()[symbol].currency == "EUR":
            return cost <= self.cash["EUR"]
        shortfall = max(cost - self.cash["USD"], Decimal(0))
        return self._eur_for_usd(shortfall, now) <= self.cash["EUR"]

    def _sellable(self, symbol: str) -> Decimal:
        held = self.positions.get(symbol, {}).get("qty", Decimal(0))
        resting = sum((o["qty"] - o["filled_qty"] for o in self.open_orders() if o["symbol"] == symbol and o["side"] == "sell"), Decimal(0))
        return held - resting

    def _fill(self, record: dict, price: Decimal, role: str, at: datetime) -> None:
        symbol, qty = record["symbol"], record["qty"] - record["filled_qty"]
        currency = load_instruments()[symbol].currency
        notional = qty * price
        fee = self._fee(symbol, notional, role)
        if record["side"] == "buy":
            cost = notional + fee
            if currency == "USD" and cost > self.cash["USD"]:
                shortfall = cost - self.cash["USD"]
                self.cash["EUR"] -= self._eur_for_usd(shortfall, at)
                self.cash["USD"] += shortfall
            self.cash[currency] -= cost
            position = self.positions.setdefault(symbol, {"qty": Decimal(0), "cost": Decimal(0)})
            position["qty"] += qty
            position["cost"] += notional
        else:
            self.cash[currency] += notional - fee
            position = self.positions[symbol]
            position["cost"] -= position["cost"] * qty / position["qty"]
            position["qty"] -= qty
            if position["qty"] == 0:
                del self.positions[symbol]
        self.fees_paid += fee
        record["filled_qty"] += qty
        record["avg_price"] = price
        record["status"] = "filled"
        fill = {"vts": at, "qty": qty, "price": price, "fee": fee}
        record["fills"].append(fill)
        self.log.append("fill", at, {"order_id": record["id"], "client_order_id": record["client_order_id"], "symbol": symbol,
                                     "side": record["side"], "qty": num(qty), "price": num(price), "fee": num(fee), "currency": currency})

    # resting orders

    def open_orders(self) -> list[dict]:
        return [o for o in self.orders.values() if o["status"] == "open"]

    def try_fill_resting(self, record: dict, bar: Bar) -> None:
        limit = record["limit_price"]
        crossed = bar.low <= limit if record["side"] == "buy" else bar.high >= limit
        record["checked_until"] = bar.end
        if not crossed:
            return
        if record["side"] == "buy" and not self._affordable(record["symbol"], record["qty"], limit, "maker", bar.end):
            record["status"] = "cancelled"
            self.log.append("cancel", bar.end, {**self.view(record), "reason": "insufficient_funds"})
            return
        self._fill(record, limit, "maker", bar.end)

    def expiry(self, record: dict) -> datetime | None:
        if record["tif"] != "day":
            return None
        venue = load_venues()[load_instruments()[record["symbol"]].venue]
        if venue.always_open:
            created = record["created_vts"]
            return datetime(created.year, created.month, created.day, tzinfo=UTC) + timedelta(days=1)
        return venue_state(venue, record["created_vts"]).next_close

    def expire(self, record: dict, at: datetime) -> None:
        record["status"] = "expired"
        self.log.append("expire", at, self.view(record))

    def cancel(self, record: dict, now: datetime, key_id: str) -> dict:
        if record["status"] == "open":
            record["status"] = "cancelled"
            self.log.append("cancel", now, self.view(record), key_id)
        return record

    # views

    def view(self, record: dict) -> dict:
        return {
            "id": record["id"], "client_order_id": record["client_order_id"], "symbol": record["symbol"],
            "side": record["side"], "type": record["type"], "tif": record["tif"], "qty": num(record["qty"]),
            "limit_price": num(record["limit_price"]) if record["limit_price"] is not None else None,
            "status": record["status"], "filled_qty": num(record["filled_qty"]),
            "avg_price": num(record["avg_price"]) if record["avg_price"] is not None else None,
            "created_vts": iso(record["created_vts"]),
            "fills": [{"vts": iso(f["vts"]), "qty": num(f["qty"]), "price": num(f["price"]), "fee": num(f["fee"])} for f in record["fills"]],
        }

    def value_eur(self, symbol: str, qty: Decimal, now: datetime) -> Decimal:
        value = qty * self.market.mid(symbol, now)
        if load_instruments()[symbol].currency == "USD":
            value /= self.market.mid(FX, now)
        return value

    def positions_view(self, now: datetime) -> list[dict]:
        return [
            {"symbol": s, "qty": num(p["qty"]), "avg_price": num(p["cost"] / p["qty"]), "market_value_eur": num(self.value_eur(s, p["qty"], now))}
            for s, p in sorted(self.positions.items())
        ]

    def account_view(self, now: datetime) -> dict:
        equity = self.cash["EUR"] + self.cash["USD"] / self.market.mid(FX, now)
        equity += sum((self.value_eur(s, p["qty"], now) for s, p in self.positions.items()), Decimal(0))
        return {"cash": {c: num(v) for c, v in self.cash.items()}, "equity_eur": num(equity), "fees_paid": num(self.fees_paid)}
