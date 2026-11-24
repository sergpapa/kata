# Spec — Kata diagrams, slice 4: the flowchart kind

Status: done 2026-11-24. The format, reader and rendering of sequence diagrams are in
`docs/specs/kata-diagrams.md` (KD1 to KD28); everything there still holds. This slice adds a
second kind and migrates the last 8 Mermaid diagrams, all flowcharts.

## Why

After slice 3, 7 of the 15 lesson diagrams are Kata sequence diagrams. The other 8 are Mermaid
flowcharts, which still scroll inside a frame sized by Mermaid and use Mermaid's stock colours. They
come in three shapes:

- **Decision chains with exits.** A main path where each question either continues or leaves to
  an end: M001 Lessons 1 and 2, M002 Lesson 1, QA Lesson 5 and HTTP Lesson 6. M002 Lesson 1, M002
  Lesson 6 and HTTP Lesson 6 rejoin after branching; QA Lesson 5 loops back.
- **A fan-out tree, left to right.** M002 Lesson 4: one program, three outputs, each with its own
  destination.
- **A copy tree.** M002 Lesson 5: a list copied to VS Code, then into two terminals that continue
  apart.

## The owner's decisions (2026-11-24)

- **A layered graph.** The author writes nodes and edges, as in Mermaid. Where the diagram is wide
  enough, the component ranks the nodes into rows and draws the connectors itself; otherwise it
  shows one numbered row per node. Offered and declined: a "spine with exits" form (simpler, but
  the two trees would need a second form) and a numbered list at every width (least like a
  picture).
- **All 8 flowcharts in this slice**, as two reissues: `QAAE-Q02@1.2.3-draft` (7 lessons) and
  `FSSE-HTTP-FIRST-FIFTEEN@1.0.3-draft` (HTTP Lesson 6).
- **The test that drives the real Mermaid library moves to a fixture.** Once HTTP Lesson 6 moves,
  no lesson draws Mermaid unless its Kata fence is refused, so `realLessons.test.tsx` can no longer
  find a real lesson to draw. Approved in advance as an existing-test change.

## Format

```json
{
  "kind": "flow",
  "direction": "down",
  "nodes": [
    { "id": "A", "label": "You type node --version and press Enter" },
    { "id": "C", "label": "Is a program named node in one of those folders?", "question": true },
    { "id": "D", "label": "The shell starts that program", "highlight": true, "note": "…" },
    { "id": "F", "label": "The shell reports that node is not recognised" }
  ],
  "edges": [
    { "from": "A", "to": "C" },
    { "from": "C", "to": "D", "label": "Yes" },
    { "from": "C", "to": "F", "label": "No" }
  ],
  "caption": { "lead": "…", "text": "…" }
}
```

The first node listed is where the flow starts. The order of `nodes` is the reading order, and it
also decides which node keeps its parent's column (KF7), so an author lists the main path first.

## Acceptance criteria

### Reading the fence

- **KF1** `kind` must be `"sequence"` or `"flow"`. Any other kind is refused, and the reason names
  the kinds known and the kind found. Every sequence criterion (KD1 to KD4) is unchanged.
- **KF2** A flow has 2 to 12 nodes. Each has a unique non-empty `id` and a non-empty `label`, and
  optionally `question` and `highlight` (booleans) and `note` (non-empty text).
- **KF3** A flow has at least one edge. `from` and `to` must name nodes; `label` is optional
  non-empty text. An edge from a node to itself is refused, and so is a second edge with the same
  `from`, `to` and label (or the same `from` and `to`, both unlabelled). Two edges between the same
  nodes with different labels are allowed: M002 Lesson 6 gives two reasons that lead to the same
  step. Every node must be reachable from the first node by following edges; the refusal names
  each node that is not.
- **KF4** `direction` is optional, `"down"` (the default) or `"right"`. `caption` is as KD8. A key
  the format does not know is refused, and every refusal names its JSON path, as KD3 and KD4 say.
- **KF5** The layout (KF6, KF7) may put at most 4 nodes in one rank and at most 10 ranks in a flow.
  A flow that needs more is refused with the rank and the count, so its Mermaid fallback draws
  instead.

### The layout (a pure function, tested without a browser)

- **KF6** **Ranks.** A walk from the first node, following each node's edges in the order they are
  written, marks as a **back edge** every edge that leads to a node still on the walk's path (it
  closes a loop). Ignoring back edges, the first node has rank 0 and every other node has rank
  1 + the highest rank among the nodes with an edge into it.
- **KF7** **Columns.** Rank by rank, nodes are placed in the order they appear in `nodes`. Each
  takes the column of the first node, in `nodes` order, that has a forward edge into it, if that
  column is still free in its rank; otherwise the lowest free column.
- **KF8** **Direction.** `"down"`: ranks are rows and columns are columns. `"right"`: ranks are
  columns and columns are rows.
- **KF9** **Edge kinds.** A forward edge between adjacent ranks is `next`; one that skips a rank
  or more is `skip`; KF6's back edges are `back`.

### Drawing it

- **KF10** A flow is drawn from real elements in the page: an ordered list of its nodes, in
  `nodes` order, numbered from 1, with no iframe and no HTML string. Each node's text begins
  "Step <n>: ", the word and colon for screen readers only, as a sequence's steps do. Every label, note and edge
  label is text in the page. A question says "Question" in its text, and is marked by a shape
  that differs from a step's, never by colour alone. A highlighted node says "Key step" and shows
  its note, as KD7.
- **KF11** Each node's text ends with where the flow goes from it, one entry per edge in edge
  order: "Yes → step 4" for a labelled edge, "→ step 2" for an unlabelled one, "Yes → back to
  step 3" (or "→ back to step 3") for a back edge, and "End" for a node with no edges out. Step
  numbers are KF10's.
- **KF12** **Wide.** Where the diagram's box is at least as wide as its grid needs (columns of at
  least 11rem plus gaps), nodes sit in a grid at their KF7 cells and every edge is drawn as a
  connector from its source box to its target box, ending in an arrowhead. Connectors are an inline
  `svg` marked `aria-hidden`; edge labels sit on the connector. The KF11 text is then for screen
  readers only. Edges between the same two nodes share one connector, carrying each of their labels.
  A `skip` or `back` connector runs through the gaps between rows and columns, or the
  gutter beside the grid, never across another node's box.
- **KF13** **Narrow.** Otherwise each node is one row, with its number, its text and its KF11
  "go to" text visible. Before the box has been measured (and in jsdom, which cannot measure) the
  flow is in this form.
- **KF14** Colours come only from theme custom properties: KD9 applies to the flow stylesheet,
  and the connectors take their stroke from those properties too.
- **KF15** A drawn flow is a region named "Diagram <n>: Flowchart" plus the place suffix, described
  by the "In words:" paragraph after its pair, with its source behind "Show diagram source"
  (KD13 to KD17 apply unchanged, with "Flowchart" for "Sequence diagram").

### Checked in real Chromium by `npm run screenshots`

- **KF16** For each flow at 375, 768 and 1440 in both schemes: KD10 (fits the column, nothing
  scrolls sideways) and KD12 (every kind of text, edge labels included, at 4.5:1 or more on its
  own background). At 1440, a flow whose grid fits is in its wide form: no two node boxes overlap,
  there is one connector per edge, each connector ends on its target's box, no connector passes
  through a box other than its own two, no edge label covers a box or another label, and no two
  connectors that share neither their source nor their target run along the same line. Every
  lesson flow is in its wide form at 1440. At 375 every flow is in its narrow form.

### The 8 lessons

- **KF17** Each of the 8 lessons carries one `kata-diagram` flow fence directly before its one
  Mermaid fence. Its nodes are the Mermaid nodes: the same ids, the same labels with `<br/>` read
  as a space, and `question` exactly where Mermaid uses `{…}`. Its edges are the Mermaid edges:
  the same `from`, `to` and label, compared as sets, because their order is the author's layout
  choice. `direction` is `"right"` exactly where Mermaid says `LR`.
- **KF18** Each marks exactly one key node, with a non-empty note. The Mermaid fence and the
  "In words:" paragraph are byte for byte unchanged. Any sentence that describes how the Mermaid
  drawing looks is rewritten to be true of both drawings and named in the lesson test, as KD23.
- **KF19** The QA lessons ship as `content/releases/qaae-q02-v1_0_3` (`QAAE-Q02@1.2.3-draft`) and
  HTTP Lesson 6 as `content/releases/http-first-fifteen-v1_0_3`
  (`FSSE-HTTP-FIRST-FIFTEEN@1.0.3-draft`), each built by `npm run release:build` with
  `previous_release` moved first. Only these lessons, their activities and the kits carrying a copy
  of them change. Both courses serve the new packages, and the screenshot gate declares the 8
  routes `kata`.
- **KF20** The test that drives the real Mermaid library draws a fixture lesson holding one
  Mermaid flowchart, not a lesson from a release.

## What the tests and the gate read

The reader returns a flow as `{ kind: 'flow', direction, nodes, edges, caption? }`, each node with
`question` and `highlight` defaulted to `false`, each edge with `label` only when written.
`layoutFlow(diagram)` (in `apps/web/src/markdown/flowLayout.ts`) returns `ranks`, `width` (the
widest rank), `cells` (node id → `{ rank, column }`) and `edges` (each with its `kind`);
`gridCell(cell, direction)` turns a cell into 1-based CSS grid lines.

In the page, a flow is `.kata-diagram[data-kind="flow"]` with `data-layout="narrow"` or `"wide"`.
Each node is an `li.kf-node`, carrying `data-question` or `data-highlight` when it is one, and
holding `.kf-number`, `.kf-label`, `.kf-question`, `.kf-key`, `.kf-note` and `.kf-goes` (KF11).
In the wide form the connectors are `svg.kf-connectors` holding one `path.kf-connector` per edge,
with `data-from`, `data-to` and `data-kind`, and each edge label is a `.kf-edge-label`.

## Assumptions (defaults taken, not asked)

- **Ids are the Mermaid ids** (`A`, `B`, …). They never reach the reader, and keeping them makes
  KF17 a direct comparison.
- **The layout is computed, not authored.** No coordinates in the fence. The author's levers are
  the order of `nodes` and `direction`.
- **The wide/narrow switch is measured, not a container query.** A sequence's width is fixed by its
  participant count, so a container query at 34rem suffices; a flow's needed width depends on its
  layout, so the component measures its box (ResizeObserver) and compares.
- **The architect agent is skipped.** As in slice 1, the change is local to the web renderer, and
  ADR 0027 records the decision.

## Not in this slice

- Refusing a bad fence at `release:build` (still needs a module shared by server and web).
- A browser check of the real Mermaid fallback. After this slice the gate draws no Mermaid at all,
  because every lesson diagram is a Kata diagram; KD15 stays covered by the component tests.
- Subgraphs, node shapes beyond step and question, and edge styles beyond plain and back.

## Slice record, 2026-11-24

Built: `kataReadKit.ts` (checks shared by both kinds), `kataFlowReader.ts`, `flowLayout.ts` (the
pure layout), `flowRoutes.ts` (connector geometry from measured boxes), `KataFlowFigure.tsx`,
`kata-diagram-flow.css`, and `tools/kata-flow-checks.mjs` in the gate. The 8 lessons, reissued as
`qaae-q02-v1_0_3` and `http-first-fifteen-v1_0_3`. Commits: `4cef727` failing tests, spec and ADR
0027; `88bb5fb` implementation and reissues; then the review fixes.

**Tests.** 43 for the reader, 19 for the layout, 13 for rendering, 64 for the 8 lessons; the gate's
flow checks run at every width and scheme. Existing tests changed with the owner's approval: the
unknown-kind example, CopyBlock's counts, the rebuild tests' next reissues, served-package paths,
the real-Mermaid test moved to a fixture (KF20), and the stylesheet list in
`kataDiagramStyles.test.ts`.

**test-guardian PRE: FAIL, all findings taken.** KF3 contradicted KF17: M002 Lesson 6 has two
edges D → E with different labels, so KF3 now refuses only a repeat with the same label. Added: a
strict lowest-free-column case, the loop's columns, determinism, a reversed pair, absent and
non-text kinds, blank edge labels, hostile notes and edge labels, the classes, the "ends with where
it goes" rule, and a real KF5 refusal falling back to Mermaid. KF10 now states "Step n:".

**Found by looking, then made a gate check.** The first routes ran a skip and a loop along the gaps
the forward branches turn in: HTTP Lesson 6's 404 route met the "No → 405" branch at a corner and
read as one route, and QA Lesson 5's loop shared step 2's branch line. The gate now fails two routes
that share neither end yet run along one line or meet at a corner, and a label sitting on another
route. `connectorClashes` flagged both old routes when given their geometry, and the label check
failed the build that had the "No" label on the loop.

**Design review: fix first; 5 taken, 2 declined.** Taken: loops and skips leave and enter through
their boxes' sides along an outer gutter when nothing sits beside them (left for loops, right for
skips), with the label just past the source; two labels on one connector are two chips; labels are
0.8rem in the foreground colour; cards are centred in their row, not stretched. Declined:

- _Dash skip routes too._ Dashes mean a loop back, as a reply in a sequence; a skip is a forward
  route, now drawn clear of every gap.
- _Lift the dark scheme's dashed stroke._ The connectors use the same token as the sequence's
  arrows; changing one kind alone would split the house style. Revisit for both kinds together.

**Code review (medium): 5 findings in this slice, all taken in part or whole.** Mode flapping near
the threshold (hysteresis: wide only with 24px to spare); the gutter counted in a right-going flow's
width; React keys built from ids that may hold `>`; missing doc comments. Labels covering boxes:
taken for the lessons (labels moved off the gaps, the gate checks every label against every box),
but not solved in general: a long label in a right-going flow, or on a lane between two columns,
can still cover a box. The gate fails it for any lesson that has one. Its 2 other findings were in
another session's uncommitted `apps/video` work and were passed on, not fixed.

**Not done.** Refusing a bad fence at `release:build`; a browser check of the real Mermaid
fallback; Firefox, WebKit and a screen reader; no separate review session read the added notes and
captions.
