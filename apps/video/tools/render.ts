import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { lessons } from '../src/lessons';
import { recordings } from '../src/lessons/recordings';
import type { LessonVideo, Timeline } from '../src/pipeline/types';
import { checkPlanMatches } from '../src/recording/plan';
import type { Plan } from '../src/recording/RecordingVideo';
import { APP_DIR, OUT_DIR, VOICE_DIR } from './paths';
import { renderLesson } from './renderLesson';
import { synthesize } from './synthesize';
import { voiceLesson } from './voice';
import { voiceLines } from './voiceCache';

/**
 * `npm run video:render -- <lesson or recording>`: voices missing lines, renders the MP4 locally
 * with Remotion's headless Chrome, and writes the WebVTT captions beside it (V1, R7). A recording
 * must have been recorded first (`npm run video:record`), which writes the plan it composites.
 * Nothing here calls a paid service or renders in the cloud.
 */
async function main() {
  const id = process.argv[2];
  if (!id)
    throw new Error('Name a lesson or recording, e.g. `npm run video:render -- fsse-05-network`.');
  const recording = Object.hasOwn(recordings, id) ? recordings[id] : undefined;
  const lesson: LessonVideo | undefined =
    recording ?? (Object.hasOwn(lessons, id) ? lessons[id] : undefined);
  if (!lesson) {
    const known = [...Object.keys(lessons), ...Object.keys(recordings)].join(', ');
    throw new Error(`No lesson or recording "${id}". Known: ${known}.`);
  }

  // A recording's plan is checked before anything is voiced or bundled: missing, or made for
  // another version of the script, it fails here with the command that fixes it.
  let plan: Plan | undefined;
  if (recording) {
    const planFile = join(APP_DIR, 'public', 'recordings', id, 'plan.json');
    if (!existsSync(planFile)) {
      throw new Error(
        `"${id}" has not been recorded. Record it first: npm run video:record -- ${id}`,
      );
    }
    plan = JSON.parse(readFileSync(planFile, 'utf8')) as Plan;
    checkPlanMatches(plan.signature, recording.script, recording.settings, id);
  }
  const props = (timeline: Timeline): Record<string, unknown> =>
    recording ? { recordingId: id, timeline, plan } : { lessonId: id, timeline };
  const voice = recording
    ? async () => {
        await voiceLines({
          lines: recording.script.flatMap((b) => b.lines),
          settings: recording.settings,
          dir: VOICE_DIR,
          synthesize,
        });
      }
    : voiceLesson;

  await renderLesson({
    lesson,
    voiceDir: VOICE_DIR,
    outDir: OUT_DIR,
    voice,
    render: async (timeline: Timeline, outFile: string) => {
      console.log(`Bundling ${id}…`);
      const serveUrl = await bundle({
        entryPoint: join(APP_DIR, 'src', 'index.ts'),
        publicDir: join(APP_DIR, 'public'),
      });
      const inputProps = props(timeline);
      const composition = await selectComposition({ serveUrl, id: lesson.name, inputProps });
      let shown = -1;
      await renderMedia({
        composition,
        serveUrl,
        codec: 'h264',
        outputLocation: outFile,
        inputProps,
        onProgress: ({ progress }) => {
          const pct = Math.floor(progress * 10) * 10;
          if (pct !== shown) {
            shown = pct;
            console.log(`  rendered ${pct}%`);
          }
        },
      });
      console.log(`Wrote ${outFile}`);
    },
  });
  console.log(`Wrote ${join(OUT_DIR, `${lesson.name}.vtt`)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
