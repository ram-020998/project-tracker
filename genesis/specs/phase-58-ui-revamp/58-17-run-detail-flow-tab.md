# 58-17 — A finished run's Flow tab (genesis v0.86.2)

> **Status:** BUILT 2026-12-20 (§As built), review SHIP at round 2 (`reviews/58-17-review.md`). Base genesis `89116cd9`
> (v0.86.1 = `6ab0b51c` + one docs commit); commits `8d3a1bbd`, `7f9e8a30`, `fe02ee73`, `892cccb4` (local, not pushed).
> Release open (genesis v0.86.2).
> Was: SPEC-DRAFTED 2026-12-18. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Decision D39.
> Built by **genesis-dev**, reviewed by **genesis-review** (with a real-browser probe), released by **genesis-release**
> as **genesis v0.86.2** (web only; no migration; genesis-workflows, playwright-appian and genesis-fleet unchanged).
> A regression shipped in v0.86.1 by 58-16.

## 1. The defect (reproduced 2026-12-18 on demo-v1, run `r-20b1380e524f`)

Opening a finished run lands on Documents and the URL becomes `/runs/<id>/docs/<output>`. Clicking **Flow** changes the
URL to `/runs/<id>` and at once back to `/runs/<id>/docs/<output>`; Documents stays selected (probe
`/tmp/probe-run-tabs.cjs`: still Documents 3 s after the click). Flow cannot be reached on a finished run.

Cause (code at genesis `v0.86.1`):
- `DocumentsTab.tsx:354-356` auto-opens the output document whenever no document is selected:
  `if (!selected && !tool && outputPath) onSelect(outputPath)`, and `onSelect` navigates to `/docs/<output>`.
- `RunDetailPage.tsx:94` lets a `/docs/…` URL force the tab: `shownTab = … selectedDoc ? "documents" : …`.
- `onTabChange` (`RunDetailPage.tsx:96-102`) stores Flow and navigates to `/runs/<id>` to drop the document; during
  that change the Documents panel is still mounted for a render, sees no selection, and re-opens the output. 58-16's
  seed (a finished run starts on Documents, D37 m1) makes every finished run start there, so every exit bounces.
- The 58-16 tests and review ran in jsdom with stubbed documents and no Flow click after an auto-opened output (L-110).

## 2. The fix

- The Documents tab auto-opens the output **once, on its first view, and only while it is the shown tab**; clearing the
  selection by leaving the tab never re-triggers it. Prefer a rule the page owns (e.g. the page decides the output on
  first view and passes it down; or a once-per-mount ref plus an `isShown` prop) over a second effect race; record the
  choice. A live run's "select the output as soon as it exists" (55-09) keeps working while Documents is shown.
- The URL keeps winning (D37): `/runs/<id>/docs/<name>` still shows Documents; leaving it shows Flow and stays there.
- Check every other way into Flow from a finished run (L-094): the Flow tab, Documents → "Open in step"
  (`/runs/<id>/node/<id>`), the breadcrumb, Back after a document, a direct `/runs/<id>/node/<id>` link. Each lands on
  and stays on Flow.

## 3. Tests and gates

- DOM-recording tests (the 58-16 style: record the tab strip and the URL at every change) on a finished run with an
  output document, each shown failing at `v0.86.1` and passing with the fix: click Flow → Flow stays, URL `/runs/<id>`;
  "Open in step" → Flow with the node; Back from a document → Flow; a live run still auto-opens the output on Documents.
- Real-browser probe (add `scripts/probes/phase58-17-run-tabs.mjs`, based on `/tmp/probe-run-tabs.cjs`): the same
  paths against a served build with a finished run (a fixture or a real store copy), 1280 px, light; it fails at
  `v0.86.1`.
- Gates, one step per message (L-089): `cd genesis/web && npm run lint && npm run typecheck && npm test`; `npm run
  build`, then commit `web/static/` separately and check it with `git show --stat`. Stage by file.

## 4. Review and release

- **genesis-review** on the diff from `v0.86.1`: the cause is fixed, not the symptom; each test fails without the fix;
  the probe runs in a real browser and passes; ADR-090 (the graph renders only from the snapshot) holds.
- **genesis-release:** genesis **v0.86.2** (all four versions, ADR-080; no migration); one CI run before the release
  commit (L-112); tag and push on the user's yes; watch the tag pipeline to the end before calling it green; `gsm
  restart --all` on the user's yes; check `/openapi.json` 0.86.2 and the probe's path on main.

## 5. For genesis-docs (backlog, D39)

1. **The healing workflows never record their deliverable's state pointer**, so their escalation gate refuses Accept
   at a verify escalation although the file exists: `technical-design-analysis` (`_render_document`,
   `graph.py:403`, confirmed live), likely `feature-breakdown-analysis` (`breakdown.html`) and `ux-design-analysis`
   (`analysis.html`). Fix: record the pointer (`record_artifact`) in the assemble step; tests drive the real assemble
   instead of injecting `state["artifacts"]` (L-083). genesis-workflows v0.30.1.
2. **Chat read a gate's `options` (`["reject"]`) as its available actions** and told the user only Reject was offered,
   while `allowed` offered retry, stop, rerun and restart: Chat should read `allowed` for a standard escalation gate.
3. **D38's hand-edited gate event** on demo-v1 (`run_events` seq 61114, run `r-20b1380e524f`): the one event that
   differs from what the gate raised; the backup is `/tmp/demo-v1-genesis-before-r20b-accept.db` (move it somewhere
   kept, or let it go). **D40 added a second one** (seq 72399, run `r-8183e6cb44b8`, plus `kb_feature_stages` id 4
   rebound by hand; backup `/tmp/demo-v1-genesis-before-r8183-accept.db`). Item 1 is now confirmed for
   `feature-breakdown-analysis` too.
4. **A stage's workflow started from Chat is not bound to its stage** (D40): the copilot's `start_run` copied stage
   4's inputs, so the stage never received the result and Rerun / Restart were refused. Route a stage-bound
   workflow's start through the stage (bind it), or have the copilot refuse it and point at the stage.

## As built

**Base.** `genesis-ctx status --brief` 2026-12-20: genesis `master` clean at `89116cd9` (v0.86.1 `6ab0b51c` + the
docs/architecture commit `89116cd9`, outside 58-17), ahead 1 of origin.

**Before (the user's repro, `/tmp/probe-run-tabs.cjs` on demo-v1 :8762, run `r-20b1380e524f`, v0.86.1):** after the
Flow click the URL is `/runs/r-20b1380e524f/docs/technical-design.html` with `Documents74*` selected at +100, +500,
+1500 and +3000 ms; navigations `/runs/r-20b… -> /runs/r-20b… -> …/docs/technical-design.html -> /runs/r-20b… ->
…/docs/technical-design.html` (kept at `/tmp/58-17-probe-before.txt`).

**Commits** (genesis, local only; nothing pushed or tagged):
- `8d3a1bbd` — the fix, its tests and the probe (`RunDetailPage.tsx`, `DocumentsTab.tsx`, `documents.test.tsx`,
  `resolve.test.tsx`, `scripts/probes/phase58-17-run-tabs.mjs`).
- `7f9e8a30` — `web/static` only (87 files, `git show --stat`; a fresh build afterwards left the tree clean).
- `fe02ee73` — review round 1: B1, M1, m1, n2 (the same five files).
- `892cccb4` — `web/static` only (86 files; proven the same way; index.html → `index-WBs9-Z75.js`).

**Changed** (`git diff --stat v0.86.1..892cccb4 -- web/src scripts`: 5 files, +450/−11).
- `RunDetailPage.tsx` — the page owns the output's auto-open. A three-state `outputAutoOpen` is set during render from
  the same render's shown tab: `unseen` → `armed` when Documents is first shown → `spent` when the tab is left. The page
  passes `autoOpenOutput = armed && shownTab === "documents" && !selectedDoc` to DocumentsTab, so a Documents panel
  still mounted for a render after Flow is shown is told no and cannot send the URL back to `/docs/<output>` (the cause,
  §1). Also during render: when the URL drops its document (`prevDoc` set → `selectedDoc` null) the stored tab becomes
  Flow, so the Flow tab, the run's crumb and Back out of a document all show Flow (D37: the tab follows the URL). The
  seed (a finished run lands on Documents) skips `/runs/:id/node/:nodeId`. ResolveTab's `onOpenDoc` is `openDoc`: the
  `setTab("documents")` before it became dead (below). The graph, list and inspector still read
  `snapshotNodeStates(topology, snap.data)` and `snapshot={snap.data}`; `hooks.ts` is untouched (ADR-090).
- `DocumentsTab.tsx` — a required `autoOpenOutput` prop gates the effect (its `!selected && !tool` guard kept). On a
  finished run with an output and nothing open, the empty viewer says "No file open / Pick a file on the left to open
  it." and never "No output" (review B1); "No output" stays for a run without one.
- `scripts/probes/phase58-17-run-tabs.mjs` — the real-browser probe, based on `/tmp/probe-run-tabs.cjs`.

**Tests.** `resolve.test.tsx` `describe("58-17: a finished run's Flow tab")`, recorded with 58-16's `watchTabs`/
`onlyTab` on a finished run with an output (`draft.json`, node `draft`): the Flow tab; Documents → Open in step
(`/node/draft`); the run's crumb; Back after the output opened; Back after a document opened from Flow; a direct
`/runs/:id/node/:nodeId` link; back to Documents after Flow opens nothing and says "No file open" (B1/M1); a Resolve
chip's document then the crumb (Flow, Resolve still offered) and then Back (`/resolve` shows Resolve) (m1); a live run
still opens its output as soon as it exists while Documents is shown (55-09). `documents.test.tsx`: the tab opens
nothing when the page says no; "No file open" with an output, "No output" without one.
Gates at `892cccb4`: `npm run lint` 0 errors / 20 warnings (the base; none in `features/run-detail`), `npm run
typecheck` clean, `npm test` **137 files / 2006 passed** (v0.86.1: 1993), `npm run build`. The reviewer's fresh build
is `diff -r` identical to the committed `web/static`.

**Fail-without-fix evidence** (scratch clone `/tmp/58-17-scratch`, `git clone --shared` at `6ab0b51c`,
`web/node_modules` symlinked, sources swapped, never committed; `vitest run resolve.test.tsx documents.test.tsx -t
"58-17|No output"`):

| Sources | Failed | Runs |
|---|---|---|
| v0.86.1 (round-0 tests) | all 6 paths + "opens nothing when the page says no"; the live-run test passes | 3 / 3 |
| fix with `autoOpenOutput={true}` | Flow tab, Open in step, crumb, both Backs | 3 / 3 |
| fix without the leave-a-document rule | crumb, Back after the output | 3 / 3 |
| fix with the seed lacking `!nodeId` | the node link | 3 / 3 |
| fix with `autoOpenOutput={false}` | the live run (55-09), and the finished paths | 1 |
| round 0 (`7f9e8a30`) with the round-1 tests | B1/M1 page test, documents.test B1 | 3 / 3 |
| fix with the once rule removed (`shownTab === "documents" && !selectedDoc`) | B1/M1 page test | 3 / 3 |
| fix without the leave rule + the old `setTab("documents")` chip callback | m1 crumb (with round 0's crumb and Back) | 1 |

The v0.86.1 failures end on `/runs/<id>/docs/draft.json` (the bounce). The reviewer repeated each in its own clones.

**Probe** (`node scripts/probes/phase58-17-run-tabs.mjs --base <url> --run r-4f9f634911b9`, 1280 × 900, light; a
scratch `genesis serve` on `/tmp/58-17-probe/{state,arts}` seeded by `phase55-09-seed.py`; the finished `docs` run
`r-4f9f634911b9`, output `draft.html`; no Kiro, never the fleet). A path passes only if every sample (+100 → +3000 ms)
is on the wanted URL with the wanted tab alone and no navigation after the action reaches the output's URL.

| Path | v0.86.1 (`index-Dg1IkTc1.js`, :8791) | `892cccb4` (`index-WBs9-Z75.js`, :8793) |
|---|---|---|
| flow-tab | FAIL: +3000 ms `…/docs/draft.html [Documents8]`, after the action `/runs/… -> …/docs/draft.html` | PASS `/runs/… [Flow]` |
| open-in-step | FAIL: `…/node/draft -> …/docs/draft.html` | PASS `/runs/…/node/draft [Flow]` |
| breadcrumb | FAIL: `/runs/… -> …/docs/draft.html` | PASS `/runs/… [Flow]` |
| back-after-output | FAIL: `/runs/… -> …/docs/draft.html` | PASS `/runs/… [Flow]` |
| back-after-picked-document | FAIL: `… -> …/docs/spec.txt -> …/docs/draft.html` | PASS `/runs/… [Flow]` |
| node-link | FAIL: lands on `…/docs/draft.html` | PASS `/runs/…/node/draft [Flow]` |
| documents-again (review B1) | FAIL: bounced to `…/docs/draft.html` | PASS `/runs/… [Documents8]`, "No file open" 1, "No output" 0 |

Outputs: `/tmp/58-17-probe-before-r1.txt`, `/tmp/58-17-probe-after-r1.txt`, screenshots
`/tmp/genesis-probes/phase58-17-{before,after}-r1/`. The reviewer ran the probe itself in a real browser on its own
servers: 892cccb4 7/7 PASS, v0.86.1 7/7 FAIL, round 0 6 PASS with documents-again FAIL on the text alone.

**Review.** `reviews/58-17-review.md`. Round 1 **NEEDS_CHANGES**: B1 (back to Documents on a finished run said "No
output" while the output was listed) → fixed with option (a) in `fe02ee73`; M1 (no test failed when the once rule was
removed) → the B1/M1 page test; m1 (the crumb from a Resolve chip's document untested; 58-16 decision 4 stale) → two
tests and the note below; n1 (auto-open by `replace`) → declined; n2 (the probe ignored navigations) → fixed, plus the
documents-again path. Round 2 **SHIP**, no findings.

**Decisions / deviations (no ADR deviation).**
1. **The page owns the rule** (§2's first option): a render-time state plus a prop, not a second effect or a ref inside
   DocumentsTab. The decision comes from the same render as the shown tab, so a panel kept mounted by Radix Presence
   reads it already false. The prop is required, so every caller decides (tsc).
2. **"Once" kept** (B1 option (a), not (b)): the output opens by itself only in the Documents tab's first view. A later
   visit opens nothing and the viewer says "No file open" (never "No output" while an output exists). The reviewer
   leaned to (b), dropping "once" (re-open on every visit, less code); (a) keeps §2's agreed wording. The user can choose
   (b) later: it is the one-line `autoOpenOutput = shownTab === "documents" && !selectedDoc` plus the probe's
   back-after-picked-document expectation (Back would return to the re-opened output).
3. **Leaving a document's URL shows Flow, however it is left.** This **supersedes 58-16 decision 4 / R3-n1**: the run's
   crumb from a document opened by a Resolve chip now goes to Flow, not Documents. ResolveTab's `setTab("documents")`
   before `openDoc` became dead and is removed. Back from such a document still returns to `/resolve` with Resolve.
4. The auto-open still pushes a history entry (n1 declined, out of scope for a patch): Back from a finished run's
   landing output shows Flow on `/runs/<id>`, and a second Back leaves the run.
5. Not covered in a real browser: a live run's auto-open and the Resolve-chip paths (the scratch state has neither); the
   jsdom tests cover them. Dark theme and other widths not probed (the only visual change is the empty text).

**Lesson candidates.**
- When a parent decides which tab shows and a child effect acts on "nothing selected", the child acts in the commit
  where it is being hidden: Radix Presence keeps a closing panel mounted for a render, with the new props. Pass the
  decision down from the render that made it (a prop), not as a condition the child re-derives.
- A DOM-recording test of "the URL agrees with the tab" must also wait out the effects after the end state (a short
  settle) and then check the URL: 58-16's frame tests passed at v0.86.1 because none clicked Flow after an auto-opened
  output. A probe's pass rule must read the navigations too, or an out-and-back bounce under 100 ms passes (n2).
- A "once" rule leaves a state the UI must describe truthfully: the spent case fell through to "No output" (B1). When you
  add a guard that skips an action, list what the screen shows when it is skipped.

**Code-map changes (for genesis-docs).** `web/src/features/run-detail/RunDetailPage.tsx`: the page owns the output's
auto-open (`outputAutoOpen` unseen/armed/spent, set during render; `autoOpenOutput` prop); leaving a document's URL sets
the stored tab to Flow; the seed skips `/node/` links. `components/docs/DocumentsTab.tsx`: required `autoOpenOutput`;
"No file open" when an output exists. `resolve.test.tsx` holds the 58-17 path tests. New probe
`scripts/probes/phase58-17-run-tabs.mjs` (with `phase55-09-seed.py`). 58-16 decision 4 is superseded (decision 3 here).

**For genesis-release.** genesis **v0.86.2**, web only, no migration, CORE_MAJOR 1 (all four versions, ADR-080).
- One CI run of the candidate before the release commit (L-112). Tag and push only on the user's yes. **Watch the tag
  pipeline to the end** before calling it green. `gsm restart --all` on the user's yes; check `/openapi.json` 0.86.2.
- Then run the probe on main against a finished run that has an output:
  `node scripts/probes/phase58-17-run-tabs.mjs --base http://127.0.0.1:8760 --run <finished run id>` (read-only; with
  no `--run` it starts a `docs` run, which main does not have). On demo-v1 the user's run is `r-20b1380e524f`.
- Release notes: Flow is reachable again on finished runs; a later visit to Documents opens nothing and says "No file
  open"; the crumb from a Resolve chip's document now opens Flow.
- Live look still open (L-111): nobody has watched these tabs on the fleet.
- Scratch left behind (my shell may not `rm -rf`): `/tmp/58-17-scratch`, `/tmp/58-17-probe/`, the reviewer's
  `/tmp/58-17-review-*`. All servers I started (:8791, :8793) are stopped. An unrelated older `genesis serve` (pid 60976,
  :8792/:8892, started 2026-12-16, editable from the dev checkout) is still running; it was not touched.

## Context manifest

```toml
areas    = ["web-runs"]
adrs     = ["ADR-090", "ADR-089"]
lessons  = ["L-060", "L-089", "L-090", "L-094", "L-110"]
code     = ["genesis/web/src/features/run-detail/RunDetailPage.tsx", "genesis/web/src/features/run-detail/components/docs/DocumentsTab.tsx", "genesis/web/src/features/run-detail/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-16-run-detail-tab-fixes.md", "tracker:specs/phase-58-ui-revamp/58-01-findings.md"]
upstream = ["58-16"]
```
