# 57-11 — The Flow map and the page changes (web)

> **Status:** SPEC-DRAFTED 2026-12-02; 57-03 verdict folded in 2026-12-03 (D31–D36). **BUILT 2026-12-05**
> (genesis-dev; see §5 As built). Repo: genesis
> (`web/src/features/testing/**`, `web/src/features/test-design/**`, `web/src/features/workbench/Verification*.tsx`,
> `web/src/app/router.tsx`, `web/src/types/testing.ts`). Parent: `specs/phase-57-test-flow-model.md`. Built by
> **genesis-dev** (skill `genesis-web-dev`) after 57-10, to the design the user approved in 57-03 (route
> `/dev/phase-57`, genesis `75dc66ef`; screenshots in `evidence/57-03/`). Where this text and 57-03's approved drawing
> differ, the drawing plus D31–D36 win.

## 0. Starting from the mockups

- **Inputs from 57-06 As built (§4.2, §4.9):** the landing is `flowGraph({group: 'app', depth: 1})`; opening a group
  uses that group with no depth limit; `group_edges` + `in_view: false` groups are the dimmed cards (site-page group
  labels are the page stub and may need a KB name); answer 409 `index_stale` with `reindexFlow`; the *Last run*
  picker reads `runs` + `runSteps`.
- **Inputs from 57-08 As built (§8.11):** `runs/{key}/steps` fills `transition_id`; step rows carry `instance_key` /
  `step_index` / `step_kind`; the plan's steps carry `lifecycles` for the route overlay; the plan's `request_cost` is an
  upper bound (no "creates" marker) — label it "up to N requests". **Record from here** is a real API now
  (`POST …/recordings` with `from_state`); 57-11 adds its button in the inspector and on unbound cases.
- Treat `web/src/dev/phase-57/{model,overlay,flow-layout,flow-canvas}.ts(x)` and
  `scripts/probes/phase57-mockups.mjs` as **references to copy from**, never modules to import from `/dev`. Product code
  reads the 57-06 API, not the stub.
- Reuse the run graph's `detectBackEdges`, `roundedPath` and `midpoint` (`features/run-detail/graph/layout.ts`,
  exported by 57-03).
- Carry over the 57-03 lessons: edges between children of opaque containers need an explicit `zIndex` above the
  containers; give ELK edge `labels` their measured size and use ELK's label positions; elkjs 0.9.3 positions are
  relative to the parent / `container`, so add the absolute offset (57-03 As built, lesson candidates).

## 1. Flow map (D14, D31)

- A new section **Flow map** in the application page's Testing area (the Quality group, ADR-049 / Phase 56 grouping;
  old links keep working). Route chosen by the dev and listed in As built.
- **Lazy (L-015):** the Flow map page **and** `RunDetailPage` are `React.lazy` routes, so elkjs and @xyflow/react leave
  the main chunk (57-03 found both there because the router imports `RunDetailPage` eagerly). Record the chunk sizes
  before and after in As built.
- **Landing = B's application overview (D31):** one card per group (site page or record type) with screens, states,
  cases, regression counts, lifecycle mix (icon + word), problem count; merged edges labelled by **count**.
- **Opening a group = A's layered canvas inside the overview (D31):** ELK `layered` left→right with the hierarchy kept
  (group › screen › state containers), labelled orthogonal edges, back-edges pre-reversed and routed around cards
  (L-067), role changes as dashed "new session" edges (D22), unplanned transitions dotted with their lifecycle badge;
  the other groups stay around it as dimmed cards with count-labelled edges; opens at zoom 0.7 with the leading
  neighbour card at the left edge; clicking a dimmed card opens that group; *Application overview* returns.
- **Level of detail (D31, L-034):** never fit-everything; a group opens at its flow's start at zoom 0.8; ≥ 0.7 full
  badges and labels; 0.45–0.7 icons only; < 0.45 names only, with the overlay's outcome or coverage icon in place of
  the lifecycle icon; edge labels from 0.7, below it only route steps, outcomes and overview counts keep a label; ELK
  reserves label space; a 0.55 floor for automatic fits.
- **Data loading:** one level at a time from `GET …/flow-graph?group=&depth=` (57-06).
- **Breadcrumb** (application › group › screen › state), **search** (state, screen, action, case key; opens the group
  holding the match and focuses it), **minimap**, zoom controls.
- **Badges, never colour alone** (D36, the 57-03 badge key): lifecycle; route-verified (D5); validation issues (D23,
  incl. D30's ambiguous record type and QA-only tab); case and regression counts. Card secondary text stays small;
  details are read in the inspector (D36).
- **Inspector** (D36): docks at 360 px, only while a state is selected, and stays open on the route overlay. Content
  from `GET …/states/…` as drawn: header, issues, fingerprint in words with KB objects, assertion labels (D40) or the
  route-verified sentence, cases with Regression and effect, transitions with role / new session / needs route
  values, provenance; actions *Record from here*, *Merge with…*, *Split*, *Deprecate* — each a Genesis confirm dialog
  that creates a proposal (57-07 §5); nothing edits files directly (D13).
- **Execution overlay** (one `SegmentedControl`, ADR-093): None · Scenario route (a `Select` of the app's scenarios;
  numbered route steps, the rest dimmed, the route brought into view) · Regression coverage (covered / not covered /
  not planned) · **Last run with a run picker (D35)** — a `Select` of the application's executions (regression walks
  and scenario runs, newest selected) from 57-06's runs list; outcomes **per route step**, each of the six with an
  icon, a word and its own line pattern as drawn; the cause in the inspector.
- Empty state: an application with no screens explains Record workflow and links to it.

## 2. Page changes

- **Scenario page:** a *Plan* panel from `GET /test-scenarios/{id}/plan` as drawn — "N data instances · this run
  creates M requests" (D36's cost), each instance's values, fixtures and route as a wrapping strip, unbound cases with
  *Record from <nearest state>*, not-plannable cases, legacy cases, the fixture table, and the **warning when a
  mutating case runs on a fixture** (D33); *Show on Flow map*.
- **Case page:** binding (bound / unbound / legacy), target screen (editable, D11), effect (a shared `Select`), route
  values over the recorded defaults, fixtures, and the *Regression* switch with its eligibility line (D9).
- **Regression page:** coverage meters (states %, transitions %), the walk's routes as **full strips** with per-step
  outcomes (D35), Not covered and Not planned lists, marked cases with where they ride along and their result, the
  legacy Phase 51 suite in a side card; *Run walk*; schedule link.
- **Capture review (D34):** screen and state proposals beside actions, each state with its assertion labels (D40).
  **Inputs from 57-07 As built (§7.11, §7.14):** draw screen proposals (`CaptureStateProposal`: check labels,
  `fingerprint`, `observed_view_tabs`, `resolved`) and **graph captures** (`GraphProposal`: merge `{from, into,
  touches}`, split `{state, new_state, move}`, deprecate `{state|null}`), which the Proposals panel shows today only
  as generic rows; each flag carries `detail` and its resolutions take `{choice, …params}` per the §7.11 table,
  including the build's extra kind `unsettled_mark` → *confirm state*; a `flag_open` 409 may have stored re-checked
  flags (refetch: `row_version` moved); show the capture's `warnings` (D39 `kb_stubs_missing`). State checks are one
  line each (57-07 B2). Per card: the agent's New / Reuse, *Marked by
  you*, route-verified, details, then Check / Program flag / Note rows; each flag kind shows its resolution; **Accept
  stays off until every flag on the card is resolved, Accept all is off while any is open**; no accept-anyway.
- **Results everywhere** (Workbench Verification, run detail of a test execution, scenario last result): the six
  outcomes with their cause, per route step where a route exists; Blocked shows the failing step; Unverified shows why.
- **From 57-10 As built (§6.9, §6.11) — superseded in part by D43 / 57-14 (read 57-14's As built first):**
  - The **Regression page** lists the app's **regression packs** (57-14 §7): per pack its flows as full strips, request
    cost (one per flow), coverage as information (never failures), ride-along and ineligible marked cases, its schedule
    (or "New schedule" for `regression_pack`), *Run pack*, create/rename/retire pack, remove/reorder a flow; a broken or
    stale flow shows its reason. The Phase 51 suite stays in its side card.
  - **Flow map: *Add to regression*** on a state (D43 option a, D45): the person picks the end state, then may add the
    states the flow must pass through, in order (e.g. *submitted*, *approved*); propose the route (`flows/propose` with
    `via`), show it on the map with per-step alternatives, let the person adjust and confirm, pick or create the pack.
    The proposal shows its role path plainly (e.g. "Officer only"), so the person sees at a glance when no other role
    takes part; Genesis never adds steps silently. A **Regression coverage**
    overlay per pack (a pack picker), replacing the whole-graph coverage overlay.
  - The 57-10 walk-plan view below is replaced by the pack views.
  - **Inputs from 57-14 As built (§10.14):** after the end state the person adds via states in order and the page calls
    `proposeFlow({end_state, via})`; a 400 names the failing leg (`leg N (from → to): why`), so show which via state to
    change; say plainly when a proposal has no via states (it is just the cheapest route); alternatives apply by
    splicing on `replaces`; `addFlow` returns `FlowInvalidBody` issues keyed by step index; a pack schedule starts from
    `/schedules/new?target=regression_pack&app=<uuid>&pack=<id>` (the Schedules page has no pack picker yet — add it);
    the *Last run* picker lists pack runs with `runs?kind=pack`, instance keys `RF-<n>`; `AppCard` shows
    `regression.source` ("pack" | "suite", D42/D43); keep calling `_flow_current` before reading cases (57-14 review
    m3).
  - **No mockup for these pack screens (D44):** build them from 57-03's approved patterns (route strips, coverage
    meters, the inspector, badges, the overlay control), probe them like every other view (L-090), and list the
    design choices made in As built so the user can judge them at 57-12. A redesign, if any, is a later phase.
  - The Regression page reads `walkPlan`: routes as full strips from `steps`, `covers` (what each route adds),
    `coverage` meters, `uncovered` with `UNCOVERED_REASONS`, `ride_along`, `ineligible_marked`, and `schedule` (the
    walk's schedule link, or "New schedule" with `?target=regression_walk&app=<uuid>`). *Run walk* → `runWalk` (409
    `{detail, problems}` not ready; 400 `{detail, problems}` no route). The Phase 51 suite stays in its side card.
  - The *Last run* picker includes walks: `runs?kind=walk` and `runs/{key}/steps` (instance keys `WALK.<n>`; a route
    row has `case_key` null and no `step_kind`, so it is not in `steps`).
  - The case page tells the person, when marking a **navigation** case for regression, that it must end on its own
    state's screen or it reads as state corruption.
  - **Home's regression badge (D42, D43):** the app card shows the newest regression-pack run when the app has one,
    else the Phase 51 suite. Backend: `api/applications` / `app_signals` picks it and adds `source: "pack" | "suite"` (get = list, L-039; keep the fixed query count, 56-05 §4). Web: `AppCard`
    labels the badge "Regression walk" or "Regression suite"; update the type, the fixture from a real response
    (L-011) and the test.
- **From 57-09 As built (§6.8, §6.11):**
  - the case page shows `target_screen`;
  - Workbench Verification shows the bind rows (`bindings.json`, `authored.json` `unbound`) and the stored `refused`
    reason (review R2-m1, backlog §4): `refused?: string` on the verification result type, one line under the Result
    badge in `workbench/VerificationSection.tsx` ("The card stayed in Verification: {refused}"), a vitest with axe;
  - a **Record from the nearest known state** action on unbound cases and in the bind gate's context (today only gate
    text plus `nearest_state`), calling the 57-08 `from_state` recording;
  - link each failed route step's screenshots and traces in the run views (backlog §2).

## 3. Rules

Tokens and `*-subtle` tints only (L-123); shared controls only (ADR-093); no `Button asChild` (L-069), incl. Radix
triggers (57-03 review n1); jest-axe on every new or changed view (L-014); stub data free of real QA values in tests;
`npm run build` and commit `web/static/` as separate steps (L-089).
**Keyboard:** React Flow's own keyboard model was not designed in 57-03. The dev checks it (tab through nodes, Enter
opens the inspector, Escape closes, arrow-key panning) and keeps a list fallback of the visible level for screen
readers; document what was chosen in As built.

## 4. Tests, probes and gates

- Component tests per view; contract fixtures from 57-06 (L-011); the outcome list parity (L-122); per-route-step
  outcomes (a state Passed on one route and Blocked on another renders both).
- Port `phase57-mockups.mjs`'s geometry checks to the product page (zoom floor, card overlaps, edges or labels over
  cards, page/console errors) and run them at 1280 / 1440 / 1920 px, light and dark (L-090).
- **Layout time on a large real graph:** probe a real application's graph (or the QA graph padded to several hundred
  states on a copy); record layout time (57-03's 102-state stub: 210–270 ms). If it exceeds ~1 s, move the layout off
  the main thread or cut the level loaded, and say which.
- `npm run lint && npm run typecheck && npm test`, `npm run build`.

## 5. As built

> **Status:** BUILT 2026-12-05 (genesis-dev): §0–§4 done, gates green, review **SHIP** (round 2), committed locally in
> genesis (14 commits over base `71d020df`, not pushed or tagged). Review: see "Review" below. The first session stopped after §1's read
> surface; this session finished the rest (the partial As built and its resume note are replaced by this one).

### Commits (genesis, local; base `71d020df`)

| commit | what |
|---|---|
| `07ddce7a` | `features/testing/flow/` pure layer: contract metadata, badges, `layoutFlowGraph` (ELK from `FlowGraph`), overlay + derive folds |
| `b791cf54` | the Flow map page, canvas and inspector; lazy `RunDetailPage` / `WorkflowDetail` / Business Map canvases (L-015); web/static |
| `b1b4c025` | inspector proposal dialogs, Add to regression, Scenario route (+ `GET /applications/{app}/test-scenarios`), keyboard model, List view, Home pack label |
| `e31442d0` | web/static |
| `5123ec5c` | §2: scenario Plan panel, case flow section, regression packs, schedule pack picker |
| `34724e7e` | §2: capture review flags + resolutions; Verification bind rows + refused (+ `bindings` on the view); results everywhere |
| `493a7b0a` | §4 product probe and the opening-view fixes it found |
| `9d6f276e` | web/static |
| `8cd49e48` | `START` moved to `flow/meta` so the page chunk does not pull the layout module |
| `703d305e` | web/static |
| `0b32dd9d` | review round 1: M1, m1, m2, m3, n3, n4, n5 (below) |
| `ab39cf6b` | web/static |
| `19156a3d` | review round 2 n7: on a tie, a later step's cause fills a missing one |
| `31f1b766` | web/static |

Each bundle commit was checked in its own later call with `git show --stat <sha> -- web/static`; after the last one a
fresh `npm run build`, then in a separate call `git status --short --untracked-files=all` was empty (L-089).

### Routes and components

- **`/applications/:appUuid/testing/flow-map`** (lazy), reached from a *Flow map* button in the Testing tab header
  (`paths.flowMapPath`); `?scenario=<id>` opens the Scenario route overlay (the scenario page's *Show on Flow map*).
  Old `?tab=testing&view=…` links are unchanged.
- `web/src/features/testing/flow/`: `meta.ts` (labels for every lifecycle, outcome, cause, effect, issue kind,
  ineligibility reason, flow status; `START`), `badges.tsx`, `layout.ts` (`layoutFlowGraph`), `overlay.ts`,
  `derive.ts` (route / coverage / run overlays, plannable sets, `groupOfState`), `flow-logic.ts` (splice an
  alternative, the failing leg, role path in words, per-step flow outcomes, plan steps, the pack schedule link),
  `capture-flags.ts` (flag rules), `hooks.ts`, `FlowMapPage.tsx` (+ the `FlowList` fallback), `FlowCanvas.tsx` (lazy),
  `Inspector.tsx`, `ProposalActions.tsx`, `AddToRegressionDialog.tsx`, `RouteStrip.tsx`, `PlanPanel.tsx`,
  `CaseFlowSection.tsx`, `PacksSection.tsx`, `CaptureDetails.tsx`, `BindingsCard.tsx`, and 9 test files.
- Changed: `app/router.tsx` (lazy routes), `applications/business-map/BusinessMap.tsx` (lazy canvases),
  `applications/AppCard.tsx` + `app-signals.ts` (`regressionLabel`), `testing/TestingTab.tsx`, `RecordDialog.tsx`
  (`fromState`), `ProposalsReview.tsx`, `CapturesPanel.tsx`, `RegressionView.tsx`, `ExecutionPage.tsx`,
  `AutomationBadge.tsx` (`LastResult`), `logic.ts` (`captureWarningsOf`), `test-design/TestScenarioPage.tsx`,
  `TestCasePage.tsx`, `workbench/VerificationSection.tsx`, `schedules/ScheduleWizardPage.tsx`, `lib/api/testing.ts`
  (`appScenarios`, typed `graphProposal`), `lib/query/keys.ts`, `types/testing.ts` (`VerificationView.bindings`,
  `result.refused`/`sent_back`, `VerificationBinding`).
- Backend (small): `GET /applications/{app}/test-scenarios` (`TestDesignStore.scenarios_for_app`, the one
  `scenario_dto` builder, L-039); `StoryVerificationService.view` returns `bindings` (stage folder, else the bound
  run's folder; non-object rows dropped, L-023); the finalizer copies `bindings.json` (`BINDINGS` beside `AUTHORED` in
  `testexec/verification.py`). The D42/D43 Home badge backend (`source: "pack" | "suite"`, a pack run wins) was
  already built by 57-14; 57-11 only labels it.

### The verdict as applied (57-03 P1–P12, D31–D36, D40–D45)

- **P1/D31:** the landing is B's overview (`flow-graph?group=app&depth=1`: one card per group with screens, states,
  cases, regression and problem counts; merged edges labelled by count). A card opens that group in A's layered
  canvas (group › screen › state, labelled orthogonal edges, back-edges pre-reversed, L-067) with the other groups
  as **dimmed** cards. An opened group opens at **0.7 with its leading neighbour card at the left edge**; with no
  leading neighbour it opens at 0.8 on the start pill. *Application overview* (breadcrumb and button) returns.
- **P2/P3/D31 level of detail:** ≥ 0.7 full badges and labels; 0.45–0.7 icons, with labels kept only on route
  steps, outcomes, overlay marks and the overview's counts; < 0.45 names only, with the overlay's outcome or
  coverage icon in place of the lifecycle icon. Never fit-everything; every automatic fit stops at 0.55. ELK
  reserves each label's space, including room for one overlay badge.
- **P4/D32:** nothing to draw differently; the capture review shows `fingerprint_differs` with its resolutions.
- **P5/D33:** the Plan panel warns when a mutating case runs on a fixture.
- **P6/D34:** Accept on a card is off until every blocking flag on it has a complete resolution; Accept all is off
  while any blocking flag is open; Apply decisions is off while an *accepted* proposal has one open (the server's
  `flag_open` rule); no accept-anyway; an unknown kind blocks.
- **P7/D35:** *Last run* has a run picker over `runs` (pack and scenario runs, newest selected); outcomes per route
  step on edges, the worst per state, the cause in the inspector.
- **P8:** route strips are full (start pill to end), per-step outcomes, wrapping.
- **P9:** not 57-11's (57-04).
- **P10/D36:** badges with icon and word everywhere (lifecycle, outcome, route-verified, issue, effect, counts).
- **P11:** the inspector stays docked (360 px) on the route overlay; the route fit stops at 0.55.
- **P12:** card secondary text stays small; details are in the inspector.
- **D36 cost:** "up to N requests" (the planner's upper bound, 57-08).
- **D40:** assertion labels in the inspector and the capture review (one *Check* line each).
- **D42/D43:** Home badge "Regression pack …" / "Regression suite …"; packs on the Regression page; per-pack
  coverage overlay with a pack picker (it replaces the whole-graph coverage overlay); schedules target one pack.
- **D45:** Add to regression takes via states in order and names the failing leg's via state.

### Chunk sizes (L-015)

| | entry `index-*.js` | elkjs | @xyflow/react |
|---|---:|---|---|
| before (`71d020df`) | 4,422,263 B | in the entry | in the entry |
| after (`31f1b766`) | **2,722,693 B** (−1.70 MB, −38 %) | `layout-*.js` 1,440,922 B (lazy) | a 123,289 B lazy chunk |

`FlowMapPage` 41 KB and `FlowCanvas` 19 KB are their own chunks, as is `RunDetailPage` (94 KB). The 57-03 premise
named only `RunDetailPage`; `WorkflowDetail` (through `RunGraph`) and the Business Map canvases were the other eager
importers. Making only `RunDetailPage` lazy removed 95 KB and left both libraries in the entry chunk.

### Keyboard model and screen-reader fallback (§3)

- **Tab** moves through the cards: state cards and collapsed group cards are React Flow nodes rendered as
  `role="button"`, named by their words ("State Filled, Accepted, route-verified, 1 cases, Failed", "Open group
  Request: 2 screens, …"). Screen containers, the start pill and edges are not focusable, so Tab does not stop on
  them.
- **Enter / Space** on a state card opens the inspector; on a group card, opens the group.
- **Escape** closes the inspector. **Arrow keys** pan 80 px when the canvas region itself has focus (it is a named,
  focusable `region` with a hidden description of these keys).
- The toolbar (breadcrumb, search, Map/List, overlay, pickers) uses native-focusable shared controls.
- **List view** (a Map/List segmented control): the visible level as plain lists, with the same words as the cards.
  It lists each screen's states (button → inspector) with lifecycle, step, outcome, coverage, issues and counts, plus
  the other groups (button → open). This is the screen-reader fallback; jest-axe covers it.

### Probes (§4, L-090)

`scripts/probes/phase57-product.mjs` ports the mockup probe's checks to the product page. It runs at 1280 / 1440 /
1920 px in light and dark on 10 cases: landing, an opened group, the same with the inspector, the run / coverage /
route overlays, List, zoomed out, and a large landing and large group. It checks:
- the opening zoom against the 0.55 floor, and that the opening view shows at least one card;
- card overlaps, edges through cards, and edge labels over cards;
- the leading neighbour in view, and route steps in view;
- sideways scroll, wrapped buttons, that Tailwind resolved, the theme class, and page and console errors.

**No backend is involved.** Every `/api` request is answered in the browser by `page.route`, from the recorded
fixtures and a synthetic stub graph, and an unknown `/api` path gets a 404. Nothing reaches `:8760` or `:8761`
(D38), so no store copy was needed. Vite ran on its own port, 5179, after checking it was free with `lsof`.

**Final run: 46 matrix entries all clean, plus the 640- and 960-state runs: 0 page or console errors and 0 unstubbed
paths.** The final run used the review's stricter console filter (n3) and came after the review fixes. Evidence is in
`evidence/57-11/`: 46 screenshots, `result.json`, `probe.log` with the large-graph lines appended, and two
large-graph shots. Earlier runs found five
problems, all fixed in `493a7b0a`:
- an opened group opened on empty space, with no neighbour in view;
- a long group opened centred on empty height;
- the landing centred with both ends cut off;
- an outcome badge widened an edge label over a card;
- count labels disappeared below 0.7.

**Layout time on a large graph.** No real application has a flow index yet: the fleet is at DB v30, without m0031.
So the probe pads one record type to several hundred stub states with loops and role changes. Measured in Chromium:

| states | ELK layout |
|---:|---:|
| 320 | 198–199 ms |
| 640 | 348–378 ms |
| 960 | 558–567 ms |

All are under ~1 s, so the layout stays on the main thread and the level loaded is not cut. One level is still
loaded at a time (the landing has no states).

### D44: design choices for the pack screens (no mockup; the user judges them at 57-12)

1. The Regression page leads with **Regression packs** in the main column. The Phase 51 suite keeps running beside
   them: its *Latest result* card sits in a side column with a link to its scenarios, and its member grid stays
   below under "Phase 51 regression suite". The grid is too wide for a side card.
2. **One card per pack**, collapsible; the first opens by default. The header shows the key, the flow count,
   "N requests per run", "N flows not runnable", the last run (key, status, time), the schedule link or *New
   schedule*, rename, retire and *Run pack*.
3. Each flow is a **full RouteStrip** (start pill → every step), with its name, key, a status badge with a word
   (valid / stale / broken) and the role path in words ("Buyer only"). The strip shows the **last pack run's outcome
   per route step** and ride-along cases as "TC-… rides along" on their step. A not-valid flow says why and what its
   run reads (Blocked / Stale).
4. **Coverage meters** (states %, transitions %) carry "covered of total" and the line "Coverage is information, not
   a failure".
5. **Add to regression is a dialog from the inspector**, not an on-map edit mode. The via states are an ordered list
   (reorder, remove) with a searchable state picker. When no via state is named, the dialog says the result is just
   the cheapest route. The proposed route is a strip; alternatives are one *Use another way…* `Select` per step that
   has them; the pack and flow name are chosen last. The proposal is not drawn on the map itself: the strip shows
   the same route in words, and the map's Regression coverage overlay shows it once the flow is added.
6. **Reorder and remove a flow** use up/down and a confirmed remove, as the suite grid does.
7. The **schedule pack picker** is a radio card per live pack, inside the wizard's application step. A pack with
   another schedule is disabled with "Already scheduled: <summary>".

### Tests and gates

- New web tests (flow/): logic 13, FlowCanvas 4 (real React Flow + elkjs: overview, opened group, run overlay, the
  keyboard model), FlowMapPage 8 (landing depth, 409 Re-index, inspector, Last-run picker, List + axe, app-wide
  search, `?scenario=` deep link), actions 12 (Merge / Split / Deprecate / Record from here / Add to regression
  against recorded fixtures, axe on the dialogs), plan 3, case 5, packs 6, capture 8. Also updated: home (pack vs
  suite), regression (packs read), schedules (pack picker), verification (+2: refused, bind rows), executions
  (+1: outcome, cause, route steps), test-design contract (app-scenarios), testing contract (bindings).
- Backend tests: `test_app_scenarios_lists_every_live_scenario_of_the_app` (fixture `testdesign/app-scenarios.json`
  from a real response) and `test_the_view_shows_the_binding_rows_while_running_and_after_the_finalizer_copies_them`.
  The `verification.json` and `verification-cancelled.json` fixtures gained only `bindings: null`; regenerated
  volatile values were not taken.
- **Gates at `703d305e`:** web `npm run lint` 0 errors / 20 warnings (the baseline), `typecheck` clean, `npm test`
  **1376 passed (103 files)** (1380 after the review fixes); `npm run build` with web/static committed and verified. Backend `pytest` **2767
  passed / 4 skipped / 1 deselected**: the deselected test is the pre-existing `test_server_readiness_probe` hang.
  `ruff check genesis` is clean. `ruff check tests` reports 5 F811 findings in `test_capture_apply.py`; they exist at
  the base too and that file is untouched.

### Decisions / deviations

No ADR deviation. Choices and limits the user should know:
1. **The case page's effect is shown, not edited.** D19/D13 keep it in the case script and no API writes it. A
   `Select` would have to rewrite code from the UI, so the page shows the declared effect with *Change it in the
   script*. A program-owned effect writer (like `screen_file_text`) is a backlog item if the user wants the `Select`.
2. **A small backend read was added:** `GET /applications/{app}/test-scenarios`, for the Scenario route picker; no
   app-wide scenario list existed. The Verification view also gained `bindings`.
3. **Edge labels name the target state** ("→ Submitted" style). The flow-graph transition DTO carries no action
   name, only `action_key`.
4. **Route steps on the execution page are labelled by transition key**, because `runs/{key}/steps` carries no
   label. Links to each failed route step's screenshots and traces (backlog §2) are **not** built: the step rows carry
   no attachments. The scenario-level attachments still show.
5. **The probe stubs the API in the browser** instead of running Genesis on a store copy. No store has a flow index
   yet (fleet at v30), and this keeps the fleet out of reach entirely (D38). It is a geometry and layout probe of
   the real product code, not live acceptance.
6. **Not probed in a real browser:** the §2 pages (Regression packs, Plan panel, case section, capture review,
   Verification, Schedules, execution page). jsdom tests and jest-axe cover them, but no layout was measured.
   57-12 should add them to the probe.
7. The opened group shows its neighbours as dimmed cards; clicking one opens it (D31).

### Lesson candidates

1. **"Make page X lazy" needs every eager importer of the heavy library found first.** 57-03 blamed only
   `RunDetailPage`; `WorkflowDetail` and the Business Map also pulled in elkjs and @xyflow/react. Check the built
   chunks for the library's own strings, not the entry chunk's size.
2. **React Flow in jsdom:** click nodes with `fireEvent.click`, never `userEvent.click` (d3-zoom reads
   `event.view.document`, which is null there), and give such tests long timeouts.
3. **A query keyed by the view you open needs `keepPreviousData`.** Otherwise `isLoading` swaps the whole page for
   a skeleton on every navigation and unmounts the toolbar. A deep-link test found it.
4. **An overlay fold should read the plan's own `from` / `to`,** not the currently loaded graph slice, or a route
   outside the slice numbers nothing.
5. **A Playwright `**/api/**` route glob also matches Vite modules under `/src/lib/api/`.** Route on
   `url.pathname.startsWith("/api/")`.
6. **Probe "a card is in the opening view", not only "zoom ≥ floor".** A long group passed the zoom check while
   showing empty space.

### Notes for 57-12 (review / acceptance) and 57-13 (release)

- Live acceptance needs a real recorded application's graph on QA. It should cover:
  - the bind gate's Record from here (opens a real recorder, 57-08);
  - a Merge / Split / Deprecate proposal through the Library's review and apply;
  - Add to regression through via states, then *Run pack* and the per-step strip;
  - the D34 resolutions against real `detail` values (landmarks from a real trace read);
  - the keyboard model in a real browser with a screen reader.
- Extend `phase57-product.mjs` to the §2 pages (see decision 6).
- Release: genesis web + the two backend reads; no migration (m0031 is 57-05's; D38 still applies to the fleet).

### Code-map changes

- `web/src/features/testing/flow/`: the product Flow map and its shared test-page components (above).
- `scripts/probes/phase57-product.mjs`: the product Flow map probe (API stubbed in the browser).
- `genesis/api/testdesign.py`: `GET /applications/{app}/test-scenarios`.
- `genesis/testexec/verification_service.py`: the view's `bindings`.
- `testexec/verification.py`: `BINDINGS`.

### Review

`reviews/57-11-review.md`.
- **Round 1 (base `71d020df`, head `703d305e`): NEEDS_CHANGES.**
  - **M1:** a re-run's Verification view showed the previous run's binding rows (the stage copy was read first and
    kept across a re-run).
  - **m1:** a state's worst run outcome could show a later step's cause.
  - **m2:** Add to regression could leave an empty pack, or a duplicate, after a failed add.
  - **m3:** the binding rows had no real-shape fixture.
  - Nits: n1 entry size, n2 As built P6 wording, n3 the probe's console filter too wide, n4 Escape only on the
    canvas, n5 `e.message`.
- **Fixed in `0b32dd9d` / `ab39cf6b`:**
  - **M1:** `start()` drops the stage copy on a re-run, and `_bindings` reads the bound run first. The new test
    fails on the old code (mutation-checked).
  - **m1:** the cause comes from the step that set the worst outcome (test).
  - **m2:** the created pack is kept for the retry (test, mutation-checked).
  - **m3:** `verification-bindings.json` is recorded from a real `check_bindings`, and the web contract pins every
    row key.
  - **n3:** only stubbed `/api` 404s are dropped. The rerun gives 46 entries, all clean, 0 errors.
  - **n4:** Escape closes the inspector from inside it, but not from a portalled dialog (test).
  - **n5:** the save error reads `detailOf`.
  - **n1 / n2:** corrected above. The entry is 2,722,693 B at `ab39cf6b`; P6 now says what the code does.
- Gates after the fixes:
  - web: lint 0 errors / 20 warnings, typecheck clean, vitest **1380 passed (103 files)**;
  - backend: the touched suites (story verification, verification flow, test-design API, verification apply) 103
    passed, `ruff check genesis` clean;
  - bundle: web/static committed, and a fresh build left the tree clean.
- **Round 2 (head `ab39cf6b`): SHIP.** The reviewer re-ran every gate, including a full pytest run (**2768
  passed / 4 skipped / 1 deselected**). It found two optional nits, both done:
  - **n6:** the evidence now holds the final probe run (46 entries, all clean, made with the stricter filter);
  - **n7:** on a tie, a later step's cause fills a state's missing cause (test).
- **After n7:** web vitest **1381 passed (103 files)**; web/static rebuilt in `31f1b766`, checked with `git show
  --stat`, and a fresh build left the tree clean.

## Context manifest

```toml
areas    = ["web-shell", "browser-testing", "web-runs"]
adrs     = ["ADR-027", "ADR-049", "ADR-055", "ADR-071", "ADR-093"]
lessons  = ["L-011", "L-014", "L-015", "L-034", "L-067", "L-069", "L-089", "L-090", "L-122", "L-123"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-03-mockups.md", "tracker:specs/phase-57-test-flow-model/57-06-http-api.md"]
code     = ["genesis/web/src/features/testing/**", "genesis/web/src/features/test-design/**", "genesis/web/src/features/workbench/Verification*.tsx", "genesis/web/src/features/applications/**", "genesis/web/src/app/router.tsx", "genesis/web/src/types/testing.ts", "genesis/web/src/lib/api/testing.ts", "genesis/genesis/api/applications.py"]
upstream = ["57-03", "57-06", "57-07", "57-08", "57-09", "57-10", "57-14"]
```
