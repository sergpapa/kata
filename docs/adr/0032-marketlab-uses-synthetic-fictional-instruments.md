# 0032. MarketLab uses synthetic, fictional instruments

Date: 2026-11-30
Status: Accepted (owner, 2026-11-30)

## Context

MarketLab, the AI Trading Agents course's practice exchange, needs years of price history plus live
segments for scenarios. Two problems come with real market data:

- **Redistribution.** Free historical data from real markets usually may not be redistributed in a
  course package.
- **Memorisation.** A Claude agent tested on a real past period may remember what happened. That
  is parametric look-ahead bias (findings §4), which the course teaches and must not commit in its
  own labs.

## Decision

MarketLab generates its data from a fixed seed. It lists **fictional** instruments, all with an
`.ML` suffix, on fictional venues modelled on real EU, US and crypto sessions.

The generator must reproduce the features that make backtests lie and bots fail: fat tails,
volatility clustering, correlated moves, regime switches, gaps, a split, a dividend, and two
delistings (MarketLab spec §4.3). Real market data appears only in the Live Watcher, which never
trades.

## Alternatives considered

- **Licensed real history.** It costs money per learner or per course, carries redistribution
  terms, and leaves the memorisation problem in place.
- **Real symbols with randomly perturbed prices.** A model still recognises the company and its
  story, and the course would be teaching on a distorted copy of a real stock.

## Consequences

- **Gains.** Free and redistributable. An agent has nothing to remember, which T33 uses as a
  demonstration. Every learner sees the same market, so lessons can quote exact numbers.
- **Costs.** The data is less realistic than the real thing, so the generator needs statistical
  tests per feature, and lessons must say the data is synthetic. Strategy results on MarketLab mean
  nothing for real markets, which the course states anyway.
- **When to revisit.** Revisit if learners find the synthetic market misleading in a way the
  feature tests do not catch, or if a free, redistributable real dataset appears.
