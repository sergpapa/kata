import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../../../server/src/config';
import { buildTimeline } from '../../pipeline/timeline';
import { spokenText } from '../../pipeline/voiceKey';
import { ACTION_KINDS, type Action } from '../../recording/types';
import { kit, script } from './script';

/** Lesson 5 as the app currently serves it (the FSSE course's configured release). */
function lessonText(): string {
  const fsse = loadConfig({}).courses.find((course) => course.courseId === 'FSSE');
  if (!fsse) throw new Error('The default configuration has no FSSE course.');
  const dir = join(fsse.releaseDir, 'lessons');
  const found = readdirSync(dir).filter((f) => /^HTTP_Lesson_05_.*\.md$/.test(f));
  if (found.length !== 1)
    throw new Error(`Expected one Lesson 5 file in ${dir}, found ${found.length}.`);
  return readFileSync(join(dir, found[0]!), 'utf8');
}

/** A file of the lesson's kit, as the recorder runs it. */
const kitFile = (name: string) =>
  readFileSync(
    fileURLToPath(new URL(`../../../../../${kit.dir}/${name}`, import.meta.url)),
    'utf8',
  );

const actions: Action[] = script.flatMap((b) => b.lines.map((l) => l.action));

describe('Lesson 5 Network recording: every line does something (R2)', () => {
  it('has lines to check', () => {
    expect(actions.length).toBeGreaterThan(0);
  });

  it('gives every line one action from the known set', () => {
    for (const beat of script) {
      for (const [i, line] of beat.lines.entries()) {
        expect(ACTION_KINDS as readonly string[], `${beat.id}.${i + 1}`).toContain(
          line.action?.kind,
        );
      }
    }
  });

  it('opens the page, then the Network tab, then reloads, before anything is selected or pressed', () => {
    const kinds = actions.map((a) => a.kind);
    const first = (kind: Action['kind']) => kinds.indexOf(kind);
    expect(kinds[0]).toBe('goto');
    expect(first('openNetwork')).toBeGreaterThan(first('goto'));
    expect(first('reload')).toBeGreaterThan(first('openNetwork'));
    expect(first('selectRow')).toBeGreaterThan(first('reload'));
    expect(first('press')).toBeGreaterThan(first('reload'));
  });

  it('presses Load menu, and then selects the menu data request', () => {
    const pressAt = actions.findIndex((a) => a.kind === 'press' && a.selector === '#load-menu');
    const menuRowAt = actions.findIndex((a) => a.kind === 'selectRow' && a.path === '/api/menu');
    expect(pressAt).toBeGreaterThan(-1);
    expect(menuRowAt).toBeGreaterThan(pressAt);
  });
});

describe('Lesson 5 Network recording: faithful to the lesson (R6)', () => {
  const lesson = lessonText();

  it('names only request paths the lesson itself names', () => {
    const paths = actions.flatMap((a) =>
      a.kind === 'goto' || a.kind === 'selectRow' ? [a.path] : [],
    );
    expect(paths).toEqual(
      expect.arrayContaining(['/cafe', '/assets/cup.svg', '/assets/menu-page.js', '/api/menu']),
    );
    for (const path of paths) expect(lesson, path).toContain(path);
  });

  it('opens the café on the port the lesson tells the learner to use', () => {
    expect(lesson).toContain(`http://127.0.0.1:${kit.port}${kit.page}`);
  });

  it('presses only buttons the kit’s café page really has', () => {
    const cafe = kitFile('public/cafe.html');
    for (const a of actions)
      if (a.kind === 'press') expect(cafe, a.selector).toContain(`id="${a.selector.slice(1)}"`);
  });

  it('runs a kit whose server defaults to the port the recording opens', () => {
    expect(kitFile('server.mjs')).toContain(`'${kit.port}'`);
  });

  it('selects each row by the last part of its path, as the Name column shows it', () => {
    for (const a of actions)
      if (a.kind === 'selectRow') expect(a.path.endsWith(`/${a.name}`), a.path).toBe(true);
  });
});

describe('Lesson 5 Network recording length (R7, estimated before voicing)', () => {
  /** Edge Andrew at speed 1.05 spoke line 1 of the bake-off, 22 words, in 8.1 s (2026-11-24). */
  const WORDS_PER_SECOND = 22 / 8.1;

  it('comes to between 60 and 150 seconds', () => {
    const words = (s: string) => s.trim().split(/\s+/).length;
    const timeline = buildTimeline(
      script,
      (line) => words(spokenText(line)) / WORDS_PER_SECOND,
      30,
    );
    const seconds = timeline.durationInFrames / 30;
    expect(seconds).toBeGreaterThanOrEqual(60);
    expect(seconds).toBeLessThanOrEqual(150);
  });
});

describe('Lesson 5 Network recording layout (R1)', () => {
  it('fills the 1920×1080 frame with the page beside DevTools, each recorded at the size it is shown', async () => {
    const { recordings } = await import('../recordings');
    const { page, devtools } = recordings['fsse-05-network']!.layout;
    expect(page.width + devtools.width).toBe(1920);
    expect(devtools.x).toBe(page.x + page.width);
    for (const area of [page, devtools]) {
      expect(area.height).toBe(1080);
      expect(area.recordedWidth).toBe(area.width);
      expect(area.recordedHeight).toBe(area.height);
    }
  });
});
