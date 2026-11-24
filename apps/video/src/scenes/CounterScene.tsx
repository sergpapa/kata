import type { CSSProperties } from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { color, font, size } from '../theme';
import { Barista, Counter, Customer, Envelope } from './Figures';
import { fadeIn, fadeUp, useCue, useCueFrame, useFocus } from './motion';
import { Sfx, travel } from './Sfx';
import type { CounterScene as Spec } from './specs';
import { Chip } from './Stage';

/** Where things live on the café set. The question rests by the counter once it has arrived. */
export const SET = {
  customer: { left: 260, top: 460 },
  barista: { left: 1380, top: 330 },
  counter: { left: 1200, top: 620 },
  askStart: { x: 160, y: 250 },
  askRest: { x: 720, y: 300 },
  reply: { x: 1180, y: 120 },
  cardFrom: { x: 1360, y: 470 },
  cardTo: { x: 520, y: 470 },
} as const;

const FLIGHT = 24;

/** `delay` frames after a cue, or -1 (no sound) for an element that was there from the start. */
const after = (at: number, delay: number) => (at < 0 ? -1 : at + delay);

/** A speech bubble on the café set; lime while it is what the narrator is on. */
export function CounterBubble({
  text,
  x,
  y,
  scale = 1,
  focused,
  style,
}: {
  text: string;
  x: number;
  y: number;
  scale?: number;
  focused: boolean;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: 520,
        padding: '24px 30px',
        borderRadius: 28,
        background: color.panel,
        border: `4px solid ${focused ? color.lime : color.blueText}`,
        fontFamily: font.display,
        fontSize: size.body,
        lineHeight: 1.2,
        transform: `scale(${scale})`,
        transformOrigin: '0 0',
        ...style,
      }}
    >
      {text}
    </div>
  );
}

/** The menu card handed back: paper-white so the eye lands on it as it arrives. */
export function MenuCard({
  title,
  items,
  x,
  y,
  style,
}: {
  title: string;
  items: readonly string[];
  x: number;
  y: number;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: 300,
        padding: '22px 28px',
        borderRadius: 14,
        background: color.ink,
        color: color.bg,
        boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
        ...style,
      }}
    >
      <div
        style={{ fontFamily: font.display, fontSize: size.body, fontWeight: 700, marginBottom: 6 }}
      >
        {title}
      </div>
      {items.map((item) => (
        <div key={item} style={{ fontFamily: font.sans, fontSize: size.chip, lineHeight: 1.45 }}>
          {item}
        </div>
      ))}
    </div>
  );
}

/**
 * The café counter with messages that travel (E5). The question pops up beside you, then flies to
 * the counter; the reply pops up at the counter while the menu card flies back to you. An element
 * with no cue is already in its resting place, which is how a beat continues the last one.
 */
export function CounterScene({ spec }: { spec: Spec }) {
  const frame = useCurrentFrame();
  const enter = useCue(spec.enterCue, 24);
  const askAt = useCueFrame(spec.ask.cue);
  const replyAt = useCueFrame(spec.reply?.cue);
  const cardAt = useCueFrame(spec.card?.cue);
  const silenceCue = useCue(spec.silence?.cue, 24);
  const silence = spec.silence ? silenceCue : 0;
  const note = useCue(spec.silence?.noteCue);
  const tripAt = useCueFrame(spec.tripCue);
  const tags = spec.tags ?? [];
  const focus = useFocus([spec.ask.cue, spec.reply?.cue, ...tags.map((t) => t.cue), spec.tripCue]);

  const askPop =
    askAt < 0
      ? 1
      : interpolate(frame, [askAt, askAt + 10], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
  const ask =
    askAt < 0
      ? { x: SET.askRest.x, y: SET.askRest.y, t: 1 }
      : travel(frame, askAt + 12, FLIGHT, SET.askStart, SET.askRest, 80);
  const replyPop =
    replyAt < 0
      ? 1
      : interpolate(frame, [replyAt, replyAt + 10], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
  const card =
    cardAt < 0
      ? { ...SET.cardTo, t: 1 }
      : travel(frame, cardAt + 8, FLIGHT, SET.cardFrom, SET.cardTo, 70);
  const tripOut = travel(frame, tripAt, 20, { x: 560, y: 600 }, { x: 1240, y: 600 }, 50);
  const tripBack = travel(frame, tripAt + 26, 20, { x: 1240, y: 680 }, { x: 560, y: 680 }, 50);
  const tagAt = (on: 'ask' | 'reply') =>
    on === 'ask' ? { left: ask.x, top: ask.y - 66 } : { left: SET.reply.x, top: SET.reply.y - 66 };

  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 880,
          height: 4,
          background: color.panelEdge,
        }}
      />
      <Customer
        style={{ ...SET.customer, transform: `translateX(${(enter - 1) * 300}px)`, opacity: enter }}
      />
      <Barista style={{ ...SET.barista, opacity: 1 - 0.85 * silence }} />
      <Counter style={SET.counter} />

      {askPop > 0 && (
        <CounterBubble
          text={spec.ask.text}
          x={ask.x}
          y={ask.y}
          scale={0.85 + 0.15 * (1 - ask.t)}
          focused={focus === 0}
          style={{ opacity: askPop }}
        />
      )}
      {spec.reply && replyPop > 0 && (
        <CounterBubble
          text={spec.reply.text}
          x={SET.reply.x}
          y={SET.reply.y}
          focused={focus === 1}
          style={fadeUp(replyPop, 20)}
        />
      )}
      {spec.card && card.t > 0 && (
        <MenuCard title={spec.card.title} items={spec.card.items} x={card.x} y={card.y} />
      )}

      {tags.map((t, i) => (
        <Chip
          key={t.on}
          text={t.text}
          active={focus === 2 + i}
          style={{
            position: 'absolute',
            ...tagAt(t.on),
            fontSize: size.note,
            ...fadeUp(useCue(t.cue), 12),
          }}
        />
      ))}

      {tripAt >= 0 && tripOut.t > 0 && tripOut.t < 1 && (
        <Envelope x={tripOut.x} y={tripOut.y} tone={color.lime} />
      )}
      {tripAt >= 0 && tripBack.t > 0 && tripBack.t < 1 && (
        <Envelope x={tripBack.x} y={tripBack.y} tone={color.blueText} />
      )}

      {spec.silence && (
        <div
          style={{
            position: 'absolute',
            left: 1200,
            top: 150,
            width: 560,
            textAlign: 'center',
            ...fadeIn(note),
          }}
        >
          <div style={{ display: 'flex', gap: 22, justifyContent: 'center', marginBottom: 14 }}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                style={{ width: 24, height: 24, borderRadius: '50%', background: color.muted }}
              />
            ))}
          </div>
          <div style={{ fontFamily: font.display, fontSize: size.heading, color: color.warn }}>
            {spec.silence.note}
          </div>
        </div>
      )}

      <Sfx at={after(askAt, 12)} sound="whoosh" />
      <Sfx at={after(askAt, 12 + FLIGHT)} sound="pop" volume={0.25} />
      <Sfx at={replyAt} sound="pop" />
      {spec.card && cardAt !== replyAt && <Sfx at={cardAt} sound="pop" />}
      <Sfx at={after(cardAt, 8)} sound="whoosh" />
      {tags.map((t) => (
        <Sfx key={t.cue} at={useCueFrame(t.cue)} sound="chime" volume={0.22} />
      ))}
      <Sfx at={tripAt} sound="whoosh" volume={0.25} />
      <Sfx at={after(tripAt, 26)} sound="whoosh" volume={0.25} />
    </>
  );
}
