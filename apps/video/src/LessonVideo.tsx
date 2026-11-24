import { useState } from 'react';
import {
  AbsoluteFill,
  Audio,
  cancelRender,
  continueRender,
  delayRender,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import { lessonById } from './lessons';
import { scriptLines } from './pipeline/timeline';
import type { Timeline } from './pipeline/types';
import { voiceKey } from './pipeline/voiceKey';
import { CafeScene } from './scenes/CafeScene';
import { CounterScene } from './scenes/CounterScene';
import { HookScene } from './scenes/HookScene';
import { MorphScene } from './scenes/MorphScene';
import { End, Points, Question, Title } from './scenes/CardScenes';
import { Contrast } from './scenes/ContrastScene';
import { Protocol, Roles } from './scenes/ExchangeScenes';
import { MessageScene } from './scenes/MessageScene';
import { CueContext } from './scenes/motion';
import { SequenceScene } from './scenes/SequenceScene';
import type { SceneSpec } from './scenes/specs';
import { Stage } from './scenes/Stage';
import { font } from './theme';
import '@fontsource-variable/space-grotesk/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';

export interface LessonVideoProps extends Record<string, unknown> {
  lessonId: string;
  /** Built by `calculateMetadata` (or passed in by the render command) from the voice manifest. */
  timeline?: Timeline;
}

function Scene({ spec }: { spec: SceneSpec }) {
  switch (spec.kind) {
    case 'title':
      return <Title spec={spec} />;
    case 'cafe':
      return <CafeScene spec={spec} />;
    case 'question':
      return <Question spec={spec} />;
    case 'roles':
      return <Roles spec={spec} />;
    case 'protocol':
      return <Protocol spec={spec} />;
    case 'message':
      return <MessageScene spec={spec} />;
    case 'contrast':
      return <Contrast spec={spec} />;
    case 'sequence':
      return <SequenceScene spec={spec} />;
    case 'points':
      return <Points spec={spec} />;
    case 'end':
      return <End spec={spec} />;
    case 'hook':
      return <HookScene spec={spec} />;
    case 'counter':
      return <CounterScene spec={spec} />;
    case 'morph':
      return <MorphScene spec={spec} />;
  }
}

/** Fades a beat in when it starts a new kind of scene; a continuation of the same scene cuts. */
function BeatFade({ fade, children }: { fade: boolean; children: React.ReactNode }) {
  const frame = useCurrentFrame();
  const opacity = fade ? interpolate(frame, [0, 9], [0, 1], { extrapolateRight: 'clamp' }) : 1;
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
}

/**
 * Waits for both web fonts before any frame is captured. A face that does not load stops the
 * render: message layout positions text by JetBrains Mono's advance, so a fallback face would
 * put every label in the wrong place without an error.
 */
function useFonts() {
  useState(() => {
    const handle = delayRender('Loading Kata fonts');
    const faces = [`700 64px ${font.display}`, `400 52px ${font.mono}`];
    Promise.all(faces.map((face) => document.fonts.load(face))).then(
      (loaded) => {
        const missing = faces.filter((_, i) => loaded[i]!.length === 0);
        if (missing.length > 0)
          cancelRender(new Error(`Fonts did not load: ${missing.join('; ')}`));
        else continueRender(handle);
      },
      (error: unknown) => cancelRender(error),
    );
    return handle;
  });
}

/** A timeline from an older script (say, a stale Studio prop) would draw the wrong beats. */
function checkTimeline(
  script: readonly { id: string; lines: readonly unknown[] }[],
  timeline: Timeline,
) {
  const same =
    timeline.beats.length === script.length &&
    script.every(
      (beat, b) =>
        timeline.beats[b]!.id === beat.id && timeline.beats[b]!.lines.length === beat.lines.length,
    );
  if (!same)
    throw new Error(
      'The timeline does not match the script. Re-open the composition to rebuild it.',
    );
}

/** One lesson video: each beat's scene in its own Sequence, with each line's audio inside it. */
export function LessonVideo({ lessonId, timeline }: LessonVideoProps) {
  useFonts();
  const lesson = lessonById(lessonId);
  if (!timeline) throw new Error('LessonVideo needs a timeline; calculateMetadata builds it.');
  checkTimeline(lesson.script, timeline);
  return (
    <AbsoluteFill>
      {lesson.script.map((beat, b) => {
        const timed = timeline.beats[b]!;
        const numbered = typeof beat.section === 'number';
        const section = numbered ? lesson.sections[beat.section as number] : undefined;
        const header =
          section !== undefined
            ? { label: lesson.label, section }
            : numbered || beat.section === 'end'
              ? { label: lesson.label }
              : {};
        const fade = b === 0 || lesson.script[b - 1]!.scene.kind !== beat.scene.kind;
        return (
          <Sequence
            key={beat.id}
            from={timed.from}
            durationInFrames={timed.durationInFrames}
            name={beat.id}
          >
            <CueContext.Provider value={timed.cues}>
              <BeatFade fade={fade}>
                <Stage {...header} look={lesson.look}>
                  <Scene spec={beat.scene} />
                </Stage>
              </BeatFade>
            </CueContext.Provider>
            {scriptLines(beat).map((line, l) => (
              <Sequence
                key={line.id}
                from={timed.lines[l]!.from}
                durationInFrames={timed.lines[l]!.durationInFrames}
                name={line.id}
              >
                <Audio src={staticFile(`voice/${voiceKey(line, lesson.settings)}.wav`)} />
              </Sequence>
            ))}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
