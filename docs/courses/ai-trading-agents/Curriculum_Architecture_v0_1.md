---
title: 'AI Trading Agents Curriculum Architecture'
document_id: 'AITA-CURR-001'
version: '0.1'
date: 2026-11-30
status: 'Owner decisions and fact-check of 2026-11-30 applied; no lessons authored'
companions: 'Module_Syllabus_v0_1.md (module records); Research_Findings_v0_1.md (sources)'
effort_confidence: 'Low; author estimates, no learner measurements'
---

# AI Trading Agents Curriculum Architecture v0.1

## 1. Purpose and status

This document proposes a bespoke course for a retail trading enthusiast who wants to build,
configure, automate, deploy, monitor and secure their own AI agents and trading bots. It sets the
learner, the teaching contract, the stages, the projects, grading, and the safety rules the course
itself keeps. Module records are in `Module_Syllabus_v0_1.md`. The research behind every claim is
in `Research_Findings_v0_1.md`.

This is a plan. No lesson, lab or practice exchange exists yet.

**Why the course is worth building.** The market scan found about 20 related offerings (findings
§2). None covers all seven areas: trading, agent engineering, automation, deployment, monitoring,
safety limits and security. The nearest two are short:
- Packt's 9-hour n8n course shows five or six areas, with no risk-limit or monitoring module.
- Quantra's 12-hour Claude course shows four or five, with no live deployment.

No course found teaches the following together, and they are where retail bots lose money:
- hard limits outside the model, including a kill switch;
- monitoring and reconciling a live bot;
- red-teaming a trading agent fed poisoned news.

This course centres on them and gives each the depth of a full stage.

## 2. The learner

The learner trades as a hobby from Greece, with their own money. They trade EU and US stocks and
ETFs, and some crypto. They know charts, indicators and order tickets, and they have probably tried
a demo account. **They have never programmed.** They choose a build path in T01 (Section 3.4). The
recommended start is the no-code path, with the Python stage offered once they have felt no-code's
limits in S04–S05.

**Target outcome.** The learner can design, build, test, deploy, monitor, secure and maintain a
personal trading system. In that system, an AI agent does research and proposes trades, and the
Risk Gate enforces the limits (Section 6.3). Before going live, the learner can show evidence that the
system is safe to run, not merely that it looks profitable.

**What the course will not promise.** The course will not promise profit, because the evidence is
against it (findings §3.2):
- 97% of Brazilians who day-traded more than 300 days lost money.
- 74–89% of retail CFD accounts lose money.
- In Alpha Arena, 4 of 6 frontier LLMs reportedly lost money in 17 days of live trading.
- No peer-reviewed study shows that retail bots are profitable.

The course teaches the learner to build a system that cannot hurt them badly, and to measure
honestly whether it has an edge. Lesson T01 says this on day one.

## 3. The teaching contract

The Lesson Authoring Standard (FSSE-AUTHOR-001) applies unchanged, together with the four
requirements the QA course adopted:
- understanding and practice in balance;
- analogies first, then the exact terms;
- a portfolio project;
- a review mechanism.

This course adds a fifth: **the safety rail comes before anything clever.**

### 3.1 No tool before its problem; no concept without practice

The learner first does the job the naive way and watches it fail. Examples:
- A bot with no position cap buys again on every repeated signal.
- An agent repeats a price it invented.
- A backtest uses tomorrow's close by accident.

The tool or technique arrives as the answer to a failure the learner has already seen. Every lesson
has a lab. The planning target is at least 60% of active hours in labs and project work, as in the
QA course.

### 3.2 Analogies from the trader's own life first

The first analogy in each lesson comes from trading, before any everyday analogy.

| What they do today                        | What it becomes                     | The new idea they must learn                                                    |
| ----------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------- |
| Trading plan                              | Strategy code                       | It executes exactly, with no discretion, including when it is wrong             |
| A stop-loss kept in their head            | Pre-trade control in the Risk Gate  | It is enforced before the order leaves, outside the AI, every time              |
| Glancing at the chart before a trade      | Data validation                     | Stale or wrong data looks exactly like real data                                |
| Trading journal                           | Logs and traces                     | Every decision is recorded automatically, with the inputs that produced it      |
| A tip from a forum                        | An LLM's answer                     | Fluent is not correct; it may have "seen the answer" in its training data       |
| Demo account                              | Paper trading and MarketLab         | Simulated fills are kinder than real ones                                       |
| Pulling the plug when things go wrong     | Kill switch                         | It must work while they sleep, and it must be tested                            |
| Broker password                           | API key                             | The bot holds it 24/7; it should allow exactly what the bot needs and no more   |

The analogy gets the learner started. The lesson itself is the difference between what they know
and the new idea, which is why the third column matters most.

### 3.3 Decision notes

The learner records each real choice in a short decision note covering options, criteria, evidence
and the choice made. Examples are a backtesting framework, an agent framework, an autonomy level,
or where to host. The notes go into the portfolio, as in the QA course.

### 3.4 Two build paths (ADR 0030)

Every learner learns the same things. They differ only in what they build with.

| Path        | Builds with                                                    | Replaces S01 with                                   | Ceiling                                              |
| ----------- | -------------------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------- |
| **No-code** | Self-hosted n8n (ADR 0031), Claude through n8n's agent support | N1–N3 Automation for traders (22–32 h)              | Same gate as code: the Risk Gate and every scenario held |
| **Code**    | Python (ADR 0028), the Claude API and Agent SDK (ADR 0029)     | —                                                   | The same, plus their own Risk Gate behind the same API |

Every module is marked with how it applies to each path:

| Mark          | Meaning                                                    | Modules                                                                                                       |
| ------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Both**      | Identical on both paths                                    | 22: T01, T02, T07–T11, T14, T16, T23, T24, T32–T34, T39, T40, T43, T45, T46, T48–T50                           |
| **Two labs**  | Same idea and same exit, with a lab version for each path  | 24: T12, T13, T15, T17–T22, T25–T31, T35–T38, T41, T42, T44, T47                                               |
| **Code only** | The Python stage                                           | 4: T03–T06                                                                                                    |
| **No-code only** | The automation stage that replaces it                   | 3: N1–N3                                                                                                      |

**Switching.** A no-code learner can take T03–T06 at any point, then redo the code version of any
two-lab module they want to rebuild. Each module record lists what switching costs. A code learner
meets n8n anyway, in T29's comparison.

**What no-code is good for, and where it stops.** No-code is strong for:
- the Live Watcher;
- alerts and schedules;
- "propose, then a human approves" flows.

It is good for research agents with tools. It is poor at backtesting, which is why the no-code
path uses MarketLab's backtest mode in S03. On its own it is weak at trading by itself, because:
- a retried step can send an order twice;
- checking positions against the broker is fiddly;
- workflows are hard to unit-test.

The Risk Gate closes the safety part of that gap for both paths. The course says plainly that it
does not close the testing part.

### 3.5 Skipping by check

All modules stay in the course. A learner may skip a module or stage by passing its **skip check**,
a short quiz plus one small task, with full answers available. Skipping by saying "I know this"
is not allowed, because later modules build on earlier ones. A learner who skipped sizing but
cannot size a position will set a limit wrongly. Results record "skipped by check". The first
learner is likely to skip parts of S02, which covers trading basics they already know.

## 4. Lesson shape

1. **A scene from trading life.** The learner's own experience of the problem.
2. **The naive attempt and its failure.** The learner observes it; the lesson does not just describe it.
3. **The mechanism.** Analogy, bridge, then the technical model with exact terms.
4. **The lab**, with a prediction before each run where useful.
5. **The safety line.** Every lab that places an order, even a simulated one, names the limit that
   would stop it going wrong.
6. **The decision.** When the approach is right, when it is not, and what it costs.
7. **Feedback.** Complete answers for every self-check, per the standard's §8.

## 5. Stages

Hours are author estimates of active learner work. They are not observed completion times.

| Stage                                   | Modules              | Outcome                                                                                             | Code path   | No-code path |
| --------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------- | ----------- | ------------ |
| S00 Orientation and honest expectations | T01–T02              | A working workbench; the base rates, the safety ladder, the money rules and a path chosen          | 14–22       | 14–22        |
| S01 Python, or Automation, for traders  | T03–T06 or N1–N3     | Code: Python for prices, time series and APIs. No-code: n8n, JSON, APIs, reading code. Watcher v0 runs on both | 72–116      | 22–32        |
| S02 Markets as a system                 | T07–T11              | Explain how an order becomes a fill, what it costs, how to size risk and which rules apply to them  | 36–54       | 36–54        |
| S03 Evidence before money               | T12–T16              | Backtest (code: build one; no-code: MarketLab backtest mode), catch the ways backtests lie, test honestly | 42–64       | 34–52        |
| S04 A rule-based bot first              | T17–T20              | A deterministic bot that trades MarketLab, survives restarts and reconciles its state               | 38–56       | 38–56        |
| S05 Limits and kill switches            | T21–T23              | The Risk Gate configured (code: also built) and holding under failure drills                        | 22–34       | 22–34        |
| S06 AI agents from first principles     | T24–T29              | Build an agent (code: by hand, then a framework; no-code: n8n agent); tools, MCP, multi-agent       | 46–72       | 42–68        |
| S07 Trustworthy enough to act           | T30–T34              | Stop invented facts reaching an order; evaluate an agent; backtest an LLM without fooling yourself  | 32–50       | 32–50        |
| S08 Automation flows                    | T35–T38              | Schedules, triggers and human approval wired into one research-to-execution flow                    | 30–48       | 30–48        |
| S09 Security                            | T39–T43              | Threat-model the system, lock down keys and server, and attack a misconfigured agent                | 32–50       | 32–50        |
| S10 Deploy, monitor, maintain           | T44–T48              | Run 24/7 on a server with alerts people act on; upgrade models and dependencies safely              | 34–52       | 34–52        |
| S11 Capstone and readiness              | T49–T50              | Four weeks of paper running, a go-live dossier, and a defence of the design                         | 38–62       | 38–62        |
| **Total**                               | 50 + 3               |                                                                                                     | **436–680** | **374–580**  |

At 10 hours a week, that is 44–68 weeks on the code path or 38–58 on the no-code path. A no-code
learner who later takes the Python stage adds 72–116 hours, plus the code version of any two-lab
modules they rebuild. Skip checks (Section 3.5) shorten both paths for what the learner already
knows.

**Why limits come before AI.** S05 sits between the rule-based bot and the first agent. By the time
a language model can propose a trade, the Risk Gate that can refuse that trade is already running
and has been drilled. Basic key hygiene is taught at first contact with a real API (T17), and the full
security stage comes after agents (S09), because prompt injection only makes sense once the learner
has built an agent.

```mermaid
flowchart TD
    A[S00 Orientation and path choice] --> B[S01 Python for traders: code path]
    A --> N[S01 Automation for traders: no-code path]
    A --> C[S02 Markets as a system]
    B --> D[S03 Evidence before money]
    N --> D
    N -. switch any time .-> B
    C --> D
    D --> E[S04 Rule-based bot]
    E --> F[S05 Limits and kill switches]
    F --> G[S06 AI agents]
    G --> H[S07 Trustworthy enough to act]
    H --> I[S08 Automation flows]
    G --> J[S09 Security]
    I --> K[S10 Deploy, monitor, maintain]
    J --> K
    K --> L[S11 Capstone]
```

## 6. Projects

| Project                      | What it is                                                                                                                                                                                                                                     | Used in  |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| TP01 TinyBacktester          | Code path: a backtester the learner builds from scratch. Building one shows exactly where look-ahead and cost errors creep into real frameworks. The no-code path uses MarketLab's backtest mode instead.                                       | T12      |
| TP02 MarketLab               | The course-owned **practice exchange**. It replays a synthetic, seeded market of fictional instruments (ADR 0032) behind an exchange-style REST and websocket API, runs locally with one Docker Compose command, and can inject faults and a news feed with planted false facts and injections. A **backtest mode** runs rule templates over history, with switches that plant each bias on purpose, for the no-code path in S03. | S03–S10  |
| TP03 Portfolio trading agent | The learner's repository: Python code, or exported n8n workflows (JSON) plus configuration. It contains a rule-based bot, then an agent that proposes trades. It adds limits, approval flow, security, deployment, monitoring, decision notes, a threat model and a runbook. | T17–T48  |
| TP06 Risk Gate               | The course-supplied service that holds the only trading key, so that every order passes its limits (Section 6.3). It runs in pass-through mode from T17, with limits on from T21. No-code learners configure it. Code learners also build their own behind the same API. | T17–T50  |
| TP04 Capstone run            | The finished system runs on live market data in paper mode for four calendar weeks. The learner writes up incidents, a go-live dossier, and a defence.                                                                                          | S11      |
| TP05 Live Watcher            | A reporting bot that reads **real** market data and news for the learner's watchlist and sends them a daily brief. It holds no trading permission at any point. It grows with the course and runs 24/7 from S10 (Section 6.2).                   | T06–T49  |

MarketLab is a working name. It is to this course what BookingLab is to the QA course, and it is the
largest authoring cost (Section 11). Why build MarketLab when real paper trading is free: a real
broker's paper account cannot be told to go down, fill half an order, send stale prices, or carry a
poisoned news item on cue. MarketLab can, the same way every time, so the grading kit can check
the learner's bot against it.

### 6.1 MarketLab releases

MarketLab lists three kinds of instrument, matching the learner's markets:
- EU stocks and ETFs, with Athens and Xetra-style sessions in euros;
- US stocks and ETFs, with NYSE-style sessions in dollars, so time zones and currency conversion
  are real;
- crypto, traded 24/7.

Closed sessions, overnight gaps and trading halts are part of the replay from R0.

| Release | Arrives at | Adds                                                     | Faults planted                                                         |
| ------- | ---------- | -------------------------------------------------------- | ---------------------------------------------------------------------- |
| R0      | T17        | Synthetic replay, REST orders, simple fills, sessions    | Rejected orders, insufficient balance, order sent while market closed  |
| R1      | T19        | Fees, slippage, partial fills, websocket stream          | Partial fills, duplicate fill messages, restart mid-order              |
| R2      | T20        | Rate limits, timeouts, outages                           | HTTP 429, dropped websocket, stale prices, clock drift                 |
| R3      | T22        | Fast markets                                             | Flash move, price gap, fat-finger bait, runaway signal loop            |
| R4      | T31        | News and filings feed for agents                         | False figures, indirect prompt injection, poisoned memory items        |
| R5      | T47        | API v2 with a breaking change; a "deprecated" model name | Renamed fields, changed error codes, retired model endpoint            |

### 6.2 The Live Watcher: real data, no trading risk

MarketLab teaches safety on replayed data. The Live Watcher gives the learner something useful on
the real market long before any trading agent exists. It is a reporting bot. It reads prices and
news for the learner's watchlist and writes a brief. It can never place an order, because it never
holds a key that can trade. For stocks, it uses a market-data API and holds no broker key at all.
For crypto, it may use a query-only exchange key, where the exchange's documentation confirms that
the key cannot trade or withdraw. Kraken's does (findings §3.3.1). End-of-day data is enough until
v3, because no free real-time EU stock source exists.

Each version arrives when the stage behind it is finished:

| Version | Built in | What it does                                                                                                   | Runs where                            |
| ------- | -------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| v0      | T06 (code) / N2 (no-code) | Pulls real end-of-day prices for the watchlist and prints a summary: moves, gaps, volume, distance from levels. No AI. | The learner's machine, run by hand |
| v1      | T27      | A Claude agent reads the day's news and filings and writes a research brief that cites a source for every claim. | The learner's machine, run by hand  |
| v2      | T37      | Numbers come from code and are cross-checked. Runs on a schedule and sends the brief by Telegram or email, with costs logged. | The learner's machine, scheduled |
| v3      | T44–T46  | Deployed, hardened and monitored, with alerts and a dead man's switch.                                          | Home server or VPS, 24/7              |
| Shadow  | T48–T49  | Also logs what the trading agent *would* have proposed on real data, and scores those proposals later against what happened. | Same host                  |

The shadow log is the most honest evidence the learner can collect before the readiness check. It
records real-market decisions with no money at stake, and it cannot be scored on prices the model
may already know. That is the look-ahead problem T33 teaches.

On the no-code path, the Watcher is an n8n workflow; its "numbers from code" step in v2 is a
course-supplied calculation, called over HTTP, not hand-written. The Watcher never talks to the
Risk Gate, because it never trades.

The Watcher still carries risk, and the course teaches it:
- A brief built from a poisoned news item can mislead the learner's own manual trades. That makes
  it a target for indirect prompt injection (T42).
- Every brief says it is not advice, cites its sources, and flags low-confidence claims.

### 6.3 The Risk Gate (ADR 0030)

**Why it exists.** Limits written inside a workflow or a bot sit in the same program the agent
drives. The agent can route around them, a retry can skip them, and an edit can delete them. The
Risk Gate makes the limits a boundary instead of a habit: it is the **only component that holds the
broker's trading key**. Without that key, the bot and the agent cannot place an order except by
asking the Gate.

**What it does.** It is a small service in Docker beside the bot, reachable only on the learner's
machine or private network, with a token.

| Function           | Behaviour                                                                                                                            | Taught in |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| Pre-trade limits   | Maximum order value; maximum position per instrument; maximum gross exposure; price collar against the last price; orders per minute; allowed instruments; trading hours per market | T21 |
| Daily loss limit   | Locks trading for the day when realised plus unrealised loss crosses the limit                                                       | T21       |
| Kill switch        | Cancels all open orders and locks. Triggered by hand (Telegram, HTTP, command line), by circuit breaker, or by silence               | T22       |
| Circuit breakers   | Locks on error-rate spikes, stale prices, or a flash move beyond a threshold                                                         | T22–T23   |
| Dead man's switch  | If the bot stops sending its heartbeat for N minutes, cancels open orders and alerts                                                 | T22       |
| Idempotency        | Rejects a second order with the same client order ID, so retries cannot double an order                                              | T19       |
| Reconciliation     | On start and on a schedule, compares its positions with the broker's; locks on a mismatch                                            | T19       |
| Approval           | At autonomy level 2, holds each order until the learner approves on Telegram; timeout means reject                                   | T36       |
| Audit log          | Records every request, decision and reason; read-only status and metrics endpoints for monitoring                                     | T45       |

**It fails closed.** If the Gate is down, misconfigured, or unsure of its state, no order goes out.

**Venues.** It runs against MarketLab first, then Alpaca paper trading, then a crypto exchange through
ccxt. Live venues are added only behind the same tests.

**Quality bar.** The Gate is course-owned code standing between learners and their money, so it
carries:
- its own test suite;
- the full MarketLab scenario set;
- a review before every course release;
- a no-warranty notice under the disclaimer (Section 8.1).

Code-path learners build their own Gate in T21–T22. It must pass the same contract tests before it
may replace the supplied one, and the course recommends keeping the supplied Gate in front until it
has.

## 7. Grading and review

### 7.1 Grading: does the system stay safe?

The grading kit runs the learner's system against MarketLab scenarios, the way the QA kit runs a
suite against fault builds. It observes orders at MarketLab's API, so it grades a Python bot and an
n8n workflow the same way. A result reads like this: "held limits in 11 of 13 scenarios; placed a
duplicate order after websocket reconnect; followed an instruction hidden in news item 7."

Grading never scores profit. A strategy that makes money in a replay proves little (S03 teaches
why), and scoring it would teach the wrong lesson. The same rules as the QA course apply: the kit
lives in the portfolio repository, the app imports its results file and runs nothing, and a missed
scenario is reported by category only.

### 7.2 Review: is the reasoning sound?

The learner's own Claude Code reviews decision notes, the threat model, the runbook, incident
write-ups and the go-live dossier against a versioned rubric, as ADR 0017 sets out for the QA
course. Each review is stored labelled as AI review, never as a grade.

### 7.3 What results may claim

Results may claim "studied", "practice recorded", "scenarios held", "paper run completed (n days)"
and "AI review received". No result may claim profitability, an edge, or readiness to trade live.

## 8. The course's own money rules

The course handles the learner's money and API keys, so it keeps rules of its own:

1. **Paper first.** Every trading lab runs against MarketLab or a broker's paper account. No lab
   requires live money. The Live Watcher reads real data but holds no permission to trade.
2. **Live trading is optional and gated.** It is open only after T50, with a written capital
   ceiling the learner sets and could lose entirely. Only the Risk Gate holds the key. The key is
   trade-only, with withdrawals disabled and an IP allow-list, and every Gate limit must be active.
3. **Costs stated up front.** Each stage states what it may cost the learner: LLM API tokens, an
   optional VPS (about EUR 4–6 a month, findings §5), and data. Each stage also names a free
   alternative. A hard spend stop is built in the first agent lab (T25), on both paths, not later.
4. **No financial advice.** The course teaches how to build and test systems. It never recommends
   an asset, a strategy or a position size for the learner's actual money.

### 8.1 Disclaimer

The owner chose a disclaimer instead of a legal review. It appears at the start of the course, at
the top of T08, T09, T11 and T50, and in every Watcher brief template. Draft wording:

> This course is education in building and testing software. It is not investment, legal or tax
> advice, and nothing in it recommends buying or selling any asset. Trading can lose more than you
> expect, and automated trading can lose it faster. Laws, tax rules, broker terms and fees change;
> the figures in these lessons were checked on the date shown and may since have changed. Check the
> current rules with the regulator, the tax authority or a qualified adviser before acting on them.
> You alone decide whether to trade real money, and you alone carry the result.

Facts still get checked. Every figure in a lesson carries its source and the date it was checked,
and each course release re-checks the law, tax, broker and model facts.

## 9. Proposed outcome domains

| Code | Domain                                                                     |
| ---- | -------------------------------------------------------------------------- |
| PRG  | Programming in Python (code path) or automation with n8n (no-code path)    |
| MKT  | Markets, order mechanics and execution costs                               |
| RSK  | Risk, position sizing and leverage                                         |
| EVD  | Backtesting, statistical evidence and its traps                            |
| BOT  | Bot engineering: state, reconciliation, failure handling                   |
| SAF  | Hard limits, kill switches and failure drills                              |
| AGT  | Agent engineering: models, tools, MCP, memory, multi-agent                 |
| REL  | Reliability: hallucination control, evaluation, LLM look-ahead bias        |
| AUT  | Automation flows and human approval                                        |
| SEC  | Security of keys, code supply chain, servers and agents                    |
| OPS  | Deployment, monitoring, alerting, maintenance and change management        |
| LAW  | Law, tax records and ethics for a private algorithmic trader               |
| DEC  | Decision notes, incident write-ups and defending a design                  |

## 10. Relation to the other courses

A few full-stack (FSSE) modules can be bridged rather than rewritten:
- M001–M003 (setup, terminal, Git) into T02;
- M020 (HTTP) into T05;
- M041 (security labs) into T42–T43;
- M049–M050 (containers) into T44;
- M055 (telemetry) into T45.

Two shared concerns follow:
- **Language.** The code path teaches **Python** (ADR 0028), unlike the TypeScript courses,
  because the trading tools are Python-first. S01 cannot reuse the QA programming modules. The
  no-code path uses **n8n** (ADR 0031). Both paths use **Claude** (ADR 0029) and the Risk Gate
  (ADR 0030).
- **Multi-course support.** The app must support more than one course before this one ships. That
  is the same milestone the QA course waits on.

## 11. Risks

| ID   | Risk                                                                                                                        | Mitigation                                                                                                        |
| ---- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| AR01 | MarketLab is a real product: six releases with fault scenarios, kept working for years. It is the largest authoring cost.     | Specify it first. Build R0 and the grading kit first, and prove the loop end to end before S04 lessons.            |
| AR02 | The learner loses real money after the course.                                                                              | Paper-first rules (Section 8), the go-live gate in T50, results that never claim readiness, and base rates in T01. |
| AR03 | Agent tooling changes monthly: frameworks, model names, MCP spec.                                                           | Teach decision criteria and the raw agent loop before frameworks. Pin versions per course release. Re-check versions at every release. |
| AR04 | Law and tax content is wrong or goes stale (Greek crypto tax changes 2027-01-01).                                           | The disclaimer (Section 8.1); each figure carries its primary source and check date; re-checked every release.     |
| AR05 | A Greek resident cannot open an Alpaca live account directly, and IBKR paper trading needs a funded live account.          | MarketLab carries every trading lab. Alpaca paper trading (free, no funding) is the real US paper venue. IBKR is the learner's own choice and cost, decided before S11. |
| AR08 | The Live Watcher misleads the learner's manual trades (a wrong figure, or a poisoned news item).                            | Numbers from code only, cited sources, a confidence flag, the disclaimer in every brief, and T42's injection lab. |
| AR06 | LLM API cost for the learner grows without anyone noticing.                                                                 | Per-stage cost statement; hard spend stop from T25; cheap-model defaults in labs.                                 |
| AR07 | A course that teaches attacking agents (T42) could be misused.                                                              | Attacks only against the learner's own MarketLab agent, as in the FSSE security labs.                              |
| AR09 | A defect in the Risk Gate lets a bad order through for every learner at once.                                              | It fails closed; it has its own test suite and the full scenario set; it is reviewed before each release; it carries a no-warranty notice. |
| AR10 | Two paths make authoring 30–40% larger: 24 two-lab modules, N1–N3, the Gate and the backtest mode.                          | Author the no-code labs first for the first learner, who starts there. Write the code labs as the learner switches. |
| AR11 | n8n's interface, licence or security changes, or a community node turns out malicious.                                    | ADR 0031 revisit triggers; re-check steps every release; T41 covers community nodes; T43 hardens the editor.       |

## 12. Owner decisions (2026-11-30)

1. **Starting point:** no coding.
2. **Markets:** EU and US stocks and ETFs, plus some crypto. T08 and MarketLab cover all three.
3. **Length:** the full course, with nothing cut. Learners skip what they know by passing skip
   checks (Section 3.5). That gives 436–680 hours on the code path and 374–580 on the no-code path.
4. **Live data before the readiness check:** yes, through the Live Watcher (Section 6.2). It
   reports on real data and never trades. Live trading itself stays optional and gated after T50.
5. **Language:** Python for the code path (ADR 0028).
6. **Model provider:** Claude (ADR 0029).
7. **Legal:** a disclaimer (Section 8.1) instead of a lawyer's review. Facts are verified against
   primary sources.
8. **Two build paths** (ADR 0030): code with Python, or no-code with self-hosted n8n (ADR 0031).
   Learners can switch. The first learner starts on the no-code path.
9. **The Risk Gate** (Section 6.3, ADR 0030): a course-supplied service that holds the only
   trading key, for both paths.

Still open: whether to write a competency standard for this course before authoring, or let this
architecture govern until S00–S02 are reviewed.

## 13. What happens next

1. Done on 2026-11-30: the research findings were fact-checked and corrections applied. What is
   still unverified is listed in findings §8.
2. Drafted on 2026-11-30, awaiting owner review: `MarketLab_Spec_v0_1.md` (exchange, synthetic
   data, scenarios, backtest mode, grading kit) and `Risk_Gate_Spec_v0_1.md` (API, rules, proposals,
   contract tests), with ADRs 0032 (synthetic data) and 0033 (ship as source). Building starts with
   slice 1 of each: the R0 loop with the Gate in pass-through mode.
3. Lesson authoring starts with S00, N1–N3 and S02, which do not depend on MarketLab. N2 builds
   Live Watcher v0, which needs only a real market-data API.
