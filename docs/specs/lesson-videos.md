# Spec — Lesson videos, slice 1: the pipeline and FSSE Lesson 1's explainer

Status: slice 1 in progress (2026-11-24).

## Why

The owner wants a video for each lesson. Concept scenes are animated: diagrams and motion
graphics that make an analogy visible. Practical scenes show real captured output. Claude Code
builds the videos rather than someone editing them by hand. So a video has to be source code that
can be re-rendered when the lesson changes. ADR 0026 records the stack: Remotion for composition,
Kokoro text-to-speech for the voice, and everything rendered locally.

The first video is Full-Stack Lesson 1, "What happens when your browser asks for something?"
(`content/releases/http-first-fifteen-v1_0_1/content/lessons/HTTP_Lesson_01_Student_Edition_v2.md`).
Its whole teaching device is a café menu analogy, so it tests both halves: the analogy as motion
graphics, and the HTTP messages as text the viewer reads.

## The owner's decisions (2026-11-24)

- **Voice: Kokoro now, the owner's own voice later.** Each spoken line is its own audio file, so
  the voice source can change line by line later without touching the scenes.
- **Recordings: captured output plus a browser clip.** A local café server answers real `curl`
  requests, and the exact output is animated as a terminal. Playwright records a browser opening
  the café page. _(Slice 2.)_
- **Real traffic: a short, labelled preview.** The video teaches with the lesson's own fictional
  messages. A 30–45 second segment then shows the real thing, labelled as a preview of later
  lessons. _(Slice 2.)_
- **Length: about 5 minutes, covering lesson sections 1–8.** It ends by pointing to the lesson's
  practice questions.
- **The script is not the lesson read aloud.** It is a fresh spoken explanation that follows the
  lesson's order and uses the lesson's terms.
- Personal project: Remotion's free licence applies. No paid API and no cloud rendering.

## Slices

1. **This slice.** The full script, the pipeline (script → voice per line → timing → captions →
   MP4) and every explainer scene for sections 1–8. The consumer is the rendered Lesson 1 video.
2. The local café server, captured `curl` output as an animated terminal scene, the Playwright
   browser clip, and the labelled real-traffic preview added to the script.

## Shape

`apps/video` is a new workspace, `@kata/video`.

- `src/lessons/fsse-01/script.ts` is the script. It is a typed list of **beats**. A beat is one
  scene with its parameters, plus the **lines** spoken over it. A line has caption text and, when
  the words should be pronounced differently from how they are shown (`HTTP/1.1`), a `spoken`
  override. A line can name a **cue**, and the scene starts that part of its animation on the
  line's first frame. A beat can add a silent **hold**, which is the pause-and-think moment.
- `npm run video:voice -- fsse-01` speaks every line that has no audio yet. It stores each line in
  `apps/video/public/voice/<key>.wav`, where the key is a hash of the voice, speed and spoken text.
  It records each file's length in `public/voice/manifest.json`.
- The **timeline** is a pure function. It takes the beats, the manifest and the frame rate, and
  returns each beat's frame range, each line's frame range and each cue's frame.
- The **captions** are a pure function of the timeline. They become a WebVTT file.
- Scene parameters are typed in `src/scenes/specs.ts`. Any property named `cue`, or ending in
  `Cue`, names the line that starts that part of the scene. An element with no cue is already
  there when the beat starts, which is how a beat continues the picture the previous beat built.
- `npm run video:render -- fsse-01` voices any missing lines, renders the composition to
  `apps/video/out/fsse-lesson-01.mp4` and writes `fsse-lesson-01.vtt` next to it.

## Acceptance criteria

- [ ] **V1. One command, local only.** `npm run video:render -- fsse-01` produces
      `apps/video/out/fsse-lesson-01.mp4` (1920×1080, 30 fps, H.264 video with AAC audio) and
      `fsse-lesson-01.vtt` beside it. After Kokoro's model is downloaded once, nothing else needs
      the network. Nothing calls a paid service.
- [ ] **V2. Voice is cached per line.** A line is spoken only when no audio exists for its voice,
      speed and spoken text. Audio exists only if both the file and its manifest entry are
      present. The voice directory is created when missing. A failure part-way through keeps the
      lines already spoken. A second run with an unchanged script speaks 0 lines and says so.
      Changing one line's words speaks only that line. Changing only its caption text, while its
      `spoken` override stays the same, speaks nothing.
- [ ] **V3. The voice sets the timing.** Each line lasts exactly as long as its audio. A beat's
      first line starts 0.3 s after the beat starts. Lines in a beat are 0.25 s apart. A beat ends
      0.6 s after its last line, plus its hold. Every one of these durations is rounded up to a
      whole frame using the frame rate given, and a float error never adds a frame (8.3 s at 30 fps is
      249 frames, although `8.3 * 30` is 249.00000000000003). A
      cue's frame is the first frame of the line that names it, counted from the start of the
      beat. Two lines in one beat cannot name the same cue. Line ids are `<beat id>.<n>`, and beat
      ids are unique.
- [ ] **V4. Captions follow the voice.** Each caption cue lies within its line's time span and
      shows the line's caption text, never the `spoken` override. A line too long for one cue is
      split at word boundaries into the fewest cues of at most 2 rows of at most 42 characters
      each. The words are spread so the longest cue is as short as possible, which leaves no
      one-word orphan cue. Within a cue, each row is filled as far as it goes. Runs of whitespace become one space. The line's time is shared
      between those cues in proportion to their length, which is the cue's rows joined by one
      space. No two cues overlap. The file is valid WebVTT: `&`, `<` and `>` are escaped, so `-->`
      can never end a cue's text early.
- [ ] **V5. Missing audio fails loudly.** If any line has no entry in the manifest, rendering
      stops before drawing a frame. The error names the id of every missing line and says to run
      `npm run video:voice`. The pipeline never renders silence in place of a line, and writes no
      captions for a render that did not happen. A manifest entry with a length of zero, a
      negative length or a non-finite length counts as missing.
- [ ] **V6. The script is faithful to the lesson.** Every HTTP message shown on screen is
      byte-identical to one of the lesson's `http` code blocks, ignoring the trailing blank line.
      The exchange scene shows the lesson diagram's six steps, in order, with the same three
      participants.
- [ ] **V7. The script covers sections 1–8 in order.** Every beat names the lesson section it
      explains. The sections appear in order, from 1 to 8, after a title beat. The script ends with
      a beat that points to Practice A–C and the section 10 questions. Every cue a scene uses is
      named by one of that beat's lines.
- [ ] **V8. About five minutes.** Once voiced, the rendered video is between 4:00 and 6:30 long.
      A test estimates it before voicing, at Kokoro's measured rate of 22 words in 6.8 s.
- [ ] **V9. Legible on screen.** Text is at least 28 px tall at 1080p. Text meets WCAG AA
      contrast against its background. The colours are Kata's palette: navy, lime and primary
      blue. The theme's size scale and its text/background pairs are tested. The rest is checked on
      rendered stills by the design reviewer.

## Assumptions (not asked; defaults recorded)

- Voice `af_heart` at speed 1.0. Kokoro rates it as its best voice. Changing the voice or the
  speed re-voices every line, about 8 minutes on this machine.
- Captions ship as a sidecar `.vtt` file and are not burned into the picture, so a player can turn
  them off.
- `apps/video/out/` and `apps/video/public/voice/` are gitignored. Both are rebuilt by a command.
- The video uses Kata's dark palette and fonts (Space Grotesk for display, JetBrains Mono for
  code), so it looks like the app.
- The exchange scene is drawn by the video's own component, with the same participants and steps
  as the lesson's diagram. It does not import the web app's `KataSequenceFigure`: that component
  lays out a static page and is styled by the web app's CSS, while a video scene needs to animate
  each step at a given frame.
- No background music.

## Not in this slice

- The café server, the terminal scene, the browser clip and the real-traffic preview (slice 2).
- Recording the owner's voice. The per-line audio files leave room for it later.
- Showing videos inside the Kata app. Publishing or uploading anywhere.
- Any lesson other than FSSE Lesson 1.

## Slice log

### 2026-11-24 — red suite

test-guardian PRE returned FAIL with 18 findings. All were fixed before implementation except one:

- **Fixed.** The voice cache tests now check every manifest entry after each re-run. They cover
  an audio file whose manifest entry is missing, a missing manifest, and a voice directory that
  does not exist yet. The timeline tests now check beat-relative frames in a beat that does not
  start at 0, use a 24 fps run, and use a table of float cases. The original 1.1 s example was
  wrong: `1.1 * 30` is exactly 33 in JavaScript, so 8.3 s is now the case. `secondsFromManifest`
  is tested, and so is the render gate (`renderLesson` with an injected renderer that must not be
  called). The suite adds WebVTT escaping and an empty cue list, plus `splitCaption` edge cases.
  The script test now finds the `…Cue` properties, matches any HTTP method, and checks the end
  beat's spoken lines. Vacuous passes are guarded, and V8 is estimated before voicing. Theme
  constants (V9) are tested.
- **Not done: "no scene string other than a cue may equal a cue name".** Scene text such as a
  label can legitimately be the same word as a cue name ("request"). Checking the
  `cue`/`…Cue` convention, which `scenes/specs.ts` documents, is the enforceable rule.

### 2026-11-24 — one test narrowed, with the owner's approval

`script.test.ts` treated every string that starts with `HTTP/<digit>` as a whole HTTP message. The
request scene's "version" highlight points at the fragment `HTTP/1.1` inside `GET /menu HTTP/1.1`,
so the test failed on a correct script. The owner chose to narrow the test. Highlight `match`
fragments are no longer collected as shown messages. A new test checks instead that each fragment
occurs in the message or address it annotates. Real messages are still checked byte for byte.

### 2026-11-24 — captions balanced, with the owner's approval

The first full render (5:30, 80 cues) had 9 orphan cues, such as "of it." shown for 0.38 s and
"it." for 0.20 s. Filling every row greedily left one or two words for a third cue whenever a line
ran just over two rows. The owner chose to balance the cues rather than shorten the script lines.
`splitCaption` now uses the fewest cues a line needs and splits the words to make the longest cue
as short as possible. V4 is reworded. The test that pinned the greedy split of the sample sentence
now expects the balanced split, 57 and 59 characters. A new test uses the real line that left
"of it." alone. Re-measured on the same render: 80 cues, the shortest 1.87 s ("…and shows you the
menu.").

### 2026-11-24 — review findings

**Code review (medium).**

- **Fixed, important:** two runs voicing into one directory could erase each other's manifest
  entries. `voiceLines` read the manifest once, awaited Kokoro, then rewrote the whole file. Each
  entry is now merged into a fresh read of the file, with no await between the read and the write.
  A test runs two lessons' voicing at once.
- **Fixed, important:** an entry of 0 s, or a non-finite length, counted as cached, so the
  command the timeline's error names could never repair it. Such entries are now spoken again, and
  zero-length audio is refused instead of being recorded. Both cases are tested.
- **Fixed, nits:** a font that fails to load now stops the render. A sequence step naming an
  unknown participant now stops the render. Protocol asks are keyed by position and capped at
  three. A stale timeline is refused by name. Missing doc comments are added. `script.ts`
  (454 lines) is split by lesson section into `beats/opening.ts`, `beats/exchange.ts` and
  `beats/closing.ts`.

**test-guardian POST:** PASS. No test was weakened beyond the two approved changes, and nothing
games the suite.

- **Fixed:** V9 now lists the menu card (`bg` on `ink`) and both highlight tints, composited
  over `bg` and `panel`. The unused `bg` on `blueText` pair is gone. A guard test fails if a
  highlight is nested where the fragment check cannot see it.
- **Not done: a source-scan test pairing `color.X` with `background: color.Y` in the scene
  files.** Most pairs are set in different elements (the text colour on a span, the background on
  a parent), so a regex would miss the real pairs and invent false ones. The list in `theme.ts`
  stays hand-kept, beside the scenes that use it.

**Design review:** NEEDS WORK, now addressed.

- **Fixed:** the type scale rises to chip 36, note 40, body 48 and code 60 (48 for a message
  of more than three rows) so the labels survive a phone-width player. One colour rule now holds
  in every scene: lime is only what the narrator is on (`useFocus`), blue is earlier or secondary,
  and pink is a problem.
  - The 404 card is blue, not lime.
  - The URL's site and path are two lines with two cues.
  - Adjacent highlights no longer leave a seam.
  - The path swap keeps the old request above with `/menu` struck through.
  - The protocol arrows meet the server.
  - The café bubbles and menu card keep a 40 px gap.
  - The silence dots are 24 px, and the staff stays at 25% opacity.
  - Every scene starts at x = 160. Message scenes are top-aligned and clear the caption band.
  - Question and end-card text is balanced.
  - The end card carries the lesson header. The duplicated section 8 eyebrow is gone.
- **Not done:**
  - **Client/server labels on the café figures.** Section 1 teaches only request and response.
    Client and server arrive in section 2, as in the lesson.
  - **A darker menu card.** The card is the content the reply carries, so it should be what the
    eye lands on in that beat.
  - **"Cafe" in the sequence header.** V6 pins it to the lesson diagram byte for byte. The lesson
    itself writes "Cafe" there and "café" elsewhere. That is a content note for the owner, not a
    video change.
  - **Step 5's label crossing the server lifeline.** A sentence-long label must cross some
    lifeline. Its backing keeps it legible.

### 2026-11-24 — fidelity test follows the current release

The other session made FSSE 1.0.2-draft current (`f534ce0`). Lesson 1 there gains a Kata
diagram. Its Mermaid fallback, participants, steps and messages are unchanged. `script.test.ts`
read Lesson 1 from the pinned `http-first-fifteen-v1_0_1` folder. It now reads Lesson 1 from the
FSSE course's configured release (`loadConfig`), the same way the server's tests find the
current release. So a reissue that changes Lesson 1's messages or diagram fails here until the
video follows. It passes against 1.0.2-draft. This makes the test stricter, not weaker.

## Slice 1b — engagement pass (prototype: the first ~90 seconds)

**Why.** The owner watched slice 1's video on 2026-11-24 and made four points.

- The narration reads on-screen text aloud. The three free-form asks are an example: the viewer
  understands them from the picture.
- The video is slides that fade, not motion.
- The voice often runs with no change on screen. The title card holds for about 10 s while the
  narration is already in the café.
- The narration is flat and monotone.

The owner chose to try ElevenLabs. Their key is in the root `.env`, which is gitignored. The key
cannot read the account (it lacks `user_read`, `voices_read` and `models_read`), so the allowance
was not checked. The owner reports a large unused allowance this month.

**Voice bake-off (2026-11-24, approved by the owner).** Three lines in the new style were voiced
with voice `umwdC76NumBsGtudno3p` in Eleven v3 (with emotion tags) and Multilingual v2, plus
Kokoro `af_heart` and `bm_george` for free. ElevenLabs charged 311 characters, against an estimate
of about 700. The files are in `apps/video/out/bakeoff/`. The owner picks the voice. The full
ElevenLabs voicing needs its own approval, with its character count stated first.

**Scope.** This pass is a prototype of the opening, so the owner can judge the new style before
every scene is redone. It is a separate composition, `fsse-lesson-01-preview`, rendered with
`npm run video:render -- fsse-01-preview`. The slice 1 video stays as it is until the full
rewrite replaces it.

### Acceptance criteria

- [ ] **E1. Every sentence changes the picture.** Every line names a cue that its scene uses.
- [ ] **E2. The voice never reads the screen.** No spoken line shares 4 or more words in a row
      with text its scene shows. No line reads aloud a whole on-screen phrase of two words or
      more that is shorter than that, such as "menu please". Single words, like a chip that says
      "path", are exempt, because the voice must be able to name the term. Highlight `match` fragments are pointers, not screen text.
- [ ] **E3. It opens on the action.** There is no title card. The first beat is a hook: a click
      on Menu, and the list arriving. The lesson's title appears as a lower third.
- [ ] **E4. The analogy turns into the protocol.** On screen, the café's question becomes the
      lesson's `GET /menu` request and the menu card becomes the lesson's `200 OK` response,
      both byte for byte.
- [ ] **E5. Messages travel.** The request and the response move between the two parties as
      objects. Checked on rendered stills.
- [ ] **E6. Sound.** A short effect marks each send, arrival and click, mixed well under the
      voice. The effects are generated in code by `ffmpeg`, so they carry no licence.
- [ ] **E7. Length.** The preview runs 60 to 100 seconds. It is estimated before voicing at
      Kokoro's measured rate.

E1 and E2 apply to the preview now, and to the full script when it is rewritten.

### 2026-11-24 — slice 1b prototype built

- **Red tests:** `scriptRules.test.ts` covers E1 and E2, and `fsse-01-preview/script.test.ts`
  covers E1–E4 and E7. test-guardian PRE returned FAIL with 8 findings. All were addressed by
  adding tests:
  - a highlight test that would fail if `match` counted as screen text;
  - whole words only, never part of a word ("menus pleased");
  - curly against straight apostrophes, hyphens, accents and digits;
  - the `run` parameter honoured, and the offending line named in a multi-line beat;
  - cues inside arrays, a `rescue` key that is not a cue, a beat with no lines;
  - E3 checking the click, list and title cues and the title's text;
  - E4 checking the café side of the morph.

  One honesty note: `scriptRules.ts` was written while test-guardian ran. The added tests then
  passed against it unchanged, so they were not seen failing first.

- **Decision:** single words are exempt from E2's whole-phrase rule. A chip that says "path"
  names a term the voice must be able to say.
- **Built:**
  - three scene kinds: `hook` (click, list, pull-back with messages travelling, a lower-third
    title), `counter` (illustrated café, the question flying to the counter and the menu card
    flying back, a round-trip replay, silence) and `morph` (café to browser and server program,
    question to `GET /menu`, card to `200 OK`);
  - illustrated figures;
  - sound effects synthesised by ffmpeg (`npm run sfx -w @kata/video`, committed in
    `public/sfx/`).
- **Length:** 73 s with Kokoro `af_heart`. ElevenLabs will set the final timing once the owner
  picks a voice.

### 2026-11-24 — the owner's choices, and the preview redrawn

**Choices.**

- **Look:** paper. Navy line art on cream, with one lime accent (`paperColor` in `theme.ts`).
- **Character:** the line-art figure from the style test, with a barista variant in an apron.
- **Voice:** Microsoft's `en-US-AndrewMultilingualNeural` through edge-tts, at speed 1.05. It is
  free and keyless, through the consumer Edge endpoint, which is fine for a personal project.
  Azure Speech sells the same voices under a licence if the videos are ever sold.

ElevenLabs was set aside. Its Multilingual v2 sounded best but read about 45% slower (12.4 s
against 8.1–8.7 s for line 1), and the bake-off cost 333 credits by the owner's dashboard (the
response headers said 311).

**Built:**

- `tools/edge.ts`, with tests for which engine speaks a voice and for the rate format. The free
  endpoint answered one line in 21 with `NoAudioReceived`, and a second request for the same line
  succeeded, so that one error gets up to 3 attempts. Any other error stops the run.
- The preview's hook, counter and morph scenes redrawn in line art:
  - The customer walks in and draws on, then asks with an anticipated, overshooting arm.
  - The question flies to the counter, and the barista reaches and the menu card flies into your
    hand.
  - On the empty counter the barista walks off and you shrug.
- Lessons carry a `look` (`paper` or `dark`), and the stage follows it.
- The dark blob figures (`Figures.tsx`) are deleted. The new 350-line lint split `LineProps.tsx`
  into props and text-bearing props.

The preview now runs 67.6 s in Andrew's voice.

### 2026-11-24 — the owner's verdict: track stopped

After watching the paper preview, the owner judged that at this quality the video does not
improve how a lesson is taken in. It adds no content beyond the text, is not more engaging, and
is no simpler or easier to remember.

The analysis agreed:

- Lesson 1's text already carries the analogy well, and reads faster than the video plays.
- Motion built in code lands well below the craft of explainers that genuinely help.
- A conceptual lesson is the weakest case for video.

The animated-explainer track is stopped. Proposed instead: real, narrated screen recordings where
the learner cannot otherwise see something happen (Lesson 2's first look at real traffic), or
step-through interactive Kata diagrams in the lesson page. The owner has not chosen yet.
