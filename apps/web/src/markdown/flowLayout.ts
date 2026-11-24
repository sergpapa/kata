import type { FlowDiagram } from './kataDiagram.js';

/**
 * Where each node of a flow goes: criteria KF6 to KF9 in docs/specs/kata-flowcharts.md, ADR 0027.
 *
 * Pure and deterministic, so the reader can refuse a flow too big to draw and the tests can check
 * placement without a browser. The rules are deliberately few: an author steers the picture only by
 * the order of `nodes` (which node keeps its parent's column) and by `direction`.
 */

export interface FlowCell {
  /** Distance from the first node along the longest path, ignoring edges that close a loop. */
  readonly rank: number;
  readonly column: number;
}

/** `next` joins adjacent ranks, `skip` passes over one or more, `back` closes a loop. */
export type FlowEdgeKind = 'next' | 'skip' | 'back';

export interface LaidEdge {
  readonly from: string;
  readonly to: string;
  readonly label?: string;
  readonly kind: FlowEdgeKind;
}

export interface FlowLayout {
  /** How many ranks the flow spans. */
  readonly ranks: number;
  /** How many columns its grid needs: one more than the highest column any node takes. */
  readonly width: number;
  readonly cells: ReadonlyMap<string, FlowCell>;
  /** Every edge, in the order written, with its kind. */
  readonly edges: readonly LaidEdge[];
}

/**
 * Ranks, columns and edge kinds for a flow (KF6 to KF9). Takes only nodes and edges so the reader
 * can call it on a flow it has checked but not yet finished building.
 */
export function layoutFlow(diagram: Pick<FlowDiagram, 'nodes' | 'edges'>): FlowLayout {
  const ids = diagram.nodes.map((node) => node.id);
  const back = backEdges(ids, diagram.edges);
  const forward = diagram.edges.filter((_, index) => !back.has(index));

  const rank = ranksOf(ids, forward);
  const order = new Map(ids.map((id, index) => [id, index]));
  const cells = new Map<string, FlowCell>();
  const highest = Math.max(...rank.values());

  for (let at = 0; at <= highest; at += 1) {
    const taken = new Set<number>();
    for (const id of ids.filter((candidate) => rank.get(candidate) === at)) {
      const parent = forward
        .filter((edge) => edge.to === id)
        .map((edge) => edge.from)
        .sort((a, b) => order.get(a)! - order.get(b)!)[0];
      const wanted = parent === undefined ? undefined : cells.get(parent)?.column;
      let column = 0;
      while (taken.has(column)) column += 1;
      if (wanted !== undefined && !taken.has(wanted)) column = wanted;
      taken.add(column);
      cells.set(id, { rank: at, column });
    }
  }

  const edges = diagram.edges.map((edge, index): LaidEdge => {
    const kind: FlowEdgeKind = back.has(index)
      ? 'back'
      : rank.get(edge.to)! - rank.get(edge.from)! === 1
        ? 'next'
        : 'skip';
    return edge.label === undefined
      ? { from: edge.from, to: edge.to, kind }
      : { from: edge.from, to: edge.to, label: edge.label, kind };
  });

  const width = Math.max(...[...cells.values()].map((cell) => cell.column)) + 1;
  return { ranks: highest + 1, width, cells, edges };
}

/** Turns a cell into 1-based CSS grid lines: ranks are rows going down, columns going right. */
export function gridCell(
  cell: FlowCell,
  direction: FlowDiagram['direction'],
): { row: number; column: number } {
  return direction === 'down'
    ? { row: cell.rank + 1, column: cell.column + 1 }
    : { row: cell.column + 1, column: cell.rank + 1 };
}

/**
 * The indexes of the edges that close a loop (KF6): a depth-first walk from the first node, taking
 * each node's edges in the order written, marks every edge into a node still on the walk's path.
 * Nodes the walk cannot reach start walks of their own, in `nodes` order, so the result is defined
 * even for a flow the reader would refuse.
 */
function backEdges(ids: readonly string[], edges: FlowDiagram['edges']): Set<number> {
  const back = new Set<number>();
  const state = new Map<string, 'open' | 'done'>();
  const visit = (id: string): void => {
    state.set(id, 'open');
    edges.forEach((edge, index) => {
      if (edge.from !== id) return;
      const seen = state.get(edge.to);
      if (seen === 'open') back.add(index);
      else if (seen === undefined) visit(edge.to);
    });
    state.set(id, 'done');
  };
  for (const id of ids) if (!state.has(id)) visit(id);
  return back;
}

/** Longest-path ranks over the forward edges, which form no loop once back edges are removed. */
function ranksOf(ids: readonly string[], forward: FlowDiagram['edges']): Map<string, number> {
  const rank = new Map<string, number>();
  const rankOf = (id: string): number => {
    const known = rank.get(id);
    if (known !== undefined) return known;
    const parents = forward.filter((edge) => edge.to === id).map((edge) => rankOf(edge.from));
    const value = parents.length === 0 ? 0 : Math.max(...parents) + 1;
    rank.set(id, value);
    return value;
  };
  for (const id of ids) rankOf(id);
  return rank;
}
