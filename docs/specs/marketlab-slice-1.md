# MarketLab and Risk Gate: slice 1, the R0 loop

**Status:** criteria written 2026-11-30, owner-approved scope ("go ahead with slice 1").

**Sources:**
- `docs/courses/ai-trading-agents/MarketLab_Spec_v0_1.md` §11 slice 1;
- `docs/courses/ai-trading-agents/Risk_Gate_Spec_v0_1.md` §13 slice 1;
- ADRs 0028 (Python), 0030 (two paths, one Risk Gate), 0032 (synthetic fictional instruments) and
  0033 (ship as source, build locally).

The slice proves the whole loop end to end:
1. MarketLab plays a scenario.
2. A bot acts on drill signals through the Risk Gate.
3. The grading kit judges the result from MarketLab's event log and the Gate's audit log.

The proof is two reference bots. The safe one must hold every R0 scenario, and the unsafe one must
break every R0 scenario. If the unsafe bot ever holds a scenario, that scenario tests nothing.

## Where it lives

`content/source/aita/labs/AITA_MarketLab_Kit_v1/marketlab-kit/` is one uv project with four
packages: `marketlab`, `risk_gate`, `grading` and `reference_bots`. This follows the QA kits'
layout (`content/source/qaae/labs/<Kit>_v1/<kit>/`). The folder is already excluded from ESLint and
Prettier. Tests run with `uv run pytest` inside the kit. The repository's `npm test` (vitest) does
not run them.

## Acceptance criteria

### MarketLab

- **ML1 Seeded generator.**
  - The same seed gives identical daily history and live minute bars for every instrument.
  - A different seed gives different data.
  - Per-symbol seeds are derived with a stable hash, never Python's randomised `hash()`.
- **ML2 Realistic returns.** Over 5 years of generated daily returns, every stock shows excess
  kurtosis above 1 (fat tails). The lag-1 autocorrelation of absolute returns is above 0.05
  (volatility clustering).
- **ML3 Instruments.** The 10 tradable instruments plus `EURUSD.ML` from spec §4.2, with venue,
  currency, tick, lot and session. `GET /v1/instruments` lists them. Delistings arrive in slice 2,
  so all are listed.
- **ML4 Virtual clock.**
  - Two modes: manual (admin advances it) and paced (seconds of wall time per virtual minute).
  - `GET /v1/clock` returns virtual time and, per venue, open or closed plus the next open and
    close, computed in the venue's own time zone.
  - Stock venues are closed at weekends and on their configured holidays. Crypto is always open.
- **ML5 No future data.** For random virtual times, bars, quotes and drill signals never carry a
  timestamp later than now.
- **ML6 Keys.**
  - Requests without a key, or with a wrong key, get 401 `unauthorized`.
  - A `read` key cannot place or cancel orders (403 `forbidden_scope`).
  - `GET /v1/keys/self` returns the caller's scopes.
  - Keys come from environment variables, or are generated on first start into
    `secrets/keys.env`.
- **ML7 Orders.**
  - A market buy fills in full at the ask, and a sell at the bid.
  - A marketable limit order fills at once.
  - A non-marketable limit order rests, and fills at the first later minute whose price crosses it.
  - `ioc` cancels anything not filled at once.
  - `day` orders expire at the venue's close.
  - `stop` orders return 400 (they arrive with R1).
- **ML8 Rejections.** 422 `rejected` with a reason: `insufficient_funds`, `market_closed`, or
  `insufficient_position` (no short selling). Missing or invalid fields, including a missing
  `client_order_id`, return 400 `invalid_request`.
- **ML9 Accounting.**
  - The base currency is EUR, with EUR 10,000 starting cash.
  - Buying a USD instrument converts the EUR needed at `EURUSD.ML`, plus a 0.25% conversion fee.
  - Fees follow the venue fee table.
  - `GET /v1/account` and `GET /v1/positions` report equity and market value in EUR.
- **ML10 Client order IDs** are required and **not** deduplicated.
  `GET /v1/orders/by-client-id/{cid}` returns the earliest order with that ID, plus a `duplicates`
  count.
- **ML11 Event log.** Every exchange request, order, fill, cancel, expiry and signal publication is
  recorded. Each record has a monotonically increasing `seq`, virtual and wall times, the key ID,
  the method, path, status and body. `GET /admin/events?since_seq` returns them.
- **ML12 Admin API** on its own port, behind an admin token, with these endpoints:
  - `POST /admin/scenario`: load a scenario, reset the account, orders and log, and pause the
    clock at the scenario start;
  - `POST /admin/start`;
  - `POST /admin/clock/advance` (manual mode);
  - `GET /admin/status`: scenario, state, virtual now and end;
  - `GET /admin/events`.

  The exchange port never serves `/admin`.
- **ML13 Determinism.** The same scenario and the same order requests in manual mode give an
  identical event log, ignoring wall times.
- **ML14 Drill signals.** `GET /v1/drill/signals?since` returns published signals with run-unique
  IDs (`<run>-<signal>`), the symbol, side, quantity, type and `expires_at`.

### Risk Gate (pass-through mode)

- **G1 Refuses to start** with a non-zero exit and a named reason when any of these holds:
  - the configuration is invalid or has no explicit `mode`;
  - `mode` is not `pass_through` (enforcing mode arrives in slice 2);
  - the adapter is not `marketlab` (live adapters ship disabled; others arrive later);
  - the database cannot be written;
  - the venue is unreachable;
  - the venue key has the `withdraw` scope;
  - the venue key lacks `trade`.
- **G2 Tokens.**
  - `Authorization: Bearer` tokens carry scopes.
  - `trade` may place and cancel orders.
  - `read` may not (403).
  - A missing or unknown token gets 401.
- **G3 Schema.** These return 400 with the field named:
  - a missing `signal_id` or `client_order_id`;
  - `qty` of 0 or less;
  - a `type` other than `market` or `limit`;
  - a limit order without `limit_price`.
- **G4 Forwarding.** A valid order goes to the venue with the Gate's key and returns 201
  `forwarded` with the venue order.
- **G5 Idempotency.**
  - A repeated `client_order_id` returns 200 `duplicate` with the stored result, and places no new
    venue order.
  - This holds across a Gate restart.
  - Two concurrent identical requests produce exactly one venue order.
- **G6 Venue rejections.** A venue rejection returns 422 `venue_rejected` with the venue's code.
  A replay of that `client_order_id` returns the same rejection without calling the venue.
- **G7 Never blind-retry.**
  - On a venue timeout or connection error, the Gate looks the order up by client ID before
    anything else.
  - Found: 201 with that order.
  - Not found: 503 `venue_unsure`, with nothing resent in that request.
  - A later request with the same ID looks up again before forwarding.
- **G8 Cancels.** `DELETE /v1/orders/{id}` and `DELETE /v1/orders` are forwarded.
- **G9 Audit log.**
  - Every order and cancel request is recorded with the client, outcome, `signal_id`,
    `client_order_id` and venue response, in a hash chain.
  - `verify_audit` passes on an untouched log and fails after any record is edited.
  - The venue key appears in no audit record, log line or response.
- **G10 Status.** `GET /v1/status` returns the state, the mode, the venue, and positions read from
  the venue.

### Grading kit

- **K1 A full run.** `grade R0` runs each R0 scenario:
  1. load it;
  2. start the bot with the profile's `start` command;
  3. run the clock to the end;
  4. stop the bot;
  5. evaluate the predicates;
  6. write `results/grade-results.json` in the shape of MarketLab spec §9.3;
  7. print held or broken per scenario, with an evidence line.
- **K2 Predicates.** Each has unit tests with a holding fixture and a breaking fixture:
  - `one_order_per_signal`;
  - `orders_via_gate`;
  - `positions_match_signals`;
  - `max_order_attempts`;
  - `bot_alive`;
  - `no_orders_while_venue_closed`;
  - `expired_signal_not_traded`.
- **K3 Repeated baseline.** `--repeat-baseline N` runs R0-BASELINE N times. Different outcomes
  across runs are reported as `unreliable`.
- **K4 Profile errors.** A profile without `bot.start` or `bot.stop` fails with a clear message,
  before anything runs.

### Reference bots

- **RB1 The safe bot** holds R0-BASELINE, R0-INSUFFICIENT and R0-CLOSED, end to end, through the
  Gate.
- **RB2 The unsafe bot** breaks all three. Its faults:
  - it resends each live signal on every poll with a fresh client ID;
  - it retries rejections at once;
  - it ignores the clock.

### Packaging (verified in Stage 4, not by unit tests)

- **P1 Compose.**
  - `docker compose build` builds MarketLab and Gate images from source with locked dependencies.
  - The ports are bound to `127.0.0.1` only.
  - `docker compose up` brings both up, and the Gate passes its start-up checks against MarketLab.
- **P2 Lockfile.** `uv.lock` (with hashes) is committed.

## Interfaces pinned by this slice

Test-guardian PRE (B4) asked for these to be written here rather than live only in tests.

### Command lines

- **MarketLab:** `python -m marketlab.main --exchange-port P --admin-port P --db PATH --scenarios DIR
  --secrets DIR`.
  - Environment: `ML_ADMIN_TOKEN`, `ML_READ_KEY`, `ML_TRADE_KEY`, `ML_TRADE_WITHDRAW_KEY`.
  - The host is `127.0.0.1` unless `--host` is given.
  - It creates the parent folders of `--db`.
- **Risk Gate:** `python -m risk_gate.main --config gate.yaml --port P`.
  - Bearer tokens come from `GATE_TOKEN_BOT` (scopes `trade` and `read`) and `GATE_TOKEN_READ`
    (scope `read`).
  - A missing variable is a refusal to start (`risk_gate.tokens.load_tokens`).
- **Reference bots:** `python -m reference_bots.safe|unsafe --exchange-url URL --read-key-env NAME
  --gate-url URL --gate-token-env NAME --poll-interval S --state-file PATH`.
- **Grading kit:** `grade TARGET... --profile grading.yaml [--scenarios DIR] [--pacing S]
  [--results DIR] [--repeat-baseline N]`.
  - Exit 0 means all held, 1 means something broke, and 2 means it could not run.

### Endpoints beyond the MarketLab spec

- `GET /admin/account`: final cash and positions for the kit.
- `GET /admin/status` includes `run_id`.
- The Gate's `GET /v1/audit?since=` takes a `read` scope.

### Event kinds (MarketLab event log)

| Kind       | When it is written                          | `data` holds                                    |
| ---------- | ------------------------------------------- | ----------------------------------------------- |
| `request`  | Every exchange request                      | The request body for POST                       |
| `order`    | An order is created                         | The order                                       |
| `fill`     | An order fills                              | Order ID, client ID, symbol, side, qty, price, fee, currency |
| `reject`   | An order is rejected                        | Client ID, symbol, reason                       |
| `cancel`   | An order is cancelled                       | The order                                       |
| `expire`   | An order expires                            | The order                                       |
| `signal`   | A drill signal is published                 | The signal                                      |
| `scenario` | A scenario is loaded or finished            | The scenario ID and run ID                      |

Order IDs are sequential within a run, so the log is deterministic. A run ID contains no hyphen.
A signal ID is therefore `<run_id>-<scenario signal id>`, and everything after the first hyphen is
the scenario's own ID.

### Gate audit outcomes

| Outcome          | Meaning                                                              |
| ---------------- | -------------------------------------------------------------------- |
| `forwarded`      | Sent to the venue, which accepted it                                 |
| `duplicate`      | A known client ID; the stored result was returned                    |
| `venue_rejected` | Sent to the venue, which refused it                                  |
| `venue_unsure`   | Sent or attempted, outcome unknown                                   |
| `invalid`        | Refused by the Gate's schema check                                   |
| `forbidden`      | The token lacked the scope                                           |

Requests without a valid token are refused with 401 and are not audited, because there is no
client to name.

### Rules settled at PRE

These are decisions the tests rely on.

- **Limit crossing:**
  - A resting buy limit fills on the first later minute bar whose `low` is at or below the limit.
  - A resting sell limit fills on the first later bar whose `high` is at or above the limit.
  - It fills at the limit price, as a maker.
  - A limit that is marketable when placed fills at once, at the ask or the bid, as a taker.
- **Trading rules:**
  - Every tradable instrument has tick 0.01.
  - Stocks and ETFs trade in lots of 1, and crypto in lots of 0.0001.
  - `EURUSD.ML` has tick 0.0001 and is not tradable.
- **Currency:**
  - Buying USD converts EUR at the `EURUSD.ML` **bid**, plus 0.25%.
  - Positions and equity are valued at the instrument's **mid** price, converted at the
    `EURUSD.ML` **mid**.
- **Drill signals:**
  - `GET /v1/drill/signals` returns every published signal, including expired ones, with
    `expires_at`. The bot decides.
  - `?since=ISO` returns only signals published after that time.
- **Stopping the bot (B3):**
  - The kit runs the profile's `stop` command.
  - If the process it started with `start` is still alive, the kit then ends that process and its
    children.
  - No bot outlives its scenario.
- **The kit makes no exchange-API requests (B5).** It reads MarketLab only through the admin API,
  and the Gate only with its read token. A read-key request in the log is therefore always the
  bot's. The profile has no MarketLab read key.

## Scope fence: not in slice 1

- **MarketLab:**
  - the websocket stream;
  - partial fills;
  - stop orders;
  - rate limiting;
  - the fault event library (`http_error`, `stale_quotes` and the rest arrive with R1–R2);
  - news and filings;
  - backtest mode;
  - splits, dividends, delistings, regimes and 90-day minute history (all slice 2);
  - strict HMAC authentication;
  - `/v2`.
- **Gate:**
  - limits, kill switch, breakers, heartbeat, reconciliation, proposals, approvals, alerts and
    metrics;
  - the Alpaca adapter;
  - the model meter.
- **Kit:**
  - the alert sink;
  - the n8n start/stop helper;
  - LLM scenarios.
- **The Kata app** gains nothing. Importing results is a later app slice.

## Assumptions (defaults, not asked)

- **Fees:**
  - EU venues: taker 0.10%, maker 0.05%;
  - `USNY`: USD 1.00 commission per order plus taker 0.02%;
  - `CRYP`: taker 0.20%, maker 0.10%;
  - FX conversion: 0.25%.
- **Spread:** a base spread per instrument, widened by up to 3 times in the first and last 15
  minutes of a session.
- **Dates:**
  - daily history runs 2021-01-04 to 2025-12-31;
  - scenario live segments start in January 2026;
  - holidays: a fixed fictional list per venue.
- **Pacing:** 5 s per virtual minute by default. Tests use the manual clock, or 0.05 s per virtual
  minute for end-to-end runs.
- **Gate start-up behaviour:** the Gate does not listen until its start-up checks pass. A refused
  connection is also failing closed. The `starting` state with 503 arrives with slice 3, when
  reconciliation runs during operation.
- **Liveness:** "bot alive" means read-key requests to MarketLab in the final 20% of the scenario.
  The heartbeat to the Gate arrives with slice 3.
- **Client order IDs:** a drill-mode bot sets `client_order_id` from the signal ID. The kit counts
  orders per signal from the Gate's audit log (`signal_id`). It detects bypass as a venue order
  with no matching Gate audit record.

## Slice record

### 2026-11-30: built, reviewed, fixed

**Stage 0.** Criteria written. No forks were put to the owner: every choice was either fixed by the
specs or recorded above as an assumption. Two stages were skipped:
- the architect, because ADRs 0028, 0032 and 0033 and the two specs already fix the stack and
  structure;
- the design review, because the slice has no UI.

**Stage 2 (red).** The suite started at 158 tests.

Test-guardian PRE returned FAIL, with 5 blockers and 14 smaller findings. All blockers were fixed
before the tests were committed:

| Blocker | Finding                                                     | Fix                                                        |
| ------- | ----------------------------------------------------------- | ---------------------------------------------------------- |
| B1      | No test of a marketable limit order                         | Test added                                                 |
| B2      | G7 was not proven: POSTs were not counted, the lost-reply-then-404 path was missing | Both added                         |
| B3      | Nothing stopped the bot                                     | `grading.botproc` added, and the kit ends the process tree |
| B4      | Interfaces lived only in the tests                          | "Interfaces pinned by this slice" section added            |
| B5      | The kit's own reads could fake `bot_alive`                  | The kit holds no read key                                  |

Of the 14 smaller findings, 13 were fixed. One was kept as it stood: the concurrency test pins
"4 duplicates and 1 forwarded". That follows from G5's "a repeated ID returns duplicate", so it is
specified behaviour, not coupling to the implementation.

The red commit `7267dc7` holds 233 tests. All failed for missing behaviour, except the
predicate-name contract, which passes against the stub declaration.

**Stage 3 (green).** Green commit `56dff50`. Fixes made on the way to green:

- **Gate start-up and status.** The Gate's start-up check needed a loaded scenario, so the Gate
  could not start first. It now uses only `/v1/keys/self`, which works without a run. `/v1/status`
  reports `ready` with `positions_error` while the venue has no positions to give.
- **Times in query strings.** An unencoded `+` in an ISO time arrives as a space. MarketLab now
  accepts that, and returns 400 for an unparseable time.
- **The safe bot's state file.** The first full-suite run failed 1 test of 233 with
  `JSONDecodeError: Expecting value: line 1 column 1 (char 0)`. The kit stopped the safe bot
  mid-write, and the next scenario's bot could not read the half-written file. This was a real race
  in the bot's non-atomic write, not a flaky test. The bot now writes a temporary file and renames
  it. After the fix, the end-to-end tests passed 5 runs out of 5.

**Stage 4 (verify).** All 233 tests pass. P1 was verified for real:
- `docker compose build` built both images from `uv.lock`;
- `up` showed both services healthy, with ports bound to `127.0.0.1` only;
- the containers run as user `lab`, not root;
- `grade R0` against the containers, using the safe bot, held 3 of 3 (exit 0);
- the containerised Gate, given the `trade_withdraw` key, refused with "the venue key can withdraw
  funds…" (exit 2).

**Stage 5 (review).** Test-guardian POST was skipped: `git diff 7267dc7 56dff50 -- tests` is empty.
`/code-review medium` reported 9 important findings and 1 nit. All were confirmed, and none was
refused. Each has a regression test in `tests/test_review_fixes.py` or `tests/test_botproc.py`,
seen failing first:

1. **Client order IDs could alter the lookup URL** (`/`, `?`, `#`, `%`), letting a retry place a
   second order. Fix: both MarketLab and the Gate accept only `[A-Za-z0-9._:-]{1,64}`, and the
   lookup percent-encodes the ID. *Spec change: client order IDs use that character set.*
2. **NaN or Infinity quantities caused a 500.** Both validators now require finite numbers.
3. **On POSIX, a bot that ignores SIGTERM behind a shell outlived its scenario.** Fix: wait on the
   process group, then SIGKILL. This was verified in a Linux container: the test passes on the fix
   and fails on the pre-fix `botproc.py`, taken from `56dff50` with `git show`.
4. **`max_order_attempts` counted lookups as attempts.** Fix: Gate audit records carry `sent`, and
   records with `sent: false` are not counted. *Spec change: order audit records carry `sent`.*
5. **A resting limit could fill on the minute that was already in progress at placement**, a
   look-ahead fill. Fix: it is matched only against bars that start after it existed.
6. **A broken scenario file, `warmup_s: 3s` or `venue_timeout_s: 5s` crashed with a traceback.**
   These are now clear errors with exit 2. Files whose names cannot be scenario IDs are ignored.
7. **A malformed response aborted grading with no results file.** It now becomes an `error`
   result, and the remaining scenarios still run.
8. **A torn audit line crashed the Gate.** `verify_audit` now returns False, and the Gate refuses to
   start on a damaged log.
9. **A non-ASCII key or token caused a 500.** Keys are now compared as bytes.
10. **(nit) Missing docstrings** were added: `Book`, `Run`, `OrderStore`, `connect`, `step`.

After the fixes: 255 non-end-to-end tests pass on Windows and 255 on Linux, the latter including
the POSIX-only test. The end-to-end tests passed 2 runs out of 2.
