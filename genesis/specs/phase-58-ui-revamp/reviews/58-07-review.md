# Review 58-07 — base `396c8f08`, head `9c1765fa` (genesis-review, 2026-12-03)

What this change does: the Runs section gets a real context panel (eight status Views with counts from
`qk.runCounts`, plus one By-workflow row per installed workflow, all URL-driven) and loses its in-page status and
workflow filters. The "At a glance" metrics strip moves from Home to the top of the Runs page as a StatTile strip.
Run Detail becomes `<Page layout="bleed">` with a crumb trail and no "Back to runs". Schedules gets three summary cards
(Next up / Failing / Paused) from a new `scheduleSummary` in `logic.ts`, "Mine" becomes "Yours", and the detail's two
raw tables move to `DataTable`. Catalog's tab bar moves into the panel, which shows installed counts. The three 58-07
page-guard allow-list entries are cleared. Four local commits on genesis master; nothing pushed or tagged.

Commits resolved: `2bd67d0b`, `53ca501d`, `ae02ecf3`, `9c1765fa` (HEAD = `9c1765fa`, tree clean).

## Checklist

`genesis-ctx check --since 396c8f08 --repo genesis` lists 107 files (most are `web/static`) and the ADR/lesson set of
areas web-runs, web-shell, features-stages, release-ci, security, browser-testing. Rules the diff can touch:

- [OK] ADR-093 — shared/ui controls only. Grep of added lines for `<select`, `type="date|time"`, `window.confirm|alert|prompt`: none. Filters use `SegmentedControl`/`SearchInput`; lint 0 errors.
- [OK] ADR-027 / L-123 — tokens only, no `bg-*/NN`. Grep of added lines for `(bg|text|border|ring)-x/NN` and raw palette colours: none. Cards use `bg-primary-subtle`/`bg-danger-subtle`/`bg-warning-subtle` (`SchedulesPage.tsx:105-112`); `panels.test.tsx` asserts no `.bg-primary/10`.
- [OK] ADR-032 / L-016 — credits keep provenance. `AtAGlance.tsx` `kpis()` keeps metered / "metered · partial" + `*` / "unavailable"; tests `AtAGlance.test.tsx:68` (partial) and `:79` (n/a, unavailable). History footer and rows keep `CreditBadge` with provenance (`ScheduleDetailPage.tsx`).
- [OK] ADR-090 — Run Detail snapshot contract untouched. The `RunDetailPage.tsx` diff only rewraps the header (Page, PageCrumbs, removed Back button); no change to `useRunSnapshot`/graph/live reads.
- [OK] ADR-091 / ADR-087 — delete protection unchanged. `CatalogPage` only swaps the tab shell for a body switch; `ScheduleRowMenu` and the tabs' delete paths are not in the diff.
- [OK] ADR-028 — no `/api` or `fetch` in components; new reads go through `homeApi`, `runsApi.runCounts`, existing hooks.
- [OK] ADR-049 — nav unchanged; Schedules still has no panel (`PANELS` untouched).
- [OK] L-069 — no `asChild` added (grep).
- [OK] L-015 — nothing heavy added to the shell chunk: `panels.tsx` imports only query hooks; `AtAGlance` is a plain SVG.
- [OK] L-089 — bundle commit `ae02ecf3` separate; `npx vite build --outDir /tmp/5807-static` then `diff -r /tmp/5807-static web/static`: identical (exit 0); `git status` clean.
- [OK] L-090 — real-browser probe committed and re-run (below).
- [VIOLATION] L-109 — one reader per rule. `scheduleSummary` is the cards' single reader, but "Paused" and "Failing" now have two different predicates in the same file (cards vs `matchesFilter`); see m1.
- [VIOLATION] 58-06 M1 lesson as folded into spec §4 ("a page that shows a live list state needs a polling observer while it is open … test the end transition"); see M1, M3.
- [VIOLATION] L-094 / spec §4 "Schedules cards from fixtures (none / one / many)": no test; see M2.
- [OK] L-096 — static `/catalog/skills|agents` routes untouched; `CatalogPanelBody` derives the tab from `pathname`.
- [N/A] ADR-001…026, 029–031, 033–048, 050–089 (except those above), 092, 094 — backend, workflow, Hub, chat or test-execution rules; the diff is web UI only and touches none of their code.
- [N/A] Lessons on SSE, workers, DB, ACP, parser, release pins (L-001…L-014, L-017…L-088, L-091…L-108, L-110…L-133 except those above) — no code in their areas changed.
- [OK] Gate `npm run lint` — 0 errors, 20 warnings (baseline), exit 0.
- [OK] Gate `npm run typecheck` — `tsc --noEmit` exit 0.
- [OK] Gate `npm test` — 128 files, 1820 tests passed, exit 0.
- [OK] Gate `npm run build` + committed `web/static` — fresh (see L-089 line).
- [OK] Probe `node scripts/probes/phase58-07-sections.mjs` — printed "no problems"; 70 PNGs + `result.json` in `/tmp/genesis-probes/phase58-07-sections`. I opened `runs-1024-indigo-light-panel`, `runs-1440-indigo-light-panel` and `schedules-1280-indigo-dark-panel`: strip, table, panel Views and cards render as described.

On the two probe exceptions you asked about: I agree with both. The Runs table scrolling inside its own
`overflow-x-auto` box at 1024 px with no page scroll and no clipped cell is the DataTable's intended behaviour
(`result.json`: `page_hscroll: false`, `scrollerOverflow: true`, `spilled: []`). A `sr-only` "Actions" header over a
row-menu column is correct for screen readers and matches the mockup.

## Findings

### Blockers

- **B1 "Next up" picks the wrong schedule when schedules use different time zones** (`web/src/features/schedules/logic.ts`, `scheduleSummary`, `if (at && (!nextUp || at < nextUp.at))`).
  What: it compares `next_runs[0]` ISO strings by string order. Problem: the backend serialises each slot in the
  schedule's own zone (`genesis/runtime/schedule_model.py:276` "in the schedule's zone", `.isoformat()` at
  `genesis/api/schedule_routes.py:163`), so the offsets differ. Case: system "Application sync" (UTC) next at
  `2026-12-04T05:00:00+00:00` (05:00Z) and a user schedule (Asia/Kolkata) next at `2026-12-04T09:00:00+05:30` (03:30Z).
  String order picks the UTC one, but the Kolkata one runs 1 h 30 m sooner. Mixed zones are normal here: system jobs
  default to UTC and user schedules take the browser zone (the Asia/Calcutta tests at `schedules.test.tsx:526-539`).
  Fix: compare `Date.parse(at)` (store the parsed ms beside the string). Add a unit test with those two offsets.
  If skipped: the Next up card names the wrong schedule and time for anyone outside UTC.

### Majors

- **M1 The Runs panel counts go stale whenever the Runs table is not polling, including all of Run Detail** (`web/src/shared/layout/panels.tsx` `RunsPanelBody` → `useRunCounts()` with no interval; `web/src/features/runs/RunsPage.tsx:50-53`).
  What: the counts refresh only when the Runs page's list query refetches, and that list polls only while its current
  page holds an active run (`hooks.ts:51-54`). The global defaults add nothing (`staleTime: 30_000`,
  `refetchOnWindowFocus: false`, `lib/query/client.ts`), and the panel stays mounted across `/runs` ↔ `/runs/:id`, so it
  never remounts. Case 1: open a running run from the table; the panel shows "Running 1"; the run finishes; Run Detail
  updates through its snapshot, but the panel keeps "Running 1" and the old Done count until you leave the section.
  Case 2: on `/runs?status=failed` (no active row on the page), a run started from Catalog or a schedule never appears
  in Running/Active. Spec §4 requires a polling observer while the page is open. Fix: give the panel its own observer,
  e.g. `useRunCounts(15_000)` in `RunsPanelBody` (Home's hero interval), or 3 s while `counts.active > 0`. Then the
  invalidation in `RunsPage` stays as the "same tick" path. Add a test that mounts `RunsPanelBody` at `/runs/r-1`,
  flips the counts handler from running 1 to 0, and waits for the row to change with fake timers and no manual
  invalidation.

- **M2 The Schedules summary cards have no test** (`schedules.test.tsx`; there is no `scheduleSummary` or "Next up" in any test file).
  What: new derived logic with three branches per card, plus the "None" states. Spec §4 asks for "the Schedules cards
  from fixtures (none / one / many)", and D10 asks for a test of every kept or added view. Fix: unit tests of
  `scheduleSummary` (empty list; one firing, one failing, one off, one paused; mixed zones per B1; a disabled schedule
  with `next_runs` ignored), and one page test that the three cards render "None" / names / counts and refetch with the
  list (change the list handler, advance the poll, see the card change).

- **M3 The "run finishing while the page is open" test does not drive the transition through the page** (`runs.test.tsx`, "counts refresh with the list").
  What: the first half proves the page's effect causes a second counts fetch, which is good. The second half sets
  `running = 0` and then calls `qc.invalidateQueries({ queryKey: ["run-counts"] })` itself, so it only proves that
  TanStack refetches on invalidation. Spec §4 asks to "test the end transition (a run finishing while the page is
  open)". Fix: serve a runs list whose first poll has the run `running` and the next has it `done`, along with the
  matching counts. Use fake timers for the 3 s poll and assert the counts observer reads 0 without any manual
  invalidation. This same test then guards M1's Runs-page half.

### Minors

- **m1 The card and the filter of the same name count different schedules** (`logic.ts` `scheduleSummary` vs `matchesFilter`).
  The Paused card counts `state !== "failing" && (!enabled || state === "paused")`, but the Paused filter is
  `!enabled || state !== "active"`, which also matches failing and completed. The Failing card counts
  `state === "failing"`, but the Failing filter also matches `failure_count > 0`. Case: one auto-paused failing
  schedule and one active schedule with one failure. The cards say Failing "1 schedule" and Paused "None". The Failing
  filter then shows 2 rows and the Paused filter shows 1 row. Fix: either derive the cards from `matchesFilter`, or
  keep the exclusive split and say so in the card detail text. Record the choice in As built.
- **m2 The Run Detail trail is "Runs", not "Runs › <workflow> · <run id>"** (`RunDetailPage.tsx:191-195`; `breadcrumbs.ts:226` drops the current page).
  On `/runs/:id` (and `/node/…`, `/docs/…`), `usePageCrumbs()` returns only `[Runs]`. Only `/runs/:id/resolve` shows
  "Runs › <workflow>". The code comment and the brief both claim "Runs › <workflow>"; the spec (§1, §4) asks for
  "Runs › <workflow> · <run id>". The title row does show the workflow and run id, so the page is usable. But the
  claim is wrong, and no test covers the trail or the removed Back button. Fix: correct the comment and record the
  deviation in As built (the current-page-is-the-title convention), or match the spec. Add a test that the Breadcrumb
  nav holds a "Runs" link to `/runs` and that there is no "Back to runs" button.
- **m3 No test that WorkflowDetail and LaunchForm keep the Catalog panel with Workflows selected** (spec §3). `CatalogPanelBody` maps `/catalog/erd` and `/catalog/erd/launch` to "workflows", which is correct by reading. Fix: add `pathname="/catalog/erd/launch"` → Workflows `aria-current` to `panels.test.tsx`.
- **m4 `runs.test.tsx` switched MSW to `onUnhandledRequest: "bypass"`** for the whole file. Before, an unexpected request failed the suite, and now it passes silently. Fix: add an `http.get("/api/runs/counts", …)` handler and keep `"error"`.
- **m5 The probe never checks that the panel actually rendered in the "panel" cases** (`phase58-07-sections.mjs:132`). `result.json` has `"panel": null` at 1024 px, which is correct because the panel is an overlay below 1100 px (D19). But nothing fails if the panel is missing at ≥1100 px, so "panel open" widths could silently measure the no-panel layout. Fix: when `panelOpen && width >= 1100`, assert `m.panel` is non-null and `mode` is inline.

### Nits

- n1 `RunsPage.tsx:22-23` docstring says the invalidation moves "the panel's counts and the metrics strip" with the table; it invalidates only `qk.runCounts`, and the strip runs on its own 15 s interval.
- n2 While loading, the Runs subtitle now reads "0 runs" (before, the loading branch had no subtitle). Hide the subtitle while `isLoading`.
- n3 The sparkline header reads "1 runs" (moved code, pre-existing). Pluralise.
- n4 The probe's schedule fixture has past `next_runs`, so its Next up card says "26 days ago" (screenshot `schedules-1280-indigo-dark-panel.png`). Make the probe's times relative to now so the screenshots show a realistic card.
- n5 The sub-spec has no **As built** yet. It should list every kept view, filter and action with its test (spec §4) and record m1 and m2.

## Not checked

- The live look on the fleet (main :8760 / userb :8761) with real data; only the in-process mock probe ran (no fleet touched, so no HITL gate was needed).
- The panel overlay at 1024 px opened by hand: the probe leaves it closed (m5).
- Run Detail in a real browser: the probe does not visit it.

## Verdict: NEEDS_CHANGES

Fix B1 and M1–M3 with tests. m1–m5 should land in the same pass; nits are optional. All gates are green and the
bundle is fresh, so after these fixes I expect a SHIP.

---

# Round 2 — round-1 head `9c1765fa`, head `6e32fe82` (genesis-review, 2026-12-03)

New commits: `f7dd74ea` (review fixes, source + probe) and `6e32fe82` (web/static rebuild only). Reviewed
`git diff 9c1765fa..6e32fe82 -- web/src scripts/` (13 files, +218/−62). Shared code touched: `shared/layout/panels.tsx`
and `features/runs/hooks.ts` (new `RUN_COUNTS_POLL_MS`). I re-checked every `useRunCounts` caller from the base:
Home (`ApplicationsPage.tsx:119`, `HOME_POLL_MS`) and the Runs panel (`panels.tsx:104`, 15 s). TanStack runs one
interval per observer, so the two do not interfere, and `RunsPage`'s `dataUpdatedAt` invalidation
(`RunsPage.tsx:52-54`) is unchanged. Tree clean at `6e32fe82`.

## Round-1 findings

- **B1 — fixed.** `logic.ts` `scheduleSummary` keeps `ms = Date.parse(at)`, skips a non-finite parse and compares
  `ms < nextUp.ms`, then returns `{name, at}` without `ms`. The test "B1: Next up compares instants, not strings, across
  schedule time zones" uses my round-1 case (`05:00+00:00` vs `09:00+05:30`) in both orders and expects Kolkata.
  "Next up skips a schedule that is off or paused" covers the disabled-with-`next_runs` case I asked for.
- **M1 — fixed.** `RunsPanelBody` now calls `useRunCounts(RUN_COUNTS_POLL_MS)`. The test "Runs panel polling
  (review M1)" mounts the panel alone at `/runs/r-1` with fake timers, flips the server from running 1 / done 5 to
  0 / 6, advances 15.1 s and sees Done 6 and no Running count. No list query is mounted and nothing invalidates, so
  only the panel's own interval can pass it. You reported that the negative control failed. I did not repeat it
  because I am read-only on code, but the test has no other refresh path.
- **M2 — fixed.** Unit tests cover none, mixed zones, off/paused skipped, and many. The page tests cover the three
  cards from the recorded list, `None`/"All healthy", the Paused card following a switch-off through the list's
  invalidation, the `bg-warning-subtle` token (L-123), axe, and no cards on a 500.
- **M3 — fixed.** "a run finishing while the page is open" serves the run as `running`, then `done`. The probe
  observer has no interval and the test does no manual invalidation. Advancing 3.1 s fires the list's own poll, the
  row reads Done, and the counts read 0. The only path from the list to the counts is the page's effect, so the test
  guards it.
- **m1 — fixed. The cards now follow the filters.** `isFailing` and `isPaused` are the single rule, read by
  `matchesFilter` and `scheduleSummary` (L-109). The "many" test asserts card count == filter row count for both.
  One consequence should go in As built (see r2-n1): an auto-paused failing schedule is counted on both cards.
- **m2 — fixed.** `run-detail/crumbs.ts` `runDetailCrumbs` gives "Runs › <workflow> · <id 8>". The run crumb links
  to the run on sub-routes and is plain text on `/runs/:id` (`useMatch("/runs/:runId")`). `resolve.test.tsx` checks
  both routes and that there is no "Back to runs" button. The probe checks the trail
  "Runs › technical-design-analysis · r-000000" on every Run Detail case.
- **m3 — fixed.** `it.each(["/catalog/erd", "/catalog/erd/launch"])` asserts Workflows `aria-current` and Skills and
  Agents not current.
- **m4 — fixed.** `runs.test.tsx` uses `onUnhandledRequest: "error"` with an `/api/runs/counts` handler. Three
  `"1 run"` queries are narrowed to `{ selector: "p" }` because the strip's "1 run" (n3) now also matches. That is
  correct and does not weaken them.
- **m5 — fixed.** The probe now fails if Runs, Catalog or Run Detail has no inline panel at ≥1100 px with the panel
  open, if any panel is open where there should be none (Schedules, wizard, panel closed), if the strip does not have
  5 tiles, if Schedules does not have 3 `[data-summary-card]`, or if the Run Detail trail is wrong. Cards are found by
  a marked attribute instead of a div heuristic (L-090).
- **n1–n4 — fixed.** n1 is the `RunsPage` docstring. n2: `subtitle` is `undefined` while `isLoading`. n3: `AtAGlance`
  shows `trendRuns` with a plural. n4: the probe's `next_runs` are relative to now, and the screenshot reads "in about
  2 hours". **n5** is open by agreement and is written after this verdict.

## Gates (run by me at `6e32fe82`)

- `npm run lint`: 0 errors, 20 warnings (baseline), exit 0.
- `npm run typecheck`: `tsc --noEmit` exit 0.
- `npm test`: **128 files, 1829 tests passed**, exit 0 (round 1 had 1820, so 9 tests were added).
- Fresh bundle: `npx vite build --outDir /tmp/5807r2-static --emptyOutDir` exit 0, then
  `diff -r /tmp/5807r2-static web/static` exit 0 (identical); `git status` clean (L-089).
- Probe: `node scripts/probes/phase58-07-sections.mjs` printed **"no problems"**, with 90 PNGs in
  `/tmp/genesis-probes/phase58-07-sections`. I opened two. `rundetail-1440-indigo-light-panel.png` shows the trail
  "Runs › technical-design-analysis · r-000000", no Back button, the inline Runs panel with no View selected, and the
  Flow tab. `schedules-1280-indigo-dark-panel.png` shows three cards: Next up "Application sync (all tracked apps) ·
  in about 2 hours", Failing "None · All healthy" and Paused "None · None paused", with token tints, no Schedules panel
  and no overflow.

## Checklist delta from round 1

- [OK] L-109: was VIOLATION; now one predicate per rule (`logic.ts` `isFailing`/`isPaused`) and a parity assertion
  in the "many" test.
- [OK] 58-06 M1 / spec §4 live-list observer: was VIOLATION; the panel polls on its own (M1) and the end transition
  is tested through the page (M3).
- [OK] L-094 / spec §4 cards none / one / many: was VIOLATION; covered by M2.
- [OK] ADR-093, ADR-027/L-123, ADR-028, L-069, L-015, ADR-090: re-grepped the round-2 diff. It adds no native
  control, no `/NN` opacity class, no `fetch` or `/api` in components, and no `asChild`. The Run Detail change only
  swaps the crumb source and does not touch snapshot or live reads.
- All other round-1 lines are unchanged.

## New findings

No blockers, majors or minors.

### Nits

- **r2-n1 The Paused card now names schedules that are not "paused" in the plain sense** (`logic.ts` `isPaused` =
  `!enabled || state !== "active"`). This follows from the m1 choice. An auto-paused failing schedule counts on both
  the Failing and Paused cards, and the Paused detail can name it ("Auto-paused" in the "many" test). A completed
  one-shot (`pause_reason='completed'`, `schedule_store.py:501`) also counts as Paused. These are the filter's existing
  semantics, so nothing breaks. Record the overlap in As built with n5 so nobody "fixes" the double count later.

## Not checked

- Live look on the fleet (main :8760, userb :8761) with real data. Only the in-process mock probe ran, and no fleet was
  touched, so no HITL gate was needed.
- The 1024 px overlay panel opened by hand. The probe asserts it stays closed below 1100 px but does not open it.
- I did not repeat the M1/M3 negative controls myself (read-only on code). I am relying on your report and on the
  tests having no other refresh path.

## Verdict: SHIP

Every round-1 finding (B1, M1–M3, m1–m5, n1–n4) is fixed with a test or probe assertion, and all gates are green
with a fresh bundle. Write n5 (As built), including r2-n1, before handing to release.
