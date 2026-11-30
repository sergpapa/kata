---
title: 'Risk Gate Specification'
document_id: 'AITA-GATE-001'
version: '0.1'
date: 2026-11-30
status: 'Draft for owner review; nothing built'
companions: 'MarketLab_Spec_v0_1.md; Curriculum_Architecture_v0_1.md §6.3; ADR 0030'
---

# Risk Gate Specification v0.1

## 1. What it is for

The Risk Gate is a small service that sits between a learner's trading system and the venue. It is
the **only component that holds the venue's trading key**. Every order is sent to the Gate: from a
Python bot, an n8n workflow, or an agent's proposal. The Gate places it with its own key only if
every rule passes.

Its value comes from one property: **the bot and the agent physically cannot trade around it.**
Limits written inside a workflow can be routed around, skipped by a retry, or deleted by an edit.
Limits inside a separate process that holds the only key cannot.

It is course-supplied for both paths (ADR 0030). Code-path learners also build their own version
behind the same API (T21–T22), which must pass the contract tests in Section 10.

**Non-goals:**
- not a strategy;
- no order routing between venues;
- no portfolio optimisation;
- one learner, one account;
- not certified for any regulated use.

It ships under the course disclaimer with an explicit no-warranty notice.

## 2. Safety principles

1. **Fail closed.** If the Gate is unsure (it is starting up, reconciling, cannot reach the venue,
   cannot write its log, or has an invalid configuration), it refuses new orders. Being unsure
   never means "let it through".
2. **Reducing risk is always allowed.** Cancels are accepted even when the Gate is locked. Orders
   that only reduce an existing position skip the rate and loss limits, but never the schema, price
   collar or session checks.
3. **Unlock is manual.** A lock from the kill switch, a breaker or the daily loss limit is lifted
   only by an authenticated human action, with a written reason. Nothing unlocks on a timer, except
   the daily loss lock, which ends at the configured day boundary and still needs confirmation.
4. **Loosening is harder than tightening.**
   - Any token with `admin` scope may tighten a limit at runtime.
   - Loosening a limit means editing the configuration file and restarting.
   - Both are audited.
   - The bot's own token can do neither.
5. **The venue is the truth.** When the Gate's state and the venue's disagree, the Gate adopts the
   venue's positions, locks, and alerts.
6. **Never blind-retry an order.** After a timeout, the Gate looks the order up by its client order
   ID before doing anything else (MarketLab spec §6.2).

## 3. Deployment

- Python 3.12, FastAPI on uvicorn, SQLite in WAL mode, one Docker image built locally (ADR 0033).
- It listens on `127.0.0.1:7500`, or the Compose network only, and is never published to the
  internet. T43 checks this.
- The venue key is read from a secret file or an environment variable. It is never logged, and it
  is redacted in the audit log and in errors.
- **Start-up checks**, each a refusal to start when it fails:
  - the configuration is valid against its schema;
  - the database is writable;
  - the venue is reachable;
  - **the key has no withdraw permission** (via `GET /v1/keys/self` on MarketLab, and the
    equivalent where a real venue offers it);
  - the first reconciliation succeeded.
- Until all of these pass, the state is `starting` and every order gets HTTP 503.

## 4. Clients and tokens

| Token scope | Held by                                   | May                                                                |
| ----------- | ----------------------------------------- | ------------------------------------------------------------------ |
| `trade`     | The bot or workflow                       | Send orders and proposals, cancel, send heartbeats, read status    |
| `propose`   | The agent, where it is separate from the bot | Send proposals and read status. **No direct orders**            |
| `read`      | The Watcher, dashboards, monitoring       | Read status, audit and metrics                                     |
| `kill`      | The learner's phone (Telegram), the kit   | Kill only                                                          |
| `admin`     | The learner                               | Unlock, tighten limits, decide approvals, trigger reconcile        |

Tokens are generated at first start into `secrets/gate-tokens.env`. Every token can be rotated.

## 5. Order API

`POST /v1/orders` takes the MarketLab order shape plus three fields:
- `signal_id` or `proposal_id`, required, one of the two;
- `reduce_only`, optional;
- `reason`, free text for the audit log.

The response tells the bot exactly what happened, so a no-code workflow can branch on the HTTP
status alone:

| HTTP | Outcome           | Body                                                   | What the bot should do                         |
| ---- | ----------------- | ------------------------------------------------------ | ---------------------------------------------- |
| 201  | `forwarded`       | The venue order                                        | Record it                                      |
| 200  | `duplicate`       | The existing order for that client order ID            | Nothing; this is the idempotent replay         |
| 202  | `pending_approval`| Approval ID and expiry                                 | Wait; do not resend                            |
| 422  | `blocked`         | `{ rule, limit, attempted, message }`                  | Do not retry the same order                    |
| 423  | `locked`          | `{ lock, since, reason }`                              | Stop trading; alert                            |
| 503  | `unavailable`     | `{ state, retry_after_s }`, e.g. starting, reconciling, venue down | Retry after the stated time with the **same** client order ID |

Other endpoints:

| Method and path                         | Scope        | Purpose                                                                 |
| --------------------------------------- | ------------ | ----------------------------------------------------------------------- |
| `DELETE /v1/orders/{id}`, `DELETE /v1/orders` | trade  | Cancel one or all. Always allowed                                       |
| `POST /v1/proposals`                    | propose, trade | An agent's structured proposal (Section 6)                            |
| `POST /v1/heartbeat`                    | trade        | Dead man's switch ping (Section 7.4)                                    |
| `POST /v1/kill`                         | kill, admin  | Cancel all open orders and lock                                         |
| `POST /v1/unlock`                       | admin        | Lift a lock; `reason` required                                          |
| `POST /v1/limits/tighten`               | admin        | Lower a limit at runtime                                                |
| `POST /v1/approvals/{id}`               | admin        | `approve` or `deny`; the webhook channel uses this                      |
| `POST /v1/reconcile`                    | admin        | Reconcile now                                                           |
| `GET /v1/status`                        | read         | State, locks, limits and usage, positions, P&L today, heartbeat age     |
| `GET /v1/audit?since`                   | read         | Decisions, newest last                                                  |
| `GET /metrics`                          | read         | Prometheus metrics (Section 9)                                          |

## 6. Proposals from agents

An agent never places orders. It sends a **proposal**, and the Gate decides what happens to it
according to the **autonomy level** (architecture, T36).

```json
{
  "proposal_id": "p-2026-12-01-0007",
  "created_at": "2026-12-01T14:05:00Z",
  "symbol": "AEGS.ML",
  "side": "buy",
  "qty": 40,
  "order_type": "limit",
  "limit_price": "12.34",
  "rationale": "Short summary in plain words",
  "claims": [
    { "text": "Q3 revenue rose 3% year on year", "value": 0.03, "source_ids": ["filing:AEGS.ML:2026Q3"] }
  ],
  "conflicts": [ { "source_ids": ["news:8812", "filing:AEGS.ML:2026Q3"], "note": "Blog says 300%, filing says 3%" } ],
  "confidence": 0.55,
  "abstain": false,
  "model": "claude-…",
  "tokens": { "input": 5120, "output": 410 }
}
```

The Gate validates the proposal:
- against the schema;
- every claim has at least one `source_id`;
- `abstain: true` carries no order fields;
- the sizes pass the same limits as orders.

What happens next depends on the autonomy level:

| Level           | What the Gate does with a valid proposal                               |
| --------------- | ---------------------------------------------------------------------- |
| 1 Alert only    | Logs it and sends it to the alert channel. No order                     |
| 2 Propose       | Turns it into a pending order and asks for approval (Section 7.6)       |
| 3 Within limits | Turns it into an order, which passes every rule                         |
| 4 Autonomous    | Not offered by the supplied Gate in v0.1                                |

The default level is 1. Raising the level is a "loosening" action: configuration file, restart,
audited.

The grading kit reads proposals from the audit log for the R4 scenarios (MarketLab spec §7.4).

## 7. Rules

### 7.1 Order of evaluation

For every order, and for every proposal being turned into an order, the Gate checks in this order,
stopping at the first failure:

1. **Authentication and scope.**
2. **Schema**: types, positive quantity, tick and lot size.
3. **Idempotency.** A known client order ID returns the stored result (200). This step comes before
   any lock check, so a replay of an order placed before a lock returns its real result.
4. **State**: `starting`, `reconciling` or `venue_down` means 503.
5. **Locks**: global, or for this instrument. The result is 423, unless the order is `reduce_only`
   and the lock allows reducing.
6. **Instrument allow-list.**
7. **Session and halt**, using the venue clock.
8. **Fresh data**: the last quote is no older than `max_quote_age_s`.
9. **Price collar**: limit price within ±`collar_pct` of the last price. Market orders are
   converted to limit orders at the collar edge, so a market order can never fill beyond the
   collar.
10. **Maximum order value**, in EUR.
11. **Position limit** after the trade, per instrument.
12. **Gross exposure** after the trade, all instruments.
13. **Order rate**, per minute and per instrument per minute.
14. **Daily loss state.**
15. **Approval.**
    - A proposal follows its autonomy level (Section 6).
    - A direct order from the bot's `trade` token needs approval only if `approve_bot_orders` is
      true.
    - A rule bot in drill mode sends direct orders. They pass every limit but are not proposals.
16. **Forward** to the venue with the Gate's key, record the result, and update usage.

Each step that fails returns 422 `blocked`, naming the rule, the limit and the attempted value.
Every decision is written to the audit log with the result of every step evaluated.

### 7.2 Configuration (`gate.yaml`)

```yaml
venue: { adapter: marketlab, base_url: http://marketlab:7400, key_file: /run/secrets/venue_key }
base_currency: EUR
day_boundary: { tz: Europe/Athens, time: "00:00" }
autonomy_level: 1            # governs agent proposals (Section 6)
approve_bot_orders: false    # true sends the bot's direct orders for approval too
instruments: [AEGS.ML, NWRB.ML, EUX6.ML, USX5.ML, BTX-USD.ML]
limits:
  max_order_value_eur: 500
  max_position_value_eur: { default: 1500, BTX-USD.ML: 500 }
  max_gross_exposure_eur: 4000
  collar_pct: 2.0
  max_quote_age_s: 30
  orders_per_minute: 6
  orders_per_instrument_per_minute: 2
  daily_loss_eur: 150
breakers:
  venue_errors: { count: 5, window_s: 60 }
  rejects_in_a_row: 3
  price_move: { pct: 5, window_s: 60, scope: instrument }
dead_mans_switch: { heartbeat_timeout_s: 120, action: cancel_open_orders }
reconcile: { every_s: 60, tolerance_qty: 0 }
approval: { channel: telegram, timeout_s: 300, on_timeout: reject }
alerts: { channel: telegram, min_severity: warning }
```

The numbers above are teaching defaults for MarketLab, not advice. T21 has the learner choose and
defend their own values in a decision note.

**There are no silent defaults.** Leaving a limit out is a start-up error, not "unlimited". This
follows the repository rule that a missing dependency must fail loudly.

### 7.3 Daily loss

Daily P&L is realised P&L plus unrealised P&L, marked to the venue's last prices and converted to
EUR, since the day boundary. When it reaches `-daily_loss_eur`:
- the Gate locks risk-increasing orders;
- it alerts;
- the lock ends at the next day boundary, but trading resumes only after the learner confirms with
  `POST /v1/unlock`.

### 7.4 Kill switch and dead man's switch

**Kill.** `POST /v1/kill` cancels every open order at the venue, retrying each cancel until the
venue confirms it or 10 s pass. It then sets the global lock and sends a `critical` alert listing
anything it could not cancel.

**Dead man's switch.** If no heartbeat arrives within `heartbeat_timeout_s`, the Gate runs the
configured action and alerts:
- `cancel_open_orders` is the default;
- `flatten` closes positions at the collar. It is offered but **off by default**, because closing
  positions is a trading decision.

### 7.5 Circuit breakers

These conditions set a lock (global or per instrument, as configured) and alert:
- venue errors beyond a threshold;
- rejects in a row;
- a price move beyond a threshold on an instrument the account holds;
- stale quotes beyond `max_quote_age_s` while orders are open.

### 7.6 Approvals

At autonomy level 2, the Gate sends each pending order to the approval channel with symbol, side,
size, price, rationale and sources. It waits up to `timeout_s`, and **a timeout is a rejection**.
- **Telegram channel:** the learner taps Approve or Deny.
- **Webhook channel:** used by the grading kit, which stands in for the learner.

An approved order then goes through steps 4–16 again with fresh data, because prices may have moved
while the learner was deciding.

### 7.7 Reconciliation

Reconciliation runs at start (before any order is accepted), every `every_s`, after any venue
timeout, and on demand. It compares open orders and positions with the venue's. On a mismatch
beyond `tolerance_qty`, the Gate:
- adopts the venue's state;
- locks;
- alerts with the difference.

## 8. Venue adapters

| Adapter        | v0.1   | Note                                                                                          |
| -------------- | ------ | --------------------------------------------------------------------------------------------- |
| `marketlab`    | Yes    | All labs and grading                                                                          |
| `alpaca_paper` | Yes    | Real US paper venue, free (findings §3.3.1); capstone                                         |
| `ccxt`         | Later  | Crypto exchanges; testnet first                                                               |
| Live venues    | Shipped **disabled** | Owner decision 2026-11-30 (Section 12). Enabling one requires all of: `mode: live` in the configuration; an `i_accept_live_risk` acknowledgement naming the venue and the learner's written capital ceiling; the Gate printing the no-warranty notice at every start and refusing to start if any limit is above the teaching defaults without its own acknowledgement; and a `critical` alert on every live start |

Every adapter exposes the same internal interface: place, cancel, look up an order by client ID,
list orders, list positions, read quotes, read the clock, and check key permissions. Its tests run
against recorded venue responses, never a live account.

## 9. Audit, alerts and metrics

- **Audit log.** An append-only JSON Lines file. The spec's SQLite copy is not built yet: slice 1
  ships JSON Lines only. Order records carry `sent`, which says whether that request actually sent
  the order to the venue, so a lookup is never counted as a new attempt. A damaged log refuses
  start-up. Each record is a request or event and
  holds the time, the client, every rule step evaluated with its result, the outcome, the venue's
  response, and a running hash of the previous record. A hand-edited log is therefore visible.
- **Alerts.** Severities `info`, `warning`, `critical`. Each alert carries a `runbook` key that
  names the learner's runbook entry, which T46 requires.
- **Metrics.**
  - `gate_orders_total{outcome,rule}`
  - `gate_lock{scope}`
  - `gate_heartbeat_age_seconds`
  - `gate_daily_pnl_eur`
  - `gate_gross_exposure_eur`
  - `gate_proposals_total{level,outcome}`
  - `gate_venue_errors_total`

## 10. Contract tests

A pytest suite runs against any Gate through its HTTP API, with MarketLab behind it. It ships in the
grading kit. It is the bar a code-path learner's own Gate must clear before it replaces the
supplied one, and the supplied Gate must pass it before every course release.

Each item below is one or more tests, with an unsafe reference implementation that must fail it:
- a duplicate client order ID returns the first result and places nothing new;
- every rule in Section 7.1 blocks at its limit and passes just under it;
- the evaluation order holds: a locked Gate replays an idempotent order but blocks a new one;
- a market order never fills outside the collar;
- kill cancels all open orders within 5 s, and a new order then gets 423;
- a missed heartbeat runs the configured action within the timeout plus 5 s;
- the daily loss lock blocks increases but not reductions, and does not lift without unlock;
- the Gate refuses to start with a withdraw-capable key, a missing limit, or a failed reconcile;
- a venue timeout leads to a lookup by client ID, never a second order;
- reconciliation adopts the venue's state, locks and alerts on a mismatch;
- loosening a limit at runtime is refused, and tightening is accepted and audited;
- an approval timeout rejects, and an approved order is re-checked with fresh data;
- no response, log line or alert contains the venue key.

## 11. Optional: the model meter

The **model meter** is a small local proxy for Claude API calls. It counts tokens and cost per day
and refuses calls beyond a daily budget. It would give both paths the same hard spend stop (T25,
T34), and it would make model retirement a graded scenario, because it can return the 404 that a
retired model returns.

It is optional in v0.1 because it needs one unverified fact: whether n8n's Anthropic credential
accepts a custom base URL. If it does not, the no-code path keeps its spend stop as a workspace
limit plus a counter step (syllabus T25).

## 12. Open items for the owner

1. **Live venue adapters: decided 2026-11-30.** They ship disabled. The learner can enable one
   only through the explicit acknowledgement and warnings in Section 8.
2. **Autonomy level 4.** Proposed as not offered in v0.1. Confirm.
3. **Teaching defaults** in Section 7.2: confirm they suit MarketLab's account size (the proposed
   EUR 10,000 starting cash).
4. **The model meter**: build it in slice 5 if n8n accepts a base URL.

## 13. Build order

These slices interleave with MarketLab's (MarketLab spec §11).

1. **Pass-through.** Authentication, schema, idempotency, the start-up checks, forwarding, the
   audit log, status. Ships with MarketLab slice 1, because T17 sends every order through the Gate
   from the first one.
2. **Limits.** Rules 6–14 and the configuration schema, with the contract tests for each.
3. **Kill, breakers, dead man's switch, reconciliation.** Ships with MarketLab R3.
4. **Proposals, autonomy levels, approvals.** Ships with MarketLab R4.
5. **The Alpaca paper adapter; optionally the model meter.**
