import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { repoRoot } from '../config.js';
import { buildRelease, type BuildOutcome } from './build.js';
import { readZip } from './zip.js';

/**
 * Criterion KD28 in docs/specs/kata-diagrams.md, as A9 in docs/specs/release-additions.md is for
 * the QA course: the full-stack course's editable source builds the current full-stack release,
 * and the release in the repository is exactly what that source builds. A hand edit to the
 * release, or a source edit nobody rebuilt, fails here.
 *
 * The current release is the 1.0.3 reissue (docs/specs/kata-flowcharts.md, KF19): HTTP Lesson 6's
 * flowchart becomes a Kata flow, and the Lessons 6–8 kit that carries a copy of it changes with
 * it. Nothing else changes.
 */

const SOURCE = path.join(repoRoot, 'content/source/fsse');
const COMMITTED = path.join(repoRoot, 'content/releases/http-first-fifteen-v1_0_3');

let parent: string;
let out: string;
let outcome: BuildOutcome;

// Building five kits is the slowest step of this project's suite, so the hook gets its own budget.
beforeAll(() => {
  parent = fs.mkdtempSync(path.join(os.tmpdir(), 'kata-fsse-source-'));
  out = path.join(parent, 'http-first-fifteen-v1_0_3');
  outcome = buildRelease(SOURCE, out);
}, 60_000);

afterAll(() => {
  fs.rmSync(parent, { recursive: true, force: true });
});

/** Every file under a directory, as sorted forward-slash paths relative to it. */
function filesUnder(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else found.push(path.relative(root, full).split(path.sep).join('/'));
    }
  };
  walk(root);
  return found.sort();
}

describe('the full-stack course’s source and its release (KD28)', () => {
  it('builds, changing HTTP Lesson 6 and its kit and nothing else', () => {
    expect(outcome.state, outcome.state === 'refused' ? outcome.reason : '').toBe('built');
    if (outcome.state !== 'built') return;
    const { changes } = outcome;

    expect(changes.release_id).toBe('FSSE-HTTP-FIRST-FIFTEEN');
    expect(changes.previous_version).toBe('1.0.2-draft');
    expect(changes.version).toBe('1.0.3-draft');
    expect(changes.lessons.map((lesson) => [lesson.lesson_id, lesson.status])).toEqual([
      ['LS-M020-01', 'unchanged'],
      ['LS-M020-02', 'unchanged'],
      ['LS-M020-03', 'unchanged'],
      ['LS-M020-04', 'unchanged'],
      ['LS-M020-05', 'unchanged'],
      ['LS-M020-06', 'changed'],
      ['LS-M020-07', 'unchanged'],
      ['LS-M020-08', 'unchanged'],
      ['LS-M021-01', 'unchanged'],
      ['LS-M021-02', 'unchanged'],
      ['LS-M021-03', 'unchanged'],
      ['LS-M021-04', 'unchanged'],
      ['LS-M021-05', 'unchanged'],
      ['LS-M021-06', 'unchanged'],
      ['LS-M021-07', 'unchanged'],
    ]);
    expect(changes.labs.map((lab) => [lab.lab_id, lab.status])).toEqual([
      ['FSSE-HTTP-LAB-02', 'unchanged'],
      ['FSSE-HTTP-LAB-03-05', 'unchanged'],
      ['FSSE-HTTP-LAB-06-08', 'changed'],
      ['FSSE-HTTP-LAB-09-13', 'unchanged'],
      ['FSSE-HTTP-LAB-14-15', 'unchanged'],
    ]);
    expect(changes.activities.status).toBe('changed');
  });

  it('ships no node_modules in any kit', () => {
    if (outcome.state !== 'built') throw new Error(outcome.reason);
    for (const lab of outcome.changes.labs) {
      const members = readZip(fs.readFileSync(path.join(out, 'content', lab.path)));
      const generated = members.filter((member) => member.path.includes('node_modules/'));
      expect(
        generated.map((member) => member.path),
        lab.lab_id,
      ).toEqual([]);
    }
  });

  it('is byte for byte the release in the repository', () => {
    if (outcome.state !== 'built') throw new Error(outcome.reason);
    const built = filesUnder(out);
    expect(filesUnder(COMMITTED)).toEqual(built);
    for (const file of built) {
      expect(
        fs.readFileSync(path.join(COMMITTED, file)).equals(fs.readFileSync(path.join(out, file))),
        file,
      ).toBe(true);
    }
  });

  it('carries the 1.0.1 package documents it does not reissue byte for byte', () => {
    const previous = path.join(repoRoot, 'content/releases/http-first-fifteen-v1_0_1');
    const reissued = new Set(['CHANGELOG.md', 'START_HERE.md', 'Verification_and_Known_Limits.md']);
    const carried = filesUnder(previous).filter(
      (file) => !file.startsWith('content/') && !file.startsWith('package-') && !reissued.has(file),
    );

    expect(carried).toContain('content-corrections.json');
    for (const file of carried) {
      expect(
        fs
          .readFileSync(path.join(COMMITTED, file))
          .equals(fs.readFileSync(path.join(previous, file))),
        file,
      ).toBe(true);
    }
  });
});
