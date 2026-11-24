import { describe, expect, it } from 'vitest';
import type { VoiceSettings } from '../pipeline/types';
import { voiceKey } from '../pipeline/voiceKey';
import { checkPlanMatches, planSignature } from './plan';
import type { RecordingBeat } from './types';

const settings: VoiceSettings = { voice: 'en-US-AndrewMultilingualNeural', speed: 1.05 };
const script: RecordingBeat[] = [
  {
    id: 'open',
    section: 3,
    scene: { kind: 'recording' },
    lines: [
      { text: 'Here is the page.', action: { kind: 'goto', path: '/cafe' } },
      { text: 'Reload.', action: { kind: 'reload' } },
    ],
  },
];

describe('planSignature (a recording knows which script and voice it was made for)', () => {
  it('lists each line’s id with the voice key of what was spoken', () => {
    expect(planSignature(script, settings)).toEqual([
      { lineId: 'open.1', voiceKey: voiceKey(script[0]!.lines[0]!, settings) },
      { lineId: 'open.2', voiceKey: voiceKey(script[0]!.lines[1]!, settings) },
    ]);
  });
});

describe('checkPlanMatches (code review: a stale recording must not render out of sync)', () => {
  const signature = planSignature(script, settings);

  it('accepts a plan recorded for the same script and voice', () => {
    expect(() => checkPlanMatches(signature, script, settings, 'fsse-05-network')).not.toThrow();
  });

  it('refuses a plan whose script changed since it was recorded, naming the line and the fix', () => {
    const edited: RecordingBeat[] = [
      {
        ...script[0]!,
        lines: [script[0]!.lines[0]!, { ...script[0]!.lines[1]!, text: 'Reload it.' }],
      },
    ];
    const run = () => checkPlanMatches(signature, edited, settings, 'fsse-05-network');
    expect(run).toThrow(/open\.2/);
    expect(run).toThrow(/npm run video:record -- fsse-05-network/);
  });

  it('refuses a plan made with another voice or speed, and one with lines added or removed', () => {
    expect(() => checkPlanMatches(signature, script, { ...settings, speed: 1 }, 'x')).toThrow(
      /re-?record/i,
    );
    const longer: RecordingBeat[] = [
      { ...script[0]!, lines: [...script[0]!.lines, { text: 'More.', action: { kind: 'focus' } }] },
    ];
    expect(() => checkPlanMatches(signature, longer, settings, 'x')).toThrow(/re-?record/i);
  });

  it('refuses a plan with no signature at all, as an old recording would have', () => {
    expect(() => checkPlanMatches(undefined, script, settings, 'x')).toThrow(/re-?record/i);
  });
});
