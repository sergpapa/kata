import { interpolate, useCurrentFrame } from 'remotion';
import { REST } from '../style/LineCharacter';
import { LineBrowser, LineCounter, LineServer } from '../style/LineProps';
import { LineBubble, LineCard, LineChip, LinePanel } from '../style/LineText';
import { font, paperColor as c, size } from '../theme';
import { Person, SET } from './CounterScene';
import { Slanted } from './Drawings';
import { fadeUp, useCue, useCueFrame, useFocus } from './motion';
import { Sfx } from './Sfx';
import type { MorphScene as Spec } from './specs';

const REQUEST = { left: 620, top: 190 };
const RESPONSE = { left: 620, top: 470 };

/** A crossfade from one thing to another in the same place: the heart of the morph. */
const from = (p: number) => ({ opacity: 1 - p });
const to = (p: number) => ({ opacity: p });

/**
 * The bridge from the analogy to the protocol (E4), in line art. The café from the last beat is
 * still on screen; then you become a browser and the counter a server program. The question turns
 * into the lesson's `GET /menu` request and the menu card into its `200 OK` response, each in its
 * own place, so the viewer sees they are the same two messages in a stricter form.
 */
export function MorphScene({ spec }: { spec: Spec }) {
  const frame = useCurrentFrame();
  const web = useCue(spec.webCue, 30);
  const req = useCue(spec.request.cue, 24);
  const res = useCue(spec.response.cue, 24);
  const summary = useCue(spec.summary.cue);
  const focus = useFocus([spec.request.cue, spec.response.cue]);
  const requestAt = useCueFrame(spec.request.cue);
  const send = interpolate(frame, [requestAt + 10, requestAt + 30], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const holding = { ...REST, rightArm: -70, rightElbow: -30, smile: 1 };

  return (
    <>
      <div style={from(web)}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: SET.ground - 2,
            height: 5,
            background: c.ink,
          }}
        />
        <Person x={SET.baristaX} pose={{ ...REST, smile: 0.4 }} barista />
        <LineCounter left={SET.counter.left} top={SET.counter.top} />
        <Person x={SET.customerX} pose={holding} />
      </div>
      <div style={to(web)}>
        <LineBrowser site="cafe.example" style={{ left: 90, top: 430, width: 460, height: 290 }} />
        <div
          style={{
            position: 'absolute',
            left: 90,
            top: 740,
            width: 460,
            textAlign: 'center',
            fontFamily: font.display,
            fontSize: size.body,
            fontWeight: 700,
            color: c.ink,
          }}
        >
          Browser
        </div>
        <LineServer left={1480} top={430} />
        <div
          style={{
            position: 'absolute',
            left: 1370,
            top: 740,
            width: 450,
            textAlign: 'center',
            fontFamily: font.display,
            fontSize: size.body,
            fontWeight: 700,
            color: c.ink,
          }}
        >
          Server program
        </div>
      </div>

      <LineBubble
        text={spec.request.ask}
        focused={false}
        style={{
          left: SET.askRest.x,
          top: SET.askRest.y,
          transform: 'scale(0.88)',
          transformOrigin: '0 0',
          ...from(req),
        }}
      />
      <LinePanel
        label="request"
        message={spec.request.message}
        fontSize={size.code - 16}
        focused={focus === 0}
        style={{ ...REQUEST, ...to(req) }}
      />
      <Slanted
        x1={1230}
        y1={320}
        x2={1470}
        y2={470}
        progress={send}
        stroke={c.ink}
        dashed={false}
      />

      <LineCard
        title={spec.response.title}
        items={spec.response.items}
        style={{ left: SET.cardTo.x, top: SET.cardTo.y, ...from(res) }}
      />
      <LinePanel
        label="response"
        message={spec.response.message}
        fontSize={size.chip - 2}
        focused={focus === 1}
        style={{ ...RESPONSE, ...to(res) }}
      />
      <Slanted x1={605} y1={660} x2={540} y2={600} progress={res} stroke={c.ink} dashed={false} />

      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 112,
          textAlign: 'center',
          ...fadeUp(summary, 16),
        }}
      >
        <LineChip text={spec.summary.text} active style={{ fontSize: size.note }} />
      </div>

      <Sfx at={useCueFrame(spec.webCue)} sound="whoosh" volume={0.3} />
      <Sfx at={requestAt} sound="pop" />
      <Sfx at={requestAt + 10} sound="whoosh" />
      <Sfx at={useCueFrame(spec.response.cue)} sound="pop" />
      <Sfx at={useCueFrame(spec.summary.cue)} sound="chime" volume={0.25} />
    </>
  );
}
