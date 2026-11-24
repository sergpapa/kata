import { color, font, size } from '../theme';
import { BrowserWindow } from './Drawings';
import { MessageBlock } from './MessageBlock';
import { fadeUp, useCue } from './motion';
import type { ContrastScene } from './specs';

/** A server's error response beside a browser error where no response came at all. */
export function Contrast({ spec }: { spec: ContrastScene }) {
  const none = useCue(spec.none.cue);
  const question = useCue(spec.question.cue);
  const panel = {
    position: 'absolute',
    top: 160,
    width: 760,
    height: 460,
    borderRadius: 20,
    background: color.panel,
    padding: '34px 40px',
  } as const;
  return (
    <>
      <div style={{ ...panel, left: 160, border: `3px solid ${color.blueText}` }}>
        <div
          style={{
            fontFamily: font.display,
            fontSize: size.heading - 8,
            color: color.blueText,
            marginBottom: 24,
          }}
        >
          {spec.answered.title}
        </div>
        <MessageBlock text={spec.answered.message} marks={[]} fontSize={size.chip} showBlankLine />
      </div>
      <div style={{ ...panel, left: 1000, border: `3px solid ${color.warn}`, ...fadeUp(none) }}>
        <div
          style={{
            fontFamily: font.display,
            fontSize: size.heading - 8,
            color: color.warn,
            marginBottom: 24,
          }}
        >
          {spec.none.title}
        </div>
        <BrowserWindow left={40} top={120} width={680} height={300}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 18,
              paddingTop: 34,
            }}
          >
            <div
              style={{
                width: 70,
                height: 70,
                borderRadius: '50%',
                border: `5px solid ${color.muted}`,
                display: 'grid',
                placeItems: 'center',
                fontFamily: font.display,
                fontSize: size.body,
                color: color.muted,
              }}
            >
              !
            </div>
            <div style={{ fontSize: size.body - 4, color: color.ink }}>
              {spec.none.browserError}
            </div>
            <div style={{ fontSize: size.chip, color: color.muted }}>
              shown by the browser itself
            </div>
          </div>
        </BrowserWindow>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 160,
          right: 160,
          top: 680,
          fontFamily: font.display,
          fontSize: size.body,
          lineHeight: 1.3,
          color: color.lime,
          ...fadeUp(question),
        }}
      >
        {spec.question.text}
      </div>
    </>
  );
}
