import { describe, expect, it } from 'vitest';
import { linesWithoutVisualChange, spokenScreenOverlaps } from './scriptRules';
import type { BeatSpec } from './types';

describe('linesWithoutVisualChange (E1: every sentence changes the picture)', () => {
  it('passes a beat whose every line names a cue its scene uses', () => {
    const beat: BeatSpec = {
      id: 'ask',
      section: 1,
      scene: { kind: 'x', bubble: { cue: 'ask' }, cardCue: 'card' },
      lines: [
        { text: 'You ask.', cue: 'ask' },
        { text: 'It comes back.', cue: 'card' },
      ],
    };
    expect(linesWithoutVisualChange(beat)).toEqual([]);
  });

  it('names a line with no cue, and a line whose cue no part of the scene uses', () => {
    const beat: BeatSpec = {
      id: 'ask',
      section: 1,
      scene: { kind: 'x', bubble: { cue: 'ask' } },
      lines: [
        { text: 'You ask.', cue: 'ask' },
        { text: 'Nothing moves here.' },
        { text: 'Nor here.', cue: 'unused' },
      ],
    };
    expect(linesWithoutVisualChange(beat)).toEqual(['ask.2', 'ask.3']);
  });
});

describe('linesWithoutVisualChange edge cases (E1)', () => {
  it('finds a cue inside an array element', () => {
    const beat: BeatSpec = {
      id: 'a',
      section: 1,
      scene: { kind: 'x', points: [{ text: 'one', cue: 'p1' }] },
      lines: [{ text: 'One.', cue: 'p1' }],
    };
    expect(linesWithoutVisualChange(beat)).toEqual([]);
  });

  it('does not take a property that merely ends in lower-case "cue" for a cue', () => {
    const beat: BeatSpec = {
      id: 'a',
      section: 1,
      scene: { kind: 'x', rescue: 'r' },
      lines: [{ text: 'Saved.', cue: 'r' }],
    };
    expect(linesWithoutVisualChange(beat)).toEqual(['a.1']);
  });

  it('has nothing to report for a beat with no lines', () => {
    expect(linesWithoutVisualChange({ id: 'a', section: 1, scene: {}, lines: [] })).toEqual([]);
  });
});

describe('spokenScreenOverlaps (E2: the voice never reads the screen aloud)', () => {
  const beat = (text: string, spoken?: string): BeatSpec => ({
    id: 'b',
    section: 3,
    scene: {
      kind: 'x',
      asks: { texts: ['menu please', 'give me drinks'] },
      bubble: { text: 'Could I see the drinks menu, please?', cue: 'c' },
      highlights: [{ match: 'GET /menu HTTP/1.1', label: 'method', cue: 'c' }],
    },
    lines: [spoken === undefined ? { text, cue: 'c' } : { text, spoken, cue: 'c' }],
  });

  it('allows a line that shares fewer than four words in a row with the screen', () => {
    expect(spokenScreenOverlaps(beat('You ask for the drinks menu.'), 4)).toEqual([]);
  });

  it('names a line that speaks four words in a row shown on screen, ignoring case and punctuation', () => {
    expect(spokenScreenOverlaps(beat('So you say: could I see the drinks menu?'), 4)).toEqual([
      { lineId: 'b.1', words: 'could i see the' },
    ]);
  });

  it('checks what is spoken, not the caption', () => {
    expect(spokenScreenOverlaps(beat('You ask.', 'Could I see the drinks menu'), 4)).toHaveLength(
      1,
    );
  });

  it('does not count a highlight match as screen text of its own', () => {
    // Four words in a row from the match ("get menu http 1"), which is a pointer, not screen text.
    expect(spokenScreenOverlaps(beat('We send get menu http 1 now'), 4)).toEqual([]);
  });

  it('catches a short on-screen phrase read out whole, even under four words', () => {
    expect(spokenScreenOverlaps(beat('One browser sends menu please.'), 4)).toEqual([
      { lineId: 'b.1', words: 'menu please' },
    ]);
    expect(spokenScreenOverlaps(beat('Another says give me drinks, loudly.'), 4)).toEqual([
      { lineId: 'b.1', words: 'give me drinks' },
    ]);
  });

  it('matches whole words, never part of a longer word', () => {
    expect(spokenScreenOverlaps(beat('The menus pleased everyone.'), 4)).toEqual([]);
    expect(spokenScreenOverlaps(beat('A menu pleasure, given merrily.'), 4)).toEqual([]);
  });

  it('lets the voice say a single word that is shown, such as a chip label', () => {
    expect(spokenScreenOverlaps(beat('That part is the method.'), 4)).toEqual([]);
  });

  it('uses the run length it is given', () => {
    expect(spokenScreenOverlaps(beat('Then see the drinks list.'), 3)).toEqual([
      { lineId: 'b.1', words: 'see the drinks' },
    ]);
    expect(spokenScreenOverlaps(beat('Then see the drinks list.'), 4)).toEqual([]);
  });

  it('names only the offending line of several', () => {
    const two: BeatSpec = {
      ...beat('Fine.'),
      lines: [
        { text: 'You ask nicely.', cue: 'c' },
        { text: 'Could I see the drinks, you say.', cue: 'c' },
      ],
    };
    expect(spokenScreenOverlaps(two, 4)).toEqual([{ lineId: 'b.2', words: 'could i see the' }]);
  });
});

describe('spokenScreenOverlaps normalises words before comparing', () => {
  const shown = (text: string, spoken: string): BeatSpec => ({
    id: 'n',
    section: 1,
    scene: { kind: 'x', note: { text, cue: 'c' } },
    lines: [{ text: spoken, cue: 'c' }],
  });

  it('treats curly and straight apostrophes alike', () => {
    expect(
      spokenScreenOverlaps(shown('Don’t panic, it’s fine here', "don't panic it's fine"), 4),
    ).toHaveLength(1);
  });

  it('splits hyphenated words into their parts', () => {
    expect(
      spokenScreenOverlaps(shown('a built-in menu card', 'built in menu card'), 4),
    ).toHaveLength(1);
  });

  it('keeps accented letters and digits inside words', () => {
    expect(
      spokenScreenOverlaps(shown('the café opens at 8', 'the café opens at 8'), 4),
    ).toHaveLength(1);
    expect(spokenScreenOverlaps(shown('the café opens at 8', 'the caf opens at 8'), 4)).toEqual([]);
  });
});
