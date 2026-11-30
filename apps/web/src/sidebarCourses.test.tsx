import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from './App.js';
import { lessonDetail } from './testkit/apiFixture.js';
import { courseList, qaLesson, qaRelease } from './testkit/courseFixture.js';

/**
 * Criteria SC1–SC7 in docs/specs/sidebar-courses.md: the sidebar lists the courses, and nothing
 * else, in place of Learn, Practice, Reviews and Progress.
 */

type Answer = { readonly status?: number; readonly body: unknown } | 'never' | 'refused';

/** Answers by exact path and records every URL asked for. Unknown paths get a 404. */
function answerExactly(answers: Readonly<Record<string, Answer>>): string[] {
  const asked: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      asked.push(url);
      const answer = answers[url];
      if (answer === 'never') return new Promise<Response>(() => {});
      if (answer === 'refused') throw new TypeError('Failed to fetch');
      return new Response(JSON.stringify(answer?.body ?? { error: 'not_found' }), {
        status: answer ? (answer.status ?? 200) : 404,
        headers: { 'content-type': 'application/json' },
      });
    }),
  );
  return asked;
}

/** The QA course's dashboard, which needs its release and its resume point. */
const qaDashboard = {
  '/api/courses/QAAE/release': { body: qaRelease },
  '/api/courses/QAAE/resume-point': { body: { state: 'none' } },
} as const;

const qaLessonPage = {
  '/api/courses/QAAE/release': { body: qaRelease },
  '/api/courses/QAAE/resume-point': { body: { state: 'set' } },
  '/api/courses/QAAE/lessons/LS-Q01-01': {
    body: {
      ...lessonDetail(1),
      release: { releaseId: 'QAAE-LESSON-01', version: '1.0.0-draft' },
      lesson: { ...lessonDetail(1).lesson, ...qaLesson },
      activities: [],
      responses: [],
      labKit: null,
      previous: null,
      next: null,
    },
  },
} as const;

function at(path: string): void {
  window.history.replaceState({}, '', path);
}

function sidebar(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Sections' });
}

/** The sidebar's links that lead somewhere, leaving out a lesson's own contents anchors. */
function destinationLinks(): HTMLElement[] {
  return within(sidebar())
    .queryAllByRole('link')
    .filter((link) => !(link.getAttribute('href') ?? '').startsWith('#'));
}

async function courseLinksAppear(count = 2): Promise<HTMLElement[]> {
  await waitFor(() => expect(destinationLinks()).toHaveLength(count));
  return destinationLinks();
}

function marked(): HTMLElement[] {
  return destinationLinks().filter((link) => link.hasAttribute('aria-current'));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  at('/');
});

describe('the sidebar lists the courses (SC1, SC3, SC4)', () => {
  it('lists one link per course, in the order the app gives, and no other destination', async () => {
    answerExactly({ '/api/courses': { body: courseList }, ...qaDashboard });
    at('/courses/QAAE');

    render(<App />);

    const links = await courseLinksAppear();
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/courses/FSSE',
      '/courses/QAAE',
    ]);
    expect(links[0]?.textContent).toContain('Full-Stack Software Engineering');
    expect(links[1]?.textContent).toContain('QA Automation Engineering');
    expect(within(sidebar()).getByText('COURSES')).toBeTruthy();
    for (const gone of [/^learn$/i, /^practice$/i, /^reviews$/i, /^progress$/i]) {
      expect(within(sidebar()).queryByRole('link', { name: gone })).toBeNull();
    }
  });

  it('follows the list the app gives, not a fixed pair or an alphabetical order', async () => {
    const [fsse, qa] = courseList.courses;
    answerExactly({
      '/api/courses': {
        body: {
          courses: [
            qa,
            {
              courseId: 'ZZ-9',
              title: 'Another course',
              state: 'imported',
              audience: null,
              lessonCount: 0,
            },
            fsse,
          ],
        },
      },
    });
    at('/');

    render(<App />);

    const links = await courseLinksAppear(3);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/courses/QAAE',
      '/courses/ZZ-9',
      '/courses/FSSE',
    ]);
    expect(links[1]?.textContent).toContain('Another course');
    expect(links[1]?.textContent).toContain('0 lessons');
  });

  it('shows each imported course’s lesson count, singular for one', async () => {
    answerExactly({ '/api/courses': { body: courseList }, ...qaDashboard });
    at('/courses/QAAE');

    render(<App />);

    const [fsse, qa] = await courseLinksAppear();
    expect(fsse?.textContent).toContain('15 lessons');
    expect(qa?.textContent).toContain('1 lesson');
    expect(qa?.textContent).not.toContain('1 lessons');
  });

  it('keeps a refused course listed and linked, saying it is not loaded instead of a count', async () => {
    answerExactly({
      '/api/courses': {
        body: {
          courses: [
            courseList.courses[0],
            {
              courseId: 'QAAE',
              title: 'QA Automation Engineering',
              state: 'failed',
              failure: { code: 'manifest_missing', message: 'No manifest.', file: null },
            },
          ],
        },
      },
    });
    at('/');

    render(<App />);

    const [, qa] = await courseLinksAppear();
    expect(qa?.getAttribute('href')).toBe('/courses/QAAE');
    expect(qa?.textContent).toContain('Not loaded');
    expect(qa?.textContent).not.toMatch(/\d+ lesson/);
  });

  it('has no current-course block and no release audience', async () => {
    answerExactly({ '/api/courses': { body: courseList }, ...qaDashboard });
    at('/courses/QAAE');

    render(<App />);

    await courseLinksAppear();
    // Wait for the release too, which is what the old block was drawn from.
    await screen.findByRole('link', { name: /The test you run by hand/ });
    const text = sidebar().textContent ?? '';
    expect(text).not.toContain('CURRENT COURSE');
    expect(text).not.toContain('Experienced manual testers');
    expect(text).not.toContain('Introductory HTTP learners');
  });
});

describe('which course is current (SC2)', () => {
  it('marks the course as the page on its dashboard, and only that one', async () => {
    answerExactly({ '/api/courses': { body: courseList }, ...qaDashboard });
    at('/courses/QAAE');

    render(<App />);

    await courseLinksAppear();
    expect(marked().map((link) => link.getAttribute('href'))).toEqual(['/courses/QAAE']);
    expect(marked()[0]?.getAttribute('aria-current')).toBe('page');
  });

  it('marks the course as current, not as the page, while one of its lessons is open', async () => {
    answerExactly({ '/api/courses': { body: courseList }, ...qaLessonPage });
    at('/courses/QAAE/lessons/LS-Q01-01');

    render(<App />);

    await courseLinksAppear();
    expect(marked().map((link) => link.getAttribute('href'))).toEqual(['/courses/QAAE']);
    expect(marked()[0]?.getAttribute('aria-current')).toBe('true');
  });

  it.each([
    ['the course list', '/'],
    ['an unknown address', '/nowhere'],
  ])('marks no course on %s', async (_, path) => {
    answerExactly({ '/api/courses': { body: courseList } });
    at(path);

    render(<App />);

    await courseLinksAppear();
    expect(marked()).toHaveLength(0);
  });

  it('still marks a refused course as the page on its own dashboard', async () => {
    answerExactly({
      '/api/courses': {
        body: {
          courses: [
            courseList.courses[0],
            {
              courseId: 'QAAE',
              title: 'QA Automation Engineering',
              state: 'failed',
              failure: { code: 'manifest_missing', message: 'No manifest.', file: null },
            },
          ],
        },
      },
      '/api/courses/QAAE/release': {
        body: {
          state: 'failed',
          failure: { code: 'manifest_missing', message: 'No manifest.', file: null },
        },
      },
    });
    at('/courses/QAAE');

    render(<App />);

    await courseLinksAppear();
    await waitFor(() =>
      expect(marked().map((link) => link.getAttribute('href'))).toEqual(['/courses/QAAE']),
    );
    expect(marked()[0]?.getAttribute('aria-current')).toBe('page');
  });

  it('marks no course on a course the server does not have', async () => {
    answerExactly({
      '/api/courses': { body: courseList },
      '/api/courses/NOPE/release': {
        status: 404,
        body: { error: 'course_not_found', message: 'There is no course NOPE.' },
      },
    });
    at('/courses/NOPE');

    render(<App />);

    await screen.findByRole('heading', { level: 1, name: /no page at this address/i });
    await courseLinksAppear();
    expect(marked()).toHaveLength(0);
  });
});

describe('one course list for the whole app (SC5)', () => {
  it('asks once on the course list, where the page and the sidebar both draw from it', async () => {
    const asked = answerExactly({ '/api/courses': { body: courseList } });
    at('/');

    render(<App />);

    await courseLinksAppear();
    await within(screen.getByRole('main')).findByRole('link', { name: /QA Automation/ });
    expect(asked).toEqual(['/api/courses']);
  });

  it('does not ask again when the reader moves between pages', async () => {
    const asked = answerExactly({ '/api/courses': { body: courseList }, ...qaDashboard });
    at('/');

    render(<App />);

    const [, qa] = await courseLinksAppear();
    fireEvent.click(qa as HTMLElement);
    await screen.findByRole('link', { name: /The test you run by hand/ });
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByRole('link', {
        name: 'Kata',
      }),
    );
    await within(screen.getByRole('main')).findByRole('link', { name: /QA Automation/ });

    expect(asked.filter((url) => url === '/api/courses')).toHaveLength(1);
  });

  it('asks for the list once on a dashboard, beside the course’s own requests', async () => {
    const asked = answerExactly({ '/api/courses': { body: courseList }, ...qaDashboard });
    at('/courses/QAAE');

    render(<App />);

    await courseLinksAppear();
    await screen.findByRole('link', { name: /The test you run by hand/ });
    expect(asked.filter((url) => url === '/api/courses')).toHaveLength(1);
    expect(
      asked
        .filter((url) => url !== '/api/courses')
        .every((url) => url.startsWith('/api/courses/QAAE/')),
    ).toBe(true);
  });

  it('asks for the list once on a lesson page, beside the course’s own requests', async () => {
    const asked = answerExactly({ '/api/courses': { body: courseList }, ...qaLessonPage });
    at('/courses/QAAE/lessons/LS-Q01-01');

    render(<App />);

    await courseLinksAppear();
    await screen.findByRole('heading', { level: 1, name: /The test you run by hand/ });
    expect(asked.filter((url) => url === '/api/courses')).toHaveLength(1);
    expect(
      asked
        .filter((url) => url !== '/api/courses')
        .every((url) => url.startsWith('/api/courses/QAAE/')),
    ).toBe(true);
  });
});

describe('when the course list is not there (SC6)', () => {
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
