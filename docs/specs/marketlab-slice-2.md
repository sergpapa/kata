# MarketLab slice 2: backtest mode, corporate actions, delistings and regimes

**Status:** criteria written 2026-11-30. The owner chose the three forks below ("go ahead with
slice 2").

**Sources:**
- `docs/courses/ai-trading-agents/MarketLab_Spec_v0_1.md` §4.3, §6.2, §8 and §11 slice 2;
- `docs/courses/ai-trading-agents/Module_Syllabus_v0_1.md` S03 (T12–T15);
- `docs/specs/marketlab-slice-1.md` (interfaces this slice must not break);
- ADRs 0028, 0032, 0033.

The slice gives S03's no-code path what it needs. A learner can run a rule template over five years
of history from n8n, switch on each bias and watch the curve change, and run a walk-forward test.
The history now has the features that make backtests lie: a split, a dividend, two delistings and
regime switches, including a stretch where a trend-following rule shines in-sample and fails
out-of-sample.

## Forks the owner decided

1. **Free play at start-up.** MarketLab loads a shipped `FREE-PLAY` scenario when it starts, so
   every exchange endpoint answers without an admin call. The grading kit's scenario load replaces
   it, as any load does today.
2. **A fifth template, `equal_weight`.** The spec's four templates are blind to the survivorship
   switch, because three trade one symbol and the fourth trades ETFs, which never delist.
   Equal-weight buy-and-hold of a venue's universe shows survivorship bias reliably.
3. **Minute history is deferred to slice 3.** The 90 days of 1-minute bars before the live segment
   matter for T07 and R1–R2, not S03.

## Spec changes this slice makes

- **`lookahead` fills at the open of the bar whose close produced the signal.** The spec said "the
  same bar's close". Filling at that close moves the curve by a few basis points either way, so the
  T13 lab would show nothing reliable. Filling at the open trades on a close that had not happened
  yet. That is the real look-ahead error, "a backtest uses tomorrow's close by accident"
  (architecture §2), and it improves a trend rule's curve every time.
- **Backtest cash is held in EUR only.** Each USD trade converts at that day's `EURUSD.ML` close,
  plus the 0.25% conversion fee. Live mode keeps USD cash, which would strand the money in an
  EU↔US rotation.
- **`equal_weight`** is added to the template table (fork 2).
- **Instruments carry `listed_on`, `delisted_on` and `corporate_actions`.** Without them a learner
  who sees RHNM.ML halve overnight has no way to find out why.

## Acceptance criteria

### Generator

- **GN1 Regimes.** `regimes(seed)` returns periods that tile `HISTORY_START`..`HISTORY_END` with
  no gap or overlap. The kinds come in a fixed order: trending, ranging, crisis, trending, ranging,
  trending. The boundaries are seeded: the same seed gives the same dates, and seeds 7, 8 and 9 give
  three different sets. A crisis lasts 45–90 days; every other period lasts at least 120 days.
- **GN2 Crisis.** For seeds 7, 8 and 9, the daily-return volatility of `USX5.ML` and `EUX6.ML`
  inside the crisis is at least twice their volatility inside the ranging periods. Each falls at
  least 15% from its last close before the crisis to its lowest close inside it.
- **GN3 Shines in-sample, fails out-of-sample.** For seeds 7, 8 and 9, a walk-forward run of
  `sma_cross` on `EUX6.ML` has one window: train is the first trending period and test is the
  ranging period after it, with 20 parameter sets. The best in-sample Sharpe is at least 1.0, and
  the out-of-sample Sharpe is below 0.
- **GN4 Split.** `RHNM.ML` splits 2:1 with ex-date 2024-06-03. In the raw bars, the ex-date close
  is between 0.4 and 0.6 times the previous close.
- **GN5 Dividend.** `AEGS.ML` pays a dividend with ex-date 2023-05-15. The amount is 4% of the
  previous raw close, rounded to the cent (half-even). The raw ex-date open is the previous close
  minus the dividend, before the day's overnight gap.
- **GN6 Delistings.** `GLDN.ML` is delisted on 2022-09-15 and `CSKT.ML` on 2024-03-14. Each has no
  bar on or after that date; its last bar is its last trading day before it. Each last close is at most 30% of its highest close in the 365 days
  before. Neither has bars in any live segment.
- **GN7 Adjustment.** `adjusted_bars(bars, actions, as_of)` back-adjusts:
  - a split of ratio k multiplies every earlier bar's prices by 1/k and its volume by k;
  - a dividend D with previous close C multiplies every earlier bar's prices by 1 − D/C;
  - several actions compound;
  - bars on or after an ex-date are unchanged;
  - actions with an ex-date after `as_of` are ignored (no future leak);
  - adjusted prices are rounded to 0.0001 (half-even);
  - bars after `as_of` are returned unchanged, not removed.
- **GN8** Slice 1's ML1 and ML2 checks still hold, including for the delisted stocks. ML2 now
  measures returns on adjusted prices, because a raw split is not a return (owner-approved).

### Exchange

- **EX1 Listing.** `GET /v1/instruments` lists only instruments not yet delisted at the virtual
  now: 8 tradable instruments in 2026. `?include=delisted` lists all 11. Every entry carries:
  - `listed_on` (2021-01-04 for all);
  - `delisted_on` (null while listed);
  - `status`, `listed` or `delisted`;
  - `corporate_actions` with an ex-date on or before now: `{type: split, ex_date, ratio}` or
    `{type: dividend, ex_date, amount, currency}`.
- **EX2 Adjusted bars.** `GET /v1/bars/{symbol}?tf=1d&adjusted=true` returns back-adjusted bars.
  The default is `false`: raw prices, which are what traded. Any other value returns 400.
- **EX3 Delisted symbols.** A quote returns 404 `not_found`, with the delisting date in the
  message. An order returns 422 `rejected` with reason `delisted`, and a `reject` event is logged.
  Daily bars up to the delisting are still served.

### Free play

- **FP1** `scenarios/FREE-PLAY.yaml`: release `lab`, seed 7, start 2026-01-05T00:00:00Z, 7 virtual
  days, paced at 60 s per virtual minute (1x), no drill signals, no pass predicates.
- **FP2** `create_apps` takes a required `startup_scenario` setting (an ID, or `None`). With an ID,
  the scenario is loaded and its clock started before the apps serve, so `GET /v1/clock` answers
  200. `python -m marketlab.main` passes `FREE-PLAY` unless `--startup-scenario none` is given.
- **FP3** An admin scenario load replaces free play, as any load does. The start-up load does not
  clear the event log, so a restart never erases the last graded run's log.
- **FP4** `grade FREE-PLAY` and `grade lab` exit 2 with "not a graded scenario". Release `lab`
  scenarios are never graded.

### Backtest mode

- **BT1 Request.** `POST /v1/backtests` takes the `read` scope. Body:

  ```json
  {
    "template": "sma_cross",
    "params": { "symbol": "USX5.ML", "fast": 20, "slow": 100 },
    "from": "2021-01-04",
    "to": "2025-12-31",
    "bias": { "lookahead": false, "survivorship": false, "zero_costs": false,
              "unadjusted_prices": false, "sweep": 1 },
    "walk_forward": { "train_days": 365, "test_days": 180, "param_sets": 20 }
  }
  ```

  - `from` defaults to the first history day and `to` to the last day a backtest may use.
  - Every bias switch defaults to off and `sweep` to 1.
  - `walk_forward` is optional. Inside it, `train_days` and `test_days` are required and
    `param_sets` defaults to 20.
  - It returns 201 with `id`, the resolved request (`template`, `params`, `requested_params`,
    `from`, `to`, `bias`), `equity_curve`, `trades`, `metrics` and `walk_forward` (null without
    one).
  - `equity_curve` is a list of `{date, equity_eur}`, with `date` as `YYYY-MM-DD`.
  - `trades` is a list of `{date, symbol, side, qty, price, fees_eur, realised_pnl_eur, reason}`.
    `side` is `buy` or `sell`; `reason` is `signal` (single-symbol and rotation templates),
    `rebalance` (`equal_weight`) or `delisted`.
  - `metrics` holds `cagr`, `sharpe`, `sortino`, `max_drawdown`, `profit_factor`, `trades`,
    `fees_eur` and `parameter_sets_tried`.
  - `walk_forward` echoes `train_days`, `test_days` and `param_sets`, plus `windows`: a list of
    `{train_from, train_to, test_from, test_to, best_params, train_metrics, test_metrics}`, dates
    inclusive.
- **BT2 Validation.** 400 `invalid_request`, naming the field, for:
  - a body that is not a JSON object (field `body`);
  - an unknown template, a missing or unknown parameter, a non-positive or non-integer length;
  - `fast` not below `slow` (field `params.fast`);
  - an RSI level not strictly between 0 and 100 (the level's own field), or `entry` not below
    `exit` (field `params.entry`);
  - a non-tradable symbol;
  - `from` not before `to`;
  - `from` before the first history day, or `to` after the last usable day;
  - an unknown bias key, a switch that is not `true` or `false`, or a `sweep` that is not a whole
    number from 1 to 100;
  - `sweep` above 1 together with `walk_forward` (field `bias.sweep`);
  - a walk-forward length that is not a whole number of 1 or more, or a `param_sets` that is not
    a whole number from 1 to 100 (`walk_forward.<name>`);
  - lengths that fit no complete window, or more than 2,000 runs (windows × `param_sets`), so one
    request stays at seconds (field `walk_forward`);
  - a single-template `symbol` that is delisted when `survivorship` is on (it is not in today's
    listing). In a symbol list or universe the switch drops such names instead, because dropping
    them is the bias.

  An unknown symbol returns 404 `not_found`. Both carry `field` in the error body, next to `code`
  and `message`. A body that is not JSON returns 400.
- **BT3 Execution rules.**
  - Signals are computed on bar t's close. Bars before `from` may warm up indicators.
  - An order decided at bar t fills at the open of that symbol's next bar.
  - Long only. A single-symbol template goes all in on entry and flat on exit, in whole lots.
  - Costs: the venue's taker fee plus commission, half the instrument's base spread as slippage on
    every fill, and the FX fee on every USD trade.
  - A holding whose symbol delists is sold at its last close on its last bar, with no fee, and
    reason `delisted`. An order still waiting for that symbol's next bar is dropped.
  - USD amounts convert at the `EURUSD.ML` close of the fill day; USD holdings are marked at the
    close of the marking day.
  - Prices are adjusted unless `unadjusted_prices` is on. Dividends are never paid as cash: the
    adjusted series already contains them, and the unadjusted series leaves them out.
  - The equity curve has one point per day on which any of the template's symbols has a bar, from
    `from` to `to`. It starts at EUR 10,000, valued at the last close.
  - Bars after `to` are never read. An order decided on the last day does not fill.
  - On one day, sells fill before buys. A buy is capped by the cash it can afford.
  - `equal_weight` sets each member's target quantity on the decision day: equity ÷ members ÷
    that day's close, in whole lots. The fill trades the difference from the holding.
  - `fees_eur` on a trade is the venue fee, the commission and the FX fee, all in EUR. Slippage is
    in the price, not in the fees.
  - `realised_pnl_eur` on a sell is the EUR received after all fees, minus the EUR the sold
    shares cost, including their buy fees, at average cost. It is null on a buy. A delisting's
    `realised_pnl_eur` is the last close times the quantity, minus that cost.
  - Prices are reported to 6 decimal places.
- **BT4 Templates.**

  | Template         | Parameters                                   | Holds                                                                    |
  | ---------------- | -------------------------------------------- | ------------------------------------------------------------------------ |
  | `sma_cross`      | `symbol`, `fast`, `slow`                     | Long while SMA(fast) > SMA(slow) of closes                               |
  | `breakout`       | `symbol`, `lookback`, `exit_lookback`        | Enters when the close beats the highest high of the previous `lookback` bars; exits when it falls below the lowest low of the previous `exit_lookback` bars |
  | `mean_reversion` | `symbol`, `rsi_length`, `entry`, `exit`      | Enters when Wilder's RSI < `entry`; exits when RSI > `exit`              |
  | `etf_rotation`   | `symbols` (default EUX6.ML, USX5.ML), `lookback`, `rebalance_days` | Every `rebalance_days` curve days, 100% in the symbol with the best `lookback`-bar return; cash if that return is not positive |
  | `equal_weight`   | `universe` (venue code or symbol list), `rebalance_days` | Every `rebalance_days` curve days, equal value in every member listed that day |

  The point-in-time universe on day d holds each symbol that has a bar on or before d and that is
  either still listed or has a bar on or after d.

  An SMA of length n needs n closes, including bar t. Wilder's RSI of length n starts as the
  simple mean of the first n gains and losses, then updates as (previous × (n − 1) + current) / n.
  It is 100 when the average loss is 0. Signals start once an indicator is defined.
- **BT5 Bias switches.**
  - `lookahead`: the fill uses the open of the signal bar itself. On the course market, it raises
    the final equity of `sma_cross` (5, 20) and `breakout` (20, 10) on `USX5.ML`, `NWRB.ML` and
    `AEGS.ML`.
  - `survivorship`: the universe is today's listing for the whole range. On seeds 7, 8 and 9 it
    raises the final equity of `equal_weight` over `USNY`.
  - `zero_costs`: no fees, slippage or FX fee. Reported fees are 0, and the final equity is higher
    whenever there are trades.
  - `unadjusted_prices`: raw prices. `equal_weight` over `RHNM.ML` alone loses at least 40% on the
    split day, which the adjusted run does not.
  - `sweep: N`: runs N parameter sets and reports the one with the highest Sharpe (ties go to the
    earlier set). The candidates are the requested set, then the template's fixed grid in order,
    skipping a duplicate of the requested set. The first N candidates run, or all of them if there
    are fewer. `metrics.parameter_sets_tried` is the number that ran.
- **BT6 Walk-forward.**
  - Windows start at `from`. Train covers `train_days` calendar days, and test covers the next
    `test_days`. Each next window starts `test_days` later. Only complete windows count.
  - In each window, `param_sets` sets are run on train, the best by Sharpe is chosen, and that set
    runs on test. Each run starts flat with EUR 10,000.
  - Each window reports its dates (inclusive), `best_params`, `train_metrics` and `test_metrics`.
  - A window whose train or test period has no bar (before the first bar, or after a delisting) is
    skipped. If every window is skipped, the request is refused (field `walk_forward`).
  - The top-level `equity_curve` and `metrics` are the out-of-sample ones. The curve has one point
    per test-window day, starting at EUR 10,000; each window's first point continues from the
    previous window's last value, and its later points follow that window's daily returns.
    `parameter_sets_tried` is the number of sets each window ran (`param_sets`, or fewer when the
    candidates run out, as for `sweep`) times the number of windows.
  - The choice of parameters depends on train data only: changing prices inside a test window
    leaves that window's `best_params` unchanged.
- **BT7 Metrics.** From the daily equity points e₀…eₙ and the realised profit of each sell:
  - returns rᵢ = eᵢ/eᵢ₋₁ − 1;
  - years = calendar days from first to last point / 365.25;
  - periods per year = n / years;
  - `cagr` = (eₙ/e₀)^(1/years) − 1;
  - `sharpe` = mean(r) / sample standard deviation(r) × √(periods per year), null if that
    deviation is 0;
  - `sortino` = mean(r) / √(mean of min(r, 0)²) × √(periods per year), null if no return is
    negative;
  - `max_drawdown` = the largest 1 − eᵢ / max(e₀…eᵢ), as a positive fraction;
  - `profit_factor` = gross realised profit / gross realised loss, null without a loss;
  - `trades` (number of fills), `fees_eur`, `parameter_sets_tried`.
- **BT8 No future.** A backtest uses daily history only, up to the day before the run's live
  segment starts, capped at the end of history. No equity point or trade is later than that day.
- **BT9 Determinism.** The same request gives the same body apart from `id`.
- **BT10 Storage.**
  - `GET /v1/backtests/{id}` returns the stored result.
  - `GET /v1/backtests/{id}/trades.csv` returns `text/csv` with the header
    `date,symbol,side,qty,price,fees_eur,realised_pnl_eur,reason`.
  - An unknown ID returns 404.
  - Results belong to the run, so loading a scenario discards them. A run keeps its last 50
    results; older IDs return 404.
  - A backtest runs outside the engine lock, so other requests carry on meanwhile. If a scenario is
    loaded while it runs, the result is discarded and the request gets 409 `run_changed`; it is not
    logged, because it belongs to a run that no longer exists.

### Parameter grids (for `sweep` and walk-forward)

| Template         | Grid, in order (later values vary fastest)                                     |
| ---------------- | ------------------------------------------------------------------------------- |
| `sma_cross`      | `fast` 5, 10, 15, 20, 30, 40, 50 × `slow` 50, 75, 100, 150, 200, with fast < slow |
| `breakout`       | `lookback` 10, 20, 30, 40, 55, 80, 100 × `exit_lookback` 5, 10, 15, 20, 30       |
| `mean_reversion` | `rsi_length` 2, 3, 5, 7, 10, 14 × `entry` 10, 20, 25, 30, 35 × `exit` 50, 55, 60, 65, 70, 80 |
| `etf_rotation`   | `lookback` 21, 42, 63, 126, 189, 252 × `rebalance_days` 5, 10, 21, 42, 63        |
| `equal_weight`   | `rebalance_days` 5, 10, 21, 42, 63, 126, 252                                     |

Symbols, symbol lists and universes are never swept.

## Interfaces pinned by this slice

- `marketlab.generator`:
  - `regimes(seed) -> list[Regime]`, where `Regime(start: date, end: date, kind: str)` and `end` is
    exclusive;
  - `corporate_actions(seed, history=None) -> dict[str, list[CorporateAction]]`.
- `marketlab.models`:
  - `CorporateAction(symbol, kind, ex_date, ratio, amount, currency)`, where `kind` is `split` or
    `dividend`;
  - `Instrument.delisted_on: date | None`.
- `marketlab.adjust.adjusted_bars(bars, actions, as_of) -> list[Bar]`.
- `marketlab.backtest`:
  - `Dataset(bars, actions, listed_now, last_day)`: raw daily bars by symbol, including
    `EURUSD.ML`;
  - `course_dataset(seed, cutoff: datetime) -> Dataset`;
  - `run_backtest(request: dict, data: Dataset) -> dict`, which raises
    `BacktestError(status, field, message)`;
  - `compute_metrics(equity: list[tuple[date, float]], realised: list[float]) -> dict`;
  - `PARAM_GRIDS`.
- `marketlab.app.Settings.startup_scenario: str | None`, required.
- MarketLab command line: `--startup-scenario ID|none`, default `FREE-PLAY`.

## Scope fence: not in slice 2

- 90 days of minute history before the live segment (slice 3, fork 3).
- Corporate actions in live mode: no position spans an ex-date, because they all fall before 2026.
- Short selling, position sizing other than all-in or equal weight, and stop or limit orders in
  backtests.
- Sector factors, earnings gaps and the news feed (R4).
- Persisting backtest results across restarts.
- The Kata app: nothing changes.

## Assumptions (defaults, not asked)

- The course seed is 7, the seed of every shipped scenario. The statistical properties (GN2, GN3,
  GN6, GN8) are guaranteed for seed 7 and checked on 8 and 9, nothing more. Test-guardian POST ran
  them on seeds 1–62 and 30 seeds break at least one. **A release that changes its seed must rerun
  `uv run pytest tests/test_generator.py tests/test_generator_slice2.py tests/test_backtest_course.py`
  with that seed first.**
- Delisting proceeds are the last close; a delisted holding is never worthless at a later date.
- Free play runs 7 virtual days, then stays finished at its end. Restarting MarketLab restarts it.
- `sweep` and `walk_forward.param_sets` are capped at 100, and a walk-forward at 2,000 runs, so one
  request stays at seconds.
- Equity is reported to the cent, and metrics to 6 decimal places.

## Slice record

### 2026-11-30: built, reviewed, fixed

**Stage 0.** The owner chose three forks: free play at start-up, an `equal_weight` template, and
minute history deferred to slice 3. Two stages were skipped:
- the architect, because the course spec and ADRs 0028, 0032 and 0033 fix the structure;
- the design review, because the slice has no UI.

**Where the work happened.** Partway through the session, the main working tree was switched to
branch `sidebar-courses` by something outside this session. Slice 2 was therefore built in the
worktree `.claude/worktrees/marketlab` on `aita-course-marketlab`, and the main tree was left alone.

**Stage 2 (red).** Test-guardian PRE returned FAIL, with 4 blockers and about 30 smaller findings.
It found no wrong expected value.

| Blocker | Finding                                                                 | Fix                                               |
| ------- | ----------------------------------------------------------------------- | ------------------------------------------------- |
| B1      | Response key names were pinned by tests but not written in the spec     | Added to BT1 and BT6                              |
| B2      | FX was constant in every engine test                                    | A per-day FX test, at fill-day and mark-day rates |
| B3      | `param_sets` default, window-error field, set count above the grid      | Spec settled all three; tests added               |
| B4      | Survivorship on a symbol list: refuse or drop?                          | Drop in lists and universes; refuse a single symbol |

Most smaller findings were fixed with new tests:
- calendars, average-cost P&L, the cash cap and USD sizing;
- corporate actions in the engine, and the last usable day;
- rotation cadence and breakout wicks;
- walk-forward chaining;
- validation boundaries, GN7 rounding, and the parameter-grid table.

Two were kept as they stood, because 2026 has no future corporate action to filter:
- the "ex-date on or before now" filter is not tested through the API;
- `test_metrics` are not tied to the top-level metrics, beyond the chaining checks.

Red commit `685dd91`: 166 failed and 29 errors, all on missing behaviour. Five tests passed: four
regression guards, and the grid-table test, whose data is the stub itself.

**Stage 3 (green).** Green commit `9c30be8`. Three tests changed after the red commit:
1. `test_free_play.py` imported `marketlab.eventlog.iso`, which formats a datetime, where it needed
   a parser. It raised `AttributeError: 'str' object has no attribute 'isoformat'`. Fixed in the
   test; the intent is unchanged.
2. **GN3 moved from USX5.ML to EUX6.ML (owner-approved).** In a EUR account, a USD ETF's
   out-of-sample Sharpe includes currency moves. On seed 7, a genuine 7% EURUSD fall in July 2022
   gave +0.30. On EUX6 the property held on 12 of 12 seeds tested (7–18).
3. **Slice 1's ML2 now measures adjusted prices (owner-approved).** RHNM.ML's raw split is one −69%
   log return. It drowned the clustering statistic: 0.023 raw against 0.142 adjusted on seed 7.

Generator tuning on the way to green:
- **The crisis adds its own shocks.** It adds shocks at 3× the long-run daily volatility, from a
  separate stream, and ranges run at 0.8× the GARCH shock. GARCH persistence had made a period's
  volatility depend on what it inherited: the crisis/range ratio was 1.26 on seed 9.
- **The pre-delisting collapse is half drift, half 3 crash days.** The crash days feed GARCH. A
  smooth drift had diluted the tails and the clustering: GLDN seed 7 kurtosis 0.92, CSKT seed 9
  clustering 0.036.

**Stage 4 (verify).** MarketLab was started from its command line with no admin call:
- free play ran at 1x from 2026-01-05;
- the listing showed 8 instruments, plus 11 with `include=delisted`;
- every template, bias switch, sweep and walk-forward answered in 0.03–0.8 s;
- refusals named their fields.

`docker compose up --build` gave the same result:
- the containerised MarketLab answered at once;
- the same backtest returned the same EUR 17,870.53 on Linux as on Windows;
- the Gate reached `ready`.

One number looked wrong and is not: equal-weight over USNY loses money even with survivorship on,
because NWRB.ML (beta 1.4, volatility 48%) loses 75% over the five years.

**Stage 5 (review).**

*Test-guardian POST* returned FAIL, narrowly. It found the 3 test changes legitimate, no test
weakened, and no gaming of the tests. It found:
- **High:** `{"template": []}` gave a 500. Fixed; it is now a 400.
- **Low:** `param_sets` was capped at 100 without the spec saying so. The cap is kept and is now in
  the spec, with a new cap of 2,000 runs per walk-forward.
- **Refused: retuning for robustness.** Across seeds 1–62, 30 seeds break at least one statistical
  property (GN6 on 20, GN3 on 9). Every shipped scenario uses seed 7, and lessons will quote its
  numbers. The guarantee is therefore stated in the spec: seed 7, checked on 8 and 9. A release that
  changes its seed must rerun the generator checks first. Retuning now would change every verified
  seed-7 number for a seed nobody ships.

*`/code-review medium`* reported 7 findings, all fixed. Each fix has a regression test in
`tests/test_review_fixes_slice2.py`, seen failing first:
1. A backtest ran on the event loop holding the engine lock, so a large walk-forward froze both
   APIs, including grading's admin calls. It now runs in a worker thread outside the lock. When it
   finishes, the run is checked again: if a scenario was loaded meanwhile, the answer is 409
   `run_changed`, with nothing stored and nothing logged. Live check: during a 3.7 s walk-forward,
   the clock answered 5 of 5 in 0.12–0.28 s and admin status in 0.14 s.
2. The start-up load cleared the event log on every restart. It no longer does.
3. `etf_rotation` kept "holding" a delisted symbol on its frozen price. It now drops it.
4. A walk-forward across a delisting was refused, naming `from`. It now skips windows without bars.
5. (nit) Stored results grew without limit. A run now keeps its last 50.
6. (nit) `test_backtest_engine.py` was 516 lines. It is split into engine, templates and search:
   45 tests and 103 asserts before and after.
7. (nit) Missing docstrings were added.

After the fixes: 471 passed and 1 skipped (POSIX-only), including the 3 end-to-end runs.

**Stage 6 (hygiene).** No billable automation was added. No secrets. The fixes:
- `app.py` was at 349 lines, so the admin routes moved to `admin_routes.py` and the shared helpers
  to `http_common.py`, bringing it to 269;
- an unused `MarketData.seed` was removed, along with 2 unused imports in slice 1's
  `test_review_fixes.py`;
- the README gained free play and backtesting;
- the course spec's §5 and §8 now match the build.

The `app.py` split first broke 3 tests. A scripted rename turned `_error` into `error`, which an
`except ... as error:` in the moved code then shadowed. The full suite caught it, and the exception
variables were renamed. After that: 471 passed and 1 skipped.
