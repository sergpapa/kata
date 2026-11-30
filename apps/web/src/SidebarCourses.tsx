import type { CourseListView } from './courseList.js';
import { BookIcon } from './icons.js';
import { RouteLink } from './RouteLink.js';
import { courseHref, type Route } from './route.js';

/**
 * The sidebar's one destination group: the courses (docs/specs/sidebar-courses.md SC1–SC6).
 *
 * While the list is being read the group is empty rather than guessed at; if it cannot be read,
 * it says so, and the page beside it carries on. Each entry carries its size, which is what the
 * retired current-course block used to say about one course.
 */
export function SidebarCourses({
  route,
  list,
  onNavigate,
}: {
  readonly route: Route;
  readonly list: CourseListView;
  /** Called when an entry is followed, so the drawer can close. */
  readonly onNavigate: () => void;
}) {
  return (
    <>
      <p className="eyebrow sidebar-group-label">COURSES</p>
      {list.state === 'listed' && (
        <ul className="nav-list">
          {list.courses.map((course) => (
            <li key={course.courseId}>
              <RouteLink
                href={courseHref(course.courseId)}
                className="nav-button"
                aria-current={currentness(route, course.courseId)}
                onNavigate={onNavigate}
              >
                <BookIcon />
                <span className="nav-course">
                  <span>{course.title}</span>
                  <span className="nav-course-size">
                    {course.state === 'imported'
                      ? `${course.lessonCount} ${course.lessonCount === 1 ? 'lesson' : 'lessons'}`
                      : 'Not loaded'}
                  </span>
                </span>
              </RouteLink>
            </li>
          ))}
        </ul>
      )}
      {(list.state === 'unavailable' || list.state === 'unreadable') && (
        <p className="sidebar-note">The course list did not load.</p>
      )}
    </>
  );
}

/**
 * `page` on the course's dashboard, which is the page the link opens; `true` on one of its
 * lessons, where the reader is inside the course but not on that page (SC2).
 */
function currentness(route: Route, courseId: string): 'page' | 'true' | undefined {
  if (route.kind === 'course' && route.courseId === courseId) return 'page';
  if (route.kind === 'lesson' && route.courseId === courseId) return 'true';
  return undefined;
}
