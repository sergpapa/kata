import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCaptions, toWebVtt } from '../src/pipeline/captions';
import { buildTimeline, secondsFromManifest } from '../src/pipeline/timeline';
import type { LessonVideo, Timeline } from '../src/pipeline/types';
import { readManifest } from './voiceCache';

/**
 * Voices, then renders, then writes captions (V1). The timeline is built from the manifest
 * before the renderer is called, so a line with no audio stops the run without a frame drawn or
 * a caption file written (V5). The voice and render steps are injected: the real ones need the
 * Kokoro model and a headless browser.
 */
export async function renderLesson(options: {
  lesson: LessonVideo;
  voiceDir: string;
  outDir: string;
  voice: () => Promise<void>;
  render: (timeline: Timeline, outFile: string) => Promise<void>;
}): Promise<void> {
  const { lesson, voiceDir, outDir, voice, render } = options;
  await voice();
  const manifest = readManifest(voiceDir);
  const timeline = buildTimeline(
    lesson.script,
    secondsFromManifest(manifest, lesson.settings),
    lesson.fps,
  );
  mkdirSync(outDir, { recursive: true });
  await render(timeline, join(outDir, `${lesson.name}.mp4`));
  writeFileSync(join(outDir, `${lesson.name}.vtt`), toWebVtt(buildCaptions(timeline)));
}
