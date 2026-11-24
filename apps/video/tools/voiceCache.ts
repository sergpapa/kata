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

export function readManifest(dir: string): VoiceManifest {
  const path = join(dir, MANIFEST);
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as VoiceManifest) : {};
}

/** Write-then-rename, so a crash mid-write never leaves a half-written manifest. */
function writeManifest(dir: string, manifest: VoiceManifest) {
  const path = join(dir, MANIFEST);
  writeFileSync(`${path}.tmp`, JSON.stringify(manifest, null, 2));
  renameSync(`${path}.tmp`, path);
}

/**
 * Speaks every line that has no cached audio (V2). Audio counts as cached only when both its
 * `.wav` and its manifest entry exist. The manifest is saved after each line, in the order
 * "audio file, then entry", so a failure part-way through keeps everything already spoken and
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
  const manifest = readManifest(dir);
  let spoken = 0;
  let reused = 0;
  for (const line of lines) {
    const key = voiceKey(line, settings);
    const file = join(dir, `${key}.wav`);
    if (manifest[key] !== undefined && existsSync(file)) {
      reused++;
      continue;
    }
    const audio = await synthesize(spokenText(line), settings);
    writeFileSync(file, audio.wav);
    manifest[key] = { seconds: audio.seconds };
    writeManifest(dir, manifest);
    spoken++;
  }
  return { spoken, reused };
}

export function describeVoicing({ spoken, reused }: { spoken: number; reused: number }): string {
  return `Spoke ${spoken} ${spoken === 1 ? 'line' : 'lines'}; ${reused} already voiced.`;
}
