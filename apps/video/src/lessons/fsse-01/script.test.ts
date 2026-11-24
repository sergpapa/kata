import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../../../server/src/config';
import { buildTimeline, scriptLines } from '../../pipeline/timeline';
import { spokenText } from '../../pipeline/voiceKey';
import { script } from './script';

/**
 * Lesson 1 as the app currently serves it: the FSSE course's configured release. Following the
 * configuration, not a pinned folder, means a reissue that changes Lesson 1's messages or diagram
 * fails this test until the video is brought back in line.
 */
function currentLesson(): string {
  const fsse = loadConfig({}).courses.find((course) => course.courseId === 'FSSE');
  if (!fsse) throw new Error('The default configuration has no FSSE course.');
  return join(fsse.releaseDir, 'lessons', 'HTTP_Lesson_01_Student_Edition_v2.md');
}

const LESSON = currentLesson();
const lesson = readFileSync(LESSON, 'utf8').replace(/\r\n/g, '\n');

function fences(language: string): string[] {
  const re = new RegExp('```' + language + '\\n([\\s\\S]*?)```', 'g');
  return [...lesson.matchAll(re)].map((m) => m[1]!.trimEnd());
}

/** Every string anywhere inside a scene's parameters. */
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
  return [];
}

/**
 * Every string a scene puts on screen as text of its own. A highlight's `match` is skipped: it is
 * a fragment pointing into a message, not a message, and the test below checks it really occurs
 * in the text it points into.
 */
function shownStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(shownStrings);
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => (k === 'match' ? [] : shownStrings(v)));
  }
  return [];
}

/**
 * Every cue a scene animates on: the value of any property named `cue` or ending in `Cue`
 * (`messageCue`, `questionsCue`), the convention `scenes/specs.ts` documents.
 */
function cueReferences(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(cueReferences);
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) =>
      /^cue$|Cue$/.test(k) && typeof v === 'string' ? [v] : cueReferences(v),
    );
  }
  return [];
}

/** Any request line (any method, any case) or status line. */
const isHttpMessage = (s: string) => /^[A-Za-z]+ \S+ HTTP\/|^HTTP\/\d/.test(s);

describe('FSSE Lesson 1 script is faithful to the lesson (V6)', () => {
  const lessonMessages = fences('http');
  const shown = script.flatMap((b) => shownStrings(b.scene)).filter(isHttpMessage);

  it('points every highlight at text that occurs in the message or address it annotates', () => {
    type Annotated = { text?: string; message?: string; highlights?: { match: string }[] };
    const annotated = script.flatMap((b) => {
      const scene = b.scene as Annotated & { url?: Annotated };
      return [scene, ...(scene.url ? [scene.url] : [])];
    });
    const highlights = annotated.flatMap((a) => (a.highlights ?? []).map((h) => ({ h, a })));
    expect(highlights.length).toBeGreaterThan(0);
    for (const { h, a } of highlights) expect(a.message ?? a.text).toContain(h.match);
  });

  it('keeps every highlight where the check above can see it', () => {
    const matchKeys = (value: unknown): number =>
      Array.isArray(value)
        ? value.reduce((n: number, v) => n + matchKeys(v), 0)
        : value && typeof value === 'object'
          ? Object.entries(value).reduce((n, [k, v]) => n + (k === 'match' ? 1 : matchKeys(v)), 0)
          : 0;
    const checked = script.reduce((n, b) => {
      const scene = b.scene as { highlights?: unknown[]; url?: { highlights?: unknown[] } };
      return n + (scene.highlights?.length ?? 0) + (scene.url?.highlights?.length ?? 0);
    }, 0);
    expect(script.reduce((n, b) => n + matchKeys(b.scene), 0)).toBe(checked);
  });

  it('shows the request, the 200 response and the 404 response the lesson teaches', () => {
    expect(lessonMessages.length).toBeGreaterThanOrEqual(3);
    const taught = lessonMessages.filter(
      (m) => m.startsWith('GET /menu ') || m.includes('Hot chocolate') || m.includes('404'),
    );
    for (const message of taught) expect(shown.map((s) => s.trimEnd())).toContain(message);
  });

  it('shows no HTTP message that is not byte-identical to one of the lesson’s', () => {
    expect(shown.length).toBeGreaterThan(0);
    for (const message of shown) expect(lessonMessages).toContain(message.trimEnd());
  });

  it('draws the exchange with the lesson diagram’s participants and six steps, in order', () => {
    const mermaid = fences('mermaid')[0]!;
    const participants = [...mermaid.matchAll(/^\s*(?:actor|participant) (\w+) as (.+)$/gm)].map(
      (m) => ({
        id: m[1],
        label: m[2]!.trim(),
      }),
    );
    const steps = [...mermaid.matchAll(/^\s*(\w+)(-->>|->>)(\w+): (.+)$/gm)].map((m) => ({
      from: m[1],
      to: m[3],
      say: m[4]!.trim(),
      reply: m[2] === '-->>',
    }));
    expect(participants).toHaveLength(3);
    expect(steps).toHaveLength(6);

    const exchange = script.find((b) => (b.scene as { kind?: string }).kind === 'sequence');
    expect(exchange, 'a beat with a sequence scene').toBeDefined();
    const scene = exchange!.scene as {
      participants: { id: string; label: string }[];
      steps: { from: string; to: string; say: string; reply?: boolean }[];
    };
    expect(scene.participants.map(({ id, label }) => ({ id, label }))).toEqual(participants);
    expect(
      scene.steps.map((s) => ({ from: s.from, to: s.to, say: s.say, reply: s.reply === true })),
    ).toEqual(steps);
  });
});

describe('FSSE Lesson 1 script covers the lesson in order (V7)', () => {
  it('opens with a title beat and ends with an end beat', () => {
    expect(script[0]?.section).toBe('title');
    expect(script.at(-1)?.section).toBe('end');
  });

  it('explains sections 1 to 8 in order, each at least once, between the two', () => {
    const middle = script.slice(1, -1).map((b) => b.section);
    expect(middle.every((s) => typeof s === 'number')).toBe(true);
    const numbers = middle as number[];
    for (let i = 1; i < numbers.length; i++)
      expect(numbers[i]).toBeGreaterThanOrEqual(numbers[i - 1]!);
    expect([...new Set(numbers)]).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('ends by pointing to Practice A–C and asking the four section 10 questions', () => {
    const section10 = lesson.slice(lesson.indexOf('## 10.'));
    const questions = [...section10.matchAll(/^- (.+\?)$/gm)].map((m) => m[1]!);
    expect(questions).toHaveLength(4);
    const end = script.at(-1)!;
    for (const q of questions) expect(strings(end.scene)).toContain(q);
    // Spoken, not only shown: the end beat's lines must send the viewer to the practice.
    const said = end.lines.map((l) => l.text).join(' ');
    expect(said).toMatch(/Practice A, B,? and C|Practice A to C|Practice A–C/);
  });

  it('gives every beat a unique id and at least one line with words', () => {
    expect(script.length).toBeGreaterThan(0);
    expect(new Set(script.map((b) => b.id)).size).toBe(script.length);
    for (const beat of script) {
      expect(beat.lines.length, beat.id).toBeGreaterThan(0);
      for (const line of scriptLines(beat)) expect(line.text.trim(), line.id).not.toBe('');
    }
  });

  it('animates only on cues that one of the same beat’s lines names', () => {
    expect(script.flatMap((b) => cueReferences(b.scene)).length).toBeGreaterThan(0);
    for (const beat of script) {
      const named = new Set(beat.lines.flatMap((l) => (l.cue ? [l.cue] : [])));
      for (const cue of cueReferences(beat.scene))
        expect(named, `${beat.id} uses cue "${cue}"`).toContain(cue);
    }
  });
});

describe('FSSE Lesson 1 script length (V8, estimated before voicing)', () => {
  /** Kokoro's af_heart at speed 1 spoke 22 words in 6.8 s on this machine (2026-11-24). */
  const WORDS_PER_SECOND = 22 / 6.8;

  it('comes to between 4:00 and 6:30 at the measured speaking rate', () => {
    const words = (s: string) => s.trim().split(/\s+/).length;
    const timeline = buildTimeline(
      script,
      (line) => words(spokenText(line)) / WORDS_PER_SECOND,
      30,
    );
    const seconds = timeline.durationInFrames / 30;
    expect(seconds).toBeGreaterThanOrEqual(240);
    expect(seconds).toBeLessThanOrEqual(390);
  });
});
