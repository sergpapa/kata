import type { CSSProperties } from 'react';
import { font, paperColor as c, size } from '../theme';

/**
 * The text-bearing props of the paper look (menu card, speech bubble, label chip, message
 * panel), in the same 5 px navy line as the character. HTML boxes, because their text wraps.
 */

const LINE = 5;

/** The menu card: a header band in the accent colour over a short list. */
export function LineCard({
  title,
  items,
  style,
}: {
  title: string;
  items: readonly string[];
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        width: 350,
        borderRadius: 18,
        border: `${LINE}px solid ${c.ink}`,
        background: c.card,
        overflow: 'hidden',
        ...style,
      }}
    >
      <div
        style={{
          background: c.accent,
          borderBottom: `${LINE}px solid ${c.ink}`,
          textAlign: 'center',
          padding: '8px 0',
          fontFamily: font.display,
          fontWeight: 700,
          fontSize: size.body,
          color: c.ink,
        }}
      >
        {title}
      </div>
      <div style={{ padding: '12px 26px 16px' }}>
        {items.map((item) => (
          <div
            key={item}
            style={{
              fontFamily: font.display,
              fontSize: size.chip,
              lineHeight: 1.45,
              color: c.ink,
            }}
          >
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

/** A speech bubble; its border thickens and takes the accent while it is what is being said. */
export function LineBubble({
  text,
  style,
  focused,
  tail = 'left',
  width = 540,
}: {
  /** Box width in px; long enough lines stay on one row. */
  width?: number;
  text: string;
  style?: CSSProperties;
  focused: boolean;
  tail?: 'left' | 'right';
}) {
  return (
    <div style={{ position: 'absolute', width, ...style }}>
      <div
        style={{
          padding: '22px 30px',
          borderRadius: 30,
          border: `${focused ? 7 : LINE}px solid ${c.ink}`,
          background: focused ? c.card : c.paper,
          fontFamily: font.display,
          fontSize: size.body,
          lineHeight: 1.2,
          color: c.ink,
        }}
      >
        {text}
      </div>
      <svg
        viewBox="0 0 60 40"
        width={60}
        height={40}
        style={{ position: 'absolute', top: '100%', marginTop: -6, [tail]: 60 }}
      >
        <path
          d={tail === 'left' ? 'M4 0 L10 36 L46 0' : 'M56 0 L50 36 L14 0'}
          fill={focused ? c.card : c.paper}
          stroke={c.ink}
          strokeWidth={LINE}
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/** A small rounded label: filled with the accent while it is the focus, outlined otherwise. */
export function LineChip({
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
        padding: '10px 18px',
        borderRadius: 999,
        border: `4px solid ${c.ink}`,
        background: active ? c.accent : c.card,
        color: c.ink,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {text}
    </span>
  );
}

/** An HTTP message in a card-coloured panel, labelled; blank lines are named rather than lost. */
export function LinePanel({
  label,
  message,
  fontSize,
  focused,
  style,
}: {
  label: string;
  message: string;
  fontSize: number;
  focused: boolean;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        borderRadius: 20,
        border: `${focused ? 7 : LINE}px solid ${c.ink}`,
        background: c.card,
        padding: '14px 30px 18px',
        ...style,
      }}
    >
      <LineChip
        text={label}
        active={focused}
        style={{ fontSize: size.chip - 4, padding: '6px 14px' }}
      />
      <div
        style={{
          marginTop: 10,
          fontFamily: font.mono,
          fontSize,
          lineHeight: 1.5,
          color: c.ink,
          whiteSpace: 'pre',
        }}
      >
        {message.split('\n').map((row, i) =>
          row === '' ? (
            <div
              key={i}
              style={{ fontSize: Math.max(size.chip - 6, fontSize * 0.6), color: c.soft }}
            >
              (blank line)
            </div>
          ) : (
            <div key={i}>{row}</div>
          ),
        )}
      </div>
    </div>
  );
}
