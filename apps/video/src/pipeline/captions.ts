import type { CaptionCue, Timeline } from './types';

export function splitCaption(_text: string, _maxChars = 42, _maxRows = 2): string[] {
  throw new Error('not implemented');
}

export function buildCaptions(_timeline: Timeline): CaptionCue[] {
  throw new Error('not implemented');
}

export function toWebVtt(_cues: readonly CaptionCue[]): string {
  throw new Error('not implemented');
}
