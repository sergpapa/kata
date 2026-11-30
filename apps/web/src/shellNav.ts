import type { ReleaseView } from './releaseTypes.js';
import { courseHref, type Route } from './route.js';

/**
 * What the shell says about where the reader is: the breadcrumb trail and the course it names.
 * Split out of `Shell.tsx` when the second course pushed it past the ~350-line guidance; these are
 * pure functions of the address and the release, and the shell's own job is focus, the drawer and
 * layout. The sidebar's destinations are the courses themselves (`SidebarCourses.tsx`).
 */

/** One breadcrumb. A crumb with an address is a way back; the last one is where the reader is. */
export interface Crumb {
  readonly text: string;
  readonly href?: string;
  /** The course's own crumb, which stays visible on a phone where the rest of the trail is hidden. */
  readonly course?: boolean;
}

/**
 * The trail always starts at Kata, the product, which leads to the course list, and inside a
 * course names the course second (design review 2026-11-03): on a phone the sidebar is a closed
 * drawer, and the trail is the only place the reader can see which course they are in.
 */
export function trailFor(
  route: Route,
  pageName: string | null,
  courseTitle: string | null,
): readonly Crumb[] {
  const home: Crumb = { text: 'Kata', href: '/' };
  if (route.kind === 'home') return [{ text: 'Kata' }, { text: 'Courses' }];
  if (route.kind === 'course') {
    return [
      home,
      { text: courseTitle ?? route.courseId, course: true },
      { text: 'Learning workspace' },
    ];
  }
  if (route.kind === 'lesson') {
    return [
      home,
      { text: courseTitle ?? route.courseId, href: courseHref(route.courseId), course: true },
      // The key until the lesson answers with its authored title: truthful, and already in the
      // address bar, so it is not new information the reader has to decode.
      { text: pageName ?? route.candidateLessonId },
    ];
  }
  return [home, { text: 'Not found' }];
}

/** The loaded course's title, for the trail. Nothing outside a course, where no release was asked for. */
export function courseTitleOf(release: ReleaseView | null): string | null {
  return release?.state === 'imported' ? release.course.title : null;
}
