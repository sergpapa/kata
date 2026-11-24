import { scriptLines } from './timeline';
import type { BeatSpec } from './types';
import { spokenText } from './voiceKey';

/**
 * Rules a script must keep so the video stays engaging (spec slice 1b). They run as tests over a
 * lesson's script, so a draft that drifts back to "voice over a still picture" or "voice reading
 * the screen" fails before anything is voiced or rendered.
 */

/** Every cue a scene animates on: any property named `cue` or ending in `Cue` (scenes/specs.ts). */
export function cuesUsed(scene: unknown): Set<string> {
  const found = new Set<string>();
  const walk = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') {
      for (const [key, v] of Object.entries(value)) {
        if (/^cue$|Cue$/.test(key) && typeof v === 'string') found.add(v);
        else walk(v);
      }
    }
  };
  walk(scene);
  return found;
}

/** Every string a scene shows as text of its own. A highlight's `match` only points into one. */
export function screenText(scene: unknown): string[] {
  if (typeof scene === 'string') return [scene];
  if (Array.isArray(scene)) return scene.flatMap(screenText);
  if (scene && typeof scene === 'object') {
    return Object.entries(scene).flatMap(([key, v]) =>
      key === 'match' || key === 'kind' || /^cue$|Cue$/.test(key) ? [] : screenText(v),
    );
  }
  return [];
}

/** E1: the ids of lines that change nothing on screen — no cue, or a cue no part of the scene uses. */
export function linesWithoutVisualChange(beat: BeatSpec): string[] {
  const used = cuesUsed(beat.scene);
  return scriptLines(beat)
    .filter((line) => line.cue === undefined || !used.has(line.cue))
    .map((line) => line.id);
}

/** Lower-case words with punctuation dropped; apostrophes of either kind join a word ("don't"). */
function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function contains(haystack: readonly string[], needle: readonly string[]): boolean {
  for (let i = 0; i + needle.length <= haystack.length; i++) {
    if (needle.every((word, j) => haystack[i + j] === word)) return true;
  }
  return false;
}

/**
 * E2: spoken lines that read the screen aloud. A line fails if it speaks `run` or more words in a
 * row that its scene shows, or speaks in full an on-screen phrase of two words or more that is
 * shorter than `run`. The first
 * offending run is reported, in normalised words, so the fix is easy to find.
 */
export function spokenScreenOverlaps(
  beat: BeatSpec,
  run: number,
): { lineId: string; words: string }[] {
  const shown = screenText(beat.scene)
    .map(words)
    .filter((w) => w.length > 0);
  const found: { lineId: string; words: string }[] = [];
  for (const line of scriptLines(beat)) {
    const said = words(spokenText(line));
    const hit = (() => {
      for (const phrase of shown) {
        if (phrase.length < run) {
          // Single words are exempt: a chip such as "path" names a term the voice must be able to say.
          if (phrase.length >= 2 && contains(said, phrase)) return phrase;
          continue;
        }
        for (let i = 0; i + run <= phrase.length; i++) {
          const window = phrase.slice(i, i + run);
          if (contains(said, window)) return window;
        }
      }
      return undefined;
    })();
    if (hit) found.push({ lineId: line.id, words: hit.join(' ') });
  }
  return found;
}
