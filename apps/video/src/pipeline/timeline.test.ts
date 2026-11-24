import { describe, expect, it } from 'vitest';
import { buildTimeline, scriptLines, secondsFromManifest } from './timeline';
import type { BeatSpec, ScriptLine, VoiceSettings } from './types';
import { voiceKey } from './voiceKey';

const FPS = 30;

/** Audio lengths keyed by line id, standing in for the voice manifest. */
function secondsFrom(table: Record<string, number>) {
  return (line: ScriptLine) => table[line.id];
}

const beats: BeatSpec[] = [
  {
    id: 'ask',
    section: 1,
    scene: {},
    lines: [{ text: 'First sentence.' }, { text: 'Second, with a cue.', cue: 'menu' }],
    holdSeconds: 1,
  },
  { id: 'answer', section: 1, scene: {}, lines: [{ text: 'Only line.', cue: 'answered' }] },
];
const lengths = { 'ask.1': 2, 'ask.2': 1.01, 'answer.1': 1 };

describe('scriptLines', () => {
  it('numbers each line from 1 under its beat id', () => {
    expect(scriptLines(beats[0]!).map((l) => l.id)).toEqual(['ask.1', 'ask.2']);
  });
});

describe('buildTimeline at 30 fps (V3)', () => {
  const timeline = buildTimeline(beats, secondsFrom(lengths), FPS);

  it('starts the first line after a 0.3 s lead-in and spaces lines 0.25 s apart, rounded up', () => {
    const [first, second] = timeline.beats[0]!.lines;
    expect(first).toMatchObject({ id: 'ask.1', from: 9, durationInFrames: 60 });
    // 9 + 60 + ceil(7.5) = 77; ceil(1.01 * 30) = 31
    expect(second).toMatchObject({ id: 'ask.2', from: 77, durationInFrames: 31 });
  });

  it('ends a beat 0.6 s after its last line plus its hold', () => {
    // 77 + 31 + 18 tail + 30 hold
    expect(timeline.beats[0]).toMatchObject({ id: 'ask', from: 0, durationInFrames: 156 });
  });

  it('places each beat directly after the one before and sums the video length', () => {
    expect(timeline.beats[1]).toMatchObject({
      id: 'answer',
      from: 156,
      durationInFrames: 9 + 30 + 18,
    });
    expect(timeline.durationInFrames).toBe(156 + 57);
    expect(timeline.fps).toBe(FPS);
  });

  it('counts line frames from the start of their own beat, not the video', () => {
    expect(timeline.beats[1]!.lines[0]).toMatchObject({
      id: 'answer.1',
      from: 9,
      durationInFrames: 30,
    });
  });

  it('puts a cue on the first frame of the line that names it, relative to its beat', () => {
    expect(timeline.beats[0]!.cues).toEqual({ menu: 77 });
    expect(timeline.beats[1]!.cues).toEqual({ answered: 9 });
  });

  it('carries the caption text, not the spoken override', () => {
    const t = buildTimeline(
      [
        {
          id: 'b',
          section: 4,
          scene: {},
          lines: [{ text: 'HTTP/1.1', spoken: 'H T T P one point one' }],
        },
      ],
      () => 1,
      FPS,
    );
    expect(t.beats[0]!.lines[0]!.text).toBe('HTTP/1.1');
  });

  it('gives a beat with no lines its lead-in, tail and hold', () => {
    const t = buildTimeline(
      [{ id: 'pause', section: 1, scene: {}, lines: [], holdSeconds: 2 }],
      () => 1,
      FPS,
    );
    expect(t.beats[0]!.durationInFrames).toBe(9 + 18 + 60);
  });
});

describe('buildTimeline rounding (V3)', () => {
  it.each([
    [0.1, 3],
    [0.7, 21],
    [2.3, 69],
    [3.3, 99],
    [4.1, 123], // 4.1 * 30 = 122.99999999999999
    [8.3, 249], // 8.3 * 30 = 249.00000000000003: a float error must not add a frame
    [6.81, 205],
  ])('makes a %s s line %i frames at 30 fps', (seconds, frames) => {
    const t = buildTimeline(
      [{ id: 'b', section: 2, scene: {}, lines: [{ text: 'x' }] }],
      () => seconds,
      FPS,
    );
    expect(t.beats[0]!.lines[0]!.durationInFrames).toBe(frames);
  });

  it('rounds a hold the same way', () => {
    const t = buildTimeline(
      [{ id: 'b', section: 2, scene: {}, lines: [], holdSeconds: 8.3 }],
      () => 1,
      FPS,
    );
    expect(t.beats[0]!.durationInFrames).toBe(9 + 18 + 249);
  });

  it('derives every gap from the frame rate rather than assuming 30 fps', () => {
    const t = buildTimeline(beats, secondsFrom(lengths), 24);
    // lead-in ceil(7.2) = 8, gap ceil(6) = 6, tail ceil(14.4) = 15, hold 24
    expect(t.beats[0]!.lines.map((l) => [l.from, l.durationInFrames])).toEqual([
      [8, 48],
      [62, 25],
    ]);
    expect(t.beats[0]!.durationInFrames).toBe(62 + 25 + 15 + 24);
    expect(t.beats[1]).toMatchObject({ from: 126, durationInFrames: 8 + 24 + 15 });
    expect(t.beats[1]!.cues).toEqual({ answered: 8 });
    expect(t.durationInFrames).toBe(126 + 47);
    expect(t.fps).toBe(24);
  });
});

describe('buildTimeline refuses an inconsistent script', () => {
  it('names every line with no audio and says how to make it (V5)', () => {
    const run = () => buildTimeline(beats, secondsFrom({ 'ask.2': 1 }), FPS);
    expect(run).toThrow(/ask\.1/);
    expect(run).toThrow(/answer\.1/);
    expect(run).toThrow(/npm run video:voice/);
    expect(run).not.toThrow(/ask\.2/);
  });

  it('rejects two lines in one beat naming the same cue, naming the beat and the cue', () => {
    const dup: BeatSpec[] = [
      {
        id: 'dup-beat',
        section: 3,
        scene: {},
        lines: [
          { text: 'a', cue: 'twice' },
          { text: 'b', cue: 'twice' },
        ],
      },
    ];
    const run = () => buildTimeline(dup, () => 1, FPS);
    expect(run).toThrow(/dup-beat/);
    expect(run).toThrow(/twice/);
  });

  it('rejects two beats with the same id, naming it', () => {
    const twice: BeatSpec[] = [
      { id: 'repeated-id', section: 1, scene: {}, lines: [{ text: 'a' }] },
      { id: 'repeated-id', section: 2, scene: {}, lines: [{ text: 'b' }] },
    ];
    expect(() => buildTimeline(twice, () => 1, FPS)).toThrow(/repeated-id/);
  });
});

describe('secondsFromManifest: the manifest lookup the render uses (V5)', () => {
  const settings: VoiceSettings = { voice: 'af_heart', speed: 1 };
  const line = (text: string): ScriptLine => ({ id: 'x.1', text });

  it("finds a line's audio length under its voice key", () => {
    const manifest = { [voiceKey({ text: 'Hello.' }, settings)]: { seconds: 1.5 } };
    expect(secondsFromManifest(manifest, settings)(line('Hello.'))).toBe(1.5);
  });

  it('treats a missing key, zero, a negative or a non-finite length as no audio', () => {
    const key = voiceKey({ text: 'Hello.' }, settings);
    expect(secondsFromManifest({}, settings)(line('Hello.'))).toBeUndefined();
    for (const seconds of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(secondsFromManifest({ [key]: { seconds } }, settings)(line('Hello.'))).toBeUndefined();
    }
  });

  it('makes buildTimeline name the line whose key the manifest lacks', () => {
    const script: BeatSpec[] = [
      { id: 'ask', section: 1, scene: {}, lines: [{ text: 'Hello.' }, { text: 'Again.' }] },
    ];
    const manifest = { [voiceKey({ text: 'Again.' }, settings)]: { seconds: 1 } };
    const run = () => buildTimeline(script, secondsFromManifest(manifest, settings), FPS);
    expect(run).toThrow(/ask\.1/);
    expect(run).not.toThrow(/ask\.2/);
  });
});
