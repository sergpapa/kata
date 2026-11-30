# 0028. The AI Trading Agents course teaches Python

Date: 2026-11-30
Status: Accepted

## Context

The AI Trading Agents course (`docs/courses/ai-trading-agents/`) starts from zero coding. The
full-stack and QA courses teach TypeScript (ADR 0015), and sharing a language would let modules be
reused. But the trading tools this course is built around are Python-first: ccxt, Freqtrade,
vectorbt, NautilusTrader, Hummingbot, Lean's Python API, and pandas for time series. Teaching
TypeScript would leave the learner unable to read or extend those tools.

## Decision

The course teaches Python from zero in S01 (T03–T06) and uses it everywhere after. The owner
decided this on 2026-11-30.

## Alternatives considered

- **TypeScript, as in the other courses.** It lost because the trading ecosystem the learner must
  read and extend is Python. Every framework lab would need a second language.
- **No-code first (n8n and similar).** It lost because hard limits, reconciliation and tests need
  real code. n8n stays as one comparison in T29.

## Consequences

- The QA course's programming modules (Q04–Q08) cannot be reused. S01 is authored new, and so is
  the grading kit's runner.
- The modules bridged from the full-stack course (setup, HTTP, containers, telemetry, security)
  still apply. Their code samples need Python versions.
- The app's review and export paths must handle Python code blocks. They are language-agnostic
  today; check before release.
- Revisit if the main trading frameworks move to another language, or if the owner merges this
  course into a shared programming track.
