import type { BeatSpec } from '../../pipeline/types';
import type { SceneSpec } from '../../scenes/specs';
import { REQUEST_MENU, RESPONSE_MENU } from '../fsse-01/messages';

/**
 * The opening of FSSE Lesson 1 in the slice 1b style: written for the ear, every sentence moving
 * the picture, and the voice saying what the picture means rather than reading it (E1, E2).
 */
export const script: BeatSpec<SceneSpec>[] = [
  {
    id: 'hook',
    section: 'title',
    scene: {
      kind: 'hook',
      site: 'cafe.example',
      button: 'Menu',
      items: ['Tea', 'Coffee', 'Hot chocolate'],
      clickCue: 'click',
      listCue: 'list',
      splitCue: 'split',
      sendCue: 'send',
      answerCue: 'answer',
      title: {
        eyebrow: 'Full-Stack Software Engineering · Lesson 1',
        text: 'What happens when your browser asks for something?',
        cue: 'title',
      },
    },
    lines: [
      { text: 'You click Menu.', cue: 'click' },
      { text: 'A second later, the drinks are there.', cue: 'list' },
      { text: 'In that second, two programs had a whole conversation.', cue: 'split' },
      { text: 'One asked.', cue: 'send' },
      { text: 'The other answered.', cue: 'answer' },
      { text: 'Let’s slow that second right down.', cue: 'title' },
    ],
  },
  {
    id: 'cafe-ask',
    section: 1,
    scene: {
      kind: 'counter',
      enterCue: 'enter',
      ask: { text: 'Could I see the drinks menu?', cue: 'ask' },
      reply: { text: 'Here you are!', cue: 'reply' },
      card: { title: 'Drinks', items: ['Tea', 'Coffee', 'Hot chocolate'], cue: 'reply' },
    },
    lines: [
      { text: 'Picture a café. You’d like a drink, but there’s no menu in sight.', cue: 'enter' },
      { text: 'So you ask.', cue: 'ask' },
      { text: 'And something comes back.', cue: 'reply' },
    ],
  },
  {
    id: 'cafe-names',
    section: 1,
    scene: {
      kind: 'counter',
      ask: { text: 'Could I see the drinks menu?' },
      reply: { text: 'Here you are!' },
      card: { title: 'Drinks', items: ['Tea', 'Coffee', 'Hot chocolate'] },
      tags: [
        { on: 'ask', text: 'Request', cue: 'request' },
        { on: 'reply', text: 'Response', cue: 'response' },
      ],
      tripCue: 'trip',
    },
    lines: [
      { text: 'The message you sent has a name: a request.', cue: 'request' },
      { text: 'And the one that came back? A response.', cue: 'response' },
      { text: 'One goes out, one comes back. Hold on to that pattern.', cue: 'trip' },
    ],
  },
  {
    id: 'cafe-no-dinner',
    section: 1,
    scene: {
      kind: 'counter',
      ask: { text: 'Could I see the dinner menu?', cue: 'ask' },
      reply: { text: 'Sorry, no dinner here.', cue: 'reply' },
      tags: [{ on: 'reply', text: 'Still a response', cue: 'still' }],
    },
    lines: [
      { text: 'Now ask for something they don’t serve.', cue: 'ask' },
      { text: 'No luck.', cue: 'reply' },
      { text: 'But notice: somebody answered you.', cue: 'still' },
    ],
  },
  {
    id: 'cafe-silence',
    section: 1,
    scene: {
      kind: 'counter',
      ask: { text: 'Could I see the dinner menu?', cue: 'ask' },
      silence: { cue: 'silence', note: 'No answer at all', noteCue: 'note' },
    },
    lines: [
      { text: 'Compare that with an empty counter.', cue: 'silence' },
      { text: 'You ask…', cue: 'ask' },
      {
        text: '…and nothing comes back. That’s a different problem from a polite no, and this lesson comes back to it.',
        cue: 'note',
      },
    ],
    holdSeconds: 1.2,
  },
  {
    id: 'morph',
    section: 2,
    scene: {
      kind: 'morph',
      webCue: 'web',
      request: { ask: 'Could I see the drinks menu?', message: REQUEST_MENU, cue: 'request' },
      response: {
        title: 'Drinks',
        items: ['Tea', 'Coffee', 'Hot chocolate'],
        message: RESPONSE_MENU,
        cue: 'response',
      },
      summary: { text: 'Two messages, one shared format', cue: 'summary' },
    },
    lines: [
      { text: 'Now swap the café for its website. Same scene.', cue: 'web' },
      {
        text: 'Your browser does the asking, in a format both programs agreed on.',
        cue: 'request',
      },
      { text: 'And the answer comes back in that same agreed format.', cue: 'response' },
      {
        text: 'By the end of this lesson, you’ll read both of these like a menu.',
        cue: 'summary',
      },
    ],
    holdSeconds: 1,
  },
];
