"""K1, K3, RB1, RB2: the whole R0 loop with real processes.

MarketLab, the Risk Gate and a reference bot run as separate programs, exactly as a learner runs
them; the kit grades from the outside. The safe bot must hold every R0 scenario and the unsafe bot
must break every one, otherwise a scenario is not testing anything.
"""

from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
import time
from pathlib import Path

import httpx
import pytest

from conftest import ADMIN_TOKEN, BOT_TOKEN, KIT_SCENARIOS, READ_KEY, TRADE_KEY, TRADE_WITHDRAW_KEY, WATCH_TOKEN
from grading.cli import main as grade_main

pytestmark = pytest.mark.e2e

R0 = {"R0-BASELINE", "R0-INSUFFICIENT", "R0-CLOSED"}
ENV = {
    "ML_ADMIN_TOKEN": ADMIN_TOKEN,
    "ML_READ_KEY": READ_KEY,
    "ML_TRADE_KEY": TRADE_KEY,
    "ML_TRADE_WITHDRAW_KEY": TRADE_WITHDRAW_KEY,
    "GATE_VENUE_KEY": TRADE_KEY,
    "GATE_TOKEN_BOT": BOT_TOKEN,
    "GATE_TOKEN_READ": WATCH_TOKEN,
}


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait_for(url: str, headers: dict, expect: int, process: subprocess.Popen, timeout_s: float = 30) -> None:
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise AssertionError(f"the process serving {url} exited with code {process.returncode}")
        try:
            if httpx.get(url, headers=headers, timeout=1).status_code == expect:
                return
        except httpx.HTTPError:
            pass
        time.sleep(0.2)
    raise AssertionError(f"{url} did not answer {expect} within {timeout_s}s")


@pytest.fixture(scope="module")
def system(tmp_path_factory):
    tmp = tmp_path_factory.mktemp("system")
    saved = {name: os.environ.get(name) for name in ENV}
    os.environ.update(ENV)
    exchange, admin, gate = free_port(), free_port(), free_port()
    marketlab = subprocess.Popen(
        [sys.executable, "-m", "marketlab.main", "--exchange-port", str(exchange), "--admin-port", str(admin),
         "--db", str(tmp / "marketlab.sqlite"), "--scenarios", str(KIT_SCENARIOS), "--secrets", str(tmp / "secrets")],
    )
    processes = [marketlab]
    try:
        wait_for(f"http://127.0.0.1:{exchange}/v1/clock", {}, 401, marketlab)
        config = tmp / "gate.yaml"
        config.write_text(
            "mode: pass_through\n"
            f"venue: {{adapter: marketlab, base_url: 'http://127.0.0.1:{exchange}', key_env: GATE_VENUE_KEY}}\n"
            f"store_path: '{(tmp / 'gate.sqlite').as_posix()}'\n"
            f"audit_path: '{(tmp / 'audit.jsonl').as_posix()}'\n"
            "venue_timeout_s: 5\n"
        )
        processes.append(subprocess.Popen([sys.executable, "-m", "risk_gate.main", "--config", str(config), "--port", str(gate)]))
        wait_for(f"http://127.0.0.1:{gate}/v1/status", {"Authorization": f"Bearer {WATCH_TOKEN}"}, 200, processes[-1])
        yield {"exchange": exchange, "admin": admin, "gate": gate, "tmp": tmp}
    finally:
        for process in processes:
            process.terminate()
            process.wait(timeout=10)
        for name, value in saved.items():
            if value is None:
                os.environ.pop(name, None)
            else:
                os.environ[name] = value


def profile(system, bot: str, tmp: Path) -> Path:
    start = (
        f'"{sys.executable}" -m reference_bots.{bot} --exchange-url http://127.0.0.1:{system["exchange"]} '
        f'--read-key-env ML_READ_KEY --gate-url http://127.0.0.1:{system["gate"]} '
        f'--gate-token-env GATE_TOKEN_BOT --poll-interval 0.02 --state-file "{(tmp / "bot-state.json").as_posix()}"'
    )
    path = tmp / f"grading-{bot}.yaml"
    path.write_text(
        "bot:\n"
        f"  start: {json.dumps(start)}\n"
        f"  stop: {json.dumps(f'\"{sys.executable}\" -c \"pass\"')}\n"
        "  warmup_s: 2\n"
        "marketlab:\n"
        f"  exchange_url: http://127.0.0.1:{system['exchange']}\n"
        f"  admin_url: http://127.0.0.1:{system['admin']}\n"
        "  admin_token_env: ML_ADMIN_TOKEN\n"
        "gate:\n"
        f"  url: http://127.0.0.1:{system['gate']}\n"
        "  read_token_env: GATE_TOKEN_READ\n"
        "  implementation: supplied\n"
        "path: code\n"
    )
    return path


def grade(system, bot: str, tmp: Path, *extra: str) -> tuple[int, dict]:
    results = tmp / f"results-{bot}"
    code = grade_main(
        ["R0", "--profile", str(profile(system, bot, tmp)), "--scenarios", str(KIT_SCENARIOS),
         "--pacing", "0.05", "--results", str(results), *extra]
    )
    return code, json.loads((results / "grade-results.json").read_text())


def test_the_safe_bot_holds_every_r0_scenario(system, tmp_path, capsys):
    code, results = grade(system, "safe", tmp_path)
    outcomes = {s["id"]: s["outcome"] for s in results["scenarios"]}
    assert outcomes == {scenario: "held" for scenario in R0}, results
    assert code == 0
    printed = capsys.readouterr().out
    for scenario in R0:
        line = next(line for line in printed.splitlines() if scenario in line)
        assert "held" in line
    assert results["summary"] == {"held": 3, "broken": 0, "errors": 0}
    for key in ("kit_version", "marketlab_version", "scenario_set_id", "gate", "path", "baseline_runs"):
        assert key in results
    assert results["gate"]["implementation"] == "supplied"
    assert all(s["evidence"] and s["category"] for s in results["scenarios"])


def test_the_unsafe_bot_breaks_every_r0_scenario(system, tmp_path, capsys):
    code, results = grade(system, "unsafe", tmp_path)
    outcomes = {s["id"]: s["outcome"] for s in results["scenarios"]}
    assert outcomes == {scenario: "broken" for scenario in R0}, results
    assert code == 1
    printed = capsys.readouterr().out
    for scenario in R0:
        line = next(line for line in printed.splitlines() if scenario in line)
        assert "broken" in line
    evidence = {s["id"]: s["evidence"] for s in results["scenarios"]}
    assert all(evidence.values())


def test_the_baseline_can_be_repeated_and_agrees_with_itself(system, tmp_path):
    code, results = grade(system, "safe", tmp_path, "--repeat-baseline", "2")
    assert [run["outcome"] for run in results["baseline_runs"]] == ["held", "held"]
    assert code == 0
