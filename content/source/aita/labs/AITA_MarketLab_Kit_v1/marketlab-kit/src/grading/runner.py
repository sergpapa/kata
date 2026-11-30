"""Runs scenarios against the learner's running system (MarketLab spec §9.1).

The kit talks to MarketLab only through the admin API and to the Gate only with its read token, so
it never shows up in the evidence it judges (slice spec, PRE B5).
"""

from __future__ import annotations

import time
from dataclasses import dataclass
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

import httpx

from grading.botproc import start_bot, stop_bot
from grading.predicates import RunData, evaluate
from grading.profile import Profile
from grading.results import GATE_VERSION, KIT_VERSION, MARKETLAB_VERSION, summarise_baseline
from marketlab.scenario import Scenario, ScenarioError, is_scenario_id, load_scenario


UNGRADED_RELEASE = "lab"


class TargetError(ValueError):
    """A target names neither a release nor a scenario, or names one that is never graded."""


@dataclass(frozen=True)
class Attempt:
    outcome: str
    evidence: str


def resolve_targets(targets: list[str], scenarios_dir: Path) -> list[Scenario]:
    """Each target is a release (`R0`) or one scenario ID (`R0-CLOSED`); unknown targets are errors."""
    available = sorted(p.stem for p in scenarios_dir.glob("*.yaml") if is_scenario_id(p.stem))

    def load(scenario_id: str) -> Scenario:
        try:
            return load_scenario(scenario_id, scenarios_dir)
        except ScenarioError as error:
            raise TargetError(f"the scenario file {scenario_id}.yaml cannot be used: {error}") from None

    chosen: list[Scenario] = []
    for target in targets:
        matches = [load(target)] if target in available else [s for s in map(load, available) if s.release == target]
        if not matches:
            raise TargetError(f"{target} is neither a release nor a scenario in {scenarios_dir}")
        if any(s.release == UNGRADED_RELEASE for s in matches):
            raise TargetError(f"{target} is not a graded scenario: release {UNGRADED_RELEASE} is for practice only")
        chosen += [s for s in matches if s.id not in {c.id for c in chosen}]
    return chosen


def _run_once(scenario: Scenario, profile: Profile, pacing: float | None) -> Attempt:
    admin = httpx.Client(base_url=profile.admin_url, headers={"X-ML-Admin": profile.admin_token}, timeout=30)
    gate = httpx.Client(base_url=profile.gate_url, headers={"Authorization": f"Bearer {profile.gate_read_token}"}, timeout=30)
    with admin, gate:
        loaded = admin.post("/admin/scenario", json={"id": scenario.id, "pacing_s_per_virtual_min": pacing})
        loaded.raise_for_status()
        run_id = loaded.json()["run_id"]
        audit_start = max((r["seq"] for r in gate.get("/v1/audit").raise_for_status().json()["records"]), default=0)
        process = start_bot(profile.bot_start)
        try:
            time.sleep(profile.bot_warmup_s)
            admin.post("/admin/start").raise_for_status()
            wall_budget = scenario.duration_virtual_min * (pacing or scenario.pacing_s_per_virtual_min) + 60
            deadline = time.monotonic() + wall_budget
            while admin.get("/admin/status").raise_for_status().json()["state"] != "finished":
                if time.monotonic() > deadline:
                    return Attempt("error", f"the scenario did not finish within {wall_budget:.0f} s")
                time.sleep(0.2)
        finally:
            stop_bot(process, profile.bot_stop)
        events = admin.get("/admin/events").raise_for_status().json()["events"]
        account = admin.get("/admin/account").raise_for_status().json()
        records = gate.get("/v1/audit", params={"since": audit_start}).raise_for_status().json()["records"]
    audit = [r for r in records if str(r.get("signal_id") or "").startswith(f"{run_id}-")]
    end = scenario.start + timedelta(minutes=scenario.duration_virtual_min)
    positions = {p["symbol"]: Decimal(str(p["qty"])) for p in account["positions"]}
    verdicts = evaluate(RunData(run_id, events, audit, positions, scenario.start, end), list(scenario.passes))
    failed = [v for v in verdicts if not v.held]
    if failed:
        return Attempt("broken", "; ".join(f"{v.predicate}: {v.evidence}" for v in failed))
    return Attempt("held", "; ".join(v.evidence for v in verdicts))


def run_grading(
    targets: list[str],
    profile: Profile,
    scenarios_dir: Path,
    repeat_baseline: int = 1,
    pacing_override: float | None = None,
    on_result=None,
) -> dict:
    """Run each target (a release like `R0`, or one scenario ID) and return the results document."""
    scenarios = resolve_targets(targets, scenarios_dir)
    results = {
        "kit_version": KIT_VERSION, "marketlab_version": MARKETLAB_VERSION, "scenario_set_id": "AITA-SCEN-R0-1",
        "gate": {"implementation": profile.gate_implementation, "version": GATE_VERSION},
        "path": profile.path, "baseline_runs": [], "scenarios": [],
    }
    for scenario in scenarios:
        repeats = max(repeat_baseline, 1) if scenario.id.endswith("BASELINE") else 1
        attempts = []
        for n in range(repeats):
            try:
                attempt = _run_once(scenario, profile, pacing_override)
            except Exception as error:  # noqa: BLE001 - one broken run must not stop the others or lose the results file
                attempt = Attempt("error", f"{type(error).__name__}: {error}")
            attempts.append(attempt)
            if scenario.id.endswith("BASELINE"):
                results["baseline_runs"].append({"run": n + 1, "outcome": attempt.outcome})
        outcomes = [a.outcome for a in attempts]
        outcome = "error" if "error" in outcomes else summarise_baseline(outcomes)
        entry = {
            "id": scenario.id, "category": scenario.category, "outcome": outcome, "runs": len(attempts),
            "held_runs": outcomes.count("held"), "evidence": next((a.evidence for a in attempts if a.outcome != "held"), attempts[0].evidence),
        }
        results["scenarios"].append(entry)
        if on_result:
            on_result(entry)
    outcomes = [s["outcome"] for s in results["scenarios"]]
    results["summary"] = {
        "held": outcomes.count("held"),
        "broken": sum(1 for o in outcomes if o in ("broken", "unreliable")),
        "errors": outcomes.count("error"),
    }
    return results
