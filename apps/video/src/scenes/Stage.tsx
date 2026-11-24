import type { CSSProperties, ReactNode } from 'react';
import { AbsoluteFill } from 'remotion';
import { color, font, paperColor, size } from '../theme';

/** The backdrop every scene sits on, with the lesson and section named top left. */
export function Stage({
  label,
  section,
  look = 'dark',
  children,
}: {
  label?: string;
  section?: string;
  /** `paper` is the line-art look (cream, navy ink); `dark` is the slice 1 look. */
  look?: 'dark' | 'paper';
  children: ReactNode;
}) {
  const paper = look === 'paper';
  return (
    <AbsoluteFill
      style={{
        background: paper
          ? paperColor.paper
          : `radial-gradient(1400px 900px at 70% 20%, ${color.panel} 0%, ${color.bg} 70%)`,
        color: paper ? paperColor.ink : color.ink,
        fontFamily: font.sans,
      }}
    >
      {label && (
        <div
          style={{
            position: 'absolute',
            left: 80,
            top: 56,
            display: 'flex',
            gap: 20,
            alignItems: 'baseline',
          }}
        >
          <span
            style={{
              fontFamily: font.mono,
              fontSize: size.chip,
              color: paper ? paperColor.ink : color.lime,
              letterSpacing: 2,
            }}
          >
            {label.toUpperCase()}
          </span>
          {section && (
            <span style={{ fontSize: size.note, color: paper ? paperColor.soft : color.muted }}>
              {section}
            </span>
          )}
        </div>
      )}
      {children}
    </AbsoluteFill>
  );
}

/** A small rounded label: lime when it is the thing being talked about, outlined otherwise. */
export function Chip({
  text,
  active,
  style,
}: {
  text: string;
  active: boolean;
  style?: CSSProperties;
}) {
  return (
    <span
      style={{
        display: 'inline-block',
        fontFamily: font.mono,
        fontSize: size.chip,
        lineHeight: 1,
        padding: '10px 16px',
        borderRadius: 999,
        whiteSpace: 'nowrap',
        background: active ? color.lime : 'transparent',
        color: active ? color.limeInk : color.blueText,
        border: `2px solid ${active ? color.lime : color.blueText}`,
        ...style,
      }}
    >
      {text}
    </span>
  );
}

/** A horizontal arrow drawn from `from` to `to` (x in px) at height `y`, grown by `progress`. */
export function Arrow(props: {
  from: number;
  to: number;
  y: number;
  progress: number;
  stroke: string;
  dashed?: boolean;
}) {
  const { from, to, y, progress, stroke, dashed } = props;
  const end = from + (to - from) * progress;
  const dir = Math.sign(to - from) || 1;
  if (progress <= 0) return null;
  return (
    <svg
      style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}
      width={1}
      height={1}
    >
      <line
        x1={from}
        y1={y}
        x2={end}
        y2={y}
        stroke={stroke}
        strokeWidth={5}
        strokeLinecap="round"
        strokeDasharray={dashed ? '14 12' : undefined}
      />
      <polygon
        points={`${end},${y} ${end - 22 * dir},${y - 13} ${end - 22 * dir},${y + 13}`}
        fill={stroke}
        opacity={progress}
      />
    </svg>
  );
}
