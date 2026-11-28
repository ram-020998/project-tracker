# 56-07 — Application page: grouped navigation

> **Status:** SPEC-DRAFTED 2026-11-25; the 56-02 verdict is folded in (2026-11-26: **direction B**, D19). Repo:
> genesis (`web/`). Parent: `specs/phase-56-ui-modernisation.md`. Built by **genesis-dev** after 56-03 and 56-05. The
> approved drawing is the reference: `web/src/dev/mockups/phase56/app-page.tsx` (direction B) at genesis `94ed1174`.

## 1. Navigation model (D9)

- One config, `web/src/features/applications/appSections.ts`, lists the groups and sections in order:
  - **Understand:** `overview`, `business-map`, `object-wiki`
  - **Build:** `features`, `business-artifacts`
  - **Quality:** `testing`, `test-impact`
  - **Operate:** `syncs`, `releases`
  
  Each section has `{id, label, icon, group, element}`, where `id` = today's `?tab=` value. Adding a tab means adding
  one entry.
- **Links keep working:**
  - `?tab=<id>` still selects the section (`ApplicationDetail.tsx:34-57`).
  - An unknown id falls back to the default.
  - `…/wiki` still redirects.
  - Every sub-route outside the tabs is untouched (`app/router.tsx:~96-110`).
  - A test walks every id and every in-app link that builds `?tab=`. The dev lists those links (L-094).
- The default section stays `business-map` (D19), so opening the page lands on Understand → Business Map.

## 2. Layout (direction B, D19)

- **Header, one row:**
  - The name, release badge and regression badge (`RegressionBadge`, unchanged here).
  - 4 key stats: **Objects**, **Open features**, **Stories in progress** and **Last sync**, read from
    `GET /applications/{uuid}` (the 56-05 §4 fields, L-039).
  - The actions on the right: Refresh, Full sync, Untrack. They stay on the same row at 1280 px; 56-02 found them
    wrapping and fixed it.
- **Group tabs:** Understand · Build · Quality · Operate, each with a count of its sections. Below them is a sub-tab
  row of the selected group's sections.
  - A group with one section hides the sub-tab row.
  - Use Radix Tabs as today, with roving focus inside each row.
  - Selecting a group opens its first section, or the section last used in that group in this session.
  - The active state uses the `--primary-subtle` token from 56-06 §4 (L-123).
  - With 15 sections (stubbed in a test), both rows still fit or scroll sideways without wrapping, like the
    `SegmentedControl` rule in D22.
- **Confirms:** the two raw confirm `Dialog`s at `ApplicationDetail.tsx:143-174` move to the shared `ConfirmDialog`
  (F2), with the same wording.

## 3. Tests and gates

- Vitest + jest-axe: every section reachable by mouse and keyboard; `?tab=` round trip for every id; the `…/wiki`
  redirect; Full sync and Untrack confirms.
- `npm run lint && npm run typecheck && npm test`, then `npm run build` and commit `web/static/` as separate steps
  (L-089).
- Real-browser screenshots at 1280 / 1440 / 1920 px, light and dark, with the longest section labels and with a 15th
  section stubbed in to prove room for growth (L-090).

## As built

**Status:** built 2026-11-28 by genesis-dev; review **SHIP** (no blockers or majors). m1 is fixed in `90cfd65d`; that
fix was not re-reviewed, but it is small, tested (the keyboard test fails without it), and every gate is green after
it. Repo `genesis` (`web/` and one probe script) only. No API, DB or backend change and no new dependency. No ADR
deviation (the reviewer agrees). Live acceptance is 56-09's.

### Commits (genesis `master`, local only; not pushed or tagged; base `36b95b23`)

| sha | what |
|---|---|
| `010f6465` | `appSections.ts`, `AppSectionNav.tsx`, `AppSectionViews.tsx`, the header, both confirms, `appSectionPath` at every link site, the tests, `scripts/probes/phase56-app-page.mjs` |
| `b9459045` | `web/static` rebuilt (69 files) |
| `90cfd65d` | review m1: a group panel that holds a sub-tab row is no Tab stop |
| `c947204d` | `web/static` rebuilt for the fix (68 files) |

Each bundle commit was checked with `git show --stat <sha> -- web/static` in its own call. After each, a fresh build
followed by `git status --short --untracked-files=all` in a later call came back empty (L-089). The reviewer's
out-of-tree build of `b9459045` is identical to the committed `web/static`.

### Changed

- **`features/applications/appSections.ts` (new)** is the one config:
  - `APP_GROUPS` lists Understand, Build, Quality and Operate.
  - `APP_SECTIONS` lists each section as `{id, label, icon, group, element}`, typed `as const satisfies readonly
    AppSection[]`. The id is today's `?tab=` value. `AppSectionId` is derived from the list.
  - Sections in order: Overview, Business Map, Object Wiki · Features, Business Artifacts · Testing, Test Impact ·
    Syncs, Releases.
  - Icons, all already in `icons.ts`: LayoutDashboard, Workflow, BookOpen, Lightbulb, FileText, FlaskConical,
    Crosshair, RefreshCw, Rocket.
  - Helpers:
    - `DEFAULT_SECTION = "business-map"`.
    - `resolveSection`: an absent or unknown id gives the default.
    - `groupSections` groups the sections.
    - `rememberSection` / `openingSection` keep the last-used section per group in sessionStorage under
      `genesis.app-section-by-group`, and ignore a stale id.
  - Every element takes `AppSectionProps {appUuid, detail}`.
- **`AppSectionNav.tsx` (new)** has two rows.
  - **The header card** holds the header row and the Radix group `TabsList` "Application sections".
    - Each group tab's name is `"<Group>, N sections"` (`aria-label`); the visible count is `aria-hidden`. A
      one-section group shows no count.
    - The list is `w-max` inside an `overflow-x-auto` scroller. The tabs are `mb-0 whitespace-nowrap shrink-0` with a
      `ring-inset` focus ring, so the scroller cannot clip the ring.
  - **The sub-tab row** sits in each group's panel: a strip in `surface-2` with a `rounded-b-2xl` border that closes
    the card.
    - It is a Radix `TabsList` "<Group> sections" styled as segments (`w-max`, its own scroller). Each tab has its
      icon, and the active one uses `bg-primary-subtle text-primary`.
    - A one-section group has no sub-tab row: the header card closes itself (`rounded-2xl shadow-e1`) and the group
      panel is the section.
    - A group panel that holds a sub-tab row has `tabIndex -1` (m1).
  - Selecting a group calls `onSelect(openingSection(group).id)`. Radix unmounts inactive panels, as the old tabs did.
- **`ApplicationDetail.tsx`**: the header is one flex row that may wrap, made of three parts.
  - **The title block** (`data-probe=app-title`, `min-w-[13rem] flex-1`) holds the 36 px `grad-brand` tile and the h1,
    which is truncated and carries `title` = name + UUID. Under the h1 is a wrapping badge row: the release
    `Badge tone="primary"` and `RegressionBadge` (unchanged). That badge's own wrapper span becomes `display: contents`,
    so its badges join the row.
  - **`<dl>` stats:**
    - Objects = `overview.coverage.total_objects`, which uses the same `valid_to_sync IS NULL` count as the list's
      `total_objects`.
    - Open features and Stories in progress come from the 56-05 signals on `application`.
    - Last sync = `syncs[0]` (`ORDER BY sync_id DESC`) at `finished_at ?? started_at`, the list's `last_sync` rule, or
      "never".
  - **Actions:** Refresh / Full sync / Untrack, unchanged.
  - The sync-in-progress bar now renders below the card, above the section body.
  - Both confirms use the shared `ConfirmDialog` with the same title, text and button labels: "Start full sync" in
    primary; "Untrack" with `destructive` and `loading`. The text is now a `DialogDescription`.
- **`AppSectionViews.tsx` (new)** holds `OverviewSection`, `SyncsSection` and `ReleasesSection`, moved out of
  `ApplicationDetail.tsx` unchanged except for the props wrapper. They moved because `appSections.ts` imports them and
  `ApplicationDetail` imports `appSections`. `syncLabels.ts` gains `syncTone` (the old local `tone`).
- **`app-signals.ts`** gains `appSectionPath(appUuid, section: AppSectionId, query?)`, which builds
  `/applications/<uuid>?tab=<id>` followed by `&k=<encodeURIComponent(v)>` for each query entry. It imports the id
  type only, so there is no runtime cycle. The uuid is not encoded, as in the links it replaces.

### Every in-app link that builds `?tab=` (L-094) and its test

| site | now | routed in `appSections.test.tsx` |
|---|---|---|
| `app/router.tsx` `WikiRedirect` (`…/wiki`) | `appSectionPath(…, "object-wiki")` | the router's real element, `/applications/<id>/wiki` |
| `object-wiki/ObjectWikiPage.tsx` Back | `appSectionPath(…, "object-wiki")` | its URL |
| `test-design/paths.ts` `impactPath` (used by `TestsSections`) | `appSectionPath(…, "test-impact", {object, objectName})`, same output | with and without an object; the query is kept |
| `testing/paths.ts` `testingViewPath` (used by `LibraryItemPage` ×2, `TestScenarioPage`, `problems.ts`) | `appSectionPath(…, "testing", {view})` | every `TESTING_VIEWS` value |
| `schedules/ScheduleDetailPage.tsx:188` | was a literal, now `testingViewPath(…, "regression")` | covered by the testingViewPath rows |
| `workbench/VerificationDialog.tsx:19` | was a literal, now `testingViewPath(…, "setup")` | covered by the testingViewPath rows |
| `shared/layout/breadcrumbs.ts:142,143,145,165,166` | unchanged literals: `shared/` does not import from `features/` | read from the real `useBreadcrumbs` hook on an item page, an execution page and a regression scenario (5 URLs, counted) |

The reviewer's grep of `web/src` (excluding tests and mockups) finds `?tab=` built only in `appSectionPath` and those
breadcrumbs. No backend code builds `?tab=`.

### Tests

- **`features/applications/appSections.test.tsx` (new, 48).** The six feature tabs are stubbed with `vi.mock`; their
  own suites test them. The detail is the recorded `applications/application.json`.
  - The config: groups and order exactly as D9; unique ids, each with an icon and an element; the default; the
    `appSectionPath` encoding.
  - Every id by URL: the group and the sub-tab are selected and the body is shown.
  - Absent or unknown `?tab` → Business Map.
  - Every id by mouse: the URL keeps other params.
  - Every id by keyboard: arrows across the group row, one Tab into the sub-tab row (m1), Home and arrows across it.
    Together these reach all 9 ids.
  - Session memory: Understand opens Business Map; Build opens its first section; then the last-used section in each
    group; a stale stored id is ignored.
  - Group names with counts, and jest-axe on each of the four groups.
  - Every link in the table above, with the section's own query kept.
  - A one-section group: no sub-tab row, no count, the panel is the section, the card closes, jest-axe.
  - 15 stubbed sections (the mockup's six future tabs, one renamed "Performance Benchmarks"): Quality has 4 sub-tabs;
    both rows are `w-max`, not `flex-wrap`, in an `overflow-x-auto` parent; every tab is `whitespace-nowrap shrink-0`;
    the active tab's token is `bg-primary-subtle`; jest-axe.
  - The header: the name and its `title`; the four stats ("2,782", the fixture's signals, a `<time>`); "never" with
    no sync; `started_at` for an unfinished sync; the three actions; the badge row under the name (class pins for the
    probe's finding).
  - Full sync and Untrack: the dialog's accessible name and exact description; Cancel sends nothing; confirming sends
    `{mode: "full"}`, or sends the DELETE and goes to Home; jest-axe on the open dialog.
- **`applications.test.tsx`:** Syncs is reached through Operate or `?tab=syncs`. The stub `DETAIL.application` gains
  the four signal fields (L-011).
- **`objectWiki.test.tsx`:** "Object Wiki right after Overview" (48-01) is now D9's order: Overview, Business Map,
  Object Wiki in the Understand row. The history test reaches Syncs through Operate.
- **Gates at `90cfd65d`** (web/):
  - `npm run lint`: 0 errors / 20 warnings (the baseline). `router.tsx:56,62` were already present.
  - `npm run typecheck`: clean.
  - `npm test`: **94 files, 1211 passed**, up from 93 / 1163 after 56-06.
  - `npm run build`, then a separate, clean `git status`.

### Real-browser screenshots (L-090)

`node scripts/probes/phase56-app-page.mjs --out <dir>` starts Vite from `web/`, checks that a Tailwind utility
resolves, and answers `/api` with `page.route` in the recorded shapes. It touches no server or fleet instance.
- **Header content:** the worst case, with "AS GSS Full Application", release v1.4.2, "Regression running" and "Last
  regression: 3 failed" (`testing/summary-active.json` + a failed latest), and a quiet case with the release badge only.
- **15 sections:** six stubs are pushed into the page's own `APP_SECTIONS` module instance, then the page re-renders by
  switching groups.
- **Final run: 24 entries, all clean.** Evidence is in `evidence/56-07/`: `result.json`, `probe.log` and 24 JPEGs, all
  fixture data (L-129).

| check | 1280 | 1440 | 1920 |
|---|---|---|---|
| header parts on one row, nothing overlapping, nothing spilling past the title block | yes; title block 216 px, header 77 px (worst case: badges on 2 lines), 47 px quiet | yes; 362 px, 51 px, badges on 1 line | yes; same as 1440 |
| group row (4 tabs) | 383 / 982 px, one row | 383 / 1142 | 383 / 1350 |
| sub-tab row, 9 sections (Understand) | 343 / 942, one row | 343 / 1102 | 343 / 1310 |
| sub-tab row, 15 sections (Quality 4 / Understand 5) | 529 and 573 / 942, one row, no scroll needed | 529 / 1102 | 529 / 1310 |
| page sideways scroll, wrapped badge, button or tab | none | none | none |
| active sub-tab background (L-123) | `primary / 0.1` light, `/ 0.18` dark, at every width | | |

Contrast, the same at every width (composited over surface-1):

| text | light | dark |
|---|---|---|
| active sub-tab (`text-primary` on `primary-subtle`) | 5.41 | 4.79 |
| inactive sub-tab | 7.98 | 7.99 |
| group count and stat labels (`fg-subtle`) | 5.87 | 4.99 |

Names: `app-page-<1280|1440|1920>-<light|dark>`, `app-page-15-<w>-*`, and at 1440 `app-page-build`,
`app-page-operate` and `app-page-one-section` (Releases dropped, so Operate has no row); also `app-page-15-understand`
at 1280 and `app-page-quiet` at 1280 and 1440.

**Compared with the 56-02 `app-page-b-1280-light-indigo` drawing:** the same card, with the badges under the name and
the actions at its right; the group tabs with counts and the underline; the `surface-2` sub-tab strip; the one-sub-tab
Operate with no strip; the 15-tab Quality row. Differences:
- the active sub-tab is the `--primary-subtle` tint (the spec) instead of the drawing's `surface-3`;
- the sub-tabs show their icons;
- the body is the real section.

**What the probe found:** the first run had the badges beside the name, as the mockup's `Title` markup has them
(`flex-wrap` on the name row). At 1280 px the stats and actions leave the title block 264 px, so the h1 was squeezed
to 0 px and the badges were painted under the stats. jsdom passed it. Fix: the badge row under the name, as the drawing
looks, with a 13 rem floor. **Negative control:** with that layout restored, the probe fails every entry ("title
spill: … ends 153 px past the title block", "the name is squeezed to 0 px"). Before that, the probe waited for a
*visible* h1 and timed out on a 0 px one; it now waits for the h1 to be attached and reports the width.

### Review

`reviews/56-07-review.md`: **SHIP**, with no blockers or majors.
- **m1, fixed** (`90cfd65d`): there was an extra Tab stop on the group panel between the two rows.
- **n1, left:** the `[&>span:not(.rounded-full)]:contents` badge row depends on `RegressionBadge`'s wrapper span and
  `Badge`'s `rounded-full`. The spec keeps `RegressionBadge` unchanged, and the probe catches a lost pill. Give
  `RegressionBadge` a `className` prop the next time that file is touched.
- **n2, for the user at 56-09:** the UUID is no longer visible or copyable; it is only in the h1's `title`, as drawn.
- **n3, recorded:** the last-used section is remembered per group across all applications, not per application.

### Decisions / deviations

No ADR deviation. Choices the spec did not fix:
1. **The sub-tabs are Radix Tabs styled as segments,** not the drawing's `SegmentedControl`. §2 asks for Radix Tabs
   with roving focus and panels, and `SegmentedControl` has neither. Both rows still follow D22's one-line rule.
2. **The badges go under the name** (the probe's finding above), so the header row stays name block · stats · actions
   at 1280 px.
3. **Understand opens on Business Map when the session has no memory** (the mockup's behaviour, from D19), not on its
   first section, Overview. Other groups open on their first section. The section shown when the page opens counts as
   used.
4. **The memory is per group and in sessionStorage** (n3). It survives a reload in the same tab and is dropped with the
   tab.
5. **Icons render in the sub-tabs** (§1 asks for an icon per section; the drawing shows none). A one-section group
   shows no count, as drawn.
6. **The UUID is only in the h1's `title`,** as in the drawing's compact header (n2).
7. **The sync-in-progress bar sits below the card,** above the section body. It used to sit between the header and the
   tabs, which are now one card.
8. **Link sites now call `appSectionPath` / `testingViewPath`,** so an id the config does not hold fails the
   typecheck. `breadcrumbs.ts` keeps its literals (layering) and is covered by the test instead.

### Lesson candidates

1. **A copied flex layout can squeeze its own content to 0 px.** The mockup's title (`min-w-0` name row with
   `flex-wrap` badges beside a truncating h1) drew well with stub badges, but the real `RegressionBadge` at 1280 px gave
   the h1 0 px. The overflowing badges painted under the stats. jsdom and class tests passed. A probe needs a check
   that nothing spills past its own block, and a minimum width for the text that must stay readable.
2. **Wait for an element to be attached, not visible, when its size is what you are checking.** Playwright treats a
   0-width element as hidden, so `waitFor()` on the h1 timed out instead of reporting the bug it was there to find.
3. **A Radix tabpanel that contains another tablist should not be a Tab stop** (`tabIndex -1`). Otherwise nested tabs
   cost an extra keypress, and a keyboard test written against the build encodes the extra stop instead of catching it.

### Code-map changes

- `web/src/features/applications/`:
  - `appSections.ts`: `APP_GROUPS`, `APP_SECTIONS`, `AppSectionId`, `DEFAULT_SECTION`, `resolveSection`,
    `groupSections`, `rememberSection`, `openingSection`, `LAST_SECTION_KEY`. This is the one list of Application page
    sections.
  - `AppSectionNav.tsx`: the group tabs and the sub-tab row.
  - `AppSectionViews.tsx`: `OverviewSection`, `SyncsSection`, `ReleasesSection`.
  - `app-signals.ts`: `appSectionPath`.
  - `syncLabels.ts`: `syncTone`.
- `scripts/probes/phase56-app-page.mjs`: the Application page width and contrast probe, with a 15-section stub.

## Context manifest

```toml
areas    = ["web-shell", "kb-sync", "features-stages", "stories-workbench", "browser-testing"]
adrs     = ["ADR-027", "ADR-049", "ADR-055", "ADR-071"]
lessons  = ["L-014", "L-069", "L-089", "L-090", "L-094", "L-123"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/56-02-mockups.md"]
code     = ["genesis/web/src/features/applications/ApplicationDetail.tsx", "genesis/web/src/features/applications/appSections.ts", "genesis/web/src/app/router.tsx"]
upstream = ["56-02", "56-03", "56-05", "56-06"]
```
