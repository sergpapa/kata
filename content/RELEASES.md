# Received content releases

Every package the content author ships lands here byte-for-byte, in its own directory named after
the package's inner folder. Never edit anything under `releases/` — each package is byte-addressed
(`package-manifest.json` and `learning-release.json` carry a SHA-256 per file) and the importer
verifies those hashes. Proposed content changes go to `docs/content-feedback.md` for the owner.

**Current releases**, one per course (ADR 0018), each named by its course's `releaseDir` in
`apps/server/src/config.ts`:

- Full-Stack Software Engineering (`FSSE`): `releases/http-first-fifteen-v1_0_3/`, built in this
  repo with `release:build` from `content/source/fsse/`, seeded from `http-first-fifteen-v1_0_1`.
- QA Automation Engineering (`QAAE`): `releases/qaae-q02-v1_0_3/`, built in this repo with
  `release:build` from `content/source/qaae/`. Its predecessor `qaae-lesson-01-v1` was assembled
  once by script, because a course's first release has no previous release to build from.

| Directory                                   | Package / release ID                                                    | Received   | Status                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------- | ----------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `releases/http-first-fifteen-v1_0_3/`       | `FSSE-HTTP-FIRST-FIFTEEN@1.0.3-draft`                                   | 2026-11-24 | **Current.** Built from `content/source/fsse/`; Lesson 6 draws its flowchart as a Kata flow (ADR 0027), Mermaid kept as its fallback, so every diagram is a Kata diagram; its Lessons 6–8 kit at 1.0.2-draft; everything else byte for byte `1.0.2-draft`                                                      |
| `releases/http-first-fifteen-v1_0_2/`       | `FSSE-HTTP-FIRST-FIFTEEN@1.0.2-draft`                                   | 2026-11-24 | Superseded by `http-first-fifteen-v1_0_3`, and its build baseline. Built in this repo from `content/source/fsse/`; Lessons 1, 2, 5 and 11 draw their diagrams as Kata diagrams (ADR 0025), Mermaid kept as each fallback; their three kits move one patch version; everything else byte for byte `1.0.1-draft` |
| `releases/http-first-fifteen-v1_0_1/`       | `FSSE-HTTP-FIRST-FIFTEEN@1.0.1-draft`                                   | 2026-09-21 | Superseded by `http-first-fifteen-v1_0_2`, and its build baseline. Lessons 1–15 with CF-001/CF-002 accepted (lessons 2 and 7 at 1.0.1-draft); the investigation kit still ships deliberately faulty starter code — that is the exercise                                                                        |
| `releases/qaae-q02-v1_0_3/`                 | `QAAE-Q02` / `QAAE-Q02@1.2.3-draft`                                     | 2026-11-24 | **Current for QAAE.** Seven lessons draw their flowcharts as Kata flows (ADR 0027), Mermaid kept as each fallback, so every diagram is a Kata diagram; their three kits move one patch version; everything else byte for byte `1.2.2-draft`; owner-review candidate                                            |
| `releases/qaae-q02-v1_0_2/`                 | `QAAE-Q02` / `QAAE-Q02@1.2.2-draft`                                     | 2026-11-24 | Superseded by `qaae-q02-v1_0_3`, and its build baseline. Lesson 4 and M002 Lesson 2 at 1.0.1-draft draw their diagrams as Kata diagrams (ADR 0025), Mermaid kept as each fallback; their two kits at 1.0.1-draft; everything else byte for byte `1.2.1-draft`; owner-review candidate                          |
| `releases/qaae-q02-v1_0_1/`                 | `QAAE-Q02` / `QAAE-Q02@1.2.1-draft`                                     | 2026-11-20 | Superseded by `qaae-q02-v1_0_2`; Lesson 1 at 1.0.2-draft draws its diagram as a Kata diagram; the build's comparison baseline for `qaae-q02-v1_0_2`                                                                                                                                                            |
| `releases/qaae-q02-v1/`                     | `QAAE-Q02` / `QAAE-Q02@1.2.0-draft`                                     | 2026-11-20 | Superseded by `qaae-q02-v1_0_1`; modules Q01 and Q02: twelve lessons, four kits, 59 activities; was the build's comparison baseline for `qaae-q02-v1_0_1`                                                                                                                                                      |
| `releases/qaae-q01-v1/`                     | `QAAE-Q01` / `QAAE-Q01@1.1.0-draft`                                     | 2026-11-19 | Superseded by `qaae-q02-v1`; module Q01: five lessons, three kits, 24 activities; Lesson 1 corrected to 1.0.1-draft; the build's comparison baseline for `qaae-q02-v1`                                                                                                                                         |
| `releases/qaae-lesson-01-v1/`               | `QAAE-LESSON-01` / `QAAE-LESSON-01@1.0.0-draft`                         | 2026-11-03 | Superseded by `qaae-q01-v1`; QA Lesson 1 only, no lab                                                                                                                                                                                                                                                          |
| `releases/http-lessons-14-15-release-v1/`   | `FSSE-HTTP-INVESTIGATION-14-15` / `FSSE-HTTP-FIRST-FIFTEEN@1.0.0-draft` | 2026-09-21 | Superseded; verified baseline, and the pre-correction bytes `content-corrections.json` names as previous                                                                                                                                                                                                       |
| `releases/http-lessons-09-13-release-v1/`   | `FSSE-HTTP-CACHING-09-13` / `FSSE-HTTP-FIRST-THIRTEEN`                  | 2026-09-21 | Superseded; verified baseline for lessons 1–13 continuity                                                                                                                                                                                                                                                      |
| `releases/http-depth-and-lessons-06-08-v1/` | `FSSE-HTTP-FIRST-EIGHT` chain                                           | 2026-09-21 | Superseded content; current curriculum specifications (v1_1) and the Lesson-08 owner review                                                                                                                                                                                                                    |
| `releases/vs-code-first-five-v1/`           | `FSSE-VSCODE-FIRST-FIVE-HANDOFF` / `FSSE-HTTP-FIRST-FIVE`               | 2026-09-11 | Superseded; holds the app/architecture handoff that governs this build                                                                                                                                                                                                                                         |

Releases are cumulative: each re-ships everything before it so it verifies stand-alone. The
duplication across directories is deliberate and cheap — git stores identical bytes once — and
pruning a superseded package would break its manifest hashes and the regression test that proves
old releases still verify (`apps/server/src/modules/content/verify.test.ts`).

Adding a new drop: copy its inner package folder in unchanged, point its course's `releaseDir` in
`apps/server/src/config.ts` at it (and the path in `config.test.ts`), and update this file. The
`content/releases/** -text` rule in `.gitattributes` already protects it from line-ending
conversion. See ADR 0009 for why the layout is shaped this way.

**Building a reissue here (ADR 0013).** Releases are now built in this repo, never edited in
place. Seed an editable source once with `npm run release:seed -- content/releases/<current>
content/source`, edit lessons, kits and activities there, then run `npm run release:build --
content/source content/releases/<new>`. The build refuses anything inconsistent and prints
exactly which lessons and kits changed, followed by the make-current steps above. The full
contract is in `docs/specs/release-packaging.md`.
