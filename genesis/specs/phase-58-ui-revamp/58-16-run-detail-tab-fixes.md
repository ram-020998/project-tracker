# 58-16 — Run Detail tab fixes after the post-release review (genesis v0.86.1)

> **Status:** BUILT 2026-12-17 (§As built), review SHIP at round 3 (`reviews/58-10-post-release-review.md`, rounds 2–3,
> with 58-14 and 58-15). Base genesis `2d1c12da`; commits `9d29d823`, `75645595`, `40aea77c`, `52873042` (local, not
> pushed). Release open (with 58-14, 58-15).
> Was: SPEC-DRAFTED 2026-12-16. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Decision D37.
> Source: `reviews/58-10-post-release-review.md` (project-tracker `ca5f6fb`; NEEDS_CHANGES on `e540dd2e`, `19f22eb7`
> fine as shipped). Built by **genesis-dev** in the same checkout as 58-14 and 58-15, reviewed with them, released with
> them as **genesis v0.86.1**. The reviewer's tested scratch clone is `/tmp/58-10-postrev/` (the test code is in the
> report; delete the clone when this is built).

## 1. Scope

- **M1 — the regression test `e540dd2e` lacks.** The shipped "review m1" test passed 5/5 with the fix reverted. Add
  the reviewer's test (code in the report): it records the tab strip at every DOM change while leaving `/resolve`,
  and asserts no frame shows the Resolve tab gone with no tab selected. Show it failing with `e540dd2e`'s fix reverted
  and passing with it (5 runs each, as the reviewer did).
- **m1 — Flow for one frame before Documents.** Opening a finished run, or a link straight to a document
  (`/runs/:runId/docs/:docName`), draws Flow for one frame first.
- **m2 — the breadcrumb out of `/resolve` (D37: opens Flow).** On an escalated run, leaving `/resolve` by the run's
  breadcrumb changes the URL but keeps the Resolve tab. After the fix the breadcrumb lands on `/runs/:runId` with
  Flow, as a reload of that URL does.
- **The fix for m1 and m2:** as `e540dd2e` did for Resolve, work out the shown tab during render from the URL and the
  run data, and remove the three effects that switched a stored tab after the fact (the reviewer's scratch clone shows
  the change). The tab always follows the URL; the graph still renders only from the snapshot (ADR-090).
- **Nit:** `19f22eb7`'s comment says route support started in apwt 0.4.1; it started in 0.4.0.
- Each of m1 and m2 gets a DOM-recording test like M1's, shown failing without its fix.
- Out: the backend timing flake `test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay` (backlog).

## 2. Gates

One step per message (L-089): `cd genesis/web && npm run lint && npm run typecheck && npm test`; then `npm run build`;
then commit `web/static/` separately and check it with `git show --stat`. Stage by file. Commit locally; never push or
tag.

## 3. Review and release

genesis-review takes this diff with 58-14 and 58-15 (from the v0.86.0 tag) and closes the post-release review's M1,
m1, m2 and the nit in `reviews/58-10-post-release-review.md` as a new round. Released with them as genesis v0.86.1.

## As built

**Base.** `genesis-ctx status --brief` 2026-12-17: genesis `master` clean at `2d1c12da` (v0.86.0 + 58-14's and 58-15's
commits, both BUILT, review SHIP at round 2), ahead 7 of origin.

**Commits** (genesis, local only; nothing pushed or tagged):
- `9d29d823` — `RunDetailPage.tsx` (the shown tab, three effects and the `seeded` ref removed), `resolve.test.tsx`
  (the frame recorder and the M1, m1 and m2 tests), `tests/test_flow_api.py` (n1, comment only).
- `75645595` — `web/static` only (87 files; `git show --stat`; an out-of-tree `vite build` afterwards was identical
  and the tree stayed clean).
- `40aea77c` — review round 2 m1: the stored tab becomes "resolve" on `/resolve` during render; its test.
- `52873042` — `web/static` only (86 files; proven the same way).

**Changed** (`web/src/features/run-detail/RunDetailPage.tsx`).
- The shown tab is derived during render: `onResolveRoute ? "resolve" : selectedDoc ? "documents" : tab === "resolve"
  ? "flow" : tab`. It feeds `<Tabs value>` and the Graph/List switch, as before.
- The stored tab is seeded once during render (`useState` `seeded`, set in the first render with `run.data`): a
  finished run lands on Documents, except on `/resolve`. React re-renders before it commits, so no Flow frame is drawn.
- On `/resolve` the stored tab is set to "resolve" during render (`if (onResolveRoute && tab !== "resolve")`), so
  however the page reached `/resolve` (the tab, Open Resolve, the bell's link, Back), the run crumb or Back out of it
  opens Flow (D37).
- Removed: the seed effect, the `/resolve` route effect, the e540dd2e "review m1" effect, the `seeded` ref, and the
  `useEffect`/`useRef` imports. The graph, list and inspector still take `snapshotNodeStates(topology, snap.data)` and
  `snapshot={snap.data}`; `hooks.ts` is untouched (ADR-090). `showResolve` is unchanged (ADR-089).
- `tests/test_flow_api.py:650-651`: "the vendored apwt (0.4.1 since 58-10), which is route-capable (routes need
  0.4.0)" (n1).

**Tests** (`web/src/features/run-detail/resolve.test.tsx`). `watchTabs(mem)` records the run's tab strip (the
tablist holding "Flow", not the Graph/List control) at every DOM change: the path, the selected tabs, the active
panels and whether the Graph/List switch shows. A MutationObserver callback runs after each commit and before React's
passive effects, so a frame an effect would fix one render later is seen on every run. `onlyTab(frames, name)` lists
the frames that do not show exactly that one tab with one panel (and the switch only on Flow).
- M1: the shipped "review m1" test records frames from `mem.navigate(/runs/<id>)` and asserts no frame without a
  selected tab or panel, and Flow alone on `/runs/<id>`.
- m1: "a finished run opens on Documents from the first frame"; "a link to /runs/:id/docs/:name opens Documents from
  the first frame, on a run still going" (both record from mount).
- m2: "on an escalated run the run's crumb out of /resolve opens Flow, with Resolve still offered" (enters by the
  Resolve tab, so the stored tab is "resolve", then clicks the trail's run crumb).
- Round 2 m1: "in by a link to /resolve (the bell) from Documents, out by the crumb opens Flow".

Gates at `52873042`: `npm run lint` 0 errors / 20 warnings (the base; `features/run-detail` clean), `npm run
typecheck` clean, `npm test` **137 files / 1993 passed** (2d1c12da: 1989); `npm run build`; ruff clean on
`tests/test_flow_api.py`, `-k route_capable` 1 passed. The reviewer ran the full backend suite at `75645595`: 3045
passed, 5 skipped (the out-of-scope flake deselected); genesis-fleet 18 passed.

**Fail-without-fix evidence** (scratch clone `/tmp/58-16-scratch`, `git clone --shared` at `2d1c12da`,
`web/node_modules` symlinked, the 58-16 test file copied in, never committed; `vitest run resolve.test.tsx -t
"review m1|58-16"`):

| Page | M1 | m1 finished run | m1 doc link | m2 crumb | round 2 m1 | Runs |
|---|---|---|---|---|---|---|
| v0.86.0 (`2d1c12da`) | passed | **failed** | **failed** | **failed** | — | 5 / 5 |
| e540dd2e reverted (`git checkout 19f22eb7 -- RunDetailPage.tsx`) | **failed** (a frame `"selected": []`) | — | — | — | — | 5 / 5 |
| 58-16 with `tab === "resolve" ? "flow"` dropped | passed | passed | passed | **failed** | — | 3 / 3 |
| 58-16 with `selectedDoc ? "documents"` dropped | passed | passed | **failed** | passed | — | 3 / 3 |
| `9d29d823` (no round-2 line) | passed | passed | passed | passed | **failed** | 5 / 5 |
| 58-16 as built (dev checkout) | passed | passed | passed | passed | passed | 5 / 5 |

The m1 failures recorded a first frame `{"selected":["Flow"],"viewMode":true}` on `/runs/<id>` and on
`/runs/<id>/docs/draft.json`. m2 and round 2 m1 failed at the Flow check (`aria-selected="false"`). The reviewer
repeated these in its own runs and also moved the seed back into a `useEffect` (the finished-run test fails).

**Review.** Rounds 2 and 3 of `reviews/58-10-post-release-review.md`, which cover the combined v0.86.1 candidate
(58-14 + 58-15 + 58-16, genesis `v0.86.0..52873042`, genesis-fleet `ad6d8bc..cca1cea`). Round 2 **SHIP**: M1, m1 and n1
closed; m2 closed for the reported path; R2-m1 (entry to `/resolve` by a link, such as the bell, then the crumb landed
on the stored tab, not Flow) → fixed in `40aea77c`; R2-n1 (the ResolveTab's `setTab("documents")` is redundant) →
declined, see below; R2-n2 (this As built). 58-14 and 58-15 not regressed (no shared files; their files unchanged since
their round-2 heads). Round 3 **SHIP**: R2-m1 closed, R2-n1 declined with agreement, R3-n1 (nit) answered below.

**Decisions / deviations (no ADR deviation).**
1. **`/runs/:id/docs/:name` shows Documents from the URL** (D37: the tab always follows the URL), not from the seed,
   which therefore lost its `selectedDoc` branch. Behaviour change for the release notes: the Flow Inspector's document
   links (HitlBar, inspector panels, `openDoc`) now open the Documents tab on that document. Before, they changed the
   URL to `/docs/<name>` and kept Flow, a visible no-op since `d14dfe75` (v0.25.0). Back returns to Flow. The reviewer
   judged it right under D37 and in scope.
2. The seed keeps the `!onResolveRoute` guard: leaving `/resolve` on a finished run opens Flow, as the shipped "review
   m1" test expects.
3. R2-n1 declined. The ResolveTab's `setTab("documents")` now decides only where the run crumb goes from a document
   opened by a Resolve chip. It goes to Documents, as before. Removing the call would change that for no gain in a
   patch release.
4. R3-n1: the two ways back from a document are intended, not tested. From a document opened by a Resolve chip, the
   crumb returns to Documents (the stored tab is "documents"). From one opened in the Inspector, it returns to Flow
   (the stored tab stays "flow"). Each follows from what that entry stores.
5. Not changed: moving from `/runs/A` to `/runs/B` in the same mounted page keeps A's stored tab and seed (as the old
   ref did; no in-app path found).

**Lesson candidates.**
- If the URL or the data decides a value the page shows, derive it during render, or set state during render with a
  guard. An effect that syncs it runs after the commit, so the wrong frame is drawn once, every time. A test that waits
  with `waitFor` and then reads once cannot see that frame. Record frames with a MutationObserver: its callback runs
  after each commit and before passive effects, so it sees the frame on every run. A one-off CI failure was the only
  sign of e540dd2e's frame.
- To test "the stored state agrees with the URL", list every way into the route, including a plain link and Back, not
  only the in-page control. The first m2 test entered only by the tab and missed the bell's link (R2-m1, L-094).

**Code-map changes (for genesis-docs).** `web/src/features/run-detail/RunDetailPage.tsx`: the shown tab is derived
during render from the route (`/resolve` → Resolve, `/docs/:name` → Documents) and the stored tab (Resolve off its
route → Flow). The stored tab is seeded once during render (a finished run → Documents) and has no effects.
`resolve.test.tsx` holds `watchTabs`/`onlyTab`, the DOM-frame recorder for Run Detail's tabs.

**For genesis-release.** Released with 58-14 and 58-15 as genesis **v0.86.1**. One CI run of the candidate before the
tag (L-112; the reviewer's open line). The release notes should name the Inspector document links' change (decision
1). Live look not done (L-111): nobody watched the tabs in a real browser on main or userb. The user's browser checks
stay open. Scratch clones deleted: `/tmp/58-10-postrev/`, `/tmp/58-16-scratch`, and the reviewer's `/tmp/58-16-r3*` and
`/tmp/58-16-review-*`.

## Context manifest

```toml
areas    = ["web-runs"]
adrs     = ["ADR-090", "ADR-089"]
lessons  = ["L-060", "L-089", "L-094", "L-110"]
code     = ["genesis/web/src/features/run-detail/RunDetailPage.tsx", "genesis/web/src/features/run-detail/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/reviews/58-10-post-release-review.md", "tracker:specs/phase-58-ui-revamp/58-01-findings.md"]
upstream = ["58-10"]
```

## As run

_(genesis-release, 2026-12-17. Released with 58-14 and 58-15 as genesis **v0.86.1**. The full record (CI, deploy,
release notes, the genesis-docs hand-off) is in `58-14-qa-on-dev-host-override.md` §As run.)_

- **genesis:** tag `v0.86.1` on `6ab0b51c` (asked and confirmed). It carries this sub-spec's `9d29d823`, `75645595`,
  `40aea77c` and `52873042`.
- **CI:** the L-112 candidate run is **#7882475** (`release/v0.86.1-candidate` at `52873042`), green on all six jobs
  including `frontend`. That closes the reviewer's open line on the candidate. Master #7883710 green; tag #7884660
  treated as green on the user's word (the agent did not see it finish).
- **Deploy:** main and userb run 0.86.1 (`/openapi.json`) and serve the new bundle.
- **Release notes:** the Run Detail tab fixes, including the Inspector document links' change (decision 1), are in
  58-14 §As run.
- **Still open (L-111):** nobody has watched the tabs in a real browser on main or userb. The backend flake
  `test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay` is handed to genesis-docs for the backlog.
