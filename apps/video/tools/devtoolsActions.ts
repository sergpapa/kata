import type { Locator, Page } from '@playwright/test';
import type { Action, Focus } from '../src/recording/types';

/**
 * How each recording action is performed on the real page and the real DevTools frontend (R1).
 * Every lookup waits a short, fixed time and then fails with the line's id, so a DevTools release
 * that renames a control stops the recording instead of quietly skipping a step (R8).
 */

const FIND_MS = 4000;

/**
 * A Name cell's text starts with the request's name and may go on with a hidden subtitle (its
 * folder path), so match the name at the start, ending where the name ends: `menu` must not
 * match `menu-page.js`.
 */
const escapeRegExp = (text: string) => text.replace(/[.*+?^$|()[\]{}\\]/g, '\\$&');
const startsWithName = (name: string) => new RegExp('^\\s*' + escapeRegExp(name) + '(?![\\w.-])');

async function one(locator: Locator, lineId: string, what: string): Promise<Locator> {
  const first = locator.first();
  try {
    await first.waitFor({ state: 'visible', timeout: FIND_MS });
  } catch {
    throw new Error(`Line ${lineId}: could not find ${what} within ${FIND_MS / 1000} s.`);
  }
  return first;
}

/**
 * Performs one recording action on the real page or the real DevTools. Throws with the line's id
 * when a control cannot be found (R8). Selecting a row also opens its Headers, because DevTools
 * otherwise reopens whichever view was used last.
 */
export async function perform(
  action: Action,
  lineId: string,
  page: Page,
  devtools: Page,
  baseUrl: string,
) {
  switch (action.kind) {
    case 'goto':
      await page.goto(baseUrl + action.path, { waitUntil: 'load' });
      return;
    case 'openNetwork':
      await (
        await one(devtools.getByRole('tab', { name: 'Network' }), lineId, 'the Network tab')
      ).click();
      return;
    case 'reload':
      await page.reload({ waitUntil: 'load' });
      return;
    case 'selectRow': {
      const cell = devtools
        .locator('.network-log-grid td.name-column')
        .filter({ hasText: startsWithName(action.name) });
      await (await one(cell, lineId, `the Network row "${action.name}"`)).click();
      // DevTools reopens whichever view was used last; a newly selected request starts on its
      // Headers, as the narration reads them next.
      const headers = devtools.getByRole('tab', { name: 'Headers', exact: true });
      await (await one(headers, lineId, 'the Headers tab')).click();
      return;
    }
    case 'openTab':
      await (
        await one(
          devtools.getByRole('tab', { name: action.tab, exact: true }),
          lineId,
          `the ${action.tab} tab`,
        )
      ).click();
      return;
    case 'closeDetails':
      await (
        await one(
          devtools.getByRole('button', { name: 'Close' }),
          lineId,
          'the details Close button',
        )
      ).click();
      return;
    case 'press':
      await (
        await one(page.locator(action.selector), lineId, `the page element ${action.selector}`)
      ).click();
      return;
    case 'focus':
      return;
  }
}

/** The on-screen box of what a line points at, in its own page's pixels (R5). */
export async function measure(focus: Focus, lineId: string, page: Page, devtools: Page) {
  const target = focus.on === 'page' ? page : devtools;
  const element = await one(
    target.locator(focus.locate),
    lineId,
    `the focus target ${focus.locate}`,
  );
  const box = await element.boundingBox();
  if (!box)
    throw new Error(`Line ${lineId}: the focus target ${focus.locate} has no box on screen.`);
  return box;
}
