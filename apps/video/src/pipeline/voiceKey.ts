import type { LineSpec, VoiceSettings } from './types';

/** What the voice actually says: the `spoken` override when there is one, with spacing tidied. */
export function spokenText(line: LineSpec): string {
  return (line.spoken ?? line.text).trim().replace(/\s+/g, ' ');
}

const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const MASK_64 = 0xffffffffffffffffn;

/**
 * The name a line's audio is cached under. It depends only on what is said and how, so editing
 * caption text never re-voices a line. FNV-1a (64-bit) rather than SHA-256 because the same key
 * is computed inside the Remotion bundle, which runs in a browser without `node:crypto`; with a
 * hundred lines per lesson a 64-bit collision is not a practical concern.
 */
export function voiceKey(line: LineSpec, settings: VoiceSettings): string {
  const input = `${settings.voice}\u0000${settings.speed}\u0000${spokenText(line)}`;
  let hash = FNV_OFFSET;
  for (const byte of new TextEncoder().encode(input)) {
    hash ^= BigInt(byte);
    hash = (hash * FNV_PRIME) & MASK_64;
  }
  return hash.toString(16).padStart(16, '0');
}
