import type { CaptionCue, Timeline } from './types';

/** Fills rows greedily at word boundaries; a word longer than a row gets a row of its own. */
function fillRows(words: readonly string[], maxChars: number): string[] {
  const rows: string[] = [];
  let row = '';
  for (const word of words) {
    if (row === '') row = word;
    else if (row.length + 1 + word.length <= maxChars) row += ` ${word}`;
    else {
      rows.push(row);
      row = word;
    }
  }
  if (row !== '') rows.push(row);
  return rows;
}

/**
 * Breaks one spoken line into caption cues of at most `maxRows` rows of at most `maxChars`
 * characters (V4). It uses the fewest cues the line needs, then splits the words between them so
 * the longest cue is as short as possible. Filling cues greedily instead left one-word orphans
 * ("of it.") on screen for a third of a second.
 */
export function splitCaption(text: string, maxChars = 42, maxRows = 2): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const count = Math.ceil(fillRows(words, maxChars).length / maxRows);
  const fits = (from: number, to: number) =>
    fillRows(words.slice(from, to), maxChars).length <= maxRows;
  const size = (from: number, to: number) => words.slice(from, to).join(' ').length;

  // worst[k][j]: the smallest possible longest cue when words[0..j) fill k cues; from[k][j]: where cue k starts.
  const worst = Array.from({ length: count + 1 }, () =>
    Array<number>(words.length + 1).fill(Infinity),
  );
  const from = Array.from({ length: count + 1 }, () => Array<number>(words.length + 1).fill(0));
  worst[0]![0] = 0;
  for (let k = 1; k <= count; k++) {
    for (let j = 1; j <= words.length; j++) {
      for (let i = k - 1; i < j; i++) {
        if (worst[k - 1]![i] === Infinity || !fits(i, j)) continue;
        const candidate = Math.max(worst[k - 1]![i]!, size(i, j));
        if (candidate < worst[k]![j]!) {
          worst[k]![j] = candidate;
          from[k]![j] = i;
        }
      }
    }
  }

  const cues: string[] = [];
  for (let k = count, j = words.length; k > 0; k--) {
    const i = from[k]![j]!;
    cues.unshift(fillRows(words.slice(i, j), maxChars).join('\n'));
    j = i;
  }
  return cues;
}

/** A cue's share of its line's time: its rows joined by one space. */
const cueLength = (cue: string) => cue.replace(/\n/g, ' ').length;

/** One caption cue per chunk of each line, timed inside that line's span (V4). */
export function buildCaptions(timeline: Timeline): CaptionCue[] {
  const { fps } = timeline;
  return timeline.beats.flatMap((beat) =>
    beat.lines.flatMap((line) => {
      const chunks = splitCaption(line.text);
      const start = (beat.from + line.from) / fps;
      const end = (beat.from + line.from + line.durationInFrames) / fps;
      const total = chunks.reduce((n, c) => n + cueLength(c), 0);
      let used = 0;
      return chunks.map((text, i) => {
        const startSeconds = start + (used / total) * (end - start);
        used += cueLength(text);
        const endSeconds = i === chunks.length - 1 ? end : start + (used / total) * (end - start);
        return { startSeconds, endSeconds, text };
      });
    }),
  );
}

function timestamp(seconds: number): string {
  const ms = Math.round(seconds * 1000);
  const pad = (n: number, width = 2) => String(n).padStart(width, '0');
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms % 1000, 3)}`;
}

/** WebVTT cue text cannot hold `&` or `<` literally, and `-->` would end the cue early. */
function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** A complete WebVTT file: the header, then one block per cue, text escaped. */
export function toWebVtt(cues: readonly CaptionCue[]): string {
  if (cues.length === 0) return 'WEBVTT\n';
  const blocks = cues.map(
    (cue) =>
      `${timestamp(cue.startSeconds)} --> ${timestamp(cue.endSeconds)}\n${escape(cue.text)}\n`,
  );
  return `WEBVTT\n\n${blocks.join('\n')}`;
}
