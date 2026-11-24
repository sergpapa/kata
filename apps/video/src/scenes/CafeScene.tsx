import type { CSSProperties } from 'react';
import { interpolate } from 'remotion';
import { color, font, size } from '../theme';
import { fadeIn, fadeUp, useCue, useCues } from './motion';
import type { CafeScene as Spec } from './specs';
import { Arrow, Chip } from './Stage';

const GROUND = 880;
const CUSTOMER_X = 380;
const STAFF_X = 1500;

/** A flat figure: a round head over a rounded body, standing on the ground line. */
function Person({ x, tone, opacity = 1, bodyHeight = 280 }: { x: number; tone: string; opacity?: number; bodyHeight?: number }) {
  return (
    <div style={{ opacity }}>
      <div style={{ position: 'absolute', left: x - 60, top: GROUND - bodyHeight - 140, width: 120, height: 120, borderRadius: '50%', background: tone }} />
      <div style={{ position: 'absolute', left: x - 110, top: GROUND - bodyHeight, width: 220, height: bodyHeight, borderRadius: '110px 110px 24px 24px', background: tone }} />
    </div>
  );
}

function Bubble({ text, left, top, progress, tone }: { text: string; left: number; top: number; progress: number; tone: string }) {
  const style: CSSProperties = {
    position: 'absolute',
    left,
    top,
    width: 600,
    padding: '26px 32px',
    borderRadius: 28,
    background: color.panel,
    border: `3px solid ${tone}`,
    fontFamily: font.display,
    fontSize: size.body,
    lineHeight: 1.3,
    color: color.ink,
    ...fadeUp(progress),
  };
  return <div style={style}>{text}</div>;
}

/** The café counter: you ask, the counter answers or stays silent, and a menu card changes hands. */
export function CafeScene({ spec }: { spec: Spec }) {
  const ask = useCue(spec.ask.cue);
  const reply = useCue(spec.reply?.cue);
  const card = useCue(spec.card?.cue, 24);
  const silenceCue = useCue(spec.silence?.cue, 30);
  const silence = spec.silence ? silenceCue : 0;
  const tagProgress = useCues((spec.tags ?? []).map((t) => t.cue));
  const tags = (spec.tags ?? []).map((t, i) => ({ ...t, progress: tagProgress[i]! }));
  const cardLeft = interpolate(card, [0, 1], [STAFF_X - 150, 720]);

  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: GROUND, height: 4, background: color.panelEdge }} />
      <Person x={CUSTOMER_X} tone={color.blue} />
      <Person x={STAFF_X} tone={color.muted} bodyHeight={330} opacity={1 - 0.85 * silence} />
      <div style={{ position: 'absolute', left: 1240, top: 700, width: 520, height: GROUND - 700, background: color.panel, border: `3px solid ${color.panelEdge}`, borderRadius: '16px 16px 0 0' }} />
      <div style={{ position: 'absolute', left: 1280, top: 740, fontFamily: font.mono, fontSize: size.chip, color: color.muted }}>COUNTER</div>

      <Bubble text={spec.ask.text} left={100} top={250} progress={ask} tone={color.lime} />
      <Arrow from={560} to={1210} y={640} progress={ask} stroke={color.lime} />
      {spec.reply && (
        <>
          <Bubble text={spec.reply.text} left={1160} top={170} progress={reply} tone={color.blueText} />
          <Arrow from={1210} to={560} y={760} progress={reply} stroke={color.blueText} />
        </>
      )}
      {spec.silence && (
        <div style={{ position: 'absolute', left: 1160, top: 150, width: 680, textAlign: 'center', ...fadeIn(silence) }}>
          <div style={{ fontFamily: font.display, fontSize: size.title, color: color.muted }}>…</div>
          <div style={{ fontFamily: font.display, fontSize: size.heading, color: color.warn }}>{spec.silence.note}</div>
        </div>
      )}
      {tags.map((t) => (
        <Chip
          key={t.on}
          text={t.text}
          active={t.on === 'ask'}
          style={{ position: 'absolute', left: t.on === 'ask' ? 100 : 1160, top: t.on === 'ask' ? 190 : 110, fontSize: size.note, ...fadeUp(t.progress, 12) }}
        />
      ))}
      {spec.card && card > 0 && (
        <div
          style={{
            position: 'absolute',
            left: cardLeft,
            top: 330,
            width: 300,
            padding: '24px 30px',
            background: color.ink,
            color: color.bg,
            borderRadius: 14,
            boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
            opacity: Math.min(1, card * 3),
          }}
        >
          <div style={{ fontFamily: font.display, fontSize: size.heading - 16, fontWeight: 700, marginBottom: 10 }}>{spec.card.title}</div>
          {spec.card.items.map((item) => (
            <div key={item} style={{ fontFamily: font.sans, fontSize: size.body - 4, lineHeight: 1.45 }}>
              {item}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
