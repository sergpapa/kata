# 0031. The no-code path uses self-hosted n8n

Date: 2026-11-30
Status: Accepted. Features were fact-checked on 2026-11-30 (Research_Findings §9). Claude agents,
MCP, native Python and Telegram approval with a timeout are present. Retries without idempotency
and a frequent stream of security advisories shape the labs.

## Context

The no-code path (ADR 0030) needs one automation tool. The course is set up to show which tool is
used and how it works, so it has to be a single tool. It must:
- run trading flows on a schedule and on triggers;
- call exchange and Risk Gate HTTP APIs;
- drive a Claude agent with tools;
- ask a human for approval;
- keep the learner's API keys on the learner's machine.

## Decision

Use **n8n, self-hosted in Docker** on the learner's machine and later on their server. Workflows are
exported as JSON into the learner's Git repository. Make and Zapier appear only as a comparison in
T29.

## Alternatives considered

- **Zapier or Make.** The fact-check found no self-hosting option for either. The learner's keys
  and trading logic would sit with a third party, and pricing is per task or per credit. Free tiers
  are 100 tasks a month for Zapier and 1,000 credits a month for Make. They lost on key custody.
- **A low-code Python framework instead of no-code.** It lost because it is still code, and the
  owner asked for a genuinely no-code route.

## Consequences

- n8n uses the Sustainable Use License: free for internal and non-commercial use, and not open
  source in the OSI sense. A learner who later sells signals or bots needs to check the licence (as
  well as the law, T11).
- The n8n editor is a web app holding trading credentials, so hardening it is part of T43. Its
  community nodes are a supply-chain risk, which is part of T41.
- n8n's interface changes often, so screenshots and steps need re-checking every release.
- **When to revisit.** Revisit if the licence tightens for personal use, if self-hosting stops being
  free, or if the fact-check shows a missing capability the labs depend on (agent tool calling with
  Claude, MCP, approval waits).
