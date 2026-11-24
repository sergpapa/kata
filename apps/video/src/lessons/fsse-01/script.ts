import type { BeatSpec } from '../../pipeline/types';
import type { SceneSpec } from '../../scenes/specs';
import { REQUEST_MENU, REQUEST_OPENING_HOURS, RESPONSE_MENU, RESPONSE_NO_DINNER } from './messages';

/**
 * FSSE Lesson 1, "What happens when your browser asks for something?", as a spoken explainer.
 * It follows the lesson's order and terms (sections 1–8) without reading the lesson aloud.
 * `spoken` spells out what Kokoro would otherwise misread: paths, versions, hosts, status codes.
 */
export const script: BeatSpec<SceneSpec>[] = [
  {
    id: 'title',
    section: 'title',
    scene: {
      kind: 'title',
      eyebrow: 'Full-Stack Software Engineering · Lesson 1',
      title: 'What happens when your browser asks for something?',
    },
    lines: [
      { text: 'You open a café’s website, click Menu, and a list of drinks appears.' },
      { text: 'Something small just happened. Let’s slow it down until you can explain every step of it.' },
    ],
  },

  // Section 1 — the café counter
  {
    id: 'cafe-ask',
    section: 1,
    scene: {
      kind: 'cafe',
      ask: { text: 'Could I see the drinks menu, please?', cue: 'ask' },
      reply: { text: 'Here you are.', cue: 'reply' },
      card: { title: 'Drinks', items: ['Tea', 'Coffee', 'Hot chocolate'], cue: 'read' },
    },
    lines: [
      { text: 'Start somewhere familiar: a small café.' },
      { text: 'You walk up to the counter and ask, “Could I see the drinks menu, please?”', cue: 'ask' },
      { text: 'The person behind the counter finds it and hands it over. “Here you are.”', cue: 'reply' },
      { text: 'You read it: tea, coffee, hot chocolate.', cue: 'read' },
    ],
  },
  {
    id: 'cafe-names',
    section: 1,
    scene: {
      kind: 'cafe',
      ask: { text: 'Could I see the drinks menu, please?' },
      reply: { text: 'Here you are.' },
      card: { title: 'Drinks', items: ['Tea', 'Coffee', 'Hot chocolate'] },
      tags: [
        { on: 'ask', text: 'Request', cue: 'request' },
        { on: 'reply', text: 'Response', cue: 'response' },
      ],
    },
    lines: [
      { text: 'Your question has a name. It’s a request: a message asking for something.', cue: 'request' },
      { text: 'The reply, with the menu, is a response: a message sent back in answer.', cue: 'response' },
      { text: 'One travels to the counter. The other travels back to you.' },
    ],
  },
  {
    id: 'cafe-no-dinner',
    section: 1,
    scene: {
      kind: 'cafe',
      ask: { text: 'Could I see the dinner menu?', cue: 'ask' },
      reply: { text: 'We don’t have a dinner menu.', cue: 'reply' },
      tags: [{ on: 'reply', text: 'Still a response', cue: 'still' }],
    },
    lines: [
      { text: 'Now ask for a dinner menu, in a café that closes in the afternoon.', cue: 'ask' },
      { text: '“We don’t have a dinner menu.”', cue: 'reply' },
      { text: 'You didn’t get what you wanted. But you did get an answer.', cue: 'still' },
    ],
  },
  {
    id: 'cafe-silence',
    section: 1,
    scene: {
      kind: 'cafe',
      ask: { text: 'Could I see the dinner menu?' },
      silence: { cue: 'silence', note: 'No answer at all' },
    },
    lines: [
      {
        text: 'That’s different from standing at an empty counter and hearing nothing at all.',
        cue: 'silence',
      },
      { text: 'An answer that says “we can’t” is still an answer. Hold on to that.' },
    ],
  },
  {
    id: 'check-question',
    section: 1,
    scene: {
      kind: 'question',
      eyebrow: 'Pause and explain',
      question:
        'You ask for the opening hours and you’re handed a card: Monday–Friday, 08:00–17:00. Which part is the request? Which part is the response?',
    },
    lines: [
      { text: 'Quick check. You ask for the opening hours, and you’re handed a card.' },
      { text: 'Which part is the request, and which is the response? Pause, and say it out loud.' },
    ],
    holdSeconds: 3,
  },
  {
    id: 'check-answer',
    section: 1,
    scene: {
      kind: 'question',
      eyebrow: 'Pause and explain',
      question:
        'You ask for the opening hours and you’re handed a card: Monday–Friday, 08:00–17:00. Which part is the request? Which part is the response?',
      answer: {
        text: 'Request: your question about the opening hours. Response: the reply that hands you the card.',
        cue: 'answer',
      },
    },
    lines: [
      {
        text: 'The request is your question. The response is the reply, carrying the card back to you.',
        cue: 'answer',
      },
    ],
  },

  // Section 2 — client and server
  {
    id: 'roles',
    section: 2,
    scene: {
      kind: 'roles',
      actors: [
        { id: 'you', label: 'You' },
        { id: 'browser', label: 'Browser', role: 'client' },
        { id: 'server', label: 'Café server program', role: 'server' },
      ],
      onYourBehalf: { text: 'You click Menu', cue: 'click' },
      request: { text: 'Request', cue: 'request' },
      response: { text: 'Response', cue: 'response' },
      roles: { cue: 'roles' },
      serverNote: { text: 'software following code', cue: 'software' },
    },
    lines: [
      { text: 'Now swap the café for its website. You click Menu.', cue: 'click' },
      { text: 'Your browser builds a request and sends it.', cue: 'request' },
      {
        text: 'A program serving the café’s website receives it, and sends back a response.',
        cue: 'response',
      },
      {
        text: 'The program that asks is acting as the client. The program that answers is acting as the server.',
        cue: 'roles',
      },
      {
        text: 'These are jobs in the exchange, not kinds of computer. The server is software following code that developers wrote. It could even run on your laptop.',
        cue: 'software',
      },
      {
        text: 'One difference from the café: you don’t send the request yourself. Your browser sends it for you.',
      },
    ],
  },

  // Section 3 — why agreed rules
  {
    id: 'protocol',
    section: 3,
    scene: {
      kind: 'protocol',
      asks: { texts: ['menu please', 'give me drinks', 'coffee'], cue: 'asks' },
      confused: { cue: 'confused' },
      agreed: { message: REQUEST_MENU, cue: 'agreed' },
      name: { text: 'HTTP · Hypertext Transfer Protocol', cue: 'http' },
    },
    lines: [
      { text: 'At a café, you could ask a dozen different ways, and a person would still understand you.' },
      {
        text: 'A server program can’t do that. Picture one browser sending “menu please”, another “give me drinks”, another just “coffee”.',
        cue: 'asks',
      },
      { text: 'Every server would have to guess what each one meant.', cue: 'confused' },
      {
        text: 'So both sides agree on rules for how requests and responses are written. A set of rules like that is a protocol.',
        cue: 'agreed',
      },
      {
        text: 'The one we’re studying is HTTP: the Hypertext Transfer Protocol.',
        spoken: 'The one we’re studying is H T T P: the Hypertext Transfer Protocol.',
        cue: 'http',
      },
    ],
  },

  // Section 4 — reading a request
  {
    id: 'request',
    section: 4,
    scene: {
      kind: 'message',
      direction: 'request',
      url: {
        text: 'https://cafe.example/menu',
        cue: 'url',
        highlights: [
          { cue: 'site', match: 'cafe.example', label: 'site' },
          { cue: 'site', match: '/menu', label: 'path' },
        ],
      },
      message: REQUEST_MENU,
      messageCue: 'message',
      highlights: [
        { cue: 'method', match: 'GET', label: 'method' },
        { cue: 'path', match: '/menu', label: 'path' },
        { cue: 'host', match: 'Host: cafe.example', label: 'header' },
        { cue: 'version', match: 'HTTP/1.1', label: 'version' },
      ],
    },
    lines: [
      { text: 'Say the café’s menu lives at this address.', cue: 'url' },
      {
        text: 'cafe.example names the site. /menu is the path: which thing you want there.',
        spoken: 'Café dot example names the site. Slash menu is the path: which thing you want there.',
        cue: 'site',
      },
      { text: 'When your browser asks for it, the request looks like this.', cue: 'message' },
      {
        text: 'GET is the method: the kind of action. Here it means “send me the content for this”.',
        cue: 'method',
      },
      { text: '/menu is the path: which thing.', spoken: 'Slash menu is the path: which thing.', cue: 'path' },
      {
        text: 'Host: cafe.example is a header, a named field. This one says which site.',
        spoken: 'Host, café dot example, is a header: a named field. This one says which site.',
        cue: 'host',
      },
      {
        text: 'And HTTP/1.1 only names the version of the rules.',
        spoken: 'And H T T P one point one only names the version of the rules.',
        cue: 'version',
      },
    ],
  },
  {
    id: 'request-change',
    section: 4,
    scene: {
      kind: 'message',
      direction: 'request',
      message: REQUEST_MENU,
      messageCue: 'message',
      highlights: [],
      next: { message: REQUEST_OPENING_HOURS, cue: 'swap', label: 'only the path changed' },
    },
    lines: [
      { text: 'Want the opening hours instead?', cue: 'message' },
      { text: 'Change only the path.', cue: 'swap' },
      { text: 'Same action, same site. A different thing.' },
    ],
  },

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
        spoken: 'Content type is another header. It says what kind of content is coming: plain text.',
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
      none: { title: 'No HTTP response', browserError: 'Can’t connect to cafe.example', cue: 'none' },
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
        { from: 'Server', to: 'Browser', say: 'Response with 200 and the menu', reply: true, cue: 's4' },
        { from: 'Browser', to: 'Browser', say: 'Interpret the content type and body', cue: 's5' },
        { from: 'Browser', to: 'Reader', say: 'Display the menu', reply: true, cue: 's6' },
      ],
      aside: { text: 'A photo on the page? That’s another request and another response.', cue: 'more' },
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
