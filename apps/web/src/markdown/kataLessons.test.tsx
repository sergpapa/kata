import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, within } from '@testing-library/react';
import { LessonMarkdown } from './LessonMarkdown.js';
import { readKataDiagram } from './kataDiagram.js';

/**
 * Criteria KD18, KD19 and KD21 to KD24 in docs/specs/kata-diagrams.md, against the lesson files
 * themselves.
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
const SERVED_PACKAGE = 'qaae-q02-v1_0_2';

interface MigratedLesson {
  title: string;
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
}

const LESSONS: MigratedLesson[] = [
  {
    title: 'QA Lesson 1 (LS-Q01-01)',
    file: 'QAAE_Lesson_01_Student_Edition_v1.md',
    previous: 'qaae-q02-v1',
    participant: 'Test runner',
    edits: [],
  },
  {
    title: 'QA Lesson 4 (LS-Q01-02)',
    file: 'QAAE_Lesson_04_Student_Edition_v1.md',
    previous: 'qaae-q02-v1_0_1',
    participant: 'Headless Chromium',
    edits: [
      [
        'The two wide boxes are things Playwright Test does to the practice site directly: starting it before the test and stopping it afterwards.',
        'Only two things go straight from Playwright Test to the practice site: starting it before the test and stopping it afterwards.',
      ],
    ],
  },
  {
    title: 'Q02 Lesson 2 (LS-M002-02)',
    file: 'M002_Lesson_02_Student_Edition_v1.md',
    previous: 'qaae-q02-v1_0_1',
    participant: 'show-args.mjs',
    edits: [
      [
        'Read this diagram from top to bottom. The arrows are hand-overs, and the boxes at the side say what happens at that point.',
        'Read this diagram from top to bottom. The arrows are hand-overs. Between them, the diagram says what a program does on its own at that point.',
      ],
    ],
  },
];

/**
 * A lesson's text with CRLF read as LF. Lesson files keep the line endings they were written with,
 * because a release hashes their bytes (.gitattributes), and QA Lesson 1's are CRLF. The fence
 * and paragraph comparisons below are about what the lesson says, so they read it this way; the
 * served-package check compares raw bytes.
 */
function readLesson(file: string): string {
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
}

/** The text between a fence's opening line and its closing backticks, or undefined. */
function fenceBody(
  text: string,
  language: string,
): { body: string; start: number; end: number } | undefined {
  const opening = '```' + language + '\n';
  const start = text.indexOf(opening);
  if (start < 0) return undefined;
  const bodyStart = start + opening.length;
  const close = text.indexOf('\n```', bodyStart);
  return { body: text.slice(bodyStart, close + 1), start, end: close + '\n```'.length };
}

/** The paragraph that begins "In words:", exactly as written. */
function inWords(text: string): string | undefined {
  return /^In words:.*$/m.exec(text)?.[0];
}

/** How many times `needle` occurs in `text`. */
function occurrences(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

interface Step {
  from: string;
  to: string;
  say: string;
  reply: boolean;
}

/**
 * A Mermaid sequence's steps, with aliases resolved to their labels (KD21). A message is a step
 * as written. `Note over X: text` is X acting on its own; `Note over X,Y: text` is X acting on Y.
 * A note's `<br/>` reads as a space, since the Kata drawing wraps text itself.
 */
function mermaidSteps(body: string): Step[] {
  const labels = new Map<string, string>();
  const name = (id: string) => labels.get(id) ?? id;
  const steps: Step[] = [];
  for (const line of body.split('\n')) {
    const participant = /^\s*participant\s+(\w+)\s+as\s+(.+?)\s*$/.exec(line);
    if (participant) {
      labels.set(participant[1]!, participant[2]!);
      continue;
    }
    const message = /^\s*(\w+)(-->>|->>)(\w+):\s*(.+?)\s*$/.exec(line);
    if (message) {
      steps.push({
        from: name(message[1]!),
        to: name(message[3]!),
        say: message[4]!,
        reply: message[2] === '-->>',
      });
      continue;
    }
    const note = /^\s*Note over\s+(\w+)(?:\s*,\s*(\w+))?:\s*(.+?)\s*$/.exec(line);
    if (note) {
      steps.push({
        from: name(note[1]!),
        to: name(note[2] ?? note[1]!),
        say: note[3]!.replace(/<br\s*\/?>/g, ' '),
        reply: false,
      });
    }
  }
  return steps;
}

describe.each(LESSONS)('$title’s diagram (KD18, KD21–KD23)', (lesson) => {
  const source = path.join(repoRoot, 'content/source/qaae/lessons', lesson.file);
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

    const label = new Map(reading.diagram.participants.map((p) => [p.id, p.label]));
    const drawn = reading.diagram.steps.flatMap((step) =>
      step.kind === 'message'
        ? [{ from: label.get(step.from), to: label.get(step.to), say: step.say, reply: step.reply }]
        : [],
    );

    const fallback = fenceBody(text, 'mermaid')!.body;
    const lines = fallback.split('\n');
    const written =
      lines.filter((line) => line.includes('->>')).length +
      lines.filter((line) => /^\s*Note\b/.test(line)).length;
    expect(mermaidSteps(fallback)).toHaveLength(written);
    expect(drawn).toEqual(mermaidSteps(fallback));
  });

  it('marks one key step and says why (KD22)', () => {
    const reading = readKataDiagram(fenceBody(text, 'kata-diagram')?.body ?? '');
    if (!reading.ok) throw new Error(reading.reason);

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
    expect(inWords(before)).toBeDefined();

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

  it('is in the package the QA course serves exactly as the source has it (KD19, KD24)', () => {
    const served = path.join(
      repoRoot,
      'content/releases',
      SERVED_PACKAGE,
      'content/lessons',
      lesson.file,
    );

    expect(fs.existsSync(served)).toBe(true);
    expect(fs.readFileSync(served, 'utf8')).toBe(fs.readFileSync(source, 'utf8'));
  });
});
