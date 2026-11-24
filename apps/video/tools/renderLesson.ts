import type { BeatSpec, Timeline, VoiceSettings } from '../src/pipeline/types';

export interface LessonVideo {
  name: string;
  script: readonly BeatSpec[];
  settings: VoiceSettings;
  fps: number;
}

export async function renderLesson(_options: {
  lesson: LessonVideo;
  voiceDir: string;
  outDir: string;
  voice: () => Promise<void>;
  render: (timeline: Timeline, outFile: string) => Promise<void>;
}): Promise<void> {
  throw new Error('not implemented');
}
