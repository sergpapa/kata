import { describe, expect, it } from 'vitest';
import type { FlowDiagram } from './kataDiagram.js';
import { gridCell, layoutFlow } from './flowLayout.js';

/**
 * Criteria KF6 to KF9 in docs/specs/kata-flowcharts.md: where each node of a flow goes, and what
 * kind each edge is. The layout is a pure function so that it can be checked here, without a
 * browser; the screenshot gate checks the drawing built on it.
 *
 * Most cases are the shapes of the lessons this kind was built for, with their nodes listed main
 * path first, as an author would list them.
 */

/** A flow from node ids (labels are the ids) and [from, to, label?] edges. */
function flow(
  nodes: string[],
  edges: [string, string, string?][],
  direction: 'down' | 'right' = 'down',
): FlowDiagram {
  return {
    kind: 'flow',
    direction,
    nodes: nodes.map((id) => ({ id, label: id, question: false, highlight: false })),
    edges: edges.map(([from, to, label]) => (label ? { from, to, label } : { from, to })),
  };
}

/** Every node's [rank, column], keyed by id, for one readable comparison. */
function cellsOf(diagram: FlowDiagram): Record<string, [number, number]> {
  const layout = layoutFlow(diagram);
  return Object.fromEntries(
    diagram.nodes.map((node) => {
      const cell = layout.cells.get(node.id);
      if (!cell) throw new Error(`no cell for ${node.id}`);
      return [node.id, [cell.rank, cell.column]];
    }),
  );
}

function kindsOf(diagram: FlowDiagram): string[] {
  return layoutFlow(diagram).edges.map((edge) => `${edge.from}${edge.to}:${edge.kind}`);
}

// M001 Lesson 1: one question, one exit.
const PATH_LOOKUP = flow(
  ['A', 'B', 'C', 'D', 'E', 'F'],
  [
    ['A', 'B'],
    ['B', 'C'],
    ['C', 'D', 'Yes'],
    ['D', 'E'],
    ['C', 'F', 'No'],
  ],
);

// M001 Lesson 2: three questions, each with an exit; Mermaid writes each "No" first.
const THREE_FAILURES = flow(
  ['A', 'B', 'D', 'F', 'H', 'C', 'E', 'G'],
  [
    ['A', 'B'],
    ['B', 'C', 'No'],
    ['B', 'D', 'Yes'],
    ['D', 'E', 'No'],
    ['D', 'F', 'Yes'],
    ['F', 'G', 'No'],
    ['F', 'H', 'Yes'],
  ],
);

// QA Lesson 5: a loop back to "take the next fault build".
const GRADING_LOOP = flow(
  ['A', 'B', 'D', 'E', 'F', 'H', 'I', 'C', 'G'],
  [
    ['A', 'B'],
    ['B', 'C', 'No'],
    ['B', 'D', 'Yes'],
    ['D', 'E'],
    ['E', 'F', 'Yes'],
    ['E', 'G', 'No'],
    ['F', 'H'],
    ['G', 'H'],
    ['H', 'D', 'Yes'],
    ['H', 'I', 'No'],
  ],
);

// HTTP Lesson 6: two exits that rejoin at the end, one of them two ranks away.
const HANDLER = flow(
  ['A', 'B', 'D', 'F', 'G', 'E', 'C'],
  [
    ['A', 'B'],
    ['B', 'C', 'No'],
    ['B', 'D', 'Yes'],
    ['D', 'E', 'No'],
    ['D', 'F', 'Yes'],
    ['E', 'G'],
    ['F', 'G'],
    ['C', 'G'],
  ],
);

// M002 Lesson 4: one program, three outputs, each with a destination, left to right.
const OUTPUTS = flow(
  ['P', 'O', 'E', 'X', 'O2', 'E2', 'X2'],
  [
    ['P', 'O'],
    ['P', 'E'],
    ['P', 'X'],
    ['O', 'O2'],
    ['E', 'E2'],
    ['X', 'X2'],
  ],
  'right',
);

describe('ranks (KF6)', () => {
  it('puts each node one rank below its furthest parent', () => {
    expect(cellsOf(PATH_LOOKUP)).toMatchObject({
      A: [0, expect.any(Number)],
      B: [1, expect.any(Number)],
      C: [2, expect.any(Number)],
      D: [3, expect.any(Number)],
      F: [3, expect.any(Number)],
      E: [4, expect.any(Number)],
    });
  });

  it('ranks a node where two paths meet by the longer one', () => {
    const cells = cellsOf(HANDLER);
    expect(cells.G![0]).toBe(4);
    expect(cells.C![0]).toBe(2);
  });

  it('ignores the edge that closes a loop when ranking', () => {
    const cells = cellsOf(GRADING_LOOP);
    expect(Object.fromEntries(Object.entries(cells).map(([id, [rank]]) => [id, rank]))).toEqual({
      A: 0,
      B: 1,
      C: 2,
      D: 2,
      E: 3,
      F: 4,
      G: 4,
      H: 5,
      I: 6,
    });
  });

  it('decides which edge closes a loop by the order the edges are written', () => {
    const writtenBFirst = flow(
      ['A', 'B', 'C'],
      [
        ['A', 'B'],
        ['A', 'C'],
        ['B', 'C'],
        ['C', 'B'],
      ],
    );
    const writtenCFirst = flow(
      ['A', 'B', 'C'],
      [
        ['A', 'C'],
        ['A', 'B'],
        ['B', 'C'],
        ['C', 'B'],
      ],
    );

    expect(kindsOf(writtenBFirst)).toContain('CB:back');
    expect(kindsOf(writtenCFirst)).toContain('BC:back');
    expect(cellsOf(writtenCFirst).B![0]).toBe(2);
  });

  it('counts the ranks and the widest rank', () => {
    const layout = layoutFlow(GRADING_LOOP);
    expect(layout.ranks).toBe(7);
    expect(layout.width).toBe(2);
    expect(layoutFlow(OUTPUTS)).toMatchObject({ ranks: 3, width: 3 });
  });
});

describe('columns (KF7)', () => {
  it('keeps the main path in its parent’s column and sends the exit beside it', () => {
    expect(cellsOf(PATH_LOOKUP)).toEqual({
      A: [0, 0],
      B: [1, 0],
      C: [2, 0],
      D: [3, 0],
      E: [4, 0],
      F: [3, 1],
    });
  });

  it('follows the order of nodes, not the order Mermaid wrote the edges in', () => {
    expect(cellsOf(THREE_FAILURES)).toEqual({
      A: [0, 0],
      B: [1, 0],
      D: [2, 0],
      F: [3, 0],
      H: [4, 0],
      C: [2, 1],
      E: [3, 1],
      G: [4, 1],
    });
  });

  it('gives a meeting point the column of its first-listed parent', () => {
    expect(cellsOf(HANDLER)).toEqual({
      A: [0, 0],
      B: [1, 0],
      D: [2, 0],
      F: [3, 0],
      G: [4, 0],
      E: [3, 1],
      C: [2, 1],
    });
  });

  it('lines each branch of a tree up under its own parent', () => {
    expect(cellsOf(OUTPUTS)).toEqual({
      P: [0, 0],
      O: [1, 0],
      E: [1, 1],
      X: [1, 2],
      O2: [2, 0],
      E2: [2, 1],
      X2: [2, 2],
    });
  });

  it('takes the lowest free column when the parent’s is already taken', () => {
    const diagram = flow(
      ['A', 'B', 'C', 'D'],
      [
        ['A', 'B'],
        ['A', 'C'],
        ['C', 'D'],
        ['B', 'D'],
      ],
    );
    // B takes column 0 under A; C finds A's column taken and goes to 1.
    expect(cellsOf(diagram)).toMatchObject({ B: [1, 0], C: [1, 1] });
  });

  it('means the lowest free column, not the one next to the parent', () => {
    // R's children fill columns 0 to 2. X keeps c's column 2; Y, also c's, finds 2 taken and must
    // go to 0, the lowest free one, not to 3 beside its parent.
    const diagram = flow(
      ['R', 'a', 'b', 'c', 'X', 'Y'],
      [
        ['R', 'a'],
        ['R', 'b'],
        ['R', 'c'],
        ['c', 'X'],
        ['c', 'Y'],
      ],
    );
    expect(cellsOf(diagram)).toMatchObject({ c: [1, 2], X: [2, 2], Y: [2, 0] });
  });

  it('places a loop’s target by its forward parent, never by the edge that loops back', () => {
    expect(cellsOf(GRADING_LOOP)).toEqual({
      A: [0, 0],
      B: [1, 0],
      D: [2, 0],
      E: [3, 0],
      F: [4, 0],
      H: [5, 0],
      I: [6, 0],
      C: [2, 1],
      G: [4, 1],
    });
  });

  it('gives the same layout every time for the same flow', () => {
    expect(layoutFlow(GRADING_LOOP)).toEqual(layoutFlow(structuredClone(GRADING_LOOP)));
  });
});

describe('direction (KF8)', () => {
  it('makes ranks rows going down', () => {
    expect(gridCell({ rank: 2, column: 1 }, 'down')).toEqual({ row: 3, column: 2 });
  });

  it('makes ranks columns going right', () => {
    expect(gridCell({ rank: 2, column: 1 }, 'right')).toEqual({ row: 2, column: 3 });
  });
});

describe('edge kinds (KF9)', () => {
  it('calls an edge to the next rank next', () => {
    expect(kindsOf(PATH_LOOKUP)).toEqual(['AB:next', 'BC:next', 'CD:next', 'DE:next', 'CF:next']);
  });

  it('calls an edge that skips a rank skip', () => {
    expect(kindsOf(HANDLER)).toContain('CG:skip');
    expect(kindsOf(HANDLER)).toContain('EG:next');
  });

  it('calls the edge that closes a loop back, and keeps every edge in written order', () => {
    const kinds = kindsOf(GRADING_LOOP);
    expect(kinds).toHaveLength(10);
    expect(kinds[8]).toBe('HD:back');
    expect(kinds.filter((kind) => kind.endsWith(':back'))).toEqual(['HD:back']);
  });

  it('keeps each edge’s label', () => {
    const edge = layoutFlow(GRADING_LOOP).edges[8]!;
    expect(edge).toEqual({ from: 'H', to: 'D', label: 'Yes', kind: 'back' });
  });
});
