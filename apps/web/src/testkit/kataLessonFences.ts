import fs from 'node:fs';
import type { Participant, Step as KataStep } from '../markdown/kataDiagram.js';

/**
 * Readers for a lesson file that carries a Kata diagram and its Mermaid fallback, used by
 * kataLessons.test.tsx to compare the two (docs/specs/kata-diagrams.md, KD18 to KD28). They read
 * only what that comparison needs; they are not a Mermaid parser.
 */

/**
 * A lesson's text with CRLF read as LF. Lesson files keep the line endings they were written with,
 * because a release hashes their bytes (.gitattributes), and QA Lesson 1's are CRLF. The fence
 * and paragraph comparisons below are about what the lesson says, so they read it this way; the
 * served-package check compares raw bytes.
 */
export function readLesson(file: string): string {
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
}

/** The text between a fence's opening line and its closing backticks, or undefined. */
export function fenceBody(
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
export function inWords(text: string): string | undefined {
  return /^In words:.*$/m.exec(text)?.[0];
}

/** How many times `needle` occurs in `text`. */
export function occurrences(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

export interface Step {
  from: string;
  to: string;
  say: string;
  reply: boolean;
}

export interface Branch {
  label: string;
  steps: Step[];
}

/**
 * A Mermaid sequence's steps, with aliases resolved to their labels (KD21, KD26). A message is a
 * step as written. `Note over X: text` is X acting on its own; `Note over X,Y: text` is X acting on
 * Y. A note's `<br/>` reads as a space, since the Kata drawing wraps text itself. `actor` declares
 * a participant as `participant` does. Each `par` or `and` line opens a branch, which `end` or the
 * next `and` closes; a branch's steps are in `steps` too, in the order written.
 */
export function readMermaid(body: string): { steps: Step[]; branches: Branch[] } {
  const labels = new Map<string, string>();
  const name = (id: string) => labels.get(id) ?? id;
  const steps: Step[] = [];
  const branches: Branch[] = [];
  let branch: Branch | undefined;
  const add = (step: Step) => {
    steps.push(step);
    branch?.steps.push(step);
  };
  for (const line of body.split('\n')) {
    const participant = /^\s*(?:participant|actor)\s+(\w+)\s+as\s+(.+?)\s*$/.exec(line);
    if (participant) {
      labels.set(participant[1]!, participant[2]!);
      continue;
    }
    const opens = /^\s*(?:par|and)\s+(.+?)\s*$/.exec(line);
    if (opens) {
      branch = { label: opens[1]!, steps: [] };
      branches.push(branch);
      continue;
    }
    if (/^\s*end\s*$/.test(line)) {
      branch = undefined;
      continue;
    }
    const message = /^\s*(\w+)(-->>|->>)(\w+):\s*(.+?)\s*$/.exec(line);
    if (message) {
      add({
        from: name(message[1]!),
        to: name(message[3]!),
        say: message[4]!,
        reply: message[2] === '-->>',
      });
      continue;
    }
    const note = /^\s*Note over\s+(\w+)(?:\s*,\s*(\w+))?:\s*(.+?)\s*$/.exec(line);
    if (note) {
      add({
        from: name(note[1]!),
        to: name(note[2] ?? note[1]!),
        say: note[3]!.replace(/<br\s*\/?>/g, ' '),
        reply: false,
      });
    }
  }
  return { steps, branches };
}

/** A Kata diagram's messages, in order, with participant ids resolved to their labels. */
export function drawnSteps(
  participants: readonly Participant[],
  steps: readonly KataStep[],
): Step[] {
  const label = new Map(participants.map((p) => [p.id, p.label]));
  return steps.flatMap((step) =>
    step.kind === 'message'
      ? [{ from: label.get(step.from)!, to: label.get(step.to)!, say: step.say, reply: step.reply }]
      : [],
  );
}
