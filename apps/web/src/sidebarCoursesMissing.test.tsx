import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { App } from './App.js';
import { courseList } from './testkit/courseFixture.js';
import {
  answerExactly,
  at,
  destinationLinks,
  qaDashboard,
  sidebar,
  type Answer,
} from './testkit/sidebarHarness.js';

/**
 * Criteria SC6 and SC7 in docs/specs/sidebar-courses.md: the sidebar when the course list is not
 * there, and the standby addresses that are gone.
 */

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  at('/');
});

describe('when the course list is not there (SC6)', () => {
  // Code review 2026-11-30: read once per load, a list that failed stayed failed until a reload.
  it('asks again on the next page the reader opens after the list failed', async () => {
    const asked: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        asked.push(url);
        if (url === '/api/courses' && asked.filter((u) => u === url).length === 1) {
          throw new TypeError('Failed to fetch');
        }
        const answer =
          url === '/api/courses'
            ? { body: courseList }
            : qaDashboard[url as keyof typeof qaDashboard];
        return new Response(JSON.stringify(answer?.body ?? { error: 'not_found' }), {
          status: answer ? 200 : 404,
        });
      }),
    );
    at('/nowhere');

    render(<App />);
    await within(sidebar()).findByText('The course list did not load.');

    window.history.pushState({}, '', '/courses/QAAE');
    window.dispatchEvent(new PopStateEvent('popstate'));

    await waitFor(() => expect(destinationLinks()).toHaveLength(2));
    expect(sidebar().textContent).not.toContain('did not load');
    expect(asked.filter((url) => url === '/api/courses')).toHaveLength(2);
  });

  it('says the list did not load when the answer is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const answer = qaDashboard[url as keyof typeof qaDashboard];
        if (answer) return new Response(JSON.stringify(answer.body), { status: 200 });
        return new Response('<html>proxy error</html>', { status: 200 });
      }),
    );
    at('/courses/QAAE');

    render(<App />);

    await screen.findByRole('link', { name: /The test you run by hand/ });
    await within(sidebar()).findByText('The course list did not load.');
    expect(destinationLinks()).toHaveLength(0);
  });

  it('shows no course links while the list is being read, and the page still renders', async () => {
    answerExactly({ '/api/courses': 'never', ...qaDashboard });
    at('/courses/QAAE');

    render(<App />);

    await screen.findByRole('link', { name: /The test you run by hand/ });
    expect(destinationLinks()).toHaveLength(0);
    expect(sidebar().textContent).not.toContain('did not load');
  });

  it.each<[string, Answer]>([
    ['no answer', 'refused'],
    ['a server error', { status: 500, body: { error: 'boom' } }],
    ['a body without a courses array', { body: { courses: 'none' } }],
    ['an empty body', { body: {} }],
    ['a course without an id or a title', { body: { courses: [{ state: 'imported' }] } }],
  ])('says the list did not load on %s, and the page still renders', async (_, answer) => {
    answerExactly({ '/api/courses': answer, ...qaDashboard });
    at('/courses/QAAE');

    render(<App />);

    await screen.findByRole('link', { name: /The test you run by hand/ });
    await within(sidebar()).findByText('The course list did not load.');
    expect(destinationLinks()).toHaveLength(0);
  });
});

describe('the standby pages are gone (SC7)', () => {
  it.each(['/practice', '/reviews', '/progress'])('%s has no page', async (path) => {
    answerExactly({ '/api/courses': { body: courseList } });
    at(path);

    render(<App />);

    expect(
      await screen.findByRole('heading', { level: 1, name: /no page at this address/i }),
    ).toBeTruthy();
  });
});
