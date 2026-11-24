import { interpolate, useCurrentFrame } from 'remotion';
import { color, font, size } from '../theme';
import { CounterBubble, MenuCard, SET } from './CounterScene';
import { BrowserWindow, ServerBox, Slanted } from './Drawings';
import { Barista, Counter, Customer } from './Figures';
import { MessageBlock } from './MessageBlock';
import { fadeIn, fadeUp, useCue, useCueFrame, useFocus } from './motion';
import { Sfx } from './Sfx';
import type { MorphScene as Spec } from './specs';
import { Chip } from './Stage';

const REQUEST = { left: 620, top: 210 };
const RESPONSE = { left: 620, top: 480 };

/** A crossfade from one thing to another in the same place: the heart of the morph. */
function mix(p: number) {
  return { from: { opacity: 1 - p }, to: { opacity: p } };
}

/**
 * The bridge from the analogy to the protocol (E4). The café set from the last beat is still on
 * screen; then you become a browser and the counter a server program. The question turns into the
 * lesson's `GET /menu` request and the menu card into its `200 OK` response, each in place, so the
 * viewer sees that they are the same two messages in a stricter form.
 */
export function MorphScene({ spec }: { spec: Spec }) {
  const frame = useCurrentFrame();
  const web = mix(useCue(spec.webCue, 30));
  const req = useCue(spec.request.cue, 24);
  const res = useCue(spec.response.cue, 24);
  const summary = useCue(spec.summary.cue);
  const focus = useFocus([spec.request.cue, spec.response.cue]);
  const requestAt = useCueFrame(spec.request.cue);
  const travel = interpolate(frame, [requestAt + 10, requestAt + 30], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <>
      <div style={web.from}>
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
        <Customer style={SET.customer} />
        <Barista style={SET.barista} />
        <Counter style={SET.counter} />
      </div>
      <div style={web.to}>
        <BrowserWindow left={120} top={430} width={380} height={280}>
          <div style={{ fontFamily: font.mono, fontSize: size.chip, color: color.muted }}>
            cafe.example
          </div>
        </BrowserWindow>
        <div
          style={{
            position: 'absolute',
            left: 120,
            top: 730,
            width: 380,
            textAlign: 'center',
            fontFamily: font.display,
            fontSize: size.body,
            fontWeight: 700,
          }}
        >
          Browser
        </div>
        <ServerBox left={1480} top={430} />
        <div
          style={{
            position: 'absolute',
            left: 1360,
            top: 730,
            width: 460,
            textAlign: 'center',
            fontFamily: font.display,
            fontSize: size.body,
            fontWeight: 700,
          }}
        >
          Server program
        </div>
      </div>

      <CounterBubble
        text={spec.request.ask}
        x={SET.askRest.x}
        y={SET.askRest.y}
        scale={0.85}
        focused={false}
        style={mix(req).from}
      />
      <div style={{ position: 'absolute', ...REQUEST, ...mix(req).to }}>
        <Panel focused={focus === 0} label="request">
          <MessageBlock text={spec.request.message} marks={[]} fontSize={size.code - 16} />
        </Panel>
      </div>
      <Slanted
        x1={1230}
        y1={330}
        x2={1460}
        y2={470}
        progress={travel}
        stroke={focus === 0 ? color.lime : color.blueText}
        dashed={false}
      />

      <MenuCard
        title={spec.response.title}
        items={spec.response.items}
        x={SET.cardTo.x}
        y={SET.cardTo.y}
        style={mix(res).from}
      />
      <div style={{ position: 'absolute', ...RESPONSE, ...mix(res).to }}>
        <Panel focused={focus === 1} label="response">
          <MessageBlock
            text={spec.response.message}
            marks={[]}
            fontSize={size.chip - 2}
            showBlankLine
          />
        </Panel>
      </div>
      <Slanted
        x1={605}
        y1={680}
        x2={520}
        y2={600}
        progress={res}
        stroke={focus === 1 ? color.lime : color.blueText}
        dashed={false}
      />

      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 128,
          textAlign: 'center',
          ...fadeUp(summary, 16),
        }}
      >
        <Chip text={spec.summary.text} active style={{ fontSize: size.note }} />
      </div>

      <Sfx at={useCueFrame(spec.webCue)} sound="whoosh" volume={0.3} />
      <Sfx at={requestAt} sound="pop" />
      <Sfx at={requestAt + 10} sound="whoosh" />
      <Sfx at={useCueFrame(spec.response.cue)} sound="pop" />
      <Sfx at={useCueFrame(spec.summary.cue)} sound="chime" volume={0.25} />
    </>
  );
}

function Panel({
  focused,
  label,
  children,
}: {
  focused: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        background: color.panel,
        border: `4px solid ${focused ? color.lime : color.blueText}`,
        borderRadius: 18,
        padding: '16px 30px 20px',
      }}
    >
      <div
        style={{
          fontFamily: font.mono,
          fontSize: size.chip,
          color: focused ? color.lime : color.blueText,
          marginBottom: 4,
          ...fadeIn(1),
        }}
      >
        {label.toUpperCase()}
      </div>
      {children}
    </div>
  );
}
