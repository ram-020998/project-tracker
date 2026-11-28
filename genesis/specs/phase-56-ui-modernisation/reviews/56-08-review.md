# Review 56-08 — base c947204d (genesis-review, 2026-11-26)

What this change does: it rebuilds the Memory page. The graph is now direction A: a d3-force layout settled once before
the first paint, chips with type icons, dots below 130 % zoom for big graphs, a 300-entity cap with Show all, a legend
that filters by type, and shared zoom/focus/reset buttons. The list moves to the shared DataTable with six server-sorted
columns and Load more by 25. The inspector moves to SectionCard + DefinitionList. The backend `GET /memory` gains the
`type` and `scope` sorts (a user-approved deviation).

Reviewed: `72615792` (source) and `e30f3149` (bundle), HEAD = `e30f3149`, tree clean.

## Gates (run by the reviewer)

| Gate | Result |
|---|---|
| `web: npm run lint` | 0 errors, 20 warnings (the baseline) |
| `web: npm run typecheck` | clean |
| `web: npm test` | 94 files, **1241** passed (the brief says 1240; one more, not fewer) |
| stale bundle: `npx vite build --outDir /tmp/rev5608-static` then `diff -r … web/static` | identical |
| `pytest -q -p no:warnings` | 2461 passed, 3 skipped (879 s) |
| `ruff check genesis tests/test_phase56_api.py` | All checks passed |
| playwright-appian / genesis-workflows gates (listed by `check` through the browser-testing area for `scripts/probes/`) | N/A: neither repo changed; the probe is a dev script, not apwt or test execution |

## Checklist

ADRs
- [N/A] ADR-003, 007, 008, 013, 060, 061, 062 (web-shell area): no change to distribution, roles, Workbench or stories.
- [N/A] ADR-011, 019, 077, 080 (release-ci): no agent node, no core version, no packaging change.
- [N/A] ADR-012, 023, 033, 035, 043, 047, 050, 071, 085, 090 (api area): the only API change is a `Literal` widening in `genesis/api/memory.py:133`; no run, upload, lifecycle, story or report route touched.
- [N/A] ADR-021, 029, 031, 032, 034, 037, 041, 045, 046, 063, 065, 068, 069, 073, 074, 075, 076, 078, 089 (amendment chains): nothing in their scope changed.
- [OK] ADR-026 — still local, no new endpoint or bind. The probe's Vite server listens on its default host (`scripts/probes/phase56-memory.mjs:244-247`, no `host:`), i.e. localhost.
- [OK] ADR-027 — no raw colour in the feature: `MemoryGraph.tsx` uses `kindColor()` (`graph.ts` `var(--mem-node-*)`), `--mem-canvas`, `--mem-edge*`, `--surface-*`, `--fg`, `--border-strong`; list/inspector use Badge tones and `bg-primary-subtle`. Shared `Button`, `SearchInput`, `SegmentedControl`, `DataTable`, `SectionCard`, `DefinitionList`, `Field`, `Input`, `ConfirmDialog` reused.
- [OK] ADR-028 — the list goes through `memoryApi.list` (`hooks.ts:15-24`); no URL in a component; the contract test hits `/memory` via the client (`phase56-contract.test.ts:243-251`).
- [OK] ADR-030 — sort keys are SQL fragments from a fixed map (`store.py:33-40`), selected by a validated key; signature unchanged and DB-agnostic.
- [N/A] ADR-049 — nav unchanged.
- [OK] ADR-053 — no scope logic changed; re-scope still behind the ConfirmDialog with the unchanged personal→shared wording (`MemoryInspector.tsx` ConfirmDialog block, tests "re-scope says where the memory moves…" and "re-scope to personal says so").
- [OK] ADR-054 — reads still go through `MemoryStore` on memory.db; no migration.
- [OK] ADR-055 — tokens + Tailwind + shared primitives only; no new dependency (`d3-force`, `d3-zoom`, `d3-selection` already present, D14).
- [N/A] ADR-081, 082, 083, 084 (browser-testing): the probe drives only a local Vite page with `page.route` stubs; no QA env, no apwt.
- [N/A] ADR-086, 087 (security): no Kiro start, no schedule.
- [OK] ADR-088 — the memory brief / MCP untouched.

Lessons
- [N/A] L-003, L-004, L-018, L-019, L-031, L-039, L-048, L-068, L-081, L-096, L-107, L-109, L-118 (api): no SSE, secret, export, route-order or job change; the new sort values sit in the existing route.
- [OK] L-010 — `/api` prefix only in the client.
- [OK] L-011 — `MemorySort` widened in `web/src/types/memory.ts:106`; contract case `56-08: the type and scope sorts reach the route as sent`; the list test renders the recorded 56-05 fixture (`memory.test.tsx` "…the recorded 56-05 page renders (L-011)").
- [N/A] L-012, L-017, L-043, L-044, L-045, L-055, L-061, L-087, L-088, L-091, L-103, L-104, L-105, L-113, L-115, L-116, L-117, L-119, L-128, L-130: not in this change's scope.
- [OK] L-014 — jest-axe used through the global matcher; no new `.d.ts`.
- [OK] L-015 — no heavy lib added; d3 modules already in the bundle.
- [N/A] L-025, L-027 — ruff pin untouched.
- [OK] L-030 — the bundle commit `e30f3149` touches `web/static/**`; fresh per the diff above.
- [OK] L-034 — level of detail: dots below `DOT_ZOOM` for >120-node graphs (`graph.ts` `isDot`), cap at `NODE_CAP` with Show all; tests "300 entities: low-degree ones are dots…" and "above the 300 cap…".
- [N/A] L-051, L-056, L-057, L-098, L-099, L-100, L-112 — no release in this sub-spec.
- [OK] L-066 — layout settles once in a `useMemo` (`MemoryGraph.tsx` `layoutGraph(graph)`); zoom writes the transform to the DOM and sets state only via `setBelowDot` (same value bails out); drag mutates DOM only. Tests "lays out once before the first paint…" (≤2 commits, unchanged after 300 ms) and "dragging a node moves only it and its edges, with no render" (commit count unchanged).
- [OK] L-069 — no `asChild`.
- [OK] L-089 — source and bundle are separate commits; I re-proved freshness with an out-of-tree build.
- [OK] L-090 — widths from the probe, pinned by "pins the probed list widths (L-090…)"; probe at 1280/1440/1920 × light/dark × 40/300 + extras; evidence present (32 JPEGs, `result.json`).
- [OK] L-092 — no new test module names or `__init__.py`.
- [OK] L-094 — callers of the changed pieces: `useMemoryList` (removed) has no remaining user (`grep` in `web/src`); `kindStyle`/`nodeRadius`/`KIND_STYLE` (removed) have no user; the deleted `--mem-star|label|node-selected-stroke|panel-*` tokens have no user in `web/src`, `genesis` or `scripts`. `qk.memory.list` is still covered by `useInvalidateMemory` (`qk.memory.all`). The backend `list_memories(sort=…)` caller is only `genesis/api/memory.py`.
- [N/A] L-101 — the probe imports Playwright and Vite from installed `node_modules` paths (`phase56-memory.mjs:77-80, 244`), no `npx`.
- [N/A] L-110, L-111 — review evidence is the reviewer's own gate runs; live acceptance of the Memory page with the real store is not part of this review (see Not checked).
- [OK] L-120 — no run-start handler.
- [OK] L-123 — `bg-surface-1/70` removed from the toolbar; selected row uses `bg-primary-subtle` (test asserts the class).
- [N/A] L-125 — no DB copy.
- [OK] L-129 — the probe answers every `/api` call with the 56-02 stub fixtures and 404s the rest (`phase56-memory.mjs:52-75`), so no screenshot can show the real store; the screenshots I opened (list 1280 dark, graph 40 1440 light) show only fixture texts. The author's scan of the diff against memory.db I did not repeat.
- [OK] L-131 — the route still reads through the read-only store (docstring + unchanged store opener); new sort keys are from a closed map, invalid ones raise (`store.py` `if sort is not None and sort not in _MEMORY_SORTS`).

## Findings

### Blockers

- B1 **Opening or closing the inspector remounts the whole list (and Review view), losing the user's search, filters,
  sort, loaded pages and ticks** (`web/src/features/memory/MemoryWorkspace.tsx:113-123`).
  What: with no memory open the outer `<div>` renders `main` directly; with one open it renders `<SplitPane first={main}>`.
  The element at that position changes type (`div` → `SplitPane`), so React unmounts and remounts the entire `main`
  subtree, including `MemoryList`, whose `query`, `type`, `sort` and `picked` are local state
  (`MemoryList.tsx` `useState` ×4).
  Problem: in List, type "SLA" in search, pick "Procedural", sort Importance ascending, press Load more, then click a row.
  The inspector opens and the list comes back as a fresh one: empty search, All types, Updated descending, 25 rows. The
  row just clicked may no longer be on screen, the user's place is lost and keyboard focus drops to `<body>` (the
  clicked row's DOM node was destroyed). Clicking Close (or a successful Delete, which calls `onClose`) resets it all
  again. The SplitPane also remounts, so a dragged pane width resets to 64 % each time. The workspace test
  "lists memories; the inspector opens beside the list…" does not see it because it sets no filter or sort first.
  Fix: keep the tree shape stable. Two small options: (a) render `<SplitPane>` always and make `second` optional in
  `SplitPane` (no second region and no separator when it is `null`), or (b) in the workspace,
  `<div className="flex h-full min-h-0"><div className="min-w-0 flex-1">{main}</div>{selectedId != null && <div className="w-[36%] …"><MemoryInspector … /></div>}</div>`
  (loses the drag-resize). (a) keeps the drawing's resizable pane. Add a regression test: set a search, a type and a
  sort, click a row, assert the search box value, the pressed type and `aria-sort` survive; close; assert again.
  If skipped: every edit session from the list throws away the user's working set; with 300+ memories the list is
  close to unusable for curation.

### Majors

None beyond B1 (B1's missing regression test is part of its fix).

### Minors

- m1 **A drag is not ended by `pointercancel` or a lost capture** (`MemoryGraph.tsx` `onPointerDown/Move/Up`).
  What: `drag.current` is cleared only in `onPointerUp`. Problem: on a pen or touch screen a `pointercancel` (the
  browser takes the gesture) leaves `drag.current` set; the next `pointermove` over that node, with no button down,
  moves it. Fix: `onPointerCancel={() => onPointerUp(n)}` and `onLostPointerCapture={() => onPointerUp(n)}` on the node
  `<g>`, or return early in `onPointerMove` when `e.buttons === 0`.

### Nits

- n1 **"Show the top 300" can hide the selected entity** (`MemoryGraph.tsx` `capGraph(payload, NODE_CAP)`). After
  Show all, clicking a low-degree entity and coming back to the graph with the cap on leaves `selected` null and Focus
  disabled while "Clear entity filter" is still shown. Fix: pass the selected entity id to `capGraph` and always keep it.
- n2 The brief's test count (1240) is one lower than the run (1241); correct it in the As built.

## Judgement on the author's known choices

- **Inspector pane only while a memory is open:** acceptable. The probe numbers (graph ~660 px wide, 5.8 px labels at
  1280 with an empty pane) justify it, and the drawing's empty pane carried no content. The way it is built is B1.
- **Table min width, sideways scroll at 1280 with the inspector open:** acceptable. In `memory-list-1280-dark.jpg` the
  Updated column is behind the scroll and Text is ~160 px; that beats squeezing Text to nothing. Record it in As built.
- **Version history always expanded:** acceptable; the pane scrolls, and a SectionCard is the 54-03 pattern. Fine
  unless histories get long; no finding.
- **Icon-only flags:** acceptable; each badge has `title` (Badge spreads props, `web/src/shared/ui/badge.tsx:28-33`) and an sr-only name,
  covered by the list a11y test.
- **300-entity graph at fit: chip overlaps and ~8 px labels until 130 %:** matches the approved drawing (D20) and the
  dot level of detail removes most low-degree chips; acceptable. Worth a backlog line: `forceCollide` uses a 10-unit
  radius for big graphs while hub chips are ~100 units wide (`graph.ts` `layoutGraph`), which is where the overlaps
  come from.
- **Edges at 1.4:1 contrast:** pre-existing `--mem-edge` tokens, not a regression here, so no finding. WCAG 1.4.11
  wants 3:1 for graphics needed to understand content; the hover/focus state uses `--mem-edge-active`. Put it in the
  Phase 56 backlog.
- **axe on 130 entities instead of 300:** acceptable; every node renders through the same branch, and 130 is above
  `BIG_GRAPH`, so both chips and dots are checked (the test asserts >20 dots).

## Not checked

- The live look with the real memory store on a fleet instance (both themes): out of scope for a diff review; the
  screenshots are stub data only (L-111: live acceptance still open).
- I opened two of the 32 screenshots (list 1280 dark, graph 40 1440 light), not all, and did not compare each against
  the 56-02 shots.
- I did not re-run the probe or the author's L-129 scan of the diff against memory.db.
- Real touch/pen drag behaviour (m1) is reasoned from the code, not reproduced.

## Verdict: NEEDS_CHANGES

Fix B1 (stable tree for the inspector pane + the regression test), then re-run `npm test`, rebuild and commit
`web/static/` as its own step. m1 is cheap and should go in the same pass; the nits are optional.

---

# Delta review 56-08 — round 2 (genesis-review, 2026-11-28)

Reviewed: `09698ccd` (fix: B1, m1, n1) and `0ccfac00` (bundle) on top of `e30f3149`. HEAD = `0ccfac00`, tree clean
(`git status --short --untracked-files=all` empty). `git diff --stat e30f3149 HEAD -- . ':!web'` is empty, so the
backend and the probe script are unchanged since round 1 and the round-1 pytest/ruff results still hold.

## Gates (re-run by the reviewer at HEAD)

| Gate | Result |
|---|---|
| `web: npm run lint` | 0 errors, 20 warnings (the baseline) |
| `web: npm run typecheck` | clean |
| `web: npx vitest run` | 94 files, **1244** passed (round 1: 1241; +3 = the B1, n1 component and n1 unit tests) |
| stale bundle: `npx vite build --outDir /tmp/rev5608c-static --emptyOutDir` then `diff -r /tmp/rev5608c-static web/static` | identical (no output) |
| backend `pytest` / `ruff` | not re-run: no file outside `web/` changed since round 1 |

## Fix verification

- **B1: fixed.** `MemoryWorkspace.tsx:116-121` always renders `<SplitPane>` and passes
  `second={selectedId == null ? null : <MemoryInspector …/>}`. In `SplitPane.tsx:55-71` the first region's `<div>`
  stays the first child in both states (only its `flexBasis` changes, `"100%"` vs `${pct}%`), and the separator and
  second region sit in a conditional fragment after it. React keeps the first `<div>` and the whole `main` subtree
  mounted, so `MemoryList`'s `useState` survives. A side benefit: `pct` lives in SplitPane, which stays mounted, so
  a dragged width now survives close and reopen too.
  Other callers: `RunDetailPage.tsx:150-166` and `:168-183` pass `<Inspector …/>`; `DocumentsTab.tsx:394-396` passes
  `viewer`, which every branch at `:381-390` sets to a `ToolViewer` or `DocumentViewer` element. None can be null, so
  their behaviour is unchanged.
  Regression test: "opening and closing the inspector keeps the list's search, type, sort and loaded pages (review
  B1)" (`memory.test.tsx:222-254`) sets search, Semantic, the Importance sort and two Load more presses, then checks
  the values, `aria-sort`, "Showing 50 of 60", that the same row element is still in the document, and that the
  separator is there when the inspector is open and gone when it is closed. With the old code the `div`→`SplitPane`
  type change detaches `row` and resets the search box, so the test would fail. I did not run it against `72615792`
  myself (read-only tree). The author reports doing so, and my reading of the diff agrees.
- **m1: fixed.** `MemoryGraph.tsx:336-337` adds `onPointerCancel` and `onLostPointerCapture`, both calling
  `onPointerUp(n)`. `:220` ends the drag on a move with `e.buttons === 0`. `onPointerUp` (`:230-234`) returns early
  when `drag.current` is null, so the `lostpointercapture` that follows a normal `pointerup` is a no-op and does not
  reset `swallowClick` (the "a drag is not a click" assertion still holds). The drag test now covers a cancelled
  gesture (pointerId 2) and a buttonless move (pointerId 3), asserting that `checkout` stays put and `orders` keeps its
  dragged position. Setting `buttons: 1` on the original move is required, because jsdom defaults `buttons` to 0. Real
  touch and pen hardware is still not exercised.
- **n1: fixed.** `capGraph(payload, cap, keepId)` (`graph.ts:105-115`) swaps the selected entity in for the last of
  the top `cap`, only when it is in the payload and was dropped. Otherwise the result is unchanged (the unit test checks
  an unknown id). `MemoryGraph.tsx:74-82` memoizes `top` on `payload` alone, and computes `extra` as a primitive id
  that is non-null only for a dropped selection. Selecting a drawn entity therefore keeps `shown === top` and does not
  re-lay out the graph. The component test checks this through identical transforms, then checks that a dropped
  entity joins with `aria-current`, the count stays 300 and Focus is enabled. Selecting a dropped entity and then
  clearing the selection does re-lay out the graph (twice). That is the intended trade-off and is rare.
- **n2:** As built was not re-checked for the count; the brief now says 1244, which matches.

## New findings

### Blockers / Majors / Minors

None.

### Nits

- n3 `second: React.ReactNode | null` (`SplitPane.tsx:24`) is the same type as `React.ReactNode`, which already
  includes `null`. The `second != null` check treats `undefined` as absent but `false` as present, so
  `second={open && <X/>}` would draw a separator next to an empty pane. No caller passes `false` today. Optional fix:
  document "pass `null` to hide", or test `second == null || second === false`.

## Not checked (round 2)

- Did not run the B1 test against the `72615792` sources myself (reasoned from the diff; author ran it).
- Did not re-open the re-run probe screenshots in `evidence/56-08` (34 entries now: the author counts 32, presumably
  plus `result.json` and `probe.log`), nor repeat the author's L-129 scan.
- Real touch/pen cancellation (m1) on hardware; live acceptance of the Memory page against a real store (L-111) is
  still open.

## Verdict: SHIP

B1 is fixed with a stable tree and a regression test that pins the user-visible state and element identity. m1 and
n1 are fixed with tests. All web gates are green at `09698ccd`, and the committed bundle `0ccfac00` matches a fresh
build. n3 is optional.
