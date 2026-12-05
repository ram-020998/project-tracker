# 57-10 — The regression walk and ride-along cases

> **Status:** BUILT 2026-12-04 (genesis `ff1d5a3d`, `edf15942`, `8c5d6fe7`; review SHIP); §4 proof open (57-12).
> Drafted 2026-12-02. Repo: genesis (`genesis/testexec/**` walk planner, `kb/` regression marks,
> schedules wiring). Parent: `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-09.

## 1. The walk (D8, D18)

- A **walk** is an application-level run: a practical, low-cost set of executable routes that covers every eligible
  state and transition of the graph (accepted/verified, no blocking issue, not deprecated). No promised minimum.
- Planner (program code, deterministic): repeatedly take an uncovered transition; build the cheapest route from a role
  start state through it (57-08 §2 step 4); extend the route greedily with further uncovered transitions reachable
  without backtracking; each route is one execution instance (fresh data). Role changes follow D22.
- Each checkpoint checks fingerprint + assertions; a broken transition Blocks the rest of its route only.
- **Coverage** reported per walk: states covered/total, transitions covered/total; uncovered items listed with the
  reason (unreachable, broken, excluded). Conditional coverage is not measured (D18, D26).

## 2. Ride-along cases (D9, D19)

- **Inputs from 57-08 As built (§8.2–§8.4, §8.11):** reuse `planner` (Dijkstra over (state, role), `HANDOFF_COST`),
  `routed` (`RouteRun`, the per-attempt step documents), `graph_adapter.record_evidence` with `source='walk'` and the
  result columns (`instance_key`, `step_index`, `step_kind`, `transition_key`, `outcome`, `cause`); add `walk` to the
  execution kinds; the post-run floor rule (§8.4) applies unchanged.
- **Inputs from 57-06 As built (§4.8, §4.9):** replace the walk 501s and add the execution kind `walk`
  (`RUN_KINDS`/`WALK_EXECUTION_KINDS` in `api/testflow.py` already classify it); replace the `not-on-walk` proxy in
  `TestDesignStore._case_flow` with "on a planned route"; add any new reason to `ELIGIBILITY_REASONS` (backend, web,
  `outcomes.json`); type `WalkPlan.routes`.
- `PUT /test-cases/{id}/regression-mark` (57-06) sets `kb_test_cases.regression_marked` (m0031, default 0); the
  case's `binding.effect` (57-05 index) decides ride-along; walk arrivals are reported with
  `record_arrival(source='walk', …)`.
- **Eligible** when all hold: the case is bound; its `effect` is `read-only` or `navigation`; its state lies on a route
  the walk takes; it sets no `data` overrides and needs no fixture (it uses the route's recorded defaults); it has no
  `depends_on`. Eligibility is computed on marking and on every re-index, and shown with its reason (57-06).
- In the walk, an eligible case runs at its state's checkpoint. Its assertion failure is reported against the case
  (cause `assertion`) and the route continues; an infrastructure failure, or a fingerprint mismatch after the case
  (cause `state_corruption`), stops the route and Blocks what follows.
- A marked but ineligible case does not run in the walk and is listed with its reason.

## 3. Beside the Phase 51 regression suite (D12)

- The existing regression suite (`kb_regression_items` over feature scenarios) keeps running through the legacy adapter
  (57-08 §4); the regression page shows both (57-11).
- Schedules (ADR-087 amendment): a user schedule may target an application's walk (`kind: regression_walk`) beside a
  regression suite; system schedules unchanged. The schedule row holds everything the loop decides from (L-124).

## 4. Proof (review proof 4, D25)

Acceptance: on the QA graph from 57-08 §6 plus one more branch, a walk covers 100 % of eligible transitions, runs one
read-only marked case along the way without an extra request, lists a mutating marked case as ineligible, and shows a
deliberately broken transition Blocking only its own route.

## 5. Tests and gates

Walk planner (coverage, determinism, role changes, unreachable items); eligibility table (each rule on/off); a
ride-along assertion failure continues, a state corruption stops; schedule targeting; `pytest`, `ruff`.

## 6. As built

*(genesis-dev, 2026-12-04. Base: genesis `master` `7a2f9578`. No version bump, tag or push: the release is 57-13.
No schema change (m0031 untouched), so no DB check was needed; the fleet (main :8760, userb :8761) was not restarted
(D38). The §4 proof on QA is deferred to 57-12 by the user's decision; its steps are in §6.8.)*
**Status: built, review SHIP (`reviews/57-10-review.md`); §4 proof open (57-12); review m1 settled by D41, fixed in
§6.13 (review SHIP round 2, `reviews/57-10-d41-review.md`), two questions open for the user (§6.13).**

### 6.1 Commits (genesis `master`, local, not pushed)

| Commit | What |
|---|---|
| `ff1d5a3d` | The walk planner, ride-along, walk executions, the walk routes, the `regression_walk` schedule target, web types/fixtures/labels, tests |
| `edf15942` | `web/static` rebuilt for `ff1d5a3d` (71 files). Checked with `git show --stat` after the build had exited; the reviewer's fresh build was identical |
| `8c5d6fe7` | Review n1: two web comments no longer promise 501s. A fresh build left `web/static` unchanged |

project-tracker: the local commit with this As built and `reviews/57-10-review.md`.

### 6.2 The walk algorithm as built (`genesis/testexec/planner.py`, pure, no DB)

- **The graph** is the scenario planner's: `read_plan_graph(db, app)` (moved out of `RouteService.graph`, now one
  reader for the scenario planner, the walk and the case DTO) → `PlanGraph`; `_Graph` = Dijkstra over (state, role), a
  transition costs 1, a hand-off `HANDOFF_COST` = 2 and continues at the new role's `@start` (D22). Roles = the app's
  test users ∪ the transitions' roles (or one role-less node).
- **Eligible** = `usable_transitions(graph)` (factored out of `_Graph`): a plannable lifecycle (accepted, verified),
  no blocking issue, both ends usable (not deprecated, plannable, unblocked). Eligible states = `state_problem` None.
- **`walk(graph)`**, deterministic:
  1. Take the uncovered eligible transition cheapest to reach from any role's start (base distance, then the edge
     order: a setup before an action, then the key). Route there along the base Dijkstra path, then take it.
  2. Extend greedily **from where the route is**: Dijkstra from the route's current node over the graph minus this
     route's own transitions and minus hand-offs to a role the route already used; take the nearest uncovered
     transition (distance, edge order, node order). Repeat until none is reachable.
  3. The route is one execution instance `WALK.<n>` (fresh data, D17). Back to 1 until no uncovered eligible
     transition is reachable.
  - Terminates: every step covers at least one new transition. No promised minimum (D18).
  - "No backtracking" as built: never re-take a transition already on the route, never hand back to a role already on
    it (a return to a start state of a used role was read as a reset = a new instance, D17). Review m1 disputes the
    second half (§6.9).
- **`Walk.slot(state, role)`**: the first checkpoint, in route order, that arrives on `state` as `role` (a case with
  no role matches any; a role-less graph matches every role). The one reader of "on a planned route" (L-109).
- **`walk_plan(walk, cases)`** (`GET …/regression/walk-plan`, plus `schedule` added by the route):
  - `routes`: `{key: WALK.<n>, data_key, role_path, route, cases, fixtures: [], creates_data: true, values: {}, floor,
    steps, covers: {transitions, states}}`; steps are the scenario planner's transition steps (`_transition_step`,
    factored out of `_plan_dict`; scenario plans unchanged) with the recorded input defaults, and after a transition
    the ride-along case steps `{kind: case, key, case_id, label, role, at, effect, ride_along: true, lifecycles}`.
  - `route_count`, `request_cost` (= routes: each creates data, an upper bound like a scenario plan's, D36).
  - `coverage`: `{states, transitions}: {covered, total}` over the eligible elements only.
  - `uncovered`: every state and transition not on a route, `{kind, key, reason, detail}`, reason in
    `UNCOVERED_REASONS` = `unreachable` (eligible, no route reaches it) · `broken` · `stale` (its or an end's lifecycle)
    · `excluded` (deprecated, a blocking issue, not accepted).
  - `ride_along`: `{case_id, case_key, state, route, step_index}` in route order; `ineligible_marked`: `{case_id,
    case_key, reason}`.
  - At one checkpoint, read-only cases run before navigation cases, then by key. A case rides once, at its first slot.
- On the fixture workspace: 2 routes (`[setup:DS-000001, action:ACT-000003]` with the ride-along case at step 1;
  `[ACT-000001, ACT-000002, ACT-000004, ACT-000005]`), states 5/5, transitions 6/6 (`walk-plan.json`). **Coverage
  numbers on QA: not measured (§4 deferred).**

### 6.3 The eligibility table as built (`kb/flow_model.ride_along_eligibility`, read by `TestDesignStore._case_flow`)

Checked in this order; the first that fails is the reason. No new reason was needed.

| # | Rule | Reason when it fails |
|---|---|---|
| 1 | the case is not retired | `retired` |
| 2 | its current script declares `at` (bound) | `unbound` (no script) · `legacy` (a script without `at`) |
| 3 | `effect` is not `mutating` | `effect-mutating` |
| 4 | `effect` is `read-only` or `navigation` | `effect-unknown` |
| 5 | no `data` entry (also none equal to its default: a ride-along runs on the route's defaults, D9) | `route-values` |
| 6 | no `fixtures` | `fixture` |
| 7 | no `depends_on` | `depends-on` |
| 8 | the binding has no blocking issue **and** `Walk.slot(at, role)` is not None | `not-on-walk` |

- Rule 8 replaces the 57-06 proxy ("the state and screen are plannable"): `_case_flow` first evaluates rules 1–7 with
  `on_walk=True`; only for an app with a case that passes them does it plan the walk (`_walk` → lazy import of
  `testexec.planner.walk` + `route_service.read_plan_graph`), once per app per read. A walk that cannot be planned is
  logged and reads `not-on-walk` (a case read never fails). `case_flow(ids, walks={app: walk})` lets a caller pass
  its own walk: `RouteService.walk_plan` does, so the placement and the eligibility read one walk. The query that read
  graph issues is gone (the walk carries `blocked`).
- Test where the two readings differ: `test_on_the_walk_means_on_a_planned_route_not_merely_plannable` (a plannable
  state no route reaches reads `not-on-walk`; mutation-checked against the old proxy).

### 6.4 Ride-along and walk executions as built

- **`RouteRun` (`routed.SUPPORT_TS`)**: a ride-along case step carries `ride: true` and `after` (its state's screen,
  `checks: {}`: the fingerprint only, D9). After the case body, `waitForScreen` must still find that screen.
  - An assertion failure (any body error that is not infrastructure; an `expect()` error with `matcherResult` always
    is one) is the case's own (cause `assertion`); the screen is still checked; the route goes on.
  - Infrastructure (`Target page, context or browser has been closed`, `browser has disconnected`, `net::ERR_`,
    `ECONNREFUSED`, `ECONNRESET`, `socket hang up`, `Navigation failed`): cause `infrastructure`, no after-check, the
    route stops.
  - A screen that no longer matches after the case: cause `state_corruption` (with the assertion message first when
    both happened), the route stops; every later step is Blocked (`prerequisite`), naming the case.
  - The after-check records no arrival (the case moved the page; it says nothing about the screen).
  - Scenario case steps are unchanged (golden `instance.spec.ts` unchanged; `_routed.ts` regenerated).
- **Instance keys** `^(?:TS-\d+|WALK)\.\d+$` (`_INSTANCE_RE`), so `WALK.<n>` names a project, a tag and a file.
- **Execution kind `walk`** (`VALID_EXECUTION_KINDS`). `TestExecutionService.start_walk(app, trigger=, username=)`:
  workspace exists → `orchestrate_walk` (plans the walk; `FlowIndexUnavailable` → `ExecutionError`) → no route →
  `ExecutionError` with the uncovered details as `problems` → readiness for the routes' roles + the 0.4.0 apwt gate
  (`ExecutionNotReady`) → a queued execution with `selection.walk = {routes, coverage}` → `pump`. Returns the
  execution plus `coverage`, `uncovered`, `ride_along`, `ineligible_marked`.
- **Launch**: `_launch` takes `orchestrate_walk` for a walk, else `orchestrate`; both return one shape, so the rest
  (regenerated legacy specs committed, the run's checkout, `prepare_checkout` writing the routed specs into the run
  only, D30, `plan.json`, `set_running`) is the routed run's. The walk is planned again at launch from HEAD; the plan
  stored on the execution is the one that ran. `GLOBAL_TIMEOUT_S["walk"]` = 7200. The grep builder is one helper,
  `_route_grep`.
- **Finalizer**: `_graph_rows` records evidence with `source='walk'` (data key `walk:<TE>:<route>`), reads the
  lifecycles, applies the post-run floor (57-08 §8.4, unchanged), then `walk_route_rows`: per route one **route row**
  (`scenario_id` NULL, `scenario_key` = `instance_key` = the route key, the worst status of its steps) before its step
  rows. So `finalizer.outcome` counts routes (`totals.scenarios` = routes), and a failed ride-along case fails its
  route row and the execution. `_existing` keeps scenario-less rows and still checks their cases.
- **Store**: `ExecutionStore._result_row` accepts `scenario_id` None only with `scenario_key == instance_key`
  matching `WALK.\d+`; `finish` refuses such a row for an execution that is not a walk (in the transaction, so nothing
  is written).
- **Reads**: `detail` titles a route row "Walk route WALK.<n>"; `_summary.scenario_count` = routes for a walk;
  `GET …/runs?kind=walk` returns walks; `runs/{key}/steps` lists their steps keyed by `WALK.<n>`.
- **Routes**: `GET …/regression/walk-plan` (index read; 409/503 like every flow read; plus `schedule` = the walk's
  schedule pointer) and `POST …/regression/walk/run` (index read; 409 `{detail, problems}` not ready, 400 `{detail,
  problems}` no route). `api/testing.not_implemented_yet` is gone: no 501 is left.

### 6.5 Schedules wiring (ADR-087 amendment; L-124)

- **Target** `{type: "regression_walk", app_uuid}` (`schedule_store.TARGET_TYPES`; `APP_TEST_TARGETS` =
  `regression`, `regression_walk`). `validate_target` shapes it like `regression`.
- **One per app per target type** (D40): `_one_regression_per_app` checks the target's own type inside the write's
  `BEGIN IMMEDIATE` (L-091), so an app has at most one suite schedule and one walk schedule; a second or a Duplicate is
  409 naming the existing one ("…already has a regression walk schedule…").
- **Handler** `schedule_targets._regression_walk` (off the loop, L-026): skipped when test execution is not wired, the
  app is not tracked, or a `walk` execution of the app is queued or running; `start_walk(app, trigger={source:
  schedule, schedule_id, slot})`; `ExecutionNotReady` → skipped ("tests cannot run yet: …"); `ExecutionError` (no
  route) → failed; else `Started(execution_key)`, which the engine follows to the execution's terminal status. The
  engine's execution-status rule applies unchanged: a walk whose tests failed or were blocked is `failed` but does not
  count toward auto-pause; error or cancelled counts.
- **What the loop decides from (L-124)**: the row's target (`app_uuid`) and durable tables only (the executions table
  by status and kind, the flow index at fire time). No in-memory state.
- **Routes**: `schedule_routes` names a walk target's app (`app_name`) and checks the app is tracked (422
  `target.app_uuid`). `regression_pointer(store, app, target_type="regression_walk")` gives the walk's schedule on the
  walk plan.
- **Web**: the wizard offers "Regression walk" (icon `Route`), auto-names "Regression walk: <app>", marks an app as
  taken only by another walk schedule; the detail page, `targetLabel`, `matchesSearch` and `resultHref` (a slot opens
  its `TE-` execution) learn the target. Fixture `schedules/schedule-regression-walk.json` (a real response).

### 6.6 The consumer list (L-094)

| Side | Consumer | Now |
|---|---|---|
| Writer | `TestExecutionService.start_walk` · `_launch` (walk branch) · `finalizer._graph_rows` → `walk_route_rows` → `ExecutionStore.finish` · `graph_adapter.record_evidence(source='walk')` | write walks, their route rows and `walk` evidence |
| Backend, updated | `VALID_EXECUTION_KINDS` · `GLOBAL_TIMEOUT_S` · `execution_service.detail` (route titles) and `_summary` (route count) · `_routed_problems` (wording) · `finalizer._existing` · `ExecutionStore._result_row`/`finish` · `api/testflow` walk routes, `RUN_KINDS`/`_RUN_TITLES` (already classified `walk`) · `TestDesignStore._case_flow`/`case_flow` (on the walk) · `RouteService.walk_plan`/`_marked` · schedule store/handler/routes/scheduler docstring · `regression_pointer` | learn the walk |
| Backend, unchanged and right for walks | `ExecutionStore.results`/`step_outcomes` (parents keyed by `scenario_key`, so a step's parent is its route row) · `case_history` and the case `last_result` (a walk's ride-along row counts) · `scheduler._EXECUTION_OUTCOME` (keyed by execution status) · `schedule_routes` history credits (the execution's run) · `finalizer._promote_actions` (no plan scenarios, no setup projects: proves nothing) · `_automation` (a ride-along case that ran → automated) · `prunable` (walks share the app's newest-20 file retention) · the `test-execution` workflow (reads `projects`/`grep`; ignores `route:` projects) | — |
| Backend, opt-out (the Phase 51 suite, D12; 57-11 decides the page) | `RegressionService.latest`/`trend`/`summary` (`kind='regression'`) · `api/applications` regression field / Home badge (`app_signals`) · `services/testimpact` (suite kind) · `verification_service`, `api/workbench` (`kind='verification'`) | unchanged |
| Web, updated | `types/testing.ts` (`ExecutionKind` + `walk`, `RunListItem.execution_kind`, `ScenarioResult.scenario_id: number \| null`, `ScenarioPlanStep.ride_along`, `UNCOVERED_REASONS`, `WalkRoute`, `WalkPlan`, `WalkRunResult`; `NotImplementedBody` removed) · `lib/api/testing.ts` (`runWalk` typed) · `ExecutionPage` (rows keyed by `scenario_key`) · `ExecutionsView` (`KIND_LABEL: Record<ExecutionKind, …>`, the kind filter) · `types/schedules.ts`, `features/schedules/{wizard-model, logic, ScheduleWizardPage, ScheduleDetailPage}` · `phase57-contract.ts` (`walk-plan`, `uncovered_reasons`) · `phase54-contract.test.ts` (the walk schedule) · `outcomes.json` (`uncovered_reasons`) | typed and shown |
| Web, not yet a consumer | the Regression page, the Flow map's *Last run* picker over walks, `walkPlan`/`runWalk` callers | 57-11 |
| Event kinds | none added (L-005) | — |

### 6.7 Tests and gates

- **New:** `test_testexec_planner.py` +7 (coverage, role hand-off, no re-take in a cycle, uncovered reasons, ride-along
  placement and order, determinism, the floor); `test_testexec_routed.py` +4 (real node: an assertion continues, a
  screen left is state corruption, infrastructure stops, the walk spec's after-check); `test_testexec_orchestrator.py`
  +2 (a walk end to end through the real `RunManager._finalize`: routed specs in the checkout only, projects and grep,
  a ride-along assertion failure that goes on, a broken transition Blocking only its own route, `walk` evidence once,
  the case's last result, detail and list; the 0.4.0 gate and "no route"); `test_flow_api.py` +2 and one table row
  (the walk plan and its fixture, the schedule pointer, the walk run's 409, on-the-walk vs plannable); `test_scheduler.py`
  +2 (the walk handler through real ticks; one walk schedule per app beside the suite's); `test_schedules_api.py` (the
  walk target, its fixture, 409, 422); `test_testexec_store.py` +1 (scenario-less rows only for a walk); web
  `schedules.test.tsx` +2.
- **Changed:** the 501 assertions became real walk responses; the eligibility table's parameter `state_plannable` →
  `on_walk`; `_routed.ts` golden regenerated.
- **Mutation checks** (each test failed, then restored): removing the no-backtracking filter; restoring the old
  plannable-state proxy in `_case_flow`; making ride-along failures never stop the route.
- **Gates:** genesis `pytest -q` at `ff1d5a3d`: **2737 passed, 4 skipped** (base 2719 + 4 at `7a2f9578`), then the
  store test (+1); `ruff check genesis` clean. Web: typecheck clean, lint 0 errors / 20 warnings (baseline), vitest
  **95 files / 1304** (1302 before); build committed. The reviewer re-ran all of them at `edf15942` (pytest 2737 / 4 /
  1 deselected, the known `test_server_readiness_probe` hang) and checked the walk against an independent reachability
  search on 58 random two-role graphs (equal) and its speed (0.09 s at 300 states / 800 transitions).
- Not run: CI (L-112 applies at 57-13); any live check (§4, deferred).

### 6.8 The §4 proof — deferred to 57-12 (exact steps)

On QA only, as the app's test users (ADR-082); the fleet untouched (D38). Run it after 57-08 §8.9 steps 1–3 (they make
the store copy, the proof-only playwright-appian 0.4.0 and the recorded branching flow), on the same copy and port.

1. **Store copy and own port** — as 57-08 §8.9 step 1 (`~/.genesis-57-08`, `sqlite3 … ".backup …"`, `genesis serve
   --port 8792`; check the port is free with `lsof -nP -iTCP:8792 -sTCP:LISTEN`). Install genesis-workflows `master`'s
   `test-execution` and `action-capture` on :8792.
2. **apwt 0.4.0 in the workspace copy** — 57-08 §8.9 step 2 (never commit the tarball to genesis).
3. **The graph: 57-08 §6's branching flow plus one more branch.** Record (headed, 57-07): create an evaluation → fill
   it (mark *filled*) → Submit (mark *submitted*); from *filled*, Record from here → Cancel (mark *cancelled*); then
   **one more branch after Submit** that will have a step after it: from *submitted*, Record from here → open the
   record's Audit view (mark *audit*). Apply each capture. Check `GET
   http://127.0.0.1:8792/api/applications/<app>/testing/flow-graph`: the four transitions and their states.
4. **Two marked cases.** In the workspace copy, commit:
   - a **read-only** case at the *filled* state with no `data`, no `fixtures`, no `depends_on` (e.g. "the Title field
     shows the typed title"), and mark it: `curl -s -X PUT http://127.0.0.1:8792/api/test-cases/<id>/regression-mark
     -H 'content-type: application/json' -d '{"marked": true}'` → `eligibility` = `{eligible: true, state: …filled}`;
   - a **mutating** case at *submitted* (e.g. "Withdraw"), marked → `eligibility.reason` = `effect-mutating`.
5. **The plan.** `curl -s http://127.0.0.1:8792/api/applications/<app>/testing/regression/walk-plan`. Expect
   `coverage.transitions.covered == total` (100 % of eligible transitions) and `states.covered == total`; `uncovered`
   empty (or only excluded/broken elements, each with a reason); `ride_along` = the read-only case on the route that
   passes *filled*; `ineligible_marked` = the mutating case with `effect-mutating`. **Note `request_cost`, then unmark
   the read-only case and read the plan again: `request_cost` and `route_count` are the same** (riding along costs no
   request, D9). Mark it again.
6. **Run the walk.** `curl -s -X POST http://127.0.0.1:8792/api/applications/<app>/testing/regression/walk/run` (Run
   is the approval, ADR-082). Wait for the execution (`GET …/testing/executions/<TE-key>`) to end. Expect every route
   step passed or Unverified (accepted elements, D21), the read-only case's step passed on its route, the mutating case
   not run. Read `GET …/testing/runs?kind=walk` and `GET …/testing/runs/<TE-key>/steps`.
7. **Break one transition on the copy only.** Make the Submit transition's checkpoint fail without touching Appian:
   in the workspace copy, edit `screens/<submitted screen>.ts`'s fingerprint (e.g. add a heading the page does not
   have), commit. Run the walk again (step 6). Expect: on the route through Submit, the Submit step **failed** (cause
   `state_corruption`) and the *audit* step after it **Blocked** (cause `prerequisite`); every other route (Cancel)
   **passed** unchanged. Revert the edit and commit.
8. **Evidence and clean-up** — keep the execution keys, the walk-plan JSON and the report paths; scrub the report
   folders (L-105; the runner scrubs `data/routed`); after the last run `ps -A -ww | grep -c ms-playwright` shows no
   browser left (L-104, L-107); stop :8792; delete `~/.genesis-57-08` when done (it holds a copy of the secrets).

### 6.9 Decisions and deviations

- **No ADR deviation.** Program-only (ADR-081), QA only as test users with Run as the approval (ADR-082), no agent,
  lifecycle moves only through the existing evidence path (ADR-050), one schedule model (ADR-087; its amendment text
  is genesis-docs' at write-back).
1. **"On a planned route" = `Walk.slot(state, role)`**, read by both the case DTO and the walk (L-109). The kb layer
  imports `testexec.planner`/`route_service` lazily inside `TestDesignStore._walk` (pure code; a module-level import
  would cycle). The reviewer measured the cost as small.
2. **Any `data` entry reads `route-values`**, also one equal to its default (the scenario planner treats that as no
  override for grouping). A ride-along runs on the route's recorded defaults; a case that declares route values is not
  a ride-along.
3. **No backtracking**: an extension never re-takes its own transitions and never hands back to a role already on the
  route. **Review m1 (open, for the user):** the reviewer reads a hand-back (officer → approver → officer) as D22's
  session boundary, not a D17 reset, and shows it saves a route (a request) on a submit → approve → see-result flow,
  where the officer's later view may also need the approved data. Against it: D17's "a branch never reuses another
  branch's instance" (a hand-back lets one route walk into another branch of the first role). Either way the change is
  one clause (`seen_roles` in `walk`) plus the `…_never_back` test. Left as built; to settle in 57-12.
  **Settled by D41 (user, 2026-12-04) and fixed: §6.13.**
4. **Uncovered reasons** are four (`stale` split from `broken`); totals count eligible elements only, so an eligible
  but unreachable element lowers coverage below 100 %.
5. **Ride-along runtime**: read-only before navigation at one checkpoint; the after-check is the fingerprint only;
  `expect()` errors are always assertions; infrastructure is a fixed message list; no arrival from the after-check.
  A **navigation** case must end on its own state's screen, or it always reads `state_corruption` (nothing says so at
  marking time yet; 57-11).
6. **Walk rows have no scenario** (`scenario_key` = route key) and one route row per route. A failed ride-along case
  fails its route row, so its Playwright test fails and the D14 retry (`retries: 1`) runs the whole route again: a
  deterministic broken rule costs one more route of data per walk (as a failing scenario case has since 57-08).
7. **The walk's schedule pointer** is on the walk plan, not on `GET …/regression` (the suite's view, unchanged).
8. **`not_implemented_yet`, `NotImplementedBody` and `error-not-implemented.json` removed**: no 501 is left.
9. **A scenario-less result row is refused outside a walk** in the store's own transaction (L-131), not only by the
  finalizer.

### 6.10 Lesson candidates

1. **When a proxy predicate is replaced by the real computation, write the test where the two disagree** (a plannable
   state no route reaches), and mutation-check it against the proxy: every older test passed with either.
2. **A derived rule shown in one place and acted on in another needs one function both call, and a way to hand the
   computed value from one to the other** (`case_flow(walks=…)`), or the page and the run can disagree within one
   request (L-109).
3. **L-089 recurrence: an edit and its verifying run in one message raced twice in this session** (a vitest run and a
   pytest run each saw the file before or after the edit by chance). One step per message, re-run alone.
4. **Regenerating golden fixtures with the write flag rewrites every recorded fixture's timestamps and ids**: restore
   the files whose only change is those values, so the diff shows only the new contract.

### 6.11 Notes for 57-11..57-13

- **57-11 (pages):**
  - The Regression page reads `walkPlan` (routes as full strips from `steps`, `covers` for what each route adds,
    `coverage` meters, `uncovered` with `UNCOVERED_REASONS`, `ride_along`, `ineligible_marked`, `schedule` → the walk's
    schedule link or "New schedule" with `?target=regression_walk&app=<uuid>`) and *Run walk* → `runWalk` (409
    `{detail, problems}` not ready; 400 `{detail, problems}` no route). The Phase 51 suite stays in its side card
    (`GET …/regression`, unchanged).
  - The *Last run* picker: `runs?kind=walk` and `runs/{key}/steps` (instance keys `WALK.<n>`; a route row has
    `case_key` null and no `step_kind`, so it is not in `steps`).
  - Home's regression badge and `RegressionService.summary` read the suite only; decide whether a walk shows there.
  - Show at marking time that a navigation case must end on its own state's screen (§6.9 item 5).
- **57-12 (acceptance):** run §6.8 (A9 / review proof 4); settle review m1 (§6.9 item 3) with the user; note the
  retry cost (§6.9 item 6).
- **57-13 (release):** genesis-docs writes the ADR-087 amendment (`regression_walk` target, one per app per type) and
  ADR-096's walk clause; vendor playwright-appian 0.4.0 (walks need `waitForScreen`); one CI-image run (L-112).

### 6.12 Code-map changes (bible/03, for genesis-docs)

- `testexec/planner.py`: + `usable_transitions`, `_transition_step`, `Walk` (`slot`), `walk`, `walk_plan`,
  `WALK_KEY`, `UNCOVERED_REASONS`, `RIDE_ALONG_ORDER`.
- `testexec/route_service.py`: + `read_plan_graph` (module level; `RouteService.graph` delegates), `as_routed_plan`,
  `RouteService.walk_plan`, `_marked`.
- `testexec/routed.py`: `_INSTANCE_RE` takes `WALK.<n>`; ride-along `ride`/`after` in `instance_spec_ts` and
  `SUPPORT_TS` (`isInfrastructure`, `RouteRun.after`).
- `testexec/graph_adapter.py`: `record_evidence(source=)`, `data_key_of(source=)`, `graph_rows` with a scenario-less
  plan, + `walk_route_rows`.
- `testexec/execution_service.py`: + `start_walk`, `orchestrate_walk`, `_route_grep`; `_launch` walk branch.
- `testexec/finalizer.py`: walk branch in `_graph_rows`; `_existing` keeps scenario-less rows.
- `kb/testexec_store.py`: `VALID_EXECUTION_KINDS` + `walk`, `WALK_EXECUTION_KIND`; scenario-less walk rows.
- `kb/testdesign.py`: `_case_flow` instance method with `walks=`, + `_walk`; `case_flow(walks=)`.
- `kb/flow_model.py`: `ride_along_eligibility(on_walk=)`.
- `api/testflow.py`: the walk-plan and walk-run routes; `api/testing.py`: `not_implemented_yet` removed.
- `runtime/schedule_store.py`: `regression_walk`, `APP_TEST_TARGETS`, `regression_for(target_type=)`;
  `runtime/schedule_targets.py`: `_regression_walk`; `testexec/regression_service.regression_pointer(target_type=)`.
- Web: `types/testing.ts` (`WalkRoute`, `WalkPlan`, `WalkRunResult`, `UNCOVERED_REASONS`), `types/schedules.ts`,
  `features/schedules/*` (the walk target), `features/testing/{ExecutionsView, ExecutionPage}`; fixtures
  `testing/walk-plan.json`, `schedules/schedule-regression-walk.json`; `testing/error-not-implemented.json` removed.

### 6.13 D41 fix (follow-up, genesis-dev, 2026-12-04/05)

*(Base: genesis `8c5d6fe7`. No version bump, tag or push; fleet untouched (D38). Code review only; the live proof
stays 57-12's §6.8.)*

**Commits (genesis `master`, local):**

| Commit | What |
|---|---|
| `b572ddce` | `planner.walk` drops the `seen_roles` clause: an extension may hand back to a role already on the route. It still never re-takes a transition on the route, and a hand-off still costs `HANDOFF_COST` and lands at the role's start state (D22). Adds the no-idle-session rule (below) |
| `844fb980` | Review round 1 M1/m2: the no-idle-session rule kept, its limit pinned in a test, the comments corrected; a walk's `request_cost` described as one per route, not an upper bound (planner, `web/src/types/testing.ts`) |
| `51db7566` | Review round 2 R2-m1/R2-m2: comment wording (a branch-isolation breach, not a "reset"; not covered by D41) and a second known-limit test |

project-tracker: this section, the umbrella's 57-10 row, `reviews/57-10-d41-review.md` (rounds 1–2),
`backlog/phase-57-follow-ups.md` §6.

**The rule as built** (`planner.walk`, the extension's allowed edges): a transition already on the route is excluded;
a hand-off is allowed to any other role, also back to one already used, **except from a role's start state**. A
hand-off always lands on `(@start, role)`, and no transition ends at `@start` (the reader and validation refuse it,
both blocking; reviewer, `flow_model.py:436`, `:624`), so this means exactly "no two hand-offs in a row": every
session in a route takes at least one action. The first leg of a route (the base Dijkstra) is unchanged.

- **Why the extra rule:** without it, the 57-10 fixture workspace's walk (roles buyer and vendor, the vendor has no
  transitions) became one route `buyer → vendor (no action) → buyer`: DS-000001, ACT-000003 (submit), then
  ACT-000001, 2, 4, 5 (open the update branch) on the evaluation just submitted. `test_flow_api`'s walk plan and the
  orchestrator walk test failed. That runs one branch on another branch's data, which D17's branch isolation forbids
  (reviewer, round 2: a branch-isolation breach, not a D17 reset, since the data is not fresh). D41 itself says a
  hand-back is "not a branch".
- **The reviewer's round-1 recommendation was to drop the rule; round 2 withdrew that** after reproducing the fixture
  result: when the rule fails, the walk falls back to the pre-D41 result (an extra route on fresh data, which D17
  allows); without it, the walk merges branches onto one instance (which D17 forbids).

**Tests** (`tests/test_testexec_planner.py`):
- `test_a_walk_route_hands_back_to_a_role_it_already_used_on_the_same_data` replaces `…_never_back`: submit (officer)
  → approve (approver) → see the result (officer) is **one** route, role path `[officer, approver, officer]`, both
  hand-offs at `@start`, `result:approved` covered, `request_cost` 1, nothing uncovered.
- `test_a_walk_route_never_opens_a_session_that_takes_no_action`: the 57-10 shape above stays three routes.
- `test_known_limit_a_hand_back_spent_on_another_branch_leaves_see_result_on_fresh_data`: review round-1 M1.
- `test_known_limit_a_hand_back_after_the_other_role_acts_may_run_another_branch_on_the_same_data`: review R2-m2.
- `test_the_walk_is_deterministic` also shuffles the hand-back graph's transitions and roles (20 times).
- `test_a_walk_route_never_re_takes_its_own_transitions_in_a_cycle` unchanged and green.
- **Mutation checks (L-110), on copies of the package under `/tmp/d41-mut`, never `git checkout`:** with the old
  `seen_roles` rule, the hand-back test and the round-1 known-limit test fail (2 failed / 19 passed). With no
  idle-session rule, the never-idle test and the same known-limit test fail (2 failed / 19 passed). The reviewer
  repeated both on its own copies.
- **Gates:** genesis `pytest -q` at `844fb980` (the code of `51db7566`; 51db7566 changes comments and adds one test):
  **2739 passed, 4 skipped, 1 deselected** (`test_config.py::test_server_readiness_probe`, the known hang); at
  `51db7566` the planner file 22 passed and the planner, flow API, orchestrator, routed and scheduler suites 162
  passed; `ruff check genesis` clean. Web (a comment in `types/testing.ts`): lint 0 errors / 20 warnings (baseline),
  typecheck clean, vitest 95 files / 1304; `npm run build` left `web/static` unchanged (`git status` clean after the
  build had exited), so no bundle commit. The walk-plan fixture (`testing/walk-plan.json`) is unchanged.
- **Review:** `reviews/57-10-d41-review.md`. Round 1 (`b572ddce`) NEEDS_CHANGES (M1 the extra rule, m1 the re-used
  transition limit, m2 `request_cost`); round 2 (`844fb980`) **SHIP**, with R2-m1/R2-m2 comment fixes and R2-n1
  (backlog wording), all done in `51db7566` and the backlog.

**Step 5: were post-hand-back states reported unreachable under the old rule? No.** On the submit → approve →
see-result graph the old rule gave `WALK.1 [officer, approver]` ACT-1, 2, 3, 7, 8 and `WALK.2 [officer]` ACT-9, with
`uncovered` empty and `request_cost` 2. A route's first leg uses the unrestricted base Dijkstra, in which every
`(@start, role)` is a zero-cost source, and a hand-back lands on that same node, so any state reachable after a
hand-back is also reachable by a new route. The old rule's cost was one extra route per such flow, **on fresh data
that no approver had approved**, so on QA the see-result step would most likely have failed or blocked falsely.
D41's reason "may be unreachable" does not hold in this model; the extra request and the wrong data do. Verified by
the reviewer on its own copy of the old planner.

**Known limits** (backlog `phase-57-follow-ups.md` §6; the fix is a "needs the output of" marker on a transition):
1. A return path that re-uses a transition from the role's earlier path (the 57-10 review m1 example: the officer's
   `@start → list:open` before and after the approval) is still a second route on fresh data, since a route never
   takes a transition twice. The reviewer's 57-10 m1 prediction of one route was wrong (round 1 m1).
2. After the other role acts, a hand-back may run the role's other branch on the same data (the second known-limit
   test: setup → submit → approver acts → the officer's cancel on the submitted record). The no-idle-session rule
   cannot see it.
3. When the role's other branch sorts first, the hand-back is spent on it and the step that needs the earlier data
   runs on fresh data again (the first known-limit test; which branch wins depends on action-key order).
- So a walk's `request_cost` is one per route, not an upper bound (`planner.walk_plan`, `types/testing.ts`).

**Open for the user (from review round 2):**
1. Keep the no-idle-session rule? The dev and the reviewer recommend yes (the conservative failure).
2. Accept limits 2 and 3 as known limits of D41 until the marker exists? If yes, D41's text ("not a branch") needs an
   amendment by genesis-spec; it is unchanged in `57-01-findings.md`.

**Lesson candidates:**
1. When a proposed fix rests on a claim about the model ("may be unreachable"), probe the old code for that claim
   first: here nothing was unreachable and the real defect was the data the extra route ran on.
2. A reviewer's recommended option is worth one trial run against the existing fixtures before choosing: dropping the
   rule looked right on the new tests and failed two older ones that carried the shape it was guarding against.

**Notes for 57-11..57-13:** 57-11's Regression page shows routes with hand-backs (`role_path` can repeat a role) and
should not call the walk's `request_cost` an upper bound. 57-12: §6.8's proof graph has one role, so D41 does not change it; a hand-back route needs a two-role flow (e.g. an
approver's task) to be seen live. Record the user's answers to the two questions.
57-13: genesis-docs folds D41 (and any amendment) into ADR-096's walk clause.

**Code-map changes:** `testexec/planner.py` `walk`: the extension's allowed edges (no `seen_roles`; no hand-off from a
start state); `walk_plan`: the `request_cost` comment.

## Context manifest

```toml
areas    = ["browser-testing", "runs-worker"]
adrs     = ["ADR-081", "ADR-082", "ADR-087"]
lessons  = ["L-094", "L-107", "L-110", "L-122", "L-124"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-08-route-planner-and-execution.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/kb/testexec_store.py", "genesis/genesis/kb/regression_notes.py"]
upstream = ["57-05", "57-06", "57-08"]
```
