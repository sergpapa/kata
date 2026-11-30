"""Validate a backtest request and run it: once, as a sweep, or walk-forward (slice 2 spec, BT1-BT6)."""

from __future__ import annotations

from marketlab.backtest.dataset import Dataset
from marketlab.backtest.errors import BacktestError, NoBars
from marketlab.backtest.grids import PARAM_GRIDS
from marketlab.backtest.metrics import compute_metrics
from marketlab.backtest.prices import PriceBook
from marketlab.backtest.simulate import RunResult, simulate
from marketlab.backtest.validate import UNSWEPT, Plan, parse, windows


def candidates(plan: Plan, limit: int) -> list[dict]:
    """The requested parameter set, then the template's grid in order without repeating it."""
    fixed = {k: v for k, v in plan.params.items() if k in UNSWEPT}
    requested = {k: v for k, v in plan.params.items() if k not in UNSWEPT}
    found = [requested] + [g for g in PARAM_GRIDS[plan.template] if g != requested]
    return [{**fixed, **c} for c in found[:limit]]


def _sharpe(run: RunResult) -> float:
    value = compute_metrics(run.curve, run.realised)["sharpe"]
    return float("-inf") if value is None else value


def _best(plan: Plan, book: PriceBook, sets: list[dict], start, end) -> tuple[dict, RunResult]:
    """The set with the highest Sharpe over [start, end]; a tie goes to the earlier set."""
    best = None
    for params in sets:
        run = simulate(plan.template, params, plan.bias, book, start, end)
        score = _sharpe(run)
        if best is None or score > best[0]:
            best = (score, params, run)
    return best[1], best[2]


def _metrics(curve, realised, trades: list[dict], fees: float, tried: int) -> dict:
    found = {k: None if v is None else round(v, 6) for k, v in compute_metrics(curve, realised).items()}
    return {**found, "trades": len(trades), "fees_eur": round(fees, 2), "parameter_sets_tried": tried}


def _run_metrics(run: RunResult, tried: int) -> dict:
    return _metrics(run.curve, run.realised, run.trades, run.fees, tried)


def _curve(points) -> list[dict]:
    return [{"date": day.isoformat(), "equity_eur": round(value, 2)} for day, value in points]


def _walk_forward(plan: Plan, book: PriceBook) -> dict:
    sets = candidates(plan, plan.walk_forward["param_sets"])
    found, chain, trades, realised, fees = [], [], [], [], 0.0
    for train_from, train_to, test_from, test_to in windows(plan.start, plan.end, plan.walk_forward["train_days"], plan.walk_forward["test_days"]):
        try:
            params, train = _best(plan, book, sets, train_from, train_to)
            test = simulate(plan.template, params, plan.bias, book, test_from, test_to)
        except NoBars:
            continue  # a window before the first bar or after a delisting has nothing to learn or test
        found.append({
            "train_from": train_from.isoformat(), "train_to": train_to.isoformat(),
            "test_from": test_from.isoformat(), "test_to": test_to.isoformat(),
            "best_params": params, "train_metrics": _run_metrics(train, len(sets)), "test_metrics": _run_metrics(test, 1),
        })
        level, first = (chain[-1][1] if chain else test.curve[0][1]), test.curve[0][1]
        chain += [(day, level * value / first) for day, value in test.curve]
        trades += test.trades
        realised += test.realised
        fees += test.fees
    if not found:
        raise BacktestError(400, "walk_forward", "no window has bars to train and test on")
    return {
        "params": plan.params,
        "equity_curve": _curve(chain),
        "trades": trades,
        "metrics": _metrics(chain, realised, trades, fees, len(sets) * len(found)),
        "walk_forward": {**plan.walk_forward, "windows": found},
    }


def run_backtest(request: dict, data: Dataset) -> dict:
    """Run one backtest request over `data` and return the result body, without its `id`.

    Raises BacktestError naming the field for any request it refuses.
    """
    plan = parse(request, data)
    book = PriceBook(data)
    head = {"template": plan.template, "requested_params": plan.params, "from": plan.start.isoformat(),
            "to": plan.end.isoformat(), "bias": plan.bias}
    if plan.walk_forward is not None:
        return {**head, **_walk_forward(plan, book)}
    sets = candidates(plan, plan.bias["sweep"])
    params, run = _best(plan, book, sets, plan.start, plan.end)
    return {**head, "params": params, "equity_curve": _curve(run.curve), "trades": run.trades,
            "metrics": _run_metrics(run, len(sets)), "walk_forward": None}
