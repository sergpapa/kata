import type { LessonVideo } from '../pipeline/types';
import type { Area, RecordingBeat } from '../recording/types';
import { VIDEO } from '../theme';
import { kit as fsse05Kit, script as fsse05Network } from './fsse-05-network/script';

/** A narrated recording of a real browser and its DevTools (spec `lesson-recordings.md`). */
export interface Recording extends LessonVideo {
  script: readonly RecordingBeat[];
  /** The lesson's kit: its folder (from the repo root), the port it listens on, the page to open. */
  kit: { dir: string; port: number; page: string };
  /** Where each recording sits in the 1920×1080 composite; each is recorded at exactly this size. */
  layout: { page: Area; devtools: Area };
  /**
   * CSS zoom on each recorded page's root, like browser zoom: it lays out narrower and draws this
   * many times larger, so DevTools' small text is readable while the screencast keeps its full,
   * sharp size.
   */
  zoom: { page: number; devtools: number };
}

/** Page on the left and DevTools docked on the right, as a learner sees them (spec assumption). */
const DOCKED = {
  page: { x: 0, y: 0, width: 800, height: 1080, recordedWidth: 800, recordedHeight: 1080 },
  devtools: { x: 800, y: 0, width: 1120, height: 1080, recordedWidth: 1120, recordedHeight: 1080 },
};

/** Every recording, by the id the commands take: `npm run video:record -- fsse-05-network`. */
export const recordings: Record<string, Recording> = {
  'fsse-05-network': {
    name: 'fsse-lesson-05-network',
    script: fsse05Network,
    kit: fsse05Kit,
    layout: DOCKED,
    zoom: { page: 1.2, devtools: 1.35 },
    settings: { voice: 'en-US-AndrewMultilingualNeural', speed: 1.05 },
    fps: VIDEO.fps,
  },
};
