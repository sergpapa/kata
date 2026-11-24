import type { BeatSpec } from '../../../pipeline/types';
import type { SceneSpec } from '../../../scenes/specs';

/**
 * FSSE Lesson 1 — The title and section 1: the café counter, request and response, and the pause
 * to check.
 */
export const opening: BeatSpec<SceneSpec>[] = [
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
      {
        text: 'Something small just happened. Let’s slow it down until you can explain every step of it.',
      },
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
      {
        text: 'You walk up to the counter and ask, “Could I see the drinks menu, please?”',
        cue: 'ask',
      },
      {
        text: 'The person behind the counter finds it and hands it over. “Here you are.”',
        cue: 'reply',
      },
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
      {
        text: 'Your question has a name. It’s a request: a message asking for something.',
        cue: 'request',
      },
      {
        text: 'The reply, with the menu, is a response: a message sent back in answer.',
        cue: 'response',
      },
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
];
