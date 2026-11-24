import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { lessons } from '../src/lessons';
import { recordings } from '../src/lessons/recordings';
import type { LessonVideo, Timeline } from '../src/pipeline/types';
import { edgeSynthesize } from './edge';
import { APP_DIR, OUT_DIR, VOICE_DIR } from './paths';
import { renderLesson } from './renderLesson';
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
  const recording = recordings[id];
  const lesson: LessonVideo | undefined = recording ?? lessons[id];
  if (!lesson) throw new Error(`No lesson or recording "${id}".`);

  const props = (timeline: Timeline): Record<string, unknown> => {
    if (!recording) return { lessonId: id, timeline };
    const planFile = join(APP_DIR, 'public', 'recordings', id, 'plan.json');
    const plan: unknown = JSON.parse(readFileSync(planFile, 'utf8'));
    return { recordingId: id, timeline, plan };
  };
  const voice = recording
    ? async () => {
        await voiceLines({
          lines: recording.script.flatMap((b) => b.lines),
          settings: recording.settings,
          dir: VOICE_DIR,
          synthesize: edgeSynthesize,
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
