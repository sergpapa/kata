"""Turn a backtest request into a checked plan, or refuse it naming the field (slice 2 spec, BT2)."""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import date, timedelta

from marketlab.backtest.dataset import Dataset
from marketlab.backtest.errors import BacktestError
from marketlab.instruments import load_instruments, load_venues

SWITCHES = ("lookahead", "survivorship", "zero_costs", "unadjusted_prices")
MAX_SWEEP = 100
MAX_WALK_FORWARD_RUNS = 2000  # windows x param_sets: keeps one request to seconds, not minutes
_TOP_LEVEL = {"template", "params", "from", "to", "bias", "walk_forward"}
# Each template's parameters and their kinds; `symbol`, `symbols` and `universe` are never swept.
TEMPLATES: dict[str, dict[str, str]] = {
    "sma_cross": {"symbol": "symbol", "fast": "length", "slow": "length"},
    "breakout": {"symbol": "symbol", "lookback": "length", "exit_lookback": "length"},
    "mean_reversion": {"symbol": "symbol", "rsi_length": "length", "entry": "level", "exit": "level"},
    "etf_rotation": {"symbols": "symbols", "lookback": "length", "rebalance_days": "length"},
    "equal_weight": {"universe": "universe", "rebalance_days": "length"},
}
_DEFAULTS = {"etf_rotation": {"symbols": ["EUX6.ML", "USX5.ML"]}}
UNSWEPT = {"symbol", "symbols", "universe"}


@dataclass(frozen=True)
class Plan:
    """A request that passed every check, with its defaults filled in: what the runner executes."""

    template: str
    params: dict
    start: date
    end: date
    bias: dict
    walk_forward: dict | None


def _refuse(field: str, message: str, status: int = 400) -> BacktestError:
    return BacktestError(status, field, message)


def _is_int(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _check_symbol(symbol: object, field: str, data: Dataset, survivorship: bool) -> str:
    if not isinstance(symbol, str):
        raise _refuse(field, "a symbol must be a string such as USX5.ML")
    instrument = load_instruments().get(symbol)
    if instrument is None:
        raise _refuse(field, f"unknown symbol {symbol}", 404)
    if not instrument.tradable:
        raise _refuse(field, f"{symbol} is a rate, not a tradable instrument")
    if symbol not in data.bars:
        raise _refuse(field, f"there is no history for {symbol}")
    if survivorship and symbol not in data.listed_now:
        raise _refuse(field, f"{symbol} is not in today's listing, and the survivorship switch is on")
    return symbol


def _check_params(template: str, raw: object, data: Dataset, survivorship: bool) -> dict:
    if not isinstance(raw, dict):
        raise _refuse("params", "params must be an object")
    kinds = TEMPLATES[template]
    for name in raw:
        if name not in kinds:
            raise _refuse(f"params.{name}", f"{template} has no parameter {name}; it takes {', '.join(kinds)}")
    params = {**_DEFAULTS.get(template, {}), **raw}
    for name, kind in kinds.items():
        field = f"params.{name}"
        if name not in params:
            raise _refuse(field, f"{template} needs {name}")
        value = params[name]
        if kind == "length" and not (_is_int(value) and value >= 1):
            raise _refuse(field, f"{name} must be a whole number of bars, 1 or more")
        if kind == "level" and not (isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) and 0 < value < 100):
            raise _refuse(field, f"{name} must be an RSI level between 0 and 100")
        if kind == "symbol":
            _check_symbol(value, field, data, survivorship)
        if kind == "symbols":
            if not isinstance(value, list) or not value:
                raise _refuse(field, "symbols must be a list of symbols")
            for symbol in value:
                _check_symbol(symbol, field, data, False)
        if kind == "universe":
            _check_universe(value, field, data)
    if template == "sma_cross" and params["fast"] >= params["slow"]:
        raise _refuse("params.fast", "fast must be shorter than slow")
    if template == "mean_reversion" and params["entry"] >= params["exit"]:
        raise _refuse("params.entry", "entry must be below exit")
    return params


def _check_universe(value: object, field: str, data: Dataset) -> None:
    if isinstance(value, str):
        if value not in load_venues():
            raise _refuse(field, f"universe must be a venue ({', '.join(load_venues())}) or a list of symbols")
        if not universe_members(value, data):
            raise _refuse(field, f"there is no history for any instrument on {value}")
        return
    if not isinstance(value, list) or not value:
        raise _refuse(field, "universe must be a venue code or a list of symbols")
    for symbol in value:
        _check_symbol(symbol, field, data, False)


def universe_members(universe: str | list[str], data: Dataset) -> list[str]:
    """The symbols a universe names: a venue's tradable instruments with history, or the list itself."""
    if isinstance(universe, list):
        return list(dict.fromkeys(universe))
    return [s for s, i in load_instruments().items() if i.venue == universe and i.tradable and s in data.bars]


def _check_bias(raw: object) -> dict:
    if raw is None:
        raw = {}
    if not isinstance(raw, dict):
        raise _refuse("bias", "bias must be an object")
    for name, value in raw.items():
        if name not in (*SWITCHES, "sweep"):
            raise _refuse(f"bias.{name}", f"there is no bias switch {name}")
        if name != "sweep" and not isinstance(value, bool):
            raise _refuse(f"bias.{name}", f"{name} must be true or false")
    sweep = raw.get("sweep", 1)
    if not (_is_int(sweep) and 1 <= sweep <= MAX_SWEEP):
        raise _refuse("bias.sweep", f"sweep must be a whole number from 1 to {MAX_SWEEP}")
    return {**{name: bool(raw.get(name, False)) for name in SWITCHES}, "sweep": sweep}


def _check_date(raw: object, field: str, default: date) -> date:
    if raw is None:
        return default
    if isinstance(raw, str):
        try:
            return date.fromisoformat(raw)
        except ValueError:
            pass
    raise _refuse(field, f"{field} must be a date like 2023-01-31")


def windows(start: date, end: date, train_days: int, test_days: int) -> list[tuple[date, date, date, date]]:
    """Walk-forward windows (train from, train to, test from, test to), all inclusive; complete ones only."""
    found, anchor = [], start
    while True:
        train_to = anchor + timedelta(days=train_days - 1)
        test_from, test_to = train_to + timedelta(days=1), train_to + timedelta(days=test_days)
        if test_to > end:
            return found
        found.append((anchor, train_to, test_from, test_to))
        anchor += timedelta(days=test_days)


def _check_walk_forward(raw: object, bias: dict, start: date, end: date) -> dict | None:
    if raw is None:
        return None
    if not isinstance(raw, dict):
        raise _refuse("walk_forward", "walk_forward must be an object")
    if bias["sweep"] > 1:
        raise _refuse("bias.sweep", "walk-forward searches its own parameter sets: use walk_forward.param_sets, not sweep")
    for name in raw:
        if name not in ("train_days", "test_days", "param_sets"):
            raise _refuse(f"walk_forward.{name}", f"walk_forward has no setting {name}")
    plan = {"train_days": raw.get("train_days"), "test_days": raw.get("test_days"), "param_sets": raw.get("param_sets", 20)}
    for name, value in plan.items():
        top = MAX_SWEEP if name == "param_sets" else 10**6
        if not (_is_int(value) and 1 <= value <= top):
            raise _refuse(f"walk_forward.{name}", f"{name} must be a whole number from 1 to {top}")
    found = windows(start, end, plan["train_days"], plan["test_days"])
    if not found:
        raise _refuse("walk_forward", f"no complete train and test window fits between {start} and {end}")
    if len(found) * plan["param_sets"] > MAX_WALK_FORWARD_RUNS:
        raise _refuse("walk_forward", f"{len(found)} windows x {plan['param_sets']} parameter sets is more than "
                      f"{MAX_WALK_FORWARD_RUNS} runs; use longer test windows or fewer sets")
    return plan


def parse(request: object, data: Dataset) -> Plan:
    """Check every field of a backtest request against `data` and resolve the defaults."""
    if not isinstance(request, dict):
        raise _refuse("body", "the body must be a JSON object")
    for name in request:
        if name not in _TOP_LEVEL:
            raise _refuse(name, f"a backtest request has no field {name}")
    template = request.get("template")
    if not isinstance(template, str) or template not in TEMPLATES:
        raise _refuse("template", f"template must be one of {', '.join(TEMPLATES)}")
    bias = _check_bias(request.get("bias"))
    params = _check_params(template, request.get("params"), data, bias["survivorship"])
    first_day = min(b.ts.date() for bars in data.bars.values() for b in bars[:1])
    start = _check_date(request.get("from"), "from", first_day)
    end = _check_date(request.get("to"), "to", data.last_day)
    if start < first_day:
        raise _refuse("from", f"the history starts on {first_day}")
    if end > data.last_day:
        raise _refuse("to", f"backtests may use history up to {data.last_day}; later days are the live market")
    if start >= end:
        raise _refuse("from", "from must be before to")
    walk_forward = _check_walk_forward(request.get("walk_forward"), bias, start, end)
    return Plan(template, params, start, end, bias, walk_forward)
