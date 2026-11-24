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
- [ ] **R4. Recordings keep real time.** Each recording is built from Chrome's screencast
      frames. Each frame is shown from the wall-clock moment Chrome drew it until the next frame
      replaced it, clipped to the plan's span. So each video starts at the plan's start and lasts
      exactly as long, and the frame showing an action appears as its line is spoken. Playwright's
      own video recorder was tried first and dropped: its videos ran 14–34% longer than real time.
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

### 2026-11-24 — the recorder, and three capture methods that failed first

The record command ran all 21 steps on time against the real kit and Chrome's real DevTools,
with no overruns. Getting there took several fixes:

- **Edge voice.** The free endpoint refused bursts of requests (`NoAudioReceived`). It is now
  retried up to 5 times, with pauses growing by 1.5 s each time.
- **DevTools was attached to itself.** Both pages were at `about:blank` when the target was looked
  up. The café page now gets a unique address before DevTools opens.
- **DevTools' locators:**
  - Name cells carry a hidden subtitle, so rows are matched by their leading name.
  - A selected request opens on Headers.
  - `text=/…` is a regular expression in Playwright, so the image reference is matched with
    `:has-text`.
- **Capture method.** Three attempts failed before the fourth worked:
  1. Playwright's video recorder ran 14–34% longer than real time.
  2. Device scaling: the headless screencast returns frames at layout size, so it only blurred.
  3. ffmpeg's concat of captured frames gives every still at least 0.04 s, which stretched the
     video.

  What works: CSS zoom (page ×1.2, DevTools ×1.35, the latter applied after DevTools loads),
  Chrome's screencast frames with their wall-clock stamps, and exactly one image per output frame
  streamed to ffmpeg. Both recordings come out at 77.97 s for a 77.97 s timeline.

- **Test change, a design change rather than a weakening.** R4 was rewritten. The offset
  function `recordingOffsetFrames` and its 3 tests were removed with the approach they served.
  The tested `frameDurations` and its 6 tests replace them.

The result is `apps/video/out/fsse-lesson-05-network.mp4`: 1920×1080, 30 fps, H.264 and AAC,
77.97 s, with its `.vtt` beside it. The video suite passes, 156 of 156.

### Stage 5 fixes (2026-11-24) — paused before the findings were logged

The fixes from `/code-review` and test-guardian POST are applied:

- `outputFrameSources` (5 tests) picks one captured frame per output frame. `Screencast.encode`
  uses it.
- `plan.ts` (`planSignature`, `checkPlanMatches`, with tests) adds a fingerprint of the script and
  voice to every `plan.json`. A render or a Studio preview refuses a stale or missing plan, and
  names the record command that fixes it.
- `tools/synthesize.ts` picks the engine from the voice. `record`, `render` and `voice` all use it.
- The recorder now:
  - kills the kit server on any failure, and launches Chrome inside the `finally`;
  - reports stderr from the kit without treating it as failure;
  - asks Chrome for the page's DevTools target for up to 3 s;
  - never lets a failed screenshot hide the step's own error.

The re-record and re-render ran clean after these fixes, and the video suite passes, 169 of 169.
**Still to do:**
- log each finding with its outcome here;
- hygiene;
- a README section for `video:record`;
- the retro check;
- hand the MP4 to the owner.
