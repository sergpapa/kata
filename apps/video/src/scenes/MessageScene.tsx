import { useContext } from 'react';
import { useCurrentFrame } from 'remotion';
import { color, font, size } from '../theme';
import { MessageBlock, type Mark } from './MessageBlock';
import { CueContext, fadeIn, fadeUp, progressAt, useCue } from './motion';
import type { Highlight, MessageScene as Spec } from './specs';
import { Chip } from './Stage';

/**
 * Turns highlights into marks. The active mark is the one whose cue fired most recently, so the
 * lime always sits on what the narrator is talking about while earlier parts stay tinted blue.
 */
function useMarks(highlights: readonly Highlight[]): Mark[] {
  const cues = useContext(CueContext);
  const frame = useCurrentFrame();
  const fired = highlights.map((h) => cues[h.cue] ?? Number.POSITIVE_INFINITY).filter((at) => at <= frame);
  const latest = fired.length > 0 ? Math.max(...fired) : undefined;
  return highlights.map((h) => ({
    match: h.match,
    label: h.label,
    progress: progressAt(frame, cues[h.cue]),
    active: latest !== undefined && cues[h.cue] === latest,
  }));
}

/**
 * The token that differs between two versions of a message: the common prefix and suffix are
 * trimmed, then the difference is widened to whole space-separated tokens, so a changed path is
 * marked as `/opening-hours` rather than `opening-hours`.
 */
function changedPart(before: string, after: string): string {
  let start = 0;
  while (start < before.length && before[start] === after[start]) start++;
  let end = 0;
  while (end < before.length - start && before.at(-1 - end) === after.at(-1 - end)) end++;
  let to = after.length - end;
  while (start > 0 && !/\s/.test(after[start - 1]!)) start--;
  while (to < after.length && !/\s/.test(after[to]!)) to++;
  return after.slice(start, to);
}

export function MessageScene({ spec }: { spec: Spec }) {
  const urlIn = useCue(spec.url?.cue);
  const urlMarks = useMarks(spec.url?.highlights ?? []);
  const messageIn = useCue(spec.messageCue);
  const marks = useMarks(spec.highlights);
  const swap = useCue(spec.next?.cue, 20);
  const summary = useCue(spec.summary?.cue);
  const heading =
    spec.direction === 'request' ? 'REQUEST · browser → server' : 'RESPONSE · server → browser';

  const nextMarks: Mark[] = spec.next
    ? [{ match: changedPart(spec.message, spec.next.message), label: spec.next.label, progress: swap, active: true }]
    : [];

  return (
    <div style={{ position: 'absolute', left: 160, right: 120, top: 150, bottom: 170, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 44 }}>
      {spec.url && (
        <div style={fadeUp(urlIn)}>
          <div style={{ fontSize: size.chip, color: color.muted, fontFamily: font.mono, marginBottom: 8 }}>ADDRESS</div>
          <MessageBlock text={spec.url.text} marks={urlMarks} fontSize={size.code} />
        </div>
      )}
      <div style={fadeUp(messageIn)}>
        <div style={{ marginBottom: 18 }}>
          <Chip text={heading} active={false} />
        </div>
        <div
          style={{
            display: 'grid',
            background: color.panel,
            border: `2px solid ${color.panelEdge}`,
            borderRadius: 18,
            padding: '28px 40px',
            width: 'fit-content',
          }}
        >
          {/* Both versions share one grid cell, so the panel fits the wider of the two. */}
          <div style={{ gridArea: '1 / 1', ...(spec.next ? fadeIn(1 - swap) : {}) }}>
            <MessageBlock text={spec.message} marks={marks} fontSize={size.code} showBlankLine />
          </div>
          {spec.next && (
            <div style={{ gridArea: '1 / 1', ...fadeIn(swap) }}>
              <MessageBlock text={spec.next.message} marks={nextMarks} fontSize={size.code} showBlankLine />
            </div>
          )}
        </div>
      </div>
      {spec.summary && (
        <div style={{ ...fadeUp(summary), fontFamily: font.display, fontSize: size.body, color: color.lime }}>
          {spec.summary.text}
        </div>
      )}
    </div>
  );
}
