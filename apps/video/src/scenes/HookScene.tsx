import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { color, font, size } from '../theme';
import { ServerBox } from './Drawings';
import { Cursor, Envelope } from './Figures';
import { fadeIn, fadeUp, useCue, useCueFrame } from './motion';
import { Sfx, travel } from './Sfx';
import type { HookScene as Spec } from './specs';

const BROWSER = { left: 360, top: 140, width: 1200, height: 680 };
/** Where the pointer's tip lands: the lower right of the Menu button, clear of its label. */
const BUTTON = { x: 1458, y: 284 };

/**
 * The opening hook (E3). A browser fills the frame; the pointer clicks Menu and the drinks
 * arrive. Then the camera pulls back to show what the viewer never sees: the browser's message
 * travelling to the café's server program and the answer travelling back. The lesson's title
 * lands as a lower third instead of a card, so nothing stops for it.
 */
export function HookScene({ spec }: { spec: Spec }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const click = useCueFrame(spec.clickCue);
  const list = useCue(spec.listCue);
  const split = useCue(spec.splitCue, 24);
  const splitAt = useCueFrame(spec.splitCue);
  const answerAt = useCueFrame(spec.answerCue);
  const title = useCue(spec.title.cue, 18);

  // The pointer glides onto the button over the 20 frames before the click, then presses.
  const glide = interpolate(frame, [click - 22, click - 2], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const pointer = { x: 1700 + (BUTTON.x - 1700) * glide, y: 760 + (BUTTON.y - 760) * glide };
  const pressed = frame >= click && frame < click + 5;
  const ripple = spring({ frame: frame - click, fps, config: { damping: 30 } });

  // Camera: the browser shrinks to the left so the server program can appear on the right.
  const scale = interpolate(split, [0, 1], [1, 0.55]);
  const shiftX = interpolate(split, [0, 1], [0, -440]);
  const shiftY = interpolate(split, [0, 1], [0, -40]);

  const out = travel(frame, splitAt + 14, 26, { x: 880, y: 420 }, { x: 1370, y: 420 });
  const back = travel(frame, answerAt + 6, 26, { x: 1370, y: 470 }, { x: 880, y: 470 });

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
        <div
          style={{
            position: 'absolute',
            ...BROWSER,
            borderRadius: 22,
            border: `4px solid ${color.blueText}`,
            background: color.panel,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: 56,
              background: color.panelEdge,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '0 22px',
            }}
          >
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                style={{ width: 16, height: 16, borderRadius: '50%', background: color.muted }}
              />
            ))}
            <span
              style={{
                marginLeft: 24,
                padding: '6px 22px',
                borderRadius: 999,
                background: color.bg,
                fontFamily: font.mono,
                fontSize: size.chip,
                color: color.muted,
              }}
            >
              {spec.site}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '30px 50px',
            }}
          >
            <span style={{ fontFamily: font.display, fontSize: size.heading, fontWeight: 700 }}>
              ☕
            </span>
            <span
              style={{
                padding: '14px 34px',
                borderRadius: 14,
                fontFamily: font.display,
                fontSize: size.body,
                fontWeight: 700,
                background: frame >= click ? color.lime : color.panelEdge,
                color: frame >= click ? color.limeInk : color.ink,
              }}
            >
              {spec.button}
            </span>
          </div>
          <div style={{ padding: '10px 80px', display: 'flex', flexDirection: 'column', gap: 22 }}>
            {spec.items.map((item, i) => {
              const p = Math.max(0, Math.min(1, list * 3 - i * 0.6));
              return (
                <div
                  key={item}
                  style={{
                    ...fadeUp(p, 30),
                    fontFamily: font.display,
                    fontSize: size.heading,
                    display: 'flex',
                    gap: 28,
                    alignItems: 'center',
                  }}
                >
                  <span
                    style={{ width: 18, height: 18, borderRadius: '50%', background: color.lime }}
                  />
                  {item}
                </div>
              );
            })}
          </div>
        </div>
        {frame >= click && frame < click + 20 && (
          <div
            style={{
              position: 'absolute',
              left: BUTTON.x - 60 * ripple,
              top: BUTTON.y - 60 * ripple,
              width: 120 * ripple,
              height: 120 * ripple,
              borderRadius: '50%',
              border: `4px solid ${color.lime}`,
              opacity: 1 - ripple,
            }}
          />
        )}
        <div style={fadeIn(1 - split)}>
          <Cursor x={pointer.x} y={pointer.y} pressed={pressed} />
        </div>
      </div>

      <div style={{ ...fadeUp(split, 40) }}>
        <ServerBox left={1380} top={300} />
        <div
          style={{
            position: 'absolute',
            left: 1280,
            top: 580,
            width: 420,
            textAlign: 'center',
            fontFamily: font.display,
            fontSize: size.body,
            fontWeight: 700,
          }}
        >
          Server program
        </div>
      </div>
      {out.t > 0 && out.t < 1 && <Envelope x={out.x} y={out.y} tone={color.lime} />}
      {back.t > 0 && back.t < 1 && <Envelope x={back.x} y={back.y} tone={color.blueText} />}

      <div
        style={{
          position: 'absolute',
          left: 160,
          top: 740,
          maxWidth: 1300,
          borderLeft: `8px solid ${color.lime}`,
          paddingLeft: 28,
          ...fadeUp(title, 30),
        }}
      >
        <div
          style={{
            fontFamily: font.mono,
            fontSize: size.chip,
            color: color.lime,
            letterSpacing: 2,
          }}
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
          }}
        >
          {spec.title.text}
        </div>
      </div>

      <Sfx at={click} sound="click" volume={0.5} />
      <Sfx at={useCueFrame(spec.listCue)} sound="pop" />
      <Sfx at={splitAt + 14} sound="whoosh" />
      <Sfx at={answerAt + 6} sound="whoosh" />
      <Sfx at={answerAt + 32} sound="pop" />
      <Sfx at={useCueFrame(spec.title.cue)} sound="chime" volume={0.25} />
    </>
  );
}
