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
 * How many frames of a recording to skip (argument order: when the page was created, when the
 * plan started, the frame rate) so its frames line up with the plan (R4). A recording
 * starts when its page is created; the plan starts a little later, once both pages are ready.
 */
export function recordingOffsetFrames(
  createdAtMs: number,
  planStartMs: number,
  fps: number,
): number {
  if (planStartMs < createdAtMs) {
    throw new Error('The plan cannot start before its recording existed.');
  }
  return Math.round(((planStartMs - createdAtMs) / 1000) * fps);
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
