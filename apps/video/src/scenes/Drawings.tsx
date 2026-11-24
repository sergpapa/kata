import type { ReactNode } from 'react';
import { color, font, size } from '../theme';

/** A browser window: a title bar with three dots over a body. */
export function BrowserWindow({
  left,
  top,
  width,
  height,
  children,
}: {
  left: number;
  top: number;
  width: number;
  height: number;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top,
        width,
        height,
        borderRadius: 16,
        border: `3px solid ${color.blueText}`,
        background: color.panel,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          height: 34,
          background: color.panelEdge,
          display: 'flex',
          gap: 10,
          alignItems: 'center',
          paddingLeft: 16,
        }}
      >
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{ width: 12, height: 12, borderRadius: '50%', background: color.muted }}
          />
        ))}
      </div>
      <div style={{ padding: '14px 20px' }}>{children}</div>
    </div>
  );
}

/** A server program: a stack of three rack units with code braces on the front. */
export function ServerBox({ left, top }: { left: number; top: number }) {
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top,
        width: 220,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            height: 76,
            borderRadius: 12,
            background: color.panel,
            border: `3px solid ${color.lime}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 22px',
            fontFamily: font.mono,
            fontSize: size.note,
            color: color.lime,
          }}
        >
          <span>{'{ }'}</span>
          <span style={{ width: 14, height: 14, borderRadius: '50%', background: color.lime }} />
        </div>
      ))}
    </div>
  );
}

export function Caption({
  x,
  top,
  children,
  width = 440,
}: {
  x: number;
  top: number;
  width?: number;
  children: ReactNode;
}) {
  return (
    <div style={{ position: 'absolute', left: x - width / 2, top, width, textAlign: 'center' }}>
      {children}
    </div>
  );
}

/** An arrow at any angle, from (x1, y1) to (x2, y2), grown by `progress`. */
export function Slanted({
  x1,
  y1,
  x2,
  y2,
  progress,
  stroke,
  dashed,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  progress: number;
  stroke: string;
  dashed: boolean;
}) {
  if (progress <= 0) return null;
  const x = x1 + (x2 - x1) * progress;
  const y = y1 + (y2 - y1) * progress;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = (da: number) => `${x - 22 * Math.cos(angle + da)},${y - 22 * Math.sin(angle + da)}`;
  return (
    <svg
      style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}
      width={1}
      height={1}
    >
      <line
        x1={x1}
        y1={y1}
        x2={x}
        y2={y}
        stroke={stroke}
        strokeWidth={5}
        strokeLinecap="round"
        strokeDasharray={dashed ? '14 12' : undefined}
      />
      <polygon points={`${x},${y} ${head(0.5)} ${head(-0.5)}`} fill={stroke} />
    </svg>
  );
}
