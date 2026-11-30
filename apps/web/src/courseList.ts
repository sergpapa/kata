import type { ApiResult } from './api.js';
import type { CourseCard } from './releaseTypes.js';

/**
 * The `/api/courses` answer, read once for the whole app (docs/specs/sidebar-courses.md SC5): the
 * sidebar and the course list page draw from the same answer, so they cannot disagree.
 *
 * Every entry is checked before any is shown. One malformed entry makes the whole list unreadable
 * rather than a list that silently got shorter, which is the failure the course cards were built
 * to refuse (multi-course C10).
 */
export type CourseListView =
  | { readonly state: 'reading' }
  | { readonly state: 'listed'; readonly courses: readonly CourseCard[] }
  | { readonly state: 'unavailable'; readonly reason: string }
  | { readonly state: 'unreadable' };

export function courseListViewOf(answer: ApiResult): CourseListView {
  if (answer.state === 'reading') return answer;
  if (answer.state === 'unavailable') return answer;
  const courses = (answer.body as { courses?: unknown } | null)?.courses;
  if (answer.status !== 200 || !Array.isArray(courses) || !courses.every(isCourseCard)) {
    return { state: 'unreadable' };
  }
  return { state: 'listed', courses };
}

function isCourseCard(value: unknown): value is CourseCard {
  if (typeof value !== 'object' || value === null) return false;
  const card = value as Record<string, unknown>;
  if (typeof card.courseId !== 'string' || typeof card.title !== 'string') return false;
  if (card.state === 'imported') {
    // The audience is drawn as text on the course list page; anything else there would throw.
    const audience = card.audience;
    return (
      typeof card.lessonCount === 'number' && (audience === null || typeof audience === 'string')
    );
  }
  if (card.state === 'failed') {
    return typeof (card.failure as { message?: unknown } | null)?.message === 'string';
  }
  return false;
}
