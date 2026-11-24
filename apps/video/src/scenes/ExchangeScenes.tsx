import { color, font, size } from '../theme';
import { MessageBlock } from './MessageBlock';
import { fadeIn, fadeUp, useCue } from './motion';
import type { ContrastScene, ProtocolScene, RolesScene } from './specs';
import { Arrow, Chip } from './Stage';

/** A browser window: a title bar with three dots over a body. */
function BrowserWindow({ left, top, width, height, children }: { left: number; top: number; width: number; height: number; children?: React.ReactNode }) {
  return (
    <div style={{ position: 'absolute', left, top, width, height, borderRadius: 16, border: `3px solid ${color.blueText}`, background: color.panel, overflow: 'hidden' }}>
      <div style={{ height: 34, background: color.panelEdge, display: 'flex', gap: 10, alignItems: 'center', paddingLeft: 16 }}>
        {[0, 1, 2].map((i) => (
          <span key={i} style={{ width: 12, height: 12, borderRadius: '50%', background: color.muted }} />
        ))}
      </div>
      <div style={{ padding: '14px 20px' }}>{children}</div>
    </div>
  );
}

/** A server program: a stack of rack units with code braces on the front. */
function ServerBox({ left, top }: { left: number; top: number }) {
  return (
    <div style={{ position: 'absolute', left, top, width: 220, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ height: 76, borderRadius: 12, background: color.panel, border: `3px solid ${color.lime}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 22px', fontFamily: font.mono, fontSize: size.note, color: color.lime }}>
          <span>{'{ }'}</span>
          <span style={{ width: 14, height: 14, borderRadius: '50%', background: color.lime }} />
        </div>
      ))}
    </div>
  );
}

function Caption({ x, top, children, width = 420 }: { x: number; top: number; width?: number; children: React.ReactNode }) {
  return <div style={{ position: 'absolute', left: x - width / 2, top, width, textAlign: 'center' }}>{children}</div>;
}

/** You, your browser (client) and the café's server program, with messages passing between. */
export function Roles({ spec }: { spec: RolesScene }) {
  const click = useCue(spec.onYourBehalf?.cue);
  const request = useCue(spec.request.cue);
  const response = useCue(spec.response.cue);
  const roles = useCue(spec.roles.cue);
  const note = useCue(spec.serverNote?.cue);
  const [you, browser, server] = spec.actors;
  const label = { fontFamily: font.display, fontSize: size.body, fontWeight: 700 } as const;
  return (
    <>
      <div style={{ position: 'absolute', left: 240, top: 360, width: 120, height: 120, borderRadius: '50%', background: color.blue }} />
      <div style={{ position: 'absolute', left: 200, top: 490, width: 200, height: 130, borderRadius: '100px 100px 20px 20px', background: color.blue }} />
      <Caption x={300} top={660}><div style={label}>{you.label}</div></Caption>

      <BrowserWindow left={810} top={380} width={300} height={220}>
        <div style={{ fontFamily: font.display, fontSize: size.note, color: color.muted }}>cafe.example</div>
      </BrowserWindow>
      <Caption x={960} top={660}><div style={label}>{browser.label}</div></Caption>

      <ServerBox left={1510} top={370} />
      <Caption x={1620} top={660} width={460}><div style={label}>{server.label}</div></Caption>

      {spec.onYourBehalf && (
        <>
          <Arrow from={420} to={790} y={500} progress={click} stroke={color.muted} />
          <Caption x={605} top={420} width={360}><span style={{ ...fadeIn(click), fontSize: size.note, color: color.muted }}>{spec.onYourBehalf.text}</span></Caption>
        </>
      )}
      <Arrow from={1130} to={1490} y={440} progress={request} stroke={color.lime} />
      <Chip text={spec.request.text} active style={{ position: 'absolute', left: 1220, top: 372, ...fadeIn(request) }} />
      <Arrow from={1490} to={1130} y={560} progress={response} stroke={color.blueText} />
      <Chip text={spec.response.text} active={false} style={{ position: 'absolute', left: 1205, top: 580, ...fadeIn(response) }} />

      <Caption x={960} top={730}><Chip text={browser.role ?? ''} active style={fadeUp(roles, 12)} /></Caption>
      <Caption x={1620} top={730}><Chip text={server.role ?? ''} active style={fadeUp(roles, 12)} /></Caption>
      {spec.serverNote && (
        <Caption x={1620} top={800} width={500}>
          <span style={{ ...fadeIn(note), fontSize: size.note, color: color.muted }}>{spec.serverNote.text}</span>
        </Caption>
      )}
    </>
  );
}

/** Free-form asks confuse the server; one agreed message format does not. */
export function Protocol({ spec }: { spec: ProtocolScene }) {
  const asks = useCue(spec.asks.cue);
  const confused = useCue(spec.confused.cue);
  const agreed = useCue(spec.agreed.cue, 24);
  const name = useCue(spec.name?.cue);
  const tops = [160, 370, 580];
  return (
    <>
      {spec.asks.texts.map((text, i) => (
        <div key={text} style={fadeUp(asks)}>
          <BrowserWindow left={140} top={tops[i]!} width={520} height={190}>
            <div style={{ position: 'relative', height: 120 }}>
              <div style={{ position: 'absolute', inset: 0, fontFamily: font.display, fontSize: size.body, color: color.warn, display: 'flex', alignItems: 'center', ...fadeIn(1 - agreed) }}>
                “{text}”
              </div>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', ...fadeIn(agreed) }}>
                <MessageBlock text={spec.agreed.message} marks={[]} fontSize={size.chip} />
              </div>
            </div>
          </BrowserWindow>
          <Arrow from={680} to={1330} y={tops[i]! + 110} progress={asks} stroke={agreed > 0.5 ? color.lime : color.muted} dashed={agreed <= 0.5} />
        </div>
      ))}
      <ServerBox left={1380} top={360} />
      <div style={{ position: 'absolute', left: 1640, top: 360, fontFamily: font.display, fontSize: 160, fontWeight: 700, color: color.warn, ...fadeIn(confused * (1 - agreed)) }}>?</div>
      <div style={{ position: 'absolute', left: 1640, top: 380, fontFamily: font.display, fontSize: 140, fontWeight: 700, color: color.lime, ...fadeIn(agreed) }}>✓</div>
      {spec.name && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 846, textAlign: 'center' }}>
          <Chip text={spec.name.text} active style={{ fontSize: size.note, ...fadeUp(name, 12) }} />
        </div>
      )}
    </>
  );
}

/** A server's error response beside a browser error where no response came at all. */
export function Contrast({ spec }: { spec: ContrastScene }) {
  const none = useCue(spec.none.cue);
  const question = useCue(spec.question.cue);
  const panel = { position: 'absolute', top: 150, width: 820, height: 500, borderRadius: 20, background: color.panel, padding: '34px 40px' } as const;
  return (
    <>
      <div style={{ ...panel, left: 100, border: `3px solid ${color.lime}` }}>
        <div style={{ fontFamily: font.display, fontSize: size.heading - 16, color: color.lime, marginBottom: 24 }}>{spec.answered.title}</div>
        <MessageBlock text={spec.answered.message} marks={[]} fontSize={size.chip + 2} showBlankLine />
      </div>
      <div style={{ ...panel, left: 1000, border: `3px solid ${color.warn}`, ...fadeUp(none) }}>
        <div style={{ fontFamily: font.display, fontSize: size.heading - 16, color: color.warn, marginBottom: 24 }}>{spec.none.title}</div>
        <BrowserWindow left={40} top={120} width={740} height={320}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, paddingTop: 40 }}>
            <div style={{ width: 70, height: 70, borderRadius: '50%', border: `5px solid ${color.muted}`, display: 'grid', placeItems: 'center', fontFamily: font.display, fontSize: size.body, color: color.muted }}>!</div>
            <div style={{ fontSize: size.body, color: color.ink }}>{spec.none.browserError}</div>
            <div style={{ fontSize: size.chip, color: color.muted }}>shown by the browser itself</div>
          </div>
        </BrowserWindow>
      </div>
      <div style={{ position: 'absolute', left: 100, right: 100, top: 710, textAlign: 'center', fontFamily: font.display, fontSize: size.body + 4, color: color.lime, ...fadeUp(question) }}>
        {spec.question.text}
      </div>
    </>
  );
}
