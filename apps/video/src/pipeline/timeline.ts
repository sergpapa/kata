import type { BeatSpec, ScriptLine, Timeline, VoiceManifest, VoiceSettings } from './types';

export function scriptLines(_beat: BeatSpec): ScriptLine[] {
  throw new Error('not implemented');
}

export function secondsFromManifest(
  _manifest: VoiceManifest,
  _settings: VoiceSettings,
): (line: ScriptLine) => number | undefined {
  throw new Error('not implemented');
}

export function buildTimeline(
  _beats: readonly BeatSpec[],
  _secondsOf: (line: ScriptLine) => number | undefined,
  _fps: number,
): Timeline {
  throw new Error('not implemented');
}
