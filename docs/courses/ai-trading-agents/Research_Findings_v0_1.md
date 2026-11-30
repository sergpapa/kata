---
title: 'AI Trading Agents — Research Findings'
document_id: 'AITA-RES-001'
version: '0.1'
date: 2026-11-30
status: 'Fact-checked 2026-11-30; corrections applied; open items in Section 8'
companion: 'Curriculum_Architecture_v0_1.md (the syllabus proposal built on these findings)'
confidence: 'Each claim is marked confirmed, partly confirmed, corrected, secondary-only or unverified. Re-check prices, versions, laws and model IDs at authoring time.'
---

# AI Trading Agents — Research Findings v0.1

## 1. Purpose and method

This file records what four research passes found on 2026-11-30, so that the syllabus proposal can
cite it and a later author can check it. The passes covered: existing courses, trading knowledge and
regulation, the state of LLM agent engineering, and the operation and security of bots.

Most figures came through search-result summaries, not the primary page. Items marked
**UNVERIFIED** had no source at all. Anything here that changes fast (prices, versions, laws, model
names) must be re-checked at authoring time, not copied.

## 2. Existing courses

**No single offering covers all seven areas** (trading, agent engineering, automation,
deployment, monitoring, safety limits, security). This was fact-checked on 2026-11-30.

The nearest two are both short:
- **Packt's "Build Autonomous AI Trading Agents with n8n, MT5"** on Coursera, 9 h, shows five or
  six areas: trading, agents, n8n automation, VPS and Docker deployment, server security, and
  "safety protocols". It has no risk-limit or monitoring module.
- **Quantra's "Claude AI for Trading"**, 12 h, shows four or five areas: trading, a Claude agent, a
  circuit breaker and sizing, key handling, and a signal dashboard. It has no live deployment.

An earlier draft said "at most three areas each". That was wrong.

Gaps, with the evidence the fact-check found:

1. **Hard risk controls outside the model, taught as a system.** That means a daily loss limit,
   position caps, a kill switch and broker-side limits. Quantra lists a circuit breaker, and no
   course found names a kill switch.
2. **Monitoring a live agent**, including alerts and reconciling positions against the broker. Only
   Quantra's signal dashboard comes close.
3. **Security for a trading setup across keys, code supply chain, server and agent together.**
   Pieces appear in several courses: Packt (server security), Quantra (key handling), Udacity's
   security course, and Microsoft's lesson 18. No course combines them.
4. **Prompt injection taught on a trading agent.** Quantra's "Agentic AI for Trading" does teach it,
   with sandboxing, so this gap is *not* universal. What no course shows is a red-team lab against
   a trading agent fed poisoned news.
5. **The move from paper to live**: slippage, fees, partial fills, broker outages.
6. **Honest out-of-sample evaluation of LLM decisions**, including the model's own look-ahead bias.

Gaps 5 and 6 are absence claims, which reading course pages cannot prove.

## 3. Trading knowledge a bot builder needs

### 3.1 Reading list (author's knowledge; editions and URLs not yet checked)

| Area                                     | Sources                                                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Order types, market structure, costs     | Harris, _Trading and Exchanges_; Johnson, _Algorithmic Trading and DMA_; the chosen broker's own order-type docs          |
| Backtesting and its failure modes        | López de Prado, _Advances in Financial Machine Learning_; Chan, _Quantitative Trading_; Aronson, _Evidence-Based TA_      |
| Overfitting (verified)                   | Bailey, Borwein, López de Prado, Zhu, "The Probability of Backtest Overfitting", 2017 — https://papers.ssrn.com/abstract=2326253 |
| Position sizing                          | Thorp on the Kelly criterion; Vince, _The Mathematics of Money Management_                                                |
| Performance metrics                      | Bailey and López de Prado, "The Deflated Sharpe Ratio" (not fetched)                                                       |
| Paper trading differs from live          | IBKR: paper execution is simulated — https://www.interactivebrokers.com/docs/tws-api/doc/notes-limitations/limitations/paper-trading |

### 3.2 Base rates: how retail traders actually do

These numbers belong in the first module, because they set the student's expectations honestly.

Fact-checked 2026-11-30. Verdicts are given in brackets.

- **CFDs** [confirmed]. ESMA's 27 March 2018 measures (ESMA35-43-1000) oblige each provider to
  publish the share of its retail accounts that lose money. National regulators found that "74–89%
  of retail investor accounts typically lose money", with average losses per investor of 1,600 to
  29,000. ESMA gives no currency.
  https://www.consob.it/documents/1912911/1970971/esma35_43_1000.pdf/6dc9bc30-c528-09dc-9430-398c8df4c3af
- **Day traders, Brazil** [partly confirmed]. Chague, De-Losso and Giovannetti, "Day Trading for a
  Living?", studied everyone who started day-trading Brazil's equity futures in 2013–15 and kept
  going for more than 300 days.
  - 97% lost money, and they found no evidence of learning.
  - The sample size of 19,646 and the "1.1% above minimum wage" figure are not confirmed on a
    primary page.
  - The repository page gives "0.4% earned more than a bank teller".
  - Use only the confirmed figures until the SSRN abstract is read.
  - https://ideas.repec.org/p/fgv/eesptd/525.html
- **Day traders, Brazil, pandemic era** [separate paper]. Chague and Giovannetti, _Brazilian Review
  of Finance_ vol. 23 (Sept 2025), covering the pandemic to Dec 2023: R$9.9bn of gross losses,
  about R$10,200 per person. https://periodicos.fgv.br/rbfin/article/view/94291
- **Day traders, Taiwan 1992–2006** [confirmed]. Barber, Lee, Liu and Odean, _Journal of Financial
  Markets_ 18 (2014): fewer than 1% "predictably and reliably earn positive abnormal returns net of
  fees". https://ideas.repec.org/a/eee/finmar/v18y2014icp1-24.html
- **Bots specifically.** No peer-reviewed study of retail bot profitability was found, only vendor
  and exchange marketing. The course should say so, and use the day-trader evidence as the base rate.
- **LLM agents with real money** [secondary sources only; the alphaarena.ai page did not load].
  nof1 Alpha Arena Season 1 ended on 3 Nov 2025 after 17 days.
  - Six LLMs each traded USD 10,000 of crypto perpetual futures.
  - Reports agree that 2 of 6 finished up and 4 down.
  - The pool's 28.05% loss and GPT-5's 17.2x leverage appear only in secondary reports. Lessons
    must say "as reported".
  - There was one run per model, no buy-and-hold benchmark and no significance test.
  https://forklog.com/en/four-out-of-six-ai-models-suffer-losses-in-trading-tournament/ ,
  https://moby.win/learn/alpha-arena/ , https://iweaver.ai/blog/alpha-arena-ai-trading-season-1-results

### 3.3 Tools retail developers use

**Fact-checked 2026-11-30** against the GitHub API and PyPI JSON. These versions go stale within weeks.

| Tool                | State (verified)                                                                      | Note                                            |
| ------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------- |
| ccxt                | v4.5.94, 2026-11-23                                                                   | One API over 100+ crypto exchanges              |
| Freqtrade           | 2026.10, 2026-10-30                                                                   | Crypto bot with dry-run mode, Telegram control  |
| Hummingbot          | v2.18.0, 2026-11-18                                                                   | Market making and arbitrage focus               |
| NautilusTrader      | Stable v1.231.0, 2026-08-02; pre-release v2.0.0rc9, 2026-11-10                        | Event-driven, same code for backtest and live   |
| Jesse               | 3.7.1, 2026-11-28 (PyPI)                                                              | Crypto-focused framework                        |
| Lean / QuantConnect | Last commit 2026-11-27                                                                | Local backtesting free; live needs a broker     |
| vectorbt            | 1.2.2, 2026-11-28                                                                     | Fast vectorised research backtests              |
| backtrader          | Last release 1.9.78.123, 2023-04-19                                                   | Unmaintained; avoid for new work                |
| Alpaca MCP server   | Official; v2.4.1, 2026-11-04. "Defaults to paper" not re-checked                      | https://github.com/alpacahq/alpaca-mcp-server   |

### 3.3.1 Broker access for a Greek resident (fact-checked 2026-11-30)

- **Alpaca, live accounts.** Alpaca's EEA passporting (2026-07-07) covers Greece. Alpaca's EU docs,
  however, describe onboarding only through a locally authorised "Fintech Referral Partner", and
  no direct sign-up for individuals was found. **Do not tell the learner they can open an Alpaca
  live account themselves.** https://docs.alpaca.markets/eu/docs/account-opening
- **Alpaca, paper trading.** Free and global. It needs only an email and no funding, starts at
  USD 100k simulated, and gives IEX data only. This makes it the course's real paper venue for US
  stocks. https://docs.alpaca.markets/docs/paper-trading
- **Interactive Brokers.** The EEA retail entity is Interactive Brokers Ireland (it is in the ESMA
  register). Whether it serves Greece is likely but was not shown on an IBKR page, so check at
  sign-up. **Paper trading needs a funded live account** (IBKR FAQ, read through a search snippet
  because the page returned HTTP 403). IBKR is the realistic venue for EU *and* US stocks, but the
  learner pays to get in. https://www.interactivebrokers.com/support/faq/content/paper-account-60341604
- **Read-only keys, for the Live Watcher.**
  - Kraken: verified. Its guide describes a "read-only monitoring dashboard" key with query
    permissions only. https://docs.kraken.com/exchange/guides/rest/api-keys.md
  - IBKR: a "Read-Only API" checkbox in TWS and Gateway. It is a local setting, not a key scope.
  - Alpaca, Coinbase, Bitstamp: not verified. Check each key-creation screen by hand before the
    course claims "no trading permission".
  - Course rule that follows: for stocks, the Watcher uses a market-data API and holds no broker
    key at all.
- **Market data.**
  - Alpaca Basic: free, US only. Real-time is IEX only; full-market data is USD 99 a month.
    https://docs.alpaca.markets/us/docs/about-market-data-api
  - Twelve Data's free tier: 800 requests a day, US equities, ETFs and crypto, no EU exchanges. EU
    data starts at Pro, USD 99 a month. https://twelvedata.com/pricing
  - No free real-time EU stock source was found. End-of-day data is enough for Watcher v0–v2.
  - IBKR data, Massive (formerly Polygon) and Finnhub prices could not be read.

### 3.3.2 Crypto venues after MiCA (fact-checked 2026-11-30 against the ESMA register)

MiCA has been fully in force since 2026-07-01. The ESMA register lists these as authorised and
passported to Greece:
- Kraken (Payward Europe Solutions, IE);
- Coinbase Luxembourg;
- Bitstamp Europe (LU);
- Bitpanda (AT);
- Bybit EU;
- KuCoin EU;
- OKX Europe;
- Crypto.com;
- Gemini;
- Bitvavo;
- Trade Republic;
- Interactive Brokers Ireland.

**Binance is not in the register.** Its Greek application was withdrawn around 2026-06-24. How it
restricts each EU user is not verified, so the course says "not MiCA-authorised" and no more. The
register's CSV showed rows only up to 2026-08-31, although the page is dated 27 November, so
re-pull it when authoring.
https://www.esma.europa.eu/sites/default/files/2024-12/CASPS.csv

### 3.4 Law for a private person running a bot in Greece

The owner chose a course disclaimer instead of a legal review (architecture §8.1). These are
research findings, not legal advice.

- **MiFID II Article 17** (algorithmic-trading controls) addresses investment firms and certain
  venue members. Nothing found applies it to a private individual trading their own account; that
  is an inference, not a ruling.
  https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mifid-ii/article-17-algorithmic-trading
- **Market abuse (MAR Article 12) applies to anyone.** It names algorithmic order placement,
  cancellation and modification that gives false or misleading signals; layering and spoofing are
  listed indicators. A badly designed bot can commit this by accident: orders placed to be cancelled,
  or trading against itself. https://www.legislation.gov.uk/eur/2014/596/article/12/adopted (UK
  copy; use the EUR-Lex text when authoring).
- **ESMA CFD leverage caps for retail clients** [confirmed]. Adopted 1 June 2018 and applied from
  1 Aug 2018:
  - 30:1 for major currency pairs;
  - 20:1 for non-major pairs, gold and major indices;
  - 10:1 for commodities other than gold, and non-major indices;
  - 5:1 for individual equities and other reference values;
  - 2:1 for crypto;
  - plus negative-balance protection.
  https://www.esma.europa.eu/press-news/esma-news/esma-adopts-final-product-intervention-measures-cfds-and-binary-options
- **Selling bots or signals to others** can be investment advice or portfolio management, which
  need authorisation (ESMA copy-trading briefing).
  https://www.esma.europa.eu/sites/default/files/2023-03/ESMA35-42-1428_Supervisory_Briefing_on_Copy_Trading.pdf
- **Greek crypto tax** [partly confirmed; no official text found].
  - The 8 Oct 2026 report on the draft bill gives a 10% rate, a EUR 500 exemption, and DAC8 data
    collection from 1 Jan 2026, with the first exchanges by 30 Sept 2027.
  - Press coverage says parliament passed it on 5 Nov 2026, in force from 1 Jan 2027.
  - No Gazette (FEK) or AADE text was found.
  - Sources disagree on whether the EUR 500 is a threshold or a deduction.
  - Teach the mechanism (crypto gains are taxable and reported under DAC8) and send the learner to
    the official text for the numbers.
  - https://cointelegraph.com/news/greece-capital-gains-tax-cryptocurrencies
- **Greek tax on share and ETF gains** [unresolved for foreign-listed securities].
  - Euronext Athens lists 15% on securities gains for individuals, 5-year loss carry-forward, and a
    0.1% sales tax.
  - Shares listed in Athens are exempt below a 0.5% holding.
  - PwC says gains on Greek and EU/EEA UCITS funds are exempt.
  - Nothing authoritative was found on US-listed shares or non-Greek ETFs. Do not state a rate for
    them.
  - https://athens.euronext.com/en/post-trade/csd/services/tax-services ;
    https://taxsummaries.pwc.com/greece/individual/income-determination
- **US dividend withholding for a Greek resident** [corrected]. The 1950 US–Greece treaty gives no
  reduced rate on US dividends, so the 30% statutory rate applies even with a W-8BEN. Any source
  saying 15% is wrong. How Greece credits it was not checked. https://www.irs.gov/pub/irs-trty/greece.pdf
- **US-listed ETFs and PRIIPs** [mechanism from general knowledge; primary text not fetched].
  - EU retail brokers generally offer only ETFs that have a PRIIPs KID (key information document).
    In practice that means UCITS ETFs, not US-listed ones.
  - The PRIIPs amending regulation (European Parliament vote 12 Nov 2026, via a law-firm summary)
    adds a "product at a glance" section and does not remove that requirement.
- **US market hours in Athens time** [confirmed sources; conversion by arithmetic].
  - NYSE core hours are 09:30–16:00 ET, which is 16:30–23:00 in Athens.
  - In the weeks when US and EU clock changes don't line up, it is 15:30–22:00. In 2026 those
    weeks were 8–29 March and 25 Oct–1 Nov.
  - https://www.nyse.com/markets/hours-calendars
- **US pattern-day-trader rule** [confirmed]. FINRA Regulatory Notice 26-10 replaces the
  day-trading margin rules with an "intraday margin deficit" test. That removes the 4-trades test
  and the USD 25,000 minimum. It is effective 4 June 2026, with phase-in until 20 Oct 2027. It is
  relevant only with a US broker. https://www.finra.org/rules-guidance/notices/26-10
- **MiFID II Art. 17 and MAR Art. 12** [partly confirmed]. Art. 17 opens "An investment firm that
  engages in algorithmic trading…". MAR Art. 12(1) and 12(2)(c) were confirmed on the UK copy. The
  layering and spoofing indicators (Annex I) and the scope "anyone" (Art. 2) were not read. Use
  EUR-Lex when authoring.

## 4. Agent engineering

- **Definition used by the course.** Anthropic (Dec 2024): workflows run LLMs and tools through
  predefined code paths; agents let the LLM direct its own process and tool use. Its advice: start
  with the simplest thing, call the API directly before adopting a framework, and expect autonomous
  agents to compound errors. https://www.anthropic.com/research/building-effective-agents
- **Structured outputs.** Claude's API can constrain responses and tool inputs to a JSON schema
  (`strict: true`). A schema-valid answer can still be wrong, so range checks stay in code.
  https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- **MCP** (Model Context Protocol, the standard way to plug tools into an agent) moved to the
  Agentic AI Foundation under the Linux Foundation on 9 Dec 2025.
  https://www.anthropic.com/news/donating-the-model-context-protocol-and-establishing-of-the-agentic-ai-foundation
  **The current spec is 2026-07-28** [corrected]. The 2025-11-25 revision, which added async
  operations, stateless design and server identity, is the last of the older handshake-based
  revisions. https://modelcontextprotocol.io/specification/versioning
- **Structured outputs** [confirmed]. Claude's docs say that schema-valid is not correct.
  `minimum`, `maximum`, `minLength` and `maxLength` are not enforced by the API, which is direct
  support for keeping range checks in code.
- **Framework licences** [confirmed from LICENSE files].
  - MIT: claude-agent-sdk-python, openai-agents-python, langgraph, crewai, pydantic-ai.
  - Apache 2.0: google/adk-python.
  - **n8n is not open source.** It uses the Sustainable Use License (internal and non-commercial
    use), with enterprise files under a separate licence.
    https://github.com/n8n-io/n8n/blob/master/LICENSE.md
  - Make and Zapier were not checked.
- **TradingAgents** (arXiv 2412.20138) [corrected].
  - It runs bull and bear researchers, a risk team and a trader.
  - Table 1 gives cumulative returns of 26.62% (AAPL), 24.36% (GOOGL) and 23.21% (AMZN), from
    1 Jan to 29 Mar 2024.
  - It guards against look-ahead in the *data* by using only information available each day. It
    does not discuss the *model* having seen 2024 in training.
- **FinMem** (2311.13743) and **FinAgent** (2402.18485) claim outperformance in their abstracts.
  FinAgent reports 92.27% on one dataset. Independent replication was not checked.
- **StockBench** (2510.02209) [partly confirmed].
  - It describes itself as contamination-free and multi-month; the abstract gives no dates.
  - Its headline finding: **most models struggle to beat buy-and-hold**.
  - Strength at financial Q&A does not carry over to trading.
- **Look-ahead bias inside the model.** An LLM may have memorised what happened in the test period.
  - Gao, Jiang and Yan (2512.23847, "Detecting Lookahead Bias in LLM Forecasts") test for it with a
    date-only recall query.
  - "Summoning the Oracle to Slay It" (2605.24564) names it parametric look-ahead bias. Its *fix*
    (FinCAD) corrected mean in-sample returns by up to −67.1%, measured on five 7–14B open models
    and five mega-cap stocks. That number is the size of one fix in one setting, not a general size
    of the bias.
  - For teaching: evaluate only on data after the model's training cutoff, or forward-test.
- **LLM-as-judge biases.** 2406.07791 studies position bias. 2410.21819 shows self-preference bias
  (GPT-4). A verbosity-bias source is still needed; CALM (ICLR 2025) was not checked.
- **Observability tools** [checked on project pages].
  - Langfuse: MIT except `ee/` folders. Free to self-host. The cloud Hobby tier is 50k units a
    month and 2 users.
  - LangSmith: free Developer plan, 1 seat, 5k traces a month.
  - Arize Phoenix: Elastic License 2.0, which is source-available, not OSI open source. It may not
    be offered as a hosted service.
  - promptfoo: MIT.
  - OpenTelemetry GenAI conventions now live in the `open-telemetry/semantic-conventions-genai`
    repository and cover GenAI clients and MCP. No stability label was found.

## 5. Operations and safety controls

Fact-checked 2026-11-30.

- **Deployment.**
  - Freqtrade: "Best use a linux-VPS" for live running. Docker on Windows is fine for data download
    and backtesting, not production. Its web UI should not be "directly exposed to the internet",
    has no HTTPS out of the box, and the docs suggest an SSH tunnel or VPN.
    https://www.freqtrade.io/en/stable/docker_quickstart/
  - Hummingbot: Tailscale is "required for production". Its hardware figures are UNVERIFIED (the old
    URL returns 404). https://hummingbot.org/hummingbot-api/installation/
  - Small VPS plans cost about EUR 4–6 a month. That is third-party and unchecked.
- **Professional pre-trade controls** to adapt for a retail bot:
  - SEC Rule 15c3-5: reject orders beyond preset price, size and capital limits.
    https://www.sec.gov/files/faq-15c-5-risk-management-controls-bd.htm
  - MiFID II RTS 6 Art. 12: a kill function that can "cancel immediately, as an emergency measure,
    any or all of its unexecuted orders". https://www.esma.europa.eu/publications-data/questions-answers/1612
    (Q&A on Art. 12)
  - MiFID II RTS 6 Art. 15(1)(a)–(d): price collars, maximum order values, maximum order volumes and
    maximum message limits. https://www.legislation.gov.uk/eur/2017/589/article/15 (UK copy; use
    EUR-Lex when authoring)
  - FIA: "Localized pre-trade risk controls, not credit controls, should be the primary tools".
    (An earlier draft also credited FIA with advice to monitor heartbeats between components. The
    paper mentions heartbeats only as an exchange's cancel-on-disconnect trigger.)
    https://fia.org/sites/default/files/2024-07/FIA_WP_AUTOMATED%20TRADING%20RISK%20CONTROLS_FINAL_0.pdf
  - ESMA's supervisory briefing of 26 Feb 2026, para 34: a firm using third-party algorithms
    "remains fully and solely responsible for compliance with MiFID II and RTS 6".
    https://www.esma.europa.eu/sites/default/files/2026-02/ESMA74-1505669079-10311_Supervisory_Briefing_on_Algorithmic_Trading_in_the_EU.pdf
- **LLM spend limits.**
  - OpenAI: hard project limits return HTTP 429 `project_spend_limit_exceeded`, and "enforcement is
    not instantaneous". https://developers.openai.com/api/docs/guides/spend-limits
  - Anthropic: an organisation or workspace monthly limit you set returns HTTP 400 when reached; the
    tier cap returns HTTP 429 `enforced_spend_limit_reached`. The default workspace's limit may not
    catch Console or Managed Agents usage.
    https://platform.claude.com/docs/en/api/rate-limits
  - Neither provider's limit is instant or per key, so the bot still needs its own token and cost
    counter with a hard stop.
- **Model lifecycle** [confirmed].
  - Anthropic gives "at least 60 days' notice" before retiring a publicly released model.
    Requests to a retired model return 404 `not_found_error`.
  - **Claude Sonnet 4.5 (`claude-sonnet-4-5-20250929`) retires today, 2026-11-30.** Notice was given
    on 2026-09-30, and the replacement is `claude-sonnet-5-5`.
  - This is the live outage example for T47: a bot pinned to that ID stops working today.
  - https://platform.claude.com/docs/en/about-claude/model-deprecations
- **Dead man's switch.** Healthchecks.io's free Hobbyist plan has 20 checks and alerts when the
  bot stops pinging. Self-hosting is not stated on the pricing page. https://healthchecks.io/pricing

## 6. Case studies for lessons

| Case                                   | Date        | What happened                                                                                                                                                                         | Lesson it teaches                                          |
| -------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Knight Capital                         | 2012-08-01  | A deploy missed 1 of 8 servers, and a repurposed flag woke old code. In about 45 minutes: over 4 million executions in 154 stocks, and a loss of more than USD 460M. From 8:01 a.m., 97 automated emails flagged the fault before the open; they were not designed as alerts and staff generally did not review them. https://www.sec.gov/files/litigation/admin/2013/34-70694.pdf | Deployment discipline, kill switch, alerts people act on   |
| Flash Crash                            | 2010-05-06  | An execution algorithm sold 75,000 E-Mini contracts (~USD 4.1B) at 9% of the previous minute's volume, "without regard to price or time". https://www.sec.gov/files/marketevents-report.pdf | Price and rate limits, liquidity, runaway execution        |
| 3Commas API key leak                   | Dec 2022    | About 100,000 exchange API keys leaked from a bot platform; losses estimated USD 14.8M–22M. https://decrypt.co/118094/after-repeated-denials-3commas-admits-it-was-source-for-earlier-hacks/ | Trade-only keys, no withdrawals, IP allow-list             |
| GitVenom fake GitHub tools             | 2025-02-24  | Hundreds of fake repositories, including a Telegram Bitcoin-wallet bot, carried a stealer. One victim lost 5 BTC (~USD 485,000). https://www.kaspersky.com/about/press-releases/kaspersky-exposes-hidden-malware-on-github-stealing-personal-data-and-485000-in-bitcoin | Never run a bot you have not read; supply-chain hygiene    |
| postmark-mcp                           | Sep 2025    | One added line in an MCP server copied every email it sent to an attacker. https://www.theregister.com/2025/09/29/postmark_mcp_server_code_hijacked/                                    | Tool and MCP supply chain; pin and review tools            |
| CVE-2025-6514 (mcp-remote)             | 2025        | A malicious MCP server could run commands on the developer's machine (CVSS 9.6). https://jfrog.com/blog/2025-6514-critical-mcp-remote-rce-vulnerability/                              | Agent tooling is an attack surface                         |
| AIXBT                                  | 2025-03-18  | Through a "dashboard access hack" and two malicious replies, about 55 ETH (~USD 100k) left the bot. The operator said it was "not a result of agent manipulation". https://www.theblock.co/news/regulation/2025-03-18-ai-crypto-bot-aixbt-lost-eth-hack-unauthorized-dashboard-access-346911 | Who can instruct the agent is a security boundary          |
| Lobstar Wilde                          | Feb 2026    | An AI agent sent its "entire memecoin holdings" (OECD: worth USD 441,000; other reports USD 250k–450k) to a user who asked for a small donation. https://oecd.ai/en/incidents/2026-02-23-5c52 | Excessive agency; hard limits outside the model            |
| Alpha Arena Season 1                   | Oct–Nov 2025| See Section 3.2: 4 of 6 LLMs lost money (secondary reports).                                                                                                                          | LLMs are not reliable traders; noise vs skill              |
| ElizaOS memory poisoning (research)    | 2025        | Injected false memories "can trigger unauthorized asset transfers"; prompt-injection defences "only provide limited protection", while fine-tuning defences reduce attack success substantially. https://arxiv.org/abs/2503.16248 | Memory is an injection channel                             |
| EchoLeak, CVE-2025-32711               | 2025-06-11  | A zero-click prompt injection in Microsoft 365 Copilot leaked data through a crafted email. CVSS 9.3 (Microsoft), 7.5 (NIST). https://arxiv.org/abs/2509.10540v1                     | Indirect prompt injection through content the agent reads  |

**Security references** [confirmed 2026-11-30]:

- **OWASP Top 10 for LLM Applications 2025** (https://genai.owasp.org/llm-top-10/):
  - LLM01 Prompt Injection
  - LLM02 Sensitive Information Disclosure
  - LLM03 Supply Chain
  - LLM04 Data and Model Poisoning
  - LLM05 Improper Output Handling
  - LLM06 Excessive Agency
  - LLM07 System Prompt Leakage
  - LLM08 Vector and Embedding Weaknesses
  - LLM09 Misinformation
  - LLM10 Unbounded Consumption
- **OWASP Top 10 for Agentic Applications for 2026**, published 9 Dec 2025
  (https://genai.owasp.org/2025/12/09/owasp-top-10-for-agentic-applications-the-benchmark-for-agentic-security-in-the-age-of-autonomous-ai/).
  Check ASI02's full name in the PDF.
  - ASI01 Agent Goal Hijack
  - ASI02 Tool Misuse
  - ASI03 Identity & Privilege Abuse
  - ASI04 Agentic Supply Chain Vulnerabilities
  - ASI05 Unexpected Code Execution
  - ASI06 Memory & Context Poisoning
  - ASI07 Insecure Inter-Agent Communication
  - ASI08 Cascading Failures
  - ASI09 Human-Agent Trust Exploitation
  - ASI10 Rogue Agents

CVE-2025-6514 (`mcp-remote` 0.0.5–0.1.15) carries CVSS 9.6 from its reporter, JFrog; NVD has no
score of its own. The postmark-mcp and 3Commas rows rest on news reports, not primary posts. Exchange key guidance: Kraken
(https://docs.kraken.com/exchange/guides/rest/api-keys) and Binance
(https://www.binance.com/en/academy/articles/what-are-api-keys-and-security-types).

## 7. Market scan

Fact-checked 2026-11-30 against each course page. Udemy pages returned HTTP 403, so facts about
them come from search snippets. The Georgia Tech OMSCS site refused the connection, so CS 7646 was
read on lucylabs.gatech.edu. Course quality was judged from syllabi, not by taking the courses.

| Offering                                       | Provider                                    | Price / length                         | Covers                                                                      | Missing                                                     |
| ---------------------------------------------- | ------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Claude AI for Trading                          | Quantra (QuantInsti)                        | Rs 7,550 (75% off Rs 30,199); 12 h; beginner | Strategy ideas, backtest, Alpaca paper trading, key handling, sizing, stop-loss, circuit breaker, bias audits, a week-over-week signal dashboard | Live deployment                                             |
| Agentic AI for Trading                         | Quantra (QuantInsti)                        | Rs 8,667; 8 h; intermediate            | 5 agents in Make and CrewAI; "Overcoming Prompt Injection", tool sandboxing, a "Safety Loop" risk manager | Deployment, dedicated risk-limit and monitoring lessons     |
| EPAT                                           | QuantInsti                                  | USD 7,799–9,499; 6 months; advanced    | Options, volatility, backtesting, Python, IBKR paper trading; Module 11 has two lectures on LLMs and agentic AI | Security and operations not visible                         |
| AI Trading Strategies Nanodegree (nd881)       | Udacity                                     | ~USD 249/month (unverified); 96 h      | ML workflow, backtesting, RL agent, VaR                                     | LLM agents, security, monitoring                            |
| Agentic AI for Financial Services (nd902)      | Udacity                                     | price not shown; 65 h                  | Tools, agentic RAG, multi-agent "Agentic Alpha" project, guardrails, evals  | Deployment, operations; compliance focus, not retail trading |
| LLM and Agentic AI Security                    | Udacity                                     | ~23 h                                  | Indirect injection, agent hijack, human-approval gates                      | Trading                                                     |
| Build Autonomous AI Trading Agents (n8n, MT5)  | Packt via Coursera                          | Coursera Plus (EUR 206/yr promo); 9 h  | No-code n8n agents on MetaTrader 5, VPS and Docker, server securing, MCP, "safety protocols", backtesting | Dedicated risk-limit and monitoring modules                 |
| GenAI for Algorithmic Trading                  | Coursera                                    | 5 h; beginner                          | Sentiment, LSTM, one video each on bots and risk                            | Most of it                                                  |
| CS 7646 ML for Trading                         | Georgia Tech                                | credit course                          | Classic ML for trading                                                      | Agents, operations                                          |
| Hugging Face Agents Course                     | Hugging Face                                | free                                   | smolagents, LangGraph, LlamaIndex, observability bonus unit                 | Security, trading                                           |
| LangChain Academy                              | LangChain                                   | free (paid exam)                       | Deep agents, LangSmith, deploying managed agents, evals                     | Security, trading                                           |
| AI Agents for Beginners                        | Microsoft                                   | MIT repo; 18 lessons; examples need Azure | Agent patterns, tool use, RAG, "AI Agents in Production", "Deploying Scalable Agents", "Securing AI Agents" | Trading                                                     |
| Anthropic Academy                              | Anthropic (academy.claude.com)              | free                                   | AI fluency, Claude Code and Claude Platform guides, "Build with Claude"     | API and MCP courses not opened                              |
| AI Bootcamp 2.0                                | MarketCalls (India)                         | Rs 20,000 (1 yr) / 25,000 (2 yr); 30 live sessions, 60+ h | Agno agents, MCP servers, RAG, a Telegram bot, VPS deployment            | Monitoring, security, risk limits; cohort started 3 Aug 2026 |
| Freqtrade / crypto-bot courses                 | Udemy (various)                             | prices not retrieved                   | Freqtrade backtesting, Docker, Telegram                                     | Agents, security; small rating counts                       |

**Hype flags (from titles; pages not read):** Udemy "Crypto Automatic Algorithmic Trading Bot 10%
Monthly Target", "From 1k to 4k: Build a Bitcoin Trading Bot", "Make Money with Python Freqtrade",
and "24/7 Solana Memecoin Sniper Bot". Quantra pages disclaim profit, but their "75% off" prices
look like permanent anchor discounts.

## 8. Still unverified after the fact-check

**Fact-check method.** Four read-only passes on 2026-11-30 checked every claim against a primary
page where one could be reached. Many sites blocked automated reads: SSRN, IBKR, Udemy, Coinbase
help, alphaarena.ai and EUR-Lex. Claims that rest on those sites are marked as secondary above.

Still open:
- the SSRN pages for the backtest-overfitting and Brazil papers (sample size, the 1.1% figure);
- Alpha Arena's 28.05% and 17.2x figures;
- the Greek crypto tax law's official text and how its EUR 500 exemption works;
- Greek tax on US-listed shares and non-UCITS ETFs;
- the PRIIPs primary text;
- read-only keys at Alpaca, Coinbase and Bitstamp;
- IBKR market-data prices, and whether IBKR's Greek onboarding goes through IBKR Ireland;
- Hummingbot hardware needs and VPS prices;
- Make and Zapier licences;
- other broker MCP servers;
- OpenTelemetry GenAI stability;
- a verbosity-bias source for LLM-as-judge;
- book editions;
- the Dow's fall in points during the Flash Crash (a source other than the SEC/CFTC report);
- the HCMC (Greek regulator) rules.

All of these sit under the course disclaimer (architecture §8.1) and get re-checked at each
release.

## 9. n8n for the no-code path (fact-checked 2026-11-30)

Checked against n8n's docs, its GitHub repository and its security advisories, for ADR 0031.

| Question                    | Finding                                                                                                                                       | Verdict   |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Version                     | n8n@2.49.9, 2026-11-30                                                                                                                         | Confirmed |
| Licence                     | Sustainable Use License: "internal business purposes" or "non-commercial or personal use"; `.ee.` files are under an Enterprise licence. "Internal business purposes" is not defined | Partly    |
| Self-hosting                | Docker and Docker Compose are documented; no minimum resources are stated                                                                      | Partly    |
| AI Agent node               | Requires at least one tool; memory options; a Structured Output Parser sub-node; an Anthropic chat-model node exists, but its docs page is stale ("Claude Instant") | Partly    |
| MCP                         | MCP Client Tool and MCP Server Trigger nodes both exist; the server trigger supports SSE and streamable HTTP, not stdio; no status label      | Confirmed |
| Code node                   | JavaScript and native Python (stable since n8n 2; Pyodide was removed). Python packages only if the runners image contains them              | Confirmed |
| Human approval              | Telegram "Send and Wait for Response" (Approval mode) with Limit Wait Time; human review of agent tools on 9 channels. Timeout defaults are undocumented | Confirmed |
| Schedules and retries       | Missed schedule runs are discarded by default. Retry On Fail "reruns until it succeeds", and no idempotency is documented, so it could re-send an order | Partly    |
| Version control             | Git source control is a paid plan (Business or Enterprise) when self-hosted; free users export JSON by hand                                     | Confirmed |
| Credentials                 | Encrypted with a key in `~/.n8n` or `N8N_ENCRYPTION_KEY`; what happens if the key is lost is undocumented                                      | Confirmed |
| Exchange nodes              | No built-in Alpaca, IBKR, Kraken, Binance or Coinbase nodes were seen. Small community packages exist. Use the HTTP Request node             | Partly    |
| Make / Zapier               | Make Free: 1,000 credits a month. Zapier Free: 100 tasks a month; Pro USD 19.99/month (annual) for 750 tasks. Self-hosting: no evidence either way | Partly |

**Security.**
- The advisory list (https://github.com/n8n-io/n8n/security/advisories) shows a steady stream of
  code-execution bugs. Of the 20 entries read, 3 are Critical, including a Python Code-node sandbox
  escape (CVE-2026-27494, CVSS 9.4, fixed in 2.10.1). About 9 are High, 2 of them published on
  2026-11-26.
- Malicious npm packages posing as n8n community nodes were reported in January 2026. This comes
  from a search summary only.
- `N8N_COMMUNITY_PACKAGES_ENABLED` defaults to true.

**Rules the course takes from this:**
- update n8n often;
- never expose the editor to the internet;
- switch community packages off on any instance that holds keys;
- turn Retry On Fail off on order steps and always send a client order ID;
- set an explicit approval timeout that rejects;
- back up the encryption key;
- check exported JSON for secrets.

All of these are in the no-code labs (syllabus T17–T47).
