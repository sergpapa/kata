import type { FlowDiagram, FlowEdge, FlowNode } from './kataDiagram.js';
import { layoutFlow } from './flowLayout.js';
import {
  captionOf,
  flag,
  isObject,
  onlyKeys,
  optionalText,
  refuse,
  text,
  type Json,
} from './kataReadKit.js';

const FEWEST_NODES = 2;
const MOST_NODES = 12;
/** More side by side than this and an 11rem box no longer fits a 1440px lesson column. */
const MOST_IN_A_RANK = 4;
const MOST_RANKS = 10;

/**
 * Reads a fence whose `kind` is `"flow"`: criteria KF2 to KF5 in docs/specs/kata-flowcharts.md.
 * Throws a `Refusal` naming the JSON path, which `readKataDiagram` turns into a reading.
 *
 * Besides each field, it checks the flow as a whole: every node reachable from the first, and a
 * layout the drawing can hold. A flow refused here is drawn by its Mermaid fallback instead, which
 * is better than a drawing with a stranded box or one too wide to read.
 */
export function readFlow(parsed: Json): FlowDiagram {
  onlyKeys(parsed, '(top level)', ['kind', 'direction', 'nodes', 'edges', 'caption']);
  const nodes = nodesOf(parsed.nodes);
  const direction = directionOf(parsed.direction);
  const edges = edgesOf(parsed.edges, nodes);
  const caption = captionOf(parsed.caption);
  reachable(nodes, edges);
  const diagram: FlowDiagram = caption
    ? { kind: 'flow', direction, nodes, edges, caption }
    : { kind: 'flow', direction, nodes, edges };
  fits(diagram);
  return diagram;
}

function directionOf(value: unknown): FlowDiagram['direction'] {
  if (value === undefined) return 'down';
  if (value !== 'down' && value !== 'right') {
    refuse('direction', `must be "down" or "right", not ${JSON.stringify(value)}`);
  }
  return value;
}

function nodesOf(value: unknown): FlowNode[] {
  if (!Array.isArray(value)) refuse('nodes', 'must be a list');
  if (value.length < FEWEST_NODES || value.length > MOST_NODES) {
    refuse('nodes', `a flow needs ${FEWEST_NODES} to ${MOST_NODES}, found ${value.length}`);
  }
  const seen = new Set<string>();
  return value.map((entry: unknown, index) => {
    const where = `nodes[${index}]`;
    if (!isObject(entry)) refuse(where, 'must be an object');
    onlyKeys(entry, where, ['id', 'label', 'question', 'highlight', 'note']);
    const id = text(entry.id, `${where}.id`);
    if (seen.has(id)) refuse(`${where}.id`, `${JSON.stringify(id)} is already used`);
    seen.add(id);
    const node: FlowNode = {
      id,
      label: text(entry.label, `${where}.label`),
      question: flag(entry.question, `${where}.question`),
      highlight: flag(entry.highlight, `${where}.highlight`),
    };
    const note = optionalText(entry.note, `${where}.note`);
    return note === undefined ? node : { ...node, note };
  });
}

function edgesOf(value: unknown, nodes: readonly FlowNode[]): FlowEdge[] {
  if (!Array.isArray(value)) refuse('edges', 'must be a list');
  if (value.length === 0) refuse('edges', 'a flow needs at least one edge');
  const ids = nodes.map((node) => node.id);
  const node = (raw: unknown, where: string): string => {
    const id = text(raw, where);
    if (!ids.includes(id)) refuse(where, `${JSON.stringify(id)} is not a node (${ids.join(', ')})`);
    return id;
  };

  /** The first edge written with each from, to and label, by index, to name in a refusal. */
  const first = new Map<string, number>();
  return value.map((entry: unknown, index) => {
    const where = `edges[${index}]`;
    if (!isObject(entry)) refuse(where, 'must be an object');
    onlyKeys(entry, where, ['from', 'to', 'label']);
    const from = node(entry.from, `${where}.from`);
    const to = node(entry.to, `${where}.to`);
    const label = optionalText(entry.label, `${where}.label`);
    if (from === to) refuse(where, `a node cannot lead to itself (${JSON.stringify(from)})`);

    const key = JSON.stringify([from, to, label ?? null]);
    const earlier = first.get(key);
    if (earlier !== undefined) {
      const as = label === undefined ? '' : ` as ${JSON.stringify(label)}`;
      refuse(
        where,
        `${JSON.stringify(from)} already leads to ${JSON.stringify(to)}${as} (edges[${earlier}])`,
      );
    }
    first.set(key, index);
    return label === undefined ? { from, to } : { from, to, label };
  });
}

/** Refuses the nodes the first node cannot reach, naming each in the order they are listed. */
function reachable(nodes: readonly FlowNode[], edges: readonly FlowEdge[]): void {
  const start = nodes[0]!.id;
  const reached = new Set([start]);
  const waiting = [start];
  while (waiting.length > 0) {
    const at = waiting.pop()!;
    for (const edge of edges) {
      if (edge.from === at && !reached.has(edge.to)) {
        reached.add(edge.to);
        waiting.push(edge.to);
      }
    }
  }
  const stranded = nodes.filter((entry) => !reached.has(entry.id)).map((entry) => entry.id);
  if (stranded.length > 0) {
    refuse('nodes', `not reachable from ${JSON.stringify(start)}: ${stranded.join(', ')}`);
  }
}

/** Refuses a flow whose layout (KF6, KF7) is longer or wider than the drawing can hold. */
function fits(diagram: FlowDiagram): void {
  const layout = layoutFlow(diagram);
  if (layout.ranks > MOST_RANKS) {
    refuse('nodes', `the flow needs ${layout.ranks} ranks; a flow holds at most ${MOST_RANKS}`);
  }
  const perRank = new Map<number, number>();
  for (const cell of layout.cells.values()) {
    perRank.set(cell.rank, (perRank.get(cell.rank) ?? 0) + 1);
  }
  for (const [rank, count] of [...perRank].sort(([a], [b]) => a - b)) {
    if (count > MOST_IN_A_RANK) {
      refuse(
        'nodes',
        `rank ${rank} would hold ${count} nodes; a flow holds at most ${MOST_IN_A_RANK} in one rank`,
      );
    }
  }
}
