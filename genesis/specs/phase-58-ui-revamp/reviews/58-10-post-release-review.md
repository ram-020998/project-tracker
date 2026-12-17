# Review 58-10 post-release — e540dd2e and 19f22eb7 at tag v0.86.0 (genesis-review, 2026-12-17)

What this change does: two genesis commits that shipped in v0.86.0 without a genesis-review (58-10 As run, step 10).
`e540dd2e` makes Run Detail render a derived `shownTab` (Flow while the stored tab is "resolve" and Resolve is not
offered) for `<Tabs value>` and the Graph/List switch, so leaving `/runs/:id/resolve` no longer commits a frame with no
tab selected. `19f22eb7` pins `TestWorkspace.runtime_version` to 0.3.1 in the Record-from-here refusal test, because
the workspace now holds the vendored apwt 0.4.1, which is route-capable. `2020b2b0` is the web/static rebuild for
`e540dd2e`.

Commits reviewed (all exist): `19f22eb7` (`tests/test_flow_api.py`, +3 −1), `e540dd2e`
(`web/src/features/run-detail/RunDetailPage.tsx`, +4 −2), `2020b2b0` (web/static only: `git diff --name-only
e540dd2e 2020b2b0` lists nothing outside `web/static/`). `v0.86.0` resolves to `2020b2b0` = `HEAD` of master; the
tree is clean.

## Gates (run by the reviewer at v0.86.0 = 2020b2b0)

- `npm run lint`: 0 errors, 20 warnings (the base count; none in `features/run-detail`).
- `npm run typecheck`: clean.
- `npx vitest run`: 135 files, **1967 passed**.
- Stale bundle: `npx vite build --outDir /tmp/58-10-postrev/static --emptyOutDir` then `diff -r … web/static`:
  IDENTICAL; `git status` stays clean.
- `pytest tests/test_flow_api.py`: **49 passed**. `ruff check tests/test_flow_api.py` (ruff 0.15.20): clean.
- Full app `pytest tests`: **2983 passed, 5 skipped, 1 failed** in 24:38. The failure is
  `tests/test_run_liveness.py::test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay`. That file and
  `genesis/runs/` are not touched by either commit. It passed alone three times (the file: 37 passed; `-k resync`
  twice: 5 passed). A load-dependent flake outside this review's scope; see Not checked.
- CI (`glab ci list`): #7866007 master success, #7866870 tag `v0.86.0` success, #7864853 candidate failed (the
  `frontend` test that `e540dd2e` fixes).

### Fail-first runs (scratch clone, never committed)

`git clone --shared --branch v0.86.0 … /tmp/58-10-postrev/genesis`, `web/node_modules` symlinked to the dev checkout.
The probe `web/src/features/run-detail/tabframes.probe.test.tsx` (only in the clone) puts a MutationObserver on the
page and records the run's tab strip (the tablist holding "Flow") at every DOM change: the selected tabs, the number
of active panels and whether the Graph/List switch shows. A MutationObserver callback runs after each commit and before
React's deferred passive effects, so it sees the frame an effect corrects one render later on every run, not only on a
slow runner.

| Run | Pre-fix page (`git checkout 19f22eb7 -- RunDetailPage.tsx`) | v0.86.0 page |
|---|---|---|
| Shipped test `resolve.test.tsx` "review m1: back on /runs/:id with no Resolve tab offered…" | **passed 5 / 5** | passed |
| Probe A: leaving `/resolve` with Resolve no longer offered | **failed 5 / 5**: frame `{"selected":[],"panels":0,"viewMode":false}` on `/runs/<id>` | passed 5 / 5 |
| Probe B: deep link to `/resolve` | — | passed (Resolve from the first frame) |
| Probe C: open a finished run on `/runs/<id>` | — | **failed**: first frame `{"selected":["Flow"],"viewMode":true}`, then Documents (m1) |
| Probe E: escalated run, `/resolve` → `/runs/<id>` | — | Resolve stays selected on `/runs/<id>` (m2) |

19f22eb7 pre-fix: `git checkout 0dd6d2e3 -- tests/test_flow_api.py` in the clone (the clone's `genesis` package is the
one imported: `genesis.__file__` = `/private/tmp/58-10-postrev/genesis/genesis/__init__.py`), `pytest -p
no:cacheprovider -k route_capable`: **1 failed** at line 652 (the pre-fix line number, so the old file ran, L-110). The
answer was 409 but `problems[0]` was "No QA environment: …": with the vendored 0.4.1 there is no route refusal, and the
general readiness problems come first. The file was restored to v0.86.0 after the run.

## e540dd2e — cause or symptom

The cause of the defect: the page keeps the tab in local state, while whether Resolve is offered comes from the URL and
the data (`showResolve = atEscalation || resolveOpened || onResolveRoute`, `RunDetailPage.tsx:69`). Leaving `/resolve`
drops the Resolve trigger and panel in the same render that still holds `tab = "resolve"`. The m1 effect
(`:94-96`) corrects the state one render later. The fix derives the shown value during render (`:98`), so the pair
"stored tab resolve, Resolve not offered" is never rendered, whatever produced it: leaving the route, or the gate
being answered elsewhere while the tab sits on Resolve. Both consumers of `tab` now read `shownTab`: `<Tabs value>`
(`:229`) and the Graph/List switch (`:219`). A grep of the file finds no other read of `tab`. The effect stays and
keeps the state converging, so Resolve does not come back by itself when an escalation reappears. The fix addresses
the cause of this defect. It does not cover the other places where an effect sets the tab one render late (m1, m2).

**Other tab transitions (L-094).** Every writer of `tab`: the seed effect (`:81-87`), the route effect (`:89-91`), the
m1 effect, `onTabChange` (`:100-107`), `startResolve` (`:109-112`), `openInStep` (`:125-128`) and the ResolveTab
`onOpenDoc` (`:260`). The handlers set the tab and navigate in one event, so React batches them into one render. Only
the effects set it a render late:
- the route effect runs while `run.isLoading` returns the loading state, so a deep link to `/resolve` has Resolve from
  the first frame (probe B passed);
- the seed effect runs in the first render that has `run.data`, which is also the first render with the tabs, so a
  finished run (and a `/docs/<name>` link) commits one Flow frame first (probe C, m1);
- leaving `/resolve` while Resolve is still offered keeps the Resolve tab on `/runs/<id>` (probe E, m2).

**ADR-090.** The diff does not touch how the graph is fed. `RunGraph`, `NodeListView` and `Inspector` still take
`states = snapshotNodeStates(topology, snap.data)` (`:121`) and `snapshot={snap.data}`. `useRunSnapshot` and
`useRunLive` are unchanged. `shownTab` only picks the visible tab and whether the switch shows.

## 19f22eb7 — still a behaviour test, and apwt 0.4.1 as vendored

- The test still proves the behaviour. Its assertions are unchanged: an older workspace apwt gets 409, with
  `problems[0]` naming "playwright-appian 0.4.0" (the route gate in `recording.py:375`, raised before the readiness
  checks), a bad `from_state` gets 400, and no capture is created. The pre-fix run above doubles as the mutation:
  without the route refusal, the same request fails the assertion. It was not loosened: it pins the version
  explicitly, as its siblings do (`test_testexec_record_from_here.py:151`, `test_testexec_orchestrator.py:168`,
  `test_story_verification.py:635`).
- It matches the vendored apwt. `vendor.py:19` `VENDORED_APWT_VERSION = "0.4.1"`. The tarball's sha256
  `7d29ed75…96db` equals `VENDORED_APWT_SHA256`, its SHA-1 `31ff3c45…a1` equals the registry `dist.shasum` recorded in
  58-10, and its `package/package.json` says `"version": "0.4.1"`. Its `dist` has `--route` (56 hits) and
  `waitForScreen` (29), so `route_apwt_problem("0.4.1", …)` correctly returns None against `ROUTED_MIN_APWT = (0, 4, 0)`
  (`routed.py:49`). The test no longer depends on the vendored version, which is what L-119 asks.

## Checklist

`genesis-ctx check --files web/src/features/run-detail/RunDetailPage.tsx tests/test_flow_api.py --repo genesis`:
areas web-runs, release-ci and security.

- [N/A] ADR-011, 019, 021, 025, 029, 031, 033, 034, 035, 045, 046, 047, 049, 061, 062, 063, 065, 068, 069, 074, 076,
  084, 085, 086, 087, 091, 094: engine, agents, chat, workflows, the Hub, boards, schedules or system items. The two
  commits change one page component and one test, and the test changes only a monkeypatch.
- [OK] ADR-008 / 026: the change stays in the local SPA. No network surface is added.
- [OK] ADR-009 / 089: the Resolve tab and the strip still show whenever `atEscalation` (`:69`, `:235`, `:246-247`, `:257`); only
  which tab is visible changes. Resolve still only proposes, and the confirms are untouched.
- [OK] ADR-027 / 055 / 093: only the shared `Tabs` and `SegmentedControl` are used; no class, token or control is
  added.
- [OK] ADR-028 / L-010: no `fetch` or `/api` in the diff.
- [OK] ADR-032 / L-016: the header credits (`:134-144`) are untouched.
- [OK] ADR-066: the `Inspector` props are unchanged.
- [OK] ADR-077: this review used `genesis-ctx` and ranged reads, and ran with no trust-all flag.
- [OK] ADR-080 / L-057: one tag; genesis-workflows `pyproject.toml:17-25` pins `v0.86.0` for all four packages.
- [OK] ADR-081 / 082 / 083: the Record-from-here gate stays program code (`recording.py:375`); the test runs nothing
  in a browser.
- [OK] ADR-090 / L-005 / L-060 / L-066: see the ADR-090 paragraph above.
- [OK] L-003: `useRunLive(runId, active)` is unchanged.
- [OK] L-006 / L-034 / L-067: topology and layout are unchanged.
- [N/A] L-007, 008, 013, 017, 018, 022, 044, 045, 051, 059, 087, 088, 090, 092, 098, 099, 104, 105, 113, 116, 117, 122,
  125, 128, 129, 130, 131: transcripts, events, workflows, chat trust, SSE framing, the docs corpus, shell guards,
  table sizing, packaging, process reaping, reports, Kiro v3, the canonical kind list, DB copies, paths, memory and
  change detection. None is touched.
- [OK] L-011: no contract shape or fixture changes.
- [OK] L-015: no new import.
- [OK] L-025 / L-027: ruff is pinned (0.15.20), and the changed test file is clean.
- [OK] L-030: `e540dd2e` touches `web/**`, so the `frontend` job ran on #7866007 and #7866870, both green.
- [OK] L-056: the tag holds both fixes and the rebuild (`git log v0.86.0`).
- [OK] L-069 / L-123: no `asChild`, no opacity modifier.
- [OK] L-089: `2020b2b0` holds only `web/static`, and a fresh build is identical.
- [VIOLATION] L-094: the fix covers every producer of the "Resolve not offered" pair, but two other effect-driven tab
  writers show a wrong frame or a wrong tab (m1, m2).
- [OK] L-100: only `glab ci list` was read; no variables.
- [N/A] L-101: no internal tool was run through npx; `npx vite` and `npx vitest` resolve from `web/node_modules`.
- [VIOLATION] L-110: the As run says it plainly ("Not fail-first locally (it passes here without the fix too)"), and
  the shipped test passed 5 / 5 here without the fix. The fix is proved only by one slow CI runner's timing (M1).
- [OK] L-111: the 58-10 release notes say acceptance is open.
- [OK] L-112: the candidate ran in CI (#7864853), and the fix went through the master pipeline (#7866007) before the
  tag.
- [OK] L-119: the vendored tarball matches the recorded sha256 and SHA-1, and the test no longer depends on the
  vendored version.
- [OK] Gate `npm run lint && npm run typecheck && npm test`: 0 errors, clean, 1967 passed.
- [OK] Gate `npm run build`, web/static committed: the fresh build is identical to `web/static`.

## Findings

### Blockers

None.

### Majors

- M1 **No regression test fails without the e540dd2e fix** (`web/src/features/run-detail/resolve.test.tsx:481-509`).
  What: the m1 test waits for the Resolve trigger to disappear, then reads Flow's `aria-selected` once. Problem: in
  jsdom, by the time `waitFor` passes, the m1 effect has usually already run, so the test passed 5 / 5 with the pre-fix
  page. It failed once on CI only because the runner was slow (#7864853). If someone later drops `shownTab` (for
  example to "simplify" back to the effect), nothing fails locally, and CI fails only now and then. Fix: in that test,
  record the tab strip at every DOM change after `mem.navigate`, and assert that no frame had zero selected tabs or
  zero active panels. This failed 5 / 5 without the fix and passed 5 / 5 with it (probe A):
  ```ts
  const frames: { selected: number; panels: number }[] = [];
  const mo = new MutationObserver(() => {
    const list = [...document.querySelectorAll("[role=tablist]")]
      .find((l) => [...l.querySelectorAll("[role=tab]")].some((t) => t.textContent === "Flow"));
    if (list) frames.push({ selected: list.querySelectorAll("[role=tab][aria-selected=true]").length,
      panels: document.querySelectorAll("[role=tabpanel][data-state=active]").length });
  });
  mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-selected"] });
  await mem.navigate(`/runs/${RUN}`);
  // … the existing waits …
  mo.disconnect();
  expect(frames.length).toBeGreaterThan(0);
  expect(frames.filter((f) => f.selected === 0 || f.panels !== 1)).toEqual([]);
  ```
  The `find` matters: the Graph/List `SegmentedControl` is also a `tablist`, and the first version of the probe read it
  by mistake. If skipped: the shipped fix has no guard.

### Minors

- m1 **Opening a finished run commits one Flow frame before Documents** (`RunDetailPage.tsx:79-87`, from
  `d14dfe75`, 2026-07-15; the `selectedDoc` branch from `f9f126c2`). What: the tab starts as "flow", and the seed
  effect switches it to "documents" in the first render that has `run.data`, which is also the first render with the
  tabs. Problem: open `/runs/<id>` for a done run. The first committed frame is `{"selected":["Flow"],
  "viewMode":true}`, so the Flow panel and its Graph/List switch are live, then Documents follows (probe C, fails at
  v0.86.0). A `/runs/<id>/docs/<name>` link goes through the same branch. This is the same one-render-late class as
  e540dd2e. It is older than e540dd2e, and the dev's own lesson candidate (2) in the As run names it. Fix: seed during
  render instead of in an effect (with m2's fix, so Resolve needs no seed branch):
  `const [seeded, setSeeded] = useState(false); if (!seeded && run.data) { setSeeded(true); if (!onResolveRoute &&
  (selectedDoc || terminal)) setTab("documents"); }`. Then delete the `seeded` ref and its effect. React re-renders
  before it commits, so no Flow frame is committed. The `!onResolveRoute` guard is needed: without it, leaving
  `/resolve` on a done run shows Documents and the shipped m1 test fails (I tried this first). Add probe C's assertion
  as the test. If skipped: every finished run's page can paint Flow for one frame on open.
- m2 **Leaving `/resolve` while Resolve is still offered keeps the Resolve tab on `/runs/<id>`**
  (`RunDetailPage.tsx:89-98`). What: only the route effect and the m1 effect tie the tab to the URL, and neither runs
  when Resolve is still offered. Problem: on an escalated run's `/runs/<id>/resolve`, click the trail's run crumb
  (`esc · <id>`, which links to `/runs/<id>` on a sub-route, 58-07 §1). The URL changes, but the Resolve tab stays
  selected (probe E: final selected `["Resolve"]` on `/runs/<id>`), so the link appears to do nothing. Reloading the
  same URL then lands on Flow. Every in-page way to select Resolve already navigates to `/resolve` (`onTabChange`
  `:103`, `startResolve` `:110`, the strip through `onTabChange` `:247`), so "resolve" off that route comes only from
  an outside navigation. Fix: let the URL decide Resolve. Use `const shownTab: RunTab = onResolveRoute ? "resolve" :
  tab === "resolve" ? "flow" : tab;` and delete the route effect (`:89-91`) and the m1 effect (`:94-96`). If skipped:
  the run crumb does nothing visible from the Resolve tab of an escalated run, and the URL no longer says what is
  shown.

  **Both fixes tried in the scratch clone** (the page loses three effects, the ref and the `useEffect`/`useRef`
  imports): `tsc --noEmit` clean, `eslint RunDetailPage.tsx` clean, `vitest run src/features/run-detail` 11 files /
  157 passed (the shipped 153 plus probes A, B, C, E; C now passes, and E shows Flow on `/runs/<id>`), and the full
  `vitest run` 136 files / 1971 passed. Whether the run crumb should open Flow (the reload behaviour) or keep Resolve
  is a product call. This fix picks Flow, because a reload of the same URL already lands there.

### Nits

- n1 **The new test comment dates route support to 0.4.1** (`tests/test_flow_api.py:650`). It says the vendored apwt
  "is route-capable since 0.4.1". Routes need 0.4.0 (`routed.py:49`); 0.4.1 is the first route-capable version
  Genesis vendors. Fix: "The workspace holds the vendored apwt (0.4.1 since 58-10), which is route-capable: pin an
  older one (L-119)."

## Not checked

- The live look: probes C and E show the committed frames in jsdom. I did not watch a browser paint the Flow frame on
  main or userb (the user's browser checks, 58-10 Deferred).
- `test_run_liveness.py::test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay` failed once in the
  full suite and passed alone three times. It is outside these commits, and I did not rerun the 25-minute suite to
  capture its assertion. It should go to the backlog as a possible load-dependent flake.
- The user's own items, not reviewer work: the full Sync per application once the Appian environments are back (D39),
  the browser checks, and the `release/v0.86.0-candidate` branch. For the branch decision: it points at `19f22eb7`,
  which is an ancestor of `v0.86.0` (`git merge-base --is-ancestor`), so deleting it loses no commit. It still keeps
  the failed pipeline #7864853 attached to a named ref.
- The scratch clone `/tmp/58-10-postrev/` holds the probe, the static build and the m1 + m2 fix attempt (uncommitted
  in the clone). It is left for the fix sub-spec to reuse; delete it when done.

## Verdict: NEEDS_CHANGES

M1 (a deterministic regression test for e540dd2e) is required. m1 and m2 are the same one-render-late tab class and
should go into the same small v0.86.1 fix sub-spec, with probe C's and probe E's assertions as their tests. n1 is
optional. No change to the shipped behaviour of 19f22eb7 is needed.

---

## Round 2 — 58-16 (`9d29d823`, `75645595`), with the combined v0.86.1 candidate 58-14 + 58-15 + 58-16 (genesis `v0.86.0`..`75645595`, genesis-fleet `ad6d8bc..cca1cea`) (genesis-review, 2026-12-17)

What this round covers: 58-16 fixes this review's M1, m1, m2 and n1 (spec `58-16-run-detail-tab-fixes.md`, D37). Run
Detail loses its three tab-switching effects and the `seeded` ref. The stored tab is seeded once during render
(`RunDetailPage.tsx:86-90`), and the shown tab is derived from the URL (`:91`: `onResolveRoute ? "resolve" :
selectedDoc ? "documents" : tab === "resolve" ? "flow" : tab`). The round also covers the whole candidate: gates over
all of it, and a check that 58-14 (SHIP at round 2, head `98966ac4`) and 58-15 (SHIP at round 2, head `2d1c12da`) did
not regress.

Commits (all exist; `git log --oneline v0.86.0..75645595` lists the nine named in the brief). The genesis tree is clean
at `75645595` (master, ahead 9, nothing pushed or tagged). `9d29d823` changes 3 files: `RunDetailPage.tsx` (+14 −25),
`resolve.test.tsx` (+118 −1) and `tests/test_flow_api.py` (+2 −1, comment only). `75645595` holds only `web/static/`
(`git diff --name-only 9d29d823 75645595`, nothing outside it; 87 files). No 58-16 file is touched by 58-14 or 58-15,
so the combined diff has no overlapping hunks. genesis-fleet: one commit `cca1cea` (ahead 1, unpushed), 3 files.

### Gates (run by me, one per step, at `75645595`)

- `npm run lint`: 0 errors, 20 warnings (the base count). `npx eslint src/features/run-detail src/shared/layout
  src/features/settings`: 4 warnings, all in files the candidate does not touch (`CliTab.tsx`, `SpecForm.tsx`,
  `McpTab.tsx`); `features/run-detail` is clean.
- `npm run typecheck`: clean.
- `npm test`: **137 files, 1992 passed**.
- Stale bundle: `npx vite build --outDir /tmp/58-16-review-static --emptyOutDir`, then `diff -r … web/static`:
  IDENTICAL. `git status --short`: 0 lines.
- `ruff check genesis` plus the five touched test files (ruff 0.15.20): all checks passed.
- Targeted pytest (`test_flow_api`, `test_qa_on_dev_host`, `test_instance_banner`, `test_environment_types`,
  `test_phase56_api`): **164 passed**.
- Full backend `pytest tests`, with only the out-of-scope flake deselected
  (`test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay`): **3045 passed, 5 skipped, 1 deselected**
  in 33 min 34 s, exit 0. This is 58-14 round 2's 3020 plus 58-15's new tests.
- genesis-fleet `pytest tests`: **18 passed**.

### Fail-first and mutations (my own runs in `/tmp/58-16-scratch`, left uncommitted)

Each line is a page swapped into the clone under the shipped 58-16 test file, then `vitest run resolve.test.tsx -t
"review m1|58-16"`.

| Page | M1 ("review m1") | m1 finished run | m1 doc link | m2 crumb | Runs |
|---|---|---|---|---|---|
| v0.86.0 (`git show 2d1c12da:…RunDetailPage.tsx`) | passed | **failed** | **failed** | **failed** | 3 / 3 |
| pre-e540dd2e (`git show 19f22eb7:…`) | **failed** | — | — | — | 3 / 3 |
| 58-16 with `tab === "resolve" ? "flow" :` dropped | passed | passed | passed | **failed** | 1 |
| 58-16 with `selectedDoc ? "documents" :` dropped | passed | passed | **failed** | passed | 1 |
| 58-16 with the seed moved back into a `useEffect` | passed | **failed** | passed | passed | 1 |
| 58-16 as shipped (dev checkout, full suite) | passed | passed | passed | passed | — |

These match the developer's claims. Every branch of `:89-91` has a test that fails without it. After each run the
clone's page and test file were restored by `cp -f` from the dev checkout, and `diff -q` confirmed them identical.

### Round 1 findings

- **M1 — CLOSED.** `resolve.test.tsx:518` ("review m1: …") now attaches `watchTabs` (`:447`) before
  `mem.navigate(`/runs/${RUN}`)`. It asserts that frames were recorded, that no frame has zero selected tabs or ≠ 1
  active panel, and, through `onlyTab` (`:473`), that every frame on `/runs/<id>` shows Flow alone with the Graph/List
  switch. The recorder is filtered to the tablist holding "Flow", as this review asked. It failed 3 / 3 with
  `e540dd2e`'s page reverted and passes on the 58-16 page.
- **m1 — CLOSED.** The seed runs during render (`:87-90`), so React re-renders before the first commit. The first
  `/docs/:name` frame comes from the URL (`:91`). Tests `:566` (finished run, watcher attached before `mount()`) and
  `:578` (doc link on a running run) fail on the v0.86.0 page and pass now. The seed-in-effect mutation fails `:566`.
- **m2 — CLOSED for the reported path, with a remainder (R2-m1 below).** With the stored tab "resolve" (entered by
  the tab or by Open Resolve, `:95`, `:103`), the run crumb now lands on Flow with Resolve still offered (`:597`). That
  test fails on the v0.86.0 page and when the `"flow"` branch is dropped. Entering `/resolve` by a link (the bell's
  escalation notice) still breaks D37; see R2-m1.
- **n1 — CLOSED.** `tests/test_flow_api.py:650-651` now reads "the vendored apwt (0.4.1 since 58-10), which is
  route-capable (routes need 0.4.0)". This matches `routed.py:49` (`ROUTED_MIN_APWT = (0, 4, 0)`). Ruff is clean, and
  the test file passed in the targeted run.

### The developer's decision: `/runs/:id/docs/:name` shows Documents from the URL

Right under D37, and in scope. D37 says "the tab always follows the URL", and m1 names the doc link
(`/runs/:runId/docs/:docName`) as an affected path. Keeping Flow on that URL when the link comes from inside the page
would need a second rule for the same URL, and the address bar would again disagree with the page. The visible change
is in `openDoc` (`:72`), reached from the Inspector's HitlBar and GatePanel (`Inspector.tsx:65`, `HitlBar.tsx:196`). It
used to change the URL and keep Flow, a visible no-op: a grep shows `docName` is read only at `RunDetailPage.tsx:34`,
so nothing in the Flow tab reacted to it. Now it opens Documents with that document. I probed the way back in the
clone: on a running run, Flow, then `navigate(/docs/draft.json)` (Documents), then Back gives `["Graph","Flow"]`. The
stored tab stayed "flow", so Back returns to Flow. The seed no longer needs a `selectedDoc` branch, because `:91`
covers it on every render. Documenting this behaviour change is the As built's job (n2 below).

### ADR-090 and ADR-089

- **ADR-090: OK.** `9d29d823` touches no line that feeds the graph, the list or the inspector. `states =
  snapshotNodeStates(topology, snap.data)` and `snapshot={snap.data}` are unchanged. `hooks.ts` (`useRunSnapshot`,
  `useRunLive`) is not in the diff. `shownTab` only picks the visible tab and whether the Graph/List switch shows
  (`:212`, `:222`).
- **ADR-089: OK.** `showResolve = atEscalation || resolveOpened || onResolveRoute` (`:69`) is unchanged, so the
  Resolve trigger and panel still render whenever `atEscalation`, and so does the Flow strip (`liveEsc`). Test `:597`
  asserts the Resolve tab is still offered after leaving `/resolve`. Resolve's confirms are untouched.

### Checklist

From `genesis-ctx check --files web/src/features/run-detail/RunDetailPage.tsx
web/src/features/run-detail/resolve.test.tsx tests/test_flow_api.py --repo genesis` (areas release-ci, security,
web-runs). For 58-14 and 58-15, their own round-2 checklists stand. Their files are untouched since, and the gates
above re-ran over them.

- [N/A] ADR-011, 019, 021, 025, 029, 031, 033, 034, 035, 045, 046, 047, 049, 061, 062, 063, 065, 068, 069, 074, 076,
  081, 084, 085, 086, 087, 091, 094: engine, agents, chat, workflows, the Hub, boards, schedules, system items. 58-16
  changes one page component, its test and a comment.
- [OK] ADR-008 / 026: the change stays in the local SPA. No network surface is added.
- [OK] ADR-009 / 089: see above.
- [OK] ADR-027 / 055 / 093: only the shared `Tabs` and `SegmentedControl`; no class, token or control is added.
- [OK] ADR-028 / L-010: no `fetch` or `/api` in the page diff. The tests' MSW handlers use `/api/...`.
- [OK] ADR-032 / L-016: the header credits are untouched.
- [OK] ADR-066: the `Inspector` props are unchanged.
- [OK] ADR-077: this review used `genesis-ctx` and ranged reads, and ran with no trust-all flag.
- [OK] ADR-080: one repo, one version. The version bump is the release agent's job and is not in this candidate.
- [OK] ADR-082 / 083: 58-16 runs nothing in a browser. 58-14's ADR-082 amendment was judged in its own review.
- [OK] ADR-090 / L-060 / L-066: see above.
- [OK] L-003: `useRunLive(runId, active)` is unchanged.
- [OK] L-005 / L-006 / L-034 / L-067: events, topology and layout are unchanged.
- [N/A] L-007, 008, 013, 017, 018, 022, 044, 045, 051, 087, 088, 090, 092, 098, 099, 104, 105, 113, 116, 117, 122, 125,
  128, 129, 130, 131: none of their subjects is touched.
- [OK] L-011: no contract shape or fixture changes in 58-16. The tests' MSW bodies follow the existing snapshot and
  documents shapes in the file.
- [OK] L-015: no new import. `useEffect` and `useRef` were removed.
- [OK] L-025 / L-027: ruff 0.15.20, clean.
- [OK] L-030: 58-16 touches `web/**`, so the `frontend` job will run at the tag.
- [OK] L-056: `9d29d823` holds the page, its tests and the comment together; `75645595` holds the bundle.
- [OK] L-057: no pin moves in this candidate. genesis-workflows still pins `v0.86.0` until the release bumps it.
- [OK] L-059: no graph change.
- [OK] L-069 / L-123: no `asChild`, no opacity modifier.
- [OK] L-089: the bundle commit holds only `web/static`, and a fresh out-of-tree build is identical.
- [VIOLATION] L-094 (minor): five writers set the stored tab: the seed (`:89`), `onTabChange` (`:95`),
  `startResolve` (`:103`), `openInStep` (`:119`) and the ResolveTab's `onOpenDoc` (`:253`). Two entries reach
  `/resolve` without setting it: the bell's link and Back. The fix covers the writers that set "resolve" but not an entry by
  link (R2-m1).
- [OK] L-100: no CI variables were read. CI was not queried; this candidate has no pipeline yet.
- [N/A] L-101: `npx vite`, `npx vitest` and `npx eslint` resolve from `web/node_modules`.
- [OK] L-110: each new test ran and failed on the page without its branch and passed with it (table above). The full
  vitest and pytest suites ran at `75645595`.
- [OK] L-111: live acceptance is not claimed; see Not checked.
- [VIOLATION→open] L-112: the candidate has not run in CI. It is local only, nine commits ahead. Give it one CI run (a
  candidate branch, as v0.86.0 did) before the tag. This is a release-agent step, not a code finding.
- [OK] L-119: unchanged. The comment now matches `ROUTED_MIN_APWT`.
- [OK] Gate `npm run lint && npm run typecheck && npm test`: 0 errors, clean, 1992 passed.
- [OK] Gate `npm run build`, web/static committed: the fresh build is identical.

### Findings

#### Blockers

None.

#### Majors

None.

#### Minors

- R2-m1 **Out of `/resolve` by the run crumb opens Documents, not Flow, when `/resolve` was reached by a link**
  (`RunDetailPage.tsx:91`, comment `:79-80`). What: `:91` shows Resolve on `/resolve` from the URL, but nothing writes
  "resolve" into the stored tab on that path. Only `onTabChange` and `startResolve` do. Problem: an escalated run
  shows the Documents tab (or a finished run is seeded to Documents). The user opens the bell's escalation notice,
  whose link is `/runs/<id>/resolve` (`genesis/runtime/notifications.py:174`, D12 item 8), and then clicks the run
  crumb `esc · <id>`. The page lands on `/runs/<id>` with **Documents** (probe R1 in the clone: selected
  `["Documents"]`, the Flow assertion fails). D37 says the crumb opens Flow, "as a reload of that URL does", and the
  code comment at `:79-80` says the same. The ResolveTab's doc link (`:253`) gives a second route into this state: it
  stores "documents", then Back returns to `/resolve`, then the crumb opens Documents. Test `:597` enters only by the
  tab, so nothing catches this. Before 58-16 the same path kept Resolve (the old m2). So this is a remainder of m2,
  not a new regression. Fix (tried in the clone): one line after the seed,
  `if (onResolveRoute && tab !== "resolve") setTab("resolve");`, the same render-time pattern as the seed. Add probe
  R1 as a test: an escalated run, click Documents, `mem.navigate(`/runs/${RUN}/resolve`)`, click the run crumb, expect
  Flow. With that line, `vitest run src/features/run-detail` gives 10 files / 158 passed (the shipped 156 plus probes
  R1 and R2), and `eslint RunDetailPage.tsx` is clean. If skipped: the main entry to Resolve (the notice) leaves the
  crumb landing on whatever tab was last stored, which contradicts D37 and the code's own comment. A browser user sees
  Documents where the decision promised Flow. Not data-affecting.

#### Nits

- R2-n1 **The ResolveTab's `setTab("documents")` (`:253`) no longer decides what the doc link shows.** `:91` shows
  Documents on `/docs/:name` anyway. Today the call only changes what a later off-doc URL shows: Back to `/resolve`,
  then the crumb (R2-m1). With R2-m1's fix it is harmless. Removing it would make `openDoc` the one way to open a
  document. Optional.
- R2-n2 **The As built is still empty** (`58-16-run-detail-tab-fixes.md`, "_(filled by genesis-dev)_"). 58-14 and 58-15
  wrote theirs with the SHIP, so this is expected. When it is written, it should record the behaviour change in the
  Inspector's document links (Flow → Documents, a former no-op), and the v0.86.1 release notes should mention it.

### Combined candidate: regressions

None found. 58-16 shares no file with 58-14 or 58-15. Since their round-2 heads (`98966ac4`, `2d1c12da`), their files
are unchanged, and the bundle in `75645595` is a fresh build of the whole tree (identical to my out-of-tree build).
Over the whole candidate: the full vitest suite (1992), the full backend suite (3045 passed, 5 skipped) and the fleet
tests (18) pass. Lint shows the base 20 warnings and typecheck is clean.

### Not checked

- The live look: every frame claim is jsdom with a MutationObserver. Nobody watched a real browser paint on main or
  userb. The user's browser checks stay open (58-10 Deferred), now also for 58-14's warning and 58-15's banner.
- CI for the candidate (L-112): not run yet; see the checklist.
- The deselected backend flake `test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay`: out of scope,
  in the backlog.
- Run Detail kept mounted across a change of run id (`/runs/A` → `/runs/B` in one page instance) keeps `seeded` and
  `tab` from run A. The old ref behaved the same way, so this is not a 58-16 regression. I did not look for an in-app
  path that does this.
- Scratch clones: `/tmp/58-16-scratch` is left as it was (page and test file identical to the dev checkout,
  uncommitted, plus the `node_modules` symlink). My probes R1/R2 and the R2-m1 fix were removed after the runs.
  `/tmp/58-16-review-static` and `/tmp/58-16-review-pytest.log` are mine and can be deleted.

### Verdict: SHIP

M1, m1 and n1 are closed. m2 is closed for the path it reported, and the tests discriminate (every branch fails its
test when removed). There are no blockers or majors, and every gate is green over the whole v0.86.1 candidate. 58-14
and 58-15 hold. I recommend folding R2-m1 (one line plus one test) into v0.86.1 before the tag, because it is the
bell's path into Resolve and D37 names its outcome. Per the severity rule it does not block. Before the tag, give the
candidate one CI run (L-112).

## Round 3 — R2-m1 fix (`40aea77c`, `52873042`), combined v0.86.1 candidate (genesis `v0.86.0`..`52873042`, genesis-fleet `ad6d8bc..cca1cea`, unchanged) (genesis-review, 2026-12-17)

What this round covers: the diff `75645595..52873042`. Outside `web/static/` it is 2 files, +31 lines:
`RunDetailPage.tsx` (+3: a two-line comment and `:93` `if (onResolveRoute && tab !== "resolve") setTab("resolve");`,
right after the seed at `:86-90` and before `shownTab` at `:94`) and `resolve.test.tsx` (+28: the test at `:626`).
`52873042` holds only `web/static/` (86 files; `git diff --name-only 40aea77c 52873042` lists nothing outside it). The
genesis tree is clean at `52873042` (master, ahead 11, nothing pushed or tagged). genesis-fleet is still `cca1cea`. No
Python changed since round 2, so the backend suite was not re-run.

### The fix

`:93` sets the stored tab during render, the same pattern as the seed. It is a `useState` setter called in the
component's own render, which React allows: React discards the render and re-runs it before committing, so no frame
shows the old tab. It converges in one extra render because of the `tab !== "resolve"` guard. It sits before every
early return (`run.isLoading`, `run.isError`), so hook order is unchanged. On `/resolve` the shown tab was already
"resolve" (`:94`), so the line only aligns the stored tab with what is shown. It cannot override something the user
sees. Every writer of the stored tab (L-094) now agrees with D37 on the way out of `/resolve`:

- entering by the tab (`onTabChange`, `:98`) or Open Resolve (`startResolve`, `:106`) already stored "resolve";
- entering by a link (the bell, `notifications.py:174`) or by Back now stores it at `:93`;
- leaving by a tab click (`:100`) stores the clicked tab, so Documents and Flow still open what was clicked;
- leaving by the crumb or Back reads "resolve" off its route, which shows Flow (`:94`).

The second route from round 2 (ResolveTab doc chip, then Back to `/resolve`, then the crumb) goes through `:93` on the
Back render, so it now opens Flow too.

### Gates (run by me, one per step, at `52873042`)

- `npm run lint`: 0 errors, 20 warnings (the base count).
- `npm run typecheck`: clean.
- `npm test`: **137 files, 1993 passed** (round 2's 1992 plus the new test).
- Stale bundle: `npx --no-install vite build --outDir /tmp/58-16-r3-static --emptyOutDir`, then `diff -rq` against
  `web/static`: IDENTICAL. `git status --short`: 0 lines.

### Fail-first (my own clone `/tmp/58-16-r3`, from `git archive 52873042 web`, `node_modules` symlinked)

I did not touch `/tmp/58-16-scratch` (left uncommitted as asked).

| Page under the `52873042` test file | `vitest run resolve.test.tsx -t "review m1\|58-16"` |
|---|---|
| `git show 9d29d823:…RunDetailPage.tsx` (no `:93`) | **1 failed**, 4 passed: the new `:626` test fails at the Flow `waitFor` (`aria-selected="false"`), the right reason |
| `git show 52873042:…RunDetailPage.tsx` (`git diff --no-index --quiet` against the dev checkout: identical) | 5 passed |

This matches the developer's claim. The test is a real regression test for R2-m1 (L-110): it records frames with
`watchTabs` after entering `/resolve` by `mem.navigate` from Documents, and asserts every `/runs/<id>` frame shows Flow
alone (`onlyTab(onRun, /^Flow$/)` is empty, with `onRun.length > 0`).

### ADR-090 and ADR-089

- **ADR-090: OK.** The diff touches no data path. `states = snapshotNodeStates(topology, snap.data)`, `hooks.ts` and
  the `/live` hint path are unchanged; `:93` only writes the local tab state.
- **ADR-089: OK.** `showResolve` (`:69`) and the escalation strip are unchanged. The new test's escalated run still
  offers Resolve, and Resolve's confirms are not in the diff.

### Round 2 findings

- **R2-m1 — CLOSED.** `:93` plus test `:626`, which fails without the line and passes with it.
- **R2-n1 — not taken; I agree.** With `:93`, the ResolveTab's `setTab("documents")` (`:256`) no longer affects the
  way out of `/resolve`. It still decides one thing: the crumb from a document opened by a Resolve chip lands on
  Documents (stored "documents"). Without it the crumb would land on Flow (stored "resolve" off its route). Keeping
  that behaviour unchanged is the smaller and safer diff for a patch release. One note: a document opened from the
  Inspector (`:166`, `:184`, plain `openDoc`) keeps the stored "flow", so its crumb lands on Flow. The two entry points
  therefore return differently, and no test pins either one. See R3-n1.
- **R2-n2 — open, as planned.** The As built is to be written after this round. It should record the Inspector
  document links' change (Flow → Documents), `:93`, and these fail-first results. The v0.86.1 release notes should
  mention the Inspector change. This does not block the verdict; the docs and release steps need the As built.

### Checklist (round 3 delta)

`genesis-ctx check` areas are the same as round 2 (release-ci, security, web-runs). Every round-2 line stands except:

- [OK] L-094 (was VIOLATION, minor): every writer and entry into `/resolve` is listed above, and the link and Back
  entries now store "resolve".
- [OK] L-110: the new test ran and failed on the page without `:93`, and passed with it, in my own clone.
- [OK] L-089: the bundle commit holds only `web/static`, and a fresh out-of-tree build is identical.
- [OK] L-056: `40aea77c` holds the page line and its test together.
- [VIOLATION→open] L-112: still local only (ahead 11). Give the candidate one CI run before the tag. This is a
  release-agent step, not a code finding.
- [OK] Gates `npm run lint && npm run typecheck && npm test`: 0 errors, clean, 1993 passed.

### Findings

#### Blockers

None.

#### Majors

None.

#### Minors

None.

#### Nits

- R3-n1 **Two crumb-back paths from a document are untested** (`RunDetailPage.tsx:256` and `:166`/`:184`). A document
  opened by a Resolve chip returns to Documents by the crumb, and one opened from the Inspector returns to Flow. Both
  follow from what each entry stores, and neither has a test. A later removal of `:256` (R2-n1) would change the first
  without anything failing. Smallest fix, optional: one frame test for the Resolve chip path, or a line in the As
  built that names the behaviour as intended.
- `:93` also covers entry by Back, but only entry by link has a test (`:626`). The mechanism is the same line, so the
  link test proves it. No action is needed.

### Not checked

- The live look: still jsdom plus a MutationObserver. The user's browser checks on main and userb stay open (58-10
  Deferred).
- CI for the candidate (L-112).
- The backend and fleet suites at `52873042`: not re-run, because no Python or fleet file changed since round 2 (3045
  passed, 5 skipped; fleet 18).
- The R3-n1 paths: reasoned from the code, not probed.
- Scratch: `/tmp/58-16-r3` and `/tmp/58-16-r3-static` are mine and can be deleted. `/tmp/58-16-scratch` is not touched
  this round.

### Verdict: SHIP

R2-m1 is closed by one render-time line, with a test that fails without it. R2-n1 is reasonably declined. R2-n2 is the
As built still to be written. The gates are green over the whole v0.86.1 candidate (lint 0 errors / 20 warnings,
typecheck clean, vitest 1993, bundle identical), and ADR-090 and ADR-089 hold. Before the tag: write the As built
(R2-n2) and give the candidate one CI run (L-112).
