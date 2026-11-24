import { describe, expect, it } from 'vitest';
import { buildCaptions, splitCaption, toWebVtt } from './captions';
import type { Timeline } from './types';

/** 117 characters; it needs 3 rows of at most 42, so at least 2 cues. */
const LONG =
  'The program receiving requests and supplying responses is acting as a server, and your browser is acting as a client.';

function rows(chunks: string[]) {
  return chunks.flatMap((c) => c.split('\n'));
}

/** A cue's length for timing: its rows joined by one space (V4). */
const length = (text: string) => text.replace('\n', ' ').length;

describe('splitCaption (V4)', () => {
  it('keeps a short line as one single-row cue', () => {
    expect(splitCaption('Here you are.')).toEqual(['Here you are.']);
  });

  it('breaks at word boundaries into rows of at most 42 characters, at most 2 rows per cue', () => {
    const chunks = splitCaption(LONG);
    for (const chunk of chunks) {
      const r = chunk.split('\n');
      expect(r.length).toBeLessThanOrEqual(2);
      for (const row of r) expect(row.length).toBeLessThanOrEqual(42);
    }
  });

  it('uses the fewest cues, and balances the words across them: LONG is 2 cues of 57 and 59', () => {
    expect(splitCaption(LONG)).toEqual([
      'The program receiving requests and\nsupplying responses is',
      'acting as a server, and your browser is\nacting as a client.',
    ]);
  });

  it('leaves no one-word orphan cue at the end of a line just over two rows', () => {
    // 92 characters: filling rows greedily left "of it." alone in a 0.38 s cue (2026-11-24 render).
    const line =
      'Something small just happened. Let’s slow it down until you can explain every step of it.';
    const cues = splitCaption(line);
    expect(cues).toHaveLength(2);
    for (const cue of cues) expect(length(cue)).toBeGreaterThanOrEqual(40);
  });

  it('loses, reorders and splits no word', () => {
    expect(rows(splitCaption(LONG)).join(' ')).toBe(LONG);
  });

  it('uses two rows before starting a second cue', () => {
    const sixtyFive = 'Could I see the drinks menu, please? Here you are, said the café.';
    expect(splitCaption(sixtyFive)).toHaveLength(1);
    expect(splitCaption(sixtyFive)[0]!.split('\n')).toHaveLength(2);
  });

  it('keeps exactly 42 characters on one row and moves the 43rd-character word down', () => {
    const fortyTwo = 'abcdefghij abcdefghij abcdefghij abcdefghi'; // 42
    expect(fortyTwo).toHaveLength(42);
    expect(splitCaption(fortyTwo)).toEqual([fortyTwo]);
    expect(splitCaption(`${fortyTwo}x`)).toEqual(['abcdefghij abcdefghij abcdefghij\nabcdefghix']);
  });

  it('collapses runs of spaces, tabs and newlines in the script to single spaces', () => {
    expect(splitCaption('  Here   you\n are.\t')).toEqual(['Here you are.']);
  });

  it('returns no cues for an empty or blank line', () => {
    expect(splitCaption('')).toEqual([]);
    expect(splitCaption('   ')).toEqual([]);
  });

  it('gives a word longer than a row a row of its own', () => {
    const word = 'x'.repeat(50);
    expect(rows(splitCaption(`before ${word} after`))).toEqual(['before', word, 'after']);
  });
});

const timeline: Timeline = {
  fps: 30,
  durationInFrames: 400,
  beats: [
    {
      id: 'a',
      from: 0,
      durationInFrames: 156,
      cues: {},
      lines: [{ id: 'a.1', text: 'Here you are.', from: 9, durationInFrames: 60 }],
    },
    {
      id: 'b',
      from: 156,
      durationInFrames: 244,
      cues: {},
      lines: [{ id: 'b.1', text: LONG, from: 9, durationInFrames: 210 }],
    },
  ],
};

describe('buildCaptions (V4)', () => {
  const cues = buildCaptions(timeline);

  it("times a one-cue line to exactly its line's span in seconds", () => {
    expect(cues[0]!.text).toBe('Here you are.');
    expect(cues[0]!.startSeconds).toBeCloseTo(0.3, 6);
    expect(cues[0]!.endSeconds).toBeCloseTo(2.3, 6);
  });

  it("shares a long line's span between its cues in proportion to their length, back to back", () => {
    const parts = cues.slice(1);
    const start = (156 + 9) / 30;
    const end = (156 + 9 + 210) / 30;
    expect(parts.map((p) => p.text)).toEqual(splitCaption(LONG));
    expect(parts[0]!.startSeconds).toBeCloseTo(start, 6);
    expect(parts.at(-1)!.endSeconds).toBeCloseTo(end, 6);
    for (let i = 1; i < parts.length; i++) {
      expect(parts[i]!.startSeconds).toBeCloseTo(parts[i - 1]!.endSeconds, 6);
    }
    const total = parts.reduce((n, p) => n + length(p.text), 0);
    for (const p of parts) {
      expect(p.endSeconds - p.startSeconds).toBeCloseTo(
        (length(p.text) / total) * (end - start),
        6,
      );
    }
  });

  it('never overlaps two cues', () => {
    for (let i = 1; i < cues.length; i++) {
      expect(cues[i]!.startSeconds).toBeGreaterThanOrEqual(cues[i - 1]!.endSeconds - 1e-9);
    }
  });
});

describe('toWebVtt (V4)', () => {
  it('writes the header and one block per cue with hh:mm:ss.mmm times', () => {
    const vtt = toWebVtt([
      { startSeconds: 0.3, endSeconds: 2.3, text: 'Here you are.' },
      { startSeconds: 3725.25, endSeconds: 3726, text: 'Row one\nrow two' },
    ]);
    expect(vtt).toBe(
      'WEBVTT\n\n' +
        '00:00:00.300 --> 00:00:02.300\nHere you are.\n\n' +
        '01:02:05.250 --> 01:02:06.000\nRow one\nrow two\n',
    );
  });

  it('writes only the header for no cues', () => {
    expect(toWebVtt([])).toBe('WEBVTT\n');
  });

  it('rounds to the millisecond without carrying an error into the next field', () => {
    expect(toWebVtt([{ startSeconds: 59.9996, endSeconds: 60, text: 'x' }])).toContain(
      '00:01:00.000 --> 00:01:00.000',
    );
  });

  it('escapes the characters WebVTT cue text cannot hold literally', () => {
    const vtt = toWebVtt([{ startSeconds: 0, endSeconds: 1, text: 'a < b & c --> d' }]);
    expect(vtt).toContain('\na &lt; b &amp; c --&gt; d\n');
  });
});
