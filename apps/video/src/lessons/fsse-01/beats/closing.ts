import type { BeatSpec } from '../../../pipeline/types';
import type { SceneSpec } from '../../../scenes/specs';
import { RESPONSE_MENU, RESPONSE_NO_DINNER } from '../messages';

/**
 * FSSE Lesson 1 — Sections 5–8 and the end card: reading a response, 404 against no response, the
 * whole exchange, and where the analogy stops.
 */
export const closing: BeatSpec<SceneSpec>[] = [
  // Section 5 — reading a response
  {
    id: 'response',
    section: 5,
    scene: {
      kind: 'message',
      direction: 'response',
      message: RESPONSE_MENU,
      messageCue: 'message',
      highlights: [
        { cue: 'status', match: '200 OK', label: 'status' },
        { cue: 'header', match: 'Content-Type: text/plain', label: 'header' },
        { cue: 'body', match: 'Tea\nCoffee\nHot chocolate', label: 'body' },
      ],
      summary: { text: 'Status + headers + body = the whole response', cue: 'whole' },
    },
    lines: [
      { text: 'Now the answer. The server found the menu, and sends this back.', cue: 'message' },
      {
        text: '200 is the status code: how the request turned out. Here, it succeeded.',
        spoken: 'Two hundred is the status code: how the request turned out. Here, it succeeded.',
        cue: 'status',
      },
      {
        text: 'Content-Type is another header. It says what kind of content is coming: plain text.',
        spoken:
          'Content type is another header. It says what kind of content is coming: plain text.',
        cue: 'header',
      },
      { text: 'After a blank line comes the body: the menu itself.', cue: 'body' },
      {
        text: 'Status, headers and body together make the response. The menu alone is only part of it.',
        cue: 'whole',
      },
    ],
  },

  // Section 6 — no dinner menu, and no response at all
  {
    id: 'not-found',
    section: 6,
    scene: {
      kind: 'message',
      direction: 'response',
      message: RESPONSE_NO_DINNER,
      messageCue: 'message',
      highlights: [
        { cue: 'status', match: '404 Not Found', label: 'status' },
        { cue: 'body', match: 'We do not have a dinner menu.', label: 'body' },
      ],
      summary: { text: 'Still a response: the server answered', cue: 'answered' },
    },
    lines: [
      {
        text: 'Ask this café for /dinner-menu, and its server replies like this.',
        spoken: 'Ask this café for slash dinner menu, and its server replies like this.',
        cue: 'message',
      },
      {
        text: '404: not found.',
        spoken: 'Four oh four: not found.',
        cue: 'status',
      },
      { text: 'And the body explains, in words.', cue: 'body' },
      {
        text: 'That’s still a response. A status, a header, a body. The server answered.',
        cue: 'answered',
      },
    ],
  },
  {
    id: 'no-response',
    section: 6,
    scene: {
      kind: 'contrast',
      answered: { title: 'A server answered', message: RESPONSE_NO_DINNER },
      none: {
        title: 'No HTTP response',
        browserError: 'Can’t connect to cafe.example',
        cue: 'none',
      },
      question: {
        text: 'Did a server answer and report a problem, or did no HTTP answer arrive?',
        cue: 'question',
      },
    },
    lines: [
      {
        text: 'Now picture something else: no HTTP response arrives at all, and the browser shows its own error.',
        cue: 'none',
      },
      {
        text: 'That message on the screen is not a 404 from the server.',
        spoken: 'That message on the screen is not a four oh four from the server.',
      },
      {
        text: 'So the first useful question is: did a server answer and report a problem, or did no answer arrive?',
        cue: 'question',
      },
    ],
  },

  // Section 7 — the whole exchange
  {
    id: 'exchange',
    section: 7,
    scene: {
      kind: 'sequence',
      participants: [
        { id: 'Reader', label: 'You' },
        { id: 'Browser', label: 'Browser' },
        { id: 'Server', label: 'Cafe server program' },
      ],
      steps: [
        { from: 'Reader', to: 'Browser', say: 'Open the menu address', cue: 's1' },
        { from: 'Browser', to: 'Server', say: 'Request GET /menu', cue: 's2' },
        { from: 'Server', to: 'Server', say: 'Find the menu content', cue: 's3' },
        {
          from: 'Server',
          to: 'Browser',
          say: 'Response with 200 and the menu',
          reply: true,
          cue: 's4',
        },
        { from: 'Browser', to: 'Browser', say: 'Interpret the content type and body', cue: 's5' },
        { from: 'Browser', to: 'Reader', say: 'Display the menu', reply: true, cue: 's6' },
      ],
      aside: {
        text: 'A photo on the page? That’s another request and another response.',
        cue: 'more',
      },
    },
    lines: [
      { text: 'Here’s the whole exchange. Time runs from top to bottom.' },
      { text: 'You open the menu address.', cue: 's1' },
      {
        text: 'Your browser sends a request: GET /menu.',
        spoken: 'Your browser sends a request: get, slash menu.',
        cue: 's2',
      },
      { text: 'The server finds the menu content…', cue: 's3' },
      {
        text: '…and sends back a response: 200, with the menu.',
        spoken: 'and sends back a response: two hundred, with the menu.',
        cue: 's4',
      },
      { text: 'The browser reads the content type and the body…', cue: 's5' },
      { text: '…and shows you the menu.', spoken: 'and shows you the menu.', cue: 's6' },
      {
        text: 'A real page often needs more, like a photo. That’s another request and another response.',
        cue: 'more',
      },
    ],
  },

  // Section 8 — where the café comparison stops
  {
    id: 'limits',
    section: 8,
    scene: {
      kind: 'points',
      eyebrow: 'Limits of the analogy',
      title: 'Keep the story. Sharpen three details.',
      points: [
        { text: 'The server follows code. It doesn’t understand a casual chat.', cue: 'p1' },
        { text: 'The client is a program: your browser, not you.', cue: 'p2' },
        { text: 'A response is more than the page you see: status, headers and body.', cue: 'p3' },
      ],
    },
    lines: [
      { text: 'Keep the café story: need something, ask, get a reply, read it.' },
      { text: 'But three details are sharper now.' },
      { text: 'The server follows code. It doesn’t understand a casual chat.', cue: 'p1' },
      { text: 'The client is a program, your browser, not you.', cue: 'p2' },
      {
        text: 'And a response carries a status and headers as well as the content you see.',
        cue: 'p3',
      },
    ],
  },

  {
    id: 'end',
    section: 'end',
    scene: {
      kind: 'end',
      title: 'Your turn',
      practice: 'Practice A, B and C in the lesson',
      questions: [
        'Why do the programs need a protocol?',
        'What does the method contribute that the path does not?',
        'How do the status and body do different jobs?',
        'Why can a request fail to supply the desired information and still receive an HTTP response?',
      ],
      questionsCue: 'questions',
    },
    lines: [
      { text: 'Now go back to the lesson and try Practice A, B and C.' },
      {
        text: 'Then, without looking, tell the menu story using four words: client, request, server, response. And answer these four questions.',
        cue: 'questions',
      },
    ],
    holdSeconds: 4,
  },
];
