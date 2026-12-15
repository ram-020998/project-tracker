# Review 58-06 — base 2658ec80 (genesis-review, 2026-12-15)

Commits reviewed: `68932ea9` … `1f88659a` (20 commits, local, not pushed). HEAD resolved = `1f88659a`; tree clean.
101 source files (+5451 −2759) plus `web/static`.

What this change does: the application page loses its own header and `AppSectionNav` tabs. The application's context
panel now carries "← Home", a switcher, a ⋯ menu (Copy app UUID, Untrack) and a 13-section tree with badges. Each
section is its own `?tab=` id, read by one resolver (`app-tree.ts resolveTab`). Every section body and drill-down page
moves to the 58-03 page parts (`AppSectionHeader`/`PageHeader`, `SectionBox`, `DataTable`, framed `EmptyState`). One
backend change adds an optional `uuids=` filter to `GET /applications/{uuid}/objects` for the Business Map's
capability box.

## Gates (run by me at HEAD)

| Gate | Result |
|---|---|
| `npm run lint` | 0 errors, 20 warnings (baseline 20) |
| `npm run typecheck` | clean |
| `npm test` | 127 files, 1808 tests passed |
| stale bundle: `npx vite build --outDir /tmp/r5806-static` then `diff -r … web/static` | identical |
| `ruff check genesis` | All checks passed |
| `pytest tests/test_applications_api.py tests/test_kb*.py` | 75 passed (incl. `test_objects_by_uuids_returns_exactly_those_past_the_page_cap`) |
| full backend pytest | not re-run (author: 2982 passed / 5 skipped; the only backend change is covered by the targeted run) |
| probe `phase58-06-workspace.mjs` | not re-run. I read its `result.json` and a screenshot: no page h-scroll, one h1 per page, the tree selects the right node at 1280 with the panel inline |

## Checklist

`genesis-ctx check --since 2658ec80 --repo genesis` mapped the change to api, browser-testing, chat, documents,
features-stages, release-ci, security, stories-workbench and web-shell. Most of the listed rules are about engine, ACP,
workflow, DB or release code that this diff does not touch. Those are grouped as N/A at the end.

### ADRs that apply
- [OK] ADR-027 / ADR-055 — no new dependency; new colours are tokens (`--doc-canvas` in `tokens.css:139`, tailwind `doc-canvas`). Grep of added lines finds no raw palette class (`bg-white`, `text-white`, `bg-black`).
- [OK] ADR-028 / L-010 — the new read goes through `applicationsApi.objects(…, uuids)` (`lib/api/applications.ts`) and `useObjectsByUuid` (`hooks.ts`), with the key `qk.applications.objectsByUuid`. No component builds a URL.
- [OK] ADR-031 / ADR-033 / ADR-045 — "Ask about this app" and "Ask about this capability" only hand a first message to Chat (`useAskInChat`, `aboutApp`, `aboutCapability` in `first-message.ts:71`). They mutate nothing.
- [OK] ADR-047 / ADR-087 — the Syncs page reads the `application-sync` system schedule and links `/schedules/<id>` (`AppSectionViews.tsx`). Sync now and Full refresh call today's `useSyncApplication` with mode `auto` / `full`, and Full refresh keeps its confirm.
- [OK] ADR-049 — Home is still the applications landing; "← Home" goes to `/applications` (`AppPanel.tsx` `AppPanelLead`).
- [OK] ADR-070 — the Object Wiki only reads. The ledger is newest first (`object_wiki.py:210` `_ENTRY_ORDER_DESC`), and the append-only note is kept (`ObjectWikiTab.tsx`, "Entries are never edited or removed."). Nothing edits or removes an entry.
- [OK] ADR-071 — every story link is `/applications/:app/stories/:id`: the ledger entries, StoriesTab and the design chat crumb back to the story (`breadcrumbs.ts`, test "the design chat tab reads Home / Application / <story>").
- [OK] ADR-079 — Test Impact still calls the on-demand impact endpoint with the 1–5 hop depth (`testImpact.test.tsx` "keeps today's sources and the 1–5 hop depth").
- [OK] ADR-081 / ADR-082 / ADR-084 — executions are still started only by today's run actions (Run pack, Run now, run impact). No new execution path.
- [OK] ADR-085 — report links use the server's `report_url` (reports origin): `ExecutionsView.tsx:94`, `RegressionView.tsx:295`.
- [OK] ADR-091 — Untrack stays the same destructive `ConfirmDialog` and the same mutation (`AppPanel.tsx`, end of file).
- [OK] ADR-093 — added lines contain no native `<select>`, date/time `<input>` or `window.confirm/alert/prompt`. Filters use the shared `Select` and `SegmentedControl`. The ESLint guard passes (lint: 0 errors). The Test Impact checkboxes are native `<input type="checkbox">`. ADR-093 does not ban checkboxes, and they are "today's control" (§4).
- [OK] ADR-026 / ADR-012 / ADR-023 / ADR-030 — the backend change is one optional query parameter on an existing loopback `/api` route. The SQL is parameterized (`json_each(?)`), and the list is de-duplicated and capped at `MAX_UUIDS=500` (`_object_reads_mixin.py`).

### Lessons that apply
- [OK] L-069 — no `<Button asChild>`. The only added `asChild` is Radix `PopoverTrigger asChild` on a plain `<button>` (`AppPanel.tsx` Switcher). The lesson does not cover that.
- [OK] L-123 — grep of added lines finds no `<token>/<n>` opacity modifier. The Setup alerts and the canvas nodes moved to `*-subtle` tokens and border dimming (`8a90e137`, `8cf023ca`). The one `/10` hit is in a comment.
- [OK] L-015 — the Flow map stays its own lazy route (`appSections.ts`: no body for `flow-map`, and `ApplicationDetail` sends `?tab=flow-map` to `<Navigate>`). The suite trend chart stays lazy (`RegressionView`).
- [OK] L-034 — the Business Map canvas is unchanged (fitView minZoom 0.4, decision 6).
- [OK with m3] L-083 — badge fixtures use real shapes (`AppPanel.test.tsx` badge cases). But see M2: the Test Impact stub returns the same `changed` list for every request, which hides a bug.
- [OK] L-089 — `web/static` was rebuilt in its own commit after the source (`af13f2da`, `1f88659a`). My fresh build is identical to it.
- [OK] L-090 — the four tables were probed at 1024/1280/1440/1920, light and dark, panel open and hidden. Columns were sized from the probe's natural widths (`result.json`, e.g. Library `natural [104,521,128,154,59,133,144]`). At 1024 the panel is an overlay (`panel: null`, column 952), so "panel open" at 1024 measures the same layout as "hidden". That is correct for the 58-04 shell.
- [VIOLATION → M1] L-094 — the old header's sync banner followed `useSyncStatus`. Its replacement (the Overview banner, the switcher health, the tree's Syncs and Executions live dots) reads the `GET /applications` list, and nothing on the workspace re-reads that list when a sync or execution ends. The consumers of the removed pieces themselves are all handled: grep finds no `RegressionBadge`, `AppSectionNav`, `TestingTab`, `ObjectWikiTable`, `resolveSection` or `resolveTestingView` left in `web/src` outside comments and the Phase 56 mockups. `testingViewPath` now builds new forms (`paths.ts`), and the backend's only `?tab=` link (`services/needs_you.py:147`, `?tab=syncs`) is still valid.
- [OK] L-109 — one health rule: `healthKind` (`app-signals.ts`) drives `appHealth` and the Overview banner (`OverviewSection.tsx signal`). `treeBadge` adds per-row markers that §3 defines, and its Syncs order follows the same D22 order.
- [OK] L-011 — `TrackedApplication` / `ApplicationDetail` types and the fixture (`test/fixtures/app-detail.ts`) were extended. The API change is additive.
- [OK] L-039 — `search_objects` returns the same fields with or without `uuids`. The test checks `total_matches` and `returned`.
- [OK] L-096 — no new route. `uuids` is a query parameter on the existing `/applications/{app_uuid}/objects`.
- [OK] L-014 — jest-axe is used in the new tests through the existing setup (e.g. `testImpact.test.tsx` first case).

### Specific items from the brief
- [OK] Page-guard 58-06 section is empty (`allow-list.ts`: only the "cleared by 58-06" comment is left), and the guard test passes.
- [OK] `?tab=` resolver: `appSections.test.tsx` `FORMS` covers absent, unknown, every new id, `flow-map`, `testing`, `testing&view=<each of the four>` and `testing&view=bogus`. `normalizedQuery` keeps the other params (`x=1&tab=testing&view=library&kind=setup` → `x=1&tab=library&kind=setup`). The bare `/wiki` redirect uses `appSectionPath(…, "object-wiki")` (`router.tsx:78`). Every old id (overview, business-map, object-wiki, features, business-artifacts, test-impact, syncs, releases) is still a section.
- [OK] D10/D12 reachability, from my diff of removed and added controls per file:
  - Header: Refresh → Syncs "Sync now"; Full sync (with confirm) → Syncs "Full refresh"; Untrack → ⋯; release → Overview header line; RegressionBadge link → Overview banner CTA and the Regression "Latest run" tile; sync bar → Overview info state with View run; stats → Overview tiles.
  - Library: area, role and status filters kept; kind filter → chips; search kept; Record workflow, New action and New data setup kept.
  - Executions: kind and status filters, search and every sort kept.
  - Object Wiki: search, type and change filters and all five sorts (now a Sort by select plus a direction toggle) kept, plus Clear filters.
  - Test Impact: sources, pickers, depth, Analyze and run kept.
  - Packs: Run pack keeps `disabled={request_cost===0}`.
  - DocumentTable: Sync, Unlink and Remove kept.
  - The one exception is the Library kind sort (m2).
- [OK] Drill-down pages select the right tree node: `sectionOfPath` (`app-tree.ts`) and `AppPanel.test.tsx` cases (`/features/3` → Features, `/stories/12/design-chat` → Features, `?tab=testing&view=regression` → Regression). The probe confirms the story page → Features and the capture review → Library at 1280.

### Decisions the author asked me to judge
1. **`uuids=` on the existing objects route — accept.** It is additive, parameterized and bounded, and a regression test covers going past the page cap, an empty list, a missing uuid, de-duplication and a type filter. A client-side join cannot work past the 100-row cap, so this is the smallest correct change, and §4's "no new endpoint" still holds. h11 accepts a 500-uuid request line (checked with `h11.Connection`, 25 KB line → `Request`).
2. **RowMenu instead of MenuButton — accept.** The mockup's ⋯ is an icon trigger. `MenuButton` is the labelled variant. Same Radix menu underneath.
3. **Library Kind column → a line under Name; Last run status-only — accept the column, but see m2 for the dropped sort.** `last_replay` carries only `status`, so the absence of cause words follows D1.
4. **DataTableRow opens on Space — accept.** It restores the old grids' behaviour (51-01 D31). It is a shared-primitive change with no test (m4).
5. **Release on Overview's header line — accept.** It is linked to Releases and has a test (`data-current-release`).
6. **Story objects table 600 px floor and the Business Map canvas pan at 1024 — accept.** §5 says "bodies keep today's layout", and the probe lists both in `EXPECTED_BOX_SCROLL`.
7. **AppCrumbLabel in AppShell — accept.** `AppShell` already imports from `features/applications` (`AddApplicationHost`), so this adds no new layering direction. It draws nothing and has a test.
8. **`749e30b7` does not typecheck on its own — accept without rewriting history (n1).** Local history only, and HEAD is green.

## Findings

### Blockers
None.

### Majors

- M1 **The workspace's health, badges and Overview banner never follow a sync or an execution to its end**
  (`AppPanel.tsx:120`, `ApplicationDetail.tsx:26`, `OverviewSection.tsx:60`).
  - **What:** the switcher health, the tree's Syncs and Executions live dots and the Overview health banner all read
    `TrackedApplication` from `useApplications()`, which does not poll here (the default is `false`). The shared client
    sets `refetchOnWindowFocus: false` and `staleTime: 30_000` (`lib/query/client.ts`). `useSyncApplication`
    invalidates the list only when a sync starts. The Syncs page's start/end effect (`AppSectionViews.tsx` ~line 122)
    re-reads only the detail. No other workspace code invalidates `qk.applications.all` (grep).
  - **Concrete case:** on Syncs, click Sync now. The list is re-read with `sync_running: true`. The sync finishes or
    fails three minutes later.
    - The tree still shows the Syncs live dot and the switcher still reads "Syncing…".
    - Opening Overview (the same `ApplicationDetail` stays mounted, so no new list observer) shows "Syncing now,
      started 3 minutes ago" with View run on a finished run. A failed sync never shows "Sync failed".
    - The same happens to the Executions live dot after `active_execution` ends: it keeps linking a finished
      execution.
    - Before 58-06, the header banner keyed on `useSyncStatus`, which polls every 2 s while active, so it cleared at
      the end.
    - This is the same defect class 58-05 review M1 fixed on Home.
  - **Fix (smallest):** poll the list on the workspace as Home does: `useApplications(HOME_POLL_MS)` in
    `AppPanelBody`, and in `ApplicationDetail` too, since the panel is hidden on canvas pages. Alternatively,
    invalidate `qk.applications.all` in the Syncs edge effect and on the sync-status terminal edge. Polling also
    covers executions and scheduled syncs. Add a test: list item `sync_running: true`, then the next list read is
    false, and the Syncs live dot and banner clear.
  - **If skipped:** the new health surfaces show a wrong state until a full reload.

- M2 **Test Impact: clearing a changed object's checkbox removes that object from the list, so it cannot be re-checked**
  (`TestImpactTab.tsx:91-97`, `:115`).
  - **What:** `toggle` re-analyses the checked objects as `source: "objects"`. The left list renders
    `shownChanged = result?.changed`, which is that new result.
  - **Concrete case:** the latest sync changed `VM_score` and `VM_form`. Clear `VM_form`. The new result comes from
    `changed_from_objects` (`services/testimpact.py:415-430`) and holds only `VM_score`, with `change: "picked"`. The
    `VM_form` row disappears, so it cannot be re-checked, and `VM_score`'s badge changes from "modified" to "picked".
    The only way back is to re-Analyze the sync.
  - **Why the test missed it:** `testImpact.test.tsx:43` returns the same two-object fixture for every POST, so the
    clearing test (line 97) passes. The stub does not mirror the real contract (L-011, L-083; coding-standards §4).
  - **Fix:** keep the source's changed list in its own state, set on Analyze or arrival and never by `toggle`.
    Render the checkboxes from that list and the Impact box from the latest result. Make the MSW handler return
    `changed` = the posted `object_uuids` (with `change: "picked"`) for an objects-source request. Add a case that
    clears and then re-checks an object.
  - **If skipped:** the spec's "checkboxes with today's control" works one way only.

### Minors

- m1 **"Run the n cases" is enabled when the source is not ready, and its count can come from an earlier selection**
  (`TestImpactTab.tsx:243`).
  - **What:** `disabled={!ready && !result}`. The old button was `disabled={!ready}`.
  - **Case 1:** on Objects, Analyze one object, then remove it. `ready` is false but a result exists, so the button
    stays enabled. `runBody()` → `body()` posts `object_uuids: []`, and the user gets a server refusal.
  - **Case 2:** on KB sync, pick another sync without Analyze. The button still says the old count but runs the new
    sync.
  - **Fix:** `disabled={!ready}`. Either `analyze.reset()` when the picked sync, story or objects change, or label the
    button "Run impacted tests" unless the result belongs to the current selection.

- m2 **Library lost the Kind sort (D10 says every view, filter and action is kept)** (`LibraryView.tsx`, `SortKey`; the old `SortTh col="kind"` was removed).
  - **What:** grouping actions apart from setups is still possible through the chips, so the loss is small, but it is
    a deviation from D10.
  - **Fix:** record it in As built as an accepted deviation and get the user's yes. Or keep Name sortable by
    `kind,name` with a second click. No code change needed if accepted.

- m3 **The sub-spec has no As built yet, and §7 asks for "a list in As built, one test per item" of kept filters and actions** (`58-06-application-workspace.md`).
  - **What:** I rebuilt the reachability list myself (Checklist above). The test-per-item mapping is not written
    anywhere.
  - **Fix:** write As built with the list (each item → its test name), decisions 1–8, the M1/M2 fixes and the
    `749e30b7` note.

- m4 **DataTableRow's new Space key has no test** (`shared/ui/data-table.tsx:66`).
  - **What:** this is a change to a primitive that 26 files use, and nothing fails if it breaks.
  - **Fix:** add one case to the DataTable test: Space on a focused row calls `onOpen` once, and Space on a button
    inside the row does not.

### Nits

- n1 **`749e30b7` carries the `RegressionBadge.tsx` deletion, so that commit does not typecheck** (`git show --stat 749e30b7`).
  - It breaks bisect at one commit. History is local, so the cost is low. Note it in As built rather than rewriting.

- n2 **Two copies of the four Testing view ids** (`app-tree.ts:106 OLD_TESTING_VIEWS`, `testing/paths.ts:6 TESTING_VIEWS`).
  - **Fix:** `app-tree.ts` could import the one in `paths.ts`, or the reverse, so the resolver and the Back links
    cannot drift.

## Not checked
- The full backend pytest at HEAD (I ran the API and KB suites; the author reports the full run).
- The live look on the fleet in both themes, and the panel's ⌘\ and overlay behaviour in a real browser. I did not
  re-run the probe; I only read its output and one screenshot. Live acceptance belongs to 58-09.
- Whether real Business Map evidence lists stay under the 500-uuid cap (a truncation would be silent; no live map
  was inspected).
- The Regression "Failing" box for a pack run against a real `GET …/testing/runs/{key}/steps` (fixture only).

## Verdict: NEEDS_CHANGES

Fix M1 (poll or invalidate the list on the workspace, with a test) and M2 (keep the changed list apart from the result,
make the stub mirror `changed_from_objects`, add a re-check test). m1–m4 should land in the same pass; m2 needs the
user's decision recorded in As built. All gates are green, and nothing else blocks.

---

# Re-review — 1f88659a..d40bcadb (genesis-review, 2026-12-15)

Commits: `6720889c` (fixes) and `d40bcadb` (web/static rebuild), local, not pushed. HEAD resolved = `d40bcadb`; tree
clean. `git diff --stat 1f88659a..d40bcadb -- web/src`: 10 files, +185 −26. No backend file changed.
`genesis-ctx check --since 1f88659a --repo genesis` maps the change to the same areas as before (features-stages,
web-shell), so the checklist above stands. Only the lines the fixes touch are re-answered here.

## Gates (run by me at d40bcadb)

| Gate | Result |
|---|---|
| `npm run lint` | 0 errors, 20 warnings (baseline 20; the new `eslint-disable-next-line react-hooks/exhaustive-deps` in `TestImpactTab.tsx` carries a reason) |
| `npm run typecheck` | clean |
| `npm test` | 127 files, 1813 tests passed (+5 since the first review) |
| stale bundle: `npx vite build --outDir /tmp/r5806b-static` then `diff -r … web/static` | identical |
| backend | not re-run: no backend change since the first review |

## Findings, one by one

- **M1 — fixed.**
  - `AppCrumbLabel` now calls `useApplications(APP_LIST_POLL_MS)` (`AppPanel.tsx:56-58`). `AppShell.tsx:57` mounts it
    whenever `sectionOf(pathname) === "app"`, and `nav.ts:48` returns `"app"` for every path under `/applications/`
    except Home. So the list polls on canvas pages too, where the panel is hidden. That covers the Overview banner
    in `ApplicationDetail`, the switcher, both live dots, scheduled syncs and executions.
  - `APP_LIST_POLL_MS = 15_000` is one constant in `hooks.ts`, and Home's `HOME_POLL_MS` aliases it, so the two
    cannot drift.
  - The Syncs edge effect also invalidates `qk.applications.all` with `exact: true` (`AppSectionViews.tsx:124-128`).
    A sync started from Syncs therefore clears at its end within the sync-status poll (2 s), not 15 s. `exact`
    keeps it from re-reading every detail query under that prefix.
  - Tests: `AppPanel.test.tsx` "the list keeps polling on an app page…" checks that the tree's Syncing dot and the
    switcher's "Syncing…" clear after one poll interval, and that a new list read happened. `syncs.test.tsx` "a sync
    that ends re-reads the applications list at once…" checks a second list read on the running→succeeded edge,
    with a list observer that does not poll.
  - Residual, accepted: an execution's live dot clears up to 15 s after it ends. That matches Home.

- **M2 — fixed.**
  - The listed objects now come from `analysed` (`TestImpactTab.tsx`, the `analysed` state). Only the settled result
    of a source request sets it. A source request is Analyze or the arrival analysis, matched by object identity
    `analyze.variables === sourceReq.current`. `toggle` never writes `analysed`.
  - The toggle now has three outcomes. Clearing some objects re-analyses the checked ones as objects. Re-checking
    all of them re-sends the source request (`analysedRequest(analysed.key)`), so the badges keep the sync's own
    changes. Clearing all calls `analyze.reset()`.
  - The MSW stub now mirrors `changed_from_objects`: it returns exactly the posted objects, each `change: "picked"`.
  - I replayed the review case against the new test "review M2: a cleared object stays listed…". VM_form stays
    listed and unchecked, and VM_score keeps "modified". Re-checking VM_form posts `{source:"sync", sync_id:2,
    max_hops:2}` and the box is checked again.
  - Why the author used a ref instead of `onSuccess`: TanStack v5 drops a `mutate(…, {onSuccess})` callback when a
    later `mutate` supersedes that call. That reason is sound, and the code comment records it.

- **m1 — fixed.**
  - Run is now `disabled={!ready || (cleared.size > 0 && checked.length === 0)}`.
  - The reset effect compares `selKey`, which is `keyOf(body())` built from source, sync, story, objects and depth,
    with `analysed.key`. On a mismatch it drops the result, the cleared set and the mutation. My case 2 (pick
    another sync without Analyze) now shows "Run impacted tests" for the new sync instead of the old count.
  - Case 1 (Objects with nothing picked) is covered by `!ready`.
  - Test "review m1: …" covers clearing every object and the depth change, including the posted 3-hop run body.

- **m2 — open, does not block SHIP.**
  - The Library Kind sort is not restored. Recording it as D10 deviation awaiting the user's yes is acceptable for
    SHIP. The loss is small, since the kind chips still group actions apart from setups, and either answer costs
    little.
  - Condition: the As built must record the user's answer before 58-06 is closed. If the answer is no, restoring
    `SortTh col="kind"` is a small follow-up with its own test.

- **m3 — open by design, does not block SHIP.**
  - The As built follows this verdict. It must still contain what §7 asks for: the kept filters and actions, each
    with its test name. My reachability list in the first review's checklist can be the starting point. It must
    also cover decisions 1–8, the M1/M2/m1 fixes, D10 (m2) and the `749e30b7` note (n1).

- **m4 — fixed.** `page-parts.test.tsx` "58-06: Space on a focused row opens it once…; Space on a control inside the
  row does not". It also checks that the default is prevented (`fireEvent` returns `false`).

- **n1 — accepted as proposed** (history kept; to be noted in As built).

- **n2 — fixed.** `testing/paths.ts` `TESTING_VIEWS = OLD_TESTING_VIEWS` from `app-tree.ts`. The import runs from
  `features/testing` to `features/applications`, the same direction `paths.ts` already used for `appSectionPath`, so
  it adds no import cycle.

## New nit

- n3 **The arrival request spells out the request shape instead of calling `body()`** (`TestImpactTab.tsx`,
  arrival effect: `analyse({ source: "sync", max_hops: …, sync_id: … })`).
  - **What:** `keyOf` is `JSON.stringify`, which depends on key order. The arrival literal matches `body()`'s order
    today, `source, max_hops, sync_id`.
  - **Risk:** if either is reordered, `analysed.key !== selKey` right after arrival, and the reset effect wipes the
    first analysis. The M2 and m1 tests would catch that, so the risk is low.
  - **Fix (optional):** build the arrival request through the same builder as `body()`, or have `keyOf` sort the
    keys.

## Not checked (re-review)

- I did not run the new tests against the old code myself, because I am read-only on the repo and did not create a
  worktree. I checked by reading that each test fails on the old code, which agrees with the author's report:
  - **M1:** without the poll, nothing re-reads the list after the first read.
  - **M2:** the old `shownChanged = result.changed` leaves one checkbox after the clear.
  - **m1:** the old `!ready && !result` leaves Run enabled.
- The live behaviour on the fleet: the 15 s poll on a real app page, and a real sync ending while Syncs or Overview
  is open. This belongs to 58-09's live acceptance.
- The full backend pytest (no backend change since the first review).

## Verdict: SHIP

M1, M2, m1, m4 and n2 are fixed, each with a test. All web gates are green, and the committed bundle matches a fresh
build. Two items stay open and do not block, because neither changes code:
- m2: the user's yes or no on the Library Kind sort, recorded as D10 in As built.
- m3: the As built itself, with the §7 list mapped to tests.
