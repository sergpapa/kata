import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { LineCharacter, PAPER, type Pose, REST } from '../style/LineCharacter';
import { LineCounter, LineEnvelope } from '../style/LineProps';
import { LineBubble, LineCard, LineChip } from '../style/LineText';
import { font, paperColor as c, size } from '../theme';
import { fadeIn, fadeUp, useCue, useCueFrame, useCues, useFocus } from './motion';
import { Sfx, travel } from './Sfx';
import type { CounterScene as Spec } from './specs';

/** Where things live on the café set, in px of the 1920×1080 frame. */
export const SET = {
  ground: 900,
  customerX: 420,
  baristaX: 1440,
  counter: { left: 1210, top: 610 },
  askStart: { x: 470, y: 120 },
  askRest: { x: 660, y: 214 },
  reply: { x: 1080, y: 100 },
  replyWidth: 640,
  cardFrom: { x: 1080, y: 440 },
  cardTo: { x: 640, y: 440 },
} as const;

const FLIGHT = 24;
const ease = Easing.bezier(0.33, 0, 0.2, 1);
const ramp = (frame: number, from: number, frames: number) =>
  from < 0
    ? 1
    : interpolate(frame, [from, from + frames], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: ease,
      });
/** `delay` frames after a cue, or -1 (no sound) for an element that was there from the start. */
const after = (at: number, delay: number) => (at < 0 ? -1 : at + delay);
/** Eyes shut and open over six frames every `period` frames, offset so two people never blink together. */
const blink = (frame: number, period: number, offset: number) => {
  const t = (frame + offset) % period;
  return t < 6 ? 1 - Math.sin((Math.PI * t) / 6) : 1;
};

/** A person standing on the set: line art, positioned by its feet. */
export function Person({
  x,
  pose,
  barista = false,
  opacity = 1,
  shiftX = 0,
}: {
  x: number;
  pose: Pose;
  barista?: boolean;
  opacity?: number;
  shiftX?: number;
}) {
  return (
    <svg
      viewBox="0 0 1920 1080"
      width={1920}
      height={1080}
      style={{ position: 'absolute', inset: 0, opacity }}
    >
      <g transform={`translate(${x + shiftX} ${SET.ground}) scale(${barista ? -1 : 1} 1)`}>
        <LineCharacter pose={pose} theme={PAPER} barista={barista} />
      </g>
    </svg>
  );
}

/**
 * The café counter, performed by the line characters (E5). You walk in and draw on, raise a hand
 * to ask, and the question flies to the counter; the barista hands the menu card back and it flies
 * into your hand. On the empty counter the barista is gone and you shrug. Anything with no cue is
 * already in its resting place, which is how a beat continues the last one.
 */
export function CounterScene({ spec }: { spec: Spec }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enterAt = useCueFrame(spec.enterCue);
  const askAt = useCueFrame(spec.ask.cue);
  const replyAt = useCueFrame(spec.reply?.cue);
  const cardAt = useCueFrame(spec.card?.cue);
  const silenceFrame = useCueFrame(spec.silence?.cue);
  const silenceAt = spec.silence ? silenceFrame : -1;
  const note = useCue(spec.silence?.noteCue);
  const noteAt = useCueFrame(spec.silence?.noteCue);
  const tripAt = useCueFrame(spec.tripCue);
  const tags = spec.tags ?? [];
  const tagIn = useCues(tags.map((t) => t.cue));
  const focus = useFocus([spec.ask.cue, spec.reply?.cue, ...tags.map((t) => t.cue), spec.tripCue]);
  const pop = (at: number) =>
    at < 0 ? 1 : spring({ frame: frame - at, fps, config: { damping: 11, mass: 0.7 } });

  // You: walk in while drawing on; raise a hand to ask (a dip first); take the card; shrug at silence.
  const walk = ramp(frame, enterAt, 30);
  const raise = askAt < 0 ? 0 : pop(askAt + 4) * (1 - ramp(frame, askAt + 44, 14));
  const dip =
    askAt < 0
      ? 0
      : interpolate(frame, [askAt, askAt + 4, askAt + 8], [0, 10, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
  const hasCard = spec.card !== undefined;
  const take = hasCard ? ramp(frame, cardAt, 16) : 0;
  const shrug = noteAt < 0 ? 0 : ramp(frame, noteAt, 12);
  const arm = -19 + dip - 116 * raise;
  const you: Pose = {
    ...REST,
    draw: ramp(frame, enterAt, 26),
    rightArm: take > 0 ? arm * (1 - take) - 70 * take : arm * (1 - shrug) - 50 * shrug,
    rightElbow: -25 * raise * (1 - take) - 30 * take,
    leftArm: -19 * (1 - shrug) - 50 * shrug + 2 * Math.sin(frame / 18),
    head: -6 * raise + 10 * shrug,
    eyes: blink(frame, 97, 20),
    smile: hasCard ? take : 0,
    breath: 0.012 * Math.sin(frame / 12),
  };

  // The barista reaches to hand over the reply, then settles; leaves when the counter falls silent.
  const reach =
    replyAt < 0 ? 0 : ramp(frame, replyAt, 10) * (1 - ramp(frame, after(cardAt, 30), 14));
  const gone = silenceAt < 0 ? 0 : ramp(frame, silenceAt, 22);
  const shake =
    spec.reply && !hasCard && replyAt >= 0
      ? 6 * Math.sin(Math.max(0, frame - replyAt) / 3) * (1 - ramp(frame, replyAt + 18, 6))
      : 0;
  const barista: Pose = {
    ...REST,
    draw: ramp(frame, enterAt, 26),
    rightArm: -19 - 60 * reach,
    rightElbow: -20 * reach,
    leftArm: -19 + 2 * Math.sin(frame / 21),
    head: shake,
    eyes: blink(frame, 113, 60),
    smile: 0.4,
    breath: 0.012 * Math.sin(frame / 14),
  };

  const askPop = askAt < 0 ? 1 : ramp(frame, askAt, 10);
  const ask =
    askAt < 0
      ? { ...SET.askRest, t: 1 }
      : travel(frame, askAt + 12, FLIGHT, SET.askStart, SET.askRest, 70);
  const replyIn = replyAt < 0 ? 1 : ramp(frame, replyAt, 10);
  const card =
    cardAt < 0
      ? { ...SET.cardTo, t: 1 }
      : travel(frame, cardAt + 6, FLIGHT, SET.cardFrom, SET.cardTo, 70);
  const tripOut = travel(frame, tripAt, 20, { x: 600, y: 710 }, { x: 1230, y: 710 }, 40);
  const tripBack = travel(frame, tripAt + 26, 20, { x: 1230, y: 780 }, { x: 600, y: 780 }, 40);
  // Each tag sits above its bubble: the question's at its left corner, the reply's at its right.
  const tagAt = (on: 'ask' | 'reply') =>
    on === 'ask'
      ? { left: ask.x, top: ask.y - 64 }
      : { right: 1920 - (SET.reply.x + SET.replyWidth), top: SET.reply.y - 64 };

  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: SET.ground - 2,
          height: 5,
          background: c.ink,
          opacity: ramp(frame, enterAt, 20),
        }}
      />
      <Person x={SET.baristaX} pose={barista} barista opacity={1 - gone} shiftX={gone * 260} />
      <LineCounter left={SET.counter.left} top={SET.counter.top} />
      <Person x={SET.customerX} pose={you} shiftX={(walk - 1) * 320} />

      {askPop > 0 && (
        <LineBubble
          text={spec.ask.text}
          focused={focus === 0}
          style={{
            left: ask.x,
            top: ask.y,
            opacity: askPop,
            transform: `scale(${0.88 + 0.12 * (1 - ask.t)})`,
            transformOrigin: '0 0',
          }}
        />
      )}
      {spec.reply && (
        <LineBubble
          text={spec.reply.text}
          width={SET.replyWidth}
          focused={focus === 1}
          tail="right"
          style={{ left: SET.reply.x, top: SET.reply.y, ...fadeUp(replyIn, 20) }}
        />
      )}
      {spec.card && card.t > 0 && (
        <LineCard
          title={spec.card.title}
          items={spec.card.items}
          style={{ left: card.x, top: card.y, transform: `rotate(${(1 - card.t) * -10}deg)` }}
        />
      )}

      {tags.map((t, i) => (
        <LineChip
          key={t.on}
          text={t.text}
          active={focus === 2 + i}
          style={{
            position: 'absolute',
            ...tagAt(t.on),
            fontSize: size.note,
            ...fadeUp(tagIn[i]!, 12),
          }}
        />
      ))}

      {tripAt >= 0 && tripOut.t > 0 && tripOut.t < 1 && (
        <LineEnvelope x={tripOut.x} y={tripOut.y} accent />
      )}
      {tripAt >= 0 && tripBack.t > 0 && tripBack.t < 1 && (
        <LineEnvelope x={tripBack.x} y={tripBack.y} accent={false} />
      )}

      {spec.silence && (
        <div
          style={{
            position: 'absolute',
            left: 1210,
            top: 150,
            width: 580,
            textAlign: 'center',
            ...fadeIn(note),
          }}
        >
          <div style={{ display: 'flex', gap: 22, justifyContent: 'center', marginBottom: 14 }}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                style={{ width: 24, height: 24, borderRadius: '50%', border: `5px solid ${c.ink}` }}
              />
            ))}
          </div>
          <div style={{ fontFamily: font.display, fontSize: size.heading, color: c.warn }}>
            {spec.silence.note}
          </div>
        </div>
      )}

      <Sfx at={after(askAt, 12)} sound="whoosh" />
      <Sfx at={after(askAt, 12 + FLIGHT)} sound="pop" volume={0.25} />
      <Sfx at={replyAt} sound="pop" />
      <Sfx at={after(cardAt, 6)} sound="whoosh" />
      {tags.map((t) => (
        <Sfx key={t.cue} at={useCueFrame(t.cue)} sound="chime" volume={0.22} />
      ))}
      <Sfx at={tripAt} sound="whoosh" volume={0.25} />
      <Sfx at={after(tripAt, 26)} sound="whoosh" volume={0.25} />
    </>
  );
}
