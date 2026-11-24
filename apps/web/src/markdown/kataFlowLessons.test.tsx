import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, within } from '@testing-library/react';
import { LessonMarkdown } from './LessonMarkdown.js';
import { readKataDiagram } from './kataDiagram.js';
import {
  edgeKey,
  fenceBody,
  inWords,
  occurrences,
  readLesson,
  readMermaidFlow,
} from '../testkit/kataLessonFences.js';

/**
 * Criteria KF17 to KF19 in docs/specs/kata-flowcharts.md, against the lesson files themselves:
 * each of the 8 flowcharts says, as a Kata flow, exactly what its Mermaid fallback says.
 */

const mermaid = vi.hoisted(() => ({ initialize: vi.fn(), parse: vi.fn(), render: vi.fn() }));
vi.mock('mermaid', () => ({ default: mermaid }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

interface Course {
  source: string;
  previous: string;
  served: string;
}

const QAAE: Course = {
  source: 'content/source/qaae',
  previous: 'qaae-q02-v1_0_2',
  served: 'qaae-q02-v1_0_3',
};
const FSSE: Course = {
  source: 'content/source/fsse',
  previous: 'http-first-fifteen-v1_0_2',
  served: 'http-first-fifteen-v1_0_3',
};

interface FlowLesson {
  title: string;
  course: Course;
  file: string;
  /** Sentences that described the Mermaid drawing, as [before, after] (KF18, as KD23). */
  edits: [string, string][];
}

const EACH_QUESTION_HAS_TWO = [
  'Read this diagram from top to bottom. Each diamond is a question with two answers.',
  'Read this diagram from top to bottom. Each question has two answers.',
] as [string, string];

const LESSONS: FlowLesson[] = [
  {
    title: 'M001 Lesson 1 (LS-M001-01)',
    course: QAAE,
    file: 'M001_Lesson_01_Student_Edition_v1.md',
    edits: [
      [
        'Read this diagram from top to bottom. The diamond is a question with two possible answers.',
        'Read this diagram from top to bottom. The question has two possible answers.',
      ],
    ],
  },
  {
    title: 'M001 Lesson 2 (LS-M001-02)',
    course: QAAE,
    file: 'M001_Lesson_02_Student_Edition_v1.md',
    edits: [
      [
        'Read this diagram from top to bottom. Each diamond is a question with two answers.',
        'Read this diagram from top to bottom. Each question has two answers.',
      ],
    ],
  },
  {
    title: 'M002 Lesson 1 (LS-M002-01)',
    course: QAAE,
    file: 'M002_Lesson_01_Student_Edition_v1.md',
    edits: [EACH_QUESTION_HAS_TWO],
  },
  {
    title: 'M002 Lesson 4 (LS-M002-04)',
    course: QAAE,
    file: 'M002_Lesson_04_Student_Edition_v1.md',
    edits: [
      [
        'Here is the whole picture. Read it from left to right.',
        'Here is the whole picture. Read it from the program outwards.',
      ],
    ],
  },
  {
    title: 'M002 Lesson 5 (LS-M002-05)',
    course: QAAE,
    file: 'M002_Lesson_05_Student_Edition_v1.md',
    edits: [],
  },
  {
    title: 'M002 Lesson 6 (LS-M002-06)',
    course: QAAE,
    file: 'M002_Lesson_06_Student_Edition_v1.md',
    edits: [
      [
        'Read this diagram from top to bottom. The diamond has three ways out.',
        'Read this diagram from top to bottom. The question has three ways out.',
      ],
    ],
  },
  {
    title: 'QA Lesson 5 (LS-Q01-03)',
    course: QAAE,
    file: 'QAAE_Lesson_05_Student_Edition_v1.md',
    edits: [EACH_QUESTION_HAS_TWO],
  },
  {
    title: 'HTTP Lesson 6 (LS-M020-06)',
    course: FSSE,
    file: 'HTTP_Lesson_06_Student_Edition_v1.md',
    edits: [],
  },
];

describe.each(LESSONS)('$title’s flowchart (KF17, KF18)', (lesson) => {
  const source = path.join(repoRoot, lesson.course.source, 'lessons', lesson.file);
  const previous = path.join(
    repoRoot,
    'content/releases',
    lesson.course.previous,
    'content/lessons',
    lesson.file,
  );
  const text = readLesson(source);

  /** The Kata fence, read; a refusal fails the test with the reader's reason. */
  function flow() {
    const reading = readKataDiagram(fenceBody(text, 'kata-diagram')?.body ?? '');
    if (!reading.ok) throw new Error(reading.reason);
    if (reading.diagram.kind !== 'flow') throw new Error(`read as ${reading.diagram.kind}`);
    return reading.diagram;
  }

  it('carries one Kata fence directly before its one Mermaid fence', () => {
    const kata = fenceBody(text, 'kata-diagram');
    const fallback = fenceBody(text, 'mermaid');

    expect(occurrences(text, '```kata-diagram\n')).toBe(1);
    expect(occurrences(text, '```mermaid\n')).toBe(1);
    expect(kata).toBeDefined();
    expect(fallback).toBeDefined();
    expect(kata!.end).toBeLessThan(fallback!.start);
    expect(text.slice(kata!.end, fallback!.start).trim()).toBe('');
  });

  it('has the Mermaid nodes: the same ids, labels and questions', () => {
    const fallback = readMermaidFlow(fenceBody(text, 'mermaid')!.body);
    expect(fallback.unread).toEqual([]);
    expect(fallback.nodes.size).toBeGreaterThan(1);

    const drawn = new Map(
      flow().nodes.map((node) => [node.id, { label: node.label, question: node.question }]),
    );
    expect(drawn).toEqual(fallback.nodes);
  });

  it('has the Mermaid edges, with their labels, and the Mermaid direction', () => {
    const fallback = readMermaidFlow(fenceBody(text, 'mermaid')!.body);
    const diagram = flow();
    const drawn = diagram.edges.map((edge) => edgeKey(edge.from, edge.to, edge.label));

    expect(fallback.edges.length).toBeGreaterThan(0);
    expect([...drawn].sort()).toEqual([...fallback.edges].sort());
    expect(new Set(drawn).size).toBe(drawn.length);
    expect(diagram.direction).toBe(fallback.direction === 'LR' ? 'right' : 'down');
    expect(['TD', 'LR']).toContain(fallback.direction);
  });

  it('marks one key node and says why (KF18)', () => {
    const keys = flow().nodes.filter((node) => node.highlight);

    expect(keys).toHaveLength(1);
    expect(keys[0]!.note?.trim()).toBeTruthy();
  });

  it('changes nothing else in the lesson but its version, date and named sentences', () => {
    const before = readLesson(previous);
    const kata = fenceBody(text, 'kata-diagram')!;
    const fallback = fenceBody(text, 'mermaid')!;
    let withoutKata = text.slice(0, kata.start) + text.slice(fallback.start);
    for (const [was, now] of lesson.edits) {
      expect(occurrences(before, was)).toBe(1);
      expect(occurrences(withoutKata, now)).toBe(1);
      withoutKata = withoutKata.replace(now, was);
    }
    const frontMatterDates = (lessonText: string) =>
      lessonText.replace(/^version: .*$/m, 'version: X').replace(/^date: .*$/m, 'date: X');

    expect(frontMatterDates(withoutKata)).toBe(frontMatterDates(before));
  });

  it('leaves the Mermaid fence and the "In words:" paragraph byte for byte as they were', () => {
    const before = readLesson(previous);
    expect(fenceBody(before, 'mermaid')).toBeDefined();
    expect(inWords(before)).toBeDefined();

    expect(fenceBody(text, 'mermaid')?.body).toBe(fenceBody(before, 'mermaid')?.body);
    expect(inWords(text)).toBe(inWords(before));
  });

  it('is drawn as a Kata flowchart and never asks Mermaid', () => {
    const container = render(<LessonMarkdown markdown={text} />).container;

    const region = within(container).getByRole('region', { name: /^Diagram 1: Flowchart/ });
    expect(region.querySelector('iframe')).toBeNull();
    expect(region.textContent).toContain(flow().nodes[0]!.label);
    expect(mermaid.parse).not.toHaveBeenCalled();
    expect(mermaid.render).not.toHaveBeenCalled();
  });

  it('is in the package its course serves exactly as the source has it (KF19)', () => {
    const served = path.join(
      repoRoot,
      'content/releases',
      lesson.course.served,
      'content/lessons',
      lesson.file,
    );

    expect(fs.existsSync(served)).toBe(true);
    expect(fs.readFileSync(served, 'utf8')).toBe(fs.readFileSync(source, 'utf8'));
  });
});
