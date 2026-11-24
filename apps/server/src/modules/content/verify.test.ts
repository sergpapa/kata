import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { verifyRelease } from './verify.js';
import type { VerificationOutcome, VerifiedRelease } from './types.js';
import { repoRoot } from '../../config.js';
import {
  lessonSource,
  makeFixture,
  makeTempDir,
  removeDir,
  replaceActivitySet,
  replaceLessonFile,
  sha256,
  writeFixture,
  copyReleaseDir,
  patchManifest,
  type Fixture,
  type FixtureLabEntry,
} from './testkit/releaseFixture.js';

/**
 * The last full-stack release the content author supplied, `FSSE-HTTP-FIRST-FIFTEEN@1.0.1-draft`.
 * The suites below are about that package: its published identity, and the corrections chain it
 * closes. Until 2026-11-24 it was also the configured release; the course now serves 1.0.2-draft,
 * built in this repo from `content/source/fsse/` and checked against this package by
 * `apps/server/src/authoring/realFsseSource.test.ts` (docs/specs/kata-diagrams.md, KD28).
 */
function authorSuppliedFsseReleaseDir(): string {
  return path.join(repoRoot, 'content', 'releases', 'http-first-fifteen-v1_0_1', 'content');
}

const tempDirs: string[] = [];

function releaseDirFrom(fixture: Fixture): string {
  const dir = makeTempDir();
  tempDirs.push(dir);
  return writeFixture(dir, fixture);
}

/** Asserts the release was refused and hands back the failure, so each test reads as one claim. */
function refusalOf(outcome: VerificationOutcome) {
  if (outcome.state !== 'failed') {
    throw new Error(`Expected the release to be refused, but it verified`);
  }
  return outcome.failure;
}

function releaseOf(outcome: VerificationOutcome): VerifiedRelease {
  if (outcome.state !== 'verified') {
    throw new Error(
      `Expected the release to verify, but it was refused: ${outcome.failure.message}`,
    );
  }
  return outcome.release;
}

afterEach(() => {
  while (tempDirs.length > 0) removeDir(tempDirs.pop() as string);
});

describe('verifying the received bytes', () => {
  it('refuses a lesson whose bytes do not match the manifest hash, naming the file and both hashes', () => {
    const fixture = makeFixture();
    const expected = 'a'.repeat(64);
    const received = sha256(fixture.files.get('lessons/lesson-02.md') as Buffer);
    (fixture.manifest.lessons[1] as { sha256: string }).sha256 = expected;

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('hash_mismatch');
    expect(failure.file).toBe('lessons/lesson-02.md');
    expect(failure.message).toContain('lessons/lesson-02.md');
    expect(failure.message).toContain(expected);
    expect(failure.message).toContain(received);
  });

  it('refuses a release whose lab kit bytes do not match, so labs are hashed too', () => {
    const fixture = makeFixture();
    (fixture.manifest.lab_downloads[0] as { sha256: string }).sha256 = 'b'.repeat(64);

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('hash_mismatch');
    expect(failure.file).toBe('labs/kit-02.zip');
  });

  it('refuses a release whose activity file bytes do not match, so the activity file is hashed too', () => {
    const fixture = makeFixture();
    fixture.manifest.activities.sha256 = 'c'.repeat(64);

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('hash_mismatch');
    expect(failure.file).toBe('trial-activities.json');
  });

  it('refuses a release with a referenced file that is not there, naming the path', () => {
    const fixture = makeFixture();
    fixture.files.delete('lessons/lesson-02.md');

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('file_missing');
    expect(failure.file).toBe('lessons/lesson-02.md');
    expect(failure.message).toContain('lessons/lesson-02.md');
  });

  it('reports nothing at all from a refused release, rather than the lessons that did verify', () => {
    const fixture = makeFixture();
    fixture.files.delete('lessons/lesson-02.md');

    const outcome = verifyRelease(releaseDirFrom(fixture));

    expect(outcome.state).toBe('failed');
    expect(outcome).not.toHaveProperty('release');
  });
});

describe('reading the manifest itself', () => {
  it('refuses a release directory with no manifest, naming the file it looked for', () => {
    const dir = makeTempDir();
    tempDirs.push(dir);

    const failure = refusalOf(verifyRelease(dir));

    expect(failure.code).toBe('manifest_missing');
    expect(failure.message).toContain('learning-release.json');
  });

  it('refuses a manifest that is not valid JSON', () => {
    const fixture = makeFixture();
    const dir = releaseDirFrom(fixture);
    fs.writeFileSync(path.join(dir, 'learning-release.json'), '{ not json', 'utf8');

    const failure = refusalOf(verifyRelease(dir));

    expect(failure.code).toBe('manifest_unreadable');
  });

  it('refuses a manifest missing a required field, naming the field', () => {
    const fixture = makeFixture();
    delete (fixture.manifest as Partial<typeof fixture.manifest>).release_id;

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('manifest_invalid');
    expect(failure.message).toContain('release_id');
  });

  it('reads a later 1.x manifest, because the schema promises those stay compatible', () => {
    const fixture = makeFixture();
    fixture.manifest.schema_version = '1.1.0';

    const outcome = verifyRelease(releaseDirFrom(fixture));

    expect(outcome.state).toBe('verified');
  });

  it('refuses a release that carries no lessons, rather than importing an empty one', () => {
    const fixture = makeFixture();
    fixture.manifest.lessons = [];
    fixture.manifest.lab_downloads = [];

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('manifest_invalid');
    expect(failure.message).toContain('no lessons');
  });

  it('refuses a manifest schema version it was not written for, rather than guessing', () => {
    const fixture = makeFixture();
    fixture.manifest.schema_version = '2.0.0';

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('unsupported_manifest_schema');
    expect(failure.message).toContain('2.0.0');
  });
});

describe('conflicting identities between the manifest and the lesson files', () => {
  it('refuses two lesson entries sharing a lesson ID, naming the ID', () => {
    const fixture = makeFixture();
    (fixture.manifest.lessons[1] as { lesson_id: string }).lesson_id = 'FIX-LS-01';

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('duplicate_lesson_id');
    expect(failure.message).toContain('FIX-LS-01');
  });

  it('refuses two lesson entries claiming the same position in the order', () => {
    const fixture = makeFixture();
    (fixture.manifest.lessons[1] as { order: number }).order = 1;

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('duplicate_lesson_order');
  });

  it('refuses a lesson whose front-matter key differs from the manifest ID, naming both', () => {
    const fixture = makeFixture();
    replaceLessonFile(
      fixture,
      'lessons/lesson-02.md',
      lessonSource(
        [
          'document_id: FIX-DOC-02',
          'version: "1.0.0-draft"',
          'module: M020',
          'candidate_lesson_id: FIX-LS-99',
        ].join('\n'),
        '# Lesson 2: the authored title\n\nProse.',
      ),
    );

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('conflicting_lesson_id');
    expect(failure.message).toContain('FIX-LS-02');
    expect(failure.message).toContain('FIX-LS-99');
    expect(failure.file).toBe('lessons/lesson-02.md');
  });

  it('refuses a lesson file that is a different document from the one the manifest entry names', () => {
    const fixture = makeFixture();
    replaceLessonFile(
      fixture,
      'lessons/lesson-02.md',
      lessonSource(
        [
          'document_id: FIX-DOC-OLD',
          'version: "1.0.0-draft"',
          'module: M020',
          'candidate_lesson_id: FIX-LS-02',
        ].join('\n'),
        '# An older lesson\n\nProse.',
      ),
    );

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('conflicting_document_id');
    expect(failure.message).toContain('FIX-DOC-OLD');
    expect(failure.message).toContain('FIX-DOC-02');
  });

  it('refuses a lesson whose front-matter version is not even a string, rather than skipping the check', () => {
    const fixture = makeFixture();
    replaceLessonFile(
      fixture,
      'lessons/lesson-02.md',
      lessonSource(
        // Unquoted, so YAML reads it as the number 2 — the shape that slips past a string-only check.
        [
          'document_id: FIX-DOC-02',
          'version: 2',
          'module: M020',
          'candidate_lesson_id: FIX-LS-02',
        ].join('\n'),
        '# Lesson 2: the authored title\n\nProse.',
      ),
    );

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('conflicting_version');
    expect(failure.file).toBe('lessons/lesson-02.md');
  });

  it('refuses a lesson whose front-matter document ID is not even a string', () => {
    const fixture = makeFixture();
    replaceLessonFile(
      fixture,
      'lessons/lesson-02.md',
      lessonSource(
        [
          'document_id: 999',
          'version: "1.0.0-draft"',
          'module: M020',
          'candidate_lesson_id: FIX-LS-02',
        ].join('\n'),
        '# Lesson 2: the authored title\n\nProse.',
      ),
    );

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('conflicting_document_id');
    expect(failure.message).toContain('999');
  });

  it('refuses a lesson file at a different content version from the manifest entry', () => {
    const fixture = makeFixture();
    replaceLessonFile(
      fixture,
      'lessons/lesson-02.md',
      lessonSource(
        [
          'document_id: FIX-DOC-02',
          'version: "0.9.0-draft"',
          'module: M020',
          'candidate_lesson_id: FIX-LS-02',
        ].join('\n'),
        '# Lesson 2: the authored title\n\nProse.',
      ),
    );

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('conflicting_version');
    expect(failure.message).toContain('0.9.0-draft');
  });
});

describe('reading the lesson file', () => {
  it('refuses a lesson with no front matter at all', () => {
    const fixture = makeFixture();
    replaceLessonFile(
      fixture,
      'lessons/lesson-02.md',
      '# Lesson 2\n\nProse with no front matter.\n',
    );

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('front_matter_missing');
    expect(failure.file).toBe('lessons/lesson-02.md');
  });

  it('refuses a lesson whose front matter cannot be parsed', () => {
    const fixture = makeFixture();
    replaceLessonFile(
      fixture,
      'lessons/lesson-02.md',
      '---\ndocument_id: "unterminated\n  - [broken\n---\n\n# Lesson 2\n\nProse.\n',
    );

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('front_matter_invalid');
  });

  it('refuses a front matter that refers to itself, rather than crashing at store time', () => {
    const fixture = makeFixture();
    replaceLessonFile(
      fixture,
      'lessons/lesson-02.md',
      lessonSource(
        // A YAML alias cycle parses into a circular object. Unrefused, it passes every identity
        // check and then throws inside JSON.stringify when the importer stores it — an uncaught
        // crash at startup instead of the named refusal the app promises.
        [
          'document_id: FIX-DOC-02',
          'version: "1.0.0-draft"',
          'module: M020',
          'candidate_lesson_id: FIX-LS-02',
          'notes: &loop',
          '  self: *loop',
        ].join('\n'),
        '# Lesson 2: the authored title\n\nProse.',
      ),
    );

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('front_matter_invalid');
    expect(failure.file).toBe('lessons/lesson-02.md');
  });

  it('refuses a lesson whose front matter carries no candidate_lesson_id', () => {
    const fixture = makeFixture();
    replaceLessonFile(
      fixture,
      'lessons/lesson-02.md',
      lessonSource(
        ['document_id: FIX-DOC-02', 'version: "1.0.0-draft"', 'module: M020'].join('\n'),
        '# Lesson 2: the authored title\n\nProse.',
      ),
    );

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('front_matter_invalid');
    expect(failure.message).toContain('candidate_lesson_id');
  });

  it('refuses a lesson body with no H1, rather than falling back to the filename', () => {
    const fixture = makeFixture();
    replaceLessonFile(
      fixture,
      'lessons/lesson-02.md',
      lessonSource(
        [
          'document_id: FIX-DOC-02',
          'version: "1.0.0-draft"',
          'module: M020',
          'candidate_lesson_id: FIX-LS-02',
        ].join('\n'),
        '## Only a second-level heading\n\nProse.',
      ),
    );

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('title_missing');
    expect(failure.file).toBe('lessons/lesson-02.md');
  });

  it('takes the display title from the first H1 and keeps the manifest title beside it', () => {
    const release = releaseOf(verifyRelease(releaseDirFrom(makeFixture())));

    expect(release.lessons[0]?.displayTitle).toBe('Lesson 1: the authored title');
    expect(release.lessons[0]?.manifestTitle).toBe('Lesson 1 as the manifest names it');
  });

  it('preserves the authored front matter, including its prose lists', () => {
    const release = releaseOf(verifyRelease(releaseDirFrom(makeFixture())));

    expect(release.lessons[0]?.frontMatter).toMatchObject({
      document_id: 'FIX-DOC-01',
      module: 'M020',
      prerequisites: ['Has opened a web page'],
    });
  });

  it('keeps the lesson source text exactly as received', () => {
    const fixture = makeFixture();
    const source = (fixture.files.get('lessons/lesson-01.md') as Buffer).toString('utf8');

    const release = releaseOf(verifyRelease(releaseDirFrom(fixture)));

    expect(release.lessons[0]?.sourceText).toBe(source);
  });
});

describe('lab kits referenced by lessons', () => {
  it('refuses a lesson pointing at a lab the manifest does not carry, naming both', () => {
    const fixture = makeFixture();
    (fixture.manifest.lessons[1] as { lab_id: string }).lab_id = 'FIX-LAB-NOPE';
    fixture.manifest.lab_downloads = [];

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('lab_not_found');
    expect(failure.message).toContain('FIX-LAB-NOPE');
    expect(failure.message).toContain('FIX-LS-02');
  });

  it('refuses two lab entries sharing a lab ID', () => {
    const fixture = makeFixture();
    const first = fixture.manifest.lab_downloads[0] as FixtureLabEntry;
    fixture.manifest.lab_downloads = [first, { ...first, lesson_ids: [...first.lesson_ids] }];

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('duplicate_lab_id');
    expect(failure.message).toContain('FIX-LAB-02');
  });

  it('refuses a lab whose lesson list disagrees with the lessons pointing at it', () => {
    const fixture = makeFixture();
    (fixture.manifest.lab_downloads[0] as { lesson_ids: string[] }).lesson_ids = [
      'FIX-LS-01',
      'FIX-LS-02',
    ];

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('lab_lesson_mismatch');
    expect(failure.message).toContain('FIX-LAB-02');
    expect(failure.message).toContain('FIX-LS-01');
  });

  it('refuses a lab whose lesson list omits a lesson that points at it', () => {
    const fixture = makeFixture();
    (fixture.manifest.lab_downloads[0] as { lesson_ids: string[] }).lesson_ids = [];

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('lab_lesson_mismatch');
    expect(failure.message).toContain('FIX-LS-02');
  });

  it('records the verified lab kit by reference, with its version, hash and size', () => {
    const fixture = makeFixture();
    const bytes = fixture.files.get('labs/kit-02.zip') as Buffer;

    const release = releaseOf(verifyRelease(releaseDirFrom(fixture)));

    expect(release.labKits).toEqual([
      {
        labId: 'FIX-LAB-02',
        version: '1.0.0-draft',
        sourcePath: 'labs/kit-02.zip',
        sha256: sha256(bytes),
        byteSize: bytes.byteLength,
        lessonIds: ['FIX-LS-02'],
      },
    ]);
  });
});

describe('the release the author actually supplied', () => {
  it('verifies clean: fifteen lessons, authored order, authored versions, Lesson 1 with no lab', () => {
    const release = releaseOf(verifyRelease(authorSuppliedFsseReleaseDir()));

    expect(release.releaseId).toBe('FSSE-HTTP-FIRST-FIFTEEN');
    expect(release.version).toBe('1.0.1-draft');
    expect(release.lessons.map((lesson) => lesson.candidateLessonId)).toEqual([
      'LS-M020-01',
      'LS-M020-02',
      'LS-M020-03',
      'LS-M020-04',
      'LS-M020-05',
      'LS-M020-06',
      'LS-M020-07',
      'LS-M020-08',
      'LS-M021-01',
      'LS-M021-02',
      'LS-M021-03',
      'LS-M021-04',
      'LS-M021-05',
      'LS-M021-06',
      'LS-M021-07',
    ]);
    expect(release.lessons.map((lesson) => lesson.order)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
    ]);
    // Lesson 1 was revised long ago; lessons 2 and 7 carry the 1.0.1 corrections (CF-001, CF-002).
    expect(release.lessons.map((lesson) => lesson.contentVersion)).toEqual([
      '2.0.0-draft',
      '1.0.1-draft',
      '1.0.0-draft',
      '1.0.0-draft',
      '1.0.0-draft',
      '1.0.0-draft',
      '1.0.1-draft',
      ...Array.from({ length: 8 }, () => '1.0.0-draft'),
    ]);
    expect(release.lessons[0]?.labId).toBeNull();
    expect(release.lessons.map((lesson) => lesson.labId).slice(1)).toEqual([
      'FSSE-HTTP-LAB-02',
      'FSSE-HTTP-LAB-03-05',
      'FSSE-HTTP-LAB-03-05',
      'FSSE-HTTP-LAB-03-05',
      'FSSE-HTTP-LAB-06-08',
      'FSSE-HTTP-LAB-06-08',
      'FSSE-HTTP-LAB-06-08',
      'FSSE-HTTP-LAB-09-13',
      'FSSE-HTTP-LAB-09-13',
      'FSSE-HTTP-LAB-09-13',
      'FSSE-HTTP-LAB-09-13',
      'FSSE-HTTP-LAB-09-13',
      'FSSE-HTTP-LAB-14-15',
      'FSSE-HTTP-LAB-14-15',
    ]);
  });

  it('reads each display title from the lesson file, not from the manifest or the filename', () => {
    const release = releaseOf(verifyRelease(authorSuppliedFsseReleaseDir()));

    expect(release.lessons[0]?.displayTitle).toBe(
      'Lesson 1: What happens when your browser asks for something?',
    );
    for (const lesson of release.lessons) {
      expect(lesson.displayTitle).not.toContain('.md');
      expect(lesson.sourceText.length).toBeGreaterThan(1000);
    }
  });

  it('carries the five lab kits and the 45-entry activity file it references', () => {
    const release = releaseOf(verifyRelease(authorSuppliedFsseReleaseDir()));

    expect(release.labKits.map((kit) => kit.labId)).toEqual([
      'FSSE-HTTP-LAB-02',
      'FSSE-HTTP-LAB-03-05',
      'FSSE-HTTP-LAB-06-08',
      'FSSE-HTTP-LAB-09-13',
      'FSSE-HTTP-LAB-14-15',
    ]);
    // The two kits that nest a corrected lesson advance with it; the other three do not.
    expect(release.labKits.map((kit) => kit.version)).toEqual([
      '1.0.1-draft',
      '1.0.0-draft',
      '1.0.1-draft',
      '1.0.0-draft',
      '1.0.0-draft',
    ]);
    expect(release.activitySet.sourcePath).toBe('trial-activities.json');
    const activitySet = JSON.parse(release.activitySet.sourceText) as {
      activity_set_id: string;
      activities: unknown[];
    };
    expect(activitySet.activity_set_id).toBe('FSSE-HTTP-FIRST-FIFTEEN-ACTIVITIES');
    expect(activitySet.activities).toHaveLength(45);
  });

  it('carries the release identity the author published, not just its ID', () => {
    const release = releaseOf(verifyRelease(authorSuppliedFsseReleaseDir()));

    expect(release.date).toBe('2026-09-21');
    expect(release.status).toContain('owner-review candidate');
    expect(release.status).toContain('CF-001 and CF-002 corrected');
    expect(release.audience).toContain('caching mechanisms');
    expect(release.sourceOfTruth).toBe('The supplied UTF-8 Markdown lesson files');
  });

  it('catches a corrupted hash on the last lab kit, not only the first', () => {
    const dir = makeTempDir();
    tempDirs.push(dir);
    copyReleaseDir(authorSuppliedFsseReleaseDir(), dir);
    patchManifest(dir, (manifest) => {
      (manifest.lab_downloads[4] as { sha256: string }).sha256 = 'd'.repeat(64);
    });

    const failure = refusalOf(verifyRelease(dir));

    expect(failure.code).toBe('hash_mismatch');
    expect(failure.file).toBe('labs/HTTP_Lessons_14_15_Investigation_Kit_v1.zip');
  });

  it('catches a corrupted hash on the last lesson, not only the first', () => {
    const dir = makeTempDir();
    tempDirs.push(dir);
    copyReleaseDir(authorSuppliedFsseReleaseDir(), dir);
    patchManifest(dir, (manifest) => {
      (manifest.lessons[14] as { sha256: string }).sha256 = 'e'.repeat(64);
    });

    const failure = refusalOf(verifyRelease(dir));

    expect(failure.code).toBe('hash_mismatch');
    expect(failure.file).toBe('lessons/HTTP_Lesson_15_Student_Edition_v1.md');
  });

  it('records the manifest hash it verified the release against', () => {
    const release = releaseOf(verifyRelease(authorSuppliedFsseReleaseDir()));
    const manifestBytes = fs.readFileSync(
      path.join(authorSuppliedFsseReleaseDir(), 'learning-release.json'),
    );

    expect(release.manifestSha256).toBe(sha256(manifestBytes));
  });
});

/**
 * Criterion C2 in docs/specs/content-release-corrections-101.md (extending the two C2s before
 * it). The superseded packages stay in the repo as the baselines the current release's
 * compatibility claim is checked against. The 1.0.1 corrections are the first release update that
 * legitimately changes shipped lesson bytes, so "agrees" now means: every lesson keeps its ID and
 * order, and its content either carries the identical (version, sha256) pair or carries exactly
 * the transition `content-corrections.json` authorizes — nothing changed silently. When Milestone
 * 2 keys learner state on (candidate_lesson_id, content_version), old attempts keep the version
 * they recorded; that is why an authorized change advances the version rather than reusing it.
 */
describe('the superseded releases, still beside the corrected fifteen', () => {
  const baselines = [
    {
      name: 'first-five',
      releaseId: 'FSSE-HTTP-FIRST-FIVE',
      lessonCount: 5,
      dir: path.join(repoRoot, 'content', 'releases', 'vs-code-first-five-v1', 'content'),
    },
    {
      name: 'thirteen',
      releaseId: 'FSSE-HTTP-FIRST-THIRTEEN',
      lessonCount: 13,
      dir: path.join(repoRoot, 'content', 'releases', 'http-lessons-09-13-release-v1', 'content'),
    },
    {
      name: 'fifteen-1.0.0',
      releaseId: 'FSSE-HTTP-FIRST-FIFTEEN',
      lessonCount: 15,
      dir: path.join(repoRoot, 'content', 'releases', 'http-lessons-14-15-release-v1', 'content'),
    },
  ] as const;

  /** The author's signed-off transitions: lesson ID → the previous and current identity pairs. */
  const authorized = new Map(
    (
      JSON.parse(
        fs.readFileSync(
          path.join(
            repoRoot,
            'content',
            'releases',
            'http-first-fifteen-v1_0_1',
            'content-corrections.json',
          ),
          'utf8',
        ),
      ) as {
        lessons: {
          lesson_id: string;
          previous_version: string;
          previous_sha256: string;
          version: string;
          sha256: string;
        }[];
      }
    ).lessons.map((entry) => [entry.lesson_id, entry]),
  );

  it.each(baselines)('the $name release still verifies clean from its own directory', (base) => {
    const release = releaseOf(verifyRelease(base.dir));

    expect(release.releaseId).toBe(base.releaseId);
    expect(release.lessons).toHaveLength(base.lessonCount);
  });

  it('accepts exactly CF-001 and CF-002, each advancing 1.0.0-draft to 1.0.1-draft', () => {
    expect([...authorized.keys()].sort()).toEqual(['LS-M020-02', 'LS-M020-07']);
    for (const entry of authorized.values()) {
      expect(entry.previous_version).toBe('1.0.0-draft');
      expect(entry.version).toBe('1.0.1-draft');
      expect(entry.sha256).not.toBe(entry.previous_sha256);
    }
  });

  it.each(baselines)(
    'the $name release agrees with the current one, allowing only the authorized corrections',
    (base) => {
      const baseline = releaseOf(verifyRelease(base.dir));
      const current = releaseOf(verifyRelease(authorSuppliedFsseReleaseDir()));

      // Guard against a vacuous pass: the current release must be the corrected reissue, not the
      // baseline read back.
      expect(current.version).toBe('1.0.1-draft');
      expect(`${current.releaseId}@${current.version}`).not.toBe(
        `${baseline.releaseId}@${baseline.version}`,
      );

      for (const before of baseline.lessons) {
        const after = current.lessons.find(
          (lesson) => lesson.candidateLessonId === before.candidateLessonId,
        );
        expect(after, `${before.candidateLessonId} must survive the release update`).toBeDefined();
        expect(after?.order).toBe(before.order);

        const correction = authorized.get(before.candidateLessonId);
        if (correction && before.sha256 === correction.previous_sha256) {
          // The baseline holds the pre-correction bytes: the current release must carry exactly
          // the authorized replacement, not some third version.
          expect({ contentVersion: after?.contentVersion, sha256: after?.sha256 }).toEqual({
            contentVersion: correction.version,
            sha256: correction.sha256,
          });
        } else {
          expect({
            contentVersion: after?.contentVersion,
            sha256: after?.sha256,
          }).toEqual({
            contentVersion: before.contentVersion,
            sha256: before.sha256,
          });
        }
      }
    },
  );
});

/**
 * Criteria I2–I5 in docs/specs/activity-placement.md. The activity file's bytes have been hash
 * verified since slice 1 and never read. Reading it makes three new ways for a release to be
 * wrong, and each is refused by name rather than discovered later as an activity nobody can see.
 */
describe('the activity set', () => {
  const activity = (over: Record<string, unknown> = {}) => ({
    activity_id: 'ACT-FIX-01-01',
    lesson_id: 'FIX-LS-01',
    lesson_version: '1.0.0-draft',
    kind: 'interpretation',
    title: 'Practice A',
    source_heading: 'Practice A',
    prompt_markdown: 'Explain the exchange.',
    response_fields: ['prediction'],
    ...over,
  });

  const withActivities = (activities: unknown[]): Fixture => {
    const fixture = makeFixture();
    replaceActivitySet(fixture, JSON.stringify({ schema_version: '1.0.0', activities }));
    return fixture;
  };

  it('verifies a release whose activities all name lessons it carries', () => {
    const release = releaseOf(
      verifyRelease(
        releaseDirFrom(
          withActivities([
            activity(),
            activity({ activity_id: 'ACT-FIX-02-01', lesson_id: 'FIX-LS-02' }),
          ]),
        ),
      ),
    );

    expect(release.lessons).toHaveLength(2);
    expect(release.activitySet.sourceText).toContain('ACT-FIX-02-01');
  });

  it('refuses an activity file that is not readable JSON, naming the file', () => {
    const fixture = makeFixture();
    replaceActivitySet(fixture, '{ "activities": [ ');

    const failure = refusalOf(verifyRelease(releaseDirFrom(fixture)));

    expect(failure.code).toBe('activity_set_invalid');
    expect(failure.file).toBe('trial-activities.json');
  });

  it('refuses an activity file whose top level carries no activities array', () => {
    const fixture = makeFixture();
    replaceActivitySet(fixture, '{"schema_version": "1.0.0"}');

    expect(refusalOf(verifyRelease(releaseDirFrom(fixture))).code).toBe('activity_set_invalid');
  });

  it('refuses an activity whose fields are not the shape they must be', () => {
    const failure = refusalOf(
      verifyRelease(releaseDirFrom(withActivities([activity({ source_heading: 42 })]))),
    );

    expect(failure.code).toBe('activity_set_invalid');
    expect(failure.message).toContain('source_heading');
  });

  it('refuses an activity naming a lesson the release does not carry', () => {
    const failure = refusalOf(
      verifyRelease(releaseDirFrom(withActivities([activity({ lesson_id: 'FIX-LS-99' })]))),
    );

    expect(failure.code).toBe('activity_lesson_mismatch');
    expect(failure.message).toContain('FIX-LS-99');
    expect(failure.message).toContain('ACT-FIX-01-01');
  });

  it('refuses a repeated activity id', () => {
    const failure = refusalOf(
      verifyRelease(
        releaseDirFrom(withActivities([activity(), activity({ lesson_id: 'FIX-LS-02' })])),
      ),
    );

    expect(failure.code).toBe('duplicate_activity_id');
    expect(failure.message).toContain('ACT-FIX-01-01');
  });

  it('still refuses a tampered activity file by its hash, before it is ever read', () => {
    const fixture = makeFixture();
    fixture.files.set('trial-activities.json', Buffer.from('{"activities": []}\n\n', 'utf8'));

    expect(refusalOf(verifyRelease(releaseDirFrom(fixture))).code).toBe('hash_mismatch');
  });
});
