import type {
  BeatSpec,
  ScriptLine,
  TimedBeat,
  TimedLine,
  Timeline,
  VoiceManifest,
  VoiceSettings,
} from './types';
import { voiceKey } from './voiceKey';

/** Spacing around speech (V3): breath before the first line, between lines, after the last. */
const LEAD_IN_SECONDS = 0.3;
const LINE_GAP_SECONDS = 0.25;
const TAIL_SECONDS = 0.6;

/**
 * Seconds to whole frames, rounding up. The tiny allowance keeps a float error such as
 * `8.3 * 30 = 249.00000000000003` from costing a frame; no real audio length is that close
 * above a frame boundary.
 */
function frames(seconds: number, fps: number): number {
  return Math.ceil(seconds * fps - 1e-9);
}

/**
 * A beat's lines with their ids, `<beat id>.<n>` from 1. The ids name lines in errors and in
 * captions; the voice cache keys audio by what is said, never by id.
 */
export function scriptLines(beat: BeatSpec): ScriptLine[] {
  return beat.lines.map((line, i) => ({ ...line, id: `${beat.id}.${i + 1}` }));
}

/**
 * Looks each line's audio length up in the voice manifest. A missing, zero, negative or
 * non-finite length is reported as no audio, so `buildTimeline` refuses it rather than drawing
 * a silent or zero-length line.
 */
export function secondsFromManifest(
  manifest: VoiceManifest,
  settings: VoiceSettings,
): (line: ScriptLine) => number | undefined {
  return (line) => {
    const seconds = manifest[voiceKey(line, settings)]?.seconds;
    return typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0
      ? seconds
      : undefined;
  };
}

/**
 * Lays the script out in frames from the length of each line's audio (V3). Throws before
 * anything is drawn if a line has no audio, a beat id repeats, or a beat names a cue twice.
 */
export function buildTimeline(
  beats: readonly BeatSpec[],
  secondsOf: (line: ScriptLine) => number | undefined,
  fps: number,
): Timeline {
  checkIds(beats);
  const missing = beats.flatMap(scriptLines).filter((line) => secondsOf(line) === undefined);
  if (missing.length > 0) {
    throw new Error(
      `No voice audio for ${missing.length} line(s): ${missing.map((l) => l.id).join(', ')}. ` +
        'Run `npm run video:voice -- <lesson>` to speak them.',
    );
  }

  const leadIn = frames(LEAD_IN_SECONDS, fps);
  const gap = frames(LINE_GAP_SECONDS, fps);
  const tail = frames(TAIL_SECONDS, fps);
  let videoFrame = 0;
  const timed: TimedBeat[] = beats.map((beat) => {
    let cursor = leadIn;
    const cues: Record<string, number> = {};
    const lines: TimedLine[] = scriptLines(beat).map((line, i) => {
      if (i > 0) cursor += gap;
      const durationInFrames = frames(secondsOf(line)!, fps);
      const timedLine = { id: line.id, text: line.text, from: cursor, durationInFrames };
      if (line.cue !== undefined) cues[line.cue] = cursor;
      cursor += durationInFrames;
      return timedLine;
    });
    const durationInFrames = cursor + tail + frames(beat.holdSeconds ?? 0, fps);
    const result = { id: beat.id, from: videoFrame, durationInFrames, lines, cues };
    videoFrame += durationInFrames;
    return result;
  });
  return { fps, durationInFrames: videoFrame, beats: timed };
}

function checkIds(beats: readonly BeatSpec[]) {
  const seen = new Set<string>();
  for (const beat of beats) {
    if (seen.has(beat.id)) throw new Error(`Two beats share the id "${beat.id}".`);
    seen.add(beat.id);
    const cues = new Set<string>();
    for (const line of beat.lines) {
      if (line.cue === undefined) continue;
      if (cues.has(line.cue))
        throw new Error(`Beat "${beat.id}" names the cue "${line.cue}" on two lines.`);
      cues.add(line.cue);
    }
  }
}
