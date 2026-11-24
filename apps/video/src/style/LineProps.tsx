import type { CSSProperties, ReactNode } from 'react';
import { font, paperColor as c, size } from '../theme';

/**
 * The props of the paper look, drawn in the same navy line as the character: 5 px strokes,
 * rounded corners, cream or card fills and the single lime accent. HTML boxes where text has to
 * wrap, inline SVG where the shape matters.
 */

const LINE = 5;

export function LineCursor({ x, y, pressed }: { x: number; y: number; pressed: boolean }) {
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
        d="M3 3 L3 44 L13 34 L21 52 L29 48 L21 31 L36 31 Z"
        fill={c.card}
        stroke={c.ink}
        strokeWidth={4}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A sealed message in flight; the request travels in the accent colour, the reply on card. */
export function LineEnvelope({ x, y, accent }: { x: number; y: number; accent: boolean }) {
  return (
    <svg
      viewBox="0 0 100 70"
      width={100}
      height={70}
      style={{ position: 'absolute', left: x - 50, top: y - 35 }}
    >
      <rect
        x={4}
        y={4}
        width={92}
        height={62}
        rx={8}
        fill={accent ? c.accent : c.card}
        stroke={c.ink}
        strokeWidth={LINE}
      />
      <path
        d="M8 10 L50 40 L92 10"
        stroke={c.ink}
        strokeWidth={LINE}
        fill="none"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A browser window: a title bar with three dots, an address pill, and whatever it shows. */
export function LineBrowser({
  style,
  site,
  children,
}: {
  style: CSSProperties;
  site: string;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        borderRadius: 22,
        border: `${LINE}px solid ${c.ink}`,
        background: c.card,
        overflow: 'hidden',
        ...style,
      }}
    >
      <div
        style={{
          height: 58,
          borderBottom: `${LINE}px solid ${c.ink}`,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '0 22px',
        }}
      >
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{ width: 16, height: 16, borderRadius: '50%', border: `4px solid ${c.ink}` }}
          />
        ))}
        <span
          style={{
            marginLeft: 20,
            padding: '4px 22px',
            borderRadius: 999,
            border: `4px solid ${c.ink}`,
            fontFamily: font.mono,
            fontSize: size.chip,
            color: c.ink,
          }}
        >
          {site}
        </span>
      </div>
      {children}
    </div>
  );
}

/** A server program: three stacked units with code braces and a lit accent light. */
export function LineServer({ left, top }: { left: number; top: number }) {
  return (
    <svg viewBox="0 0 230 270" width={230} height={270} style={{ position: 'absolute', left, top }}>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(5 ${5 + i * 88})`}>
          <rect width={220} height={78} rx={12} fill={c.card} stroke={c.ink} strokeWidth={LINE} />
          <text x={28} y={52} fontFamily={font.mono} fontSize={36} fill={c.ink}>
            {'{ }'}
          </text>
          <circle cx={186} cy={39} r={11} fill={c.accent} stroke={c.ink} strokeWidth={4} />
        </g>
      ))}
    </svg>
  );
}

/** The café counter, with an espresso machine and two cups, drawn in front of the barista. */
export function LineCounter({ left, top }: { left: number; top: number }) {
  return (
    <svg viewBox="0 0 580 290" width={580} height={290} style={{ position: 'absolute', left, top }}>
      <rect
        x={380}
        y={6}
        width={190}
        height={92}
        rx={14}
        fill={c.card}
        stroke={c.ink}
        strokeWidth={LINE}
      />
      <rect
        x={402}
        y={26}
        width={64}
        height={26}
        rx={6}
        fill={c.accent}
        stroke={c.ink}
        strokeWidth={4}
      />
      <path d="M486 98 v20 M520 98 v20" stroke={c.ink} strokeWidth={LINE} />
      <path
        d="M70 70 h44 l-6 46 h-32z M140 80 h36 l-5 36 h-26z"
        fill={c.card}
        stroke={c.ink}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <rect
        x={4}
        y={118}
        width={572}
        height={168}
        rx={16}
        fill={c.card}
        stroke={c.ink}
        strokeWidth={LINE}
      />
      <line x1={4} y1={150} x2={576} y2={150} stroke={c.ink} strokeWidth={LINE} />
    </svg>
  );
}
