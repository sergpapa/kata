import type { BeatSpec, LineSpec } from '../pipeline/types';

/**
 * A lesson recording (spec `lesson-recordings.md`): narrated lines, each of which makes the real
 * browser or its real DevTools do one thing as the line starts.
 */

/** What the recorder does as a line starts (R2). */
export type Action =
  /** Open a path of the kit's site in the page. */
  | { kind: 'goto'; path: string }
  /** Select DevTools' Network tab. */
  | { kind: 'openNetwork' }
  /** Reload the page, so the Network panel records a fresh load. */
  | { kind: 'reload' }
  /** Click the Network row whose Name column shows `name`; `path` is the full request path. */
  | { kind: 'selectRow'; name: string; path: string }
  /** Open one view of the selected request's details. */
  | { kind: 'openTab'; tab: 'Headers' | 'Preview' | 'Response' }
  /** Close the request details, back to the full table. */
  | { kind: 'closeDetails' }
  /** Click an element of the page, by CSS selector. */
  | { kind: 'press'; selector: string }
  /** Change nothing; point at something with the focus outline. */
  | { kind: 'focus' };

/** Every action kind, for checking a script at run time; kept in step with `Action` by its type. */
export const ACTION_KINDS = [
  'goto',
  'openNetwork',
  'reload',
  'selectRow',
  'openTab',
  'closeDetails',
  'press',
  'focus',
] as const satisfies readonly Action['kind'][];

/** Where the focus outline goes: an element of the page or of DevTools, by Playwright locator. */
export interface Focus {
  on: 'page' | 'devtools';
  locate: string;
}

export interface RecordingLine extends LineSpec {
  action: Action;
  focus?: Focus;
}

export interface RecordingBeat extends Omit<BeatSpec, 'scene' | 'lines'> {
  scene: { kind: 'recording' };
  lines: RecordingLine[];
}

/** An action at its moment in the recording, counted from the plan's start. */
export interface ScheduledAction {
  lineId: string;
  atMs: number;
  action: Action;
}

/** A box in pixels. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where a recording sits in the composite, and the size it was recorded at. */
export interface Area extends Box {
  recordedWidth: number;
  recordedHeight: number;
}
