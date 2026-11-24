import type { FlowDiagram } from './kataDiagram.js';
import type { FlowEdgeKind, FlowLayout } from './flowLayout.js';

/**
 * The connectors of a flow in its wide form (criterion KF12 in docs/specs/kata-flowcharts.md),
 * computed from the boxes the browser actually laid out.
 *
 * Every route keeps to the empty space of the grid: it leaves its source along the flow, turns only
 * in the gap between two ranks, and runs along the flow only inside a column's own line or in the
 * gap beside a column. A `skip` or `back` route that cannot go straight uses the gap to the right of
 * its source's column, or the gutter beside the grid, so it never crosses another node's box.
 *
 * The geometry is worked out on two axes, `u` along the flow and `v` across it, and turned into x
 * and y at the end, so "down" and "right" share one set of rules.
 */

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface Connector {
  readonly from: string;
  readonly to: string;
  readonly kind: FlowEdgeKind;
  readonly points: readonly (readonly [number, number])[];
}

export interface EdgeLabel {
  readonly from: string;
  readonly to: string;
  /** Every label of the edges between this pair, in the order written. */
  readonly lines: readonly string[];
  /** Where the label's centre goes. */
  readonly x: number;
  readonly y: number;
}

interface Span {
  readonly uStart: number;
  readonly uEnd: number;
  readonly vStart: number;
  readonly vEnd: number;
}

/** Edges between the same two nodes share one connector (KF12). */
function pairsOf(layout: FlowLayout) {
  const pairs = new Map<
    string,
    { from: string; to: string; kind: FlowEdgeKind; lines: string[] }
  >();
  for (const edge of layout.edges) {
    const key = JSON.stringify([edge.from, edge.to]);
    const pair = pairs.get(key) ?? { from: edge.from, to: edge.to, kind: edge.kind, lines: [] };
    if (edge.label !== undefined) pair.lines.push(edge.label);
    pairs.set(key, pair);
  }
  return [...pairs.values()];
}

/**
 * Routes every edge of a laid-out flow between the boxes the browser placed (KF12). `boxes` must
 * hold a box for every node in `layout.cells`, relative to the canvas the connectors are drawn on;
 * `gap` is the grid's gap in px. Edges between the same two nodes share one connector.
 */
export function routeFlow(
  layout: FlowLayout,
  direction: FlowDiagram['direction'],
  boxes: ReadonlyMap<string, Box>,
  gap: number,
): { connectors: Connector[]; labels: EdgeLabel[] } {
  const down = direction === 'down';
  const span = new Map<string, Span>();
  for (const [id, box] of boxes) {
    span.set(
      id,
      down
        ? {
            uStart: box.top,
            uEnd: box.top + box.height,
            vStart: box.left,
            vEnd: box.left + box.width,
          }
        : {
            uStart: box.left,
            uEnd: box.left + box.width,
            vStart: box.top,
            vEnd: box.top + box.height,
          },
    );
  }
  const toXY = (u: number, v: number): [number, number] => (down ? [v, u] : [u, v]);
  const cell = (id: string) => layout.cells.get(id)!;
  const of = (id: string) => span.get(id)!;
  const centre = (s: Span) => (s.vStart + s.vEnd) / 2;

  const extent = (pick: (id: string) => number, ids: string[], take: 'min' | 'max') =>
    take === 'min' ? Math.min(...ids.map(pick)) : Math.max(...ids.map(pick));
  const inRank = (rank: number) => [...span.keys()].filter((id) => cell(id).rank === rank);
  const inColumn = (column: number) => [...span.keys()].filter((id) => cell(id).column === column);

  const gapAfter = (rank: number): number => {
    const end = extent((id) => of(id).uEnd, inRank(rank), 'max');
    if (rank === layout.ranks - 1) return end + gap / 2;
    return (end + extent((id) => of(id).uStart, inRank(rank + 1), 'min')) / 2;
  };
  const gapBefore = (rank: number): number =>
    rank === 0 ? extent((id) => of(id).uStart, inRank(0), 'min') - gap / 2 : gapAfter(rank - 1);
  const channelRightOf = (column: number): number => {
    const end = extent((id) => of(id).vEnd, inColumn(column), 'max');
    if (column === layout.width - 1) return end + gap / 2;
    return (end + extent((id) => of(id).vStart, inColumn(column + 1), 'min')) / 2;
  };
  const gutter = channelRightOf(layout.width - 1);
  // The outer gutters, a whole gap clear of the grid: loops go round the start side, skips round
  // the end side, when nothing sits beside their two nodes on that side.
  const startGutter = Math.min(...[...span.values()].map((s) => s.vStart)) - gap;
  const endGutter = Math.max(...[...span.values()].map((s) => s.vEnd)) + gap;
  /** Whether nothing sits beside `id` in its rank on that side, so a route can leave sideways. */
  const clear = (id: string, side: 'start' | 'end') =>
    inRank(cell(id).rank).every((other) =>
      side === 'start'
        ? cell(other).column >= cell(id).column
        : cell(other).column <= cell(id).column,
    );
  const middle = (s: Span) => (s.uStart + s.uEnd) / 2;

  /** Whether some node sits in `column` strictly between the two ranks. */
  const blocked = (column: number, fromRank: number, toRank: number) =>
    [...span.keys()].some((id) => {
      const at = cell(id);
      return at.column === column && at.rank > fromRank && at.rank < toRank;
    });

  const connectors: Connector[] = [];
  const labels: EdgeLabel[] = [];
  for (const pair of pairsOf(layout)) {
    const source = of(pair.from);
    const target = of(pair.to);
    const from = cell(pair.from);
    const to = cell(pair.to);
    const out = gapAfter(from.rank);
    const into = gapBefore(to.rank);
    const quarter = (s: Span) => s.vStart + (s.vEnd - s.vStart) * 0.75;

    let route: [number, number][];
    let label: [number, number];
    if (
      pair.kind !== 'back' &&
      from.column === to.column &&
      !blocked(from.column, from.rank, to.rank)
    ) {
      // Straight down its column. The whole gap is its own, room for two or three lines of label.
      route = [
        [source.uEnd, centre(source)],
        [target.uStart, centre(target)],
      ];
      label = [(source.uEnd + target.uStart) / 2, centre(target)];
    } else if (pair.kind === 'next') {
      // Turns once, in the gap between the two ranks. The label sits on the last stretch, by the
      // head, so two edges from one source never share a label position.
      route = [
        [source.uEnd, centre(source)],
        [out, centre(source)],
        [out, centre(target)],
        [target.uStart, centre(target)],
      ];
      label = [(into + target.uStart) / 2, centre(target)];
    } else if (clear(pair.from, sideOf(pair.kind)) && clear(pair.to, sideOf(pair.kind))) {
      // Out of the source's side, along the outer gutter, into the target's side: away from every
      // gap, so it never runs beside a forward branch or lands beside another arrowhead. Its label
      // sits on the gutter just past the source, so it is read where the route starts.
      const start = sideOf(pair.kind) === 'start';
      const edge = (s: Span) => (start ? s.vStart : s.vEnd);
      const lane = start ? startGutter : endGutter;
      route = [
        [middle(source), edge(source)],
        [middle(source), lane],
        [middle(target), lane],
        [middle(target), edge(target)],
      ];
      const towards = Math.sign(middle(target) - middle(source));
      label = [middle(source) + towards * gap * 0.6, lane];
    } else {
      // Something sits beside it, so it goes round through the gaps: a skip through the gap right of
      // its source's column, a loop through the gutter. It leaves and enters three quarters across
      // and crosses each gap a quarter-gap before its middle, so it never shares a line with a
      // forward branch, which turns on those middles, nor runs under a forward label, which sits
      // after them. A target in the first rank has no forward edge in, so its route may arrive
      // after the middle, inside the padding. Its label sits on the stretch leaving the source.
      const lane = pair.kind === 'back' ? gutter : channelRightOf(from.column);
      const leave = out - gap / 4;
      const arrive = to.rank === 0 ? into + gap / 4 : into - gap / 4;
      route = [
        [source.uEnd, quarter(source)],
        [leave, quarter(source)],
        [leave, lane],
        [arrive, lane],
        [arrive, quarter(target)],
        [target.uStart, quarter(target)],
      ];
      label = [leave, (quarter(source) + lane) / 2];
    }

    connectors.push({
      from: pair.from,
      to: pair.to,
      kind: pair.kind,
      points: route.map(([u, v]) => toXY(u, v)),
    });
    if (pair.lines.length > 0) {
      const [x, y] = toXY(...label);
      labels.push({ from: pair.from, to: pair.to, lines: pair.lines, x, y });
    }
  }
  return { connectors, labels };
}

/** Loops go round the start side of the grid (left going down), skips round the end side. */
function sideOf(kind: FlowEdgeKind): 'start' | 'end' {
  return kind === 'back' ? 'start' : 'end';
}

/**
 * The gutters, in rem, a flow needs beside its grid: one on the start side for loops, one on the
 * end side for skips and for loops that cannot go round the start. Going down they widen the grid;
 * going right they lengthen it.
 */
export function guttersOf(layout: FlowLayout): { start: number; end: number } {
  const back = layout.edges.some((edge) => edge.kind === 'back');
  const skip = layout.edges.some((edge) => edge.kind === 'skip');
  return { start: back ? FLOW_GAP_REM : 0, end: back || skip ? FLOW_GAP_REM : 0 };
}

/**
 * The width, in px, a flow's grid needs in its wide form (KF12): its columns at their least, the
 * gaps between them, the padding around the grid, and the gutters when it runs down.
 */
export function neededWidth(
  layout: FlowLayout,
  direction: FlowDiagram['direction'],
  rem: number,
): number {
  const columns = direction === 'down' ? layout.width : layout.ranks;
  const gutters = guttersOf(layout);
  const beside = direction === 'down' ? gutters.start + gutters.end : 0;
  return rem * (columns * FLOW_COLUMN_REM + (columns - 1) * FLOW_GAP_REM + FLOW_GAP_REM + beside);
}

/** The least width of a column, and the gap between ranks and columns, in rem (kata-diagram-flow.css). */
export const FLOW_COLUMN_REM = 11;
export const FLOW_GAP_REM = 3;
