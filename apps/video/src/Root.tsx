import { Composition, staticFile } from 'remotion';
import { LessonVideo, type LessonVideoProps } from './LessonVideo';
import { lessons } from './lessons';
import { recordings } from './lessons/recordings';
import { checkPlanMatches } from './recording/plan';
import { type Plan, RecordingVideo, type RecordingVideoProps } from './recording/RecordingVideo';
import { buildTimeline, secondsFromManifest } from './pipeline/timeline';
import type { VoiceManifest } from './pipeline/types';
import { NIGHT, PAPER } from './style/LineCharacter';
import { StyleTest } from './style/StyleTest';
import { VIDEO } from './theme';

async function loadManifest(): Promise<VoiceManifest> {
  const response = await fetch(staticFile('voice/manifest.json'));
  return response.ok ? ((await response.json()) as VoiceManifest) : {};
}

/** A recording's plan, or a refusal that says how to make one. */
async function loadPlan(id: string): Promise<Plan> {
  const response = await fetch(staticFile(`recordings/${id}/plan.json`));
  if (!response.ok) {
    throw new Error(
      `"${id}" has not been recorded. Record it first: npm run video:record -- ${id}`,
    );
  }
  return (await response.json()) as Plan;
}

/**
 * One composition per lesson. Its length comes from the voice: `calculateMetadata` builds the
 * timeline from the manifest, and refuses (naming every unvoiced line) if any line has no audio.
 * The render command passes in the timeline it already checked, so both always agree.
 */
export function Root() {
  return (
    <>
      {Object.entries(lessons).map(([id, lesson]) => (
        <Composition
          key={id}
          id={lesson.name}
          component={LessonVideo}
          width={VIDEO.width}
          height={VIDEO.height}
          fps={lesson.fps}
          durationInFrames={1}
          defaultProps={{ lessonId: id } satisfies LessonVideoProps}
          calculateMetadata={async ({ props }) => {
            const timeline =
              props.timeline ??
              buildTimeline(
                lesson.script,
                secondsFromManifest(await loadManifest(), lesson.settings),
                lesson.fps,
              );
            return { durationInFrames: timeline.durationInFrames, props: { ...props, timeline } };
          }}
        />
      ))}
      {/* Recorded lesson moments: real page and DevTools, composited (spec lesson-recordings.md). */}
      {Object.entries(recordings).map(([id, recording]) => (
        <Composition
          key={id}
          id={recording.name}
          component={RecordingVideo}
          width={VIDEO.width}
          height={VIDEO.height}
          fps={recording.fps}
          durationInFrames={1}
          defaultProps={{ recordingId: id } satisfies RecordingVideoProps}
          calculateMetadata={async ({ props }) => {
            const timeline =
              props.timeline ??
              buildTimeline(
                recording.script,
                secondsFromManifest(await loadManifest(), recording.settings),
                recording.fps,
              );
            const plan = props.plan ?? (await loadPlan(id));
            checkPlanMatches(plan.signature, recording.script, recording.settings, id);
            return {
              durationInFrames: timeline.durationInFrames,
              props: { ...props, timeline, plan },
            };
          }}
        />
      ))}
      {/* Style tests for the line-art direction: six seconds each, on paper and on Kata navy. */}
      <Composition
        id="style-test-paper"
        component={StyleTest}
        width={VIDEO.width}
        height={VIDEO.height}
        fps={VIDEO.fps}
        durationInFrames={180}
        defaultProps={{ theme: PAPER }}
      />
      <Composition
        id="style-test-night"
        component={StyleTest}
        width={VIDEO.width}
        height={VIDEO.height}
        fps={VIDEO.fps}
        durationInFrames={180}
        defaultProps={{ theme: NIGHT }}
      />
    </>
  );
}
