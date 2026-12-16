# 58-07 — Section pages: Runs, Schedules and Catalog

> **Status:** BUILT 2026-12-15 (genesis-dev; review SHIP after two rounds, `reviews/58-07-review.md`). Drafted 2026-12-03. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
> **genesis-dev** after 58-06. Visual reference: the mockup's `Panel` bodies (Runs, Catalog) and `SchedulesPage`. The
> mockup leaves the main area of Runs and Catalog in "its current design": their inner filters and tabs move into the
> context panel (58-04 §3) and their chrome moves to the shared page parts (D10); layouts are otherwise kept. Boards,
> Chat and Knowledge are 58-11.

## 1. Runs (`features/runs/**`, `features/run-detail/**`)

> **Amended 2026-12-16 (D30, D31; built in 58-12):** the workflow filter is a shared `Select` on the Runs page's
> table toolbar, not "By workflow" panel rows; View links keep `?workflow=`; the View counts hide while a workflow is
> selected.

- **Panel.** "Views", each row with its count from `runsApi.runCounts()` (key `qk.runCounts`; each value is the `total`
  of `GET /runs?status=<key>`, so a row sets exactly that filter — 58-02 As built): Needs you
  (`awaiting_input:gate`), Running (`running`, live dot), Active (`active` — today's "Active" filter: pending,
  running, paused or at a gate), Paused (`awaiting_input:paused`), Failed (`failed`), Done (`done`), Cancelled
  (`cancelled`), All runs (`all`, no filter). Every current status filter stays (D10); Running and Paused are new rows
  the counts now support. "By workflow": one row per installed workflow (today's workflow `Select` values); picking one sets the
  `workflow` filter. The active rows reflect the URL's query (`?status=`, `?workflow=`), so links and back/forward work;
  the page's own status `SegmentedControl` and workflow `Select` are removed (their state lives in the panel). The
  counts do not reconcile orphaned runs (only `GET /runs` does, on its page), so refetch `qk.runCounts` after each
  runs-list fetch.
- **Metrics strip (D5).** At the top of the Runs page: the "At a glance" figures from `GET /home?days=` — total runs
  (+ "<n> active now"), success rate, average duration, credits used with its provenance badge (ADR-032), the runs
  sparkline, the Today / 7 Days / 30 Days / All range (default 7 Days) and the auto-refresh chip. Move
  `features/overview/AtAGlance.tsx` here rather than copying it; Home no longer imports it (58-05).
- Table: `DataTable` restyle; search, pagination, Cancel/Pause, "New run" kept, under a `PageHeader`.
- **Run Detail** keeps its layout and the Runs panel (D11); its header becomes `PageHeader` (crumbs "Runs ›
  <workflow> · <run id>").

## 2. Schedules (`features/schedules/**`)

- `PageHeader` (title, the mockup's description, "New schedule"). No context panel (58-04 §3).
- Three summary cards from the schedules list (derived in the browser, 58-01 §4): **Next up** (the soonest
  `next_runs[0]` of an enabled schedule: name + relative time), **Failing** (count with `state == failing`, "last run
  failed"), **Paused** (count paused, the first name). A card with nothing shows "None".
- Table (`DataTable`): Schedule (name, System badge, target line), When (`Cadence`), Next run, Last result
  (`LastResult` with `HealthIcon`), On (`Switch`), row menu. Kept: search, the five filters All · System · Yours (today's
  "Mine", relabelled as the mockup) · Paused · Failing, the failing-row tint, "N failures in a row". System jobs stay
  editable, not deletable (ADR-087, ADR-091).
- The wizard and schedule detail are full pages with no panel, under `PageHeader`. Phase 57's "Regression pack"
  target is kept as built (the `PackPicker` of radio cards, one schedule per pack, "Already scheduled: …", the
  `?type=regression_pack&app=&pack=` prefill, the detail's Pack row and TE- result links).

## 3. Catalog (`features/catalog/**`)

- **Panel.** Workflows ("<n> installed"), Skills ("<n> installed"), Agents ("<n>") (D12), linked to `/catalog`,
  `/catalog/skills`, `/catalog/agents`. No "updates available" or library-source line (no data, D1). The page's tab row
  is removed; each tab's content is kept under a `PageHeader`, delete protection unchanged (ADR-091).
- `WorkflowDetail` and `LaunchForm` keep the Catalog panel with Workflows selected.

## 4. Tests and gates

**Folded from 58-03's As built:** the metrics strip's figures are `StatTile`s; Run Detail renders `<Page
layout="bleed">`; `Page` is 1160 px wide now (review m5): check the Runs and Schedules tables and the three-column
schedule wizard at 1160 px; page-level empty states pass `EmptyState framed`; clear the 58-07 allow-list entries
(`RunDetailPage` page, `ScheduleDetailPage` tables ×2) in the migrating commit.

**Folded from 58-06's As built (§8 "For 58-07 …"):** a panel body derives its ids from `pathname` with `matchPath`;
`PanelDef.Lead` puts a back link in the panel's header row (not needed for Runs: Run Detail's trail starts at
"Runs"); `Tree aside` takes a control beside a row; `DataTableRow` now opens on Space as well as Enter. **A page that
shows a live list state needs a polling observer while it is open** (58-06 M1): the Runs panel counts and the Runs
table refresh together (`qk.runCounts` after each runs-list fetch), the Schedules cards refetch with the list, and a
run started from a panel row shows up within one poll — test the end transition (a run finishing while the page is
open).

**Folded from 58-04's As built (§9 "For 58-05 …"):**
- Replace the `runs` and `catalog` bodies in `shared/layout/panel-registry.ts` (today: "All runs" only; Workflows ·
  Skills · Agents) with §1's and §3's, from `PanelLabel` / `Row`; bodies get `pathname` (derive route params with `matchPath`, since
  `useParams` is empty outside the routed page; `useSearchParams` still works there for `?status=` / `?workflow=`).
  Remove the Catalog page's own tab bar now (the minimal body duplicated it until here).
- **Run Detail has no breadcrumb yet** (its header is hand-made, with "Back to runs"): convert it to `PageHeader` (or
  render `<PageCrumbs crumbs={usePageCrumbs()} />`) with the trail "Runs › <workflow> · <run id>" via `useSetCrumb`,
  and drop "Back to runs".
- Schedules has no panel (`PANELS` has no `schedules` entry); keep it that way.

**Folded from 58-05's As built:** the run counts are `useRunCounts(interval)` in `features/runs/hooks.ts`
(`qk.runCounts`, already used by Home's hero); `AtAGlance` is unchanged and no longer on Home — move it onto the Runs
page with its tests (`features/overview/AtAGlance.test.tsx`).

- Vitest + jest-axe per page: every panel row and its count, URL-driven selection (Runs filters, Catalog tabs), the
  metrics strip's range calls `GET /home?days=` with each value and keeps the provenance badge, the Schedules cards from
  fixtures (none / one / many), every kept filter and action (list them in As built).
- `npm run lint && npm run typecheck && npm test`, `npm run build`, commit `web/static/` (L-089).
- Real-browser probe of the Runs and Schedules tables at 1024 / 1280 / 1440 / 1920 px, light and dark (L-090).

## 5. As built

**Base (for 58-09's `genesis-ctx check --since`):** genesis `396c8f08` (58-06's last commit; tree clean on master at
start). HEAD `6e32fe82`. Other repos untouched.

**Commits (genesis master, local only; nothing pushed or tagged; the release is the combined 58-10).**
- `2bd67d0b` — Runs and Catalog panel bodies, the Runs page (URL-driven, no in-page status/workflow controls, counts
  refetched after each list fetch), the metrics strip moved off Home, Catalog without its tab bar.
- `53ca501d` — Run Detail on `Page layout="bleed"` with the crumb trail, no "Back to runs"; Schedules summary cards,
  "Mine" → "Yours", the detail's two tables on `DataTable`; the three 58-07 page-guard entries cleared (same commit).
- `ae02ecf3` — web/static rebuilt from `53ca501d` (88 files, web/static only).
- `9c1765fa` — the real-browser probe `scripts/probes/phase58-07-sections.mjs`.
- `f7dd74ea` — review fixes B1, M1–M3, m1–m5, n1–n4 (below), each with a test or a probe assertion.
- `6e32fe82` — web/static rebuilt from `f7dd74ea` (86 files, web/static only).
- Each commit was staged by explicit path (files, or a feature folder) after reading `git status`, and the index was
  checked before committing (58-06's n1). Every bundle commit was checked with
  `git show --stat <sha> -- web/static` once the build had settled, and a rebuild afterwards left the tree clean
  (L-089); the reviewer confirmed with an out-of-tree build and `diff -r`. Entry chunk `index-*.js` 2,828,063 B at the
  base → **2,833,655 B** (+5.6 KB, +0.2 %). Run Detail, Workflow detail and the Flow map stay lazy (L-015).

**Changed.** 20 files (+998 −366) outside `web/static`. Web only: no backend, migration or new dependency.
- `shared/layout/panels.tsx`: `RunsPanelBody` (`RUNS_VIEWS`, eight Views with counts, By workflow, `useSearchParams`,
  its own `useRunCounts(RUN_COUNTS_POLL_MS)` observer) and `CatalogPanelBody` (installed counts). New `panels.test.tsx`.
- `features/runs/`: `RunsPage.tsx` (rewritten); `hooks.ts` (`RUN_COUNTS_POLL_MS = 15_000`, `useHome` moved here);
  `AtAGlance.tsx` + `AtAGlance.test.tsx` moved from `features/overview/` and restyled into a `StatTile` strip;
  `metrics-range.ts` (was `overview/range.ts`). `features/overview/` is gone (its `hooks.ts` was deleted, not copied).
- `features/run-detail/`: `RunDetailPage.tsx` (header only); new `crumbs.ts` (`runDetailCrumbs`).
- `features/schedules/`: `logic.ts` (`FILTERS` with "Yours", `isFailing`, `isPaused`, `scheduleSummary`,
  `ScheduleSummary`); `SchedulesPage.tsx` (`SummaryCards`, `data-summary-card`, framed empty states, the mockup's
  description); `ScheduleDetailPage.tsx` (History and Last sync per application on `DataTable`, headed sections).
- `features/catalog/CatalogPage.tsx`: the body for the URL, no `Tabs`; `CatalogSection` (Settings) unchanged.
- `test/page-guard/allow-list.ts`: the 58-07 entries removed (RunDetailPage page; ScheduleDetailPage tables ×2).
- Changed tests: `runs.test.tsx`, `schedules.test.tsx`, `skills.test.tsx`, `resolve.test.tsx`.

**Tests and counts.** Web vitest **128 files / 1829 tests** (base 127 / 1813; +1 file, +16 tests); lint 0 errors,
20 warnings (the base count); `tsc` clean; `npm run build`.
- `panels.test.tsx` (new, 8): every View with its link and count from the recorded `runs/run-counts.json`, the URL's
  status active, the Needs-you warning badge, By-workflow rows, "All runs" and `?workflow=` selection, no View active on
  Run Detail (D11), the panel's own poll on `/runs/r-1` with fake timers (M1), Catalog rows and counts with no
  updates/library line, Skills/Agents active, WorkflowDetail and LaunchForm keep Workflows (m3); jest-axe; no
  `bg-primary/NN` (L-123).
- `runs.test.tsx` (10): the strip on the page, no Status filter or Workflow filter controls, `?status=` and
  `?workflow=` from the URL, search, Clear filters → `/runs`, pagination, Pause, Cancel with confirm, jest-axe, and the
  end transition driven by the list's own 3 s poll with no manual invalidation (M3). MSW is back on
  `onUnhandledRequest: "error"` (m4).
- `AtAGlance.test.tsx` (7): each range calls `GET /home?days=1|7|30|all` and names the server's window, never the
  legacy call; StatTiles; partial credits `*` + "metered · partial", unavailable "n/a" (ADR-032); no Runs-over-time chart.
- `schedules.test.tsx` (+6): `scheduleSummary` none, mixed time zones (B1), off/paused skipped, many with card count ==
  filter row count (m1); the page's three cards, "None", the Paused card following a switch-off through the list
  refetch, token tints, jest-axe; no cards on an error. Yours relabel in the filter tests.
- `resolve.test.tsx`: the trail on `/runs/:id/resolve` (run crumb links to the run) and on `/runs/:id` (plain text);
  no "Back to runs" (m2). `skills.test.tsx`: no Workflows/Agents tab on the page.
- Negative controls run by me: without the panel's interval the M1 test fails; with the page's invalidation disabled
  the M3 test fails; string order instead of `Date.parse` fails the B1 test by construction (it picks the UTC row).

**Real browser (L-090).** `node scripts/probes/phase58-07-sections.mjs` (vite from `web/`, an in-process mock over the
recorded fixtures; no fleet): **no problems**, 90 screenshots in `/tmp/genesis-probes/phase58-07-sections/` (not
committed). It covers Runs (strip + table), Schedules (cards + table), the schedule wizard, Catalog and Run Detail at
1024 / 1280 / 1440 / 1920 px, light and dark, Indigo and Ember, panel open and hidden. It fails on: page sideways
scroll, a clipped cell, a wrapped visible header, a strip tile or summary card overflowing, a missing inline panel at
≥ 1100 px for Runs/Catalog/Run Detail, any panel on Schedules or the wizard, a strip without 5 tiles, Schedules without
3 cards, and a Run Detail trail other than "Runs › <workflow> · <id>". **Columns:** the probe needed no width change.
The Runs table keeps 56-04's probe-sized `w-px` columns. At 1024 px with the panel inline it scrolls inside its own
`overflow-x-auto` box: the page does not scroll and no cell is clipped, so this is DataTable's intended behaviour
(the reviewer agreed). The Schedules table fits from 1024 px. The page column is 1160 px (1120 px of content beside the
panel), and the wizard's three columns fit at 1160 px. Two probe rules are deliberate: a DataTable scrolling inside its
own box is not a fault, and an `sr-only` header (the row-menu column) is not checked for wrapping.

**Review.** `reviews/58-07-review.md`. Round 1 NEEDS_CHANGES: B1 Next up compared ISO strings across zones; M1 the
panel counts went stale on Run Detail and on a filtered view; M2 no test of the cards; M3 the end-transition test
invalidated by hand; m1 card vs filter predicates differed; m2 the trail was only "Runs"; m3 no WorkflowDetail/LaunchForm
panel test; m4 MSW `bypass`; m5 the probe did not assert the panel; n1–n5. Round 2 **SHIP** (fixes in `f7dd74ea`),
with r2-n1 recorded below.

**Before → after: every view, filter and action, with its test (D10).**

| Page | Before | After | Test |
|---|---|---|---|
| Runs | Status chips All · Active · Approval · Done · Failed · Cancelled | Panel Views Needs you (= Approval) · Running (new) · Active · Paused (new) · Failed · Done · Cancelled · All runs, with counts | `panels.test.tsx` "lists every View…" |
| Runs | Workflow Select | Panel By workflow rows | `panels.test.tsx`; `runs.test.tsx` "?workflow=" |
| Runs | Filters in page state | `?status=` / `?workflow=` in the URL (links, back/forward) | `runs.test.tsx` "?status=", "?workflow=" |
| Runs | Search | kept | `runs.test.tsx` "searches…" |
| Runs | Pagination Prev / Next | kept | `runs.test.tsx` "paginates…" |
| Runs | Pause, Cancel (confirm), Review, Open, Copy run id | kept (RunsTable unchanged) | `runs.test.tsx` "pauses…", "cancels…" |
| Runs | New run, Auto-refresh chip | kept | `runs.test.tsx` (header) |
| Runs | Clear filters / Go to Catalog empty states | kept, `framed`; Clear filters returns to `/runs` | `runs.test.tsx` "empty state…" |
| Runs | — (metrics were on Home until 58-05) | Metrics strip: 4 StatTiles + sparkline, range, auto-refresh, provenance | `AtAGlance.test.tsx` |
| Run Detail | Hand-made header + "Back to runs" | `Page layout="bleed"`, trail "Runs › <workflow> · <id>", the Runs panel kept | `resolve.test.tsx` route tests; probe |
| Run Detail | Tabs, Graph/List, Refresh, live badge, copy id, credits, Scheduled badge | kept (header layout otherwise unchanged; snapshot untouched, ADR-090) | existing run-detail tests |
| Schedules | Filters All · System · Mine · Paused · Failing | All · System · **Yours** · Paused · Failing | `schedules.test.tsx` "Yours filter…" |
| Schedules | Search (name + target) | kept | "D50 1: the search box…" |
| Schedules | Table, row opens, switch, last-result link, row menu (system: Reset, no Delete) | kept | "D50 3…", "row menu by keyboard…" |
| Schedules | Failing-row tint, "N failures in a row" | kept (`SchedulesTable` unchanged) | "shows system rows…" |
| Schedules | — | Summary cards Next up / Failing / Paused | "Schedules summary cards" |
| Schedules | New schedule | kept (header action) | "Yours with no schedules…" (empty-state CTA) |
| Schedule detail | History table (pager, credits total with provenance), Last sync per application | kept, on `DataTable` | "application sync: options as text…" |
| Schedule detail / wizard | Run now, Pause/Resume, Edit, More; every wizard path incl. the 57-14 Regression pack | unchanged | existing wizard and detail tests |
| Catalog | Tab bar Workflows · Skills · Agents | Panel rows with "<n> installed" / "<n> installed" / "<n>" | `panels.test.tsx` Catalog; `skills.test.tsx` |
| Catalog | Install, Update, Remove (system items: no Remove, 409 toast), Launch, Role filter, search | unchanged (ADR-091) | `catalog.test.tsx` |
| Catalog | WorkflowDetail, LaunchForm | keep the panel with Workflows selected | `panels.test.tsx` m3 |

**Decisions and deviations (interpretations; no ADR deviation).**
1. **The metrics strip names its window once.** The strip shows "in the last 7 days" (etc.) beside "At a glance",
   not under each tile, because the window is the same for all four tiles. The server's `window.days` still decides the
   words (56-05 lesson). `AtAGlance` was moved, not copied, and `useHome` lives in `features/runs/hooks.ts`.
2. **Two observers refresh the run counts** (review M1). The Runs page invalidates `qk.runCounts` after each list
   fetch, so the counts move with the table at once. The panel also polls every `RUN_COUNTS_POLL_MS` (15 s), which
   covers Run Detail and a filtered view with no active row. Home keeps its own `HOME_POLL_MS`, and TanStack runs one
   interval per observer.
3. **The active View reflects the URL only on `/runs`.** On Run Detail no View is selected (D11 keeps the panel), and
   with `?workflow=` set only the workflow row is active.
4. **The Run Detail trail is built by the page** (`crumbs.ts`), not the route table. The route table drops the
   current page, which would leave only "Runs". The run crumb is plain text on `/runs/:id` and a link back to the run on
   its node, document and Resolve sub-routes. `useSetCrumb("run:<id>")` stays for other trails.
5. **The Schedules cards follow the filters (review m1, r2-n1).** `isFailing` (`state == failing` or
   `failure_count > 0`) and `isPaused` (`!enabled` or `state != active`) are each read by both the filter and the card
   (L-109). As a result, an auto-paused failing schedule counts on **both** the Failing and Paused cards, and a
   completed one-time schedule counts as Paused. These are the filters' existing semantics: do not "fix" the double
   count without changing the filters too. "Next up" is the soonest `next_runs[0]` of a firing schedule, compared as an
   instant because each slot carries its own schedule's zone (B1). The cards render only once the list has loaded.
6. **Schedule detail headings.** The History and Last-sync sections became a heading over a `DataTable` (the
   ExecutionPage pattern), not a `SectionBox flush` around one, so no box sits inside a box.
7. **The Schedules description** is the mockup's ("What Genesis runs for you, and when. System jobs can be edited and
   paused but not deleted."), replacing "Everything Genesis runs on a timer…".
8. **`Page subtitle` → `description`** on the Catalog, Schedules and Schedule detail pages (the deprecated prop's
   migration). The Runs page keeps `subtitle` for its count. No subtitle shows while the list loads (n2).

**Lesson candidates.**
- *String-compared ISO timestamps are only ordered within one offset.* The backend writes each schedule's slots in
  its own zone, so `"…09:00+05:30" > "…05:00+00:00"` although it is 1 h 30 m sooner. Compare `Date.parse`, and give a
  "soonest" test two offsets (B1).
- *An observer that rides on another query's refetch is only as live as that query's poll.* The Runs list polls only
  while its page holds an active run, so counts refreshed "after each list fetch" froze on Run Detail and on filtered
  views. A live count needs its own interval. Test it with the other query unmounted, and test the end transition
  through the real poll, never with a manual `invalidateQueries` (M1, M3; a corollary of 58-06 M1).
- *A probe's "panel open" case must assert the panel* (m5): at 1024 px the panel is a closed overlay, so an unasserted
  case silently measures the wrong layout.

**Code-map changes.** `web/src/shared/layout/panels.tsx`: the Runs and Catalog bodies are final (Views with counts +
By workflow, URL-driven; Workflows/Skills/Agents with counts). `features/runs/`: `AtAGlance.tsx` (the metrics strip),
`metrics-range.ts`, `useHome`, `RUN_COUNTS_POLL_MS`; `features/overview/` removed. `features/run-detail/crumbs.ts`
(`runDetailCrumbs`). `features/schedules/logic.ts`: `isFailing`, `isPaused`, `scheduleSummary` (the cards' one
reader). `features/catalog/CatalogPage.tsx`: no tab bar. New probe `scripts/probes/phase58-07-sections.mjs`.

**For 58-11 / 58-08 / 58-09.**
- **58-11 (Boards, Chat, Knowledge):** reuse this pattern. Read panel selection from `useSearchParams` / `matchPath`,
  and give any count the panel shows its own polling observer (decision 2). Derive cards from the same predicate as
  the filter beside them (L-109). Mark measured elements (`data-summary-card`) for the probe. The remaining guard
  entries are 58-08's and 58-11's.
- **58-08 (Settings):** `CatalogSection` (Settings → Catalog) still uses local Workflows | Skills tabs; it is
  untouched here.
- **58-09 (review and acceptance):** check 58-07 from base `396c8f08`. On the fleet with real data: the Runs panel
  counts against the table while a run finishes on Run Detail; the Next up card with a UTC system job beside a
  local-zone schedule; the panel overlay at 1024 px opened by hand (the probe only asserts it stays closed). The probe
  (`phase58-07-sections.mjs`) can be rerun as is.

## Context manifest

```toml
areas    = ["web-runs", "web-shell"]
adrs     = ["ADR-032", "ADR-093"]
lessons  = ["L-015", "L-016", "L-069", "L-089", "L-090", "L-094", "L-109", "L-123"]
code     = ["genesis/web/src/features/runs/**", "genesis/web/src/features/run-detail/RunDetailPage.tsx", "genesis/web/src/features/schedules/**", "genesis/web/src/features/catalog/CatalogPage.tsx", "genesis/web/src/features/overview/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:dev-mockups/b-rail-and-panel.html"]
upstream = ["58-02", "58-03", "58-04", "58-06"]
```
