import type { BeatSpec, LessonVideo } from '../pipeline/types';
import type { SceneSpec } from '../scenes/specs';
import { VIDEO } from '../theme';
import { script as fsse01 } from './fsse-01/script';
import { script as fsse01Preview } from './fsse-01-preview/script';

export interface Lesson extends LessonVideo {
  script: readonly BeatSpec<SceneSpec>[];
  /** The visual look: `paper` (line art, the owner's choice) or `dark` (the slice 1 video). */
  look: 'dark' | 'paper';
  /** Shown in each scene's header, e.g. "Lesson 1". */
  label: string;
  /** Header text per lesson section. */
  sections: Record<number, string>;
}

/** Every lesson with a video, by the id the commands take: `npm run video:render -- fsse-01`. */
export const lessons: Record<string, Lesson> = {
  'fsse-01': {
    name: 'fsse-lesson-01',
    look: 'dark',
    label: 'Lesson 1',
    script: fsse01,
    settings: { voice: 'af_heart', speed: 1 },
    fps: VIDEO.fps,
    sections: {
      1: 'Asking for a menu',
      2: 'Client and server',
      3: 'Why agreed rules',
      4: 'Reading a request',
      5: 'Reading a response',
      6: 'No dinner menu',
      7: 'The whole exchange',
      8: 'Where the comparison stops',
    },
  },

  /** Slice 1b: the opening redone in the engagement style, for the owner to judge first. */
  'fsse-01-preview': {
    name: 'fsse-lesson-01-preview',
    look: 'paper',
    label: 'Lesson 1',
    script: fsse01Preview,
    // Microsoft's Andrew through edge-tts, 5% quicker: the owner's pick of the bake-off.
    settings: { voice: 'en-US-AndrewMultilingualNeural', speed: 1.05 },
    fps: VIDEO.fps,
    sections: { 1: 'Asking for a menu', 2: 'Client and server' },
  },
};

/** The lesson a command or composition names; an unknown id lists the known ones. */
export function lessonById(id: string): Lesson {
  const lesson = lessons[id];
  if (!lesson) {
    throw new Error(`No lesson video "${id}". Known: ${Object.keys(lessons).join(', ')}.`);
  }
  return lesson;
}
