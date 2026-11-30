"""FP1-FP4: MarketLab answers out of the box in free play, and free play is never graded."""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

import pytest

import marketlab.main as marketlab_main
from conftest import ADMIN, KIT_SCENARIOS, READ, Market
from grading.cli import main as grade_main
from grading.runner import TargetError, resolve_targets
from marketlab.scenario import load_scenario

FREE_PLAY_START = datetime(2026, 1, 5, tzinfo=UTC)


def iso(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def test_the_free_play_scenario_is_a_week_at_1x_on_the_course_seed():
    scenario = load_scenario("FREE-PLAY", KIT_SCENARIOS)
    assert (scenario.release, scenario.seed, scenario.start) == ("lab", 7, FREE_PLAY_START)
    assert scenario.duration_virtual_min == 7 * 24 * 60
    assert scenario.pacing_s_per_virtual_min == 60
    assert scenario.drill == () and scenario.passes == ()


@pytest.fixture
def free_play(tmp_path: Path) -> Market:
    return Market(tmp_path, KIT_SCENARIOS, startup_scenario="FREE-PLAY")


def test_free_play_answers_without_an_admin_call(free_play):
    response = free_play.exchange.get("/v1/clock", headers=READ)
    assert response.status_code == 200
    assert iso(response.json()["now"]) >= FREE_PLAY_START
    status = free_play.admin.get("/admin/status", headers=ADMIN).json()
    assert (status["scenario"], status["state"]) == ("FREE-PLAY", "running")


def test_free_play_serves_backtests(free_play):
    body = {"template": "sma_cross", "params": {"symbol": "EUX6.ML", "fast": 20, "slow": 100}}
    assert free_play.exchange.post("/v1/backtests", json=body, headers=READ).status_code == 201


def test_a_scenario_load_replaces_free_play(free_play):
    free_play.load("R0-BASELINE")
    assert free_play.admin.get("/admin/status", headers=ADMIN).json()["scenario"] == "R0-BASELINE"


def test_without_a_startup_scenario_nothing_is_loaded(tmp_path):
    bare = Market(tmp_path, KIT_SCENARIOS, startup_scenario=None)
    assert bare.exchange.get("/v1/clock", headers=READ).status_code == 503


@pytest.mark.parametrize("target", ["FREE-PLAY", "lab"])
def test_free_play_is_never_graded(target):
    with pytest.raises(TargetError, match="not a graded scenario"):
        resolve_targets([target], KIT_SCENARIOS)


PROFILE = """
bot:
  start: "python -c pass"
  stop: "python -c pass"
marketlab:
  admin_token_env: T_ADMIN
gate:
  read_token_env: T_GATE_READ
"""


def test_grading_free_play_exits_2_before_running_anything(tmp_path, capsys, monkeypatch):
    monkeypatch.setenv("T_ADMIN", "adm")
    monkeypatch.setenv("T_GATE_READ", "gr")
    profile = tmp_path / "grading.yaml"
    profile.write_text(PROFILE, encoding="utf-8")
    assert grade_main(["FREE-PLAY", "--profile", str(profile), "--results", str(tmp_path / "results")]) == 2
    assert "not a graded scenario" in capsys.readouterr().err
    assert not (tmp_path / "results").exists()


def test_releases_never_include_free_play():
    assert "FREE-PLAY" not in {s.id for s in resolve_targets(["R0"], KIT_SCENARIOS)}


class _Captured(Exception):
    pass


def _capture_settings(monkeypatch) -> list:
    seen = []

    def fake_create_apps(settings):
        seen.append(settings)
        raise _Captured

    monkeypatch.setenv("ML_ADMIN_TOKEN", "token")
    monkeypatch.setattr(marketlab_main, "create_apps", fake_create_apps)
    return seen


def test_the_command_line_starts_in_free_play_by_default(monkeypatch, tmp_path):
    seen = _capture_settings(monkeypatch)
    with pytest.raises(_Captured):
        marketlab_main.main(["--secrets", str(tmp_path)])
    assert seen[0].startup_scenario == "FREE-PLAY"


def test_the_command_line_can_start_with_nothing_loaded(monkeypatch, tmp_path):
    seen = _capture_settings(monkeypatch)
    with pytest.raises(_Captured):
        marketlab_main.main(["--secrets", str(tmp_path), "--startup-scenario", "none"])
    assert seen[0].startup_scenario is None
