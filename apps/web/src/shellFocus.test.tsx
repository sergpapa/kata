import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from './App.js';
import { parseRoute } from './route.js';
import { answerRoutes, importedRelease } from './testkit/apiFixture.js';
import { courseList, qaRelease } from './testkit/courseFixture.js';

/**
 * Where focus lands in the shell when the page changes. Split out of `Shell.test.tsx` for the
 * ~350-line guidance; criteria S5–S6 of docs/specs/visual-design-integration.md and SC8 of
 * docs/specs/sidebar-courses.md.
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
