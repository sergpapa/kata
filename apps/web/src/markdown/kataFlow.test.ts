import { describe, expect, it } from 'vitest';
import { readKataDiagram } from './kataDiagram.js';

/**
 * Criteria KF1 to KF5 in docs/specs/kata-flowcharts.md: what a flow fence may say, and what the
 * reader answers when it says something else. As for sequences, every refusal is a diagram that
 * would otherwise be drawn with a step missing or a branch pointing nowhere.
 */

const VALID = {
  kind: 'flow',
  nodes: [
    { id: 'A', label: 'You type node --version and press Enter' },
    { id: 'B', label: 'The shell reads its list of folders, called PATH' },
    { id: 'C', label: 'Is a program named node in one of those folders?', question: true },
    {
      id: 'D',
      label: 'The shell starts that program',
      highlight: true,
      note: 'Only a program on PATH is found by name.',
    },
    { id: 'E', label: 'Node.js prints its version number and stops' },
    { id: 'F', label: 'The shell reports that node is not recognised' },
  ],
  edges: [
    { from: 'A', to: 'B' },
    { from: 'B', to: 'C' },
    { from: 'C', to: 'D', label: 'Yes' },
    { from: 'D', to: 'E' },
    { from: 'C', to: 'F', label: 'No' },
  ],
  caption: { lead: 'One question decides it.', text: 'The shell looks only in PATH.' },
};

type Flow = typeof VALID & Record<string, unknown>;

/** VALID with one change, made by `edit` on a deep copy. */
function variant(edit: (diagram: Flow) => void): string {
  const copy = structuredClone(VALID) as Flow;
  edit(copy);
  return JSON.stringify(copy);
}

function refusal(source: string): string {
  const reading = readKataDiagram(source);
  if (reading.ok) throw new Error('expected a refusal, but the fence was accepted');
  return reading.reason;
}

/** A chain of `count` nodes, N0 → N1 → …, as a flow fence. */
function chain(count: number): Flow {
  const nodes = Array.from({ length: count }, (_, i) => ({ id: `N${i}`, label: `Step ${i}` }));
  const edges = nodes.slice(1).map((node, i) => ({ from: `N${i}`, to: node.id }));
  return { kind: 'flow', nodes, edges } as unknown as Flow;
}

describe('a valid flow (KF1, KF2)', () => {
  it('reads every node and edge, with flags defaulted and the direction down', () => {
    const reading = readKataDiagram(JSON.stringify(VALID));
    if (!reading.ok) throw new Error(reading.reason);
    const diagram = reading.diagram;
    if (diagram.kind !== 'flow') throw new Error(`read as ${diagram.kind}`);

    expect(diagram.direction).toBe('down');
    expect(diagram.nodes[0]).toEqual({
      id: 'A',
      label: 'You type node --version and press Enter',
      question: false,
      highlight: false,
    });
    expect(diagram.nodes[2]).toMatchObject({ id: 'C', question: true, highlight: false });
    expect(diagram.nodes[3]).toMatchObject({
      id: 'D',
      highlight: true,
      note: 'Only a program on PATH is found by name.',
    });
    expect(diagram.edges).toEqual([
      { from: 'A', to: 'B' },
      { from: 'B', to: 'C' },
      { from: 'C', to: 'D', label: 'Yes' },
      { from: 'D', to: 'E' },
      { from: 'C', to: 'F', label: 'No' },
    ]);
    expect(diagram.caption).toEqual(VALID.caption);
  });

  it('reads direction "right"', () => {
    const reading = readKataDiagram(variant((d) => (d.direction = 'right')));
    expect(reading.ok && reading.diagram.kind === 'flow' && reading.diagram.direction).toBe(
      'right',
    );
  });

  it('still reads a sequence as a sequence (KD1 to KD4 unchanged)', () => {
    const reading = readKataDiagram(
      JSON.stringify({
        kind: 'sequence',
        participants: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' },
        ],
        steps: [{ from: 'a', to: 'b', say: 'Hello' }],
      }),
    );
    expect(reading.ok && reading.diagram.kind).toBe('sequence');
  });
});

describe('the kind (KF1)', () => {
  it('refuses a kind it does not know, naming both known kinds and the one found', () => {
    const reason = refusal(variant((d) => (d.kind = 'pie')));
    expect(reason).toMatch(/^kind: /);
    expect(reason).toContain('"sequence"');
    expect(reason).toContain('"flow"');
    expect(reason).toContain('"pie"');
  });

  it.each([
    ['absent', (d: Flow) => delete (d as Partial<Flow>).kind, 'null'],
    ['not text', (d: Flow) => ((d as Record<string, unknown>).kind = 7), '7'],
  ])('refuses a kind that is %s, naming what it found', (_, edit, found) => {
    const reason = refusal(variant(edit));
    expect(reason).toMatch(/^kind: /);
    expect(reason).toContain(found);
  });

  it('refuses a flow that carries a sequence key, naming the key', () => {
    expect(refusal(variant((d) => (d.steps = [])))).toMatch(/^\(top level\): unknown key "steps"/);
  });
});

describe('nodes (KF2)', () => {
  it('refuses fewer than two', () => {
    expect(
      refusal(
        variant((d) => {
          d.nodes.splice(1);
          d.edges = [];
        }),
      ),
    ).toBe('nodes: a flow needs 2 to 12, found 1');
  });

  it('refuses more than twelve', () => {
    expect(refusal(JSON.stringify(chain(13)))).toBe('nodes: a flow needs 2 to 12, found 13');
  });

  it('counts twelve nodes as allowed, so a twelve-node chain is refused only for its ranks', () => {
    expect(refusal(JSON.stringify(chain(12)))).toBe(
      'nodes: the flow needs 12 ranks; a flow holds at most 10',
    );
  });

  it('refuses a repeated id, naming where', () => {
    expect(refusal(variant((d) => (d.nodes[4]!.id = 'A')))).toBe(
      'nodes[4].id: "A" is already used',
    );
  });

  it.each([
    ['an empty id', (d: Flow) => (d.nodes[1]!.id = ''), 'nodes[1].id: must be non-empty text'],
    [
      'an empty label',
      (d: Flow) => (d.nodes[1]!.label = ' '),
      'nodes[1].label: must be non-empty text',
    ],
    [
      'an empty note',
      (d: Flow) => (d.nodes[3]!.note = ''),
      'nodes[3].note: must be non-empty text',
    ],
    [
      'a question that is not a boolean',
      (d: Flow) => ((d.nodes[2] as Record<string, unknown>).question = 'yes'),
      'nodes[2].question: must be true or false, not "yes"',
    ],
    [
      'a highlight that is not a boolean',
      (d: Flow) => ((d.nodes[3] as Record<string, unknown>).highlight = 1),
      'nodes[3].highlight: must be true or false, not 1',
    ],
  ])('refuses %s', (_, edit, reason) => {
    expect(refusal(variant(edit))).toBe(reason);
  });

  it('refuses a key it does not know, so a typo is never silently ignored', () => {
    expect(refusal(variant((d) => ((d.nodes[0] as Record<string, unknown>).labl = 'x')))).toMatch(
      /^nodes\[0\]: unknown key "labl"/,
    );
  });

  it('refuses nodes that are not a list', () => {
    expect(refusal(variant((d) => ((d as Record<string, unknown>).nodes = {})))).toBe(
      'nodes: must be a list',
    );
  });
});

describe('edges (KF3)', () => {
  it('refuses a flow with no edges', () => {
    expect(refusal(variant((d) => (d.edges = [])))).toBe('edges: a flow needs at least one edge');
  });

  it('refuses an edge to a node that does not exist, naming the nodes', () => {
    expect(refusal(variant((d) => (d.edges[3]!.to = 'Z')))).toBe(
      'edges[3].to: "Z" is not a node (A, B, C, D, E, F)',
    );
  });

  it('refuses an edge from a node that does not exist', () => {
    expect(refusal(variant((d) => (d.edges[0]!.from = 'Q')))).toMatch(/^edges\[0\]\.from: "Q"/);
  });

  it('refuses an edge from a node to itself', () => {
    expect(
      refusal(variant((d) => d.edges.push({ from: 'E', to: 'E' } as (typeof d.edges)[number]))),
    ).toBe('edges[5]: a node cannot lead to itself ("E")');
  });

  it('refuses a second edge with the same from, to and label', () => {
    expect(
      refusal(
        variant((d) => d.edges.push({ from: 'C', to: 'D', label: 'Yes' } as (typeof d.edges)[0])),
      ),
    ).toBe('edges[5]: "C" already leads to "D" as "Yes" (edges[2])');
  });

  it('refuses a second unlabelled edge between the same nodes', () => {
    expect(
      refusal(variant((d) => d.edges.push({ from: 'A', to: 'B' } as (typeof d.edges)[0]))),
    ).toBe('edges[5]: "A" already leads to "B" (edges[0])');
  });

  it('accepts two edges between the same nodes with different labels', () => {
    const reading = readKataDiagram(
      variant((d) => d.edges.push({ from: 'C', to: 'D', label: 'Maybe' } as (typeof d.edges)[0])),
    );
    expect(reading.ok && reading.diagram.kind === 'flow' && reading.diagram.edges).toHaveLength(6);
  });

  it('accepts a pair of edges in opposite directions, one of which closes a loop', () => {
    const reading = readKataDiagram(
      variant((d) => d.edges.push({ from: 'B', to: 'A', label: 'Back' } as (typeof d.edges)[0])),
    );
    expect(reading.ok).toBe(true);
  });

  it.each(['', '   '])('refuses an edge label of %j', (label) => {
    expect(refusal(variant((d) => (d.edges[2]!.label = label)))).toBe(
      'edges[2].label: must be non-empty text',
    );
  });

  it('refuses an edge key it does not know', () => {
    expect(
      refusal(variant((d) => ((d.edges[0] as Record<string, unknown>).style = 'dotted'))),
    ).toMatch(/^edges\[0\]: unknown key "style"/);
  });

  it('refuses nodes the first node cannot reach, naming each', () => {
    const reason = refusal(
      variant((d) => {
        d.edges = d.edges.filter((edge) => edge.to !== 'F' && edge.from !== 'D');
      }),
    );
    expect(reason).toBe('nodes: not reachable from "A": E, F');
  });

  it('accepts an edge back to an earlier node, which closes a loop', () => {
    const reading = readKataDiagram(
      variant((d) => d.edges.push({ from: 'E', to: 'B', label: 'Again' } as (typeof d.edges)[0])),
    );
    expect(reading.ok).toBe(true);
  });
});

describe('direction and caption (KF4)', () => {
  it('refuses a direction other than down or right', () => {
    expect(refusal(variant((d) => (d.direction = 'up')))).toBe(
      'direction: must be "down" or "right", not "up"',
    );
  });

  it('refuses a caption without its lead', () => {
    expect(refusal(variant((d) => delete (d.caption as Partial<typeof d.caption>).lead))).toBe(
      'caption.lead: must be non-empty text',
    );
  });
});

describe('the limits of the layout (KF5)', () => {
  it('refuses a rank that would hold more than four nodes, naming the rank', () => {
    const fan = {
      kind: 'flow',
      nodes: [
        { id: 'R', label: 'Root' },
        ...['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, label: id })),
      ],
      edges: ['a', 'b', 'c', 'd', 'e'].map((to) => ({ from: 'R', to })),
    };
    expect(refusal(JSON.stringify(fan))).toBe(
      'nodes: rank 1 would hold 5 nodes; a flow holds at most 4 in one rank',
    );
  });

  it('accepts four in a rank and ten ranks', () => {
    expect(readKataDiagram(JSON.stringify(chain(10))).ok).toBe(true);
    const fan = {
      kind: 'flow',
      nodes: [{ id: 'R', label: 'Root' }, ...['a', 'b', 'c', 'd'].map((id) => ({ id, label: id }))],
      edges: ['a', 'b', 'c', 'd'].map((to) => ({ from: 'R', to })),
    };
    expect(readKataDiagram(JSON.stringify(fan)).ok).toBe(true);
  });

  it('refuses a flow that needs more than ten ranks', () => {
    expect(refusal(JSON.stringify(chain(11)))).toBe(
      'nodes: the flow needs 11 ranks; a flow holds at most 10',
    );
  });
});
