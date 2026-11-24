import type { CSSProperties } from 'react';
import { interpolate } from 'remotion';
import { color, font, size } from '../theme';
import { fadeIn, fadeUp, useCue, useCues, useFocus } from './motion';
import type { CafeScene as Spec } from './specs';
import { Arrow, Chip } from './Stage';

const GROUND = 880;
const CUSTOMER_X = 400;
const STAFF_X = 1500;

/** A flat figure: a round head over a rounded body, standing on the ground line. */
function Person({
  x,
  tone,
  opacity = 1,
  bodyHeight = 280,
}: {
  x: number;
  tone: string;
  opacity?: number;
  bodyHeight?: number;
}) {
  return (
    <div style={{ opacity }}>
      <div
        style={{
          position: 'absolute',
          left: x - 60,
          top: GROUND - bodyHeight - 140,
          width: 120,
          height: 120,
          borderRadius: '50%',
          background: tone,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: x - 110,
          top: GROUND - bodyHeight,
          width: 220,
          height: bodyHeight,
          borderRadius: '110px 110px 24px 24px',
          background: tone,
        }}
      />
    </div>
  );
}

function Bubble({
  text,
  left,
  top,
  progress,
  focused,
}: {
  text: string;
  left: number;
  top: number;
  progress: number;
  focused: boolean;
}) {
  const style: CSSProperties = {
    position: 'absolute',
    left,
    top,
    width: 600,
    padding: '26px 32px',
    borderRadius: 28,
    background: color.panel,
    border: `3px solid ${focused ? color.lime : color.blueText}`,
    fontFamily: font.display,
    fontSize: size.body,
    lineHeight: 1.25,
    color: color.ink,
    ...fadeUp(progress),
  };
  return <div style={style}>{text}</div>;
}

/** Three dots: the reply that never comes. */
function Silence() {
  return (
    <div style={{ display: 'flex', gap: 22, justifyContent: 'center', marginBottom: 18 }}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          style={{ width: 24, height: 24, borderRadius: '50%', background: color.muted }}
        />
      ))}
    </div>
  );
}

/**
 * The café counter: you ask, the counter answers or stays silent, and a menu card changes hands.
 * Only the part being narrated is lime. The menu card stays paper-white on purpose: it is the
 * content the reply carries, the thing the viewer should look at when it arrives.
 */
export function CafeScene({ spec }: { spec: Spec }) {
  const ask = useCue(spec.ask.cue);
  const reply = useCue(spec.reply?.cue);
  const card = useCue(spec.card?.cue, 24);
  const silenceCue = useCue(spec.silence?.cue, 30);
  const silence = spec.silence ? silenceCue : 0;
  const tags = spec.tags ?? [];
  const tagProgress = useCues(tags.map((t) => t.cue));
  const focus = useFocus([
    spec.ask.cue,
    spec.reply?.cue,
    spec.card?.cue,
    ...tags.map((t) => t.cue),
  ]);
  const cardLeft = interpolate(card, [0, 1], [STAFF_X - 150, 800]);

  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: GROUND,
          height: 4,
          background: color.panelEdge,
        }}
      />
      <Person x={CUSTOMER_X} tone={color.blue} />
      <Person x={STAFF_X} tone={color.muted} bodyHeight={330} opacity={1 - 0.75 * silence} />
      <div
        style={{
          position: 'absolute',
          left: 1240,
          top: 700,
          width: 520,
          height: GROUND - 700,
          background: color.panel,
          border: `3px solid ${color.panelEdge}`,
          borderRadius: '16px 16px 0 0',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 1280,
          top: 740,
          fontFamily: font.mono,
          fontSize: size.chip,
          color: color.muted,
          letterSpacing: 2,
        }}
      >
        CAFÉ
      </div>

      <Bubble text={spec.ask.text} left={160} top={250} progress={ask} focused={focus === 0} />
      <Arrow
        from={560}
        to={1210}
        y={650}
        progress={ask}
        stroke={focus === 0 ? color.lime : color.blueText}
      />
      {spec.reply && (
        <>
          <Bubble
            text={spec.reply.text}
            left={1160}
            top={170}
            progress={reply}
            focused={focus === 1}
          />
          <Arrow
            from={1210}
            to={560}
            y={770}
            progress={reply}
            stroke={focus === 1 ? color.lime : color.blueText}
          />
        </>
      )}
      {spec.silence && (
        <div
          style={{
            position: 'absolute',
            left: 1160,
            top: 140,
            width: 680,
            textAlign: 'center',
            ...fadeIn(silence),
          }}
        >
          <Silence />
          <div style={{ fontFamily: font.display, fontSize: size.heading, color: color.warn }}>
            {spec.silence.note}
          </div>
        </div>
      )}
      {tags.map((t, i) => (
        <Chip
          key={t.on}
          text={t.text}
          active={focus === 3 + i}
          style={{
            position: 'absolute',
            left: t.on === 'ask' ? 160 : 1160,
            top: t.on === 'ask' ? 184 : 104,
            fontSize: size.note,
            ...fadeUp(tagProgress[i]!, 12),
          }}
        />
      ))}
      {spec.card && card > 0 && (
        <div
          style={{
            position: 'absolute',
            left: cardLeft,
            top: 320,
            width: 300,
            padding: '24px 30px',
            background: color.ink,
            color: color.bg,
            borderRadius: 14,
            boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
            opacity: Math.min(1, card * 3),
          }}
        >
          <div
            style={{
              fontFamily: font.display,
              fontSize: size.body,
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            {spec.card.title}
          </div>
          {spec.card.items.map((item) => (
            <div
              key={item}
              style={{ fontFamily: font.sans, fontSize: size.chip, lineHeight: 1.45 }}
            >
              {item}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
