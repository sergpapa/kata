import type { RecordingBeat } from '../../recording/types';

/**
 * The lesson's own kit (Lessons 3–5), run as the learner runs it: `node server.mjs` in its folder,
 * listening on the port the lesson names, with the café at `/cafe`.
 */
export const kit = {
  dir: 'content/source/fsse/labs/HTTP_Lessons_03_05_Local_Kit_v1/http-lessons-03-05-lab',
  port: 4315,
  page: '/cafe',
};

/**
 * FSSE Lesson 5 §3–5 as a narrated recording of the real page and Chrome's real Network panel
 * (spec `lesson-recordings.md`). Each line makes one thing happen as it begins (R2); the focus
 * outline points at what the line is about. Locators are Playwright selectors, resolved against
 * the page or against the DevTools frontend when the line starts.
 */
export const script: RecordingBeat[] = [
  {
    id: 'open',
    section: 3,
    scene: { kind: 'recording' },
    lines: [
      {
        text: 'This is the café page from Lesson 5, served by the kit on your own computer.',
        action: { kind: 'goto', path: '/cafe' },
        focus: { on: 'page', locate: 'h1' },
      },
      {
        text: 'On the right are Chrome’s developer tools. Open the Network tab.',
        action: { kind: 'openNetwork' },
        focus: { on: 'devtools', locate: 'role=tab[name="Network"]' },
      },
      {
        text: 'It’s empty. The panel only records while it’s open.',
        action: { kind: 'focus' },
        focus: { on: 'devtools', locate: '.network-log-grid' },
      },
      {
        text: 'So reload the page, and watch.',
        action: { kind: 'reload' },
        focus: { on: 'devtools', locate: '.network-log-grid' },
      },
      {
        text: 'Each row is one request the browser made.',
        action: { kind: 'focus' },
        focus: { on: 'devtools', locate: '.network-log-grid tbody' },
      },
    ],
  },
  {
    id: 'document',
    section: 4,
    scene: { kind: 'recording' },
    lines: [
      {
        text: 'The first is the page itself.',
        action: { kind: 'selectRow', name: 'cafe', path: '/cafe' },
        focus: { on: 'devtools', locate: 'role=tab[name="Headers"]' },
      },
      {
        text: 'A GET, answered with a two hundred.',
        spoken: 'A get, answered with a two hundred.',
        action: { kind: 'focus' },
        focus: { on: 'devtools', locate: 'text=Status Code' },
      },
      {
        text: 'Its content type says this body is HTML.',
        action: { kind: 'focus' },
        focus: { on: 'devtools', locate: 'text=/^content-type$/i' },
      },
      {
        text: 'Open Response, and there is the text you saw on the page…',
        action: { kind: 'openTab', tab: 'Response' },
        focus: { on: 'devtools', locate: 'role=tab[name="Response"]' },
      },
      {
        text: '…including two more files it names: a cup image, and a script.',
        action: { kind: 'focus' },
        focus: { on: 'devtools', locate: '.cm-line:has-text("/assets/cup.svg")' },
      },
    ],
  },
  {
    id: 'references',
    section: 4,
    scene: { kind: 'recording' },
    lines: [
      {
        text: 'Back in the table, the browser asked for both of them by itself.',
        action: { kind: 'closeDetails' },
        focus: { on: 'devtools', locate: '.network-log-grid tbody' },
      },
      {
        text: 'Here is the image…',
        action: { kind: 'selectRow', name: 'cup.svg', path: '/assets/cup.svg' },
        focus: { on: 'devtools', locate: 'text=Request URL' },
      },
      {
        text: '…and here is the script.',
        action: { kind: 'selectRow', name: 'menu-page.js', path: '/assets/menu-page.js' },
        focus: { on: 'devtools', locate: 'text=Request URL' },
      },
      {
        text: 'And notice what is not there yet: nothing has asked for the menu.',
        action: { kind: 'closeDetails' },
        focus: { on: 'devtools', locate: '.network-log-grid tbody' },
      },
    ],
  },
  {
    id: 'click',
    section: 5,
    scene: { kind: 'recording' },
    lines: [
      {
        text: 'Now press Load menu.',
        action: { kind: 'press', selector: '#load-menu' },
        focus: { on: 'page', locate: '#load-menu' },
      },
      {
        text: 'The drinks appear on the page…',
        action: { kind: 'focus' },
        focus: { on: 'page', locate: '#drinks' },
      },
      {
        text: '…and one new row appears in the table.',
        action: { kind: 'focus' },
        focus: {
          on: 'devtools',
          locate: '.network-log-grid tbody tr.data-grid-data-grid-node >> nth=-1',
        },
      },
      {
        text: 'It went to the café’s menu address, and the page’s own code sent it.',
        action: { kind: 'selectRow', name: 'menu', path: '/api/menu' },
        focus: { on: 'devtools', locate: 'text=Request URL' },
      },
      {
        text: 'Open its response: no page this time, just data. A title, and three drinks.',
        action: { kind: 'openTab', tab: 'Response' },
        focus: { on: 'devtools', locate: 'role=tab[name="Response"]' },
      },
      {
        text: 'The server sent the data. The page’s script drew the list.',
        action: { kind: 'focus' },
        focus: { on: 'page', locate: '#drinks' },
      },
      {
        text: 'Your turn: open the Network panel on your own copy, and follow the same steps in Lesson 5.',
        action: { kind: 'focus' },
        focus: { on: 'devtools', locate: 'role=tab[name="Network"]' },
      },
    ],
    holdSeconds: 1,
  },
];
