import type { CourseListView } from './courseList.js';
import { ArrowRightIcon } from './icons.js';
import { RouteLink } from './RouteLink.js';
import { courseHref } from './route.js';

/**
 * The home page once the app serves more than one course (multi-course C10): one card per course,
 * in config order, each opening that course's dashboard.
 *
 * A refused course keeps its card and shows the importer's own reason in place of its size, so the
 * owner sees which course is missing and why, rather than a list that silently got shorter.
 *
 * The list is read by `App`, which shares it with the sidebar, so this page never asks again.
 */
export function CourseListPage({ list }: { readonly list: CourseListView }) {
  if (list.state === 'reading') return <p role="status">Reading the courses…</p>;
  if (list.state === 'unavailable') {
    return (
      <p role="alert" className="notice notice-bad">
        The local app did not answer: {list.reason}
      </p>
    );
  }
  if (list.state === 'unreadable') {
    return (
      <p role="alert" className="notice notice-bad">
        The app answered in a shape this page cannot read.
      </p>
    );
  }

  return (
    <>
      <header className="page-title">
        <div>
          <p className="eyebrow">YOUR COURSES</p>
          <h1>Choose a course.</h1>
          <p className="lede">Each course has its own lessons, in its own order.</p>
        </div>
      </header>

      <ul className="course-list">
        {list.courses.map((course) => (
          <li className="card course-card" key={course.courseId}>
            <h2>
              <RouteLink href={courseHref(course.courseId)}>
                {course.title}
                <ArrowRightIcon />
              </RouteLink>
            </h2>
            {course.state === 'imported' ? (
              <>
                {course.audience && <p>{course.audience}</p>}
                <p className="fine">
                  {course.lessonCount} {course.lessonCount === 1 ? 'lesson' : 'lessons'}
                </p>
              </>
            ) : (
              <p role="alert" className="notice notice-bad">
                {course.failure.message}
              </p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
