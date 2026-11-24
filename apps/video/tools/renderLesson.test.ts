import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BeatSpec, Timeline, VoiceSettings } from '../src/pipeline/types';
import { voiceKey } from '../src/pipeline/voiceKey';
import { renderLesson } from './renderLesson';

const settings: VoiceSettings = { voice: 'af_heart', speed: 1 };
const script: BeatSpec[] = [
  { id: 'ask', section: 'title', scene: {}, lines: [{ text: 'Hello.' }, { text: 'Again.' }] },
];

let root: string;
let voiceDir: string;
let outDir: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'kata-render-'));
  voiceDir = join(root, 'voice');
  outDir = join(root, 'out');
  mkdirSync(voiceDir);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function writeManifest(entries: Record<string, number>) {
  const manifest = Object.fromEntries(
    Object.entries(entries).map(([text, seconds]) => [voiceKey({ text }, settings), { seconds }]),
  );
  writeFileSync(join(voiceDir, 'manifest.json'), JSON.stringify(manifest));
}

function recorder() {
  const calls: { timeline: Timeline; outFile: string }[] = [];
  return {
    calls,
    render: async (timeline: Timeline, outFile: string) => {
      calls.push({ timeline, outFile });
    },
  };
}

const lesson = { name: 'fsse-lesson-01', script, settings, fps: 30 };

describe('renderLesson (V1, V5)', () => {
  it('voices first, then renders the MP4 and writes the captions beside it', async () => {
    const order: string[] = [];
    const r = recorder();
    await renderLesson({
      lesson,
      voiceDir,
      outDir,
      voice: async () => {
        order.push('voice');
        writeManifest({ 'Hello.': 1, 'Again.': 1 });
      },
      render: async (timeline, outFile) => {
        order.push('render');
        await r.render(timeline, outFile);
      },
    });
    expect(order).toEqual(['voice', 'render']);
    expect(r.calls[0]!.outFile).toBe(join(outDir, 'fsse-lesson-01.mp4'));
    expect(r.calls[0]!.timeline.beats[0]!.lines.map((l) => l.id)).toEqual(['ask.1', 'ask.2']);
    const vtt = readFileSync(join(outDir, 'fsse-lesson-01.vtt'), 'utf8');
    expect(vtt.startsWith('WEBVTT\n')).toBe(true);
    expect(vtt).toContain('Hello.');
    expect(vtt).toContain('Again.');
  });

  it('stops before rendering when a line has no audio, naming it, and writes no captions', async () => {
    const r = recorder();
    const run = renderLesson({
      lesson,
      voiceDir,
      outDir,
      voice: async () => writeManifest({ 'Again.': 1 }),
      render: r.render,
    });
    await expect(run).rejects.toThrow(
      /ask\.1[\s\S]*npm run video:voice|npm run video:voice[\s\S]*ask\.1/,
    );
    expect(r.calls).toHaveLength(0);
    expect(existsSync(join(outDir, 'fsse-lesson-01.vtt'))).toBe(false);
  });

  it('stops before rendering when there is no manifest at all, naming every line', async () => {
    const r = recorder();
    const run = renderLesson({ lesson, voiceDir, outDir, voice: async () => {}, render: r.render });
    await expect(run).rejects.toThrow(/ask\.1[\s\S]*ask\.2/);
    expect(r.calls).toHaveLength(0);
  });
});
