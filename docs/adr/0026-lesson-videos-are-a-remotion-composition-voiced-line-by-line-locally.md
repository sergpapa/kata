# 0026. Lesson videos are a Remotion composition, voiced line by line on this machine

Date: 2026-11-24
Status: Accepted

## Context

The owner wants a video for each lesson. Each video mixes animated explainers, such as a café
menu standing in for HTTP, with real captured output. Claude Code builds the videos rather than a
person working in an editor, so a video has to be source code that re-renders when its lesson
changes. Kata is a personal project, so nothing in the pipeline may cost money: no paid voice,
no cloud rendering. Kata is already React and TypeScript.

## Decision

**A lesson video is a Remotion composition driven by a typed script, one per lesson.** The script
is a list of beats. Each beat is a scene with its parameters and the lines spoken over it.

**Kokoro speaks each line on this machine** (`kokoro-js`, running in Node, with no API key). Each
line's audio is cached under a hash of the voice, speed and spoken text, so a re-render only
re-voices lines whose words changed.

**The voice sets the timing.** A pure function turns the script and the audio lengths into frame
ranges. Scenes start their animations on named cues instead of hand-counted frames. **The captions
are made from the script**, which already holds the exact words, and ship as a sidecar WebVTT file.
Rendering happens locally to MP4.

## Alternatives considered

- **Manim.** The standard for maths animation, but it adds Python next to a TypeScript codebase.
  HTTP lessons need little of what it is best at.
- **Motion Canvas.** Good for hand-tuned code walkthroughs. Its last release was v3.17.2 in
  December 2024, and development has moved to forks.
- **FilmCraft, EffectCraft, AniCraft.** Desktop editors built for a person clicking through a GUI.
  FilmCraft is in alpha, and EffectCraft's first commit was 2026-10-01.
- **Editing by hand.** Every lesson change would mean re-editing the video, and Claude Code could
  not do it.
- **ElevenLabs voice.** Better voices, but it is billed per character.
- **The owner's own voice now.** Nothing can render until every line is recorded. The per-line
  audio files leave room to swap it in later, line by line.
- **Whisper-generated captions.** Unneeded, because the script already holds the exact words.
  Transcribing them back could only add errors.

## Consequences

- A lesson change is a script edit and one command. Only the lines whose words changed are
  re-voiced.
- Kokoro's voice is clear but plainly synthetic. Voicing every line takes about 8 minutes on this
  machine, and the first run downloads the model, about 90 MB, from Hugging Face.
- Remotion's licence is free only for individuals and companies of up to three people. Revisit
  this ADR if Kata stops being a personal project.
- Scenes are React components, so they cannot be edited visually. A scene that needs hand-tuned
  motion is harder to build than in After Effects.
