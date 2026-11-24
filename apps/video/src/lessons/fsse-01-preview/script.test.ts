import { describe, expect, it } from 'vitest';
import { linesWithoutVisualChange, spokenScreenOverlaps } from '../../pipeline/scriptRules';
import { buildTimeline } from '../../pipeline/timeline';
import { spokenText } from '../../pipeline/voiceKey';
import type { HookScene, MorphScene } from '../../scenes/specs';
import { REQUEST_MENU, RESPONSE_MENU } from '../fsse-01/messages';
import { script } from './script';

describe('FSSE Lesson 1 preview: the engagement rules (E1–E4)', () => {
  it('has beats to check', () => {
    expect(script.length).toBeGreaterThan(0);
  });

  it('changes the picture on every sentence (E1)', () => {
    for (const beat of script) expect(linesWithoutVisualChange(beat), beat.id).toEqual([]);
  });

  it('never reads on-screen text aloud (E2)', () => {
    for (const beat of script) expect(spokenScreenOverlaps(beat, 4), beat.id).toEqual([]);
  });

  it('opens on the action, with no title card (E3)', () => {
    expect(script.some((b) => (b.scene as { kind: string }).kind === 'title')).toBe(false);
    const hook = script[0]!.scene as HookScene;
    expect(hook.kind).toBe('hook');
    // The click on Menu, the list arriving, and the title as a lower third, each on a spoken cue.
    const cues = new Set(script[0]!.lines.map((l) => l.cue));
    for (const cue of [hook.clickCue, hook.listCue, hook.title.cue]) expect(cues).toContain(cue);
    expect(hook.title.text).toBe('What happens when your browser asks for something?');
  });

  it('turns the café exchange into the lesson’s own request and response (E4)', () => {
    const morph = script.find((b) => b.id === 'morph');
    expect(morph, 'the morph beat').toBeDefined();
    const scene = morph!.scene as MorphScene;
    expect(scene.kind).toBe('morph');
    expect(scene.request.message).toBe(REQUEST_MENU);
    expect(scene.response.message).toBe(RESPONSE_MENU);
    // The café side the morph starts from: the question asked and the menu card handed back.
    expect(scene.request.ask).toMatch(/menu/i);
    expect(scene.response.items).toEqual(['Tea', 'Coffee', 'Hot chocolate']);
  });
});

describe('FSSE Lesson 1 preview length (E7, estimated before voicing)', () => {
  /** Kokoro's af_heart at speed 1 spoke 22 words in 6.8 s on this machine (2026-11-24). */
  const WORDS_PER_SECOND = 22 / 6.8;

  it('comes to between 60 and 100 seconds', () => {
    const words = (s: string) => s.trim().split(/\s+/).length;
    const timeline = buildTimeline(
      script,
      (line) => words(spokenText(line)) / WORDS_PER_SECOND,
      30,
    );
    const seconds = timeline.durationInFrames / 30;
    expect(seconds).toBeGreaterThanOrEqual(60);
    expect(seconds).toBeLessThanOrEqual(100);
  });
});
