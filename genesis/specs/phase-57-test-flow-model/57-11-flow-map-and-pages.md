# 57-11 — The Flow map and the page changes (web)

> **Status:** SPEC-DRAFTED 2026-12-02; 57-03 verdict folded in 2026-12-03 (D31–D36). Repo: genesis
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
