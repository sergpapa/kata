import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { LineBrowser, LineCursor, LineEnvelope, LineServer } from '../style/LineProps';
import { font, paperColor as c, size } from '../theme';
import { fadeIn, fadeUp, useCue, useCueFrame } from './motion';
import { Sfx, travel } from './Sfx';
import type { HookScene as Spec } from './specs';

const BROWSER = { left: 360, top: 130, width: 1200, height: 690 };
/** Where the pointer's tip lands: the lower right of the Menu button, clear of its label. */
const BUTTON = { x: 1462, y: 288 };

/** A line-drawn cup, the café's logo on its own site. */
function Cup() {
  return (
    <svg viewBox="0 0 90 70" width={90} height={70}>
      <path
        d="M8 14 h56 v22 a28 28 0 0 1 -56 0z"
        fill={c.card}
        stroke={c.ink}
        strokeWidth={5}
        strokeLinejoin="round"
      />
      <path d="M64 22 a12 12 0 0 1 0 24" fill="none" stroke={c.ink} strokeWidth={5} />
      <path
        d="M24 4 q6 4 0 8 M40 4 q6 4 0 8"
        fill="none"
        stroke={c.ink}
        strokeWidth={4}
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * The opening hook (E3), on paper. A browser fills the frame; the pointer clicks Menu and the
 * drinks arrive. The camera pulls back to show what the viewer never sees: the browser's message
 * travelling to the café's server program and the answer travelling back. The lesson's title
 * lands as a lower third instead of a card, so nothing stops for it.
 */
export function HookScene({ spec }: { spec: Spec }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const click = useCueFrame(spec.clickCue);
  const listAt = useCueFrame(spec.listCue);
  const list = useCue(spec.listCue);
  const split = useCue(spec.splitCue, 24);
  const splitAt = useCueFrame(spec.splitCue);
  const sendAt = useCueFrame(spec.sendCue);
  const answerAt = useCueFrame(spec.answerCue);
  const titleAt = useCueFrame(spec.title.cue);
  const title = useCue(spec.title.cue, 18);

  const glide = interpolate(frame, [click - 22, click - 2], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const pointer = { x: 1700 + (BUTTON.x - 1700) * glide, y: 760 + (BUTTON.y - 760) * glide };
  const pressed = frame >= click && frame < click + 5;
  const ripple = spring({ frame: frame - click, fps, config: { damping: 30 } });

  const scale = interpolate(split, [0, 1], [1, 0.55]);
  const shiftX = interpolate(split, [0, 1], [0, -440]);
  const shiftY = interpolate(split, [0, 1], [0, -40]);

  const out = travel(frame, sendAt + 2, 26, { x: 880, y: 400 }, { x: 1380, y: 400 });
  const back = travel(frame, answerAt + 2, 26, { x: 1380, y: 470 }, { x: 880, y: 470 });

  return (
    <>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `translate(${shiftX}px, ${shiftY}px) scale(${scale})`,
          transformOrigin: '50% 50%',
        }}
      >
        <LineBrowser site={spec.site} style={BROWSER}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '26px 50px',
            }}
          >
            <Cup />
            <span
              style={{
                padding: '12px 34px',
                borderRadius: 14,
                border: `5px solid ${c.ink}`,
                fontFamily: font.display,
                fontSize: size.body,
                fontWeight: 700,
                color: c.ink,
                background: frame >= click ? c.accent : c.card,
              }}
            >
              {spec.button}
            </span>
          </div>
          <div style={{ padding: '6px 80px', display: 'flex', flexDirection: 'column', gap: 20 }}>
            {spec.items.map((item, i) => {
              const p = Math.max(0, Math.min(1, list * 3 - i * 0.6));
              return (
                <div
                  key={item}
                  style={{
                    ...fadeUp(p, 30),
                    fontFamily: font.display,
                    fontSize: size.heading,
                    color: c.ink,
                    display: 'flex',
                    gap: 28,
                    alignItems: 'center',
                  }}
                >
                  <span
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      background: c.accent,
                      border: `4px solid ${c.ink}`,
                    }}
                  />
                  {item}
                </div>
              );
            })}
          </div>
        </LineBrowser>
        {frame >= click && frame < click + 20 && (
          <div
            style={{
              position: 'absolute',
              left: BUTTON.x - 60 * ripple,
              top: BUTTON.y - 60 * ripple,
              width: 120 * ripple,
              height: 120 * ripple,
              borderRadius: '50%',
              border: `5px solid ${c.ink}`,
              opacity: 1 - ripple,
            }}
          />
        )}
        <div style={fadeIn(1 - split)}>
          <LineCursor x={pointer.x} y={pointer.y} pressed={pressed} />
        </div>
      </div>

      <div style={fadeUp(split, 40)}>
        <LineServer left={1385} top={285} />
        <div
          style={{
            position: 'absolute',
            left: 1280,
            top: 580,
            width: 440,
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
      {out.t > 0 && out.t < 1 && <LineEnvelope x={out.x} y={out.y} accent />}
      {back.t > 0 && back.t < 1 && <LineEnvelope x={back.x} y={back.y} accent={false} />}

      <div
        style={{
          position: 'absolute',
          left: 160,
          top: 730,
          maxWidth: 1300,
          borderLeft: `10px solid ${c.accent}`,
          paddingLeft: 28,
          ...fadeUp(title, 30),
        }}
      >
        <div
          style={{ fontFamily: font.mono, fontSize: size.chip, color: c.soft, letterSpacing: 2 }}
        >
          {spec.title.eyebrow.toUpperCase()}
        </div>
        <div
          style={{
            fontFamily: font.display,
            fontSize: size.heading,
            fontWeight: 700,
            lineHeight: 1.15,
            marginTop: 8,
            color: c.ink,
          }}
        >
          {spec.title.text}
        </div>
      </div>

      <Sfx at={click} sound="click" volume={0.5} />
      <Sfx at={listAt} sound="pop" />
      <Sfx at={sendAt + 2} sound="whoosh" />
      <Sfx at={sendAt + 28} sound="pop" volume={0.25} />
      <Sfx at={answerAt + 2} sound="whoosh" />
      <Sfx at={answerAt + 28} sound="pop" />
      <Sfx at={titleAt} sound="chime" volume={0.25} />
    </>
  );
}
