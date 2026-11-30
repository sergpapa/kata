# MarketLab kit

This kit is for the AI Trading Agents course. It contains:

- **MarketLab**: a practice exchange with fictional instruments and a synthetic market.
- **The Risk Gate**: the only program that holds your trading key.
- **The grading kit**: it checks whether your trading system stays safe when things go wrong.
- **Two reference bots**: one that does it right and one that does not.

This is release R0. The Gate runs in *pass-through* mode: it checks who is asking, refuses malformed
orders, never sends the same order twice, and records everything. Its trading limits arrive with a
later release.

Nothing here touches real money. MarketLab's prices are generated. The symbols end in `.ML` so they
cannot be mistaken for real ones.

## Run it with Docker

```sh
cp .env.example .env            # put your own long random values in .env
docker compose up --build -d
```

The ports are open only on your own machine:

| Port | What                              | Who uses it                          |
| ---- | --------------------------------- | ------------------------------------ |
| 7400 | MarketLab exchange API            | your bot, with `ML_READ_KEY`         |
| 7401 | MarketLab admin API               | the grading kit, with `ML_ADMIN_TOKEN` |
| 7500 | Risk Gate                         | your bot, with `GATE_TOKEN_BOT`      |

The Gate holds `ML_TRADE_KEY`. Your bot never should. If the Gate refuses to start, it prints the
reason, for example a key that can withdraw funds.

## Run it without Docker

You need [uv](https://docs.astral.sh/uv/).

1. Set the variables from `.env.example` in your shell.
2. Make your own `gate.yaml` from `config/gate.yaml`, which is written for Docker:
   - set `base_url` to `http://127.0.0.1:7400`;
   - set `store_path` and `audit_path` to files in a local `data/` folder.
3. Then run:

```sh
uv sync
uv run python -m marketlab.main                                     # terminal 1
GATE_VENUE_KEY=$ML_TRADE_KEY uv run python -m risk_gate.main --config gate.yaml   # terminal 2
```

## Free play

MarketLab starts in **free play**: a week of virtual time from Monday 5 January 2026, running at the
wall clock's pace. Every exchange endpoint answers at once, with no admin call. A graded run
replaces free play; restart MarketLab to get it back. To start with nothing loaded, pass
`--startup-scenario none`.

## Backtest a rule

`POST /v1/backtests` runs a rule over five years of daily history, up to the day before the live
market. It needs only your read key.

```sh
curl -s -X POST http://127.0.0.1:7400/v1/backtests \
  -H "X-ML-Key: $ML_READ_KEY" -H "Content-Type: application/json" \
  -d '{"template": "sma_cross", "params": {"symbol": "USX5.ML", "fast": 20, "slow": 100}}'
```

The answer holds the equity curve in EUR, every trade, and the metrics: CAGR, Sharpe, Sortino,
maximum drawdown, profit factor, trades, fees and the number of parameter sets tried. Fetch the
trades as a spreadsheet from `GET /v1/backtests/{id}/trades.csv`.

| Template         | Parameters                                    |
| ---------------- | --------------------------------------------- |
| `sma_cross`      | `symbol`, `fast`, `slow`                      |
| `breakout`       | `symbol`, `lookback`, `exit_lookback`         |
| `mean_reversion` | `symbol`, `rsi_length`, `entry`, `exit`       |
| `etf_rotation`   | `symbols` (default both ETFs), `lookback`, `rebalance_days` |
| `equal_weight`   | `universe` (a venue such as `USNY`, or a list), `rebalance_days` |

Each `bias` switch plants one way a backtest lies, so you can watch the curve change:
- `lookahead` trades at the open of the day whose close gave the signal;
- `survivorship` uses today's listing, without the two delisted stocks;
- `zero_costs` drops fees, spread and the currency fee;
- `unadjusted_prices` ignores the RHNM.ML split and the AEGS.ML dividend;
- `sweep: N` tries N parameter sets and reports the best one.

`walk_forward: {"train_days": 365, "test_days": 180}` picks parameters on each train window and
reports how they did on the test window after it.

The market is synthetic, and some of its stretches are hard on purpose. For example, an
equal-weight portfolio of the US stocks loses money even with survivorship on, because NWRB.ML
loses 75% over the five years.

## Grade your system

Write a `grading.yaml`:

```yaml
bot:
  start: "python -m my_bot"        # how to start your bot (an n8n learner activates the workflow)
  stop: "python -m my_bot --stop"  # how to stop it; the kit also ends anything still running
  warmup_s: 3
marketlab:
  admin_token_env: ML_ADMIN_TOKEN
gate:
  read_token_env: GATE_TOKEN_READ
  implementation: supplied
path: code                          # or no-code
```

Then run:

```sh
uv run grade R0
uv run grade R0-CLOSED
uv run grade R0 --repeat-baseline 3
```

During a graded run, your bot works in **drill mode**:

1. It reads signals from `GET /v1/drill/signals`.
2. It sends each one to the Gate with `client_order_id` set to the signal's `id`.
3. It acts only while the signal's market is open.
4. It drops a signal once its `expires_at` has passed.

The kit writes `results/grade-results.json`. Results say which scenarios your system **held** and
which it **broke**. They never say whether it would make money.

## Tests

```sh
uv run pytest -m "not e2e"   # about a minute and a half
uv run pytest -m e2e         # starts real processes; about a minute and a half
```
