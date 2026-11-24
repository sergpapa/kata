import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, within } from '@testing-library/react';
import { LessonMarkdown } from './LessonMarkdown.js';
import { readKataDiagram } from './kataDiagram.js';
import {
  drawnSteps,
  fenceBody,
  inWords,
  occurrences,
  readLesson,
  readMermaid,
} from '../testkit/kataLessonFences.js';

/**
 * Criteria KD18, KD19, KD21 to KD24 and KD26 to KD28 in docs/specs/kata-diagrams.md, against the
 * lesson files themselves.
 *
 * A migrated lesson carries one diagram twice: the Kata fence the reader sees, and the Mermaid
 * fence that stands in when the Kata fence cannot be drawn. Nothing but this suite stops the two
 * from saying different things, so it compares them step by step.
 */

const mermaid = vi.hoisted(() => ({ initialize: vi.fn(), parse: vi.fn(), render: vi.fn() }));
vi.mock('mermaid', () => ({ default: mermaid }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

/** Where a course's editable lessons live, and the package the app serves them from. */
interface Course {
  source: string;
  served: string;
}

const QAAE: Course = { source: 'content/source/qaae', served: 'qaae-q02-v1_0_3' };
const FSSE: Course = { source: 'content/source/fsse', served: 'http-first-fifteen-v1_0_3' };

interface MigratedLesson {
  title: string;
  course: Course;
  file: string;
  /** The package holding the lesson as it was before its Kata fence was added. */
  previous: string;
  /** A participant label the drawn diagram must contain. */
  participant: string;
  /**
   * Sentences of the lesson's own prose that the migration rewrote, as [before, after]. Each one
   * spoke of how the Mermaid drawing looks ("the boxes at the side"), which the Kata drawing does
   * not share (KD23).
   */
  edits: [string, string][];
  /** How many `par` branches the Mermaid fallback has, each drawn as one phase (KD26). */
  branches: number;
  /**
   * False only where the authored lesson has no "In words:" paragraph to keep. Lesson 11 has none;
   * that is content finding CF-003, not something this migration adds (docs/content-feedback.md).
   */
  describedInWords?: false;
}

const LESSONS: MigratedLesson[] = [
  {
    title: 'QA Lesson 1 (LS-Q01-01)',
    course: QAAE,
    file: 'QAAE_Lesson_01_Student_Edition_v1.md',
    previous: 'qaae-q02-v1',
    participant: 'Test runner',
    edits: [],
    branches: 0,
  },
  {
    title: 'QA Lesson 4 (LS-Q01-02)',
    course: QAAE,
    file: 'QAAE_Lesson_04_Student_Edition_v1.md',
    previous: 'qaae-q02-v1_0_1',
    participant: 'Headless Chromium',
    edits: [
      [
        'The two wide boxes are things Playwright Test does to the practice site directly: starting it before the test and stopping it afterwards.',
        'Only two things go straight from Playwright Test to the practice site: starting it before the test and stopping it afterwards.',
      ],
    ],
    branches: 0,
  },
  {
    title: 'Q02 Lesson 2 (LS-M002-02)',
    course: QAAE,
    file: 'M002_Lesson_02_Student_Edition_v1.md',
    previous: 'qaae-q02-v1_0_1',
    participant: 'show-args.mjs',
    edits: [
      [
        'Read this diagram from top to bottom. The arrows are hand-overs, and the boxes at the side say what happens at that point.',
        'Read this diagram from top to bottom. The arrows are hand-overs. Between them, the diagram says what a program does on its own at that point.',
      ],
    ],
    branches: 0,
  },
  {
    title: 'HTTP Lesson 1 (LS-M020-01)',
    course: FSSE,
    file: 'HTTP_Lesson_01_Student_Edition_v2.md',
    previous: 'http-first-fifteen-v1_0_1',
    participant: 'Cafe server program',
    edits: [],
    branches: 0,
  },
  {
    title: 'HTTP Lesson 2 (LS-M020-02)',
    course: FSSE,
    file: 'HTTP_Lesson_02_Student_Edition_v1.md',
    previous: 'http-first-fifteen-v1_0_1',
    participant: 'Terminal and shell',
    edits: [],
    branches: 0,
  },
  {
    title: 'HTTP Lesson 5 (LS-M020-05)',
    course: FSSE,
    file: 'HTTP_Lesson_05_Student_Edition_v1.md',
    previous: 'http-first-fifteen-v1_0_1',
    participant: 'Cafe server',
    edits: [],
    branches: 2,
  },
  {
    title: 'HTTP Lesson 11 (LS-M021-03)',
    course: FSSE,
    file: 'HTTP_Lesson_11_Student_Edition_v1.md',
    previous: 'http-first-fifteen-v1_0_1',
    participant: 'Stored response',
    edits: [],
    branches: 0,
    describedInWords: false,
  },
];

describe.each(LESSONS)('$title’s diagram (KD18, KD21–KD23, KD26, KD27)', (lesson) => {
  const source = path.join(repoRoot, lesson.course.source, 'lessons', lesson.file);
  const previous = path.join(
    repoRoot,
    'content/releases',
    lesson.previous,
    'content/lessons',
    lesson.file,
  );
  const text = readLesson(source);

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

  it('says exactly what its Mermaid fallback says, step by step', () => {
    const kata = fenceBody(text, 'kata-diagram');
    const reading = readKataDiagram(kata?.body ?? '');
    if (!reading.ok) throw new Error(reading.reason);
    if (reading.diagram.kind !== 'sequence') throw new Error(`read as ${reading.diagram.kind}`);

    const drawn = drawnSteps(reading.diagram.participants, reading.diagram.steps);

    const fallback = fenceBody(text, 'mermaid')!.body;
    const lines = fallback.split('\n');
    // Blocks readMermaid does not read would otherwise vanish from the comparison unnoticed.
    expect(
      lines.filter((line) => /^\s*(alt|else|opt|loop|critical|break|rect)\b/.test(line)),
    ).toEqual([]);
    const written =
      lines.filter((line) => line.includes('->>')).length +
      lines.filter((line) => /^\s*Note\b/.test(line)).length;
    expect(readMermaid(fallback).steps).toHaveLength(written);
    expect(drawn).toEqual(readMermaid(fallback).steps);
  });

  it('draws each par branch as one phase holding exactly its steps (KD26)', () => {
    const reading = readKataDiagram(fenceBody(text, 'kata-diagram')?.body ?? '');
    if (!reading.ok) throw new Error(reading.reason);
    if (reading.diagram.kind !== 'sequence') throw new Error(`read as ${reading.diagram.kind}`);
    const fallback = fenceBody(text, 'mermaid')!.body;
    const { branches } = readMermaid(fallback);
    const opened = fallback.split('\n').filter((line) => /^\s*(par|and)\b/.test(line)).length;

    expect(branches).toHaveLength(lesson.branches);
    expect(branches).toHaveLength(opened);
    const steps = reading.diagram.steps;
    let previousPhase = -1;
    for (const branch of branches) {
      const at = steps.findIndex(
        (step, i) =>
          i > previousPhase &&
          step.kind === 'phase' &&
          step.label.toLowerCase().includes(branch.label.toLowerCase()),
      );
      expect(at, branch.label).toBeGreaterThan(previousPhase);
      previousPhase = at;
      const next = steps.findIndex((step, i) => i > at && step.kind === 'phase');
      const inPhase = steps.slice(at + 1, next < 0 ? undefined : next);
      expect(branch.steps.length, branch.label).toBeGreaterThan(0);
      expect(drawnSteps(reading.diagram.participants, inPhase)).toEqual(branch.steps);
    }
    if (branches.length > 0) {
      expect(reading.diagram.caption?.text.toLowerCase()).toContain('either');
    }
  });

  it('marks one key step and says why (KD22)', () => {
    const reading = readKataDiagram(fenceBody(text, 'kata-diagram')?.body ?? '');
    if (!reading.ok) throw new Error(reading.reason);
    if (reading.diagram.kind !== 'sequence') throw new Error(`read as ${reading.diagram.kind}`);

    const keys = reading.diagram.steps.filter((step) => step.kind === 'message' && step.highlight);
    expect(keys).toHaveLength(1);
    const key = keys[0]!;
    expect(key.kind === 'message' ? key.note?.trim() : undefined).toBeTruthy();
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
    expect(inWords(before) !== undefined).toBe(lesson.describedInWords ?? true);

    expect(fenceBody(text, 'mermaid')?.body).toBe(fenceBody(before, 'mermaid')?.body);
    expect(inWords(text)).toBe(inWords(before));
  });

  it('is drawn as a Kata diagram and never asks Mermaid', () => {
    const container = render(<LessonMarkdown markdown={text} />).container;

    const region = within(container).getByRole('region', { name: /^Diagram 1: Sequence diagram/ });
    expect(region.querySelector('iframe')).toBeNull();
    expect(region.textContent).toContain(lesson.participant);
    expect(mermaid.parse).not.toHaveBeenCalled();
    expect(mermaid.render).not.toHaveBeenCalled();
  });

  it('is in the package its course serves exactly as the source has it (KD19, KD24, KD28)', () => {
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
