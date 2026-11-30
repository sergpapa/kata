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
  page. Only after a failed answer is it asked again, on the reader's next page. On `/` the only request is `/api/courses`. On a course page, the requests are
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

## Slice record

- 2026-11-30. Spec agreed with the owner: the courses replace Learn; the current-course block folds
  into the list. Built on branch `sidebar-courses` from `main`.
- **test-guardian PRE: FAIL, 10 findings.** Taken before the test commit (`d97b7b4`): the
  same-kind focus test started on a different kind and could not catch its own bug; a fixed
  two-course list could pass SC1 (a reversed three-course list added); SC5 checked only first
  paint (a navigation test added); SC10 lacked the reading state and Shift+Tab; a race in the C14
  course-switch test; thin malformed-body coverage; SC8 did not check the page opened; SC2 lacked a
  refused course's dashboard. Not taken: the owner's uncommitted scrollbar work in the tree (kept
  out of every commit), and "StandbyPage.tsx still exists" (removed by the implementation;
  typecheck enforces the route kind).
- **Implementation (`5a10179`).** Two tests missed by the retirement list were rewritten: the
  dashboard totals test lost its "3 lessons" half, which only the retired sidebar block ever said,
  and the unsaved-guard drawer test taps a course link instead of Practice.
- **test-guardian POST: PASS.** The split is a pure move; the dashboard claim was verified. Its
  low finding (the remaining dashboard negatives are nearly vacuous now that the page prints no
  total) is accepted: the page has no total left to guard.
- **`/code-review` at medium: 2 important, 5 nits.** Taken, test-first for both important ones:
  Shift+Tab escaped the drawer when the list arrived while the drawer itself held focus; a failed
  list was never asked again until a reload, so SC5 now reads "once per load, and again on the
  next page only after a failure". Nits taken: audience validated; dead `.standby-card` CSS and a
  stale comment removed; `visual-design-integration.md` decision 5, S2, S3 and P marked
  superseded; the `nav` is focusable only while the drawer is open, with a deliberate focus ring.
  Not taken: `toSorted` in `DashboardPage.tsx` and `placeActivities.ts`. Those edits appeared in
  the working tree mid-slice from outside this session and are not part of it; reported to the
  owner, left uncommitted.
- **Design review: ship with nits.** Taken: the `COURSES` label and the failure note start on the
  course icons' line (1.75rem), and long titles wrap anywhere. Accepted as is: the lime marker's
  inset from the sidebar edge (the existing pattern) and uneven row heights for wrapped titles.
- **Known and not fixed:** `lessonRegionNames.test.tsx` "Practice B" fails about 1 run in 10 under
  load, as recorded in the roadmap on 2026-11-24. Reproduced only with other heavy files running
  beside it (0 of 20 alone); its signature is a missing element, not a wrong value.
