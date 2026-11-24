import { Audio, Easing, interpolate, Sequence, staticFile } from 'remotion';

export type Sound = 'whoosh' | 'pop' | 'click' | 'chime';

/**
 * A sound effect at a frame of the beat (spec slice 1b, E6). Mixed well under the voice: the
 * effects mark an event, they never compete with a word. Nothing plays for an element with no
 * cue (`at` below 0), because that element was already on screen when the beat began.
 */
export function Sfx({ at, sound, volume = 0.35 }: { at: number; sound: Sound; volume?: number }) {
  if (at < 0 || !Number.isFinite(at)) return null;
  return (
    <Sequence from={Math.round(at)} durationInFrames={30} layout="none" name={`sfx:${sound}`}>
      <Audio src={staticFile(`sfx/${sound}.wav`)} volume={volume} />
    </Sequence>
  );
}

const ease = Easing.bezier(0.45, 0, 0.2, 1);

/**
 * Where a travelling object is at `frame`: from `from` to `to` between `start` and `start +
 * frames`, along an arc that lifts `lift` px at its midpoint. Before it leaves it sits at `from`;
 * after it lands it stays at `to`.
 */
export function travel(
  frame: number,
  start: number,
  frames: number,
  from: { x: number; y: number },
  to: { x: number; y: number },
  lift = 60,
): { x: number; y: number; t: number } {
  const t = interpolate(frame, [start, start + frames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: ease,
  });
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * lift,
    t,
  };
}
