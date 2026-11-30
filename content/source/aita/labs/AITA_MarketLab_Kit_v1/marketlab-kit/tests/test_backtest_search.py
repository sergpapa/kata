"""BT2 validation, BT5 sweep and BT6 walk-forward on hand-made data."""

from __future__ import annotations

import pytest

from handmade import CLOSES, OPENS, dataset, iso_day, request, series, walk
from marketlab.backtest import PARAM_GRIDS, BacktestError, run_backtest


WALK = dataset({"EUX6.ML": series(walk(200, 1))})
MR = {"symbol": "EUX6.ML", "rsi_length": 2, "entry": 10, "exit": 70}


def _sharpe(result) -> float:
    value = result["metrics"]["sharpe"]
    return float("-inf") if value is None else value


def test_sweep_reports_the_best_of_the_first_n_sets():
    swept = run_backtest(request("mean_reversion", MR, bias={"sweep": 10}), WALK)
    assert swept["metrics"]["parameter_sets_tried"] == 10
    assert swept["requested_params"] == MR
    candidates = [{k: v for k, v in MR.items() if k != "symbol"}]
    candidates += [g for g in PARAM_GRIDS["mean_reversion"] if g != candidates[0]][:9]
    runs = [run_backtest(request("mean_reversion", {"symbol": "EUX6.ML", **c}), WALK) for c in candidates]
    best = max(range(10), key=lambda i: (_sharpe(runs[i]), -i))
    assert swept["params"] == {"symbol": "EUX6.ML", **candidates[best]}
    assert swept["metrics"]["sharpe"] == runs[best]["metrics"]["sharpe"]


def test_sweep_stops_at_the_end_of_the_grid():
    params = {"universe": ["EUX6.ML"], "rebalance_days": 21}
    swept = run_backtest(request("equal_weight", params, bias={"sweep": 50}), WALK)
    assert swept["metrics"]["parameter_sets_tried"] == 7


@pytest.mark.parametrize("sweep", [1, 100])
def test_sweep_accepts_its_bounds(sweep):
    assert run_backtest(request("mean_reversion", MR, bias={"sweep": sweep}), WALK)["metrics"]["parameter_sets_tried"] == sweep


def test_the_grids_match_the_spec_table():
    sizes = {name: len(grid) for name, grid in PARAM_GRIDS.items()}
    assert sizes == {"sma_cross": 34, "breakout": 35, "mean_reversion": 180, "etf_rotation": 30, "equal_weight": 7}
    ends = {name: (grid[0], grid[-1]) for name, grid in PARAM_GRIDS.items()}
    assert ends == {
        "sma_cross": ({"fast": 5, "slow": 50}, {"fast": 50, "slow": 200}),
        "breakout": ({"lookback": 10, "exit_lookback": 5}, {"lookback": 100, "exit_lookback": 30}),
        "mean_reversion": ({"rsi_length": 2, "entry": 10, "exit": 50}, {"rsi_length": 14, "entry": 35, "exit": 80}),
        "etf_rotation": ({"lookback": 21, "rebalance_days": 5}, {"lookback": 252, "rebalance_days": 63}),
        "equal_weight": ({"rebalance_days": 5}, {"rebalance_days": 252}),
    }


def test_an_unswept_run_tried_one_set():
    assert run_backtest(request("mean_reversion", MR), WALK)["metrics"]["parameter_sets_tried"] == 1


# BT6 walk-forward: 120 days, train 40, test 20 gives four windows.

WF = {"train_days": 40, "test_days": 20, "param_sets": 30}


def _walk_forward(data):
    return run_backtest(request("mean_reversion", MR, walk_forward=WF), data)


def test_walk_forward_windows_tile_the_range():
    result = _walk_forward(dataset({"EUX6.ML": series(walk(120, 2))}))
    windows = result["walk_forward"]["windows"]
    assert [(w["train_from"], w["train_to"], w["test_from"], w["test_to"]) for w in windows] == [
        (iso_day(s), iso_day(s + 39), iso_day(s + 40), iso_day(s + 59)) for s in (0, 20, 40, 60)
    ]
    assert result["metrics"]["parameter_sets_tried"] == 120


def test_walk_forward_reports_the_chained_out_of_sample_curve():
    result = _walk_forward(dataset({"EUX6.ML": series(walk(120, 2))}))
    curve = result["equity_curve"]
    assert [p["date"] for p in curve] == [iso_day(n) for n in range(40, 120)]
    assert curve[0]["equity_eur"] == 10000.0
    for start in (20, 40, 60):
        assert curve[start]["equity_eur"] == curve[start - 1]["equity_eur"], "each window continues the last"
    assert result["walk_forward"]["train_days"] == 40 and result["walk_forward"]["param_sets"] == 30
    for window in result["walk_forward"]["windows"]:
        assert set(window) >= {"best_params", "train_metrics", "test_metrics"}


def test_walk_forward_sets_run_out_at_the_end_of_the_grid():
    params = {"symbol": "EUX6.ML", "fast": 5, "slow": 50}
    wf = {"train_days": 40, "test_days": 20, "param_sets": 50}
    result = run_backtest(request("sma_cross", params, walk_forward=wf), dataset({"EUX6.ML": series(walk(120, 2))}))
    assert result["metrics"]["parameter_sets_tried"] == 34 * 4


def test_walk_forward_param_sets_default_to_20():
    wf = {"train_days": 40, "test_days": 20}
    result = run_backtest(request("mean_reversion", MR, walk_forward=wf), dataset({"EUX6.ML": series(walk(120, 2))}))
    assert result["walk_forward"]["param_sets"] == 20
    assert result["metrics"]["parameter_sets_tried"] == 80


def test_walk_forward_chooses_parameters_from_train_data_only():
    closes = walk(120, 2)
    shaken = closes[:40] + [round(c * (1.3 if n % 2 else 0.75), 2) for n, c in enumerate(closes[40:60])] + closes[60:]
    first = _walk_forward(dataset({"EUX6.ML": series(closes)}))["walk_forward"]["windows"][0]
    second = _walk_forward(dataset({"EUX6.ML": series(shaken)}))["walk_forward"]["windows"][0]
    assert second["test_metrics"] != first["test_metrics"], "the test window's prices did change"
    assert second["best_params"] == first["best_params"]


# BT2 validation


SMA_PARAMS = {"symbol": "EUX6.ML", "fast": 2, "slow": 3}
BREAKOUT = {"symbol": "EUX6.ML", "lookback": 3, "exit_lookback": 2}
WINDOW = {"train_days": 5, "test_days": 3, "param_sets": 2}


@pytest.mark.parametrize(
    ("body", "field"),
    [
        (request("nope", {}), "template"),
        (request("sma_cross", {**SMA_PARAMS, "fast": 5}), "params.fast"),
        (request("sma_cross", {"symbol": "EUX6.ML", "fast": 2}), "params.slow"),
        (request("sma_cross", {**SMA_PARAMS, "fast": 0}), "params.fast"),
        (request("sma_cross", {**SMA_PARAMS, "fast": 1.5}), "params.fast"),
        (request("sma_cross", {**SMA_PARAMS, "colour": "red"}), "params.colour"),
        (request("sma_cross", {**SMA_PARAMS, "symbol": "EURUSD.ML"}), "params.symbol"),
        (request("mean_reversion", {**MR, "entry": 70, "exit": 50}), "params.entry"),
        (request("mean_reversion", {**MR, "entry": 120}), "params.entry"),
        (request("sma_cross", SMA_PARAMS, **{"from": iso_day(5), "to": iso_day(5)}), "from"),
        (request("sma_cross", SMA_PARAMS, **{"from": "2021-01-01"}), "from"),
        (request("sma_cross", SMA_PARAMS, to=iso_day(12)), "to"),
        (request("sma_cross", SMA_PARAMS, bias={"magic": True}), "bias.magic"),
        (request("sma_cross", SMA_PARAMS, bias={"sweep": 0}), "bias.sweep"),
        (request("sma_cross", SMA_PARAMS, bias={"sweep": 101}), "bias.sweep"),
        (request("sma_cross", SMA_PARAMS, bias={"sweep": 5}, walk_forward=WINDOW), "bias.sweep"),
        (request("sma_cross", SMA_PARAMS, walk_forward={**WINDOW, "train_days": 100, "test_days": 100}), "walk_forward"),
        (request("sma_cross", {**SMA_PARAMS, "fast": 3}), "params.fast"),
        (request("mean_reversion", {**MR, "entry": 50, "exit": 50}), "params.entry"),
        (request("mean_reversion", {**MR, "exit": 100}), "params.exit"),
        (request("mean_reversion", {**MR, "entry": -5}), "params.entry"),
        (request("breakout", {**BREAKOUT, "lookback": 0}), "params.lookback"),
        (request("breakout", {**BREAKOUT, "exit_lookback": "2"}), "params.exit_lookback"),
        (request("sma_cross", SMA_PARAMS, bias={"sweep": "5"}), "bias.sweep"),
        (request("sma_cross", SMA_PARAMS, bias={"sweep": 2.0}), "bias.sweep"),
        (request("sma_cross", SMA_PARAMS, bias={"lookahead": "yes"}), "bias.lookahead"),
        (request("sma_cross", SMA_PARAMS, walk_forward={**WINDOW, "train_days": 0}), "walk_forward.train_days"),
        (request("sma_cross", SMA_PARAMS, walk_forward={**WINDOW, "test_days": 2.5}), "walk_forward.test_days"),
        (request("sma_cross", SMA_PARAMS, walk_forward={**WINDOW, "param_sets": 0}), "walk_forward.param_sets"),
        ([request("sma_cross", SMA_PARAMS)], "body"),
    ],
)
def test_invalid_requests_name_the_field(body, field):
    with pytest.raises(BacktestError) as refused:
        run_backtest(body, dataset({"EUX6.ML": series(CLOSES, OPENS)}))
    assert (refused.value.status, refused.value.field) == (400, field)


def test_an_unknown_symbol_is_not_found():
    with pytest.raises(BacktestError) as refused:
        run_backtest(request("sma_cross", {**SMA_PARAMS, "symbol": "ZZZZ.ML"}), dataset({"EUX6.ML": series(CLOSES)}))
    assert (refused.value.status, refused.value.field) == (404, "params.symbol")


