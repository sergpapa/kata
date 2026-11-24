import type { Locator, Page } from '@playwright/test';
import type { Action, Focus } from '../src/recording/types';

/**
 * How each recording action is performed on the real page and the real DevTools frontend (R1).
 * Every lookup waits a short, fixed time and then fails with the line's id, so a DevTools release
 * that renames a control stops the recording instead of quietly skipping a step (R8).
 */

const FIND_MS = 4000;

const exact = (text: string) =>
  new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);

async function one(locator: Locator, lineId: string, what: string): Promise<Locator> {
  const first = locator.first();
  try {
    await first.waitFor({ state: 'visible', timeout: FIND_MS });
  } catch {
    throw new Error(`Line ${lineId}: could not find ${what} within ${FIND_MS / 1000} s.`);
  }
  return first;
}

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
        .filter({ hasText: exact(action.name) });
      await (await one(cell, lineId, `the Network row "${action.name}"`)).click();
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
