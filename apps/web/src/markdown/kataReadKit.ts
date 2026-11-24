/**
 * The checks every Kata diagram kind reads its fence with (docs/specs/kata-diagrams.md KD3 and KD4,
 * docs/specs/kata-flowcharts.md KF2 to KF4). Each one refuses by throwing a `Refusal` whose message
 * starts with the JSON path it refuses; `readKataDiagram` turns that into a reading at its edge, so
 * no `Refusal` ever leaves the reader.
 */

export class Refusal extends Error {}

export type Json = Record<string, unknown>;

/** Refuses the fence, naming the JSON path `where` and what is wrong there. */
export function refuse(where: string, what: string): never {
  throw new Refusal(`${where}: ${what}`);
}

/** A plain JSON object: not null and not a list, which `typeof` alone calls objects too. */
export function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Refuses any key not in `allowed`, so a typo such as `"labl"` is never silently ignored. */
export function onlyKeys(value: Json, where: string, allowed: readonly string[]): void {
  const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    refuse(
      where,
      `unknown ${unknown.length === 1 ? 'key' : 'keys'} ${unknown.map((key) => JSON.stringify(key)).join(', ')}` +
        ` (expected ${allowed.join(', ')})`,
    );
  }
}

/** Required text. Whitespace alone is refused: a blank label would draw an empty box. */
export function text(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.trim() === '') refuse(where, 'must be non-empty text');
  return value;
}

/** Text that may be absent, but is refused if present and blank. */
export function optionalText(value: unknown, where: string): string | undefined {
  return value === undefined ? undefined : text(value, where);
}

/** An optional boolean, `false` when absent. */
export function flag(value: unknown, where: string): boolean {
  if (value === undefined) return false;
  if (typeof value !== 'boolean')
    refuse(where, `must be true or false, not ${JSON.stringify(value)}`);
  return value;
}

export interface Caption {
  readonly lead: string;
  readonly text: string;
}

/** The optional caption (KD8): a bold lead and its text, both required when it is written. */
export function captionOf(value: unknown): Caption | undefined {
  if (value === undefined) return undefined;
  if (!isObject(value)) refuse('caption', 'must be an object');
  onlyKeys(value, 'caption', ['lead', 'text']);
  return { lead: text(value.lead, 'caption.lead'), text: text(value.text, 'caption.text') };
}
