import { color, font, size } from '../theme';
import { MessageBlock } from './MessageBlock';
import { fadeIn, fadeUp, useCue, useFocus } from './motion';
import type { ProtocolScene, RolesScene } from './specs';
import { BrowserWindow, Caption, ServerBox, Slanted } from './Drawings';
import { Arrow, Chip } from './Stage';

const YOU_X = 320;
const BROWSER_X = 940;
const SERVER_X = 1540;

/** You, your browser (client) and the café's server program, with messages passing between. */
export function Roles({ spec }: { spec: RolesScene }) {
  const click = useCue(spec.onYourBehalf?.cue);
  const request = useCue(spec.request.cue);
  const response = useCue(spec.response.cue);
  const roles = useCue(spec.roles.cue);
  const note = useCue(spec.serverNote?.cue);
  const focus = useFocus([
    spec.onYourBehalf?.cue,
    spec.request.cue,
    spec.response.cue,
    spec.roles.cue,
    spec.serverNote?.cue,
  ]);
  const [you, browser, server] = spec.actors;
  const label = { fontFamily: font.display, fontSize: size.body, fontWeight: 700 } as const;
  const tone = (i: number) => (focus === i ? color.lime : color.blueText);
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: YOU_X - 60,
          top: 360,
          width: 120,
          height: 120,
          borderRadius: '50%',
          background: color.blue,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: YOU_X - 100,
          top: 490,
          width: 200,
          height: 130,
          borderRadius: '100px 100px 20px 20px',
          background: color.blue,
        }}
      />
      <Caption x={YOU_X} top={650}>
        <div style={label}>{you.label}</div>
      </Caption>

      <BrowserWindow left={BROWSER_X - 150} top={380} width={300} height={220}>
        <div style={{ fontFamily: font.display, fontSize: size.chip, color: color.muted }}>
          cafe.example
        </div>
      </BrowserWindow>
      <Caption x={BROWSER_X} top={650}>
        <div style={label}>{browser.label}</div>
      </Caption>

      <ServerBox left={SERVER_X - 110} top={370} />
      <Caption x={SERVER_X} top={650} width={480}>
        <div style={label}>{server.label}</div>
      </Caption>

      {spec.onYourBehalf && (
        <>
          <Arrow
            from={YOU_X + 120}
            to={BROWSER_X - 170}
            y={500}
            progress={click}
            stroke={tone(0)}
          />
          <Caption x={(YOU_X + BROWSER_X) / 2} top={410} width={400}>
            <span style={{ ...fadeIn(click), fontSize: size.note, color: tone(0) }}>
              {spec.onYourBehalf.text}
            </span>
          </Caption>
        </>
      )}
      <Arrow
        from={BROWSER_X + 170}
        to={SERVER_X - 130}
        y={440}
        progress={request}
        stroke={tone(1)}
      />
      <Caption x={(BROWSER_X + SERVER_X) / 2} top={366} width={300}>
        <Chip text={spec.request.text} active={focus === 1} style={fadeIn(request)} />
      </Caption>
      <Arrow
        from={SERVER_X - 130}
        to={BROWSER_X + 170}
        y={560}
        progress={response}
        stroke={tone(2)}
      />
      <Caption x={(BROWSER_X + SERVER_X) / 2} top={580} width={300}>
        <Chip text={spec.response.text} active={focus === 2} style={fadeIn(response)} />
      </Caption>

      <Caption x={BROWSER_X} top={720}>
        <Chip text={browser.role ?? ''} active={focus === 3} style={fadeUp(roles, 12)} />
      </Caption>
      <Caption x={SERVER_X} top={720}>
        <Chip text={server.role ?? ''} active={focus === 3} style={fadeUp(roles, 12)} />
      </Caption>
      {spec.serverNote && (
        <Caption x={SERVER_X} top={800} width={520}>
          <span
            style={{
              ...fadeIn(note),
              fontSize: size.note,
              color: focus === 4 ? color.lime : color.muted,
            }}
          >
            {spec.serverNote.text}
          </span>
        </Caption>
      )}
    </>
  );
}

const CARD_TOPS = [160, 380, 600];
const SERVER_TOP = 360;

/** Free-form asks confuse the server; one agreed message format does not. Up to three asks. */
export function Protocol({ spec }: { spec: ProtocolScene }) {
  if (spec.asks.texts.length > CARD_TOPS.length) {
    throw new Error(
      `The protocol scene draws at most ${CARD_TOPS.length} asks; got ${spec.asks.texts.length}.`,
    );
  }
  const asks = useCue(spec.asks.cue);
  const confused = useCue(spec.confused.cue);
  const agreed = useCue(spec.agreed.cue, 24);
  const name = useCue(spec.name?.cue);
  const focus = useFocus([spec.asks.cue, spec.confused.cue, spec.agreed.cue, spec.name?.cue]);
  return (
    <>
      {spec.asks.texts.map((text, i) => (
        <div key={i} style={fadeUp(asks)}>
          <BrowserWindow left={160} top={CARD_TOPS[i]!} width={560} height={200}>
            <div style={{ position: 'relative', height: 130 }}>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  fontFamily: font.display,
                  fontSize: size.body,
                  color: color.warn,
                  display: 'flex',
                  alignItems: 'center',
                  ...fadeIn(1 - agreed),
                }}
              >
                “{text}”
              </div>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  ...fadeIn(agreed),
                }}
              >
                <MessageBlock text={spec.agreed.message} marks={[]} fontSize={size.chip} />
              </div>
            </div>
          </BrowserWindow>
          <Slanted
            x1={740}
            y1={CARD_TOPS[i]! + 110}
            x2={1350}
            y2={SERVER_TOP + 38 + i * 86}
            progress={asks}
            stroke={agreed > 0.5 ? (focus === 2 ? color.lime : color.blueText) : color.muted}
            dashed={agreed <= 0.5}
          />
        </div>
      ))}
      <ServerBox left={1380} top={SERVER_TOP} />
      <div
        style={{
          position: 'absolute',
          left: 1640,
          top: 330,
          fontFamily: font.display,
          fontSize: size.title * 1.8,
          fontWeight: 700,
          color: color.warn,
          ...fadeIn(confused * (1 - agreed)),
        }}
      >
        ?
      </div>
      <div
        style={{
          position: 'absolute',
          left: 1640,
          top: 350,
          fontFamily: font.display,
          fontSize: size.title * 1.6,
          fontWeight: 700,
          color: color.lime,
          ...fadeIn(agreed),
        }}
      >
        ✓
      </div>
      {spec.name && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 816, textAlign: 'center' }}>
          <Chip
            text={spec.name.text}
            active={focus === 3}
            style={{ fontSize: size.body, ...fadeUp(name, 12) }}
          />
        </div>
      )}
    </>
  );
}
