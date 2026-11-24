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

/**
 * The paper look (owner's choice, 2026-11-24): navy line art on cream, one lime accent. Used by
 * lessons whose `look` is `paper`; the dark palette above stays for the slice 1 video.
 */
export const paperColor = {
  paper: '#fde4bd',
  ink: '#17233f',
  soft: '#5b5868',
  card: '#fff6e6',
  accent: '#c7e05a',
  warn: '#a33a2b',
} as const;

/**
 * Every text size the scenes use, in px at 1080p. Nothing smaller than 28 (V9); the chip size is
 * 36 so a label still reads when the video plays in a phone-width player (design review).
 */
export const size = {
  chip: 36,
  note: 40,
  body: 48,
  code: 60,
  heading: 64,
  title: 88,
} as const;

/**
 * Every text colour on every background the scenes draw it over (V9, tested for 4.5:1). A
 * translucent background names the opaque colour under it in `over`.
 */
export const textPairs: { text: string; on: string; over?: string }[] = [
  ...[color.ink, color.muted, color.lime, color.blueText, color.code, color.warn].flatMap(
    (text) => [
      { text, on: color.bg },
      { text, on: color.panel },
    ],
  ),
  { text: color.limeInk, on: color.lime },
  // The menu card: dark ink on a paper-white card.
  { text: color.bg, on: color.ink },
  // The paper look: ink and soft ink on paper and on cards, warnings on paper, ink on the accent.
  ...[paperColor.ink, paperColor.soft, paperColor.warn].flatMap((text) => [
    { text, on: paperColor.paper },
    { text, on: paperColor.card },
  ]),
  { text: paperColor.ink, on: paperColor.accent },
  // Marked parts of a message: the focus in lime on its tint, earlier parts in ink on theirs.
  ...[color.bg, color.panel].flatMap((over) => [
    { text: color.lime, on: color.limeTint, over },
    { text: color.ink, on: color.blueTint, over },
  ]),
];

/** JetBrains Mono advances every glyph by 0.6em; message layout positions text by column. */
export const MONO_ADVANCE = 0.6;

export const VIDEO = { width: 1920, height: 1080, fps: 30 } as const;

/** The bottom band a player draws captions over; scenes keep their key content above it. */
export const CAPTION_SAFE = 170;
