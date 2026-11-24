import { describe, expect, it } from 'vitest';
import { color, size, textPairs } from './theme';

/** 0–255 channels of `#rrggbb`, or of `rgba(r, g, b, a)` composited over the opaque `base`. */
function rgb(colour: string, base?: string): [number, number, number] {
  const rgba = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(colour);
  if (rgba) {
    if (!base) throw new Error(`${colour} is translucent: say what it is drawn over`);
    const under = rgb(base);
    const a = Number(rgba[4]);
    return [1, 2, 3].map((i) => Number(rgba[i]) * a + under[i - 1]! * (1 - a)) as [
      number,
      number,
      number,
    ];
  }
  return [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)) as [number, number, number];
}

/** WCAG 2.x relative luminance. */
function luminance(channels: [number, number, number]): number {
  const [r, g, b] = channels
    .map((c) => c / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(text: string, on: string, over?: string): number {
  const [hi, lo] = [luminance(rgb(text)), luminance(rgb(on, over))].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('video theme (V9)', () => {
  it('declares the text/background pairs the scenes use', () => {
    expect(textPairs.length).toBeGreaterThan(0);
  });

  it.each(textPairs.map((p) => [p.text, p.on, p.over] as const))(
    '%s on %s (over %s) meets WCAG AA (4.5:1)',
    (text, on, over) => {
      expect(contrast(text, on, over)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('covers the menu card and both highlight tints the scenes draw text on', () => {
    const has = (text: string, on: string) => textPairs.some((p) => p.text === text && p.on === on);
    expect(has(color.bg, color.ink)).toBe(true);
    expect(has(color.lime, color.limeTint)).toBe(true);
    expect(has(color.ink, color.blueTint)).toBe(true);
  });

  it('sets no text size below 28 px at 1080p', () => {
    for (const [name, px] of Object.entries(size)) expect(px, name).toBeGreaterThanOrEqual(28);
  });
});
