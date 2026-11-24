import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { Sfx } from '../scenes/Sfx';
import { font } from '../theme';
import { LineCharacter, type LineTheme, type Pose, REST } from './LineCharacter';

/**
 * A six-second test of the line-art style (owner's pick, 2026-11-24): the character draws itself
 * on, breathes and blinks, raises a hand to ask, receives the menu card, and reacts. It exists so
 * the owner can judge the art and the motion before every scene is redrawn in it.
 */
const GROUND = 900;
const X = 760;

const ease = Easing.bezier(0.33, 0, 0.2, 1);
const ramp = (frame: number, from: number, to: number) =>
  interpolate(frame, [from, to], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: ease,
  });

/** Eyes shut and open again over six frames starting at `at`. */
const blink = (frame: number, at: number) =>
  1 -
  interpolate(frame, [at, at + 3, at + 6], [0, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

export function StyleTest({ theme }: { theme: LineTheme }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = (at: number, damping = 11) =>
    spring({ frame: frame - at, fps, config: { damping, mass: 0.7 } });

  // The ask: a small dip of the arm (anticipation), then up past its mark and settling (overshoot).
  const dip = interpolate(frame, [38, 46], [0, 10], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const raise = pop(46);
  const lower = ramp(frame, 92, 108);
  const rightArm = (1 - lower) * (-19 + dip - 116 * raise) + lower * -70;
  const rightElbow = -25 * raise * (1 - lower) + -30 * lower;
  const react = pop(122, 9);
  const hop = Math.sin(Math.PI * ramp(frame, 122, 136)) * 18;

  const pose: Pose = {
    ...REST,
    draw: ramp(frame, 0, 26),
    rightArm,
    rightElbow,
    leftArm: -19 + 3 * Math.sin((frame / fps) * 1.6),
    head: -7 * raise * (1 - lower) + 8 * react,
    eyes: Math.min(blink(frame, 70), blink(frame, 152)),
    smile: react,
    breath: 0.012 * Math.sin((frame / fps) * 2.4),
  };

  const bubbleIn = pop(52, 14);
  const bubbleOut = ramp(frame, 112, 120);
  const card = pop(96, 13);
  const cardX = interpolate(card, [0, 1], [1980, 1000]);
  const bang = pop(124, 8);

  return (
    <AbsoluteFill style={{ background: theme.paper }}>
      <svg
        viewBox="0 0 1920 1080"
        width={1920}
        height={1080}
        style={{ position: 'absolute', inset: 0 }}
      >
        <g transform={`translate(${X} ${GROUND - hop})`}>
          <LineCharacter pose={pose} theme={theme} />
        </g>
        {/* Speech bubble, drawn in the same line, with a tail pointing at the head. */}
        <g
          opacity={(1 - bubbleOut) * Math.min(1, bubbleIn * 1.4)}
          transform={`translate(1180 230) scale(${0.6 + 0.4 * bubbleIn})`}
        >
          <path
            d="M-330 -70 h660 a30 30 0 0 1 30 30 v80 a30 30 0 0 1 -30 30 h-470 l-60 50 l10 -50 h-130 a30 30 0 0 1 -30 -30 v-80 a30 30 0 0 1 30 -30z"
            fill={theme.fill}
            stroke={theme.ink}
            strokeWidth={5}
            strokeLinejoin="round"
          />
          <text
            x={0}
            y={14}
            textAnchor="middle"
            fontFamily={font.display}
            fontSize={42}
            fill={theme.ink}
          >
            Could I see the drinks menu?
          </text>
        </g>
        {/* The menu card arriving from the right, settling in the raised hand. */}
        <g transform={`translate(${cardX} 330) rotate(${(1 - card) * 12})`}>
          <rect
            x={0}
            y={0}
            width={280}
            height={250}
            rx={18}
            fill={theme.fill}
            stroke={theme.ink}
            strokeWidth={5}
          />
          <rect
            x={0}
            y={0}
            width={280}
            height={64}
            rx={18}
            fill={theme.accent}
            stroke={theme.ink}
            strokeWidth={5}
          />
          <text
            x={140}
            y={44}
            textAnchor="middle"
            fontFamily={font.display}
            fontWeight={700}
            fontSize={36}
            fill={theme.ink === '#eef2ff' ? '#17233f' : theme.ink}
          >
            Drinks
          </text>
          {['Tea', 'Coffee', 'Hot chocolate'].map((item, i) => (
            <text
              key={item}
              x={30}
              y={112 + i * 46}
              fontFamily={font.display}
              fontSize={32}
              fill={theme.ink}
            >
              {item}
            </text>
          ))}
        </g>
        {/* The reaction: an accent mark that pops beside the head. */}
        <g
          transform={`translate(${X - 150} ${GROUND - 560 - hop}) scale(${bang})`}
          opacity={Math.min(1, bang)}
        >
          <path
            d="M0 -40 L8 0 L-8 0z M0 12 a6 6 0 1 0 0.1 0"
            fill={theme.accent}
            stroke={theme.ink}
            strokeWidth={4}
            strokeLinejoin="round"
          />
        </g>
      </svg>
      <Sfx at={52} sound="pop" />
      <Sfx at={96} sound="whoosh" />
      <Sfx at={112} sound="pop" volume={0.25} />
      <Sfx at={124} sound="chime" volume={0.25} />
    </AbsoluteFill>
  );
}
