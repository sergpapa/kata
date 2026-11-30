import { useEffect, useState } from 'react';
import { useApi, type ApiResult } from './api.js';
import { courseApi } from './course.js';
import { courseListViewOf, type CourseListView } from './courseList.js';
import { CourseListPage } from './CourseListPage.js';
import { DashboardPage } from './DashboardPage.js';
import { LessonPage } from './LessonPage.js';
import { releaseViewOf } from './releaseView.js';
import { RouteLink } from './RouteLink.js';
import { LEGACY_COURSE_ID, lessonHref, replaceAddress, useRoute, type Route } from './route.js';
import { Shell } from './Shell.js';

/**
 * One decision about which page the address names, inside the shell they all share.
 *
 * A course's release is fetched here rather than by its dashboard, because two things need it: the
 * page that lists the lessons, and the sidebar that states which course and release are loaded. A
 * second request for the same answer would be two chances to disagree. Outside a course nothing is
 * asked: there is no release to describe.
 *
 * The course list is fetched here for the same reason, once per load: the sidebar lists the courses
 * on every page, and the course list page draws its cards from the same answer
 * (docs/specs/sidebar-courses.md SC5).
 */
export function App() {
  const route = useRoute();
  const courseId = route.kind === 'course' || route.kind === 'lesson' ? route.courseId : null;
  const answer = useApi(courseId ? `${courseApi(courseId)}/release` : null);
  const release = releaseViewOf(answer);
  const courses = useCourseList(route);

  // The one-course app's lesson address, forwarded in place so a bookmark keeps working and the
  // back button does not land on an address that only forwards again (multi-course C12).
  const legacyLesson = route.kind === 'legacyLesson' ? route.candidateLessonId : null;
  useEffect(() => {
    if (legacyLesson) replaceAddress(lessonHref(LEGACY_COURSE_ID, legacyLesson));
  }, [legacyLesson]);

  const missingCourse = courseId !== null && isCourseNotFound(answer);

  return (
    <Shell route={route} release={courseId && !missingCourse ? release : null} courses={courses}>
      {route.kind === 'home' && <CourseListPage list={courses} />}
      {route.kind === 'course' && !missingCourse && (
        // Keyed by the course, so moving to another course builds a new dashboard rather than
        // drawing this one's resume answer under the other course's lessons for a commit.
        <DashboardPage key={route.courseId} courseId={route.courseId} view={release} />
      )}
      {/* Keyed by course and lesson, so opening another one builds a new page rather than re-using
          this one's state. Without it the foot panels survived the change and drew the previous
          lesson's activity under the new lesson's title for a commit. */}
      {route.kind === 'lesson' && !missingCourse && (
        <LessonPage
          key={`${route.courseId}:${route.candidateLessonId}`}
          courseId={route.courseId}
          candidateLessonId={route.candidateLessonId}
        />
      )}
      {(route.kind === 'unknown' || missingCourse) && (
        <NoPageHere path={route.kind === 'unknown' ? route.path : window.location.pathname} />
      )}
    </Shell>
  );
}

/**
 * The course list, asked once per load (SC5) and asked again on the reader's next page only if the
 * last answer failed: an API that was restarting when the app loaded would otherwise leave the
 * sidebar and the course list page broken until a full reload (code review 2026-11-30).
 */
function useCourseList(route: Route): CourseListView {
  const [attempt, setAttempt] = useState(0);
  const courses = courseListViewOf(useApi('/api/courses', attempt));
  const failed = courses.state === 'unavailable' || courses.state === 'unreadable';
  const address = routeAddress(route);
  const [failedAt, setFailedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!failed) return;
    if (failedAt === null) setFailedAt(address);
    else if (failedAt !== address) {
      setFailedAt(null);
      setAttempt((count) => count + 1);
    }
  }, [failed, failedAt, address]);

  return courses;
}

/** One string per address, so a move between two pages of the same kind still counts. */
function routeAddress(route: Route): string {
  return JSON.stringify(route);
}

/** The server's own word that the course in the address does not exist. */
function isCourseNotFound(answer: ApiResult): boolean {
  return (
    answer.state === 'answered' &&
    answer.status === 404 &&
    (answer.body as { error?: unknown } | null)?.error === 'course_not_found'
  );
}

function NoPageHere({ path }: { readonly path: string }) {
  return (
    <>
      <h1>There is no page at this address</h1>
      <p>
        Nothing in this app answers to <code>{path}</code>.
      </p>
      <p>
        <RouteLink href="/">All courses</RouteLink>
      </p>
    </>
  );
}
