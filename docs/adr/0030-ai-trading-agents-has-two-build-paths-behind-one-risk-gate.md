# 0030. AI Trading Agents has two build paths behind one Risk Gate

Date: 2026-11-30
Status: Accepted

## Context

The AI Trading Agents course was planned code-only: Python from zero (ADR 0028), 436–680 hours.
Short no-code courses, such as Packt's 9-hour n8n course, reach working trading agents much sooner.
They stop where safety starts: no hard limits outside the agent, no reconciliation, no tests. The
owner asked for both: learners who want no-code can skip the programming, and learners who want to
code can spend the extra time. The risk to the learner's money is the same on either path.

## Decision

There is one course with two build paths, which the learner chooses in T01 and may switch later:

- **Code path.** Python, as already planned.
- **No-code path.** Self-hosted n8n (ADR 0031). Three short modules (N1–N3) replace the Python stage.

About half the modules are identical on both paths. Most of the rest teach one idea with a lab in
each path.

Both paths trade only through the **Risk Gate**. It is a small service the course supplies, and it
is the only component that holds the broker's trading key. Every order, whether it comes from n8n,
a Python bot or an agent, goes through the Gate's API. The Gate enforces:
- the limits;
- the kill switch and circuit breakers;
- idempotency;
- reconciliation;
- human approval.

It fails closed: if the Gate is down, no order goes out. Code-path learners also build their own
Gate behind the same API, and it must pass the same contract tests before it may replace the
supplied one. The grading kit tests at MarketLab's API, so it grades both paths the same way.

Recommended start for the first learner, who has no coding background: the no-code path, with the
Python stage offered once they have felt no-code's limits in S04–S05.

## Alternatives considered

- **Code only.** It lost because a learner with no coding background waits 70–116 hours for a first
  real result, and the owner wants the no-code route available.
- **No-code only.** It lost because backtesting, reconciliation and tests need code, and the owner
  wants a code path for those who want depth.
- **Two separate courses.** It lost because markets, testing, safety, security and operations would
  be authored twice for no gain.
- **Limits built inside each learner's workflow.** It lost because limits that sit in the same
  workflow the agent drives are not independent of it. A key held only by the Gate is a boundary
  the agent cannot cross.

## Consequences

- **Authoring.** 24 modules need two labs, and N1–N3 are new. The Risk Gate and a MarketLab backtest
  mode (for no-code backtesting) become course-owned software. The author estimates this at roughly
  30–40% more authoring than code-only.
- **Course-owned safety code.** The Risk Gate stands between learners and their money. It needs its
  own test suite, the MarketLab scenarios, a review before each release, and a no-warranty notice
  under the course disclaimer.
- **Grading.** Grading is unchanged in kind, because it observes orders at the exchange API, not
  how they were built.
- **When to revisit.** Revisit if n8n's licence or capabilities change, if a no-code platform gains
  real testing and state handling, or if learner data shows one path is rarely taken.
