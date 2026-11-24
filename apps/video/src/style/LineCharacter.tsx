import { paperColor } from '../theme';

/**
 * The line-art character (owner's chosen style, 2026-11-24): outlines with one solid fill for the
 * trousers, round glasses, long tube arms. Every moving part is its own group rotating about a
 * joint, so a scene poses the character by numbers instead of redrawing it.
 */

export interface LineTheme {
  /** The page behind everything. */
  paper: string;
  /** Lines and the solid trousers. */
  ink: string;
  /** Fill inside the outlines, so overlapping parts hide what is behind them. */
  fill: string;
  /** The one accent colour. */
  accent: string;
}

export const PAPER: LineTheme = {
  paper: paperColor.paper,
  ink: paperColor.ink,
  fill: paperColor.paper,
  accent: paperColor.accent,
};
export const NIGHT: LineTheme = {
  paper: '#0d1423',
  ink: '#eef2ff',
  fill: '#0d1423',
  accent: '#d7ef81',
};

export interface Pose {
  /** 0 → nothing drawn, 1 → every line drawn: the lines draw themselves on. */
  draw: number;
  /** Rotation of each arm at the shoulder, in degrees; 0 hangs straight down, negative lifts forward. */
  leftArm: number;
  rightArm: number;
  /** Bend at the elbow, in degrees. */
  rightElbow: number;
  /** Head tilt in degrees. */
  head: number;
  /** 1 → eyes open behind the glasses, 0 → shut. */
  eyes: number;
  /** 0 → a small smile, 1 → a broad one. */
  smile: number;
  /** Breathing: a small vertical stretch of the body, around 0. */
  breath: number;
}

export const REST: Pose = {
  draw: 1,
  leftArm: -19,
  rightArm: -19,
  rightElbow: 0,
  head: 0,
  eyes: 1,
  smile: 0,
  breath: 0,
};

const STROKE = 5;

/** Line props that make a path draw itself on as `draw` goes from 0 to 1. */
function drawn(draw: number) {
  return { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - draw };
}

const UPPER = 92;
const FORE = 80;
const HALF = 13;

/** A unit vector pointing down the arm when rotated by `deg` (0 → straight down). */
const along = (deg: number) => {
  const r = (deg * Math.PI) / 180;
  return { x: -Math.sin(r), y: Math.cos(r) };
};

/**
 * One tube arm as a single closed outline from shoulder to wrist, so the elbow bends without a
 * seam. The outline is the bone chain (shoulder → elbow → wrist) offset by the tube's half-width
 * on each side, mitred at the elbow, with a round hand at the end. Drawn behind the body, so its
 * shoulder end is hidden.
 */
function Arm({
  x,
  y,
  angle,
  elbow,
  theme,
  draw,
  mirror,
}: {
  x: number;
  y: number;
  angle: number;
  elbow: number;
  theme: LineTheme;
  draw: number;
  mirror: boolean;
}) {
  const side = mirror ? -1 : 1;
  const d1 = along(angle * side);
  const d2 = along((angle + elbow) * side);
  const n1 = { x: d1.y, y: -d1.x };
  const n2 = { x: d2.y, y: -d2.x };
  const m = { x: n1.x + n2.x, y: n1.y + n2.y };
  const mLen = Math.max(0.6, Math.hypot(m.x, m.y) / 2);
  const mn = { x: m.x / (2 * mLen * mLen) || n1.x, y: m.y / (2 * mLen * mLen) || n1.y };
  const p1 = { x: d1.x * UPPER, y: d1.y * UPPER };
  const p2 = { x: p1.x + d2.x * FORE, y: p1.y + d2.y * FORE };
  const pt = (p: { x: number; y: number }, n: { x: number; y: number }, k: number) =>
    `${(p.x + n.x * HALF * k).toFixed(1)} ${(p.y + n.y * HALF * k).toFixed(1)}`;
  const outline = [
    `M ${pt({ x: 0, y: 0 }, n1, 1)}`,
    `L ${pt(p1, mn, 1)}`,
    `L ${pt(p2, n2, 1)}`,
    `A ${HALF} ${HALF} 0 0 1 ${pt(p2, n2, -1)}`,
    `L ${pt(p1, mn, -1)}`,
    `L ${pt({ x: 0, y: 0 }, n1, -1)}`,
    'Z',
  ].join(' ');
  const hand = { x: p2.x + d2.x * 14, y: p2.y + d2.y * 14 };
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d={outline}
        fill={theme.fill}
        stroke={theme.ink}
        strokeWidth={STROKE}
        strokeLinejoin="round"
        {...drawn(draw)}
      />
      <circle
        cx={hand.x}
        cy={hand.y}
        r={17}
        fill={theme.fill}
        stroke={theme.ink}
        strokeWidth={STROKE}
        {...drawn(draw)}
      />
    </g>
  );
}

/**
 * The character, about 600 px tall, standing on its feet at (0, 0) of its own coordinates; the
 * caller positions it with a `transform`. Facing the viewer, turned slightly to its left (our
 * right), where the counter will be.
 */
export function LineCharacter({
  pose,
  theme,
  barista = false,
}: {
  pose: Pose;
  theme: LineTheme;
  /** The person behind the counter: the same character in an apron of the accent colour. */
  barista?: boolean;
}) {
  const { draw } = pose;
  const blink = Math.max(0.08, pose.eyes);
  return (
    <g>
      <line
        x1={-120}
        y1={0}
        x2={120}
        y2={0}
        stroke={theme.ink}
        strokeWidth={STROKE}
        strokeLinecap="round"
        {...drawn(draw)}
      />
      {/* Feet and trousers: the one solid fill. */}
      <path
        d="M-46 -8 q-26 0 -26 8 h40 v-8z M8 -8 q0 0 0 8 h44 q0 -8 -26 -8z"
        fill={theme.fill}
        stroke={theme.ink}
        strokeWidth={STROKE}
        {...drawn(draw)}
      />
      <rect x={-50} y={-215} width={44} height={207} rx={8} fill={theme.ink} opacity={draw} />
      <rect x={4} y={-215} width={44} height={207} rx={8} fill={theme.ink} opacity={draw} />
      <g transform={`translate(0 -215) scale(1 ${1 + pose.breath})`}>
        <Arm x={-56} y={-168} angle={pose.leftArm} elbow={0} theme={theme} draw={draw} mirror />
        <Arm
          x={56}
          y={-168}
          angle={pose.rightArm}
          elbow={pose.rightElbow}
          theme={theme}
          draw={draw}
          mirror={false}
        />
        {/* The bell-shaped body, in front of both shoulders. */}
        <path
          d="M-58 -185 C-80 -150 -84 -40 -78 0 L78 0 C84 -40 80 -150 58 -185 Q0 -205 -58 -185z"
          fill={theme.fill}
          stroke={theme.ink}
          strokeWidth={STROKE}
          strokeLinejoin="round"
          {...drawn(draw)}
        />
        {barista && (
          // A bib apron: straps up round the neck, a bib on the chest, a tie at the waist and a
          // skirt that carries on over the trousers to mid-thigh, with a pocket.
          <g opacity={draw} strokeLinejoin="round">
            <path
              d="M-26 -150 L-16 -192 M26 -150 L16 -192"
              fill="none"
              stroke={theme.ink}
              strokeWidth={STROKE}
              strokeLinecap="round"
            />
            <path
              d="M-30 -150 h60 v52 l18 4 v170 a10 10 0 0 1 -10 10 h-86 a10 10 0 0 1 -10 -10 v-170 l18 -4z"
              fill={theme.accent}
              stroke={theme.ink}
              strokeWidth={STROKE}
            />
            <path d="M-74 -96 h148" stroke={theme.ink} strokeWidth={STROKE} strokeLinecap="round" />
            <path d="M-24 4 h48 v30 h-48z" fill="none" stroke={theme.ink} strokeWidth={4} />
          </g>
        )}
        <g transform={`translate(0 -228) rotate(${pose.head})`}>
          <circle
            cx={-46}
            cy={-6}
            r={10}
            fill={theme.fill}
            stroke={theme.ink}
            strokeWidth={STROKE}
            {...drawn(draw)}
          />
          <circle
            cx={46}
            cy={-6}
            r={10}
            fill={theme.fill}
            stroke={theme.ink}
            strokeWidth={STROKE}
            {...drawn(draw)}
          />
          <circle
            cx={0}
            cy={0}
            r={48}
            fill={theme.fill}
            stroke={theme.ink}
            strokeWidth={STROKE}
            {...drawn(draw)}
          />
          {/* Round glasses: two dark lenses on a thin bridge, the eyes as a squeeze of each lens. */}
          <line
            x1={-50}
            y1={-6}
            x2={50}
            y2={-6}
            stroke={theme.ink}
            strokeWidth={3}
            {...drawn(draw)}
          />
          <ellipse cx={-17} cy={-5} rx={13} ry={13 * blink} fill={theme.ink} opacity={draw} />
          <ellipse cx={17} cy={-5} rx={13} ry={13 * blink} fill={theme.ink} opacity={draw} />
          <path
            d={`M-12 18 Q0 ${24 + 10 * pose.smile} 12 18`}
            fill="none"
            stroke={theme.ink}
            strokeWidth={4}
            strokeLinecap="round"
            {...drawn(draw)}
          />
        </g>
      </g>
    </g>
  );
}
