import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, within } from '@testing-library/react';
import { fence, lesson, md, stubMatchMedia, SVG } from '../testkit/kataDiagramFixture.js';

/**
 * Criteria KF10 to KF15 in docs/specs/kata-flowcharts.md, through the lesson renderer as a black
 * box. jsdom cannot measure, so every flow here is in its narrow form (KF13); the wide form, its
 * grid and its connectors are checked in Chromium by tools/screenshots.mjs (KF16).
 *
 * Mermaid is mocked, and is a witness as in KataDiagram.test.tsx: a flow that draws must never have
 * asked Mermaid for anything.
 */

const mermaid = vi.hoisted(() => ({ initialize: vi.fn(), parse: vi.fn(), render: vi.fn() }));
vi.mock('mermaid', () => ({ default: mermaid }));

beforeEach(() => {
  stubMatchMedia();
  mermaid.parse.mockResolvedValue(true);
  mermaid.render.mockResolvedValue({ svg: SVG });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const FLOW = {
  kind: 'flow',
  nodes: [
    { id: 'A', label: 'You type node --version' },
    { id: 'B', label: 'The shell reads PATH' },
    { id: 'C', label: 'Is node in one of those folders?', question: true },
    {
      id: 'D',
      label: 'The shell starts node',
      highlight: true,
      note: 'Only a program on PATH is found by name.',
    },
    { id: 'E', label: 'Node.js prints its version' },
    { id: 'F', label: 'The shell reports node is not recognised' },
  ],
  edges: [
    { from: 'A', to: 'B' },
    { from: 'B', to: 'C' },
    { from: 'C', to: 'D', label: 'Yes' },
    { from: 'D', to: 'E' },
    { from: 'C', to: 'F', label: 'No' },
    { from: 'E', to: 'B', label: 'Try again' },
  ],
  caption: { lead: 'PATH decides it.', text: 'The shell looks nowhere else.' },
};

const SOURCE = JSON.stringify(FLOW, null, 2);
const MERMAID_FLOW =
  'flowchart TD\n    A["You type node --version"] --> B["The shell reads PATH"]\n';
const IN_WORDS = 'In words: the shell looks for node in PATH and starts it if it is there.';

function flowRegion(container: HTMLElement): HTMLElement {
  const region = within(container).getByRole('region', { name: /^Diagram 1: Flowchart/ });
  expect(region.querySelector('iframe')).toBeNull();
  return region;
}

/** The node items, in document order. */
function nodesOf(region: HTMLElement): HTMLElement[] {
  const list = within(region).getByRole('list');
  expect(list.tagName).toBe('OL');
  return within(list).getAllByRole('listitem');
}

describe('a flow is drawn from the page’s own elements (KF10)', () => {
  it('puts every label, the note and the caption into the document as text', () => {
    const region = flowRegion(lesson(fence('kata-diagram', SOURCE)));
    const text = region.textContent ?? '';

    for (const node of FLOW.nodes) expect(text).toContain(node.label);
    expect(text).toContain('Only a program on PATH is found by name.');
    expect(text).toContain('PATH decides it.');
    expect(text).toContain('The shell looks nowhere else.');
  });

  it('lists the nodes in the authored order, numbered from 1', () => {
    const items = nodesOf(flowRegion(lesson(fence('kata-diagram', SOURCE))));

    expect(items).toHaveLength(6);
    items.forEach((item, index) => {
      expect(item.textContent).toMatch(new RegExp(`^Step ${index + 1}: `));
      expect(item.textContent).toContain(FLOW.nodes[index]!.label);
    });
  });

  it('says "Question" on a question, and nowhere else', () => {
    const items = nodesOf(flowRegion(lesson(fence('kata-diagram', SOURCE))));

    expect(items[2]!.querySelector('.kf-question')?.textContent).toBe('Question');
    expect(items[2]!.hasAttribute('data-question')).toBe(true);
    for (const index of [0, 1, 3, 4, 5]) {
      expect(items[index]!.textContent).not.toContain('Question');
      expect(items[index]!.hasAttribute('data-question')).toBe(false);
    }
  });

  it('says "Key step" on the highlighted node and shows its note there', () => {
    const items = nodesOf(flowRegion(lesson(fence('kata-diagram', SOURCE))));

    expect(items[3]!.querySelector('.kf-key')?.textContent).toBe('Key step');
    expect(items[3]!.querySelector('.kf-note')?.textContent).toBe(
      'Only a program on PATH is found by name.',
    );
    expect(items[3]!.querySelector('.kf-label')?.textContent).toBe('The shell starts node');
    expect(items[3]!.hasAttribute('data-highlight')).toBe(true);
    expect(items.filter((item) => (item.textContent ?? '').includes('Key step'))).toHaveLength(1);
  });

  it('shows markup in a label, a note and an edge label as the characters typed', () => {
    const hostile = structuredClone(FLOW);
    hostile.nodes[0]!.label = '<img src=x onerror="alert(1)">';
    hostile.nodes[3]!.note = '<b>bold</b>';
    hostile.edges[2]!.label = '<script>alert(2)</script>';
    const region = flowRegion(lesson(fence('kata-diagram', JSON.stringify(hostile))));

    expect(region.querySelector('img, b, script')).toBeNull();
    expect(region.textContent).toContain('<img src=x onerror="alert(1)">');
    expect(region.textContent).toContain('<b>bold</b>');
    expect(region.textContent).toContain('<script>alert(2)</script> → step 4');
  });

  it('shows the caption under the diagram with its lead in bold', () => {
    const region = flowRegion(lesson(fence('kata-diagram', SOURCE)));
    const caption = region.querySelector('figcaption');

    expect(caption?.textContent).toContain('The shell looks nowhere else.');
    expect(caption?.querySelector('strong')?.textContent).toBe('PATH decides it.');
  });
});

describe('each node says where the flow goes next (KF11)', () => {
  it('names each edge’s step, labelled or not, a loop back, and the ends', () => {
    const items = nodesOf(flowRegion(lesson(fence('kata-diagram', SOURCE))));
    const goes = items.map((item) => item.querySelector('.kf-goes')?.textContent ?? '');

    expect(goes[0]).toBe('→ step 2');
    expect(goes[1]).toBe('→ step 3');
    expect(goes[2]).toContain('Yes → step 4');
    expect(goes[2]).toContain('No → step 6');
    expect(goes[2]!.indexOf('Yes')).toBeLessThan(goes[2]!.indexOf('No'));
    expect(goes[4]).toBe('Try again → back to step 2');
    expect(goes[5]).toBe('End');
  });

  it('ends each node’s text with where it goes', () => {
    const items = nodesOf(flowRegion(lesson(fence('kata-diagram', SOURCE))));

    for (const item of items) {
      const goes = item.querySelector('.kf-goes')?.textContent ?? '';
      expect(goes).not.toBe('');
      expect((item.textContent ?? '').trimEnd().endsWith(goes.trimEnd())).toBe(true);
    }
  });

  it('lists both labels when two edges lead to the same step', () => {
    const twoReasons = structuredClone(FLOW);
    twoReasons.edges.push({ from: 'C', to: 'D', label: 'Maybe' });
    const items = nodesOf(flowRegion(lesson(fence('kata-diagram', JSON.stringify(twoReasons)))));
    const goes = items[2]!.querySelector('.kf-goes')?.textContent ?? '';

    expect(goes).toContain('Yes → step 4');
    expect(goes).toContain('Maybe → step 4');
  });
});

describe('before it is measured, a flow is in its narrow form (KF13)', () => {
  it('marks the layout narrow and draws no connectors', () => {
    const region = flowRegion(lesson(fence('kata-diagram', SOURCE)));
    const drawn = region.closest('.kata-diagram') ?? region;

    expect(drawn.getAttribute('data-layout')).toBe('narrow');
    expect(region.querySelectorAll('.kf-connector')).toHaveLength(0);
  });
});

describe('its place in the lesson (KF15)', () => {
  it('is described by the "In words:" paragraph after its pair and never asks Mermaid', () => {
    const container = lesson(
      md(fence('kata-diagram', SOURCE), fence('mermaid', MERMAID_FLOW), IN_WORDS),
    );
    const region = flowRegion(container);
    const described = document.getElementById(region.getAttribute('aria-describedby') ?? '');

    expect(described?.textContent).toBe(IN_WORDS);
    expect(mermaid.parse).not.toHaveBeenCalled();
    expect(mermaid.render).not.toHaveBeenCalled();
  });

  it('keeps its source behind a closed "Show diagram source" disclosure', () => {
    const container = lesson(fence('kata-diagram', SOURCE));
    const summary = within(container).getByText('Show diagram source');
    const details = summary.closest('details');

    expect(details?.open).toBe(false);
    expect(details?.querySelector('pre')?.textContent).toBe(SOURCE + '\n');
  });

  it('falls back to Mermaid when the flow is too wide to lay out (KF5), saying why', async () => {
    const tooWide = {
      kind: 'flow',
      nodes: [{ id: 'R', label: 'Root' }, ...'abcde'.split('').map((id) => ({ id, label: id }))],
      edges: 'abcde'.split('').map((to) => ({ from: 'R', to })),
    };
    const container = lesson(
      md(fence('kata-diagram', JSON.stringify(tooWide)), fence('mermaid', MERMAID_FLOW), IN_WORDS),
    );

    expect(within(container).queryByRole('region', { name: /^Diagram 1: Flowchart/ })).toBeNull();
    const reason = within(container).getByText('Why this diagram is shown in its fallback form');
    expect(reason.closest('details')?.open).toBe(false);
    expect(reason.closest('details')?.textContent).toContain('rank 1 would hold 5 nodes');
    await vi.waitFor(() => expect(mermaid.render).toHaveBeenCalled());
  });
});
