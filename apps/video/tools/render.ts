import { join } from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import type { Timeline } from '../src/pipeline/types';
import { APP_DIR, lessonFromArgs, OUT_DIR, VOICE_DIR } from './paths';
import { renderLesson } from './renderLesson';
import { voiceLesson } from './voice';

/**
 * `npm run video:render -- <lesson>`: voices missing lines, renders the MP4 locally with
 * Remotion's headless Chrome, and writes the WebVTT captions beside it (V1). Nothing here calls
 * a paid service or renders in the cloud.
 */
async function main() {
  const { id, lesson } = lessonFromArgs();
  await renderLesson({
    lesson,
    voiceDir: VOICE_DIR,
    outDir: OUT_DIR,
    voice: voiceLesson,
    render: async (timeline: Timeline, outFile: string) => {
      console.log(`Bundling ${id}…`);
      const serveUrl = await bundle({
        entryPoint: join(APP_DIR, 'src', 'index.ts'),
        publicDir: join(APP_DIR, 'public'),
      });
      const inputProps = { lessonId: id, timeline };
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
