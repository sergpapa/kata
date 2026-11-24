# Changelog

## 1.2.3-draft — 2026-11-24

- Seven lessons draw their flowcharts as Kata flows (ADR 0027), each moving to `1.0.1-draft`: "Set
  up a safe workspace" (`LS-M001-01`), "When something goes wrong" (`LS-M001-02`), "Lesson 5: How
  good are your tests?" (`LS-Q01-03`), "Where the terminal is standing" (`LS-M002-01`), "Output,
  messages and the exit code" (`LS-M002-04`), "The settings a program is handed" (`LS-M002-05`)
  and "Programs that keep running" (`LS-M002-06`). Each flow has the Mermaid block's nodes, words
  and arrows, adds one key step with a note and a caption, and is laid out by the app: boxes and
  connectors where the column is wide enough, one numbered row per box otherwise. The Mermaid block
  stays directly after it, unchanged, and is drawn only if the flow cannot be.
- Six sentences change, because each described the Mermaid drawing's diamonds or its left-to-right
  reading: "The diamond is a question…" and "Each diamond is a question…" now say "The question
  has…" or "Each question has…", "The diamond has three ways out" says "The question has three ways
  out", and "Read it from left to right" says "Read it from the program outwards". The "In words:"
  paragraphs are unchanged.
- Their 35 activities move to `lesson_version` `1.0.1-draft`. The kits carrying them move one patch
  version: `M001-LAB-01` and `QAAE-LAB-Q01-03` to `1.0.1-draft`, `M002-LAB-01` to `1.0.2-draft`.
- Changes no other lesson, kit or activity.

## 1.2.2-draft — 2026-11-24

- Lesson 4 (`LS-Q01-02`) moves to `1.0.1-draft`. Section 5's diagram, "The whole run, in order", is
  drawn as a Kata diagram (ADR 0025): the same nine messages, with the two notes about starting and
  stopping the practice site drawn as arrows from Playwright Test to the site, grouped into four
  phases. Step 2, starting the site, is the key step, and the caption says the runner talks to the
  site only to start and stop it. One sentence changes, because it described the Mermaid drawing:
  "The two wide boxes are things Playwright Test does to the practice site directly" now reads
  "Only two things go straight from Playwright Test to the practice site". Its six activities move
  to `lesson_version` `1.0.1-draft`, and `QAAE_First_Run_Kit_v1.zip`, which carries the lesson,
  moves to `1.0.1-draft`.
- M002 Lesson 2 (`LS-M002-02`) moves to `1.0.1-draft`. Section 2's diagram is drawn as a Kata
  diagram: the same four messages, with the two notes drawn as steps the shell and Node.js take on
  their own. Step 2, cutting the line at the spaces, is the key step. One sentence changes: "The
  arrows are hand-overs, and the boxes at the side say what happens at that point" now reads "The
  arrows are hand-overs. Between them, the diagram says what a program does on its own at that
  point." Its five activities move to `lesson_version` `1.0.1-draft`, and
  `Terminal_Practice_Kit_v1.zip`, which carries the lesson, moves to `1.0.1-draft`.
- In both lessons the Mermaid block stays directly after the Kata diagram, unchanged, and is drawn
  only if the Kata diagram cannot be. The "In words:" paragraphs are unchanged.
- Changes no other lesson, kit or activity.

## 1.2.1-draft — 2026-11-20

- Lesson 1 (`LS-Q01-01`) moves to `1.0.2-draft`. Section 6's diagram is drawn as a Kata diagram
  (ADR 0025): the same 13 messages, grouped into four phases, with step 11, the heading check,
  marked as the key step and a caption tying it to Section 5. It fits the column at every width
  and becomes one row per step on a narrow screen. The Mermaid block stays directly after it,
  unchanged, and is drawn only if the Kata diagram cannot be. The "In words:" paragraph is
  unchanged. Its three activities move to `lesson_version` `1.0.2-draft`.
- Changes no other lesson, kit or activity.

## 1.2.0-draft — 2026-11-20

Package renamed from `QAAE-Q01` to `QAAE-Q02`, because it now holds module Q02 as well.

- Adds the seven lessons of module Q02 (the shared module M002), each at `1.0.0-draft`: "Where the
  terminal is standing" (`LS-M002-01`), "What a program receives" (`LS-M002-02`), "Change files
  without regret" (`LS-M002-03`), "Output, messages and the exit code" (`LS-M002-04`), "The
  settings a program is handed" (`LS-M002-05`), "Programs that keep running" (`LS-M002-06`) and
  "It worked on their computer" (`LS-M002-07`).
- Adds one kit at `1.0.0-draft`: `M002-LAB-01` (`Terminal_Practice_Kit_v1.zip`), serving all
  seven.
- Adds 35 activities, `ACT-M002-01-01` to `ACT-M002-07-05`.
- Changes no Q01 lesson, kit or activity.

## 1.1.0-draft — 2026-11-19

Package renamed from `QAAE-LESSON-01` to `QAAE-Q01`, because it now holds the whole module.

- Adds four lessons, each at `1.0.0-draft`: "Set up a safe workspace" (`LS-M001-01`), "When
  something goes wrong" (`LS-M001-02`), "Lesson 4: Run a test someone else wrote" (`LS-Q01-02`)
  and "Lesson 5: How good are your tests?" (`LS-Q01-03`).
- Adds three kits, each at `1.0.0-draft`: `M001-LAB-01` (`Workspace_Check_Kit_v1.zip`),
  `QAAE-LAB-Q01-02` (`QAAE_First_Run_Kit_v1.zip`) and `QAAE-LAB-Q01-03`
  (`QAAE_Sample_Grading_Kit_v1.zip`).
- Adds 21 activities, `ACT-M001-01-01` to `ACT-Q01-03-05`.
- Corrects Lesson 1 to `1.0.1-draft`. It promised that "the next lesson" would both set up the
  computer and run a test, which now takes three lessons. Three sentences changed: the `deferred`
  entry, the fourth paragraph of the introduction, and the last paragraph. Its three activities
  move to `1.0.1-draft` with it.

## 1.0.0-draft — 2026-11-03

- First release of the QA Automation Engineering course.
- Adds Lesson 1, "What changes when a machine runs your test?" (`LS-Q01-01` at `1.0.0-draft`), and
  its three activities, `ACT-Q01-01-01` to `ACT-Q01-01-03`.
