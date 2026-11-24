import { describe, expect, it } from 'vitest';
import { edgeRate, isEdgeVoice } from './edge';

describe('isEdgeVoice: which engine speaks a voice', () => {
  it('recognises Microsoft neural voice names', () => {
    expect(isEdgeVoice('en-US-AndrewMultilingualNeural')).toBe(true);
    expect(isEdgeVoice('en-GB-RyanNeural')).toBe(true);
  });

  it('leaves Kokoro voice names to Kokoro', () => {
    expect(isEdgeVoice('af_heart')).toBe(false);
    expect(isEdgeVoice('bm_george')).toBe(false);
    expect(isEdgeVoice('')).toBe(false);
  });
});

describe('edgeRate: speed as the percentage edge-tts expects', () => {
  it('writes normal speed as +0%', () => {
    expect(edgeRate(1)).toBe('+0%');
  });

  it('writes faster and slower speeds with an explicit sign, rounded to a whole percent', () => {
    expect(edgeRate(1.05)).toBe('+5%');
    expect(edgeRate(0.9)).toBe('-10%');
    expect(edgeRate(1.125)).toBe('+13%');
  });

  it('refuses a speed that is not a positive finite number', () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => edgeRate(bad)).toThrow(/speed/);
    }
  });
});
