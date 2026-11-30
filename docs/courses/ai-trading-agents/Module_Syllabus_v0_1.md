---
title: 'AI Trading Agents Module Syllabus'
document_id: 'AITA-SYL-001'
version: '0.1'
date: 2026-11-30
status: 'Syllabus proposal for owner review; no lessons authored'
companions: 'Curriculum_Architecture_v0_1.md; Research_Findings_v0_1.md'
---

# AI Trading Agents Module Syllabus v0.1

Each record gives the source, the prerequisites, the effort, the topics, the real-world case or
failure the module opens with, and the exit evidence. Hours are author estimates.

- **New** means written for this course only.
- **Bridged** means an FSSE module with a short bridge lesson that frames it for a trader.

Each record also carries a **Path** mark (architecture §3.4, ADR 0030):
- **Both**: identical on both paths.
- **Two labs**: the same idea and exit, plus a **No-code lab** line describing the n8n version.
- **Code only**: T03–T06.
- **No-code only**: N1–N3.

On the no-code path, a prerequisite of T03–T06 means N1–N3 instead. Every module may be skipped by
passing its skip check (architecture §3.5).

Facts in the "Case" lines come from `Research_Findings_v0_1.md`. Check them against their sources
before authoring.

## S00 Orientation and honest expectations

### T01 What bots and agents can and cannot do

**Path:** Both.

**Source:** New. **Prerequisites:** none. **Effort:** 4–6 h.
**Topics:**
- What a trading bot is, what an AI agent is, and how they differ.
- Choosing a build path, no-code or code, and what switching later costs.
- The base rates: day traders, CFD accounts, and the Alpha Arena results.
- Why "it made money in a backtest" is weak evidence.
- The autonomy ladder the course climbs.
- The course's money rules.
- What the course will and will not claim.

**Case:** Alpha Arena Season 1. Six LLMs started with USD 10,000 each, and 4 of 6 lost money in 17
days. The pool's loss is reported at 28%, in secondary sources only.
**Exit:** A written personal charter: goals, the capital they could lose entirely, and the line they
will not cross without evidence.

### T02 The workbench

**Path:** Both.

**Source:** Bridged (FSSE M001–M003). **Prerequisites:** T01. **Effort:** 10–16 h.
**Topics:**
- VS Code, the terminal, Git and Python with `uv`.
- Docker basics, enough to run MarketLab.
- The portfolio repository template.
- Running the grading kit once.
- How to get unstuck.

**Exit:** MarketLab R0 running locally, with one grading pass on a sample bot.

## S01 (code path) Python for traders

The learner starts from zero (owner decision, 2026-11-30). The stage is written for someone who has
never programmed. Every example works on prices, orders or trades.

### T03 Python through prices

**Path:** Code only.

**Source:** New. **Prerequisites:** T02. **Effort:** 30–50 h. This is the largest module in the
course, authored as about eight lessons.
**Topics:**
- What a program is, and running one.
- Values, variables, arithmetic and Boolean logic, and strings.
- Conditions and loops.
- Functions, parameters, return values and scope.
- Lists, dictionaries and sets.
- Files: reading a CSV of trades.
- Modules, and a first class: `Order` and `Position`.
- Floating-point error in prices, and `Decimal` for money.
- Computing position size and P&L, and checking the results against values worked out by hand.

**Exit:** A position-size and P&L calculator that reads a trade file. Predictions are recorded
first, and the calculator is checked at the boundaries.

### T04 Time series with pandas

**Path:** Code only.

**Source:** New. **Prerequisites:** T03. **Effort:** 16–26 h.
**Topics:**
- OHLCV data (open, high, low, close, volume).
- Indexing by time, time zones and exchange sessions.
- Resampling, gaps and missing bars.
- Computing indicators, and the off-by-one bar that creates look-ahead.

**Exit:** An indicator module, with a test that proves no value uses a future bar.

### T05 Talking to services

**Path:** Code only.

**Source:** Bridged (FSSE M020 HTTP). **Prerequisites:** T03. **Effort:** 12–18 h.
**Topics:**
- HTTP, JSON and REST.
- Authentication headers and signatures.
- Websockets for streaming prices.
- Rate limits, HTTP 429, retries with backoff, and timeouts.
- A real market-data API for EU and US stocks and crypto, with a key kept out of the code.

**Exit:** A client that pulls MarketLab prices and survives a forced 429 and a dropped stream. The
same client pulls real end-of-day prices.

### T06 Errors, logging and tests; Live Watcher v0

**Path:** Code only.

**Source:** New. **Prerequisites:** T04, T05. **Project:** TP05. **Effort:** 14–22 h.
**Topics:**
- Exceptions and stack traces; the debugger.
- Structured logging.
- pytest; tests as the bot's seatbelt.
- Testing time-dependent code: market sessions, time zones, holidays.

**Exit:**
- A diagnosed and fixed defect in an unfamiliar small bot, including a first hypothesis that was
  wrong.
- **Live Watcher v0:** a tested script that summarises the learner's real watchlist (moves, gaps,
  volume, distance from levels). It is run by hand and contains no AI.

## S01 (no-code path) Automation for traders

These three modules replace T03–T06 on the no-code path (ADR 0030). A no-code learner can take
T03–T06 later, at any point.

### N1 The automation workbench

**Path:** No-code only. **Source:** New. **Prerequisites:** T02. **Effort:** 8–12 h.
**Topics:**
- n8n self-hosted in Docker (ADR 0031): workflows, nodes, triggers, executions.
- Credentials: where they are stored and the encryption key (`N8N_ENCRYPTION_KEY`).
- Exporting workflows to Git as JSON.
- Reading an execution log.
- Keeping n8n updated, because its advisories are frequent.

**Exit:** A scheduled workflow, exported to the portfolio repository, with no secret in the JSON.

### N2 Data and services without code; Live Watcher v0

**Path:** No-code only. **Source:** New, drawing on FSSE M020 (HTTP). **Prerequisites:** N1.
**Project:** TP05. **Effort:** 10–14 h.
**Topics:**
- JSON, HTTP requests and REST.
- Authentication headers.
- Rate limits and HTTP 429.
- n8n expressions.
- A real market-data API.
- Time zones and market sessions.
- Testing a workflow on pinned sample data.

**Exit:**
- A workflow that pulls MarketLab prices and survives a forced 429.
- **Live Watcher v0:** a summary of the real watchlist (moves, gaps, volume, distance from levels),
  run by hand, with no AI.

### N3 Reading code you did not write

**Path:** No-code only. **Source:** New. **Prerequisites:** N2. **Effort:** 4–6 h.
**Topics:**
- Enough Python and JavaScript to read a Code node, a community node and a "free bot" script.
- Spotting network calls, file access and use of secrets.
- Why this is a security skill even for someone who never writes code.

**Exit:** An annotated reading of a short supplied script that names what it sends where.

## S02 Markets as a system

### T07 How an order becomes a trade

**Path:** Both.

**Source:** New. **Prerequisites:** T01. **Effort:** 8–12 h.
**Topics:**
- The order book and the spread.
- Market, limit and stop orders.
- Slippage, maker and taker fees, partial fills.
- Order lifecycle states.
- What a fill really costs compared with the chart price.

**Exit:** The real cost of 20 MarketLab trades reconciled against a naive chart-price estimate.

### T08 What a retail trader in Greece can reach

**Path:** Both.

**Source:** New. **Prerequisites:** T07. **Effort:** 8–12 h.
**Topics:**
- EU stocks and ETFs: exchanges, sessions, and which broker APIs reach them.
- US stocks and ETFs from the EU:
  - US hours in Athens time, including the weeks when daylight-saving changes don't line up;
  - EUR/USD conversion cost;
  - US dividends: 30% withheld for a Greek resident, because the treaty gives no reduction and a
    W-8BEN does not change that (findings §3.4);
  - why EU brokers offer UCITS ETFs rather than US-listed ones (the PRIIPs key information
    document).
- Tax treatment of foreign-listed gains is not taught as figures. The learner is sent to an
  adviser, under the disclaimer.
- Crypto spot compared with perpetual futures, and venues licensed under MiCA.
- FX and CFDs, with ESMA's leverage caps (30:1 down to 2:1), at awareness depth.
- Options, at awareness depth.
- Paper accounts, testnets, and read-only keys for the Live Watcher.

**Exit:** A venue decision note for each of the learner's three markets.

### T09 Risk and position sizing

**Path:** Both.

**Source:** New. **Prerequisites:** T07, T03. **Effort:** 8–12 h.
**Topics:**
- Risk per trade.
- Drawdown arithmetic: losing 50% needs a 100% gain to recover.
- Volatility-based sizing.
- The Kelly criterion, and why fractional Kelly when the edge is uncertain.
- Leverage, margin and liquidation.

**Case:** Alpha Arena: one model reportedly ran 17.2x leverage (secondary sources only).
**Exit:** A sizing function with stated limits, tested at the edges.

### T10 Strategy families and why edges decay

**Path:** Both.

**Source:** New. **Prerequisites:** T09. **Effort:** 8–12 h.
**Topics:**
- Trend following, mean reversion and momentum.
- Market making, arbitrage and carry, at awareness depth.
- What each assumes about the market.
- Regime change, crowding and edge decay.

**Exit:** One strategy chosen for the course project, with its assumptions written down.

### T11 Rules of the road

**Path:** Both.

**Source:** New; opens with the course disclaimer (architecture §8.1), and every rule cites its
primary source and check date. **Prerequisites:** T07. **Effort:** 4–6 h.
**Topics:**
- Market abuse (MAR Article 12), which applies to anyone: spoofing, layering and wash trades a bot
  can commit by accident.
- Why MiFID II algorithmic-trading duties target firms.
- Selling signals or bots counts as regulated advice.
- Records needed for tax.
- Broker terms on automation.

**Exit:** A compliance checklist the project's bot must pass.

## S03 Evidence before money

### T12 Project: TinyBacktester

**Path:** Two labs.

**Source:** New. **Prerequisites:** T04, T10. **Project:** TP01. **Effort:** 14–22 h.
**Topics:**
- The event loop of a backtest.
- Bars, signals, orders and fills.
- Fees and slippage models.
- The equity curve.
- Vectorised compared with event-driven backtesting.

**No-code lab:** Uses MarketLab's backtest mode: picks a rule template, sets its parameters, and reads the equity curve and trade list. No backtester is built. Effort on this path: 6–10 h.

**Exit:** A working backtester. It reproduces a known result within a stated tolerance.

### T13 How backtests lie

**Path:** Two labs.

**Source:** New. **Prerequisites:** T12. **Effort:** 10–14 h.
**Topics:**
- Look-ahead bias and survivorship bias.
- Cost neglect.
- Overfitting and data snooping.
- The probability of backtest overfitting (Bailey et al.).

**Lab:** The learner plants each bias in TinyBacktester and watches the equity curve improve.

**No-code lab:** Switches on each of the backtest mode's bias switches (look-ahead, survivorship, zero costs, parameter sweep) and watches the curve improve.

**Exit:** A bias audit of a supplied "too good" backtest.

### T14 Testing honestly

**Path:** Both.

**Source:** New. **Prerequisites:** T13. **Effort:** 8–12 h.
**Topics:**
- In-sample and out-of-sample data.
- Walk-forward testing.
- Sharpe, Sortino, maximum drawdown and profit factor.
- The deflated Sharpe ratio.
- How many trials were run, and why that number matters.

**Exit:** A test report for the project strategy that states its own weaknesses.

### T15 Choosing a framework

**Path:** Two labs.

**Source:** New. **Prerequisites:** T14. **Effort:** 6–10 h.
**Topics:**
- vectorbt, Freqtrade, NautilusTrader, Lean and Hummingbot compared on criteria: language, asset
  class, backtest-to-live parity, maintenance (backtrader is unmaintained since 2023), licence.

**No-code lab:** Compares MarketLab's backtest mode with one external backtester chosen at authoring time, and writes a decision note on what each hides.

**Exit:** A decision note, and the project strategy ported to the chosen framework.

### T16 Paper trading and the sim-to-live gap

**Path:** Both.

**Source:** New. **Prerequisites:** T14. **Effort:** 4–6 h.
**Topics:**
- What paper accounts simulate and what they do not: fills, queue position, liquidity.
- How much paper evidence is enough.

**Exit:** A gap list for the learner's own venue.

## S04 A rule-based bot first

No AI in this stage. The bot must be dull and correct before anything clever joins it.

### T17 Broker and exchange APIs

**Path:** Two labs.

**Source:** New. **Prerequisites:** T05, T16. **Effort:** 8–12 h.
**Topics:**
- API keys and their permissions.
- The first key-hygiene rules: trade-only, no withdrawals, IP allow-list.
- Placing, querying and cancelling orders.
- Client order IDs and idempotency.
- The Risk Gate in pass-through mode, on both paths. From the first order it holds the only trading
  key, and every order goes through it. Its limits are switched on in T21.
- Testnets and ccxt.

**Case:** 3Commas, 2022. About 100,000 keys leaked, and losses ran to USD 15–22M.

**No-code lab:** Calls MarketLab through the Risk Gate with n8n's HTTP Request node. The Gate starts here in pass-through mode: it holds the key and enforces idempotency, with limits off until T21. Sets client order IDs explicitly, and turns Retry On Fail off on every order step.

**Exit:** Orders placed and cancelled on MarketLab R0, with idempotent client IDs.

### T18 Bot architecture

**Path:** Two labs.

**Source:** New. **Prerequisites:** T17. **Effort:** 10–14 h.
**Topics:**
- The pipeline: data, signal, risk check, execution, state.
- The event loop and its configuration.
- Separating strategy from plumbing.
- Logging every decision with its inputs.

**No-code lab:** Builds the pipeline as one n8n workflow: Schedule Trigger, data, signal (IF/Switch nodes), Risk Gate call, decision log. Learns that missed schedule runs are discarded by default.

**Exit:** The project bot trades MarketLab end to end, with a decision log.

### T19 State, restarts and reconciliation

**Path:** Two labs.

**Source:** New. **Prerequisites:** T18. **Effort:** 8–12 h.
**Topics:**
- Crashing mid-order.
- Duplicate orders on reconnect.
- The bot's view of its position against the broker's, and reconciling them at startup and on a
  schedule.
- Partial fills.

**No-code lab:** Runs restart and duplicate-order drills on the workflow, and reconciles through the Gate's reconcile endpoint.

**Exit:** The bot passes the MarketLab R1 restart scenarios.

### T20 Project milestone: a resilient rule-based bot

**Path:** Two labs.

**Source:** New. **Prerequisites:** T19. **Project:** TP03. **Effort:** 12–18 h.
**Topics:**
- Rate limits, outages and stale data handled on purpose.
- What the bot must do when it is unsure: usually nothing.

**No-code lab:** Uses an error workflow (Error Trigger) to handle 429s, outages and stale data, and passes the same R2 scenarios as the code path.

**Exit:** The MarketLab R2 scenarios pass, and the first AI review of a decision note is received.

## S05 Limits and kill switches

### T21 Pre-trade controls outside the model

**Path:** Two labs.

**Source:** New. **Prerequisites:** T20. **Effort:** 8–12 h.
**Topics:**
- Maximum order size and maximum position.
- Price collars against fat-finger orders.
- Order-rate limits and a daily loss limit.
- Why these controls live in the Risk Gate, which holds the only key, where the strategy and the
  agent cannot override them. Adapted from SEC Rule 15c3-5 and MiFID II RTS 6 Article 15.

**No-code lab:** Configures every Gate limit and proves each one with an order designed to break it. Code path: builds its own limits behind the Gate API and passes the contract tests.

**Exit:** Every Gate limit switched on and proven with an order that breaks it. On the code path,
the learner's own Gate also passes the contract tests.

### T22 Kill switch, circuit breakers and the dead man's switch

**Path:** Two labs.

**Source:** New. **Prerequisites:** T21. **Effort:** 6–10 h.
**Topics:**
- A kill function that cancels all orders and stops trading (RTS 6 Article 12).
- Automatic circuit breakers.
- A heartbeat to an outside monitor that alerts when the bot goes silent.

**Case:** Knight Capital, 2012. It lost more than USD 460M in about 45 minutes. 97 automated
emails had flagged the fault before the open, but they were not designed as alerts and nobody acted
on them.

**No-code lab:** Triggers the Gate's kill switch from Telegram, by circuit breaker and by silence. The workflow sends the heartbeat. Code path: implements kill, breakers and heartbeat in its own Gate.

**Exit:** The kill switch is triggered three ways (manual, automatic, by silence) on MarketLab R3.

### T23 Failure drills

**Path:** Both.

**Source:** New. **Prerequisites:** T22. **Effort:** 8–12 h.
**Topics:**
- Flash moves and price gaps.
- Runaway signal loops.
- Clock drift.
- A drill calendar and a written runbook.

**Case:** The 2010 Flash Crash. An execution algorithm sold 75,000 E-Mini contracts "without regard
to price or time".
**Exit:** All R3 scenarios held, and the runbook's first version is written.

## S06 AI agents from first principles

### T24 What a language model is

**Path:** Both.

**Source:** New. **Prerequisites:** T03. **Effort:** 6–10 h.
**Topics:**
- Next-token prediction.
- Why models invent facts fluently.
- Training cutoff.
- Non-determinism.
- Tokens, cost and context windows.

**Lab:** The learner asks a model for figures and checks each one against data.
**Exit:** A log of invented figures caught, with the reason each was plausible.

### T25 The agent loop by hand

**Path:** Two labs.

**Source:** New. **Prerequisites:** T24, T18. **Effort:** 10–14 h.
**Topics:**
- Calling the Claude API directly through the official Python SDK (ADR 0029), behind a thin model
  interface of the learner's own.
- Tool definitions, structured outputs (JSON schema) and the loop.
- Workflow compared with agent (Anthropic, "Building effective agents").
- A hard spend stop, built here.

**No-code lab:** Builds the agent with n8n's AI Agent node on Claude, with a tool connected. The spend stop is an Anthropic workspace limit plus a token counter step in the workflow. Effort on this path: 6–10 h. A switcher later does the code version for the raw loop.

**Exit:** A hand-written research agent that reads MarketLab data through tools. It has a token
budget it cannot exceed.

### T26 Tools and MCP

**Path:** Two labs.

**Source:** New. **Prerequisites:** T25. **Effort:** 8–12 h.
**Topics:**
- Designing and describing tools.
- The Model Context Protocol (MCP), and when to use it.
- A broker MCP server in paper mode (Alpaca's defaults to paper).
- Read-only tools first; trade tools behind the limits module.

**No-code lab:** Connects tools as n8n tool sub-nodes and an MCP Client Tool. The only trade tool calls the Risk Gate. Optional: a human-review gate on the tool.

**Exit:** An agent whose only way to trade passes through T21's limits.

### T27 Context, memory and retrieval; Live Watcher v1

**Path:** Two labs.

**Source:** New. **Prerequisites:** T25, T06. **Project:** TP05. **Effort:** 10–16 h.
**Topics:**
- Feeding news, filings and the agent's own notes into the model.
- Retrieval (RAG).
- What to keep in memory.
- Memory as a place errors and attacks persist.

**No-code lab:** Builds Watcher v1 as an n8n agent workflow with a retrieval step and memory.

**Exit:** **Live Watcher v1.** A Claude agent writes a research brief on the real watchlist, citing
a source for every claim. It is run by hand.

### T28 Multi-agent patterns

**Path:** Two labs.

**Source:** New. **Prerequisites:** T27. **Effort:** 6–10 h.
**Topics:**
- Orchestrator-workers, debate (the bull, bear and risk roles in TradingAgents) and evaluator loops.
- Cost and error compounding.
- When one agent is better.

**No-code lab:** Builds the three roles as three agent nodes in one workflow, and runs the same measured comparison.

**Exit:** A measured comparison of one agent against a three-role design on the same task.

### T29 Frameworks and no-code tools

**Path:** Two labs.

**Source:** New. **Prerequisites:** T26. **Effort:** 6–10 h.
**Topics:**
- The Claude Agent SDK as the course default (ADR 0029).
- LangGraph and PydanticAI as model-agnostic alternatives.
- n8n for no-code flows.
- Lock-in, licences and debuggability.
- One comparison against another provider's model on the T32 eval set, as a decision exercise.

**No-code lab:** Compares n8n, Make and Zapier on key custody, pricing unit, testing and export. Code path: compares the agent SDKs.

**Exit:** A decision note, and the agent rebuilt in the chosen framework.

## S07 Trustworthy enough to act

### T30 Code computes, the model judges

**Path:** Two labs.

**Source:** New. **Prerequisites:** T26. **Effort:** 6–10 h.
**Topics:**
- Numbers (indicators, sizes, P&L) always come from code.
- The model only classifies, summarises or chooses among options.
- Schema validation plus range checks.
- Rejecting and logging malformed proposals.

**No-code lab:** Sends the agent's output through a Structured Output Parser, then the Gate's validation, and logs malformed proposals.

**Exit:** A proposal format that code fully validates before any limit check.

### T31 Defences against invented facts

**Path:** Two labs.

**Source:** New. **Prerequisites:** T30, T27. **Effort:** 8–12 h.
**Topics:**
- Grounding every claim in a retrieved source.
- Cross-checking numbers against data.
- Abstaining when evidence is thin.
- A critic step.
- MarketLab R4's news feed with false figures.

**No-code lab:** The cross-check step calls a course-supplied calculation service. The critic is a second agent node.

**Exit:** The agent catches the planted false figures, or abstains on them, in R4.

### T32 Evaluating an agent

**Path:** Both.

**Source:** New. **Prerequisites:** T31. **Effort:** 8–12 h.
**Topics:**
- Eval sets built from past decisions.
- Regression evals on every prompt or model change.
- LLM-as-judge and its biases (position, verbosity, self-preference).
- Tracing tools: Langfuse, promptfoo.

**Exit:** An eval suite that runs locally and fails on a planted regression.

### T33 Backtesting an LLM without fooling yourself

**Path:** Both.

**Source:** New. **Prerequisites:** T32, T14. **Effort:** 6–10 h.
**Topics:**
- Parametric look-ahead bias: the model may remember the test period.
- Testing only after the training cutoff.
- Masking names and dates.
- Forward testing.
- Single runs and noise.

**Case:** Alpha Arena's 17 days with one run per model; StockBench.
**Exit:** An evaluation plan for the learner's agent that survives AI review.

### T34 Cost, latency and limits

**Path:** Both.

**Source:** New. **Prerequisites:** T25. **Effort:** 4–6 h.
**Topics:**
- Token budgets per run and per day.
- Caching.
- Cheaper models for routine steps.
- Provider spend limits and why the bot needs its own.

**Exit:** A cost report and a budget the agent enforces.

## S08 Automation flows

### T35 Triggers and schedules

**Path:** Two labs.

**Source:** New. **Prerequisites:** T20. **Effort:** 6–10 h.
**Topics:**
- cron and systemd timers.
- Event triggers: price alerts and webhooks.
- Queues.
- Making a job safe to run twice.

**No-code lab:** Uses Schedule and Webhook triggers (with auth on the webhook) and makes re-runs harmless.

**Exit:** A scheduled research run, and an event-triggered check.

### T36 The autonomy ladder and human approval

**Path:** Two labs.

**Source:** New. **Prerequisites:** T35, T30. **Effort:** 8–12 h.
**Topics:**
- Four levels:
  1. alert only;
  2. propose for approval;
  3. execute within limits;
  4. autonomous.
- The evidence required to climb each step.
- Approval through Telegram or a similar channel.
- Who may instruct the agent, which is a security boundary.

**No-code lab:** Uses Telegram "Send and Wait for Response" in Approval mode with an explicit Limit Wait Time, plus the Gate's approval mode. A timeout means reject.

**Exit:** An approval flow with a timeout that defaults to "do nothing".

### T37 Reports, the trading journal and Live Watcher v2

**Path:** Two labs.

**Source:** New. **Prerequisites:** T35, T31. **Project:** TP05. **Effort:** 6–10 h.
**Topics:**
- A daily report: positions, P&L, decisions, rejections and costs.
- A journal that links each trade to the agent's reasoning and sources.
- Delivery by Telegram or email.
- The disclaimer and a confidence flag in every brief.

**No-code lab:** Builds Watcher v2 as a scheduled workflow.

**Exit:**
- An automated daily report on MarketLab.
- **Live Watcher v2:** it runs on a schedule on the learner's machine and delivers a cross-checked
  real-market brief with its cost logged.

### T38 Project milestone: research to execution

**Path:** Two labs.

**Source:** New. **Prerequisites:** T36, T31. **Project:** TP03. **Effort:** 10–16 h.
**Topics:**
- The full flow: the agent researches and proposes; code validates and checks limits; the human
  approves; the bot executes; the journal records.

**No-code lab:** Builds the same flow in n8n.

**Exit:** The MarketLab R0–R4 scenarios held at level 2 (propose for approval).

## S09 Security

### T39 Threat model of a personal trading system

**Path:** Both.

**Source:** New. **Prerequisites:** T38. **Effort:** 4–6 h.
**Topics:**
- Assets: funds, keys, the server, the LLM account and the learner's identity.
- Attackers and entry points.
- The OWASP Top 10 for LLM Applications (2025) and for Agentic Applications (2026) as checklists.

**Exit:** A threat model for the project.

### T40 Keys, secrets and accounts

**Path:** Both.

**Source:** New. **Prerequisites:** T39. **Effort:** 6–8 h.
**Topics:**
- Trade-only keys, withdrawals disabled, IP allow-lists and sub-accounts.
- Secrets outside the repository; rotation.
- 2FA and phishing.

**Case:** 3Commas.
**Exit:** A key and secret inventory with a rotation procedure.

### T41 The code supply chain

**Path:** Two labs.

**Source:** New. **Prerequisites:** T39. **Effort:** 6–10 h.
**Topics:**
- Reading code you did not write before running it.
- Lockfiles and hashes.
- Malicious packages.
- Pinning and reviewing MCP servers.

**Case:** GitVenom, 2025: hundreds of fake GitHub tools, including a Telegram Bitcoin-wallet bot,
with one victim losing 5 BTC. The postmark-mcp backdoor, 2025.

**No-code lab:** Treats the supply chain as community nodes and imported workflow JSON. Community packages are switched off on any instance holding keys. Reads a workflow's JSON before importing it, and checks exports for embedded secrets. Code path: packages and lockfiles.

**Exit:** An audit of a supplied "free trading bot" repository, which has a planted stealer.

### T42 Attacking agents

**Path:** Two labs.

**Source:** Bridged (FSSE M041 style). **Prerequisites:** T39, T31. **Effort:** 10–16 h.
**Topics:**
- Indirect prompt injection through news and social posts.
- Memory poisoning.
- Tool poisoning.
- Excessive agency.
- Defences: least privilege, limits outside the model, input provenance, human approval.

**Case:** AIXBT, 2025; Lobstar Wilde, 2026; ElizaOS memory-poisoning research; EchoLeak.
**Lab:** Red-team a deliberately misconfigured MarketLab agent, then fix it.

**No-code lab:** Fixes the attacked agent in the n8n workflow.

**Exit:** An attack report and the fixes.

### T43 Server hardening

**Path:** Both.

**Source:** Bridged (FSSE M041). **Prerequisites:** T40. **Effort:** 6–10 h.
**Topics:**
- SSH keys only.
- A firewall.
- No dashboard exposed to the internet (Freqtrade's own advice); a VPN or Tailscale instead.
- Automatic security updates.
- Least-privilege users.

**Exit:** A hardening checklist applied to a local VM.

## S10 Deploy, monitor, maintain

### T44 Deployment

**Path:** Two labs.

**Source:** Bridged (FSSE M049–M050). **Prerequisites:** T43. **Project:** TP05. **Effort:**
10–16 h.
**Topics:**
- Docker Compose with restart policies.
- Home machine or VPS: cost, uptime, latency.
- Time sync.
- Secrets in deployment.
- Paid hosting is optional; a local VM is the free path.

**No-code lab:** Runs n8n, the Risk Gate and the Watcher in Docker Compose. The editor is never exposed to the internet, and N8N_ENCRYPTION_KEY is backed up.

**Exit:**
- The project bot running unattended on MarketLab for 72 hours.
- **Live Watcher v3:** deployed 24/7 on real data, with T45–T46 monitoring and alerts added in the
  next two modules.

### T45 Observability

**Path:** Both.

**Source:** Bridged (FSSE M055). **Prerequisites:** T44. **Effort:** 8–12 h.
**Topics:**
- Logs, metrics and traces.
- What to watch: P&L, positions, rejections, API errors, latency, tokens and cost, and the agent's
  tool calls.
- Prometheus and Grafana.
- Langfuse or OpenTelemetry for agent traces.

**Exit:** A dashboard that answers "what did the bot do and why" for any trade.

### T46 Alerts people act on

**Path:** Both.

**Source:** New. **Prerequisites:** T45. **Effort:** 4–6 h.
**Topics:**
- Severity levels.
- One alert, one action in the runbook.
- Dead man's switch (Healthchecks).
- Alert fatigue.

**Case:** Knight Capital's 97 unread emails.
**Exit:** Every alert maps to a runbook entry and has been fired once in a drill.

### T47 Maintenance and upgrades

**Path:** Two labs.

**Source:** New. **Prerequisites:** T45, T32. **Effort:** 6–10 h.
**Topics:**
- Model deprecation and pinning. Anthropic gives at least 60 days' notice, and a retired model
  returns HTTP 404. The live case: Claude Sonnet 4.5 retired on 2026-11-30, and its replacement is
  `claude-sonnet-5-5`.
- Dependency updates under lockfiles.
- Exchange API changes.
- Monitoring strategy decay.

**Lab:** MarketLab R5's breaking API change and retired model.

**No-code lab:** Upgrades n8n against its security advisories, changes the model ID in the agent node, and handles R5's API change in HTTP nodes. Workflows are kept in Git by JSON export, because built-in source control is a paid plan.

**Exit:** The upgrade applied with evals and scenarios rerun first.

### T48 Change management and incidents

**Path:** Both.

**Source:** New. **Prerequisites:** T47. **Effort:** 6–8 h.
**Topics:**
- Shadow mode: the Live Watcher logs what the trading agent would have proposed on real data, and
  scores each proposal later against what happened.
- The path paper, then small live, then scale.
- Rollback.
- Blameless post-mortems.

**Exit:** A post-mortem of one drill incident, a change procedure, and shadow logging switched on.

## S11 Capstone and readiness

### T49 Capstone run

**Path:** Both.

**Source:** New. **Prerequisites:** T48. **Project:** TP04. **Effort:** 30–50 h over four calendar
weeks.
**Topics:**
- The full system runs on live market data in paper mode, and the Live Watcher keeps its shadow log
  beside it.
- Weekly reviews.
- Incidents handled through the runbook.
- Costs tracked.

**Exit:** Four weeks of journal, metrics, incidents, costs and scored shadow proposals.

### T50 Readiness review and defence

**Path:** Both.

**Source:** New. **Prerequisites:** T49. **Effort:** 8–12 h.
**Topics:**
- A go-live dossier: evidence, limits, threat model, runbook, costs, and the capital ceiling.
- Defending the design against AI review.
- An honest statement of what the evidence does not show.

**Exit:** A dossier that passes the gate checklist. Going live stays the learner's own decision,
outside the course.
