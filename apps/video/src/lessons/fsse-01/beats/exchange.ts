import type { BeatSpec } from '../../../pipeline/types';
import type { SceneSpec } from '../../../scenes/specs';
import { REQUEST_MENU, REQUEST_OPENING_HOURS } from '../messages';

/**
 * FSSE Lesson 1 — Sections 2–4: client and server, why a protocol, and reading a request.
 */
export const exchange: BeatSpec<SceneSpec>[] = [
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
      {
        text: 'At a café, you could ask a dozen different ways, and a person would still understand you.',
      },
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
          { cue: 'urlPath', match: '/menu', label: 'path' },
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
        text: 'cafe.example names the site.',
        spoken: 'Café dot example names the site.',
        cue: 'site',
      },
      {
        text: '/menu is the path: which thing you want there.',
        spoken: 'Slash menu is the path: which thing you want there.',
        cue: 'urlPath',
      },
      { text: 'When your browser asks for it, the request looks like this.', cue: 'message' },
      {
        text: 'GET is the method: the kind of action. Here it means “send me the content for this”.',
        cue: 'method',
      },
      {
        text: '/menu is the path: which thing.',
        spoken: 'Slash menu is the path: which thing.',
        cue: 'path',
      },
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
];
