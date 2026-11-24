import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LineSpec, VoiceManifest, VoiceSettings } from '../src/pipeline/types';
import { spokenText, voiceKey } from '../src/pipeline/voiceKey';

export { voiceKey } from '../src/pipeline/voiceKey';

export interface Synthesized {
  wav: Uint8Array;
  seconds: number;
}

/** Speaks one line. Injected so the cache can be tested without the model. */
export type Synthesize = (spoken: string, settings: VoiceSettings) => Promise<Synthesized>;

const MANIFEST = 'manifest.json';

/** The voice manifest in `dir`, or an empty one when no line has been voiced there yet. */
export function readManifest(dir: string): VoiceManifest {
  const path = join(dir, MANIFEST);
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as VoiceManifest) : {};
}

/**
 * Adds one entry to the manifest on disk. It re-reads the file immediately before writing, with
 * no await in between, so a second run voicing into the same directory at the same time keeps its
 * entries (code review, 2026-11-24). Write-then-rename means a crash never leaves half a file.
 */
function recordEntry(dir: string, key: string, seconds: number) {
  const path = join(dir, MANIFEST);
  const manifest = { ...readManifest(dir), [key]: { seconds } };
  const tmp = `${path}.${process.pid}.${key}.tmp`;
  writeFileSync(tmp, JSON.stringify(manifest, null, 2));
  renameSync(tmp, path);
}

/** A usable length: what `secondsFromManifest` will accept when the timeline is built. */
const usable = (seconds: unknown) =>
  typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0;

/**
 * Speaks every line that has no cached audio (V2). Audio counts as cached only when its `.wav`
 * exists and its manifest entry holds a usable length; anything else is spoken again, so the
 * command the timeline's error names can always repair the cache. Each line is saved as "audio
 * file, then manifest entry", so a failure part-way through keeps everything already spoken and
 * never records a line whose file was not written.
 */
export async function voiceLines(options: {
  lines: readonly LineSpec[];
  settings: VoiceSettings;
  dir: string;
  synthesize: Synthesize;
}): Promise<{ spoken: number; reused: number }> {
  const { lines, settings, dir, synthesize } = options;
  mkdirSync(dir, { recursive: true });
  let spoken = 0;
  let reused = 0;
  for (const line of lines) {
    const key = voiceKey(line, settings);
    const file = join(dir, `${key}.wav`);
    if (usable(readManifest(dir)[key]?.seconds) && existsSync(file)) {
      reused++;
      continue;
    }
    const audio = await synthesize(spokenText(line), settings);
    if (!usable(audio.seconds)) {
      throw new Error(`The voice returned no audio (${audio.seconds} s) for: ${spokenText(line)}`);
    }
    writeFileSync(file, audio.wav);
    recordEntry(dir, key, audio.seconds);
    spoken++;
  }
  return { spoken, reused };
}

export function describeVoicing({ spoken, reused }: { spoken: number; reused: number }): string {
  return `Spoke ${spoken} ${spoken === 1 ? 'line' : 'lines'}; ${reused} already voiced.`;
}
