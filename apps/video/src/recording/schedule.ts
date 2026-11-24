import type { Timeline } from '../pipeline/types';
import type { Area, Box, RecordingBeat, ScheduledAction } from './types';

/**
 * When each line's action runs (R3): at the line's first frame, in milliseconds from the plan's
 * start. The voice decided those frames, so the screen changes as the line begins. Refuses a
 * timeline built from a different script rather than acting at the wrong moments.
 */
export function scheduleActions(
  beats: readonly RecordingBeat[],
  timeline: Timeline,
): ScheduledAction[] {
  if (timeline.beats.length !== beats.length) {
    throw new Error(
      `The timeline has ${timeline.beats.length} beats but the script has ${beats.length}.`,
    );
  }
  let last = -1;
  return beats.flatMap((beat, b) => {
    const timed = timeline.beats[b]!;
    if (timed.id !== beat.id || timed.lines.length !== beat.lines.length) {
      throw new Error(`The timeline does not match the script at beat "${beat.id}".`);
    }
    return beat.lines.map((line, l) => {
      const timedLine = timed.lines[l]!;
      if (timedLine.text !== line.text) {
        throw new Error(
          `The timeline does not match the script at line ${timedLine.id}: its words differ.`,
        );
      }
      const atMs = ((timed.from + timedLine.from) * 1000) / timeline.fps;
      if (atMs < last)
        throw new Error(`Line ${timedLine.id} is scheduled before the line ahead of it.`);
      last = atMs;
      return { lineId: timedLine.id, atMs, action: line.action };
    });
  });
}

/**
 * How long to show each captured frame so a recording keeps real time (R4). Chrome's screencast
 * sends a frame only when the page changes, stamped with when it was drawn; each frame is shown
 * from that moment until the next frame replaced it, clipped to the plan's span [start, end].
 * The frame on screen when the plan began is shown from its start, so the video starts exactly
 * at the plan's start and lasts exactly as long. (Playwright's own video recorder ran 14–34%
 * longer than real time here, so it could not be lined up.)
 */
export function frameDurations(
  frameTimesMs: readonly number[],
  startMs: number,
  endMs: number,
): { frame: number; seconds: number }[] {
  if (frameTimesMs.length === 0) throw new Error('A recording with no frames cannot be placed.');
  for (let i = 1; i < frameTimesMs.length; i++) {
    if (frameTimesMs[i]! < frameTimesMs[i - 1]!) {
      throw new Error(`Frames are out of order at frame ${i}.`);
    }
  }
  let first = 0;
  frameTimesMs.forEach((t, i) => {
    if (t <= startMs) first = i;
  });
  const shown: { frame: number; seconds: number }[] = [];
  for (let i = first; i < frameTimesMs.length; i++) {
    if (i !== first && frameTimesMs[i]! >= endMs) break;
    const from = i === first ? startMs : frameTimesMs[i]!;
    const to = Math.min(endMs, frameTimesMs[i + 1] ?? Number.POSITIVE_INFINITY);
    const seconds = (to - from) / 1000;
    if (seconds > 0) shown.push({ frame: i, seconds });
  }
  return shown;
}

/**
 * A box measured in a recording's own pixels, as a focus outline in the composite (R5): scaled by
 * the size the recording is shown at, moved to where it is shown, grown by `margin`, and clamped
 * to that area so an outline never spills onto the other recording.
 */
export function mapBox(box: Box, area: Area, margin: number): Box {
  const sx = area.width / area.recordedWidth;
  const sy = area.height / area.recordedHeight;
  const x = area.x + box.x * sx - margin;
  const y = area.y + box.y * sy - margin;
  const width = box.width * sx + 2 * margin;
  const height = box.height * sy + 2 * margin;
  const left = Math.max(area.x, x);
  const top = Math.max(area.y, y);
  const right = Math.min(area.x + area.width, x + width);
  const bottom = Math.min(area.y + area.height, y + height);
  return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

/**
 * The lines whose action was still running when the next line began (R8). The last line has
 * nothing after it, so it can never overrun.
 */
export function findOverruns(
  schedule: readonly ScheduledAction[],
  finishedAtMs: readonly number[],
): string[] {
  if (finishedAtMs.length !== schedule.length) {
    throw new Error(`Expected ${schedule.length} finish times, got ${finishedAtMs.length}.`);
  }
  return schedule.flatMap((entry, i) => {
    const next = schedule[i + 1];
    return next && finishedAtMs[i]! > next.atMs ? [entry.lineId] : [];
  });
}

/**
 * Which captured frame each output frame shows (R4): the one on screen at the output frame's
 * middle, (k + 0.5) / fps, walking the shown frames' cumulative durations. Always `total` long:
 * when float error leaves the durations a hair short, the last frame repeats. A frame shown for
 * less than an output frame may never be picked, which is how a constant frame rate keeps time.
 */
export function outputFrameSources(
  shown: readonly { frame: number; seconds: number }[],
  fps: number,
  total: number,
): number[] {
  if (shown.length === 0) throw new Error('There is nothing to build a video from.');
  const sources: number[] = [];
  let segment = 0;
  let segmentEnd = shown[0]!.seconds;
  for (let k = 0; k < total; k++) {
    const t = (k + 0.5) / fps;
    while (t > segmentEnd && segment < shown.length - 1) {
      segment++;
      segmentEnd += shown[segment]!.seconds;
    }
    sources.push(shown[segment]!.frame);
  }
  return sources;
}
