import { useContext } from 'react';
import { useCurrentFrame } from 'remotion';
import { color, font, size } from '../theme';
import { CueContext, fadeIn, progressAt, useCue } from './motion';
import type { SequenceScene as Spec } from './specs';
import { Arrow } from './Stage';

const COLUMNS = [380, 960, 1540];
const HEADER_TOP = 150;
const FIRST_ROW = 280;
const ROW = 84;

/**
 * The lesson's sequence diagram, drawn one step per cue. The newest step is lime; earlier steps
 * stay drawn, so the viewer can read the whole exchange back at the end.
 */
export function SequenceScene({ spec }: { spec: Spec }) {
  const cues = useContext(CueContext);
  const frame = useCurrentFrame();
  const aside = useCue(spec.aside?.cue);
  if (spec.participants.length > COLUMNS.length) {
    throw new Error(`The sequence scene draws at most ${COLUMNS.length} participants.`);
  }
  // A step naming an unknown participant would silently draw from the first lifeline and teach
  // the wrong exchange, so it stops the render instead.
  const x = (id: string) => {
    const column = COLUMNS[spec.participants.findIndex((p) => p.id === id)];
    if (column === undefined) throw new Error(`Sequence step names unknown participant "${id}".`);
    return column;
  };
  const fired = spec.steps
    .map((s) => cues[s.cue] ?? Number.POSITIVE_INFINITY)
    .filter((at) => at <= frame);
  const latest = fired.length > 0 ? Math.max(...fired) : undefined;
  const bottom = FIRST_ROW + spec.steps.length * ROW;

  return (
    <>
      {spec.participants.map((p, i) => (
        <div key={p.id}>
          <div
            style={{
              position: 'absolute',
              left: COLUMNS[i]! - 220,
              top: HEADER_TOP,
              width: 440,
              height: 84,
              borderRadius: 14,
              background: color.panel,
              border: `3px solid ${color.blueText}`,
              display: 'grid',
              placeItems: 'center',
              fontFamily: font.display,
              fontSize: size.note,
              fontWeight: 700,
            }}
          >
            {p.label}
          </div>
          <div
            style={{
              position: 'absolute',
              left: COLUMNS[i]! - 2,
              top: HEADER_TOP + 84,
              width: 0,
              height: bottom - HEADER_TOP - 84,
              borderLeft: `3px dashed ${color.panelEdge}`,
            }}
          />
        </div>
      ))}
      {spec.steps.map((step, i) => {
        const at = cues[step.cue];
        const p = progressAt(frame, at, 16);
        if (p <= 0) return null;
        const active = at === latest;
        const stroke = active ? color.lime : color.blueText;
        const y = FIRST_ROW + i * ROW + 50;
        const from = x(step.from);
        const to = x(step.to);
        const self = from === to;
        // A self-step on the last column labels to its left, or the label would leave the frame.
        const lastColumn = from === COLUMNS.at(-1);
        const place =
          self && lastColumn
            ? { right: 1920 - from + 24 }
            : { left: self ? from + 70 : Math.min(from, to) + 30 };
        return (
          <div key={step.cue}>
            {self ? (
              <svg
                style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}
                width={1}
                height={1}
              >
                <path
                  d={`M ${from} ${y - 26} h 50 v 40 h -36`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={5}
                  strokeLinejoin="round"
                  opacity={p}
                />
                <polygon
                  points={`${from + 4},${y + 14} ${from + 22},${y + 3} ${from + 22},${y + 25}`}
                  fill={stroke}
                  opacity={p}
                />
              </svg>
            ) : (
              <Arrow
                from={from + (to > from ? 6 : -6)}
                to={to + (to > from ? -10 : 10)}
                y={y}
                progress={p}
                stroke={stroke}
                dashed={step.reply === true}
              />
            )}
            <div
              style={{
                position: 'absolute',
                ...place,
                top: y - (self ? 58 : 66),
                padding: '0 10px',
                background: color.bg,
                borderRadius: 6,
                fontSize: size.note,
                fontWeight: active ? 700 : 400,
                color: active ? color.lime : color.ink,
                whiteSpace: 'nowrap',
                ...fadeIn(p),
              }}
            >
              <span style={{ fontFamily: font.mono, color: color.muted, marginRight: 12 }}>
                {i + 1}
              </span>
              {step.say}
            </div>
          </div>
        );
      })}
      {spec.aside && (
        <div
          style={{
            position: 'absolute',
            left: 160,
            right: 160,
            top: bottom + 10,
            textAlign: 'center',
            fontSize: size.note,
            color: color.muted,
            ...fadeIn(aside),
          }}
        >
          {spec.aside.text}
        </div>
      )}
    </>
  );
}
