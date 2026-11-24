/**
 * The script's vocabulary (ADR 0026). A lesson video is a list of beats; a beat is one scene plus
 * the lines spoken over it. Scene parameters live in `scenes/specs.ts`; this module only knows
 * what every beat shares, so the pipeline stays independent of what any scene draws.
 */

/** One spoken sentence. Its id is assigned from its position: `<beat id>.<1-based index>`. */
export interface LineSpec {
  /** What the captions show. */
  text: string;
  /** What the voice says when it differs from the captions, e.g. "H T T P one point one". */
  spoken?: string;
  /** Names this line's first frame so the scene can start an animation on it. */
  cue?: string;
}

/** Which part of the lesson a beat explains: a section number, or the title and end cards. */
export type Section = 'title' | 'end' | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface BeatSpec<Scene = unknown> {
  id: string;
  section: Section;
  scene: Scene;
  lines: LineSpec[];
  /** Silent seconds after the last line: the pause-and-think moment. */
  holdSeconds?: number;
}

/** A line with its assigned id. */
export interface ScriptLine extends LineSpec {
  id: string;
}

/** The voice settings a line's audio depends on. Changing either re-voices every line. */
export interface VoiceSettings {
  voice: string;
  speed: number;
}

/** `public/voice/manifest.json`: audio length per voice key. */
export type VoiceManifest = Record<string, { seconds: number }>;

export interface TimedLine {
  id: string;
  text: string;
  /** First frame, counted from the start of the beat. */
  from: number;
  durationInFrames: number;
}

export interface TimedBeat {
  id: string;
  /** First frame, counted from the start of the video. */
  from: number;
  durationInFrames: number;
  lines: TimedLine[];
  /** Cue name → first frame of the line that names it, counted from the start of the beat. */
  cues: Record<string, number>;
}

export interface Timeline {
  fps: number;
  durationInFrames: number;
  beats: TimedBeat[];
}

export interface CaptionCue {
  startSeconds: number;
  endSeconds: number;
  /** One or two rows joined by "\n". */
  text: string;
}

/** One lesson's video: its script, its voice, and the output name (also the composition id). */
export interface LessonVideo {
  name: string;
  script: readonly BeatSpec[];
  settings: VoiceSettings;
  fps: number;
}
