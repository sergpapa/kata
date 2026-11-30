"""Regression tests for the slice 2 review findings (code review and test-guardian POST), each seen
failing before its fix."""

from __future__ import annotations

import threading

import pytest

import marketlab.backtest_routes as backtest_routes
from conftest import ADMIN, KIT_SCENARIOS, READ, Market
from handmade import dataset, iso_day, request, series, zero_costs
from marketlab.backtest import BacktestError, run_backtest

SMALL = {"template": "sma_cross", "params": {"symbol": "EUX6.ML", "fast": 20, "slow": 100}, "from": "2025-01-02"}


# Guardian POST: a template that is not a string crashed validation with a TypeError (HTTP 500).


@pytest.mark.parametrize("template", [[], {}, 3, None])
def test_a_template_that_is_not_a_string_is_refused(template):
    with pytest.raises(BacktestError) as refused:
        run_backtest({"template": template, "params": {}}, dataset({"EUX6.ML": series([100] * 5)}))
    assert (refused.value.status, refused.value.field) == (400, "template")


def test_the_api_refuses_a_list_template_with_400(market):
    response = market.exchange.post("/v1/backtests", json={"template": [], "params": {}}, headers=READ)
    assert response.status_code == 400 and response.json()["field"] == "template"


# Code review: etf_rotation kept "holding" a delisted symbol on its frozen last price.


def test_rotation_moves_on_after_its_holding_delists():
    # AEGS.ML rises to day 5 and delists; its frozen lookback return stays +15%. HELP.ML rises 1% a day.
    data = dataset(
        {"AEGS.ML": series([10, 11, 12, 13, 14, 15]), "HELP.ML": series([5 * 1.01**n for n in range(12)])},
        listed_now={"HELP.ML"},
    )
    params = {"symbols": ["AEGS.ML", "HELP.ML"], "lookback": 2, "rebalance_days": 1}
    result = run_backtest(request("etf_rotation", params, bias=zero_costs()), data)
    assert (iso_day(5), "AEGS.ML", "sell") in [(t["date"], t["symbol"], t["side"]) for t in result["trades"]]
    assert any(t["symbol"] == "HELP.ML" and t["side"] == "buy" and t["date"] > iso_day(5) for t in result["trades"])


# Code review: a walk-forward across a delisting was refused, blaming `from`.


def test_walk_forward_skips_windows_after_a_delisting():
    data = dataset(
        {"AEGS.ML": series([10 + (n % 7) for n in range(60)]), "HELP.ML": series([5] * 120)},
        listed_now={"HELP.ML"},
    )
    params = {"symbol": "AEGS.ML", "rsi_length": 2, "entry": 20, "exit": 70}
    result = run_backtest(request("mean_reversion", params, walk_forward={"train_days": 20, "test_days": 10, "param_sets": 3}), data)
    windows = result["walk_forward"]["windows"]
    assert windows and all(w["train_from"] <= iso_day(59) for w in windows)
    assert result["metrics"]["parameter_sets_tried"] == 3 * len(windows)


def test_walk_forward_with_no_window_left_names_walk_forward():
    data = dataset({"AEGS.ML": series([10] * 10), "HELP.ML": series([5] * 120)}, listed_now={"HELP.ML"})
    body = request("sma_cross", {"symbol": "AEGS.ML", "fast": 2, "slow": 3}, **{"from": iso_day(20)},
                   walk_forward={"train_days": 20, "test_days": 10, "param_sets": 2})
    with pytest.raises(BacktestError) as refused:
        run_backtest(body, data)
    assert refused.value.field == "walk_forward"


# Code review and guardian: the cost of one request is bounded and documented.


def test_param_sets_above_100_are_refused():
    body = request("mean_reversion", {"symbol": "EUX6.ML", "rsi_length": 2, "entry": 10, "exit": 70},
                   walk_forward={"train_days": 20, "test_days": 10, "param_sets": 101})
    with pytest.raises(BacktestError) as refused:
        run_backtest(body, dataset({"EUX6.ML": series([100] * 60)}))
    assert refused.value.field == "walk_forward.param_sets"


def test_a_walk_forward_of_more_than_2000_runs_is_refused():
    # 1-day test windows over 400 days with 10 sets each: about 4,000 runs.
    body = request("sma_cross", {"symbol": "EUX6.ML", "fast": 2, "slow": 3},
                   walk_forward={"train_days": 5, "test_days": 1, "param_sets": 10})
    with pytest.raises(BacktestError) as refused:
        run_backtest(body, dataset({"EUX6.ML": series([100] * 400)}))
    assert refused.value.field == "walk_forward"
    assert "2000" in refused.value.message or "2,000" in refused.value.message


# Code review: a backtest held the engine lock, freezing every other request while it ran.


def test_a_backtest_runs_without_holding_the_engine_lock(market, monkeypatch):
    engine = market.exchange_app.state.engine
    seen = {}

    def try_lock() -> None:
        seen["free"] = engine.lock.acquire(timeout=2)
        if seen["free"]:
            engine.lock.release()

    def probe(body, data):
        other = threading.Thread(target=try_lock)
        other.start()
        other.join()
        return run_backtest(body, data)

    monkeypatch.setattr(backtest_routes, "run_backtest", probe)
    assert market.exchange.post("/v1/backtests", json=SMALL, headers=READ).status_code == 201
    assert seen["free"] is True


def test_a_backtest_that_outlives_its_run_is_neither_stored_nor_logged(market, monkeypatch):
    engine = market.exchange_app.state.engine

    def reload_meanwhile(body, data):
        result = run_backtest(body, data)
        engine.load("T-EU-OPEN", True, None)
        return result

    monkeypatch.setattr(backtest_routes, "run_backtest", reload_meanwhile)
    response = market.exchange.post("/v1/backtests", json=SMALL, headers=READ)
    assert response.status_code == 409 and response.json()["code"] == "run_changed"
    assert not [e for e in market.events() if e["kind"] == "request" and e["path"] == "/v1/backtests"]


# Code review: stored results grew without limit.


def test_only_the_last_50_results_are_kept(market):
    ids = [market.exchange.post("/v1/backtests", json=SMALL, headers=READ).json()["id"] for _ in range(51)]
    assert ids[-1] == "bt-51"
    assert market.exchange.get("/v1/backtests/bt-1", headers=READ).status_code == 404
    assert market.exchange.get("/v1/backtests/bt-2", headers=READ).status_code == 200


# Code review: every start wiped the persisted event log.


def test_starting_in_free_play_keeps_the_previous_event_log(tmp_path):
    first = Market(tmp_path, KIT_SCENARIOS, startup_scenario=None)
    first.load("R0-BASELINE")
    first.exchange.get("/v1/clock", headers=READ)
    before = first.events()
    restarted = Market(tmp_path, KIT_SCENARIOS, startup_scenario="FREE-PLAY")
    after = restarted.admin.get("/admin/events?since_seq=0", headers=ADMIN).json()["events"]
    assert after[: len(before)] == before
