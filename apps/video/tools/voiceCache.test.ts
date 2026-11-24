import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { LineSpec, VoiceSettings } from '../src/pipeline/types';
import { describeVoicing, type Synthesize, voiceKey, voiceLines } from './voiceCache';

const settings: VoiceSettings = { voice: 'af_heart', speed: 1 };

/** Stands in for Kokoro (an external model): records what it was asked to say. */
function fakeVoice(failOn?: string) {
  const said: string[] = [];
  const synthesize: Synthesize = async (spoken) => {
    if (spoken === failOn) throw new Error('synthesis failed');
    said.push(spoken);
    return { wav: new TextEncoder().encode(`RIFF:${spoken}`), seconds: spoken.length / 10 };
  };
  return { said, synthesize };
}

let root: string;
/** The voice directory. It does not exist yet, as on a fresh clone where it is gitignored. */
let dir: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'kata-voice-'));
  dir = join(root, 'public', 'voice');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function manifest() {
  return JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Record<
    string,
    { seconds: number }
  >;
}

/** Every line has a positive length in the manifest and an audio file on disk. */
function expectAllVoiced(lines: readonly LineSpec[]) {
  const m = manifest();
  for (const line of lines) {
    const key = voiceKey(line, settings);
    expect(m[key]?.seconds, line.text).toBeGreaterThan(0);
    expect(existsSync(join(dir, `${key}.wav`)), line.text).toBe(true);
  }
}

describe('voiceKey (V2)', () => {
  it('is a 16-character hex key, stable for the same words and settings', () => {
    const key = voiceKey({ text: 'Here you are.' }, settings);
    expect(key).toMatch(/^[0-9a-f]{16}$/);
    expect(voiceKey({ text: 'Here you are.' }, settings)).toBe(key);
  });

  it('changes with the words, the voice and the speed', () => {
    const key = voiceKey({ text: 'Here you are.' }, settings);
    expect(voiceKey({ text: 'Here you go.' }, settings)).not.toBe(key);
    expect(voiceKey({ text: 'Here you are.' }, { ...settings, voice: 'bf_emma' })).not.toBe(key);
    expect(voiceKey({ text: 'Here you are.' }, { ...settings, speed: 0.9 })).not.toBe(key);
  });

  it('depends on what is spoken, not on what the captions show', () => {
    const spoken = voiceKey({ text: 'HTTP/1.1', spoken: 'H T T P one point one' }, settings);
    expect(voiceKey({ text: 'HTTP 1.1', spoken: 'H T T P one point one' }, settings)).toBe(spoken);
    expect(voiceKey({ text: 'H T T P one point one' }, settings)).toBe(spoken);
  });
});

describe('voiceLines (V2)', () => {
  const lines: LineSpec[] = [
    { text: 'One.' },
    { text: 'Two two.' },
    { text: 'HTTP/1.1', spoken: 'H T T P one point one' },
  ];

  it('creates the voice directory and speaks every new line once, storing its audio and length', async () => {
    const voice = fakeVoice();
    expect(await voiceLines({ lines, settings, dir, synthesize: voice.synthesize })).toEqual({
      spoken: 3,
      reused: 0,
    });
    expect(voice.said).toEqual(['One.', 'Two two.', 'H T T P one point one']);
    const key = voiceKey(lines[2]!, settings);
    expect(readFileSync(join(dir, `${key}.wav`), 'utf8')).toBe('RIFF:H T T P one point one');
    expect(manifest()[key]).toEqual({ seconds: 2.1 });
    expectAllVoiced(lines);
  });

  it('speaks nothing on a second run with the same script, and keeps every entry', async () => {
    await voiceLines({ lines, settings, dir, synthesize: fakeVoice().synthesize });
    const again = fakeVoice();
    expect(await voiceLines({ lines, settings, dir, synthesize: again.synthesize })).toEqual({
      spoken: 0,
      reused: 3,
    });
    expect(again.said).toEqual([]);
    expectAllVoiced(lines);
  });

  it('speaks only the line whose words changed, and keeps the others in the manifest', async () => {
    await voiceLines({ lines, settings, dir, synthesize: fakeVoice().synthesize });
    const again = fakeVoice();
    const edited = [lines[0]!, { text: 'Two, edited.' }, lines[2]!];
    await voiceLines({ lines: edited, settings, dir, synthesize: again.synthesize });
    expect(again.said).toEqual(['Two, edited.']);
    expectAllVoiced(edited);
  });

  it('speaks nothing when only caption text changed under the same spoken override', async () => {
    await voiceLines({ lines, settings, dir, synthesize: fakeVoice().synthesize });
    const again = fakeVoice();
    const recaptioned = [
      lines[0]!,
      lines[1]!,
      { text: 'HTTP version 1.1', spoken: 'H T T P one point one' },
    ];
    await voiceLines({ lines: recaptioned, settings, dir, synthesize: again.synthesize });
    expect(again.said).toEqual([]);
    expectAllVoiced(recaptioned);
  });

  it('speaks two lines with the same words once', async () => {
    const voice = fakeVoice();
    const result = await voiceLines({
      lines: [{ text: 'Same.' }, { text: 'Same.' }],
      settings,
      dir,
      synthesize: voice.synthesize,
    });
    expect(voice.said).toEqual(['Same.']);
    expect(result).toEqual({ spoken: 1, reused: 1 });
  });

  it('speaks a line again when its audio file has gone, even though the manifest lists it', async () => {
    await voiceLines({ lines, settings, dir, synthesize: fakeVoice().synthesize });
    rmSync(join(dir, `${voiceKey(lines[0]!, settings)}.wav`));
    const again = fakeVoice();
    await voiceLines({ lines, settings, dir, synthesize: again.synthesize });
    expect(again.said).toEqual(['One.']);
    expectAllVoiced(lines);
  });

  it('speaks a line again when its audio file exists but the manifest lost its entry', async () => {
    await voiceLines({ lines, settings, dir, synthesize: fakeVoice().synthesize });
    const m = manifest();
    delete m[voiceKey(lines[1]!, settings)];
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(m));
    const again = fakeVoice();
    await voiceLines({ lines, settings, dir, synthesize: again.synthesize });
    expect(again.said).toEqual(['Two two.']);
    expectAllVoiced(lines);
  });

  it('speaks every line again when the manifest itself is gone', async () => {
    await voiceLines({ lines, settings, dir, synthesize: fakeVoice().synthesize });
    rmSync(join(dir, 'manifest.json'));
    const again = fakeVoice();
    await voiceLines({ lines, settings, dir, synthesize: again.synthesize });
    expect(again.said).toHaveLength(3);
    expectAllVoiced(lines);
  });

  it('keeps the lines already spoken when a later line fails, and records nothing for the failed one', async () => {
    const voice = fakeVoice('Two two.');
    await expect(
      voiceLines({ lines, settings, dir, synthesize: voice.synthesize }),
    ).rejects.toThrow('synthesis failed');
    const first = voiceKey(lines[0]!, settings);
    const failed = voiceKey(lines[1]!, settings);
    expect(existsSync(join(dir, `${first}.wav`))).toBe(true);
    expect(manifest()[first]).toEqual({ seconds: 0.4 });
    expect(manifest()[failed]).toBeUndefined();
    expect(existsSync(join(dir, `${failed}.wav`))).toBe(false);
  });
});

describe('voiceLines with bad or concurrent state (code review, 2026-11-24)', () => {
  it('speaks a line again when its manifest entry has a zero or non-finite length', async () => {
    const lines: LineSpec[] = [{ text: 'One.' }, { text: 'Two two.' }];
    await voiceLines({ lines, settings, dir, synthesize: fakeVoice().synthesize });
    const m = manifest();
    m[voiceKey(lines[0]!, settings)] = { seconds: 0 };
    m[voiceKey(lines[1]!, settings)] = { seconds: Number.NaN };
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(m));
    const again = fakeVoice();
    await voiceLines({ lines, settings, dir, synthesize: again.synthesize });
    expect(again.said).toEqual(['One.', 'Two two.']);
    expectAllVoiced(lines);
  });

  it('refuses audio of zero length instead of caching it', async () => {
    const empty: Synthesize = async () => ({ wav: new Uint8Array(), seconds: 0 });
    await expect(
      voiceLines({ lines: [{ text: 'Silent.' }], settings, dir, synthesize: empty }),
    ).rejects.toThrow(/Silent\./);
    expect(existsSync(join(dir, 'manifest.json')) ? manifest() : {}).toEqual({});
  });

  it('keeps both runs’ entries when two runs voice into the same directory at once', async () => {
    const a: LineSpec[] = [
      { text: 'Alpha one.' },
      { text: 'Alpha two.' },
      { text: 'Alpha three.' },
    ];
    const b: LineSpec[] = [{ text: 'Beta one.' }, { text: 'Beta two.' }, { text: 'Beta three.' }];
    const slow: Synthesize = async (spoken) => {
      await new Promise((resolve) => setTimeout(resolve, spoken.startsWith('Alpha') ? 3 : 5));
      return { wav: new TextEncoder().encode(spoken), seconds: 1 };
    };
    await Promise.all([
      voiceLines({ lines: a, settings, dir, synthesize: slow }),
      voiceLines({ lines: b, settings, dir, synthesize: slow }),
    ]);
    expectAllVoiced([...a, ...b]);
  });
});

describe('describeVoicing (V2)', () => {
  it('says when nothing needed speaking', () => {
    expect(describeVoicing({ spoken: 0, reused: 3 })).toBe('Spoke 0 lines; 3 already voiced.');
  });

  it('counts one line in the singular', () => {
    expect(describeVoicing({ spoken: 1, reused: 0 })).toBe('Spoke 1 line; 0 already voiced.');
  });
});
