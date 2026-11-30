import { expect, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { lessonDetail } from './apiFixture.js';
import { qaLesson, qaRelease } from './courseFixture.js';

/**
 * Shared by the sidebar course-list tests (docs/specs/sidebar-courses.md): an exact-path fetch
 * stub, the QA course's pages, and readers for the sidebar's course links.
 */

export type Answer = { readonly status?: number; readonly body: unknown } | 'never' | 'refused';

/** Answers by exact path and records every URL asked for. Unknown paths get a 404. */
export function answerExactly(answers: Readonly<Record<string, Answer>>): string[] {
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
export const qaDashboard = {
  '/api/courses/QAAE/release': { body: qaRelease },
  '/api/courses/QAAE/resume-point': { body: { state: 'none' } },
} as const;

export const qaLessonPage = {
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

export function at(path: string): void {
  window.history.replaceState({}, '', path);
}

export function sidebar(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Sections' });
}

/** The sidebar's links that lead somewhere, leaving out a lesson's own contents anchors. */
export function destinationLinks(): HTMLElement[] {
  return within(sidebar())
    .queryAllByRole('link')
    .filter((link) => !(link.getAttribute('href') ?? '').startsWith('#'));
}

export async function courseLinksAppear(count = 2): Promise<HTMLElement[]> {
  await waitFor(() => expect(destinationLinks()).toHaveLength(count));
  return destinationLinks();
}

export function marked(): HTMLElement[] {
  return destinationLinks().filter((link) => link.hasAttribute('aria-current'));
}
