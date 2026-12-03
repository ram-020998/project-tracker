# Review 57-03 — base 44e48eee (genesis-review, 2026-12-02)

What this change does: adds the Phase 57 mockups at the lazy dev route `/dev/phase-57` (`web/src/dev/phase-57/**`):
Flow map directions A and B on React Flow + elkjs, the state inspector, the execution overlay, the scenario plan, the
case page, the regression page, the capture proposal review, the recorder toolbar and a badge key, all on stub data.
Product code changes are a helper move (`roundedPath`, `midpoint` from `ElkEdge.tsx` to `layout.ts`), the export of
`detectBackEdges`, 15 icons and the route line; `14968a03` is the web/static rebuild. Commits reviewed: `7b7a8684`,
`14968a03` (both exist; HEAD = `14968a03`, tree clean).

## Verification I ran

- `npm run lint` (web/): 0 errors, 20 warnings, none in `src/dev/phase-57` (grep of the log: 0 hits).
- `npm run typecheck`: clean (exit 0).
- `npm test`: **95 files, 1275 passed**; `src/dev/phase-57/phase57.test.tsx (19 tests)`. Matches As built.
- Out-of-tree build `npx vite build --outDir /tmp/57-03-static`, then in a later call `diff -r /tmp/57-03-static
  web/static`: identical. `git show --stat 14968a03 -- web/static`: 75 files, web/static only; `git show --stat
  7b7a8684` has no web/static file. `git status --short --untracked-files=all`: empty.
- Bundle: main `index-*.js` 4,418,307 → 4,418,797 bytes (+490); new chunks `Phase57Mockups-*.js` 82,752 B and
  `flow-canvas-*.js` 24,067 B. elkjs and @xyflow/react come from the main chunk (pre-existing, `router.tsx:18` imports
  `RunDetailPage` eagerly).
- Greps over `web/src/dev/phase-57/*`: no `bg-*/NN`-style opacity modifier, no raw palette class, no hex/rgb/hsl, no
  `<select>`/`<input>`/`window.confirm|alert|prompt`, no `<Button asChild>`, no `fetch(`/`/api`, no direct
  `lucide-react` import, no URL/e-mail/UUID/`_a-` id. Every colour/opacity utility used (55) exists in the built CSS
  (`index-ZxR8BUwF.css`), including `opacity-35`, `ring-danger`, `bg-primary-subtle`.
- Screenshots viewed: flow-a 1440 light, flow-a 1920 dark, flow-b 1280 light, flow-b-focus 1440 dark, overlay 1440
  light (Last run), overlay-route 1440 dark, overlay-coverage 1440 light, flow-a-large-zoomed-out 1440 dark,
  scenario-plan 1280 dark, capture-review 1920 light, case-page 1920 light, regression 1280 dark, inspector 1280 light,
  recorder 1440 dark. `probe.log`: 86 OK + "all clean"; `result.json` 86 entries.

## Checklist

ADRs
- [N/A] ADR-003, 007, 008, 009, 011, 013, 019, 021, 025, 029, 031, 032, 033, 034, 035, 043, 045, 046, 047, 060, 061, 062,
  063, 065, 066, 068, 069, 071, 074, 075, 076, 078, 081, 082, 083, 084, 085, 086, 087, 089, 090, 091, 094 — no backend,
  API, workflow, run, chat, Hub, test-execution or story-page code changed; stub data only (`fixtures.ts:1-5`).
- [OK] ADR-026 — no server/bind change; nothing new is served beyond the SPA's own route.
- [OK] ADR-027 — React Flow + elkjs + shared/ui + tokens only; no new dependency (`git diff 44e48eee..7b7a8684 --
  web/package.json` empty); token-only colours (`overlay.ts:36-49` uses `var(--…)`).
- [OK] ADR-028 — no fetch, no `/api` literal in the new files.
- [OK] ADR-049 — no nav change; `/dev/phase-57` is outside the shell (`router.tsx` +2 lines next to `/dev/phase-56`).
- [OK] ADR-055 — existing tokens and primitives; no MUI.
- [OK] ADR-077 — process rule; nothing in the diff touches agent config.
- [OK] ADR-080 — no version, package or pin change.
- [OK] ADR-093 — `Select`, `SegmentedControl`, `SearchInput`, `Input`, `Switch`, `Popover` from `@/shared/ui`; native
  `<button>` (flow-canvas.tsx:359,363,378) and `<details>` (scenario-plan.tsx:114) are not on the ADR's banned list and are
  used the same way in features/ (e.g. `NotificationBell.tsx:117`, `ExecutionPage.tsx`).

Lessons
- [N/A] L-003, 005, 006, 007, 008, 010, 011, 012, 013, 016, 017, 018, 022, 025, 027, 030, 043, 044, 045, 048, 051, 055,
  056, 057, 059, 060, 061, 066, 081, 087, 088, 091, 092, 094, 096, 098, 099, 100, 101, 103, 104, 105, 107, 109, 110, 112,
  113, 115, 116, 117, 119, 122, 125, 128, 129, 130, 131 — no event/SSE, backend, DB, release, apwt or agent code; the probe
  starts Vite in-process and imports Playwright from playwright-appian's install (`phase57-mockups.mjs:47-54`), no npx.
- [OK] L-014 — jest-axe used through the existing global matcher (`phase57.test.tsx:6,31-36`).
- [OK] L-015 — for a /dev mockup: the mockup's code is two lazy chunks (107 KB) and the main chunk grew 490 bytes; this
  change adds no heavy library to the main bundle. elkjs and React Flow are already eager because of `RunDetailPage`
  (`router.tsx:18`, pre-existing). That does not have to change here, but 57-11's product Flow map must not ship on
  that accident (see Not checked / follow-up).
- [OK] L-034 — A opens at 0.72 on the start group, not fit-everything (`flow-canvas.tsx:293-326`); LOD steps at 0.7/0.45
  (`flow-canvas.tsx:40`); minimap, search, breadcrumb present. Readability caveats in m1 and m2.
- [OK] L-067 — back-edges pre-reversed by the run graph's own `detectBackEdges` seeded with the roles' start states
  (`flow-layout.ts:42-49,97`), reversed points flipped back (`flow-layout.ts:124`); test "pre-reverses back-edges"
  (`phase57.test.tsx:153`).
- [OK] L-069 — no `<Button asChild>`. One `PopoverTrigger asChild` wraps a `<Button>` (n1).
- [OK] L-089 — source and bundle in separate commits; my out-of-tree build, compared in a later call, is identical.
- [OK] L-090 — real-browser screenshots at 1280/1440/1920 in both themes, Vite started from `web/` with a Tailwind
  check (`tailwind_ok` in every entry); the screenshots were looked at (by me too). Gaps the probe cannot see: m2, m3.
- [OK] L-111 — As built says the user's walk-through is open and nothing downstream may use the mockups yet.
- [OK] L-123 — no opacity modifier on a token colour; `*-subtle` tokens used (`bg-primary-subtle`, `flow-canvas.tsx:141`).

Gates
- [OK] `cd genesis/web && npm run lint && npm run typecheck && npm test` — 0 errors / clean / 95 files 1275 passed.
- [OK] `cd genesis/web && npm run build` + web/static committed — out-of-tree build identical to `14968a03`.
- [N/A] genesis pytest, ruff, genesis-workflows validate/pytest, playwright-appian lint/typecheck/test/build — no Python,
  workflow or apwt file changed (the check maps the probe script to browser-testing; it is a Node script under
  `scripts/probes/` that no gate runs).

Product-code regression check (L-094): `roundedPath`/`midpoint` are byte-identical moves (diff of `ElkEdge.tsx` and
`layout.ts`); their only callers are `ElkEdge.tsx` and the new `flow-canvas.tsx`. `detectBackEdges` changed only from
private to exported; its in-file caller `layoutGraph` is unchanged. The run-detail graph tests pass in the 1275.

## Findings

### Blockers
None.

### Majors
None.

### Minors

- m1 **Opening zoom 0.72 shrinks the cards' 10 px text to about 7 px** (`flow-canvas.tsx:309`, card text at
  `text-[10px]`, e.g. `flow-canvas.tsx:62-99`). What: A opens at a fixed 0.72, the "near" level of detail. Problem: in
  `flow-a-1440-light.jpg` the edge labels, the fingerprint line, the case counts (`0 R 0`) and the badges are hard to
  read (10 px × 0.72 ≈ 7.2 px; 12 px names ≈ 8.6 px), and two thirds of the canvas above the groups is empty. At the far
  level (`flow-a-large-zoomed-out-1440-dark.jpg`, 0.35) the state names ("State 1") are `text-base` × 0.35 ≈ 5.6 px, so
  "names only, in larger type" does not read. Fix: before the walk, add this to open question 2 with the numbers, or
  raise card text in the far/mid levels (e.g. far state names at `text-2xl` so they render ≈ 8–9 px at 0.35).
  If skipped: the user judges "readable" from screenshots whose small text is a JPEG artefact as much as a design choice.

- m2 **Direction B's focus opens at the 0.55 floor, so the "rest dims" part and every action label are off screen**
  (`flow-canvas.tsx:300-304`). What: on a group click B fits the focused group plus its neighbours with
  `minZoom: 0.55`. Problem: `flow-b-focus-1440-dark.jpg` shows only the focused group: the dimmed neighbour cards are
  outside the canvas (visible only in the minimap), and at 0.55 the "mid" level hides every unplanned-step edge label,
  so no transition is named. §2.1 B ("picking a group opens its screens and states; the rest dims") cannot be judged
  from this view. Fix: fit the focused group alone at ≥ 0.7 and pan so one neighbour card per side is in view, or let
  focus use a lower floor with names kept; re-shoot `flow-b-focus`. If skipped: the user compares A against a B whose
  main idea is not visible.

- m3 **The `overlay-route` evidence shows no route** (`flow-canvas.tsx:312-319`; probe variant
  `phase57-mockups.mjs:40`). What: the overlay section opens with `Show more open` selected; switching to "Scenario route"
  keeps that viewport. Problem: TS-000001's route (Home → … → Create form) is entirely off screen in
  `overlay-route-1440-dark.jpg`; every visible card is dimmed and no numbered step is in view, so surface 4's route look
  is not in the evidence. Fix: on entering route mode, fit the route's states (or clear the selection), and re-shoot
  `overlay-route` in both themes. If skipped: the user reviews the route overlay only by hand on the live page.

- m4 **Regression strips show a state as Passed after a Blocked transition** (`regression.tsx:59` passes
  `LAST_RUN.states`, one outcome per state, to every route strip). What: outcomes are keyed by state, not by route step.
  Problem: in `regression-1280-dark.jpg` R2 reads Fill Update Evaluation **Failed** → Filled **Blocked** → Save
  **Blocked** → Evaluation summary · Viewed **Passed**. D17 says everything after a failed transition on a route is
  Blocked; the Passed comes from R1's visit. 57-11 will copy this shape. Fix: give the stub run per-route step outcomes
  (`routes[r].steps[i].outcome`) and render the strips from them; keep the per-state value only for the map overlay.
  Add a test that every step after the first Failed/Blocked on a route is Blocked. If skipped: the user approves a page
  that contradicts D17.

- m5 **The D30 capture-review card contradicts its own rule** (`capture-review.tsx:33-36`). What: the Solicitation summary
  card lists "View tabs seen: summary · documents · evaluations", flags "Ambiguous record type: the observed view tabs
  {summary, documents} are in the stored sets of both…", and notes "evaluations" as a QA-only tab. Problem: under D30 a
  read matches a type when every observed tab is in its stored set, and QA-seen tabs join that set; with "evaluations"
  observed, the set {summary, documents, evaluations} is not a subset of Evaluation's set, so the type resolves and the
  ambiguity flag would not fire. The flag also quotes two tabs where the card shows three. The flow-map stub's same
  screen shows two tabs (`fixtures.ts:53`). Fix: drop "evaluations" from this card (the QA-only note already appears on
  Evaluation summary's "audit" tab, `fixtures.ts:36`), or keep it and replace the ambiguity flag with a resolved
  "matched Solicitation by the QA-only tab". If skipped: the user signs off D30's two flags from an example that cannot
  happen.

- m6 **At the far zoom level outcomes are told by colour alone, and two outcome pairs share a dash** (`overlay.ts:42-49`,
  `flow-canvas.tsx:160,63-65`). What: Passed and Failed are both solid (width 2.25 vs 2.75); Stale and Skipped are both
  `2 4` (as is "faded"); below 0.45 `FlowEdge` renders no label and `StateNode` renders no outcome badge, leaving
  `ring-danger`/`ring-warning` as the only state mark. Problem: the brief's rule is "never by colour alone", and As built
  says each outcome has "a distinct dash pattern"; at the far level with Last run on, a failed and a passed edge differ
  only by colour. Fix: give Failed and Skipped their own dash (e.g. Failed `10 3`, Skipped `1 5`) and keep the outcome
  icon on far state cards (the far branch already draws an icon; draw the outcome icon instead when the run overlay is
  on). Correct the As built sentence. If skipped: the rule the user asked for fails at one zoom level.

### Nits

- n1 **`PopoverTrigger asChild` wraps `<Button>`** (`inspector.tsx:142-143`). It works (Button forwards ref and props; the
  `portal-merge` shots show it open), but `shared/ui/popover.tsx:5-6` says to use a plain `<button>` styled with
  `buttonVariants` and never `<Button>` (L-069), as every product caller does (`agent.tsx:72`, `NotificationBell.tsx:117`,
  `TestImpactTab.tsx:289`). Fix: `<button type="button" className={buttonVariants({ size: "sm", variant: "outline" })}>`,
  so 57-11 copies the house pattern.
- n2 **TC-000021 "The Reviewer sees the section" is planned on the Requester's route** (`case-page.tsx` frame 3 in
  `case-page-1920-light.jpg`: Home · Signed in → … → Submit → Viewed, no session boundary). Either retitle the stub case or
  route it through Hand off to Reviewer (D22).
- n3 **"a validation problem on its screen" is shown for a state-level problem** (`regression.tsx:77`): Evaluation
  summary · After save is excluded by its own `indistinct-states` issue, not its screen's. Say "a validation problem" or
  pick the wording from where the issue sits.
- n4 **Portal entries in the probe hard-code their clean fields** (`phase57-mockups.mjs:206`: `page_hscroll: false,
  tailwind_ok: true, overflow: []`), so "86 entries, all clean" counts two unmeasured checks per portal entry; page and
  console errors go to stderr and do not change the summary or the exit code (`:161-162`). Measure or omit them, and
  count errors in the summary.

## Not checked

- I did not re-run `scripts/probes/phase57-mockups.mjs`; I read its output and looked at 14 of the 86 screenshots.
- I did not open `/dev/phase-57` in a browser myself: hover, drag-pan, minimap drag, the search flow and the Merge popover
  were judged only from the screenshots and the tests.
- React Flow keyboard navigation (As built says it was not designed or checked).
- Layout time on a real application of several hundred states (As built: 57-11 should probe one).
- Follow-up for genesis-spec (L-015): 57-11 should state in its manifest that the product Flow map page and
  `RunDetailPage` are lazy-loaded so elkjs and @xyflow/react leave the main chunk; today they are there only because of
  the eager import at `router.tsx:18`.

## Verdict: SHIP

No blockers or majors; every gate is green and the bundle is reproducible. The mockups are fit for the user's walk.
I recommend fixing m2–m5 (and re-shooting `flow-b-focus` and `overlay-route`) before the walk, because each one changes
what the user sees when judging direction B, the route overlay, D17 and D30; m1 and m6 can go to the open questions.

---

## Re-run 1 — delta 14968a03..5ae1b59a (genesis-review, 2026-12-03)

Commits: `75dc66ef` (source fixes for m1–m6, n1–n4; 10 files, +142/−42, no web/static) and `5ae1b59a` (web/static
only, 74 files). Delta files: `scripts/probes/phase57-mockups.mjs` and `web/src/dev/phase-57/{capture-review,
fixtures, flow-canvas, flow-layout, frame, inspector, overlay, phase57.test, regression}`. No product code, no
dependency, no other route changed.

### Verification I ran

- `npm run lint`: 0 errors, 20 warnings (the same 20 as before), 0 in `phase-57`.
- `npm run typecheck`: clean.
- `npx vitest run`: **95 files, 1277 passed** (1275 + the two new overlay tests; the n2 and m5 assertions were added
  to existing tests).
- Bundle: `npx vite build --outDir /tmp/57-03-rerun-static`, then in a later call `diff -r /tmp/57-03-rerun-static
  web/static`: identical. `git show --stat 75dc66ef -- web/static`: empty. `git status --short --untracked-files=all`:
  empty.
- `RouteStrip`'s props changed (`outcomes`/`transitionOutcomes` → `steps`): grep finds no remaining caller of the old
  props; typecheck would have failed on one.
- `probe.log`: 86 entries, "all clean; 0 page or console errors". The new counters read: `flow-b-focus-1440-*` zoom
  0.70, `groups 2`; `overlay-route-1440-*` zoom 0.55, `steps 4`; `flow-a-*` zoom 0.80; `flow-a-large-zoomed-out` 0.39.
- Screenshots viewed: flow-a-1440-light, flow-b-focus-1440-dark, overlay-route-1440-dark, regression-1280-dark,
  capture-review-1920-light, flow-a-large-zoomed-out-1440 dark and light.

### Fix by fix

- m1 **FIXED.** `flow-canvas.tsx`: A's zoom 0.72 → 0.8; state names `text-xs` → `text-[13px]`, edge labels 10 → 11 px;
  far names `text-2xl` (states), `text-3xl` (screens), `text-4xl` (groups). In `flow-a-1440-light.jpg` names, badges and
  edge labels read (13 × 0.8 ≈ 10.4 px). In `flow-a-large-zoomed-out` (0.39) "State 1", "Screen 1.4", "Site page 1"
  read in both themes (24 px × 0.39 ≈ 9.4 px). The fingerprint line and the `0 R 0` counts stay 10 px × 0.8 = 8 px:
  small but legible; this is a design point for the walk, not a defect.
- m2 **FIXED.** Focus now sets the viewport at 0.7 with the leading linked neighbour's right part at the left edge
  (`flow-canvas.tsx` B branch, `setViewport`). `flow-b-focus-1440-dark.jpg`: two dimmed neighbour cards ("…Solicitation",
  "…Evaluati…") are in view at the left, edge labels ("Submit Create Evaluation", "Back to Evaluations") are shown, so
  "the rest dims" can be judged. The neighbour cards are cut at about half their width by design; the focused group's
  right side runs off the canvas (Update Evaluation form). Both are a pan away; acceptable for the walk. The probe
  now fails `flow-b-focus*` on `group_cards_in_view === 0`.
- m3 **FIXED, with a residual nit (n5).** A new effect fits the route's states on entering route mode or changing the
  scenario. `overlay-route-1440-dark.jpg` shows steps 1–4 (Open Evaluations page → Click New Evaluation → Fill Create
  Evaluation → Submit…) with numbered chips on the route. The probe fails `overlay-route*` on no route step in view.
- m4 **FIXED.** `walkSteps(r)` (fixtures.ts) derives per-step outcomes; `RouteStrip` takes `steps`.
  `regression-1280-dark.jpg` R2 now reads Fill Update Evaluation **Failed** → Filled **Blocked** → Save **Blocked** →
  Evaluation summary · Viewed **Blocked**; R3 after Open (Unverified) reads Approve **Unverified** → Viewed
  **Unverified**. Test "a walk route's steps after a Failed or Blocked one are Blocked…" checks the rule over every
  WALK route plus R2's and R3's concrete tails. I traced `walkSteps`: once `stopped`, every later value is "blocked";
  `weak` downgrades only "passed". Correct for D17/D21.
- m5 **FIXED.** The Solicitation card shows "View tabs seen: summary · documents", the flag says "every observed view
  tab … is in the stored sets of both", and the QA-only note now sits on Evaluation summary's "audit" tab, matching the
  stub map (`fixtures.ts:36`) and the inspector in `overlay-route` ("View tab 'audit' was seen on 4 QA arrivals").
  Test asserts the p4 text and that it contains no "evaluations".
- m6 **FIXED.** `overlay.ts`: Failed `10 3`, Skipped `1 5`, faded `4 8`; the six outcomes and "not in this run" now
  have six-plus-one distinct patterns (Passed is the one solid), asserted by the new uniqueness test. Far-level state
  cards draw `OUTCOME_META[outcome].icon` (CircleCheck, CircleX, Ban, HelpCircle, History, …, all distinct) or the
  coverage icon, else the lifecycle icon. I verified this by code and the test only: no screenshot is taken at the far
  level with an overlay on (Not checked).
- n1 **FIXED.** `inspector.tsx`: `PopoverTrigger asChild` wraps `<button type="button" className={buttonVariants(...)}>`.
- n2 **FIXED.** TC-000021 routes `t1,t2,t3,t5,t13,t14,t15` (through the Reviewer hand-off); test asserts `t13`.
- n3 **FIXED.** The exclusion reason uses the state's own first issue ("needs a person to confirm (a validation
  problem)" in `regression-1280-dark.jpg`); "on its screen" stays only for a screen-level block (Solicitation summary ·
  Viewed, whose screen carries the ambiguity issue). Correct.
- n4 **FIXED.** Portal entries measure `page_hscroll` and a Tailwind check (dashed frame border); page/console errors
  are collected, printed in the summary and set exit code 1, as are issues.
- State cards 78 → 92 px (`flow-layout.ts` STATE_H): no overlaps or edges-through-cards reported by the probe at any
  width; the screenshots show the two badge rows clear of the counts row.

### Regression check

The delta touches only `/dev/phase-57` and the probe; no shared or product module changed (diff stat above), so the
run-detail graph and the rest of the suite are covered by the 1277 green tests. ADR-093 and L-069/L-123 greps over the
changed files: no native control, no `<Button asChild>`, no opacity modifier on a token colour, new icons come from
`@/shared/ui`. The checklist answers from the first review stand unchanged.

### New findings

- n5 **The route fit is clamped at the 0.55 floor, so TS-000001's later steps stay off screen and the cards sit at the
  mid level** (`flow-canvas.tsx`, route effect `minZoom: 0.55`; `overlay-route-1440-*` zoom 0.55, 4 steps in view). The
  inspector panel takes a third of the width, so the whole route cannot fit; card text there is 10 px × 0.55 ≈ 5.5 px.
  This is enough for the walk (the route's look is now visible). Fix if wanted: fit the route with the inspector closed
  (or without the selection) so more of it fits, or record it as a 57-11 question. No re-shoot needed.

### Not checked (this re-run)

- I did not re-run the probe; I read its log and viewed the 7 screenshots listed above.
- No screenshot shows the far level with the Last run or coverage overlay on, so m6's far-level icon is checked by code
  and test only.
- Still open from the first review: hover, drag, keyboard navigation, layout time on a real several-hundred-state
  application, and the L-015 follow-up for 57-11 (lazy-load the product Flow map and `RunDetailPage`).

### Verdict (Re-run 1): SHIP

All six minors and four nits are fixed, each with a test or a probe check where one applies, and the re-shot evidence
shows the fixes for m1–m5. Gates are green (lint 0 errors / typecheck clean / 95 files 1277 passed) and the committed
bundle equals a fresh build. One new nit (n5) does not block the user's walk.
