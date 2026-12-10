# 57-14 — Regression packs: person-selected flows (reworks 57-10)

> **Status:** SPEC-DRAFTED 2026-12-05 (D43). Repo: genesis (`genesis/testexec/**`, `genesis/kb/**`, `genesis/api/testflow.py`,
> schedules, `genesis/db/migrations/m0031_test_flow.py`, web types/fixtures only). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-10 (and its D41 fix) and **before 57-11**, which
> draws it. Supersedes 57-10's coverage-driven walk planner for regression (D8 refined, D18's objective dropped for
> regression); keeps 57-10's runner, ride-along runtime, result rows, evidence and schedule plumbing.

## 1. What changes and why (D43)

57-10 built a walk that covered every eligible state and transition and chose its own routes. After a role hand-back it
cannot tell which next step belongs on the same request (57-10 §6.13, the D41b probe): "see Approved" and "Cancel" look
alike in the graph. The user's model removes the guess: **regression runs only flows a person selected**, grouped into
**packs**; each flow is an explicit ordered route on one request.

## 2. Model

- **Regression flow:** `{id, app_uuid, pack_id, key (RF-<n>), name, end_state ("<screen>:<state>"), steps: [transition
  keys in order], role_path, position, created_at, updated_at, row_version}`. Starts at `@start` (`SITE_URL`) of its first
  role; role changes follow D22 (a hand-back is allowed, an empty session is not, D41); one execution instance, one
  request (D17).
- **Regression pack:** `{id, app_uuid, key (RP-<n>), name, description, position, retired_at, row_version}`; many per app.
  A flow belongs to one pack (copy a flow to put it in another).
- **Storage:** new catalog tables in genesis.db (an m0031 amendment while D38 holds: confirm main and userb are still at
  v30, read-only, first), not files — packs are a person's selection, like scenarios and `regression_marked`. Keys
  allocated inside the create transaction (L-091).
- **Step keys (D53, 57-16):** a step names its transition pair, `action:ACT-…@<from>` (setups `setup:DS-…`); m0032
  rewrites flows stored in the old `action:ACT-…` form.
- **Graph edits:** a merge/split/deprecate apply (57-07 §5) rewrites affected flow step keys in the same apply; a
  retired action or removed transition leaves the flow **broken** with its reason, never silently shortened.

## 3. Proposing a flow (option a)

- `POST …/testing/regression/flows/propose {end_state, via?: [states in order], role?}` → the cheapest route from a
  role's `@start` through each via state in order to the end state, one leg at a time (D45), joined into one route
  (57-08 planner Dijkstra over (state, role), `HANDOFF_COST`, plannable elements only, hand-backs allowed, no empty
  session), returned as `{steps, role_path, states, issues}`. Deterministic. No route for a leg → 400 naming the leg and
  the reason (unreachable, blocked, stale).
- The person confirms or adjusts: **adjust** = pick an alternative incoming transition at any step from the graph (the
  API returns, per step, the alternatives that keep the route connected). Genesis validates the final list.
- `POST …/regression/packs/{pack}/flows {name, end_state, steps}` stores it after validation (§4).

## 4. Validation (every write and every read)

Each step exists in the index and is plannable (GRAPH_PLANNABLE, not in `blocked_elements`); consecutive steps connect
(`to` of one = `from` of the next, or a D22 role change to the next role's `@start`); no empty session; the last step
reaches `end_state`. A read that finds a problem marks the flow **broken** (blocking issue) or **stale** with the reason;
running a pack runs its valid flows and reports a broken flow as Blocked (cause `prerequisite`) with its reason.

## 5. Running a pack

- `POST …/regression/packs/{pack}/run` (Run is the approval, ADR-082): one execution of kind `walk` renamed or aliased
  `regression_pack` (the dev picks and keeps `?kind=` filters and 57-06 fixtures in step); each flow is one routed
  instance `RF-<n>` through 57-10's runner (`RouteRun`, step documents, ride-along slots, `record_evidence(source=
  'walk'|'pack')`, one route row per flow, the post-run floor rule).
- **Ride-along (D9):** marked cases whose state is on one of the pack's flows ride at their first slot; eligibility reads
  "on a flow of some pack"; the reason `not-on-walk` becomes `not-on-regression-flow` (backend, web, `outcomes.json`).
- **Request cost** = number of valid flows in the pack.
- **Coverage** shown per pack: the states and transitions its flows pass, out of the app's total, as information only.

## 6. What leaves 57-10

`planner.walk`'s coverage-greedy route choice, `walk-plan`'s `uncovered` as a failure list and the D41 hand-back guard
work are retired; `GET …/regression/walk-plan` / `POST …/walk/run` become the pack routes (keep or 410 the old paths —
nothing is released, so prefer removing them and updating the fixtures). Keep `HANDOFF_COST`, the Dijkstra, `Walk.slot`
logic for ride-along placement on a given flow, `walk_route_rows`, and the execution-kind plumbing.

## 7. API (amends 57-06)

| Route | Shape |
|---|---|
| `GET …/regression/packs` | `{packs: [{id, key, name, description, flow_count, request_cost, coverage: {states, transitions}, last_run, schedule, issues}]}` |
| `POST …/regression/packs` · `PATCH …/packs/{id}` · retire | create, rename, describe, retire (retire, not delete, ADR-078 style) |
| `GET …/regression/packs/{id}` | pack + flows `[{id, key, name, end_state, steps: [{index, transition, from, to, role, lifecycle, label}], role_path, status: valid\|stale\|broken, reason?}]` + `ride_along` + `ineligible_marked` |
| `POST …/regression/flows/propose` | §3 |
| `POST …/regression/packs/{id}/flows` · `PATCH …/flows/{id}` · `DELETE …/flows/{id}` | add (validated), rename/reorder/re-steps, remove a flow from its pack |
| `POST …/regression/packs/{id}/run` | starts the pack execution; 409 not ready, 400 no valid flow |
| `GET …/runs?kind=…` / `runs/{key}/steps` | pack runs listed; instance keys `RF-<n>` |

Web types and golden fixtures from real responses (L-011); list = get (L-039); route order by behaviour (L-096).

## 8. Schedules (ADR-087 amendment) and Home (D42)

- Target `{type: "regression_pack", app_uuid, pack_id}`; at most one schedule per pack; replaces 57-10's
  `regression_walk` target (unreleased, so no migration of user rows). The handler reads only the row and durable tables
  (L-124); a retired pack's schedule is skipped with a reason.
- Home's badge: the newest pack execution of the app if any, else the Phase 51 suite (`source: "pack" | "suite"`); the
  57-11 change follows this.

## 9. Tests and gates

Propose (determinism, hand-back flow submit → approve → see result as one route, no empty session, alternatives keep the
route connected); validation table (each failure kind) on write and read; merge/split rewrite flow keys; a broken flow
runs as Blocked with its reason; a pack run through the real `RunManager._finalize` (two flows, a ride-along, a broken
transition Blocking only its flow); eligibility `not-on-regression-flow`; schedule target and one-per-pack; Home source.
Mutation-check the new rules on copies (L-110). genesis pytest + ruff; web lint/typecheck/test; `web/static` separately
if the bundle changes (L-089).

**Proof (deferred to 57-12, with A2/A6):** on the copy, build a pack with the approve happy path (create → submit →
approve → officer sees Approved) as one flow and the Cancel branch **not** in it; run it: one request, the officer's
check passes on the approved request; a second pack holding the Cancel flow runs on its own request.

## 10. As built

*(genesis-dev, 2026-12-05. Base: genesis `master` `51db7566`. No version bump, tag or push (57-13 releases). The fleet
(main :8760, userb :8761) was not restarted (D38). Before amending m0031, both stores were checked read-only
(`sqlite3` URI `mode=ro&immutable=1`, `SELECT max(version) FROM schema_migrations`): main 30, userb 30. The §9 proof is
deferred to 57-12 (A9); its exact steps are in §10.11.)*
**Status: built; review round 1 NEEDS_CHANGES (`reviews/57-14-review.md`): M2, m1, m2, n1, n2 fixed in `f209d16c`;
M1 settled by the user as D45 (via states) and built in `b7be40c6` (§10.4). Review round 2 (`33ce1536..b7be40c6`):
**SHIP**; its R2-m1 and R2-n1 done in `71d020df`, R2-n2 here.**

### 10.1 Commits (genesis `master`, local, not pushed)

| Commit | What |
|---|---|
| `0055f7d2` | Packs and flows (schema, store, planner, service, runs, API, schedules, Home source), 57-10's walk removed, web types/client/schedule target, fixtures, tests |
| `33ce1536` | `web/static` rebuilt for `0055f7d2` (72 files). Checked with `git show --stat` after the build had exited; a second fresh build left `web/static` unchanged |
| `f209d16c` | Review M2, m1, m2, n1, n2 (below) |
| `ee386e56` | `web/static` rebuilt for `f209d16c` (71 files) |
| `71d020df` | Review round 2 R2-m1 (a via state both roles reach: the next leg continues as the role that arrived; mutation-checked) and R2-n1 (docstrings). Test and docstrings only: the planner, flow API, pack and orchestrator files 94 passed, ruff clean; no full run after it |
| `b7be40c6` | D45 (review M1): `propose` takes `via` states, one leg at a time joined into one route; web types, client, contract check and the proposal fixture. `web/static` unchanged (types only; a fresh build left it as committed) |

project-tracker: this As built and `reviews/57-14-review.md`.

### 10.2 Schema (m0031 amended, D38; still v31)

- `kb_regression_packs`: `id, app_uuid (→ kb_applications, CASCADE), key UNIQUE (RP-<6>), name, description, position,
  retired_at, created_at, updated_at, row_version`.
- `kb_regression_flows`: `id, app_uuid (CASCADE), pack_id (→ packs, CASCADE), key UNIQUE (RF-<6>), name, end_state,
  steps_json (transition keys in order), role_path_json, position, created_at, updated_at, row_version`. Steps hold no
  foreign key into the derived index on purpose: a removed transition reads broken on every read, never shortened.
- `kb_test_executions.regression_pack_id` (→ packs, `ON DELETE SET NULL`): the pack a run ran. Its last run and its
  schedule's busy check read this durable column (L-124).
- Additive only (`CREATE … IF NOT EXISTS`, `ADD COLUMN`), so no rebuild (L-102). Tests: `test_flow_migration` (fresh
  v31, v30→v31 keeps every row with the new column NULL, cascades with the app, SET NULL).

### 10.3 The model as built

- **Store** `kb/regression_packs.py` (`RegressionPackStore`):
  - Keys come from `kb_sequences` (`regression_pack`, `regression_flow`) after `BEGIN IMMEDIATE` in the create
    transaction (L-091). Eight parallel creates got eight distinct keys and positions; a deleted flow's key is never
    reused.
  - Every update is a CAS on `row_version` (`StaleWriteError` → 409 `stale_write`).
  - Packs are retired, never deleted. A retired pack refuses rename, adding or editing a flow and removing a flow
    (`ConflictError` → 409). Its flows stay readable.
  - `rewrite_end_states(app, renames, only_last=)`: see "Graph edits" below.
- **Graph edits** (`proposals._apply_graph` → `_rewrite_flows`). Merge, split and deprecate never change transition
  keys, so what an apply rewrites is a flow's `end_state`:
  - merge: every flow ending at `from` now ends at `into`;
  - split: only a flow whose last step moved follows the new state;
  - a flow the edit cut (a split moving one of two consecutive steps, or a deprecated state) is left as it is. It
    reads broken with its reason (`disconnected`, `unusable_transition`).
  - The rewrite runs in its own transaction right after the files' commit and re-index. A failure is logged and the
    flow then reads broken (`wrong_end`). Tested on the real apply path (`test_flow_api` merge, split and deprecate).
- **Validation** (`planner.validate_flow`) runs on every write (`RegressionPackService.add_flow/update_flow` store only a
  `valid` flow, else 400 `{detail, issues}`) and on every read (each flow DTO is validated now):
  - Sessions: a step after the first that leaves `@start` opens the next session. A hand-off lands on the role's start
    state and no transition ends there, so every session has at least one action (D41 no empty session).
  - `role_path`: one role per session. When it is not given, each session's role is read from its steps (one role,
    or the app's only role); with several roles and none named, `role_path` is an issue. A next session must be
    another role's. Review n1: an app with no roles has one session.
  - Issue kinds, in check order (`FLOW_ISSUE_KINDS`): `no_steps`, `unknown_transition`, `unusable_transition`,
    `not_from_start`, `disconnected`, `role`, `role_path`, `unknown_end_state`, `unusable_end_state`, `wrong_end`.
    Each issue is `{kind, index, severity: blocking|stale, message}`.
  - Status (`FLOW_STATUSES`): `broken` with any blocking issue, `stale` when only stale elements stand in the way,
    else `valid`. `reason` = the first blocking issue's message. `floor` = `unverified` when an accepted element is
    on a valid flow (D21).
  - A person may repeat a transition: D43 removes the walk's no-backtracking rule, so 57-10 §6.13 limit 1 is one flow.

### 10.4 Propose (§3) as built

- `planner.propose_flow(graph, end_state, role=None)`:
  - It runs the 57-08 `_Graph`/`_Paths` Dijkstra over (state, role): a transition costs 1, a hand-off `HANDOFF_COST`
    (2). Hand-off edges are dropped at `@start`, so no session is empty. A hand-back to a used role is allowed (D41).
  - It starts from `(@start, role)`, or from every role's start when no role is given. It picks the cheapest goal by
    (distance, node order) and is deterministic: 20 shuffles of transitions, states and roles give the same JSON.
  - No route → `FlowProposalError` → 400 naming why: not a state, deprecated/not plannable, stale only (revalidate),
    unreachable, or an unknown role.
- `step_alternatives` returns, per step, every other plannable transition into the same state. It must leave the
  session's start or a state an earlier step of the same session reached, and keep the session's role (review m1).
  Each alternative carries `replaces: [first, last]` for the client's splice, and the latest origin wins (the
  shortest splice). Every splice validates (tested on one-role and two-role graphs).
- `POST …/flows/propose` with `steps` (and `role_path`) reads a person's adjusted list as it is (never refused), with
  each step's alternatives. This is how the client re-validates after an adjust.
- **Via states (D45, review M1):** `propose_flow(graph, end_state, role=None, via=())`. The targets are `[*via,
  end_state]`, one leg each (`@start` → via₁ → … → end):
  - each leg is the same Dijkstra (no hand-off from `@start`, hand-backs allowed) from the node the previous leg
    arrived at, and takes its cheapest arrival (distance, then node order); the legs' edges are joined into one route
    and validated as one flow. A leg always ends on a transition, so the next leg's first hand-off follows an action:
    no empty session across legs either;
  - deterministic (20 shuffles with `via` give the same JSON); `cost` = the legs' sum; the response echoes `via`;
  - a leg with no route raises `FlowProposalError` naming it: `leg N (<from> → <to>): <why>` (not a state;
    deprecated / not plannable, "a flow passes only at an accepted or verified state"; stale only; unreachable), 400;
  - **without `via`** the result is the one-leg cheapest route as before, with the old messages. On the approval
    graph that is still the officer opening the result directly; the graph cannot say the result needs the approval,
    so the person names those states (tested both ways). Per-step alternatives are unchanged.

### 10.5 Running a pack (§5) as built

- `TestExecutionService.start_pack(app, pack_id)`:
  - Refusals: no workspace → `ExecutionError`; a retired or unknown pack → `ExecutionError`, 400 at the API (the API
    checks 404 first); no valid flow → `ExecutionError` naming each flow and its reason; readiness and the 0.4.0 apwt
    gate → `ExecutionNotReady` (409).
  - Then it queues one execution of kind **`regression_pack`** (renamed from `walk`, not aliased) with
    `regression_pack_id` and `selection.pack = {id, key, name, flows, not_run}`, and pumps.
  - It returns the execution plus `request_cost`, `ride_along`, `ineligible_marked` and `not_run`.
- `_launch` re-plans from HEAD through `orchestrate_pack(app, ex.regression_pack_id)`. A pack row that is gone (SET
  NULL) or retired fails the launch with the reason.
- Each valid flow is one routed instance keyed by its flow key **`RF-<n>`** (`routed._INSTANCE_RE` =
  `^(?:TS-\d+\.\d+|RF-\d+)$`; the project is `route:RF-…` and the tag `@route-RF-…`). It runs through 57-10's
  runner: `RouteRun`, step documents, ride-along slots with the after-check.
  - Evidence is `source='pack'`, with data key `pack:<TE>:<RF>`.
  - `pack_flow_rows` writes one flow row per flow (`scenario_id` NULL, `scenario_key` = `instance_key` = the flow key)
    before its step rows. The post-run floor (57-08 §8.4) is unchanged.
  - A flow that did not run writes its row alone: Blocked (cause `prerequisite`) when broken, Stale (no cause) when
    stale, with its reason as `error_text` (review M2: tested end to end, and the execution then reads `blocked`).
- `ExecutionStore.finish` accepts a scenario-less row only for a `regression_pack` execution with a key matching
  `RF-\d+` (inside its transaction). `create` requires `pack_id` for this kind only, and the pack must belong to the
  same app.
- **Ride-along (D9):**
  - A marked case is eligible when a valid flow of an **active** pack arrives on its state as its role
    (`pack_service.regression_routes` → `FlowRoutes.slot`, read by `TestDesignStore._case_flow`).
  - A pack's view and run place a case only on that pack's own flows, at its first slot: read-only cases before
    navigation cases, then by key. A case therefore rides once per pack, on the first flow that passes its state.
  - A case that is eligible through another pack is in neither `ride_along` nor `ineligible_marked` of this pack.
  - The reason `not-on-walk` is now **`not-on-regression-flow`** in the backend (`flow_model.ELIGIBILITY_REASONS`),
    the web (`ELIGIBILITY_REASONS`) and `outcomes.json`.
- **Request cost** = the number of valid flows. **Coverage** = the plannable states and transitions the valid flows
  pass, out of the app's plannable totals, shown as information only (`planner.flow_coverage`).
- `GLOBAL_TIMEOUT_S["regression_pack"]` = 7200. The detail titles a flow row "Regression flow RF-… <name>", and
  `scenario_count` = flows run plus flows reported.

### 10.6 API as built (amends 57-06; `base` = `/api/applications/{app_uuid}/testing`)

| Route | As built |
|---|---|
| `GET …/regression/packs` | `{packs: [{id, key, name, description, position, retired_at, row_version, created_at, updated_at, flow_count, request_cost, coverage: {states, transitions: {covered, total}}, last_run: {key, status, started_at, finished_at, created_at} \| null, schedule: {id, summary, next_run} \| null, issues: [{flow_id, flow_key, status, reason}]}]}` (active first, then position) |
| `POST …/regression/packs` `{name, description?}` | 201, the list item |
| `GET …/regression/packs/{pack_id}` | the list item (the same builder, L-039) + `flows: [{id, key, name, pack_id, end_state, steps: [{index, transition, from, to, role, lifecycle, label, handoff}], role_path, status, reason, issues, floor, position, row_version, created_at, updated_at}]`, `ride_along: [{case_id, case_key, state, flow, step_index}]`, `ineligible_marked: [{case_id, case_key, reason}]` |
| `PATCH …/regression/packs/{pack_id}` `{row_version, name?, description?, position?}` | the list item |
| `POST …/regression/packs/{pack_id}/retire` `{row_version}` | the list item (retire, not delete) |
| `POST …/regression/flows/propose` `{end_state, via?: [state…] (≤ 20), role?, steps?, role_path?}` | `{status, reason, issues, steps: [step + alternatives: [{transition, from, to, role, lifecycle, label, replaces}]], role_path, states, floor, end_state, via, role, cost}`; 400 `{detail: "leg N (from → to): why"}` when a leg has no route (`via` with `steps`: echoed, not used) |
| `POST …/regression/packs/{pack_id}/flows` `{name, end_state, steps, role_path?}` | 201, the flow; 400 `{detail, issues}` when not valid now |
| `PATCH …/regression/flows/{flow_id}` `{row_version, name?, position?, end_state?, steps?, role_path?}` | the flow; 400 `{detail, issues}` |
| `DELETE …/regression/flows/{flow_id}?row_version=` | 204 |
| `POST …/regression/packs/{pack_id}/run` | the execution + `request_cost, ride_along, ineligible_marked, not_run`; 409 `{detail, problems}` not ready; 400 `{detail, problems}` no valid flow or retired; 404 |
| `GET …/runs?kind=pack\|scenario`, `runs/{key}/steps` | `kind` `pack` = `regression_pack` executions; instance keys `RF-<n>` |

- Errors: 404 for an unknown pack or flow of this app; 409 `{detail: {error: "stale_write", expected, actual}}`; 409
  for a retired pack; 409/503 when the index cannot be read (as every flow read).
- Every read and write calls `ensure_current` first (`RegressionPackService._graph`).
- Route order is shown by behaviour (L-096): POST `flows/propose` answers with alternatives, and PATCH on that literal
  path is 405/422, never a flow. The route sweep: 21 flow routes are declared and every one is called.
- Web types: `RegressionPack`, `RegressionPackDetail`, `RegressionFlow`, `FlowStep`, `FlowProposal`,
  `FlowAlternative`, `FlowIssue`, `FlowInvalidBody`, `RideAlong`, `PackRunResult`, `Coverage`, `FLOW_STATUSES`,
  `FLOW_ISSUE_KINDS`; `ExecutionRow.regression_pack_id`; `RunKind` = `pack | scenario`.
- Client: `testingApi.packs/pack/createPack/updatePack/retirePack/proposeFlow/addFlow/updateFlow/removeFlow/runPack`.
- Golden fixtures from real responses (L-011): `testing/regression-pack-created`, `-flow-proposal`, `-flow`,
  `-flow-invalid`, `-packs`, `-pack` (with a ride-along and a schedule), `-pack-run` (`start_pack`'s body, which the
  route returns unchanged), and `schedules/schedule-regression-pack`.
  - The older execution fixtures (8 files) and `applications/application(s).json` got only the new key
    (`regression_pack_id: null`, `source: "suite"`), added in the recorder's own format. The backend `record()`
    shape check passes on them.

### 10.7 Schedules and Home (§8) as built

- **Target** `{type: "regression_pack", app_uuid, pack_id}` replaces `regression_walk`.
  - `validate_target` requires `pack_id` to be a whole number ≥ 1; `regression_walk` is now an unknown type (400).
  - `_one_regression_per_app` allows one schedule per pack (`json_extract(target_json, '$.pack_id')`) inside the
    write's `BEGIN IMMEDIATE`. A suite schedule stays one per app.
  - The routes refuse a pack of another app or a retired pack (422 `target.pack_id`) and name it
    (`pack_key`, `pack_name`, null when gone).
  - `ScheduleStore.pack_schedule_for(pack_id)` and `regression_service.pack_pointer` give the pack's `schedule`.
- **Handler** `schedule_targets._regression_pack` decides from the row and durable tables only (L-124). It is skipped
  when test execution is not wired, the app is not tracked, the pack is gone or retired, or a run of **that pack**
  (by `regression_pack_id`) is queued or running. Then `start_pack`: `ExecutionNotReady` → skipped, `ExecutionError` →
  failed, else `Started(execution_key)`.
- **Web schedules:** the wizard has no walk tile and no pack tile. A pack schedule starts from
  `/schedules/new?target=regression_pack&app=<uuid>&pack=<id>`, and Edit round-trips it. The detail page shows Type
  "Regression pack" and Pack. `targetLabel`, `matchesSearch` and `resultHref` know the type. Review m2: a refusal on
  `target.pack_id` is shown on Configure.
- **Home:** 57-11 has not built the badge source, so the backend does it. `app_signals.regression` = the newest
  `regression_pack` execution in `REGRESSION_STATUSES` when the app has one, at any age, else the newest suite run.
  It is shaped `{status, at, source: "pack" | "suite"}` in one query (the fixed query count holds), and the web
  `RegressionSignal.source` mirrors it. `AppCard` does not show `source` yet (57-11).

### 10.8 What left 57-10 (§6)

- **Removed:**
  - planner: `walk`, `Walk`, `walk_plan`, `_uncovered`, `UNCOVERED_REASONS`, `WALK_KEY`;
  - `RouteService.walk_plan`; `TestExecutionService.start_walk`/`orchestrate_walk`;
  - the kind `walk` and `WALK_EXECUTION_KIND`; the arrival source `walk`;
  - the routes `GET …/regression/walk-plan` and `POST …/regression/walk/run` (removed, not 410);
  - the target `regression_walk` and its handler; `regression_for(target_type=)`;
  - web: `WalkPlan`, `WalkRoute`, `WalkRunResult`, `UNCOVERED_REASONS`, `walkPlan`/`runWalk` and the wizard tile;
  - fixtures `testing/walk-plan.json` (deleted) and `schedules/schedule-regression-walk.json` (replaced).
- **Kept:** `HANDOFF_COST`, the Dijkstra (`_Graph`, `_Paths`), `usable_transitions`, `_transition_step`, the
  ride-along slot logic (now `FlowRoutes.slot`), the flow rows (`walk_route_rows` → `pack_flow_rows`), `RouteRun`
  with ride-along and after-check, `as_routed_plan` (for packs), `RouteService._marked`, the execution-kind plumbing.

### 10.9 Consumers touched (L-094)

| Side | Consumer | Now |
|---|---|---|
| Writer | `RegressionPackStore` · `RegressionPackService` (writes validated) · `start_pack` · `_launch` (pack branch) · `finalizer._graph_rows` → `pack_flow_rows` → `ExecutionStore.finish` · `record_evidence(source='pack')` · `proposals._rewrite_flows` | write packs, flows, pack runs, their rows and evidence |
| Backend, updated | `ExecutionStore` (`VALID_EXECUTION_KINDS`, `PACK_EXECUTION_KIND`, `create(pack_id=)`, `by_status`/`latest(pack_id=)`, `_result_row`, `finish`) · `flow_store.ARRIVAL_SOURCES` · `flow_model` (`ELIGIBILITY_REASONS`, `ride_along_eligibility(on_flow=)`) · `TestDesignStore.case_flow(flow_routes=)`/`_case_flow`/`_regression_routes` · `route_service` (`as_routed_plan`, imports) · `routed._INSTANCE_RE` · `execution_service` (`GLOBAL_TIMEOUT_S`, `packs`, `_routed_problems`, `detail`, `_summary`) · `api/testflow` (routes, `RUN_KINDS`, `_RUN_TITLES`) · `schedule_store` · `schedule_targets` · `schedule_routes` (`_names`, `_target`, `_check_regression`) · `scheduler` docstring · `regression_service` (`regression_pointer`, `pack_pointer`) · `app_signals` · docstrings in `api/app.py`, `api/testdesign.py`, `flow_lifecycle.py` | learn packs |
| Backend, unchanged and right | `ExecutionStore.results`/`step_outcomes` (a step's parent is its flow row by `scenario_key`) · `case_history` and the case `last_result` · `scheduler._EXECUTION_OUTCOME` · schedule history credits · `finalizer._promote_actions` · `_automation` · `prunable` · the `test-execution` workflow · `RegressionService` (suite only, D12) · `services/testimpact` · story verification (`verification`) | — |
| Web, updated | `types/testing.ts` · `types/schedules.ts` · `types/applications.ts` · `lib/api/testing.ts` · `ExecutionsView` (`KIND_LABEL`, the kind filter) · `ExecutionPage` (comment) · `features/schedules/{wizard-model, logic, ScheduleWizardPage, ScheduleDetailPage}` · `phase57-contract.ts` · `contract.test.ts` · `phase54-` and `phase56-contract.test.ts` · `outcomes.json` · `dev/mockups/phase56` (type + one assertion) | typed and shown |
| Web, not yet a consumer | the Regression page, the Flow map's *Add to regression*, the Last run picker over pack runs, `AppCard` showing `source`, a pack picker in the wizard | 57-11 |
| Event kinds | none added (L-005) | — |

### 10.10 Tests, gates and review

- **New or rewritten tests:**
  - `test_testexec_planner.py`: the walk section was replaced by 14 tests and a 13-row validation table: propose
    (cheapest, hand-back with no empty session, determinism with and without `via`, five no-route reasons; D45: the
    approve happy path through `via [submitted, approved]` is one flow, officer → approver → officer, and without
    `via` the cheapest route stays; every failing leg named), alternatives that keep the route
    connected (one and two roles), every issue kind, role path read or asked, a role-less app, a repeated
    transition, ride-along placement and order, the floor and coverage.
  - `test_regression_packs.py` (new): keys under the lock, CAS and retired freeze, the end-state rewrite.
  - `test_flow_api.py`: every pack route with its fixture (the proposal fixture passes a via state, so it carries an
    alternative), the cheapest route without `via`, a failing leg's 400, list = get, eligibility on a valid flow of an active pack
    (and lost when the flow goes stale or the pack is retired), validation on write and on read, route order, the
    merge/split/deprecate rewrites, and `outcomes.json`.
  - `test_testexec_orchestrator.py`: a pack run through the real `RunManager._finalize` (two flows, a ride-along, a
    broken transition Blocking only its flow, a broken flow reported Blocked), a stale flow reported Stale (M2), and
    the refusals.
  - Also: `test_scheduler.py` (the handler, one per pack); `test_schedules_api.py` (the target and its fixture, 409,
    422, the old type refused); `test_testexec_store.py`; `test_flow_migration.py`; `test_phase56_api.py` (Home
    source); `test_testexec_routed.py` (`RF-` keys, golden regenerated); `test_flow_index.py` (source `pack`); web
    `schedules.test.tsx` (+3).
- **Mutation checks (L-110)**, each on its own copy of the package under `/tmp/57-14-mut` (never `git checkout`;
  scripts `run.py`, `run2.py`): 14 mutations, 14 killed. They cover: the connection check; the hand-off from
  `@start`; one schedule per pack; retired packs or invalid flows carrying riders; a broken flow skipped silently; a
  retired pack's schedule running; the busy check per app instead of per pack (running and queued); a split moving
  every end state; no rewrite on merge; the suite before the pack on Home; a stale not-run flow read as Blocked; an
  alternative of any role; a role-less second session. The reviewer ran 12 of its own on `git archive 33ce1536`; its
  two survivors became M2 and m1, now killed. D45 (`run3.py`): 5 more, 5 killed — `via` ignored; each leg restarting
  at `@start` instead of where the last arrived; `via` out of order; a leg's name dropped from the error; the API
  dropping `via`.
- **Gates:**
  - Baseline at `51db7566`: pytest **2740 passed, 4 skipped, 1 deselected**.
  - At `33ce1536` (dev and reviewer): **2762 passed, 4 skipped, 1 deselected**.
  - At `ee386e56` (after the review fixes): **2763 passed, 4 skipped, 1 deselected** (18m14s).
  - At `b7be40c6`: **2765 passed, 4 skipped, 1 deselected** (17m55s); web lint 0 errors / 20 warnings, typecheck clean, vitest 95 files / 1311.
  - `ruff check genesis` clean.
  - Web: lint 0 errors / 20 warnings (baseline), typecheck clean, vitest **95 files / 1311** passed; each bundle
    commit was followed by a fresh build that changed nothing.
- **Review** (`reviews/57-14-review.md`, round 1 on `33ce1536`): **NEEDS_CHANGES**.
  - M1, propose cannot reach a dependent end state: settled by the user as **D45** (option a, via states), built in
    `b7be40c6` (§10.4).
- **Review round 2** (same report, "## Round 2", on `33ce1536..b7be40c6`): **SHIP**. Every round-1 finding resolved;
  D45 matches §3; the reviewer reproduced 2765 / 4 / 1, web 95 / 1311 and an identical bundle, and ran 8 mutations of
  its own (6 killed, 1 equivalent, 1 survivor → R2-m1). R2-m1 (no test for "the next leg starts as the role that
  arrived") and R2-n1 (three stale docstrings) are done in `71d020df` (the reviewer's case as a test; the mutation
  "a next leg may start as any role" now fails it). R2-n2 (this As built's 57-12 note) is fixed below.
  - M2, no test for a stale not-run flow: fixed.
  - m1, alternatives' role filter untested: fixed.
  - m2, the wizard showed no message on `target.pack_id`: fixed.
  - m3, the case DTO needs `ensure_current` before it reads: no change; a note for 57-11.
  - n1, role-less second session: fixed. n2, the private `_pack`: now `pack_row`.
  - n3, this As built: written.

### 10.11 The §9 proof — deferred to 57-12 (A9), exact steps

**Run at 57-12 A9 (2026-12-06): PARTIAL.** It ran on a store copy at :8792 with QA = merge-assist-dev (the user's
sign-off), and was adapted by the user because the app has no approval step: the officer assigns a document-upload
task, the specialist completes it, and the officer sees it completed.
- **Passed:**
  - D45 `via`: a valid 20-step route, `role_path` officer → specialist → officer, two hand-offs at `@start`;
    without `via` it is the officer's direct route.
  - Packs RP-000002 and RP-000003, `request_cost` 1 each.
  - The read-only TC-000001 rode along in TE-000016 at no extra request; the mutating TC-000003 is ineligible.
  - Pack B ran on its own instance (TE-000018).
  - After retiring ACT-000013: `broken`, 400 "has no valid flow", then Blocked (`prerequisite`) beside a valid flow
    (TE-000019).
  - A failing flow costs 2 requests.
- **Failed:** TE-000016 stopped at the specialist's *open task*, by finding F9: a data-bearing heading in a screen
  fingerprint. The hand-off itself carried the run's data.

Evidence: `evidence/57-12/a9-*.json`.

**Re-run at 57-12 part 3 (2026-12-07, the 57-15 build): FAIL on P3-F3; stopped by the user.** Fresh store copy
`~/.genesis-57-12b` at :8792, QA = merge-assist-dev on the copy only (D48 extended). Same adapted flow (R1 officer
assigns the document task, R2 specialist completes it, R3 officer sees it).
- **Passed:**
  - R2 recorded with *This flow continues another role's data* (D52): its replay was skipped, not failed, and its
    transitions entered accepted (F8, D50). F9: the heading holding the PIID typed in R2 was dropped and flagged.
  - D45 `via`: to `my-activities:task-completed` via `evaluation-summary:task-assigned` proposes a valid 14-step
    route, `role_path` officer → specialist.
- **Failed:** R3 reused the Evaluations-link action ACT-000002 from the officer's home. An action holds one `from`,
  so applying R3 would replace R1's `submitted → evaluations:open` and no route could go from *submitted* onward
  (P3-F3, major, a spec decision). The user discarded R3 and stopped A9.
- **Not run:** the pack run end to end, D50's verification by a pack run, F9 at a real checkpoint, R3. Part 2's
  ride-along, pack B, broken-flow and retry-cost results were not re-run.

Evidence: `evidence/57-12/part3/a9-*.json`.

**Re-run at 57-12 part 4 (2026-12-08, the 57-16 build): PASS under hand edits; the product part FAILS on P4-F5
(blocker) and P4-F6 (major).** Fresh store copy `~/.genesis-57-12c` at :8792, QA = **GAM Test** (the real QA;
ADR-082, no deviation). Same adapted flow, built on v32 from an emptied library.
- **Passed:**
  - R2 (capture 19) with *This flow continues another role's data*: replay skipped, not failed; entered accepted
    (D52, F8). F9: no typed value in a landmark.
  - R3 (capture 21) reusing the Evaluations link ACT-000014 from the officer's home: the review said it adds the start
    state '@start' and keeps the others; after the apply both pairs are verified (D53; P3-F3 fixed).
  - D45 `via`: RF-000001 to `evaluation-tasks:task-done` via `evaluation-created:submitted`,
    `evaluation-summary:task-assigned`, `my-activities:task-completed`: valid, 17 pair-key steps, officer →
    specialist → officer, both pairs of ACT-000014 in one flow; added from the Flow map to RP-000001, `request_cost` 1.
  - TE-000013: one request, all 18 steps passed (shown Unverified, D21); the specialist found that run's task and the
    officer that run's evaluation through the route's data (D22, under the hand edits); D50: R2's transitions verified
    by the pack run; F9 at the real checkpoints; TC-000001 rode along at no extra request; TC-000003 (mutating)
    ineligible. TE-000014: Passed.
  - Pack B (RP-000002: the Cancel flow and a list flow), TE-000015 with the list search broken on the copy: the Cancel
    flow passed on its own request; only the list flow failed. A failing flow runs twice (retry cost: 2 attempts, 2
    records).
- **Under hand edits (P4-F5, P4-F6):** the planner fixes every recorded default as an input, so no route step gets an
  earlier step's output; on the copy the search, the task lookup and the task name were edited to take route data, and
  the flow needed `evaluation-created:submitted` as an extra via state, because the cheapest route skipped the create.
  The product cannot yet build this flow from recordings alone.
- **Not re-run:** the broken-by-retire path (part 2 passed it).

Evidence: `evidence/57-12/part4/a9-*.json`.

**Re-run at 57-12 part 5 (2026-12-09, the 57-17 build): NOT RUN, blocked at its first recording by P5-F1
(blocker).** Fresh store copy `~/.genesis-57-12d` at :8792, QA = GAM Test (ADR-082). The base recording (the officer
from the site home: create with the marks *form-open*, *filled*, *submitted*; capture 8) split correctly at the marks
and its fill step outputs `solicitationPiid` (D56's replay outputs), but it cannot be applied: Genesis flags every
state unreachable, and *Re-run segment* gives the same shape. With no base flow, none of R1–R3, the links, the pack
flow through the create (D57) or the pack runs could be recorded or run.
- **Why:** action-capture requires a state on every screen the recording passes (the site home included) and, new in
  0.7.0, that every proposed state is an action's `from` or `to`, so the agent starts the first action at the home
  state instead of `@start`; Genesis's new check walks only from `@start`, which reaches nothing. Owner 57-17
  (P4-F1); a genesis-spec decision (the start screen's state counts as `@start`, or the start screen needs no state).
- **Still open from part 4:** the product has no way to link a value across roles in the capture review (the
  specialist's task lookup takes the officer's output); the review's link options come only from the same
  recording's earlier steps (`capture_checks.input_links`). Not exercised live (blocked earlier); recorded for the
  next re-run.

Evidence: `evidence/57-12/part5/base-capture8-*.json`.

**Re-run at 57-12 part 6 (2026-12-10, the 57-18 + 57-19 build): FAIL on "no hand edits" at the upload (P6-F1,
major); everything before it PASSES with no hand edit.** Fresh store copy `~/.genesis-57-12e` at :8792, QA = GAM Test
(ADR-082). Built from recordings only: the first recording (capture 9, the officer from the site home, the landing
declared), R1 (capture 12, Record from here from *submitted*: list, search, open, add task) and R2 (capture 13, the
specialist from the site home, *continues another role's data*: search the task, open it, upload, submit).
- **Passed:**
  - The start route's PIID link: the search takes `solicitationPiid` (proposed on equal value, accepted).
  - R2's link to the officer's `taskName` (D60): offered under *Earlier outputs*, chosen for the search and the open.
  - D57: `flows/propose` to `my-activities:completed-task` with **no via** is valid, 13 steps, officer → specialist,
    the create first (part 4 needed a via state).
  - Pack A (RP-000002, built by the user from the Flow map), TE-000013 and TE-000014: the landing checked at both
    session starts, every link fed from this run's data, every picked state check passed at its arrival, TC-000001
    rode along, TC-000003 ineligible.
  - The officer's final case on My activities after the hand-back (TS-000026, TE-000015): the hand-back step reloads
    the site, checks the landing and runs TC-000002; passed; the landing state and R2's search verified (D50).
  - Pack B (RP-000003 by the user, RP-000004 by the reviewer: the LPTA create and the Best Value branch) on its own
    requests (TE-000016, TE-000017); with ACT-000014 broken on the copy only its flow failed, 2 attempts (TE-000018).
- **Failed:** the specialist's upload. The action passes the bare file name, not `fixture()` (TE-000013); with that
  fixed on the copy (`7724495`, the one hand edit) the guessed label finds no field, since the QA upload field has
  no label and apwt cannot address one (TE-000014).
- **Not run:** a task completed by a run and the `completed-task` arrival; R2's last two transitions verified.
- **After A6's break:** `create-evaluation:filled` is stale and nothing can revalidate it, so RF-000001 and RF-000004
  read stale and are skipped (P6-F2).

Evidence: `evidence/57-12/part6/a9-*.json`.

On QA only, as the app's test users (ADR-082); the fleet is untouched (D38). This replaces 57-10 §6.8, whose walk
routes are gone.

1. **Store copy and own port:** as 57-08 §8.9 step 1. Make a fresh online backup (`sqlite3 ~/.genesis/genesis.db
   ".backup ~/.genesis-57-08/genesis.db"`, L-125), run `genesis serve --port 8792` with `GENESIS_STATE_DIR` on the
   copy, and check the port first (`lsof -nP -iTCP:8792 -sTCP:LISTEN`). The copy migrates to v31 with the amended
   m0031 (no old v31 copy exists, reviewer). Install genesis-workflows `master`'s `test-execution` and
   `action-capture` on :8792.
2. **apwt 0.4.0 in the workspace copy:** 57-08 §8.9 step 2 (never commit the tarball to genesis).
3. **The graph, two roles** (headed recording, 57-07). As the officer: create → fill (mark *filled*) → Submit (mark
   *submitted*); from *filled*, Record from here → Cancel (mark *cancelled*). As the approver: open the task (mark
   *task*) → Approve (mark *approved*). As the officer: open the record from the list (mark *result:approved*). Apply
   each capture. Check `GET http://127.0.0.1:8792/api/applications/<app>/testing/flow-graph`: the transitions and
   their roles.
4. **Pack A, the approve happy path, one flow.**
   - `POST …/testing/regression/packs {"name": "Approve"}`.
   - `POST …/regression/flows/propose {"end_state": "<result screen>:approved", "via": ["<summary>:submitted",
     "<task screen>:approved"]}` (D45). Expect one route create → fill → submit → open task → approve → open result,
     `role_path` officer → approver → officer, two hand-offs at `@start`, `status: valid`, no issue. (Without `via`
     the proposal is the officer opening the result directly: note it, do not add it.)
   - `POST …/regression/packs/<A>/flows` with that list → 201 `RF-…`.
   - The Cancel branch is **not** in pack A.
5. **Pack B, the Cancel flow:** propose to *cancelled* (create → fill → Cancel); add it to pack B.
6. **Run A:** `POST …/regression/packs/<A>/run` (Run is the approval). Expect `request_cost` 1 and one instance
   `RF-…`. Wait for `GET …/testing/executions/<TE>` to end. Expect one request (one record created on QA), the
   approver's step on that same record, and the officer's final checkpoint passing on the approved request (Passed,
   or Unverified on accepted elements, D21). Read `GET …/testing/runs?kind=pack` and `runs/<TE>/steps`: instance key
   `RF-…`, `role_path` officer → approver → officer.
7. **Run B:** `POST …/regression/packs/<B>/run`. Expect its own new request (a second record); A's record is
   untouched.
8. **A broken flow:** in the workspace copy, retire or edit the Cancel action so its transition leaves the index, and
   commit. `GET …/regression/packs/<B>` shows the flow `broken` with its reason. Run B → 400 "has no valid flow". Add
   a valid flow to B and run again: the broken flow's row is Blocked (`prerequisite`) with its reason, and the valid
   one runs.
9. **Evidence and clean-up:** keep the execution keys and the pack JSON. Scrub report folders (L-105). Check that no
   browser is left (`ps -A -ww | grep -c ms-playwright`, L-104/L-107). Stop :8792 and delete the store copy (it holds
   secrets).

### 10.12 Decisions and deviations

- **No ADR deviation.** Program only (ADR-081); QA only, with Run as the approval (ADR-082); one schedule model, with
  the target amendment written at write-back (ADR-087); retire, not delete (ADR-078 style).

1. **The kind is renamed, not aliased:** `walk` → `regression_pack`, the runs-list kind `pack`, the evidence source
   `pack`. Nothing had shipped, and one name per concept is simpler than an alias.
2. **A flow's instance key is its flow key `RF-<n>` with no `.n` suffix.** A flow belongs to one pack and runs once
   per pack run, so its key is unique in an execution.
3. **A flow's status is computed on every read, never stored.** It always describes HEAD and needs no stale stored
   flag. What a graph edit rewrites is the end state, because steps are transition keys and those never change.
4. **The write path stores only `valid` flows; a stale route is refused too.** A person adds what can run now.
5. **`role_path` is stored and checked against the sessions.** The steps imply where sessions start; the path says
   who runs a session whose steps name no role.
6. **Alternatives are broader than parallel edges:** a span may be replaced by one transition from an earlier state
   of the same session (for example a data setup for its actions). They still cannot add steps (M1).
7. **Propose with `steps`** re-reads an adjusted list (never 400) so the client can show issues while editing.
8. **A pack-run execution names its pack in a column** (`regression_pack_id`), not only in `selection`. The handler's
   busy check and `last_run` read a durable column (L-124), and `set_running` replaces `selection` at launch.
9. **Home: a pack run of any age wins over a newer suite run.** D43 (12) reads "when the app has one".
10. **The wizard got the minimum for the new target** (display, edit, deep link, the refusal message), not a pack
    picker: the views are 57-11's.
11. **The service calls `ensure_current` on every call**, besides the API's `_current`, so direct callers (the
    scheduler, tests) validate against HEAD too.

12. **Review M1 → D45 (user, 2026-12-05): via states.** Each leg takes its cheapest arrival on its own (not one
    search over all legs, as D45 asks); a leg whose cheapest arrival leaves a later leg with no route reports that
    later leg, and adding a via state is the person's way out. Without `via` the old single-leg proposal and its
    messages are kept on purpose, so the behaviour is explicit.

### 10.13 Lesson candidates

1. **A loop that restores fixtures whose diff is "only timestamps" must compare with HEAD, not the index.** A
   `git mv` staged the old walk content under the new name, so `git checkout -- <file>` put the walk fixture back over
   the regenerated pack one. The web contract test caught it.
2. **Adding a column to a table served as `dict(row)` changes every fixture of that DTO** (8 execution fixtures here).
   Insert the key with a load → insert → dump in the recorder's own format (asserted byte-equal before the edit)
   rather than regenerating. Regenerating churned ids, commits and times, and broke web tests that pin fixture values.
3. **A cheapest-path proposal over a graph without data dependencies proposes routes that skip the work the end state
   needs.** This is the D41b problem in another form: before offering "the cheapest route" as a test, check it on a
   flow whose end state depends on another role (review M1).
4. **In this agent shell a `run_in_background` command was killed at the tool's timeout.** A detached `nohup … &`
   survived, and `ps` confirmed it. The first baseline died at 7 % without any message.

### 10.14 Notes for 57-11..57-13

- **57-11 (pages):**
  - The Regression page reads `packs`, `pack`, `runPack` (409 `{detail, problems}`, 400 `{detail, problems}`),
    `retirePack` and `updatePack`.
  - The Flow map's *Add to regression* on an end state calls `proposeFlow`. It shows the steps with `role_path`
    (roles can repeat), offers each step's `alternatives` (splice by `replaces`), re-reads with `proposeFlow({…,
    steps, role_path})`, and adds with `addFlow` (400 `FlowInvalidBody`: show `issues` by `index`).
  - D45: after the end state the person adds the states the flow must pass, in order (`proposeFlow({end_state, via})`);
    a 400 names the leg (`leg N (from → to): …`), so show which via state to change. Without via states the
    proposal is the plain cheapest route; say so before the person adds it.
  - A pack schedule: link `/schedules/new?target=regression_pack&app=<uuid>&pack=<id>` (the wizard summary shows
    `#<id>` until the name is passed).
  - Last run picker: `runs?kind=pack`, instance keys `RF-<n>`; a flow row has `case_key` null and no `step_kind`.
  - `AppCard` may show `regression.source`. Coverage is information, never a failure.
  - Keep calling `_flow_current` before case reads (review m3).
- **57-12 (acceptance):** run §10.11 (A9); it replaces 57-10 §6.8. A9 builds the approve flow with `via` (D45),
  §10.11 step 4. 57-10 §6.13's two questions are void for regression (no walk).
- **57-13 (release):** genesis-docs writes:
  - the ADR-087 amendment (target `regression_pack`, one per pack; `regression_walk` never shipped);
  - D43 into ADR-096 (replacing the walk clause);
  - m0031 now holds packs (D38).
  Vendor playwright-appian 0.4.0 and give it one CI-image run (L-112).

### 10.15 Code-map changes (bible/03, for genesis-docs)

- `kb/regression_packs.py` (new): `RegressionPackStore`, `PackError`, `PackNotFound`, `FLOW_KEY_PATTERN`.
- `testexec/pack_service.py` (new): `RegressionPackService` (`list`, `get`, `propose`, `create_pack`, `update_pack`,
  `retire_pack`, `add_flow`, `update_flow`, `delete_flow`, `run_plan`, `pack_row`), `regression_routes`, `validated`,
  `FlowInvalid`.
- `testexec/planner.py`: − the walk; + `FLOW_STATUSES`, `FLOW_ISSUE_KINDS`, `FlowProposalError`, `flow_roles`,
  `validate_flow`, `step_alternatives`, `propose_flow`, `FlowRoutes` (`slot`), `flow_routes`, `flow_coverage`,
  `pack_plan`.
- `testexec/execution_service.py`: `packs`, `orchestrate_pack`, `start_pack`; `_launch` pack branch.
- `testexec/graph_adapter.py`: `pack_flow_rows` (was `walk_route_rows`, + `not_run` rows).
- `testexec/proposals.py`: `_rewrite_flows`. `testexec/routed.py`: `_INSTANCE_RE` takes `RF-<n>`.
- `testexec/route_service.py`: `as_routed_plan` for packs; `walk_plan` removed.
- `kb/testexec_store.py`: `regression_pack` kind and `PACK_EXECUTION_KIND`; `create(pack_id=)`; pack filters.
- `kb/flow_model.py`: `not-on-regression-flow`, `ride_along_eligibility(on_flow=)`.
- `kb/testdesign.py`: `case_flow(flow_routes=)`, `_regression_routes`. `kb/app_signals.py`: `regression.source`.
- `api/testflow.py`: the pack routes. `runtime/schedule_store.py`: `regression_pack`, `pack_schedule_for`.
- `runtime/schedule_targets.py`: `_regression_pack`. `testexec/regression_service.py`: `pack_pointer`.
- Web: `types/testing.ts` (the pack types), `types/schedules.ts`, `types/applications.ts`, `lib/api/testing.ts`,
  `features/schedules/*`. Fixtures `testing/regression-*.json`, `schedules/schedule-regression-pack.json`.

### Resume note

None: 57-14 is complete (see the status line and §10.10).

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-081", "ADR-082", "ADR-087"]
lessons  = ["L-011", "L-039", "L-091", "L-094", "L-096", "L-103", "L-110", "L-122", "L-124"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-10-regression-walk.md", "tracker:specs/phase-57-test-flow-model/57-08-route-planner-and-execution.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/kb/testexec_store.py", "genesis/genesis/api/testflow.py"]
upstream = ["57-08", "57-10"]
```
