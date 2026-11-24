import type { CSSProperties } from 'react';
import { color } from '../theme';

/**
 * The illustrated cast of the café scenes (slice 1b), drawn as flat SVG in Kata's palette. Each
 * figure is positioned by the caller and drawn in its own box so scenes can move, fade and morph
 * it as one object.
 */

const SKIN = '#e8b89a';
const HAIR = '#3a2a22';

/** You: a customer in a blue jumper, facing right toward the counter. */
export function Customer({ style }: { style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 240 420" width={240} height={420} style={{ position: 'absolute', ...style }}>
      <rect x={70} y={150} width={110} height={270} rx={50} fill={color.blue} />
      <path
        d="M150 210 q55 20 70 70"
        stroke={color.blue}
        strokeWidth={30}
        strokeLinecap="round"
        fill="none"
      />
      <circle cx={222} cy={284} r={14} fill={SKIN} />
      <circle cx={125} cy={95} r={62} fill={SKIN} />
      <path d="M63 90 q5 -70 70 -62 q50 8 52 52 q-30 -24 -62 -16 q-30 6 -60 26z" fill={HAIR} />
      <circle cx={150} cy={98} r={6} fill={color.bg} />
      <path
        d="M150 124 q12 8 22 -2"
        stroke={color.bg}
        strokeWidth={4}
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** The person behind the counter: an apron in Kata's lime and a cap, facing left. */
export function Barista({ style }: { style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 240 340" width={240} height={340} style={{ position: 'absolute', ...style }}>
      <rect x={60} y={150} width={120} height={190} rx={50} fill={color.muted} />
      <path d="M85 175 h70 v165 h-70z" fill={color.lime} />
      <circle cx={120} cy={95} r={60} fill={SKIN} />
      <path d="M58 82 q4 -56 62 -56 q58 0 62 56z" fill={color.panelEdge} />
      <rect x={30} y={74} width={70} height={14} rx={7} fill={color.panelEdge} />
      <circle cx={96} cy={100} r={6} fill={color.bg} />
      <path
        d="M84 124 q-12 8 -22 -2"
        stroke={color.bg}
        strokeWidth={4}
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** The counter, with an espresso machine and two cups, in front of the barista. */
export function Counter({ style }: { style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 560 260" width={560} height={260} style={{ position: 'absolute', ...style }}>
      <rect x={300} y={0} width={180} height={80} rx={12} fill={color.panelEdge} />
      <rect x={320} y={16} width={60} height={24} rx={6} fill={color.blueText} opacity={0.6} />
      <rect x={400} y={80} width={20} height={18} fill={color.muted} />
      <rect x={60} y={58} width={34} height={40} rx={6} fill={color.ink} />
      <rect x={110} y={64} width={30} height={34} rx={6} fill={color.ink} opacity={0.8} />
      <rect
        x={0}
        y={96}
        width={560}
        height={164}
        rx={18}
        fill={color.panel}
        stroke={color.panelEdge}
        strokeWidth={4}
      />
      <rect x={0} y={96} width={560} height={22} rx={10} fill={color.panelEdge} />
    </svg>
  );
}

/** A mouse pointer, drawn at its tip. */
export function Cursor({ x, y, pressed }: { x: number; y: number; pressed: boolean }) {
  return (
    <svg
      viewBox="0 0 40 56"
      width={40}
      height={56}
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `scale(${pressed ? 0.86 : 1})`,
        transformOrigin: '0 0',
      }}
    >
      <path
        d="M2 2 L2 44 L13 34 L21 52 L29 48 L21 31 L36 31 Z"
        fill={color.ink}
        stroke={color.bg}
        strokeWidth={3}
      />
    </svg>
  );
}

/** A sealed message in flight: what travels when no words need to be read. */
export function Envelope({
  x,
  y,
  tone,
  opacity = 1,
}: {
  x: number;
  y: number;
  tone: string;
  opacity?: number;
}) {
  return (
    <svg
      viewBox="0 0 90 60"
      width={90}
      height={60}
      style={{ position: 'absolute', left: x - 45, top: y - 30, opacity }}
    >
      <rect x={2} y={2} width={86} height={56} rx={8} fill={tone} />
      <path
        d="M6 8 L45 36 L84 8"
        stroke={color.bg}
        strokeWidth={5}
        fill="none"
        strokeLinejoin="round"
      />
    </svg>
  );
}
