# Review 57-10 — base 7a2f9578 (genesis-review, 2026-12-02)

Head edf15942: ff1d5a3d (the change) + edf15942 (web/static only; `git diff --stat ff1d5a3d edf15942 -- . ':!web/static'` is empty).

What this change does: it adds the regression walk. `planner.walk` greedily builds deterministic routes over the
(state, role) Dijkstra graph that cover every eligible transition reachable from a role's start state, and
`walk_plan` returns the routes as `WALK.<n>` execution instances with coverage, uncovered elements and their reasons,
and the ride-along cases at their checkpoints. A new `walk` execution kind runs those routes through the 57-08 routed
generator (a ride-along case gets a screen after-check; an assertion failure continues, infrastructure or state
corruption stops the route), stores one route row per route with no scenario, and replaces the two walk 501s. A new
`regression_walk` schedule target (one per app beside the suite's) queues it. The case DTO's `not-on-walk` now asks
`Walk.slot` instead of the old "plannable state" proxy.

## Gates (run by me at edf15942)

- `.venv/bin/python -m pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` →
  **2737 passed, 4 skipped, 1 deselected** in 1057 s. The first run without the deselect stalled at 13 % with 0 % CPU,
  the known hang, so I deselected it as the brief allows. 2737 + the deselected test = the dev's 2737 + 1.
- The 57-10 runtime tests run for real (node), not skipped: `pytest tests/test_testexec_routed.py
  tests/test_testexec_planner.py -k "walk or ride_along"` → 10 passed.
- `.venv/bin/ruff check genesis` → All checks passed.
- web `npm run typecheck` → clean. `npm run lint` → 0 errors, 20 warnings (the baseline).
  `npx --no-install vitest run` → 95 files, 1304 passed.
- Stale bundle: `npx --no-install vite build --outDir /tmp/57-10-static` then `diff -rq /tmp/57-10-static web/static`
  → identical.
- My own probes (scripts in /tmp, no repo writes):
  - `/tmp/57-10-walkreach.py` checks, on 58 random two-role graphs, that the walk's covered transitions equal an
    independent BFS reachability over (state, role) with hand-offs. It also checks that no transition labelled
    `unreachable` is reachable, and that two plans of one graph are identical. Result: all equal.
  - `/tmp/57-10-walkperf.py` times `walk` + `walk_plan` at 300 states / 800 transitions: 0.09 s. The walk planned on a
    case read costs little.
  - `/tmp/57-10-handback.py`: the role hand-back case in m1.

## Checklist

### ADRs
- [N/A] ADR-001 — no LangGraph graph or agent changed; the walk is program code (`planner.walk`).
- [N/A] ADR-003 — no change to the local-app model.
- [N/A] ADR-007 — no role tags.
- [N/A] ADR-008 — no UI harness change.
- [N/A] ADR-009 — no HITL change.
- [OK] ADR-010 — the walk plan goes to the run folder (`PLAN_FILE`) and `selection.routed`; the run state is unchanged (`execution_service.py` `_launch`).
- [N/A] ADR-011 — no agent node.
- [OK] ADR-012 — the app process imports only `testexec` pure code; the routes run in the existing test-execution worker (`rm.start(WORKFLOW_ID…)`).
- [N/A] ADR-013.
- [OK] ADR-018 — bulk results stay in the `routed/<instance>.<retry>.json` files and the DB, never in state.
- [N/A] ADR-019 — `CORE_MAJOR` untouched.
- [OK] ADR-021 / ADR-082 — a walk runs only on QA as test users. Run is the approval (`api/testflow.py` walk_run docstring); readiness is checked first (`start_walk`).
- [OK] ADR-022 — artifacts under the run dir; retention unchanged (`_after` → `_prune`).
- [OK] ADR-023 — FastAPI routes only.
- [OK] ADR-024 — blocking work runs off the loop in the schedule handler (`asyncio.to_thread(_regression_walk…)`, schedule_targets.py:163); the API routes are sync `def`.
- [N/A] ADR-025.
- [N/A] ADR-026 — no bind change.
- [OK] ADR-027 — the `Route` icon comes from `@/shared/ui` (ScheduleWizardPage.tsx imports); no new deps.
- [OK] ADR-028 — the client adds `/api` centrally (`lib/api/testing.ts` walkPlan/runWalk); no `/api` literal in components (grep of the web diff).
- [N/A] ADR-029, ADR-031, ADR-032, ADR-033, ADR-034, ADR-035.
- [OK] ADR-037 — no SAIL stored.
- [N/A] ADR-041, ADR-042, ADR-043, ADR-044, ADR-045, ADR-046.
- [OK] ADR-047 / ADR-087 — `regression_walk` is a user target in `scheduled_jobs`, managed on the Schedules page; system jobs untouched. This is the amendment 57-10 §3 calls for; genesis-docs still has to write the ADR-087 amendment text.
- [N/A] ADR-049, ADR-050, ADR-053, ADR-054.
- [OK] ADR-055 — existing tokens and primitives only.
- [N/A] ADR-056–ADR-076 (feature stages, workbench, Hub, wiki, stories, KB sync, specs): not touched.
- [OK] ADR-077 — review run from L0 + pack; no `--trust-all-tools`.
- [OK] ADR-078 / ADR-079 — cases stay catalog rows; no retire/delete path changed.
- [OK] ADR-080 — one repo, no version change.
- [OK] ADR-081 — executions are program-only: no agent plans the walk; a run uses committed code exported at `commit`, and the routed specs are generated into the run only.
- [N/A] ADR-083 — no agent browser session.
- [N/A] ADR-084 — story verification is unchanged (its `case_flow` call still reads binding; see Decisions §1).
- [N/A] ADR-085, ADR-086, ADR-088, ADR-089, ADR-090.
- [N/A] ADR-091 — no system item added.
- [N/A] ADR-092.
- [OK] ADR-093 — no native select/date input/confirm in the web diff (grep), and ESLint has 0 errors.
- [N/A] ADR-094.

### Lessons
- [N/A] L-003, L-004, L-005 (no new event kind), L-006, L-007, L-008, L-009.
- [OK] L-010 — routes under `/api/applications/{app}/testing/regression/...`.
- [OK] L-011 — `WalkPlan`/`WalkRoute` are typed, and `walk-plan.json` is recorded from a real response (`tests/test_flow_api.py` `record("walk-plan", plan)` in `test_the_walk_plan_covers_the_graph…`). The `Exact<WalkPlan>`/`Exact<WalkRoute>` checks are in `phase57-contract.ts`. The schedule fixture `schedule-regression-walk.json` is checked in `phase54-contract.test.ts`.
- [N/A] L-012, L-013, L-014, L-015, L-016, L-017, L-018, L-019, L-020, L-021, L-022, L-023.
- [OK] L-025 / L-027 — the pinned ruff is clean.
- [OK] L-026 — the schedule handler does blocking DB/git work in `to_thread`.
- [OK] L-030 — the web files changed and web/static was rebuilt and committed (edf15942).
- [N/A] L-031, L-033, L-034.
- [OK] L-039 — case get and every list read `_case_flow`, so they carry one eligibility (`test_every_case_read_carries_the_same_flow_fields`).
- [N/A] L-041–L-045, L-048, L-050, L-051, L-055.
- [N/A] L-056 / L-057 — release work, not this sub-spec.
- [N/A] L-058–L-068 (stage finalizers, run graph, SPA cache). The test-execution finalizer change is covered under L-093.
- [OK] L-069 — no `<Button asChild>` added.
- [N/A] L-071–L-076.
- [OK] L-081 — old `GET …/regression` and the suite schedule are unchanged; `regression_for` defaults to `regression`.
- [N/A] L-082, L-084, L-085, L-086, L-087, L-088.
- [OK] L-083 — fixtures come from real responses (walk-plan recorded; the schedule fixture is a real target shape `{type, app_uuid, app_name}`).
- [OK] L-089 — I checked the bundle commit separately (`git show --stat edf15942`).
- [N/A] L-090.
- [OK] L-091 — `_one_regression_per_app` still runs inside the write's `BEGIN IMMEDIATE`, now per target type (schedule_store.py:206–219). Tested by `test_one_walk_schedule_per_app_beside_its_regression_schedule`.
- [OK] L-092 — no new tests/__init__ and no test* non-test names.
- [OK] L-093 — the finalizer stores the rows (`store.finish`) before `_after`; the walk path goes through the real `_graph_rows`/`outcome`. `test_a_regression_walk_runs_its_routes…` drives the finalizer end to end.
- [OK] L-094 — consumers of `walk` / `regression_walk` that I listed by grep. Backend: `VALID_EXECUTION_KINDS`, `GLOBAL_TIMEOUT_S`, `_RUN_TITLES`/`RUN_KINDS`, `_summary` count, `results()` titles, finalizer `_graph_rows`/`_existing`, `ExecutionStore.finish`/`_result_row`, `step_outcomes` (its parent join works on `scenario_key`), scheduler `_EXECUTION_OUTCOME` (keyed by execution, so walks follow the regression rule), `validate_target`, `_one_regression_per_app`, `regression_for`, `schedule_routes` names + checks, `ARRIVAL_SOURCES` (already had `walk`). Web: `ExecutionKind`, `KIND_LABEL` (now `Record<ExecutionKind,…>`, so tsc enforces it), `KIND_OPTIONS`, `ScenarioResult.scenario_id` nullable with ExecutionPage keyed by `scenario_key`, schedules logic/wizard/detail. Two places deliberately left at `kind='regression'` (57-11): `app_signals.py:85` and `regression_service.py:258–269`.
- [N/A] L-095, L-096 (no new route path overlaps), L-097, L-098, L-099, L-100.
- [OK] L-101 — the tests call `npx --no-install`; no bare npx added.
- [OK] L-103 — eligibility joins the binding on `source_hash = content_hash` (testdesign.py `_case_flow`), unchanged.
- [N/A] L-104, L-105, L-106.
- [OK] L-107 — `start_walk` → `store.create` → `pump`. A launch failure still goes through `_fail` (`_launch` raises `ExecutionError("the walk has no route any more")`); the schedule handler returns a terminal tuple on every branch (schedule_targets.py:139–160).
- [OK] L-108 — terminal writes unchanged (CAS `_cas_status`).
- [OK] L-109 — `Walk.slot` is the one reader of "on the walk" for both the case DTO and the placement. `RouteService.walk_plan` passes its own `Walk` into `case_flow(walks=…)`. `read_plan_graph` is the one graph reader (route_service.py:43).
- [OK] L-110 — I re-ran every gate myself at the head. I did not re-run the dev's three mutation checks (see Not checked).
- [OK] L-111 — live acceptance (review proof 4) is deferred to 57-12 by the user and recorded as open; this review claims none.
- [OK] L-112 — no new tool assumed in CI; the node tests use what 57-08's tests already need.
- [N/A] L-113, L-115, L-116, L-117, L-118, L-119.
- [OK] L-120 — the schedule handler hands the `execution_key` to the scheduler (`Started(execution_key=…)`), which follows it to the terminal status.
- [N/A] L-121.
- [OK] L-122 — `UNCOVERED_REASONS` has one backend home (`planner.py`). The web copy is checked both ways through `outcomes.json` (`test_the_outcome_lists_have_one_home_written_for_the_web` + `phase57-contract.ts` outcomes check). No new `ELIGIBILITY_REASONS` value.
- [OK] L-123 — no opacity-modifier token classes in the web diff (grep).
- [OK] L-124 — the walk handler decides only from the schedule row's `app_uuid` and durable tables (executions by status/kind, the flow index), schedule_targets.py:139–160. Tested by `test_a_walk_schedule_queues_the_apps_walk_and_follows_it_like_a_regression`.
- [N/A] L-125 (no DB copy; D38, no fleet touched), L-126, L-127.
- [OK] L-128 — instance keys are checked by `_INSTANCE_RE` `^(?:TS-\d+|WALK)\.\d+$` before they become a file name, and `_result_row` checks `WALK\.\d+` (`test_a_walk_route_spec_checks…` asserts `WALK.x` is refused).
- [N/A] L-129, L-130.
- [OK] L-131 — "only a walk stores scenario-less rows" is enforced in the store inside the transaction (testexec_store.py:1128), not only by the finalizer. Tested by `test_a_walk_stores_route_rows_without_a_scenario_and_nothing_else_may`.
- [N/A] L-132, L-133.

### Gates
- [OK] genesis pytest (areas api, browser-testing, features-stages, runs-worker, stories-workbench): 2737 passed / 4 skipped / 1 deselected (the known hang).
- [OK] genesis ruff: clean.
- [OK] web lint + typecheck + test: 0 errors (20 baseline warnings), tsc clean, 1304 passed.
- [OK] web build + committed web/static: a fresh build equals web/static.
- [N/A] playwright-appian lint/typecheck/build: repo not changed.
- [N/A] genesis-workflows gates: repo not changed (the test-execution workflow reads `grep`/`projects` as before).

## Findings

### Blockers
None.

### Majors
None.

### Minors
- m1 **The walk forbids a hand-back to a role already used on the route, which costs an extra route (an extra data-creating request) on a common two-role flow** (`genesis/testexec/planner.py:564–566`; test `tests/test_testexec_planner.py:213` `…_and_never_back`).
  - What: the greedy extension drops every hand-off edge to a role in `seen_roles`. Its docstring calls such a return "a reset = a new instance (D17)".
  - Problem: the probe `/tmp/57-10-handback.py` builds officer `@start→list:open→form:submitted`, approver `@start→tasks:open→tasks:approved`, and officer `list:open→record:approved`. The walk gives two routes, `WALK.1 [officer, approver] ACT-1,2,3,4` and `WALK.2 [officer] ACT-1,5`, so it creates data twice. With the hand-back allowed, WALK.1 would continue `→ officer @start → ACT-1 → ACT-5` in one instance: one request, and the officer sees the data the approver just approved, which is the usual submit → approve → see-result check.
  - Why this reading is not a reset: by D17, a reset is "a fresh browser context per role plus fresh data". A hand-back keeps the instance's data and is exactly D22's "opens that role's session and continues from the role's start state, finding the data through earlier outputs". The runtime already supports it: `RoutePages.startAt(role, restart)` re-enters a role it already started (routed.py:345–350). The no-re-take rule on transitions alone already bounds the loop, because every extension must cover a new transition.
  - Fix: delete the `seen_roles` clause and keep the `e.transition.key not in used` filter. Then change the `never_back` test to assert the single route, and keep the cycle test.
  - Not a bug against the spec text ("without backtracking" is ambiguous), so the user should confirm the reading in 57-12.
  - If skipped: every multi-role round trip costs one extra route per walk, and the walk never checks a later role's view of data that an earlier role changed.

### Nits
- n1 **Two comments still promise 501s that no longer exist** (`web/src/types/testing.ts:1015` "shapes of the 501 routes…";
  `web/src/lib/api/testing.ts:106` "the server answers 501 until 57-08 wires it"). The backend has no 501 left (grep).
  Fix: reword both to describe what the routes return now.

## Decisions judged (the dev's list)
1. "On the walk" = `Walk.slot(state, role)`, with the walk planned lazily in `_case_flow` and shared from `walk_plan`: **agree.**
   - It is one reader (L-109). The probe shows the cost is small (0.09 s at 300 states / 800 transitions).
   - A failure is logged and reads `not-on-walk` (testdesign.py:472–484), so a case read never fails.
   - The callers that need only the binding (`route_service.py:108`, `execution_service.py:177`, `verification.py:389`, the state inspector) now also plan the walk when a case passes every other rule. That costs extra time only; it gives no wrong result.
2. Any `data` entry reads `route-values`: **agree.** D9 says "no data beyond what the route created", and the parametrised table test covers it.
3. No re-take, no hand-back: **agree on no re-take; disagree on no hand-back** (m1).
4. The uncovered reasons (stale split from broken), and totals that count eligible elements only: **agree.** My reachability probe confirms that an element labelled `unreachable` really is unreachable, and that every reachable one is covered.
5. The ride-along runtime: **agree.**
   - Order at one checkpoint: read-only, then navigation. The after-check is fingerprint-only (`checks: {}`). An `expect` error is always an assertion. There is a fixed infrastructure regex, and the after-check records no arrival.
   - I checked one edge: `waitForScreen` cannot throw on a closed or navigating page, because `readOnce` catches and returns unsettled (playwright-appian `src/fingerprint/read.ts:52–63`). So a page lost during the after-check reads `state_corruption` and stops the route.
   - Note for 57-12: a navigation case must end on its own state's screen, or it always reads `state_corruption`. Nothing at marking time says so.
6. The walk's result rows (route rows, `scenario_id` NULL, store refusal outside a walk): **agree.** A failed ride-along case fails its route row, so the generated test fails (`finish()` throws) and the D14 retry re-runs the whole route (`retries: 1`, generator.py:540). On a deterministic broken rule this creates one more route of data per walk. It matches how a failing scenario case behaves since 57-08, but it is an extra request in D9's terms. Name it in the As built so the user sees it in 57-12.
7. The walk's schedule pointer is on the walk-plan response: **agree** (57-11 builds the page; `GET …/regression` stays the suite's).
8. Removing `not_implemented_yet`, `NotImplementedBody` and the 501 fixture: **agree.** No 501 is left in the backend (n1 covers two stale comments).

## Not checked
- Review proof 4 on QA (100 % of eligible transitions, a read-only ride-along, a mutating case ineligible, a broken transition Blocking only its route): deferred to 57-12 by the user's decision; open, not a finding.
- I did not re-run the dev's three mutation checks (no-backtracking filter, old proxy in `_case_flow`, ride-along never stops). Reading the tests, each one targets the behaviour named.
- No browser look at the schedule wizard's "Regression walk" card or the Executions kind filter (tests only).
- `tests/test_config.py::test_server_readiness_probe` was deselected (the known hang, unrelated to this diff).
- The sub-spec's §6 As built is not written yet (it follows this review). The ADR-087 amendment text is genesis-docs' write-back.

## Verdict: SHIP
No blockers or majors, and every gate is green at edf15942. m1 is a design-reading disagreement for the user to settle (fixing it is a 1-line deletion plus a test update), and n1 is comment polish. Neither blocks 57-11.
