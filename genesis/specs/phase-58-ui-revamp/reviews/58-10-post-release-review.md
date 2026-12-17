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
