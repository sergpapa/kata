# 0029. AI Trading Agents labs use Claude as the model provider

Date: 2026-11-30
Status: Accepted

## Context

From T24 onward, the AI Trading Agents course builds agents against a real model API. Labs need one
provider so that instructions, screenshots, costs and expected outputs stay consistent. The course
already uses the learner's own Claude Code for AI review (ADR 0017). The owner decided on
2026-11-30.

## Decision

Labs use the Claude API through the official Python SDK. The hand-built agent in T25 calls it
directly. The framework lab in T29 uses the Claude Agent SDK. Model IDs are pinned per course
release. Agent code goes through a thin model interface of the learner's own, so that the model
can be swapped and evaluated (T32, T47).

## Alternatives considered

- **Model-agnostic labs with any provider.** This lost because every lab would need parallel
  instructions, and support load would multiply. One comparison in T29 keeps the idea.
- **Local open-weight models only.** This lost on quality for tool use and structured output. It
  remains a possible free fallback for cost-sensitive labs, which is not yet evaluated.

## Consequences

- The learner pays for Claude API usage. Each stage states its expected cost, and a hard spend stop
  is built in T25.
- Model deprecations (at least 60 days' notice) become course maintenance. Every course release
  re-checks the pinned IDs, and T47 uses a retirement as its live example.
- Revisit if pricing makes the labs unaffordable for learners, or if tool-use quality changes the
  comparison.
