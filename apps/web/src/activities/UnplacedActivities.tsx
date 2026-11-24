import { LessonMarkdown } from '../markdown/LessonMarkdown.js';
import type { StoredResponse } from '../releaseTypes.js';
import { ActivityPanel } from './ActivityPanel.js';
import type { UnplacedActivity } from './placeActivities.js';
import type { LessonContext } from './recoveryFile.js';

/**
 * Whether two reports name the same activities, unplaced for the same reasons. The renderer hands
 * back a fresh array every pass, so without this the page would store each one and re-render for
 * ever.
 */
export function sameActivities(
  left: readonly UnplacedActivity[],
  right: readonly UnplacedActivity[],
): boolean {
  return (
    left.length === right.length &&
    left.every(
      (entry, index) =>
        entry.activity.activityId === right[index]?.activity.activityId &&
        entry.reason === right[index]?.reason,
    )
  );
}

/**
 * The activities the body could not carry, at the foot of the lesson rather than dropped.
 *
 * This is the guard path, not the expected one: all 45 activities in the shipped release name a
 * heading their lesson has. A release that renames one still reads, and the reader is told which
 * section the activity was written for (docs/specs/activity-placement.md, U1–U3).
 */
export function UnplacedActivities({
  unplaced,
  responses,
  lessonContext,
}: {
  readonly unplaced: readonly UnplacedActivity[];
  readonly responses: readonly StoredResponse[];
  readonly lessonContext: LessonContext;
}) {
  if (unplaced.length === 0) return null;

  return (
    <section className="activity-foot" aria-label="Activities with no section on this page">
      {unplaced.map(({ activity, reason }) => (
        <ActivityPanel
          key={activity.activityId}
          activity={activity}
          headingText={null}
          notPlaced={reason}
          responses={responses}
          lessonContext={lessonContext}
        >
          {/* The one place the prompt is rendered, and only when the section is genuinely absent.
              An ambiguous heading means the section IS on the page — twice — so showing the
              prompt would put the authored excerpt there a third time, which is exactly what the
              activity file's own presentation rule forbids. No ids either: a second Markdown pass
              slugs independently of the body's. */}
          {reason === 'heading_missing' && (
            <div className="activity-prompt">
              <LessonMarkdown
                markdown={activity.promptMarkdown}
                headingIds={false}
                place={`the prompt for ${activity.title}`}
              />
            </div>
          )}
        </ActivityPanel>
      ))}
    </section>
  );
}
