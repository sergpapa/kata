import { describe, expect, it } from 'vitest';
import type { Timeline } from '../pipeline/types';
import {
  findOverruns,
  frameDurations,
  mapBox,
  outputFrameSources,
  scheduleActions,
} from './schedule';
import type { Area, RecordingBeat } from './types';

const beats: RecordingBeat[] = [
  {
    id: 'open',
    section: 3,
    scene: { kind: 'recording' },
    lines: [
      { text: 'Here is the page.', action: { kind: 'goto', path: '/cafe' } },
      { text: 'Open the Network tab.', action: { kind: 'openNetwork' } },
    ],
  },
  {
    id: 'load',
    section: 4,
    scene: { kind: 'recording' },
    lines: [{ text: 'Reload.', action: { kind: 'reload' } }],
  },
];

const timeline: Timeline = {
  fps: 30,
  durationInFrames: 400,
  beats: [
    {
      id: 'open',
      from: 0,
      durationInFrames: 200,
      cues: {},
      lines: [
        { id: 'open.1', text: 'Here is the page.', from: 9, durationInFrames: 60 },
        { id: 'open.2', text: 'Open the Network tab.', from: 77, durationInFrames: 90 },
      ],
    },
    {
      id: 'load',
      from: 200,
      durationInFrames: 200,
      cues: {},
      lines: [{ id: 'load.1', text: 'Reload.', from: 9, durationInFrames: 30 }],
    },
  ],
};

describe('scheduleActions (R3: the voice sets the schedule)', () => {
  it('runs each action at its line’s start, in milliseconds from the plan’s start', () => {
    const schedule = scheduleActions(beats, timeline);
    expect(schedule.map(({ lineId, action }) => ({ lineId, action }))).toEqual([
      { lineId: 'open.1', action: { kind: 'goto', path: '/cafe' } },
      { lineId: 'open.2', action: { kind: 'openNetwork' } },
      { lineId: 'load.1', action: { kind: 'reload' } },
    ]);
    const expected = [9, 77, 209].map((frame) => (frame * 1000) / 30);
    schedule.forEach((s, i) => expect(s.atMs).toBeCloseTo(expected[i]!, 6));
  });

  it('uses the timeline’s own frame rate', () => {
    const at24 = { ...timeline, fps: 24 };
    const expected = [9, 77, 209].map((frame) => (frame * 1000) / 24);
    scheduleActions(beats, at24).forEach((s, i) => expect(s.atMs).toBeCloseTo(expected[i]!, 6));
  });

  it('refuses a timeline whose lines go backwards, naming the line', () => {
    const first = timeline.beats[0]!;
    const backwards: Timeline = {
      ...timeline,
      beats: [
        { ...first, lines: [first.lines[0]!, { ...first.lines[1]!, from: 5 }] },
        timeline.beats[1]!,
      ],
    };
    expect(() => scheduleActions(beats, backwards)).toThrow(/open\.2/);
  });

  it('refuses a timeline built from a different script, naming where it differs', () => {
    const [first, second] = [timeline.beats[0]!, timeline.beats[1]!];
    const stale = { ...timeline, beats: [first] };
    expect(() => scheduleActions(beats, stale)).toThrow(/timeline/i);
    const renamed = { ...timeline, beats: [{ ...first, id: 'other' }, second] };
    expect(() => scheduleActions(beats, renamed)).toThrow(/open/);
    const fewer = { ...timeline, beats: [{ ...first, lines: first.lines.slice(0, 1) }, second] };
    expect(() => scheduleActions(beats, fewer)).toThrow(/open/);
    const reworded = {
      ...timeline,
      beats: [first, { ...second, lines: [{ ...second.lines[0]!, text: 'Something else.' }] }],
    };
    expect(() => scheduleActions(beats, reworded)).toThrow(/load\.1/);
  });
});

describe('frameDurations (R4: each captured frame shown for exactly as long as it was on screen)', () => {
  const total = (list: { seconds: number }[]) => list.reduce((n, f) => n + f.seconds, 0);

  it('shows each frame from its capture time until the next, within the plan’s span', () => {
    // Frames captured at 0, 1000 and 2500 ms; the plan runs from 500 to 3000 ms.
    expect(frameDurations([0, 1000, 2500], 500, 3000)).toEqual([
      { frame: 0, seconds: 0.5 },
      { frame: 1, seconds: 1.5 },
      { frame: 2, seconds: 0.5 },
    ]);
  });

  it('covers the whole span exactly, so the video starts at the plan’s start and lasts as long', () => {
    const list = frameDurations([3, 400, 401, 1330, 2999.5, 5000], 100, 4100);
    expect(total(list)).toBeCloseTo(4, 9);
  });

  it('shows the first frame from the start when nothing was captured before it', () => {
    expect(frameDurations([800, 1600], 500, 2000)).toEqual([
      { frame: 0, seconds: 1.1 },
      { frame: 1, seconds: 0.4 },
    ]);
  });

  it('uses only the last frame captured before the start, and drops frames after the end', () => {
    expect(frameDurations([0, 100, 200, 900, 5000], 300, 1000)).toEqual([
      { frame: 2, seconds: 0.6 },
      { frame: 3, seconds: 0.1 },
    ]);
  });

  it('drops a frame replaced at the same moment it arrived', () => {
    expect(frameDurations([0, 500, 500, 900], 0, 1000)).toEqual([
      { frame: 0, seconds: 0.5 },
      { frame: 2, seconds: 0.4 },
      { frame: 3, seconds: 0.1 },
    ]);
  });

  it('refuses a recording with no frames, or frames out of order', () => {
    expect(() => frameDurations([], 0, 1000)).toThrow(/no frames/i);
    expect(() => frameDurations([0, 500, 400], 0, 1000)).toThrow(/order/i);
  });

  it('starts with a frame captured exactly at the start, with no leftover before it', () => {
    expect(frameDurations([0, 500, 1000], 500, 1500)).toEqual([
      { frame: 1, seconds: 0.5 },
      { frame: 2, seconds: 0.5 },
    ]);
  });

  it('never shows a frame captured exactly at the end', () => {
    expect(frameDurations([0, 600, 1000], 0, 1000)).toEqual([
      { frame: 0, seconds: 0.6 },
      { frame: 1, seconds: 0.4 },
    ]);
  });

  it('shows a single frame for the whole span, and nothing for an empty span', () => {
    expect(frameDurations([200], 0, 1000)).toEqual([{ frame: 0, seconds: 1 }]);
    expect(frameDurations([0, 500], 700, 700)).toEqual([]);
  });
});

describe('outputFrameSources (R4: one image per output frame, by what was on screen)', () => {
  it('picks, for each output frame, the captured frame on screen at its middle', () => {
    // At 10 fps the output frames' middles are 0.05, 0.15, 0.25, 0.35, 0.45 s.
    const shown = [
      { frame: 4, seconds: 0.2 },
      { frame: 7, seconds: 0.3 },
    ];
    expect(outputFrameSources(shown, 10, 5)).toEqual([4, 4, 7, 7, 7]);
  });

  it('switches frame exactly where a segment ends', () => {
    expect(
      outputFrameSources(
        [
          { frame: 0, seconds: 0.1 },
          { frame: 1, seconds: 0.1 },
        ],
        10,
        2,
      ),
    ).toEqual([0, 1]);
  });

  it('skips a frame shown for less than one output frame', () => {
    const shown = [
      { frame: 0, seconds: 0.1 },
      { frame: 1, seconds: 0.01 },
      { frame: 2, seconds: 0.19 },
    ];
    expect(outputFrameSources(shown, 10, 3)).toEqual([0, 2, 2]);
  });

  it('always returns `total` frames, repeating the last when float error leaves it a hair short', () => {
    const shown = [
      { frame: 3, seconds: 0.1 },
      { frame: 5, seconds: 0.2 - 1e-12 },
    ];
    expect(outputFrameSources(shown, 10, 3)).toEqual([3, 5, 5]);
    expect(outputFrameSources([{ frame: 9, seconds: 2 }], 30, 60)).toEqual(Array(60).fill(9));
  });

  it('refuses to build a video from nothing', () => {
    expect(() => outputFrameSources([], 30, 10)).toThrow(/nothing/i);
  });
});

describe('mapBox (R5: outlines sit on what they point at)', () => {
  const devtools: Area = {
    x: 800,
    y: 0,
    width: 1120,
    height: 1080,
    recordedWidth: 1120,
    recordedHeight: 1080,
  };

  it('moves a box from recording pixels into the composite and adds the margin', () => {
    expect(mapBox({ x: 100, y: 200, width: 50, height: 20 }, devtools, 6)).toEqual({
      x: 894,
      y: 194,
      width: 62,
      height: 32,
    });
  });

  it('scales each axis by its own factor, then moves the box, then adds the margin in composite pixels', () => {
    // x scales by 960/1920 = 0.5, y by 540/1350 = 0.4; the area starts at (100, 50).
    const shown: Area = {
      x: 100,
      y: 50,
      width: 960,
      height: 540,
      recordedWidth: 1920,
      recordedHeight: 1350,
    };
    expect(mapBox({ x: 200, y: 250, width: 100, height: 50 }, shown, 4)).toEqual({
      x: 196,
      y: 146,
      width: 58,
      height: 28,
    });
  });

  it('gives a box entirely outside the area no size, never a negative one', () => {
    const outside = mapBox({ x: 3000, y: 3000, width: 10, height: 10 }, devtools, 6);
    expect(outside.width).toBe(0);
    expect(outside.height).toBe(0);
  });

  it('clamps the outline to the area its recording occupies', () => {
    expect(mapBox({ x: -20, y: 1070, width: 1200, height: 40 }, devtools, 6)).toEqual({
      x: 800,
      y: 1064,
      width: 1120,
      height: 16,
    });
  });
});

describe('findOverruns (R8: an action may not run into the next line)', () => {
  const schedule = [
    { lineId: 'a.1', atMs: 0, action: { kind: 'focus' } as const },
    { lineId: 'a.2', atMs: 1000, action: { kind: 'focus' } as const },
    { lineId: 'a.3', atMs: 2000, action: { kind: 'focus' } as const },
  ];

  it('names nothing when every action finished by the time the next line began', () => {
    expect(findOverruns(schedule, [400, 1999, 2500])).toEqual([]);
    // Finishing exactly as the next line starts is not running into it.
    expect(findOverruns(schedule, [1000, 2000, 2500])).toEqual([]);
  });

  it('never names the last line, however long its action took, and names nothing for no lines', () => {
    expect(findOverruns(schedule, [10, 20, 999_999])).toEqual([]);
    expect(findOverruns([], [])).toEqual([]);
  });

  it('names each line whose action was still running when the next line began', () => {
    expect(findOverruns(schedule, [1001, 1500, 2500])).toEqual(['a.1']);
    expect(findOverruns(schedule, [1200, 2100, 9000])).toEqual(['a.1', 'a.2']);
  });

  it('refuses a list of finish times that does not match the schedule', () => {
    expect(() => findOverruns(schedule, [1, 2])).toThrow(/3.*2|2.*3/);
  });
});
