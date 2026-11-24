/**
 * What each scene kind takes from the script. Every property named `cue` names the line whose
 * first frame starts that part of the animation; the script test checks each one exists, so a
 * typo fails a test instead of leaving an element that never appears.
 */

/** A part of a message to point at: the first occurrence of `match`, captioned with `label`. */
export interface Highlight {
  cue: string;
  match: string;
  label: string;
}

export interface TitleScene {
  kind: 'title';
  eyebrow: string;
  title: string;
}

/** The café counter. `reply` is spoken by the counter; `card` is what is handed over. */
export interface CafeScene {
  kind: 'cafe';
  ask: { text: string; cue?: string };
  reply?: { text: string; cue?: string };
  card?: { title: string; items: string[]; cue?: string };
  /** Name tags pinned to the question and the reply, e.g. "Request" and "Response". */
  tags?: { on: 'ask' | 'reply'; text: string; cue: string }[];
  /** The counter empties and the reply never comes. */
  silence?: { cue: string; note: string };
}

/** A question card with an optional answer revealed after the learner's pause. */
export interface QuestionScene {
  kind: 'question';
  eyebrow: string;
  question: string;
  answer?: { text: string; cue: string };
}

export interface Actor {
  id: string;
  label: string;
  /** The job named under the actor once `roles` is cued, e.g. "client". */
  role?: string;
}

/** You, the browser and the server program, with the request and response travelling between. */
export interface RolesScene {
  kind: 'roles';
  actors: [Actor, Actor, Actor];
  request: { text: string; cue: string };
  response: { text: string; cue: string };
  roles: { cue: string };
  /** A note pinned under the server, e.g. "software, following code". */
  serverNote?: { text: string; cue: string };
  /** Highlights the hand-off from you to the browser. */
  onYourBehalf?: { text: string; cue: string };
}

/** Free-form asks reaching a server that cannot read them, then one agreed message. */
export interface ProtocolScene {
  kind: 'protocol';
  asks: { texts: string[]; cue: string };
  confused: { cue: string };
  agreed: { message: string; cue: string };
  name?: { text: string; cue: string };
}

/** One HTTP message, revealed and then annotated part by part. */
export interface MessageScene {
  kind: 'message';
  direction: 'request' | 'response';
  /** Shown above the message, with its own highlights (e.g. the URL's host and path). */
  url?: { text: string; cue: string; highlights: Highlight[] };
  message: string;
  messageCue: string;
  highlights: Highlight[];
  /** The message rewritten in place, e.g. the path changed to `/opening-hours`. */
  next?: { message: string; cue: string; label: string };
  /** A one-line summary shown under the message. */
  summary?: { text: string; cue: string };
}

/** A server's error response beside the browser's own error when nothing came back. */
export interface ContrastScene {
  kind: 'contrast';
  answered: { title: string; message: string };
  none: { title: string; browserError: string; cue: string };
  question: { text: string; cue: string };
}

export interface SequenceStep {
  from: string;
  to: string;
  say: string;
  reply?: boolean;
  cue: string;
}

/** The lesson's sequence diagram, drawn step by step. */
export interface SequenceScene {
  kind: 'sequence';
  participants: { id: string; label: string }[];
  steps: SequenceStep[];
  aside?: { text: string; cue: string };
}

/** A titled list revealed one point at a time. */
export interface PointsScene {
  kind: 'points';
  eyebrow: string;
  title: string;
  points: { text: string; cue: string }[];
}

/** The closing card: where to practise and the questions to answer without looking. */
export interface EndScene {
  kind: 'end';
  title: string;
  practice: string;
  questions: string[];
  questionsCue: string;
}

/**
 * The opening hook (slice 1b): a browser on the café's site, a click on its menu button, the drinks
 * arriving, then the picture opening out to show the two programs that talked, and the lesson's
 * title as a lower third.
 */
export interface HookScene {
  kind: 'hook';
  site: string;
  button: string;
  items: string[];
  clickCue: string;
  listCue: string;
  splitCue: string;
  /** The browser's message travelling to the server program. */
  sendCue: string;
  /** The answer travelling back from the server program to the browser. */
  answerCue: string;
  title: { eyebrow: string; text: string; cue: string };
}

/**
 * The café counter, with messages that travel (slice 1b). The question flies from you to the
 * counter; the reply and the menu card fly back. A tag pins a name on a message in flight's
 * resting place. `silence` empties the counter and lets the question arrive to no one.
 */
export interface CounterScene {
  kind: 'counter';
  enterCue?: string;
  ask: { text: string; cue?: string };
  reply?: { text: string; cue?: string };
  card?: { title: string; items: string[]; cue?: string };
  tags?: { on: 'ask' | 'reply'; text: string; cue: string }[];
  silence?: { cue: string; note: string; noteCue: string };
  /** Replays the round trip, question out and card back, while the pattern is named. */
  tripCue?: string;
}

/**
 * The bridge from the analogy to the protocol (slice 1b): you become a browser, the counter a
 * server program, the question the lesson's request and the menu card its response.
 */
export interface MorphScene {
  kind: 'morph';
  webCue: string;
  request: { ask: string; message: string; cue: string };
  response: { title: string; items: string[]; message: string; cue: string };
  summary: { text: string; cue: string };
}

export type SceneSpec =
  | TitleScene
  | CafeScene
  | QuestionScene
  | RolesScene
  | ProtocolScene
  | MessageScene
  | ContrastScene
  | SequenceScene
  | PointsScene
  | EndScene
  | HookScene
  | CounterScene
  | MorphScene;
