# Verification and known limits

## 1.0.3-draft: a Kata flow in Lesson 6 (2026-11-24)

Checked in the app repository, by automated checks and the author; no learner has used it.

- **Same diagram, new drawing.** The flow has the Mermaid block's nodes, words, questions and arrows with their labels (`apps/web/src/markdown/kataFlowLessons.test.tsx`). With the flow removed, the lesson is its 1.0.2-draft package bytes apart from `version` and `date`.
- **Drawn in the page, not Mermaid.** In Chromium at 375, 768 and 1440 pixels in both colour schemes, the flow fits the lesson column with nothing scrolling sideways, and every kind of text in it measures at least 4.5:1. At 1440 it draws boxes and connectors, none crossing a box (`npm run screenshots`).
- **The build.** A test rebuilds this package from its source and compares it byte for byte (`apps/server/src/authoring/realFsseSource.test.ts`).

Not checked: no separate review session read the added note and caption; the kit's own tests were not rerun, since only the lesson copy inside it changed; Firefox, WebKit and a screen reader.

## 1.0.2-draft: Kata diagrams in Lessons 1, 2, 5 and 11 (2026-11-24)

Checked in the app repository, by automated checks and the author; no learner has used them.

- **Same diagram, new drawing.** Each Kata diagram says what its Mermaid block says, step by step: every message with the same sender, receiver, words and order, Lesson 2's note over the browser as a step the browser takes on its own, and each of Lesson 5's two parallel branches as one phase holding exactly that branch's steps (`apps/web/src/markdown/kataLessons.test.tsx`). With the Kata fence removed, each lesson is its 1.0.1-draft package bytes apart from `version` and `date`, so the Mermaid blocks and "In words:" paragraphs are unchanged.
- **Drawn in the page, not Mermaid.** Each page draws one Kata diagram and no diagram frame, and Mermaid is never asked for it. In Chromium at 375, 768 and 1440 pixels in both colour schemes, each diagram is no wider than the lesson column, nothing inside it scrolls sideways, and every kind of text in it measures at least 4.5:1 on its background (`npm run screenshots`).
- **The build.** `npm run release:build` recomputed every hash and ran the app's importer on the result (`package-verification.json`). A test rebuilds this package from its source and compares it byte for byte, and checks that the documents this release does not reissue are byte for byte those of 1.0.1-draft (`apps/server/src/authoring/realFsseSource.test.ts`).
- **The added content.** The phase names, participant notes, key-step notes and captions restate each lesson's own text around its diagram, as checked by their author. They add no claim the lessons do not make.

Not checked: no separate review session read the added content; the kits' own tests were not rerun, since only the lesson copy inside each kit changed; Firefox, WebKit and a screen reader. Lesson 11's diagram is described in the paragraph before it, not by an "In words:" paragraph after it, so the app links no description to it (finding CF-003).

## 1.0.1-draft

Date: 2026-09-21. Status: content correction release 1.0.1-draft; application import/render acceptance pending.

## Current correction checks

CF-001 and CF-002 are applied exactly, with only lesson version/date updates in addition to the approved wording changes. Canonical lessons and nested lab copies match. Both containing kit manifests, recorded byte counts, archive hashes, six activity lesson-version references, release metadata, and package records are synchronized. Stable IDs and all other lesson bodies are retained.

All five current lesson Mermaid blocks were inspected for the reported raw-semicolon message defect; none retains it. This is a source inspection, not a Mermaid parser run. The submitted implementation review reports that the comma version renders successfully; its measured dimensions are attributed in the feedback register.

A local Mermaid runtime is unavailable. A bounded package-registry request timed out, so this reissue does not claim a new parser or visual-render verification. The authoring standard now requires both checks, and the coder's acceptance instructions specify the app's pinned Mermaid version. No source content is silently rewritten by the renderer.

## Retained execution evidence from release 1.0.0-draft

The following results were recorded for the unchanged Lessons 14–15 kit in the preceding release. This wording/diagram correction did not rerun those runtime suites.

| Check | Observed result |
| --- | --- |
| Environment | Linux; Node.js v24.19.0; curl 8.5.0 |
| Original incident suite | 17 passed, 5 expected failures |
| Worked incident repair | 22 passed, 0 failed |
| Original transfer suite | 3 passed, 5 expected failures |
| Worked transfer repair | 8 passed, 0 failed |
| Distributed regression worksheet | 1 skipped; no pass claimed |
| Completed regression before/after incident repair | 1 meaningful failure, then 1 pass |
| Always-200 alternative | Rejected by 9 incident checks |
| Hash-whole-source alternative | Rejected by 3 local stability/selection checks |
| CLI rehearsal | 20 exchanges, covering original/repaired incident and both transfer request orders |
| Reset and lifecycle | Baseline restored data while preserving edits/observations; show was read only; six owned server processes shut down cleanly |

The local HTTP suites exercise behavior rather than requiring the reference solution's hash algorithm. The transfer accepts removing the internal saved-result optimization if correct selection and stable conditional reuse remain. Hash-whole-source failures must not be misreported as identical to the original false-validation correctness defect.

The lab contains `author-verification.json` and actual author CLI response captures under `reference/author-captures.json`. The captures exclude the observation-page HTML/script and label their provenance. They are not learner observations or actual browser results.

## Package and extraction

`package-verification.json` records this correction's hash checks, stable IDs, lesson order, activity versions/headings, Markdown fences, archive integrity, exact nested lesson copies, unchanged runtime code, and preservation of unaffected content. The prior new-kit clean-extraction result remains historical evidence in that kit's original release. No runtime suites were re-run for this source-only correction.

## Explicit limits

- **Browser-cache rehearsal:** not performed. The installed browser automation package points to a missing Chromium binary. Expected browser behavior is explained and an actual rehearsal procedure is supplied.
- **Native Windows/macOS:** not performed. The PowerShell curl distinction is documented; portable-looking commands are not evidence of execution on those systems.
- **Course-app integration:** not performed here. The separate coder must check import, rendering, persistence, and downloads in the existing app.
- **Mermaid parser/render run:** supplied correction is confirmed by the reported implementation review and official syntax guidance; a new author-side engine run was unavailable. Check the actual app before marking integration complete.
- **Learner review and competence:** no new learner execution or mastery is asserted. The user's reported positive content review covers Lessons 1–4.
- **Future lessons:** review/revision and fresh independent transfer remain planned. Supported transfer within Lesson 15 does not complete those later lessons.

The live browser page has no custom response cache, service worker, or external network target. The course platform does not execute learner uploads. The deliberately faulty code remains limited to the local exercise starter and is identified in its instructions.
