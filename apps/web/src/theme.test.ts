import { describe, expect, it } from 'vitest';
import { blockAfter, contrast, dark, light, themeCss } from './testkit/themeTokens.js';

/**
 * Criteria C1–C3 in docs/specs/visual-design-integration.md.
 *
 * Colour is the one part of this slice a jsdom render cannot see — no stylesheet is applied, so
 * every assertion about contrast would pass vacuously against the DOM. These read the token file
 * itself and do the WCAG arithmetic, which is also the only honest way to check the dark palette:
 * the design package supplies no dark values, so ours are derived, and a derived palette that
 * nobody measured is a guess with a hex code.
 */

/**
 * Every pair the stylesheet actually puts on top of each other. Text needs 4.5:1; the focus ring
 * is a non-text indicator and needs 3:1 against each surface it can land on.
 */
const pairs: readonly (readonly [string, string, number])[] = [
  ['--foreground', '--background', 4.5],
  ['--foreground', '--card', 4.5],
  ['--muted-foreground', '--background', 4.5],
  ['--muted-foreground', '--card', 4.5],
  ['--eyebrow', '--background', 4.5],
  ['--primary', '--card', 4.5],
  ['--primary', '--background', 4.5],
  ['--primary-foreground', '--primary', 4.5],
  ['--sidebar-foreground', '--sidebar', 4.5],
  ['--sidebar-muted', '--sidebar', 4.5],
  ['--nav-ink', '--sidebar', 4.5],
  ['--sidebar-foreground', '--sidebar-accent', 4.5],
  // A course's lesson count, on the current or hovered course's row (sidebar-courses.md SC3).
  ['--sidebar-muted', '--sidebar-accent', 4.5],
  ['--continue-foreground', '--continue-card', 4.5],
  ['--continue-muted', '--continue-card', 4.5],
  ['--lime-ink', '--lime', 4.5],
  ['--lime-ink', '--lime-hover', 4.5],
  ['--code-ink', '--code-bg', 4.5],
  ['--ring', '--background', 3],
  ['--ring', '--card', 3],
  ['--ring', '--sidebar', 3],
  // The save states (docs/specs/acknowledged-saves.md D2). Each is read as text, so 4.5:1, on both
  // the card and the activity panel's own surface — which is --background, not --card.
  ['--state-saved', '--background', 4.5],
  ['--state-saved', '--card', 4.5],
  ['--state-failed', '--background', 4.5],
  ['--state-failed', '--card', 4.5],
  ['--state-conflict', '--background', 4.5],
  ['--state-conflict', '--card', 4.5],
  // Scrollbar thumbs are the visual boundary of a control, so 3:1 (WCAG 1.4.11) against every
  // track they are drawn on: the page and cards for the plain thumb; the sidebar and the code
  // panel, dark in both schemes, for the panel thumb.
  ['--scrollbar-thumb', '--background', 3],
  ['--scrollbar-thumb', '--card', 3],
  ['--scrollbar-thumb-on-panel', '--sidebar', 3],
  ['--scrollbar-thumb-on-panel', '--code-bg', 3],
];

describe.each([
  ['light', light],
  ['dark', dark],
] as const)('the %s scheme', (name, scheme) => {
  it.each(pairs)('puts %s on %s at %s:1 or better', (foreground, background, minimum) => {
    expect(contrast(scheme, foreground, background)).toBeGreaterThanOrEqual(minimum);
  });
});

/**
 * Surfaces, not text.
 *
 * AA contrast says nothing about whether a panel inside a card still looks like a panel, and the
 * first dark palette written for this slice measured 1.03:1 between the code block and the card it
 * sits in — one flat navy field, with every text pair passing AA throughout. A panel is separated
 * either by its fill or by its edge, so this asserts that at least one of the two does the work.
 */
const surfaces = [
  ['the code panel inside a card', '--code-bg', '--panel-edge', '--card'],
  ['a blockquote inside a card', '--quote-bg', '--quote-rule', '--card'],
  ['a card on the workspace', '--card', '--border', '--background'],
  ['the sidebar beside the workspace', '--sidebar', '--sidebar', '--background'],
] as const;

describe.each([
  ['light', light],
  ['dark', dark],
] as const)('surfaces in the %s scheme', (name, scheme) => {
  it.each(surfaces)('separates %s, by fill or by edge', (what, fill, edge, on) => {
    const separation = Math.max(contrast(scheme, fill, on), contrast(scheme, edge, on));
    expect(separation).toBeGreaterThanOrEqual(1.15);
  });
});

/** The package's DESIGN_SPECIFICATION §2 table, role by role. */
const published: Readonly<Record<string, string>> = {
  '--background': '#f5f7fc',
  '--foreground': '#19233e',
  '--card': '#ffffff',
  '--muted-foreground': '#57627c',
  '--primary': '#3349b3',
  '--primary-foreground': '#ffffff',
  '--sidebar': '#17233f',
  '--sidebar-foreground': '#f2f5ff',
  '--sidebar-accent': '#2a3a60',
  '--sidebar-marker': '#d7ef81',
  '--continue-card': '#23335a',
  '--lime': '#d7ef81',
  '--lime-ink': '#25370f',
  '--lime-hover': '#e3f8a1',
  '--border': '#dde3ef',
  '--ring': '#546acc',
  '--code-bg': '#17233c',
  '--code-ink': '#d7e4f7',
};

describe('fidelity to the supplied design', () => {
  it.each(Object.entries(published))('gives %s the published value %s in light', (token, value) => {
    expect(light[token]?.toLowerCase()).toBe(value);
  });

  /**
   * Decision 4 in the spec: the sidebar, the current-lesson card and the lime action are already
   * dark surfaces in the reference, so the dark scheme keeps them exactly. Re-tinting them would
   * be inventing colour the package did not supply.
   */
  it.each([
    '--sidebar',
    '--sidebar-foreground',
    '--sidebar-accent',
    '--sidebar-marker',
    '--sidebar-muted',
    '--nav-ink',
    '--continue-card',
    '--continue-foreground',
    '--continue-muted',
    '--lime',
    '--lime-ink',
    '--lime-hover',
  ])('keeps %s identical in both schemes', (token) => {
    // By value, not by absence: restating a token inside the dark block for clarity is correct.
    expect(dark[token]).toBe(light[token]);
  });
});

/**
 * The edge refinement's own tokens — docs/specs/edge-visual-refinement.md.
 *
 * The reading-progress hairline is lime on a navy track, and the track sits on the top bar
 * (--card). Both relationships are measured here for the same reason the surface suite exists:
 * the first candidate track (#17233c on the dark top bar) was 1.03:1 — an invisible track that
 * every text pair would have sailed past.
 */
describe.each([
  ['light', light],
  ['dark', dark],
] as const)('the progress hairline in the %s scheme', (name, scheme) => {
  it('fills lime on its track at 3:1 or better', () => {
    expect(contrast(scheme, '--lime', '--progress-track')).toBeGreaterThanOrEqual(3);
  });

  it('separates the track from the top bar it sits under', () => {
    expect(contrast(scheme, '--progress-track', '--card')).toBeGreaterThanOrEqual(1.15);
  });
});

describe('the edge type and motion vocabulary', () => {
  /** Declared values wrap across source lines; comparison is by content, not by layout. */
  const oneLine = (value: string | undefined): string => (value ?? '').replace(/\s+/g, ' ');

  it('declares the display face as Space Grotesk with the whole sans stack behind it', () => {
    // The full stack, not a prefix match: 'Space Grotesk Variable', sans-serif would pass a
    // prefix/suffix check while dropping every system fallback the reader lands on if the
    // variable font fails to load.
    expect(oneLine(light['--font-display'])).toBe(
      `'Space Grotesk Variable', ${oneLine(light['--font-sans'])}`,
    );
  });

  it('fronts the existing mono stack with JetBrains Mono, dropping nothing', () => {
    expect(oneLine(light['--font-mono'])).toBe(
      "'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, " +
        "'Liberation Mono', 'Courier New', monospace",
    );
  });

  it('pins the motion vocabulary to its exact values', () => {
    expect(light['--ease-out']).toBe('cubic-bezier(0.25, 1, 0.5, 1)');
    expect(light['--dur-quick']).toBe('0.2s');
    expect(light['--dur-reveal']).toBe('0.45s');
  });

  it('declares no second easing in the token file', () => {
    // "One easing" made literal for this file; the stylesheets that consume it are the design
    // review's beat. `ease`-keyword drift there cannot be seen from here.
    expect(themeCss.match(/cubic-bezier\(/g)).toHaveLength(1);
  });
});

/**
 * The palette dial is pinned: no new hues, ever. The track must therefore be a navy the palette
 * already owns — the code surface in light, the panel edge in dark — not merely something with
 * enough contrast. #000000 passes every ratio above and is still a foreign colour.
 */
describe('the progress track stays inside the palette', () => {
  it('reuses the code surface in light', () => {
    expect(light['--progress-track']).toBe(light['--code-bg']);
  });

  it('reuses the panel edge in dark', () => {
    expect(dark['--progress-track']).toBe(dark['--panel-edge']);
  });
});

/**
 * The reduced-motion kill switch is the floor every animation in this slice relies on: the
 * dashboard entrance and the scrubbed hairline are both `animation`s, so one rule silences both.
 * Pinned so a future refactor cannot trade it for per-animation opt-outs and miss one.
 */
describe('the reduced-motion floor', () => {
  it('kills animation, transition and smooth scroll globally', () => {
    const block = blockAfter(/prefers-reduced-motion:\s*reduce[\s\S]{0,40}?\*/);
    expect(block).toContain('animation: none !important');
    expect(block).toContain('transition: none !important');
    expect(block).toContain('scroll-behavior: auto !important');
  });
});

/**
 * Criterion D1 in docs/specs/acknowledged-saves.md, and the closing of C2 in
 * docs/specs/visual-design-integration.md.
 *
 * This is the one place the app knowingly departs from the published palette. The package's
 * `--input` is `#c8d1e4`, which measures 1.53:1 on white where WCAG 1.4.11 asks 3:1 of a control's
 * visual boundary. Until this slice there was nothing to type into, so the token was left out
 * rather than ported broken. The first textarea arrives here, and with it the darker value.
 *
 * The box sits inside an activity panel, whose surface is `--background`, and its own fill is
 * `--card`, so the border is between those two and has to clear 3:1 against both.
 */
describe('the input border, which is the one departure from the published palette', () => {
  it('does not ship the published value, which fails 1.4.11', () => {
    expect(light['--input']).not.toBe('#c8d1e4');
  });

  it.each([
    ['light', light],
    ['dark', dark],
  ] as const)('clears 3:1 against the card and the panel surface in %s', (name, scheme) => {
    expect(contrast(scheme, '--input', '--card')).toBeGreaterThanOrEqual(3);
    expect(contrast(scheme, '--input', '--background')).toBeGreaterThanOrEqual(3);
  });

  it('uses the values the deviation was recorded with, so the record and the code agree', () => {
    expect(light['--input']?.toLowerCase()).toBe('#767f93');
    expect(dark['--input']?.toLowerCase()).toBe('#5c6b94');
  });
});

/**
 * The save states take their light values from the design package's own note and destructive
 * colours rather than from anything invented here — the same rule the rest of the palette follows.
 * The dark values are derived, hue held, and measured above with every other pair.
 */
describe('the save-state inks', () => {
  it.each([
    ['--state-failed', '#b12d3f'],
    ['--state-saved', '#2e664b'],
    ['--state-conflict', '#7b561e'],
  ])('takes %s from the package value %s in light', (token, value) => {
    expect(light[token]?.toLowerCase()).toBe(value);
  });

  it('gives each state a different ink, so colour is never the only difference by accident', () => {
    for (const scheme of [light, dark]) {
      const inks = ['--state-saved', '--state-failed', '--state-conflict'].map(
        (token) => scheme[token],
      );
      expect(new Set(inks).size).toBe(3);
    }
  });

  it('re-maps every state ink for dark rather than leaving a light value on a dark surface', () => {
    for (const token of ['--state-saved', '--state-failed', '--state-conflict']) {
      expect(dark[token]).not.toBe(light[token]);
    }
  });
});
