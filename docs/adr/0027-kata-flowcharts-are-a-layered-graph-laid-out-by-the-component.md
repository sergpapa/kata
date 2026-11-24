# 0027. Kata flowcharts are a layered graph laid out by the component

Date: 2026-11-24
Status: Accepted

## Context

ADR 0025 made lesson diagrams data drawn by a trusted component, and its first kind, `sequence`,
now draws all 7 sequence diagrams. The 8 left are Mermaid flowcharts in three shapes: decision
chains with exits (some rejoin, one loops back), a left-to-right fan-out tree, and a copy tree.
A sequence lays itself out from its participant count; a flowchart needs positions worked out from
its edges, which is the part Mermaid did for us. The owner wanted all 8 replaced, with a drawing at
desktop width rather than a list.

## Decision

Add a second kind, `"flow"`. The fence holds nodes and edges, as Mermaid does, plus an optional
`direction` (`down` or `right`); it holds no coordinates. A pure layout function ranks nodes by
longest path from the first node, treats edges that close a loop as back edges, and gives each node
its first parent's column when free. The author's only levers are the order of `nodes` and
`direction`. The component renders the nodes as a numbered list whose text says where each step
leads ("Yes → step 4"). Where the measured box is wide enough for the grid, it places the list items
in that grid and draws connectors as an `aria-hidden` inline SVG measured from the items' boxes,
using theme tokens. Otherwise, and before measuring, it stays a list. Spec:
`docs/specs/kata-flowcharts.md`.

## Alternatives considered

- **Spine with exits.** The author names a main path and its exits. It is simpler to lay out and fits
  the 5 decision chains, but the two trees would need a second form. The owner declined it.
- **A numbered list at every width.** The smallest build, and it always fits, but it is no picture
  at 1440. The owner declined it.
- **Author-written coordinates.** Exact, but every lesson edit would mean re-placing boxes by
  hand, and nothing could check the placement against the Mermaid fallback.
- **A container query, as for sequences.** A flow's needed width depends on its layout, not on a
  fixed count, so one breakpoint would either overflow a wide flow or list a narrow one too early.

## Consequences

- One form covers all 8 shapes. Each flow can be checked node for node and edge for edge against
  its Mermaid fallback.
- Connector geometry exists only in a real browser. jsdom sees the list, so the layout function is
  unit-tested, and routing is checked by the screenshot gate (no connector through a box, one per
  edge).
- After this, no lesson draws Mermaid unless a Kata fence is refused, so the browser gate no longer
  exercises the Mermaid frame. Revisit if a lesson needs a shape the layout cannot hold (more than 4
  nodes in a rank or 10 ranks, which it refuses), or subgraphs.
