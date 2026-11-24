import { color, font, size } from '../theme';
import { fadeUp, useCue, useCues } from './motion';
import type { EndScene, PointsScene, QuestionScene, TitleScene } from './specs';
import { Chip } from './Stage';

const column = {
  position: 'absolute',
  left: 160,
  right: 160,
  top: 150,
  bottom: 170,
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
} as const;

/** The opening card: course and lesson eyebrow over the lesson's title. */
export function Title({ spec }: { spec: TitleScene }) {
  const enter = useCue(undefined);
  return (
    <div style={{ ...column, ...fadeUp(enter) }}>
      <div
        style={{ fontFamily: font.mono, fontSize: size.chip, color: color.lime, letterSpacing: 2 }}
      >
        {spec.eyebrow.toUpperCase()}
      </div>
      <div
        style={{
          fontFamily: font.display,
          fontSize: size.title,
          fontWeight: 700,
          lineHeight: 1.1,
          marginTop: 28,
          maxWidth: 1400,
        }}
      >
        {spec.title}
      </div>
      <div
        style={{ width: 220, height: 8, borderRadius: 4, background: color.lime, marginTop: 44 }}
      />
    </div>
  );
}

/** A pause-and-explain card; the answer appears on its cue, after the learner's pause. */
export function Question({ spec }: { spec: QuestionScene }) {
  const answer = useCue(spec.answer?.cue);
  return (
    <div style={column}>
      <Chip text={spec.eyebrow} active style={{ alignSelf: 'flex-start', fontSize: size.note }} />
      <div
        style={{
          fontFamily: font.display,
          fontSize: size.heading,
          lineHeight: 1.25,
          marginTop: 36,
          maxWidth: 1400,
          textWrap: 'balance',
        }}
      >
        {spec.question}
      </div>
      {spec.answer && (
        <div
          style={{
            ...fadeUp(answer),
            marginTop: 64,
            padding: '28px 36px',
            borderLeft: `8px solid ${color.lime}`,
            background: color.panel,
            borderRadius: 12,
            fontSize: size.body,
            lineHeight: 1.4,
            maxWidth: 1500,
          }}
        >
          {spec.answer.text}
        </div>
      )}
    </div>
  );
}

function Numbered({ n, text, progress }: { n: number; text: string; progress: number }) {
  return (
    <div style={{ display: 'flex', gap: 28, alignItems: 'center', ...fadeUp(progress) }}>
      <div
        style={{
          flex: '0 0 72px',
          height: 72,
          borderRadius: '50%',
          background: color.lime,
          color: color.limeInk,
          fontFamily: font.display,
          fontSize: size.note,
          fontWeight: 700,
          display: 'grid',
          placeItems: 'center',
        }}
      >
        {n}
      </div>
      <div style={{ fontSize: size.body, lineHeight: 1.35 }}>{text}</div>
    </div>
  );
}

/** A titled, numbered list revealed one point per cue. */
export function Points({ spec }: { spec: PointsScene }) {
  const progress = useCues(spec.points.map((p) => p.cue));
  return (
    <div style={column}>
      <div
        style={{ fontFamily: font.mono, fontSize: size.chip, color: color.lime, letterSpacing: 2 }}
      >
        {spec.eyebrow.toUpperCase()}
      </div>
      <div
        style={{
          fontFamily: font.display,
          fontSize: size.heading,
          fontWeight: 700,
          margin: '20px 0 56px',
        }}
      >
        {spec.title}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 40 }}>
        {spec.points.map((p, i) => (
          <Numbered key={p.cue} n={i + 1} text={p.text} progress={progress[i]!} />
        ))}
      </div>
    </div>
  );
}

/** The closing card: where to practise, then the questions to answer without looking. */
export function End({ spec }: { spec: EndScene }) {
  const questions = useCue(spec.questionsCue);
  return (
    <div style={column}>
      <div style={{ fontFamily: font.display, fontSize: size.title, fontWeight: 700 }}>
        {spec.title}
      </div>
      <Chip
        text={spec.practice}
        active
        style={{ alignSelf: 'flex-start', fontSize: size.note, marginTop: 24 }}
      />
      <div
        style={{
          ...fadeUp(questions),
          marginTop: 56,
          display: 'flex',
          flexDirection: 'column',
          gap: 26,
        }}
      >
        {spec.questions.map((q, i) => (
          <div
            key={q}
            style={{ display: 'flex', gap: 24, fontSize: size.body - 4, lineHeight: 1.3 }}
          >
            <span style={{ fontFamily: font.mono, color: color.lime }}>{i + 1}.</span>
            <span style={{ textWrap: 'balance' }}>{q}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
