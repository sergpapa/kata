import { color, font, MONO_ADVANCE, size } from '../theme';
import { fadeUp } from './motion';
import { Chip } from './Stage';

export interface Mark {
  /** The text to mark: its first occurrence in the message. */
  match: string;
  label: string;
  /** How far the mark has arrived, 0 to 1. */
  progress: number;
  /** The mark being talked about right now. */
  active: boolean;
  /** Struck through and dimmed: text the narrator is replacing. */
  strike?: boolean;
}

interface Segment {
  text: string;
  mark?: number;
}

/** Splits each line into runs of characters owned by the same mark (or by none). */
function segmentLines(text: string, marks: readonly Mark[]) {
  const owner: (number | undefined)[] = Array.from({ length: text.length }, () => undefined);
  const starts = new Map<number, number>();
  marks.forEach((mark, m) => {
    const at = text.indexOf(mark.match);
    if (at < 0) return;
    starts.set(m, at);
    for (let i = at; i < at + mark.match.length; i++) owner[i] = m;
  });
  let offset = 0;
  return text.split('\n').map((line) => {
    const segments: Segment[] = [];
    for (let i = 0; i < line.length; i++) {
      const m = owner[offset + i];
      const last = segments.at(-1);
      if (last && last.mark === m) last.text += line[i];
      else segments.push(m === undefined ? { text: line[i]! } : { text: line[i]!, mark: m });
    }
    const labels = [...starts]
      .filter(([, at]) => at >= offset && at <= offset + line.length)
      .map(([m]) => m);
    offset += line.length + 1;
    return { segments, labels, blank: line.length === 0 };
  });
}

/**
 * An HTTP message (or URL) in monospace, with marked parts tinted and their labels in a column
 * to the right of the row they start on. Columns never shift as marks appear: the tint is drawn
 * with a box-shadow, which takes no layout space.
 */
export function MessageBlock(props: {
  text: string;
  marks: readonly Mark[];
  fontSize: number;
  showBlankLine?: boolean;
}) {
  const { text, marks, fontSize, showBlankLine } = props;
  const rows = segmentLines(text, marks);
  const rowHeight = Math.round(fontSize * 1.55);
  const longest = Math.max(...text.split('\n').map((l) => l.length));
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `${Math.ceil(longest * fontSize * MONO_ADVANCE)}px auto`,
        columnGap: 48,
      }}
    >
      {rows.map((row, r) => (
        <div key={r} style={{ display: 'contents' }}>
          <div
            style={{
              height: rowHeight,
              display: 'flex',
              alignItems: 'center',
              fontFamily: font.mono,
              fontSize,
              whiteSpace: 'pre',
              color: color.code,
            }}
          >
            {row.blank && showBlankLine ? (
              <span
                style={{
                  fontSize: Math.max(size.chip, fontSize * 0.55),
                  color: color.muted,
                  fontFamily: font.mono,
                }}
              >
                (blank line)
              </span>
            ) : (
              row.segments.map((seg, s) => {
                const mark = seg.mark === undefined ? undefined : marks[seg.mark];
                const p = mark?.progress ?? 0;
                const tint = mark?.active ? color.limeTint : color.blueTint;
                // The tint grows only up and down (box-shadow takes no layout space), so two marks
                // side by side meet edge to edge instead of overlapping into a darker seam.
                const style =
                  mark?.strike && p > 0
                    ? {
                        color: color.muted,
                        textDecoration: 'line-through',
                        textDecorationThickness: 4,
                      }
                    : mark && p > 0
                      ? {
                          background: tint,
                          boxShadow: `0 -6px 0 ${tint}, 0 6px 0 ${tint}`,
                          color: mark.active ? color.lime : color.ink,
                          opacity: 0.4 + 0.6 * p,
                        }
                      : undefined;
                return (
                  <span key={s} style={style}>
                    {seg.text}
                  </span>
                );
              })
            )}
          </div>
          <div style={{ height: rowHeight, display: 'flex', alignItems: 'center', gap: 14 }}>
            {row.labels.map((m) => {
              const mark = marks[m]!;
              return mark.progress > 0 && mark.label !== '' ? (
                <Chip
                  key={m}
                  text={mark.label}
                  active={mark.active}
                  style={fadeUp(mark.progress, 12)}
                />
              ) : null;
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
