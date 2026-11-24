/**
 * The HTTP messages FSSE Lesson 1 teaches with, copied byte for byte from the lesson's `http`
 * blocks (without their trailing blank line). `script.test.ts` fails if they drift from it.
 */
export const REQUEST_MENU = 'GET /menu HTTP/1.1\nHost: cafe.example';

export const REQUEST_OPENING_HOURS = 'GET /opening-hours HTTP/1.1\nHost: cafe.example';

export const RESPONSE_MENU =
  'HTTP/1.1 200 OK\nContent-Type: text/plain\n\nTea\nCoffee\nHot chocolate';

export const RESPONSE_NO_DINNER =
  'HTTP/1.1 404 Not Found\nContent-Type: text/plain\n\nWe do not have a dinner menu.';
