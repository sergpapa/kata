# Changes in this package

## 1.0.3-draft — 2026-11-24

Built in this repository with `npm run release:build` from `content/source/fsse/` (ADR 0013).

- Lesson 6 (`LS-M020-06`, to `1.0.1-draft`) draws its flowchart as a Kata flow (ADR 0027): the
  Mermaid block's nodes, words and arrows, one key step with a note (the 404 fallback) and a
  caption, laid out by the app. The Mermaid block stays directly after it, unchanged, and is drawn
  only if the flow cannot be. No lesson wording changes, and the "In words:" paragraph is unchanged.
- Its 3 activities move their `lesson_version` with it, and the Lessons 6–8 kit
  (`FSSE-HTTP-LAB-06-08`), which carries a copy of the lesson, moves to `1.0.2-draft`.
- Changes no other lesson, kit or activity. Every lesson diagram in this release is now a Kata
  diagram.

## 1.0.2-draft — 2026-11-24

Built in this repository with `npm run release:build` from `content/source/fsse/` (ADR 0013).

- Lessons 1 (`LS-M020-01`, to `2.0.1-draft`), 2 (`LS-M020-02`, to `1.0.2-draft`), 5 (`LS-M020-05`, to `1.0.1-draft`) and 11 (`LS-M021-03`, to `1.0.1-draft`) draw their sequence diagrams as Kata diagrams (ADR 0025). Each says what its Mermaid block says, step by step and in order, and adds phase names, participant notes, one key step with a note, and a caption. The Mermaid block stays directly after it, unchanged, and is drawn only if the Kata diagram cannot be.
- Lesson 2's note over the browser is drawn as a step the browser takes on its own. Lesson 5's two parallel branches, the referenced image and the referenced script, are each a phase, and its caption says either can finish first.
- No sentence of lesson prose changes, and every "In words:" paragraph is unchanged. Lesson 11 has none (it describes its diagram in the paragraph before it); that is open finding CF-003 in the app repository's `docs/content-feedback.md`.
- Their 12 activities move their `lesson_version` with them. The three kits that carry a copy of one of these lessons move one patch version: Lesson 2 (`FSSE-HTTP-LAB-02`, to `1.0.2-draft`), Lessons 3–5 (`FSSE-HTTP-LAB-03-05`, to `1.0.1-draft`) and Lessons 9–13 (`FSSE-HTTP-LAB-09-13`, to `1.0.1-draft`). Only the lesson copy inside each changes.
- Changes no other lesson, kit or activity. `content-corrections.json` and `CONTENT_CORRECTIONS_1_0_1.md` still record the 1.0.1 corrections.

## 1.0.1-draft — 2026-09-21

- Accepted CF-001: replaced the raw semicolon in Lesson 2's Mermaid sequence message with a comma.
- Accepted CF-002: replaced the internal lesson ID in Lesson 7's prerequisite prose with “Lesson 6.”
- Advanced both lesson versions and the containing Lesson 2 / Lessons 6–8 kit versions to 1.0.1-draft; synchronized nested lesson copies and hashes.
- Updated six activity lesson-version references while preserving every stable ID and prompt.
- Added a correction register and machine-readable old-to-new hash transitions for the coder.
- Updated the authoring standard to require explicit Mermaid parser and rendering checks; recorded unavailable local checks honestly.
- Preserved the other thirteen lesson sources, three lab archives, exercise code, and superseded releases.

## 1.0.0-draft — 2026-09-21

- Added Lessons 14–15 with stable IDs LS-M021-06 and LS-M021-07.
- Added an unfamiliar-service investigation, a deliberate validator defect, complete repair, and supported transfer with a different cause.
- Added meaningful original/fixed checks, a learner regression worksheet, complete examples, hints, source-trace explanations, and actual author CLI captures.
- Added six optional practice records; retained the preceding 39 unchanged.
- Retained all 13 preceding lesson sources and four lab archives unchanged in a cumulative fifteen-lesson registry.
- Added coder preservation and acceptance instructions, owner review prompts, and verification limits.
- Clarified that M021-08 review and M021-09 fresh independent transfer remain later work; supported transfer in Lesson 15 does not replace them.

The original course UI and learner state were not edited here. No app deployment or independent learner competency is claimed.
