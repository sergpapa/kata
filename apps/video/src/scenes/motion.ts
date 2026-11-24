import { createContext, useContext } from 'react';
import { Easing, interpolate, useCurrentFrame } from 'remotion';

/** The current beat's cues: name → first frame of the line that names it, relative to the beat. */
export const CueContext = createContext<Record<string, number>>({});

/** Kata's one easing curve (`--ease-out` in the web theme). */
const easeOut = Easing.bezier(0.25, 1, 0.5, 1);

/** Frames an element takes to arrive once its cue fires: Kata's 0.45 s reveal. */
export const REVEAL = 14;

/**
 * How far an element has arrived, 0 to 1. An element with no cue is already there: that is how a
 * beat continues a picture the previous beat built, without animating it in a second time.
 */
export function useCue(name: string | undefined, frames = REVEAL): number {
  const cues = useContext(CueContext);
  const frame = useCurrentFrame();
  if (name === undefined) return 1;
  const at = cues[name];
  if (at === undefined) return 0;
  return interpolate(frame, [at, at + frames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: easeOut,
  });
}

/** The frame a cue fires on, or -1 for an element with no cue (there from the start). */
export function useCueFrame(name: string | undefined): number {
  const cues = useContext(CueContext);
  return name === undefined ? -1 : (cues[name] ?? Number.POSITIVE_INFINITY);
}

export function fadeUp(progress: number, distance = 28) {
  return { opacity: progress, transform: `translateY(${(1 - progress) * distance}px)` };
}

export function fadeIn(progress: number) {
  return { opacity: progress };
}
