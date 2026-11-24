import { useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lessonById } from './lessons';
import { scriptLines } from './pipeline/timeline';
import type { Timeline } from './pipeline/types';
import { voiceKey } from './pipeline/voiceKey';
import { CafeScene } from './scenes/CafeScene';
import { End, Points, Question, Title } from './scenes/CardScenes';
import { Contrast, Protocol, Roles } from './scenes/ExchangeScenes';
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
  }
}

/** Fades a beat in when it starts a new kind of scene; a continuation of the same scene cuts. */
function BeatFade({ fade, children }: { fade: boolean; children: React.ReactNode }) {
  const frame = useCurrentFrame();
  const opacity = fade ? interpolate(frame, [0, 9], [0, 1], { extrapolateRight: 'clamp' }) : 1;
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
}

/** Waits for both web fonts before any frame is captured, so no frame shows a fallback face. */
function useFonts() {
  useState(() => {
    const handle = delayRender('Loading Kata fonts');
    Promise.all([
      document.fonts.load(`700 64px ${font.display}`),
      document.fonts.load(`400 52px ${font.mono}`),
    ]).then(
      () => continueRender(handle),
      () => continueRender(handle),
    );
    return handle;
  });
}

/** One lesson video: each beat's scene in its own Sequence, with each line's audio inside it. */
export function LessonVideo({ lessonId, timeline }: LessonVideoProps) {
  useFonts();
  const lesson = lessonById(lessonId);
  if (!timeline) throw new Error('LessonVideo needs a timeline; calculateMetadata builds it.');
  return (
    <AbsoluteFill>
      {lesson.script.map((beat, b) => {
        const timed = timeline.beats[b]!;
        const numbered = typeof beat.section === 'number';
        const fade = b === 0 || lesson.script[b - 1]!.scene.kind !== beat.scene.kind;
        return (
          <Sequence key={beat.id} from={timed.from} durationInFrames={timed.durationInFrames} name={beat.id}>
            <CueContext.Provider value={timed.cues}>
              <BeatFade fade={fade}>
                <Stage
                  {...(numbered ? { label: lesson.label, section: lesson.sections[beat.section as number] } : {})}
                >
                  <Scene spec={beat.scene} />
                </Stage>
              </BeatFade>
            </CueContext.Provider>
            {scriptLines(beat).map((line, l) => (
              <Sequence key={line.id} from={timed.lines[l]!.from} durationInFrames={timed.lines[l]!.durationInFrames} name={line.id}>
                <Audio src={staticFile(`voice/${voiceKey(line, lesson.settings)}.wav`)} />
              </Sequence>
            ))}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
