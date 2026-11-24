/**
 * Reads a `kata-diagram` fence: authored JSON in, a checked diagram or a refusal out.
 *
 * The contract is criteria KD1 to KD4 in docs/specs/kata-diagrams.md for a sequence and KF1 to KF5
 * in docs/specs/kata-flowcharts.md for a flow; the reasoning is ADRs 0025 and 0027.
 * Lesson content is untrusted input (ADR 0005), and this is the only thing between it and a
 * drawing, so it is strict on purpose: a key it does not know, a participant nobody declared, or a
 * value of the wrong type is refused rather than skipped. A skipped typo is a diagram that quietly
 * says less than its author wrote. Every refusal starts with the JSON path of what it refuses, so
 * the reviewer reading "Why it could not be drawn" can go straight to the line.
 */

import { readFlow } from './kataFlowReader.js';
import {
  captionOf,
  flag,
  isObject,
  onlyKeys,
  optionalText,
  refuse,
  Refusal,
  text,
  type Caption,
  type Json,
} from './kataReadKit.js';

export interface Participant {
  readonly id: string;
  readonly label: string;
  readonly note?: string;
}

export interface MessageStep {
  readonly kind: 'message';
  readonly from: string;
  readonly to: string;
  readonly say: string;
  readonly reply: boolean;
  readonly highlight: boolean;
  readonly note?: string;
}

export interface PhaseStep {
  readonly kind: 'phase';
  readonly label: string;
}

export type Step = MessageStep | PhaseStep;

export interface SequenceDiagram {
  readonly kind: 'sequence';
  readonly participants: readonly Participant[];
  readonly steps: readonly Step[];
  readonly caption?: Caption;
}

/** One box of a flow. `question` and `highlight` are always present, `false` when not written. */
export interface FlowNode {
  readonly id: string;
  readonly label: string;
  readonly question: boolean;
  readonly highlight: boolean;
  readonly note?: string;
}

/** One arrow of a flow; `label` is present only when the author wrote one. */
export interface FlowEdge {
  readonly from: string;
  readonly to: string;
  readonly label?: string;
}

export interface FlowDiagram {
  readonly kind: 'flow';
  readonly direction: 'down' | 'right';
  readonly nodes: readonly FlowNode[];
  readonly edges: readonly FlowEdge[];
  readonly caption?: Caption;
}

export type KataDiagramData = SequenceDiagram | FlowDiagram;

export type KataReading =
  | { readonly ok: true; readonly diagram: KataDiagramData }
  | { readonly ok: false; readonly reason: string };

/** The most participants a column layout can hold with labels still readable at 768px. */
const MOST_PARTICIPANTS = 5;

function participantsOf(value: unknown): Participant[] {
  if (!Array.isArray(value)) refuse('participants', 'must be a list');
  if (value.length < 2 || value.length > MOST_PARTICIPANTS) {
    refuse('participants', `a sequence needs 2 to ${MOST_PARTICIPANTS}, found ${value.length}`);
  }
  const seen = new Set<string>();
  return value.map((entry: unknown, index) => {
    const where = `participants[${index}]`;
    if (!isObject(entry)) refuse(where, 'must be an object');
    onlyKeys(entry, where, ['id', 'label', 'note']);
    const id = text(entry.id, `${where}.id`);
    if (seen.has(id)) refuse(`${where}.id`, `${JSON.stringify(id)} is already used`);
    seen.add(id);
    const note = optionalText(entry.note, `${where}.note`);
    const label = text(entry.label, `${where}.label`);
    return note === undefined ? { id, label } : { id, label, note };
  });
}

function stepsOf(value: unknown, participants: readonly Participant[]): Step[] {
  if (!Array.isArray(value)) refuse('steps', 'must be a list');
  const ids = participants.map((participant) => participant.id);
  const participant = (raw: unknown, where: string): string => {
    const id = text(raw, where);
    if (!ids.includes(id))
      refuse(where, `${JSON.stringify(id)} is not a participant (${ids.join(', ')})`);
    return id;
  };

  const steps = value.map((entry: unknown, index): Step => {
    const where = `steps[${index}]`;
    if (!isObject(entry)) refuse(where, 'must be an object');
    if ('phase' in entry) {
      onlyKeys(entry, where, ['phase']);
      return { kind: 'phase', label: text(entry.phase, `${where}.phase`) };
    }
    onlyKeys(entry, where, ['from', 'to', 'say', 'reply', 'highlight', 'note']);
    const note = optionalText(entry.note, `${where}.note`);
    const step: MessageStep = {
      kind: 'message',
      from: participant(entry.from, `${where}.from`),
      to: participant(entry.to, `${where}.to`),
      say: text(entry.say, `${where}.say`),
      reply: flag(entry.reply, `${where}.reply`),
      highlight: flag(entry.highlight, `${where}.highlight`),
    };
    return note === undefined ? step : { ...step, note };
  });

  if (!steps.some((step) => step.kind === 'message')) {
    refuse('steps', 'a sequence needs at least one message, not only phases');
  }
  return steps;
}

function readSequence(parsed: Json): SequenceDiagram {
  onlyKeys(parsed, '(top level)', ['kind', 'participants', 'steps', 'caption']);
  const participants = participantsOf(parsed.participants);
  const steps = stepsOf(parsed.steps, participants);
  const caption = captionOf(parsed.caption);
  return caption
    ? { kind: 'sequence', participants, steps, caption }
    : { kind: 'sequence', participants, steps };
}

/** Reads one fence's text. Never throws: every problem comes back as a refusal with its path. */
export function readKataDiagram(source: string): KataReading {
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch (failure) {
    return { ok: false, reason: `(top level): not JSON — ${(failure as Error).message}` };
  }

  try {
    if (!isObject(parsed)) refuse('(top level)', 'the fence must hold one JSON object');
    if (parsed.kind === 'flow') return { ok: true, diagram: readFlow(parsed) };
    if (parsed.kind !== 'sequence') {
      refuse(
        'kind',
        `the kinds known are "sequence" and "flow", found ${JSON.stringify(parsed.kind ?? null)}`,
      );
    }
    return { ok: true, diagram: readSequence(parsed) };
  } catch (failure) {
    if (failure instanceof Refusal) return { ok: false, reason: failure.message };
    throw failure;
  }
}
