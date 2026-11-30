import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from './App.js';
import { parseRoute } from './route.js';
import { answerRoutes, importedRelease, lesson, lessonDetail } from './testkit/apiFixture.js';
import { courseList, qaRelease } from './testkit/courseFixture.js';

/**
 * Criteria S1, S4–S6 and P3 in docs/specs/visual-design-integration.md (S2 and S3 became SC1 and
 * SC2 in docs/specs/sidebar-courses.md) — the shell every address
 * shares. These are about landmarks, addresses and focus, not about colour: what the sidebar
 * looks like is checked by tools/screenshots.mjs, because jsdom applies no stylesheet at all.
 */

function at(path: string): void {
  window.history.replaceState({}, '', path);
}

beforeEach(() => {
  at('/courses/FSSE');
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  at('/courses/FSSE');
});

describe('the shell around every page', () => {
  it('gives the page a sidebar, a top bar and a main region, and the skip link points at main', async () => {
    answerRoutes({ '/api/courses/FSSE/release': importedRelease() });

    render(<App />);

    const sidebar = await screen.findByRole('navigation', { name: /sections/i });
    expect(sidebar).toBeTruthy();
    expect(screen.getByRole('main').id).toBe('main');
    expect(screen.getByRole('link', { name: /skip to content/i }).getAttribute('href')).toBe(
      '#main',
    );
  });

  it('ends the top-bar trail in the name of the page being read', async () => {
    answerRoutes({
      '/api/courses/FSSE/release': importedRelease(),
      '/api/courses/FSSE/lessons/': lessonDetail(1),
    });
    at('/courses/FSSE/lessons/LS-M020-01');

    render(<App />);

    const trail = await screen.findByRole('navigation', { name: /breadcrumb/i });
    // The last crumb, not merely somewhere in the trail: the right name in the middle with
    // something after it is a different claim about where the reader is.
    await waitFor(() =>
      expect(within(trail).getAllByRole('listitem').at(-1)?.textContent?.trim()).toBe(
        'Lesson 1: What happens when your browser asks for something?',
      ),
    );
  });

  it('names the workspace in the trail on the lesson list', async () => {
    answerRoutes({ '/api/courses/FSSE/release': importedRelease() });

    render(<App />);

    const trail = await screen.findByRole('navigation', { name: /breadcrumb/i });
    expect(within(trail).getAllByRole('listitem').at(-1)?.textContent?.trim()).toMatch(
      /learning workspace/i,
    );
  });

  it('carries the product name in the sidebar, not in a page header of its own', async () => {
    answerRoutes({ '/api/courses/FSSE/release': importedRelease() });

    render(<App />);

    // B1 and B4 in docs/specs/kata-brand.md: the product became Kata on 2026-11-19, and its name
    // is the KATA wordmark, an image, so the name is asserted as that image's accessible name.
    const sidebar = await screen.findByRole('navigation', { name: /sections/i });
    expect(within(sidebar).getAllByRole('img', { name: 'Kata' })).toHaveLength(1);
    expect(sidebar.textContent).not.toContain('EduCode');
    // Corrected 2026-09-11: this asserted `queryByRole('banner')` was null, which is wrong twice
    // over — a `header` inside `main` is not a banner in the HTML-AAM mapping, and this testing
    // library does not apply that scoping anyway, so it matched the dashboard's own page title.
    // The claim S6 actually makes is that the brand is not repeated in the page body.
    expect(within(screen.getByRole('main')).queryByRole('img', { name: /kata/i })).toBeNull();
    expect(screen.getByRole('main').textContent).not.toMatch(/\bKata\b|EduCode/);
  });

  /** B1: the brush mark sits beside the wordmark, so a screen reader must not hear the name twice. */
  it('shows the brush mark beside the wordmark as decoration, not as a second name', async () => {
    answerRoutes({ '/api/courses/FSSE/release': importedRelease() });

    render(<App />);

    const sidebar = await screen.findByRole('navigation', { name: /sections/i });
    const wordmark = await within(sidebar).findByRole('img', { name: 'Kata' });
    const images = Array.from(sidebar.querySelectorAll('img'));
    const decorative = images.filter((img) => img.getAttribute('alt') === '');
    expect(decorative).toHaveLength(1);
    const mark = decorative[0];
    if (!mark) throw new Error('the sidebar has no decorative brush mark');
    // Two different files, the mark first: it reads mark, then name, like the logo lockup.
    expect(wordmark.getAttribute('src')).toMatch(/\.svg/);
    expect(mark.getAttribute('src')).toMatch(/\.svg/);
    expect(mark.getAttribute('src')).not.toBe(wordmark.getAttribute('src'));
    expect(images.indexOf(mark)).toBeLessThan(images.indexOf(wordmark as HTMLImageElement));
    expect(sidebar.textContent).toContain('Owner rehearsal');
  });
});

describe('the sidebar as a drawer on a narrow screen', () => {
  it('is closed to begin with, and the trigger says so', async () => {
    answerRoutes({ '/api/courses/FSSE/release': importedRelease() });

    render(<App />);

    const trigger = await screen.findByRole('button', { name: /navigation/i });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-controls')).toBe(
      (await screen.findByRole('navigation', { name: /sections/i })).id,
    );
  });

  it('opens on the trigger and puts focus inside, so the next Tab is in the drawer', async () => {
    answerRoutes({ '/api/courses/FSSE/release': importedRelease() });

    render(<App />);

    const trigger = await screen.findByRole('button', { name: /navigation/i });
    fireEvent.click(trigger);

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const sidebar = screen.getByRole('navigation', { name: /sections/i });
    await waitFor(() => expect(sidebar.contains(document.activeElement)).toBe(true));
  });

  it('closes on Escape and gives focus back to the trigger', async () => {
    answerRoutes({ '/api/courses/FSSE/release': importedRelease() });

    render(<App />);

    const trigger = await screen.findByRole('button', { name: /navigation/i });
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(trigger.getAttribute('aria-expanded')).toBe('false'));
    expect(document.activeElement).toBe(trigger);
  });

  it('closes when a destination inside it is followed, rather than covering the page it opened', async () => {
    answerRoutes({
      '/api/courses/FSSE/release': importedRelease(),
      '/api/courses/QAAE/release': qaRelease,
      '/api/courses/FSSE/resume-point': { state: 'none' },
      '/api/courses/QAAE/resume-point': { state: 'none' },
      '/api/courses': courseList,
    });

    render(<App />);

    const trigger = await screen.findByRole('button', { name: /navigation/i });
    fireEvent.click(trigger);
    const sidebar = screen.getByRole('navigation', { name: /sections/i });
    fireEvent.click(
      await within(sidebar).findByRole('link', { name: /QA Automation Engineering/ }),
    );

    await waitFor(() => expect(trigger.getAttribute('aria-expanded')).toBe('false'));
    await screen.findByRole('link', { name: /The test you run by hand/ });
  });

  // SC10 in docs/specs/sidebar-courses.md. Learn used to be a link that was always there; the
  // course links are not there until the list answers, and not at all if it fails.
  it.each([
    ['did not load', undefined],
    ['is still being read', 'never'],
  ] as const)('takes focus and keeps Tab when it opens while the list %s', async (_, list) => {
    if (list === 'never') {
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) =>
          url === '/api/courses'
            ? new Promise<Response>(() => {})
            : new Response(JSON.stringify(importedRelease()), { status: 200 }),
        ),
      );
    } else {
      answerRoutes({ '/api/courses/FSSE/release': importedRelease() });
    }

    render(<App />);

    const trigger = await screen.findByRole('button', { name: /navigation/i });
    const sidebar = screen.getByRole('navigation', { name: /sections/i });
    if (list !== 'never') await within(sidebar).findByText('The course list did not load.');
    fireEvent.click(trigger);

    await waitFor(() => expect(document.activeElement).toBe(sidebar));
    for (const shiftKey of [false, true]) {
      const tab = new KeyboardEvent('keydown', {
        key: 'Tab',
        shiftKey,
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(tab);
      expect(tab.defaultPrevented).toBe(true);
    }
    expect(within(sidebar).queryAllByRole('link')).toHaveLength(0);
  });
});

describe('an address the app does not serve', () => {
  it('still renders inside the shell, so the reader can navigate away', async () => {
    answerRoutes({ '/api/courses/FSSE/release': importedRelease() });
    at('/nowhere');

    render(<App />);

    expect(await screen.findByRole('navigation', { name: /sections/i })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /no page at this address/i,
    );
  });
});

/**
 * Three defects `/code-review` found in the first implementation of this shell, each fixed and
 * pinned here. All three are about where focus lands, which is invisible in a screenshot and
 * silent in every other test — a keyboard reader is the only person who would have reported them.
 */
describe('where focus lands when the page changes', () => {
  it('leaves focus on the new page when a course is followed from the open drawer', async () => {
    // The specific paths first: `answerRoutes` matches by prefix, and the course list's path is a
    // prefix of every course's own.
    answerRoutes({
      '/api/courses/FSSE/release': importedRelease(),
      '/api/courses/FSSE/resume-point': { state: 'none' },
      '/api/courses': courseList,
    });
    at('/');

    render(<App />);

    const trigger = await screen.findByRole('button', { name: /navigation/i });
    fireEvent.click(trigger);
    const sidebar = screen.getByRole('navigation', { name: /sections/i });
    fireEvent.click(
      await within(sidebar).findByRole('link', { name: /Full-Stack Software Engineering/ }),
    );

    // The drawer's own focus restore used to run after the route's, putting the reader back on
    // the navigation they had just left, one commit after arriving.
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
        'Start with the first lesson.',
      ),
    );
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });

  it('moves focus between two addresses of the same kind', async () => {
    answerRoutes({
      '/api/courses/FSSE/release': importedRelease(),
      '/api/courses/QAAE/release': qaRelease,
      '/api/courses/FSSE/resume-point': { state: 'none' },
      '/api/courses/QAAE/resume-point': { state: 'none' },
      '/api/courses': courseList,
    });
    at('/courses/FSSE');

    render(<App />);

    const sidebar = await screen.findByRole('navigation', { name: /sections/i });
    const qa = await within(sidebar).findByRole('link', { name: /QA Automation Engineering/ });
    // The point of the test: both ends are `kind: 'course'`, so only the course tells them apart.
    expect(parseRoute(window.location.pathname).kind).toBe(parseRoute('/courses/QAAE').kind);
    qa.focus();
    fireEvent.click(qa);

    // Both addresses are `kind: 'course'`. Keyed on the kind alone, the whole page swapped and
    // focus stayed on the link that swapped it (first found between two standby pages).
    await screen.findByRole('link', { name: /The test you run by hand/ });
    expect(window.location.pathname).toBe('/courses/QAAE');
    expect(document.activeElement).toBe(screen.getByRole('main'));
  });

  it('steals no focus on first paint, even under StrictMode’s doubled mount effects', async () => {
    answerRoutes({ '/api/courses/FSSE/release': importedRelease() });

    // main.tsx mounts the app inside StrictMode. Its dev-only second effect run used to look like
    // a navigation to the settled flag, dropping a keyboard reader onto <main> before they had
    // done anything — exactly the first-paint steal the flag exists to prevent.
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );

    await screen.findAllByRole('listitem');
    expect(document.activeElement).toBe(document.body);
  });

  it('keeps Tab inside the open drawer, which covers the page behind it', async () => {
    answerRoutes({
      '/api/courses/FSSE/release': importedRelease(),
      '/api/courses/FSSE/resume-point': { state: 'none' },
      '/api/courses': courseList,
    });

    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: /navigation/i }));
    const sidebar = screen.getByRole('navigation', { name: /sections/i });
    // Two course links, so first and last are different stops.
    await waitFor(() => expect(within(sidebar).getAllByRole('link')).toHaveLength(2));
    const destinations = within(sidebar).getAllByRole('link');
    const first = destinations[0] as HTMLElement;
    const last = destinations.at(-1) as HTMLElement;

    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(first);

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
  });
});
