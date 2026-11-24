/**
 * Kata's dark palette and type, restated for video (`apps/web/src/theme.css` is the source).
 * Text colours were picked for at least 4.5:1 against `bg` and `panel`; `blue` is for shapes
 * only, because it reaches 3.7:1 and is not text-safe at every size.
 */
export const color = {
  bg: '#0d1423',
  panel: '#17233f',
  panelEdge: '#2a3a60',
  ink: '#f2f5ff',
  muted: '#a4b2d0',
  lime: '#d7ef81',
  limeInk: '#25370f',
  limeTint: 'rgba(215, 239, 129, 0.16)',
  blue: '#546acc',
  blueText: '#a9b8f5',
  blueTint: 'rgba(84, 106, 204, 0.28)',
  code: '#d7e4f7',
  warn: '#f4a7b1',
} as const;

export const font = {
  display: "'Space Grotesk Variable', 'Segoe UI', sans-serif",
  mono: "'JetBrains Mono Variable', Consolas, monospace",
  sans: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
} as const;

/** JetBrains Mono advances every glyph by 0.6em; message layout positions text by column. */
export const MONO_ADVANCE = 0.6;

export const VIDEO = { width: 1920, height: 1080, fps: 30 } as const;

/** The bottom band a player draws captions over; scenes keep their key content above it. */
export const CAPTION_SAFE = 170;
