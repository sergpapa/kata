import {
  AbsoluteFill,
  Audio,
  interpolate,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import { recordings } from '../lessons/recordings';
import { scriptLines } from '../pipeline/timeline';
import type { Timeline } from '../pipeline/types';
import { voiceKey } from '../pipeline/voiceKey';
import { paperColor } from '../theme';
import type { SignedLine } from './plan';
import { mapBox } from './schedule';
import type { Area, Box } from './types';

/**
 * What the record command wrote beside the two recordings. Both recordings start at the plan's
 * start and keep real time (R4), so they need no offset; only the outline boxes are carried.
 */
export interface Plan {
  /** What was recorded: each line's voice key, checked against the script before a render. */
  signature: SignedLine[];
  /** Line id → the box its focus outline goes round, in its own recording's pixels. */
  boxes: Record<string, { on: 'page' | 'devtools'; box: Box }>;
}

export interface RecordingVideoProps extends Record<string, unknown> {
  recordingId: string;
  timeline?: Timeline;
  plan?: Plan;
}

const MARGIN = 8;

/** A lime outline round what a line is about, easing in as the line starts (R5). */
function Outline({ box }: { box: Box }) {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        position: 'absolute',
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        borderRadius: 10,
        border: `5px solid ${paperColor.accent}`,
        boxShadow: `0 0 0 3px ${paperColor.ink}, 0 0 28px rgba(199, 224, 90, 0.55)`,
        opacity: p,
        transform: `scale(${1.06 - 0.06 * p})`,
      }}
    />
  );
}

/**
 * A recorded lesson moment (spec `lesson-recordings.md`): the real page on the left and Chrome's
 * real DevTools on the right, each placed at the size it was recorded and timed to the wall clock
 * from the plan's start, so an action's frame lands on its line (R4); the voice per line; and an outline round what each line is
 * about, held until the next line begins.
 */
export function RecordingVideo({ recordingId, timeline, plan }: RecordingVideoProps) {
  const recording = recordings[recordingId];
  if (!recording || !timeline || !plan)
    throw new Error(`RecordingVideo needs a recording, a timeline and a plan (${recordingId}).`);
  const { page, devtools } = recording.layout;
  const placed = (area: Area) => ({
    position: 'absolute' as const,
    left: area.x,
    top: area.y,
    width: area.width,
    height: area.height,
  });
  const lines = recording.script.flatMap((beat, b) =>
    scriptLines(beat).map((line, l) => ({
      line,
      beat: timeline.beats[b]!,
      timed: timeline.beats[b]!.lines[l]!,
    })),
  );

  return (
    <AbsoluteFill style={{ background: paperColor.ink }}>
      <OffthreadVideo
        src={staticFile(`recordings/${recordingId}/page.mp4`)}
        muted
        style={placed(page)}
      />
      <OffthreadVideo
        src={staticFile(`recordings/${recordingId}/devtools.mp4`)}
        muted
        style={placed(devtools)}
      />
      <div
        style={{
          position: 'absolute',
          left: devtools.x - 2,
          top: 0,
          width: 4,
          height: 1080,
          background: paperColor.ink,
        }}
      />
      {lines.map(({ line, beat, timed }, i) => {
        const from = beat.from + timed.from;
        const next = lines[i + 1];
        const until = next ? next.beat.from + next.timed.from : timeline.durationInFrames;
        const saved = plan.boxes[line.id];
        return (
          <Sequence
            key={line.id}
            from={from}
            durationInFrames={Math.max(1, until - from)}
            name={line.id}
          >
            {saved && (
              <Outline box={mapBox(saved.box, saved.on === 'page' ? page : devtools, MARGIN)} />
            )}
            <Sequence durationInFrames={timed.durationInFrames} layout="none">
              <Audio src={staticFile(`voice/${voiceKey(line, recording.settings)}.wav`)} />
            </Sequence>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
