# Spec — Lesson recordings, slice 1: Lesson 5's Network panel

Status: in progress (2026-11-24).

## Why

The owner stopped the animated-explainer track (`docs/specs/lesson-videos.md`, 2026-11-24): at
this quality, a cartoon of something the lesson already says in words adds nothing. A video earns
its place when it shows what a reader cannot see from text. FSSE Lesson 5 sections 3–5 are that
moment. The learner opens Chrome's Network panel for the first time and watches real requests
appear as the café page loads and a button is pressed.

This slice records that moment for real. It uses Chrome's own DevTools and the lesson's own kit
server, adds narration, and delivers an MP4 the owner judges before anything is embedded.

## The owner's decisions (2026-11-24)

- **The moment:** Lesson 5 §3–5. That is the Network panel, the initial page load (`/cafe`,
  `/assets/cup.svg`, `/assets/menu-page.js`) and **Load menu** with its `/api/menu` request.
- **Delivery:** `apps/video/out/fsse-lesson-05-network.mp4` plus captions, to judge. The lesson
  page does not embed it in this slice.
- **Voice:** Edge Andrew, free, through the existing per-line voice cache.

## How it is captured (no recreation)

`npm run video:record -- fsse-05-network` does four things in order:

1. Voices any missing lines, then builds the timeline. The voice sets the timing.
2. Starts the lesson's own kit server: `node server.mjs` in
   `content/source/fsse/labs/HTTP_Lessons_03_05_Local_Kit_v1/http-lessons-03-05-lab`, listening
   on port 4315.
3. Launches Chrome headless, with remote debugging on. One page shows `/cafe`. A second page loads
   Chrome's own DevTools frontend (`/devtools/inspector.html?ws=…`), connected to the first.
4. Records both pages with Playwright. At the moment each narrated line starts, the recorder
   performs that line's action: open the Network tab, reload, select a row, open a view, press
   **Load menu**. It saves the on-screen box of each element a line points at.

`npm run video:render -- fsse-05-network` then composites the two recordings into one frame:
the page on the left, DevTools docked on the right, as a learner sees them. It adds the voice, a
focus outline on each saved box, and captions.

## Acceptance criteria

- [ ] **R1. Real, not recreated.** Every frame of the browser and DevTools areas comes from
      Chrome rendering the real kit page and its real DevTools. Nothing in those areas is drawn
      by the video code except the focus outlines.
- [ ] **R2. Every line does something.** Each narrated line names one action from a fixed set
      (`goto`, `openNetwork`, `reload`, `selectRow`, `openTab`, `closeDetails`, `press`,
      `focus`), so the picture changes or is pointed at on every sentence. The script test
      fails on a line with no action, or on an unknown action.
- [ ] **R3. The voice sets the schedule.** An action runs at its line's start time: (beat start +
      line start) ÷ fps, in milliseconds, using the slice 1 timeline rules. Actions run in line
      order, and none is scheduled before the previous one.
- [ ] **R4. Recordings line up.** Each recording is offset in the composite so the frame that
      shows an action appears at the moment that action's line is spoken. The offset is the
      difference between the page's creation time and the plan's start. It is never negative.
- [ ] **R5. Outlines sit on what they point at.** A box saved in recording pixels is mapped into
      composite pixels by the area its recording occupies. Each axis is scaled by its own factor,
      then offset, then grown by a margin in composite pixels. It is clamped to that area, and a
      box wholly outside it has no size.
- [ ] **R6. Faithful to the lesson.** Every request path the script names (`/cafe`,
      `/assets/cup.svg`, `/assets/menu-page.js`, `/api/menu`) appears in Lesson 5's own text. The
      port used is the port the lesson tells the learner to open (4315).
- [ ] **R7. A file to judge.** `apps/video/out/fsse-lesson-05-network.mp4` (1920×1080, 30 fps,
      H.264 and AAC) and its `.vtt` are produced, between 60 and 150 seconds long.
- [ ] **R8. Fails loudly.** If the kit server does not start, a DevTools control cannot be found,
      or an action is still running after the next line's start (finishing exactly at it is fine), the record command stops with a message
      naming the line. It never writes a recording with a missing step.

## Assumptions (not asked; defaults recorded)

- Chrome is the installed desktop Chrome (`channel: 'chrome'`), headless. The lesson walks
  through desktop Chrome, and the spike on 2026-11-24 showed its DevTools frontend loads headless
  here.
- The layout matches a docked DevTools: page 800 px wide on the left, DevTools 1120 px on the
  right, full height. Both are recorded at exactly their composite size, so nothing is scaled.
- DevTools' own screencast pane is switched off, so the page appears once, on the left.
- Recordings, plans and renders live in `apps/video/out/` (gitignored). The script is committed.
- Narration follows the slice 1b rules. It speaks to the learner, and it never reads the DevTools
  text aloud word for word (E2 applies to the script's own on-screen text only).

## Not in this slice

- Embedding the video in the lesson page, or shipping it in a release.
- Lesson 4 (`curl`) or any other lesson.
- Throttling, timing graphs, or the `/api/missing-menu` failure (Lesson 5 §6).

## Slice log

### 2026-11-24 — tests and the scheduling core

- **Red:** `recording/schedule.test.ts` covers R3, R4, R5 and R8. `fsse-05-network/script.test.ts`
  covers R1's layout, R2, R6 and R7's estimate.
- **test-guardian PRE:** FAIL, 6 findings, all fixed by tightening the tests:
  - the outline maths is tested with unequal scales on the two axes and a non-zero offset;
  - action times are compared with a tolerance, and checked at 24 fps;
  - lines that go backwards, missing lines and reworded lines are each refused, naming the line;
  - the boundary is pinned: an action that finishes exactly as the next line starts is not an
    overrun;
  - the pressed button is checked against the kit's real `cafe.html`, and the port against its
    `server.mjs`;
  - Lesson 5 is found by its file name pattern.

  It also caught a spec error: the kit's server is one folder deeper than the spec said. The spec
  is corrected; the script already pointed at the right folder.

- **Honesty note:** `schedule.ts` was first written while test-guardian ran. The tightened tests
  then failed on the old code in two places (lines going backwards, reworded lines), and those
  checks were added after the tests.
