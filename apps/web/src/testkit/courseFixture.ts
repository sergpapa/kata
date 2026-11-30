import { releaseSummary } from './apiFixture.js';

/**
 * The two courses the app serves, as `/api/courses` and the QA course's `/release` answer them.
 * Shared by the multi-course tests and the sidebar's course-list tests, so both read the same
 * titles, counts and audiences.
 */

export const courseList = {
  courses: [
    {
      courseId: 'FSSE',
      title: 'Full-Stack Software Engineering',
      state: 'imported',
      audience: 'Introductory HTTP learners',
      lessonCount: 15,
    },
    {
      courseId: 'QAAE',
      title: 'QA Automation Engineering',
      state: 'imported',
      audience: 'Experienced manual testers',
      lessonCount: 1,
    },
  ],
};

export const qaLesson = {
  order: 1,
  candidateLessonId: 'LS-Q01-01',
  contentVersion: '1.0.0-draft',
  documentId: 'QAAE-STUDENT-01',
  module: 'Q01',
  displayTitle: 'Lesson 1: The test you run by hand',
  manifestTitle: 'Lesson 1: The test you run by hand',
  sourcePath: 'lessons/QAAE_Lesson_01_Student_Edition_v1.md',
  sha256: 'c'.repeat(64),
  labId: null,
};

export const qaRelease = {
  state: 'imported',
  course: { courseId: 'QAAE', title: 'QA Automation Engineering' },
  release: {
    ...releaseSummary,
    releaseId: 'QAAE-LESSON-01',
    audience: 'Experienced manual testers',
  },
  lessons: [qaLesson],
};
