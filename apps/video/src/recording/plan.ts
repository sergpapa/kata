import type { VoiceSettings } from '../pipeline/types';
import { scriptLines } from '../pipeline/timeline';
import { voiceKey } from '../pipeline/voiceKey';
import type { RecordingBeat } from './types';

/** A line as recorded: its id and the voice key of exactly what was spoken, in which voice. */
export interface SignedLine {
  lineId: string;
  voiceKey: string;
}

/**
 * What a recording was made for: every line with the voice key of what was spoken. Saved in the
 * plan when recording, so a render can tell the script or voice changed since (code review,
 * 2026-11-24): the screen actions were timed to the old voice, so they would no longer line up.
 */
export function planSignature(
  script: readonly RecordingBeat[],
  settings: VoiceSettings,
): SignedLine[] {
  return script
    .flatMap(scriptLines)
    .map((line) => ({ lineId: line.id, voiceKey: voiceKey(line, settings) }));
}

/** Throws, naming the first differing line and the command that fixes it, if a plan is stale. */
export function checkPlanMatches(
  signature: readonly SignedLine[] | undefined,
  script: readonly RecordingBeat[],
  settings: VoiceSettings,
  id: string,
): void {
  const fix = `Re-record it: npm run video:record -- ${id}`;
  if (!signature) throw new Error(`This recording has no signature, so it may be stale. ${fix}.`);
  const now = planSignature(script, settings);
  const differs = now.find(
    (line, i) => line.lineId !== signature[i]?.lineId || line.voiceKey !== signature[i]?.voiceKey,
  );
  if (differs) throw new Error(`Line ${differs.lineId} changed since this was recorded. ${fix}.`);
  if (now.length !== signature.length) {
    throw new Error(
      `The script has ${now.length} lines but the recording has ${signature.length}. ${fix}.`,
    );
  }
}
