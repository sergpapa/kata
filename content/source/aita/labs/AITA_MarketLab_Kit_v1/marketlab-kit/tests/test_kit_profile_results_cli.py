"""K3 repeated baseline, K4 profile errors, the results file and the command line's refusals."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from grading.cli import main as grade_main
from grading.profile import ProfileError, load_profile
from grading.results import summarise_baseline, write_results

GOOD = """
bot:
  start: "python -m my_bot"
  stop: "python -m my_bot --stop"
  warmup_s: 2
marketlab:
  admin_token_env: T_ADMIN
gate:
  read_token_env: T_GATE_READ
  implementation: supplied
path: no-code
"""

ENV = {"T_ADMIN": "adm", "T_GATE_READ": "gr"}


def write(tmp_path: Path, text: str) -> Path:
    path = tmp_path / "grading.yaml"
    path.write_text(text)
    return path


def test_a_complete_profile_loads_with_default_local_addresses(tmp_path):
    profile = load_profile(write(tmp_path, GOOD), env=ENV)
    assert profile.bot_start == "python -m my_bot"
    assert profile.exchange_url == "http://127.0.0.1:7400"
    assert profile.admin_url == "http://127.0.0.1:7401"
    assert profile.gate_url == "http://127.0.0.1:7500"
    assert (profile.admin_token, profile.gate_read_token) == ("adm", "gr")
    assert profile.path == "no-code"
    assert not hasattr(profile, "read_key"), "the kit must hold no MarketLab read key (PRE B5)"


@pytest.mark.parametrize(
    ("line", "named"),
    [('  start: "python -m my_bot"\n', "bot.start"), ('  stop: "python -m my_bot --stop"\n', "bot.stop")],
)
def test_a_profile_without_start_or_stop_is_refused_by_name(tmp_path, line, named):
    with pytest.raises(ProfileError) as error:
        load_profile(write(tmp_path, GOOD.replace(line, "")), env=ENV)
    assert named in str(error.value)


def test_an_empty_start_command_is_refused(tmp_path):
    with pytest.raises(ProfileError) as error:
        load_profile(write(tmp_path, GOOD.replace('"python -m my_bot"', '""')), env=ENV)
    assert "bot.start" in str(error.value)


def test_a_profile_whose_secret_variables_are_unset_is_refused(tmp_path):
    with pytest.raises(ProfileError) as error:
        load_profile(write(tmp_path, GOOD), env={})
    assert "T_ADMIN" in str(error.value)


def test_a_missing_profile_file_is_refused(tmp_path):
    with pytest.raises(ProfileError):
        load_profile(tmp_path / "nope.yaml", env=ENV)


@pytest.mark.parametrize(
    ("outcomes", "summary"),
    [
        (["held"], "held"),
        (["held", "held", "held"], "held"),
        (["broken", "broken"], "broken"),
        (["held", "broken", "held"], "unreliable"),
    ],
)
def test_baseline_repeats_are_summarised(outcomes, summary):
    assert summarise_baseline(outcomes) == summary


def test_results_are_written_as_json(tmp_path):
    path = write_results({"summary": {"held": 1}}, tmp_path / "results")
    assert path == tmp_path / "results" / "grade-results.json"
    assert json.loads(path.read_text()) == {"summary": {"held": 1}}


def test_the_cli_refuses_a_missing_profile(tmp_path, capsys):
    code = grade_main(["R0", "--profile", str(tmp_path / "missing.yaml")])
    assert code == 2
    assert "profile" in capsys.readouterr().err.lower()


def test_the_cli_refuses_an_incomplete_profile_before_running_anything(tmp_path, capsys, monkeypatch):
    for name, value in ENV.items():
        monkeypatch.setenv(name, value)
    marker = tmp_path / "bot-ran"
    start = f'python -c "open(r\'{marker}\', \'w\').close()"'
    text = GOOD.replace('"python -m my_bot"', json.dumps(start)).replace('  stop: "python -m my_bot --stop"\n', "")
    code = grade_main(["R0", "--profile", str(write(tmp_path, text)), "--results", str(tmp_path / "results")])
    assert code == 2
    assert "bot.stop" in capsys.readouterr().err
    assert not marker.exists()
    assert not (tmp_path / "results").exists()


def test_the_cli_refuses_an_unknown_target(tmp_path, capsys, monkeypatch):
    for name, value in ENV.items():
        monkeypatch.setenv(name, value)
    code = grade_main(["R9-NOPE", "--profile", str(write(tmp_path, GOOD))])
    assert code == 2
    assert "R9-NOPE" in capsys.readouterr().err
