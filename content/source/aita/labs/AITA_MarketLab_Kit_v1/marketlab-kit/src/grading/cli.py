"""`grade R0`, `grade R0-CLOSED`, `grade R0 --repeat-baseline 3`.

Exit 0 when every scenario held, 1 when any broke, 2 when grading could not run.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from grading.profile import ProfileError, load_profile
from grading.results import write_results
from grading.runner import TargetError, resolve_targets, run_grading

DEFAULT_SCENARIOS = Path(__file__).resolve().parents[2] / "scenarios"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="grade", description="Grade your trading system against MarketLab scenarios")
    parser.add_argument("targets", nargs="+", help="a release such as R0, or a scenario such as R0-CLOSED")
    parser.add_argument("--profile", type=Path, default=Path("grading.yaml"))
    parser.add_argument("--scenarios", type=Path, default=DEFAULT_SCENARIOS)
    parser.add_argument("--results", type=Path, default=Path("results"))
    parser.add_argument("--pacing", type=float, default=None, help="wall seconds per virtual minute")
    parser.add_argument("--repeat-baseline", type=int, default=1)
    args = parser.parse_args(argv)
    try:
        profile = load_profile(args.profile)
        resolve_targets(args.targets, args.scenarios)
    except ProfileError as error:
        print(f"Grading profile problem: {error}", file=sys.stderr)
        return 2
    except TargetError as error:
        print(f"Cannot grade that: {error}", file=sys.stderr)
        return 2

    def show(entry: dict) -> None:
        print(f"{entry['id']:<20} {entry['outcome']:<10} {entry['evidence']}", flush=True)

    results = run_grading(args.targets, profile, args.scenarios, args.repeat_baseline, args.pacing, on_result=show)
    path = write_results(results, args.results)
    summary = results["summary"]
    print(f"\n{summary['held']} held, {summary['broken']} broken, {summary['errors']} errors. Written to {path}")
    if summary["errors"]:
        return 2
    return 1 if summary["broken"] else 0


if __name__ == "__main__":
    sys.exit(main())
