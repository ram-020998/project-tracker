# 57-11 — The Flow map and the page changes (web)

> **Status:** SPEC-DRAFTED 2026-12-02; 57-03 verdict folded in 2026-12-03 (D31–D36). **PARTIAL build 2026-12-05**
> (genesis-dev): §1 Flow map read/inspect/overlay surface + the L-015 lazy split shipped green and committed locally;
> the rest (inspector proposal actions, Add to regression, Scenario-route overlay, all of §2, the §4 probes, review)
> is open — see §5 As built + the §6 Resume note. Repo: genesis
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

> **Status:** PARTIAL — first increment shipped (the Flow map read/inspect/overlay surface + the L-015 lazy split),
> gates green, committed locally in genesis; NOT yet reviewed. The remaining scope (the inspector's proposal actions,
> Add to regression, the Scenario-route overlay, all of §2, and the §4 probes) is in the **Resume note** below for a
> fresh session. genesis-dev stopped at a clean boundary near the context budget (role prompt step 7).

### Commits (genesis, local, not pushed or tagged; base `71d020df`)

| commit | what |
|---|---|
| (1) foundation | `features/testing/flow/` pure layer: `meta.ts` (contract-aligned labelled metadata), `badges.tsx`, `layout.ts` (`layoutFlowGraph` — elkjs from `FlowGraph`), `overlay.ts` + `derive.ts` (overlay looks + folds), `logic.test.ts` (13) |
| (2) feature + lazy split | `hooks.ts`, `Inspector.tsx`, `FlowCanvas.tsx`, `FlowMapPage.tsx`, `FlowCanvas.test.tsx` (4), `FlowMapPage.test.tsx` (4); the lazy routes (`router.tsx`), the nav entry (`TestingTab.tsx`, `paths.ts`), the query keys (`keys.ts`), the Business Map canvas lazy-load (`BusinessMap.tsx`); `web/static` rebuilt |

Each commit's `web/static` was checked in a later, separate call: a fresh `npm run build` then an empty
`git status --short --untracked-files=all` (L-089).

### Route and components
- Route **`/applications/:appUuid/testing/flow-map`** (chosen per §1), a `React.lazy` entry in `router.tsx`; reached
  from a **Flow map** button in the Testing tab header (`TestingTab.tsx`, `flowMapPath`). Old `?tab=testing` links
  still resolve (the tab is untouched).
- `features/testing/flow/`: `meta.ts`, `badges.tsx`, `layout.ts`, `overlay.ts`, `derive.ts`, `hooks.ts`,
  `Inspector.tsx`, `FlowCanvas.tsx` (its own lazy chunk), `FlowMapPage.tsx`, three test files.
- The server already slices one group into view and merges leaving transitions into `group_edges` (57-06), so the
  client lays out directly from `FlowGraph` — the mockup's client-side `visibleGraph` fold is not needed.

### What is built (§1, read-only surface)
- B's application overview landing (`flow-graph?group=app`) → opening a group into A's layered canvas with the
  neighbours as dimmed cards and the `@start` pill (D31); breadcrumb, in-view search, minimap, zoom.
- Level of detail (L-034): far/mid/near by zoom; the overlay's outcome/coverage icon at the far level; never
  fit-everything (landing fits at the 0.55 floor, an opened group opens at its left at zoom 0.8).
- Word-bearing badges (D36, L-123): lifecycle, route-verified, issues (severity-driven), case/regression counts.
- Inspector (D40): from `GET states/{ref}` + the screen read — fingerprint in words + KB objects, assertion labels
  or the route-verified sentence, cases with Regression + effect, transitions, provenance.
- Execution overlay (one `SegmentedControl`): None · **Regression coverage** (pack picker, per-pack, D43) · **Last
  run** (run picker over `runs`, per route step, D35). Legend + distinct line pattern per outcome.
- 409 `index_stale` / 503 `index_unavailable` → a Re-index banner calling `reindexFlow` (L-109).

### Chunk sizes (L-015) — the heavy libraries left the entry chunk
`RunDetailPage`, `WorkflowDetail` and the Flow map are now `React.lazy`, and the Business Map's two canvases
lazy-load inside `BusinessMap`. **The 57-03 premise was incomplete:** it named only `RunDetailPage`, but
`WorkflowDetail` (via `RunGraph`) and the Business Map canvases were the other eager importers of elkjs /
`@xyflow/react`. Making only `RunDetailPage` lazy dropped the entry chunk by ~95 KB (RunDetailPage's own code) and
left both libraries in it; making all three lazy evicts them.

| | entry `index-*.js` (bytes) | where elkjs / @xyflow live |
|---|---:|---|
| before (v0.85.0 / base `71d020df`) | 4,422,263 | both in the entry chunk |
| after | **2,666,586** (−1,755,677, ~40%) | elkjs → `layout-*.js` (1,440,922, lazy); @xyflow/react → a 123,288-byte lazy chunk; `RunDetailPage`/`WorkflowDetail`/`FlowMapPage`/`FlowCanvas` their own chunks |

### Keyboard model (checked, §3)
- The current keyboard path is the **toolbar**: the breadcrumb buttons, the search box (type → the match list is
  reachable, Enter/click selects a state and docks the inspector), the overlay `SegmentedControl` and the pack/run
  `Select`s — all native-focusable shared controls, tab-order correct, inspector Close focusable.
- React Flow's **node-level** keyboard (tab through nodes, Enter to open the inspector, Escape to close, arrow-key
  panning) is React Flow's default and was **not** wired or audited this session, and there is **no list fallback of
  the visible level for screen readers** yet. Both are in the Resume note (a §3 requirement still open). The canvas
  itself passes jest-axe on the rendered map.

### Tests / gates
- `features/testing/flow/` 20: `logic.test.ts` 13 (metadata completeness, distinct outcome icons, plannable sets,
  start roles, route/coverage/run derivation, overlay looks per mode); `FlowCanvas.test.tsx` 4 (real React Flow +
  elkjs in jsdom — overview group cards + open, opened group's state cards + `@start` + dimmed neighbour + select,
  the run overlay's outcome on an edge; jest-axe on each, `fireEvent.click` to avoid d3-zoom's jsdom crash, 30 s
  timeouts); `FlowMapPage.test.tsx` 4 (mocked canvas + MSW — overview + axe, the 409 Re-index banner, inspector on
  select, the Last-run picker).
- Full web suite **1331 passed** (98 files; 1256 at v0.85.0). `tsc` clean, `eslint` 0 errors / 20 warnings
  (baseline). `npm run build` ran; `web/static` committed and verified empty against a fresh build (L-089).

### Decisions / deviations
1. **No ADR deviation.** Scope was cut for the session boundary, not the design.
2. **L-015 finding (lesson candidate):** evicting elkjs/@xyflow needed `WorkflowDetail` and the Business Map lazy
   too, not just `RunDetailPage`. "Make page X lazy to shrink the bundle" must first grep *every* eager importer of
   the heavy library, not trust one named culprit (cf. L-094: reach everything you grep).
2. **Built from `FlowGraph`, not a ported client fold.** Since 57-06 computes the visible slice server-side, the
   product layout reads `FlowGraph.{groups,screens,states,transitions,group_edges}` directly; the mockup's
   `visibleGraph`/`indexModel`/client `coverage` folds are not reproduced.
3. **Edge labels use the target state's name** (single transition) / "N transitions" (merged group edge): the
   `flow-graph` transition DTO carries no human action name, only `action_key`. A name would need a 57-06 addition.
4. **Overlay this increment = None / Regression coverage / Last run.** The **Scenario-route** overlay is deferred:
   it needs an app-wide scenario list source for the picker (none exists in `testingApi` today) plus the plan fetch
   (`routeOverlay` is already written and tested in `derive.ts`, ready to wire).
5. **`fireEvent.click` for node/card clicks in tests** (as the 57-03 mockup test does): `userEvent`'s full pointer
   sequence triggers React Flow's d3-zoom `mousedown`, which reads `event.view.document` (null in jsdom) and throws.

### Lesson candidates
- L-015 finding above (every eager importer, not one named page).
- React Flow + jsdom: click nodes with `fireEvent.click`, never `userEvent.click` (d3-zoom crash); give such tests a
  long per-test timeout (elkjs layout + axe exceed the 5 s default).

### Notes for 57-12 (review/acceptance) and 57-13 (release)
- The §4 probes are **not run** yet (Resume note): the ported geometry probe (1280/1440/1920, light+dark, L-090) and
  the large-graph layout-time probe on a store copy (D38: own free port via `lsof`, never 8790; `sqlite3 .backup`,
  L-125). 57-12's acceptance should include them.
- Live acceptance needs a real recorded application's graph (the QA env), not covered by the jsdom tests.

## 6. Resume note (for a fresh genesis-dev session)

**Done:** §1 Flow map read/inspect/overlay surface + the L-015 lazy split, green and committed (2 commits on genesis
over base `71d020df`). Start a fresh session; load `genesis-ctx pack 57-11` and read this As built.

**Next, in rough priority order:**
1. **Inspector proposal actions + Add to regression (the interactive core of §1).**
   - *Record from here* (inspector + unbound cases + the bind gate): a Genesis confirm dialog → `startRecording({role,
     intent, from_state})` (57-08); handle the 409 (apwt < 0.4.0). Add to `Inspector.tsx`.
   - *Merge / Split / Deprecate*: Genesis confirm dialogs that POST `graphProposal({kind, …})` (57-07 §5); each
     "creates a proposal", nothing edits files (D13). Show the proposal in the Library's Proposals panel.
   - *Add to regression* (D43 option a / D45): on a state → pick the end state, add **via** states in order →
     `proposeFlow({end_state, via})`; render the proposed route on the map with per-step **alternatives** (splice on
     `replaces`), the role path plainly ("Officer only"), a 400 names the failing leg; then `addFlow(packId, …)` or
     create a pack. The role path and alternatives shapes are in `types/testing.ts` (`FlowProposal`, `FlowAlternative`).
2. **Scenario-route overlay:** wire the already-tested `routeOverlay` in `derive.ts`; needs an app-wide scenario
   picker source (add a 57-06 list or reuse the regression suite's `scenarios`), then `scenarioPlan(id)`.
3. **§2 pages (each its own commit; patterns approved in 57-03, probe per L-090):**
   - **Scenario Plan panel** (`TestScenarioPage`): `scenarioPlan` — "up to N requests" (D36), instances/values/
     fixtures/route strips, unbound with *Record from <nearest state>*, not-plannable, legacy, the fixture table, the
     D33 mutating-on-fixture warning; *Show on Flow map*.
   - **Case page** (`TestCasePage`): binding (bound/unbound/legacy), editable `target_screen` (D11), effect `Select`,
     route values, the Regression switch + eligibility line (D9), the navigation-case note (must end on its own
     state's screen).
   - **Regression page** (`RegressionView`): packs as full strips (D43/D44 — no mockup, build from 57-03 patterns and
     list the choices in As built), coverage as information, request cost (one/flow), ride-along + ineligible marked,
     Run pack, create/rename/retire pack, remove/reorder flows, a broken/stale flow's reason, the schedule link
     (`/schedules/new?target=regression_pack&app=&pack=`), the Phase 51 suite in the side card.
   - **Schedules wizard** (`ScheduleWizardPage`): add a pack picker for `target=regression_pack` (57-14 §10.14).
   - **Capture review** (`ProposalsReview.tsx`): screen/state proposals with assertion labels (D40), graph captures
     (`GraphProposal`), per-flag `detail` + resolutions (the §7.11 table incl. `unsettled_mark`), Accept off while any
     flag is open, `kb_stubs_missing` warnings, the `flag_open` 409 refetch (`row_version` moved).
   - **Workbench Verification** (`workbench/VerificationSection.tsx`): bind rows, the stored `refused` reason
     (R2-m1: `refused?: string` on the result type, one line under the Result badge, a vitest + axe), *Record from the
     nearest known state* on unbound cases.
   - **Results everywhere:** the six outcomes with their cause per route step (Verification, execution run detail,
     scenario last result). `OutcomeBadge` + `CAUSE_LABEL` are ready in `flow/meta.ts`.
   - **Home card (D42/D43)** — the one backend bit: `api/applications` / `app_signals.regression` picks the newest
     `regression_pack` run else the suite and adds `source: "pack"|"suite"` (get = list, L-039; keep the fixed query
     count, 56-05 §4); `AppCard` labels "Regression pack"/"Regression suite"; update the type + a real-response fixture
     (L-011) + the test. (Backend pytest + ruff apply here.)
4. **§3 keyboard model + list fallback:** wire React Flow node focus (tab/Enter/Escape/arrows) OR document the chosen
   model, and add a screen-reader list of the visible level. Keep jest-axe on every new/changed view.
5. **§4 probes:** port `scripts/probes/phase57-mockups.mjs` to the product page (1280/1440/1920, light+dark, L-090);
   a large-graph layout-time probe on a `sqlite3 .backup` copy on your own free port (D38; never 8790, L-125); if
   layout > ~1 s move it off the main thread or cut the level, and say which.
6. **Review:** spawn `genesis-review` with sub-spec 57-11 and base `71d020df`; fix to SHIP.

**Open problems / gotchas:**
- `flow-graph` transitions carry no action name (only `action_key`) — edge labels use the target state name; a name
  needs a 57-06 addition if the user wants it.
- React Flow + jsdom: use `fireEvent.click` on nodes, long per-test timeouts (see the test files).
- Keep `*-subtle` tokens only (no opacity-on-var, L-123) and shared/ui only (ADR-093, no `Button asChild` incl. Radix
  triggers, L-069) — the committed code follows this; hold the line in the proposal dialogs.

*(Original §5 placeholder preserved below for reference.)*

### (original placeholder)
*(genesis-dev fills: commits, routes, components, the verdict as applied, chunk sizes before/after, the keyboard model,
layout-time numbers, decisions, notes for 57-12's probes.)*

## Context manifest

```toml
areas    = ["web-shell", "browser-testing", "web-runs"]
adrs     = ["ADR-027", "ADR-049", "ADR-055", "ADR-071", "ADR-093"]
lessons  = ["L-011", "L-014", "L-015", "L-034", "L-067", "L-069", "L-089", "L-090", "L-122", "L-123"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-03-mockups.md", "tracker:specs/phase-57-test-flow-model/57-06-http-api.md"]
code     = ["genesis/web/src/features/testing/**", "genesis/web/src/features/test-design/**", "genesis/web/src/features/workbench/Verification*.tsx", "genesis/web/src/features/applications/**", "genesis/web/src/app/router.tsx", "genesis/web/src/types/testing.ts", "genesis/web/src/lib/api/testing.ts", "genesis/genesis/api/applications.py"]
upstream = ["57-03", "57-06", "57-07", "57-08", "57-09", "57-10", "57-14"]
```
