# The sidebar lists the courses

The sidebar has four destinations: Learn, Practice, Reviews and Progress. Only Learn leads to built
work. The other three are standby pages from `visual-design-integration.md` decision 5, and each
names a milestone that has since finished, so each now says something false. The work those
milestones built lives in the lesson pages and the course dashboard, not on these pages.

Decided with the owner on 2026-11-30:

- **One page is needed: Learn.** Every task the app supports happens inside a lesson or on a course
  dashboard. Practice, Reviews and Progress are removed, pages and addresses both. This reverses
  decision 5 of `visual-design-integration.md`.
- **The courses replace Learn.** The sidebar lists one link per course, each leading to its
  dashboard. There is no separate Learn entry.
- **The current-course block folds into the list.** Each entry shows its lesson count. The audience
  line stays on the course list page and the dashboard.
- **Reviews comes back only with the review loop.** Author feedback (W-04 to W-06, "Beyond the
  checkpoint" in the roadmap) is the one job that needs a page of its own. It is not scheduled.

## Acceptance criteria

- **SC1** The sidebar (`nav` named "Sections") lists one link per course under the label
  `COURSES`, in the order `/api/courses` gives, each linking to `/courses/:courseId`. It has no
  other destination links: no Learn, Practice, Reviews or Progress.
- **SC2** On a course's dashboard, that course's link carries `aria-current="page"`. On a lesson in
  that course, the course's link carries `aria-current="true"`: the reader is inside the course,
  not on the page the link opens. Exactly one link is marked in both cases. On `/`, on an unknown
  address and on an unknown course, no course link is marked.
- **SC3** An imported course's entry shows its lesson count ("15 lessons", "1 lesson"). A refused
  course's entry stays listed and linked, and says "Not loaded" instead of a count; its dashboard
  already shows the importer's reason.
- **SC4** The `CURRENT COURSE` block is gone. No release audience appears in the sidebar.
- **SC5** The course list is asked for once per load and shared by the sidebar and the course list
  page. On `/` the only request is `/api/courses`. On a course page, the requests are
  `/api/courses` plus that course's own (C14 of `multi-course.md` narrowed to allow exactly this
  one request outside the course).
- **SC6** While the list is being read, the sidebar shows no course links and invents none. If the
  list cannot be read (no answer, a non-200 status, or a body without a `courses` array), the
  sidebar says "The course list did not load." and the page itself still renders.
- **SC7** `/practice`, `/reviews` and `/progress` get the "no page at this address" page. The
  standby page, its route kind and its screenshots are removed.
- **SC8** Following a course link from the sidebar opens that course's dashboard, closes the drawer
  and moves focus to `main`, as following Learn did.
- **SC9** The `IN THIS LESSON` contents list still shows on a lesson and disappears after leaving it
  for a dashboard.
- **SC10** When the drawer opens with no links in it (the list is being read or did not load, and
  no lesson outline is showing), focus goes to the drawer itself and Tab and Shift+Tab stay there.
  If the list arrives while the drawer is open, focus stays where it is. Learn was always a link to focus; the
  course links are not, so this edge is new with this slice.

## Tests retired or rewritten

These assert decision 5 or the Learn link, which this slice removes by the owner's decision. None
is changed to make an implementation pass; each is replaced by the SC criterion named.

- `StandbyPage.test.tsx` — deleted (P1, P2). Replaced by SC7.
- `route.test.ts` — the three standby addresses now parse as `unknown` (SC7).
- `Shell.test.tsx` — S2 (four destinations) and S3 (Learn marked) become SC1 and SC2. The three
  tests that clicked Practice or Reviews now click course links (SC8), and the Tab-trap test serves
  the course list so it has two links to cycle. D2's sidebar half (count and audience from the
  release) is retired by SC3 and SC4: the count now comes from the course list.
- `courses.test.tsx` — the Learn-link and `CURRENT COURSE` assertions become SC1–SC4. The C14
  request check allows `/api/courses` (SC5). The "Learn from outside any course" test goes with
  the standby pages.
- `lessonNavigation.test.tsx` — N5 leaves the lesson by a course link instead of Practice (SC9).
- `tools/screenshots.mjs` — the three standby captures are removed and `/` is captured instead.

## Assumptions

- The course list is read once per app load, not refreshed. Courses are imported at server start,
  so the list cannot change while the app is open.
- No ADR: decision 5 was a spec decision, and its reversal is recorded here and in
  `visual-design-integration.md`.
