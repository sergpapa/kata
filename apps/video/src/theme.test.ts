import { describe, expect, it } from 'vitest';
import { size, textPairs } from './theme';

/** WCAG 2.x relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('video theme (V9)', () => {
  it('declares the text/background pairs the scenes use', () => {
    expect(textPairs.length).toBeGreaterThan(0);
  });

  it.each(textPairs.map((p) => [p.text, p.on] as const))('%s on %s meets WCAG AA (4.5:1)', (text, on) => {
    expect(contrast(text, on)).toBeGreaterThanOrEqual(4.5);
  });

  it('sets no text size below 28 px at 1080p', () => {
    for (const [name, px] of Object.entries(size)) expect(px, name).toBeGreaterThanOrEqual(28);
  });
});
