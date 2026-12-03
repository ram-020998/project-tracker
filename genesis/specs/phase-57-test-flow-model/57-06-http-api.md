# 57-06 — HTTP API: flow graph, inspector, plans, eligibility, fixtures, outcomes

> **Status:** BUILT 2026-12-04 (genesis `b849f4eb` + `f8883bbd` + `85709819`, local), review SHIP; see §4. SPEC-DRAFTED 2026-12-02; 57-03 verdict folded in 2026-12-03 (D33–D36: plan warnings and cost, per-step outcomes, runs list, flag resolutions). Repo: genesis (`genesis/api/testing.py`, `genesis/api/testdesign.py`,
> `web/src/types/testing.ts`, `web/src/lib/api/testing.ts`, golden fixtures). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-05 and before 57-07..57-11, which build on these
> shapes; 57-03's verdict may add fields. Owns the contract table, the web types and the golden fixtures (L-011). All
> routes under `/api` (ADR-028); every change is **additive** for existing callers.

## 1. Contract table

App-scoped routes live under `/applications/{app_uuid}/testing/…` (as Phase 51's). Register specific paths before
generic `{id}` ones and prove the order by behaviour (L-096).

| Route | Shape (summary) | Sub-spec |
|---|---|---|
| `GET …/flow-graph?group=&depth=` | `{groups: [{id, kind: app\|site_page\|record_type\|screen, label, parent, counts}], screens: [...], states: [{key, screen, name, lifecycle, route_verified, case_count, regression_count, issues}], transitions: [{id, from, to, action_key, role, lifecycle}], issues: [...], index_at}`; `group`/`depth` return one level for large graphs (L-034) | 57-11 |
| `GET …/screens/{key}` | screen + fingerprint in plain fields + states + KB objects resolved from its stubs (57-05 §6) | 57-11 |
| `GET …/states/{screen}:{state}` | inspector: assertions (names), cases (id, key, title, scenario keys, regression mark), in/out transitions with role, provenance, lifecycle, evidence summary | 57-11 |
| `POST …/graph-proposals` `{kind: merge\|split\|deprecate, …}` | creates a reviewable proposal (same review/apply path as captures, 57-07 §5); never edits files directly (D13) | 57-07 |
| `POST …/recordings` (existing) | body gains optional `from_state: "<screen>:<state>"` (Record from here) | 57-08 |
| `GET …/fixtures`, `POST …/fixtures/{key}/check` | fixtures + last validation; a check runs discovery on QA (program-opened session) | 57-08 |
| `GET /test-scenarios/{id}/plan` | `{instances: [{key, role_path, route: [transition ids], cases: [case ids in order], fixtures, creates_data}], instance_count, request_cost, warnings: [{kind: mutating_on_fixture, case_id, fixture}], unbound: [{case_id, target_screen, nearest_state}], not_plannable: [{case_id, reason}], legacy: [case ids], blocked_reasons: [...]}` — computed, never stored; `request_cost` = instances whose route passes a data-creating transition (D36); the fixture warning is D33 | 57-08 |
| `POST /test-scenarios/{id}/run` (existing run path) | unchanged request; the result uses the D17 outcome model | 57-08 |
| `GET …/regression/walk-plan` | `{routes: [...], coverage: {states: {covered, total}, transitions: {covered, total}}, ride_along: [{case_id, state, route}], ineligible_marked: [{case_id, reason}]}` | 57-10 |
| `POST …/regression/walk/run` | starts a walk execution | 57-10 |
| `PUT /test-cases/{id}/regression-mark` `{marked: bool}` | returns the case with `eligibility: {eligible, state?, reason?}` | 57-10 |
| `GET /test-cases/{id}` and every list carrying cases | gain `binding: {status: bound\|unbound\|legacy, state?, effect?, data?, fixtures?}`, `target_screen`, `regression_marked`, `eligibility` (list = get, L-039) | 57-09, 57-10 |
| `PATCH /test-cases/{id}` (existing) | accepts `target_screen` | 57-09 |
| Execution results (existing executions API) | each case/transition result gains `outcome ∈ {passed, failed, blocked, unverified, stale, skipped}` and `cause ∈ {assertion, infrastructure, state_corruption, prerequisite, fixture, unbound, null}` beside the old status, which keeps its old values for old clients (L-081). **Outcomes are keyed per route step** (`instance key, step index, transition or case id`), never per state: a state reached on two routes can be Passed on one and Blocked on the other (D35) | 57-08 |
| `GET …/testing/runs?kind=walk\|scenario&limit=` | the application's executions, newest first: `{id, kind, title, started_at, status, summary}`; with `?id=` (or `GET …/testing/runs/{id}/steps`) the per-route-step outcomes the *Last run* overlay draws (D35) | 57-08, 57-11 |
| Capture proposal accept (existing Phase 51 review routes) | each proposal carries `flags: [{kind, message, resolution_options}]`; accept is refused (409 `flag_open`) while a flag is unresolved; the request carries the chosen `resolution` per flag (reuse instead · update fingerprint · new screen + landmark · record type + landmark · acknowledge · distinct · merge); *accept all* is refused while any flag is open (D34) | 57-07 |

## 2. Rules

- **Inputs from 57-05 As built (§8.5, §8.13):** every read calls `FlowIndexService.ensure_current(app)` first;
  `FlowIndexUnavailable` → 409 `index_stale` (or 503 when the reader cannot run) carrying the stored `error_text`.
  Serve `FlowIndexStore.screens / transitions / bindings / fixtures / issues / evidence / index_state`; issues carry
  `element_kind` / `element_key` (`screen` = key, `state` = `screen:state`, `transition` = `action:ACT-…` /
  `setup:DS-…`, `binding` = `case:TC-…`, `fixture` = key) and `severity`. Call `store.revalidate(app)` after a retire
  or restore (57-05 review m4). Add `ContractField.default` to the web types and fixtures (57-05 review n2), and expose
  `capture_id`, `target_screen_json` and `regression_marked` with their web types (L-011).
- **Outcome list:** one backend list; the web list and the golden fixtures are tested against it both ways (L-122);
  the dev lists every consumer, backend and web (Workbench Verification, Runs, run detail, regression page, story
  verification finalizer, Home's regression badge, schedules), and updates or opts out each (L-094).
- **Plans are computed**, read-only, and cheap enough for a page load; a plan that needs a QA call (fixture check) says
  so and does not call QA itself.
- **Errors:** house shape; a stale index answers 409 `index_stale` with the index time, and the client offers re-index.
- **No agent tools:** none of these routes is exposed to chat (ADR-031, ADR-033).

## 3. Tests

Route-order behaviour tests (L-096); list = get parity (L-039); fixtures from real responses on a fixture workspace
(L-011); outcome parity both ways (L-122); old clients: executions without the new fields still parse.

## 4. As built

*(genesis-dev, 2026-12-04. Base: genesis `master` `e5a4df53`. No version bump, tag or push: the release is 57-13.
The fleet was not restarted (D38); no live check was needed, every route ran through the full app in tests.)*
**Status: built and reviewed (SHIP at `85709819`).**

### 4.1 Commits (genesis `master`, local, not pushed)

| Commit | What |
|---|---|
| `b849f4eb` | The contract: `api/testflow.py`, `kb/flow_views.py`, `kb/result_outcomes.py`, the case flow fields, capture flags and `flag_open`, `from_state`, `target_screen`, the regression mark, `capture_id`, revalidate after retire/restore, web types + client calls, golden fixtures, tests |
| `f8883bbd` | `web/static` rebuilt (71 files; `testingApi` gained calls). Checked with `git show --stat` after the build; a fresh build later left `git status` empty (L-089) |
| `85709819` | Review round 1: M1, m1–m5, n1–n3 (§4.7). No `web/static` change (types and test-only code) |

project-tracker: the local commit with this As built and `reviews/57-06-review.md`.

### 4.2 The contract table as built

App-scoped paths are under `/api/applications/{app_uuid}/testing/`. Routes marked **501** answer
`{detail, error: "not_implemented_yet", sub_spec}` (§4.3). Every row marked *index read* calls
`FlowIndexService.ensure_current(app)` first; if that fails it answers 409
`{detail, error: "index_stale", indexed_at, error_text}` when an older index exists, else 503
`{detail, error: "index_unavailable", error_text}`. An app with no workspace answers 200 with an empty graph.

| Route | Shape as built | Web type / fixture |
|---|---|---|
| `GET …/flow-graph?group=&depth=` *(index read)* | `{root, groups: [{id, kind: app\|site_page\|record_type\|screen, label, parent, counts: {screens, states, cases, regression, issues}, in_view}], screens: [{key, name, group, lifecycle, deprecated, record_type_key, issues}], states: [{key, screen, name, lifecycle, deprecated, route_verified, case_count, regression_count, issues}], transitions: [{id, from, to, kind, action_key, role, lifecycle}], group_edges: [{from, to, count}], issues, index_at}`. Group ids: `app`, `site_page:<site>/<page>` (or `site_page:<site>`), `record_type:<key>`, `screen:<key>`. `group` = the root of the slice (404 if unknown), `depth` = levels below it (400 if negative). States and transitions come only from inside the slice. A transition that leaves it is merged by count into `group_edges` between the nearest visible nodes, and the neighbour's top-level group is returned with `in_view: false` (D31's dimmed cards). `issues` is every issue of the application, also for a slice; each state and screen carries its own | `FlowGraph` · `flow-graph`, `flow-graph-group`, `flow-graph-issues` |
| `POST …/flow-index/reindex` (**added**, the client's answer to `index_stale`) | `{commit, counts: {screens, states, transitions, bindings, fixtures}, issues, index_at}`; on failure 409/503 built from the stored row (one scan, never two) | `FlowReindexResult` · `flow-reindex` |
| `GET …/screens/{key}` *(index read)* | `{screen: {key, name, group, lifecycle, deprecated, path, fingerprint, place_path, area, overlay, headings, sections, record_type: {key, name, in_kb} \| null, states: [{key, name, lifecycle, deprecated, route_verified, distinct_from}]}, kb_objects: [{object_uuid, type, name}] (KB-confirmed only, L-095), issues (the screen's and its states'), evidence, index_at}`; 404 unknown | `ScreenDetail` · `flow-screen` |
| `GET …/states/{screen}:{state}` *(index read)* | `{state: {key, screen, name, lifecycle, deprecated, route_verified, assertions: {declared, hash}, distinct_from}, screen: {key, name, group, lifecycle}, issues, cases: [{id, key, title, status, regression_marked, scenario_keys, effect, eligibility}], transitions_in, transitions_out, evidence, index_at}`. `evidence` = `{provenance: {capture_id, proposer, source_action, recorded_at, environment, kb_sync_id}, arrivals, passed_arrivals, distinct_data, last_verified_at, last_failure}` or null. The arrivals are counted, never sent. 404 for an unknown or malformed ref | `StateInspector` · `flow-state` |
| `POST …/graph-proposals` `{kind: merge\|split\|deprecate, …}` | **501** (57-07); 422 for another kind | `GraphProposalRequest` |
| `POST …/recordings` (existing) | body gains `from_state`: malformed → 400; valid → **501** (57-08). Without it, unchanged | client `startRecording` |
| `GET …/fixtures` *(index read)* | `{fixtures: [{key, name, role, discover: {action, criteria}, expect_at, expect_known, expect_has_assertions, owner, path, last_check, issues}], index_at}` (`last_check` null until 57-08) | `FlowFixtures` · `flow-fixtures` |
| `POST …/fixtures/{key}/check` *(index read)* | 404 unknown key, else **501** (57-08) | — |
| `GET /test-scenarios/{id}/plan` | 404 unknown scenario, else **501** (57-08). `ScenarioPlan` is typed from the §1 row | `ScenarioPlan` · `error-not-implemented` |
| `POST /test-scenarios/{id}/run` | **not added**: the run path is the existing `POST …/testing/executions` (the §1 row says "existing run path"); its results carry the outcome model below | — |
| `GET …/regression/walk-plan` · `POST …/regression/walk/run` | **501** (57-10). `WalkPlan` is typed from the §1 row, with `routes: unknown[]` until 57-10 | `WalkPlan` |
| `PUT /test-cases/{id}/regression-mark` `{marked}` | `{case}`: the case DTO with `regression_marked` and `eligibility`; 404 unknown. No CAS (a toggle; `row_version` moves) | client `setRegressionMark` · `flow-regression-mark` |
| `GET /test-cases/{id}` and every list carrying cases (suite tree, scenario detail, story cases, object cases, finalize, top-up apply) | each case gains `binding` (`{status: "unbound"}` · `{status: "legacy"}` · `{status: "bound", state, effect, data, fixtures, depends_on}`), `eligibility` (`{eligible: true, state}` · `{eligible: false, reason}`), `target_screen` (`{name, objects: [{object_uuid, object_name, object_type}]}` or null) and `regression_marked`. One builder (`TestDesignStore._case_flow`, two grouped queries) for get and list (L-039). Test Design reads call `ensure_current` best-effort: they never fail on the flow index and read the last index | `CaseDto` · testdesign fixtures, `flow-case` |
| `PATCH /test-cases/{id}` (existing) | accepts `target_screen` (null clears it; objects resolved by `test_impact.resolve_object`, so an unconfirmed UUID is stored as null, L-095) | `CasePatch.target_screen` |
| Execution results (existing executions API, case `last_result`, regression `last_result`) | each scenario and step row gains `outcome` and `cause` beside the unchanged `status` (§4.4) | `ScenarioResult`/`StepResult`/`CaseLastResult` (optional fields, L-081) · `execution-detail`, `flow-case-result` |
| `GET …/runs?kind=walk\|scenario&limit=` | `{runs: [{id, key, kind: walk\|scenario, execution_kind, title, started_at, finished_at, status (old values), summary: {totals, outcomes: {passed…skipped: n}}}]}`, newest first. The kind filter is applied in SQL before the limit. Execution kind `walk` (57-10 adds it) is `walk`; every Phase 51 kind is `scenario`. 400 for another kind | `RunList` · `flow-runs` |
| `GET …/runs/{key}/steps` | `{run: {id, key, kind, status}, steps: [{instance_key, step_index, transition_id, case_id, case_key, scenario_key, setup_instance, status, outcome, cause, error, duration_ms}]}`, keyed per route step, never per state (D35). A legacy run has one route per scenario (`instance_key` = scenario key) and one step per case (`transition_id` null) | `RunSteps` · `flow-run-steps` |
| Capture proposal reads + `POST …/captures/{id}/apply` (existing) | each recording/compose proposal carries `flags: [{kind, message, resolution_options, blocks}]` (`[]` when none), added in `CaptureStore._dto`, so get, list and apply share one shape. Apply and accept-all answer 409 `{detail, problems, error: "flag_open", flags: [{proposal, kind, message, resolution_options}]}` while an accepted proposal has a blocking flag, and nothing is stored. The body gains `resolutions: {proposal: {flag kind: resolution}}`: an unknown proposal, flag or choice → 400; otherwise **501** (57-07) | `CaptureFlag`, `FlagOpenBody`, `FlagResolutions` · `capture-flagged`, `error-flag-open` |
| Library items (existing) | expose `capture_id` (null until 57-07 stamps it) | `LibraryItem.capture_id` |

Flag kinds (`kb/testexec_store.CAPTURE_FLAG_KINDS`, mirrored in the web const `CAPTURE_FLAG_KINDS`). Every kind
except `qa_only_view_tab` blocks Accept. A stored flag of an unknown kind blocks and offers no resolution
(fail closed).

| Kind | Resolutions | Blocks Accept |
|---|---|---|
| `matches_existing_screen` | `reuse_instead`, `new_screen_landmark` | yes |
| `fingerprint_differs` | `update_fingerprint`, `new_screen` | yes |
| `ambiguous_record_type` | `record_type_landmark` | yes |
| `qa_only_view_tab` | `acknowledge` | no |
| `indistinguishable_states` | `distinct`, `merge` | yes |

### 4.3 The 501 stubs (each has a shape test)

These routes exist with their request validation. Their work is a later sub-spec's, and no planner behaviour was
invented here:

| Route | Owner | What answers first |
|---|---|---|
| `GET /test-scenarios/{id}/plan` | 57-08 | 404 unknown scenario |
| `POST …/fixtures/{key}/check` | 57-08 | index read, 404 unknown fixture |
| `POST …/recordings` with `from_state` | 57-08 | 400 malformed ref |
| `POST …/graph-proposals` | 57-07 | 422 unknown kind |
| `POST …/captures/{id}/apply` with `resolutions` | 57-07 | 400 unknown proposal / flag / choice |
| `GET …/regression/walk-plan` | 57-10 | 404 unknown app |
| `POST …/regression/walk/run` | 57-10 | 404 unknown app |

`test_every_flow_route_answers_and_pins_its_contract_fixture` asserts
`(501, "not_implemented_yet", sub_spec)` for each, and records `error-not-implemented.json`.

### 4.4 The one outcome model (D17; L-122, L-081)

- **One home:** `genesis/kb/result_outcomes.py` holds `RESULT_OUTCOMES`, `RESULT_CAUSES`, `LEGACY_RESULT_OUTCOMES`,
  `LEGACY_NOT_RUN_STEP` and `result_outcome(status, *, parent, step)`, the one reader. It is a separate module
  because `kb/testdesign.py` and `kb/testexec_store.py` both use it, and the second imports the first.
- **Legacy mapping:** every row today comes from the Phase 51 (legacy) adapter. 57-08 stores graph outcomes and
  joins this reader.

  | Old status | Outcome / cause |
  |---|---|
  | `passed`, `flaky` | passed |
  | `failed` | failed / null (a legacy row cannot tell an assertion from infrastructure) |
  | `blocked` | blocked / prerequisite |
  | `skipped` | skipped |
  | scenario row `not-run` | blocked / infrastructure (the run never reached it) |
  | step row `not-run` | depends on its scenario row: skipped → skipped; not-run → blocked / infrastructure; otherwise blocked / prerequisite |
  | an unknown status | unverified |

- **Parity both ways:** `web/src/test/fixtures/testing/outcomes.json` is written by
  `test_the_outcome_lists_have_one_home_written_for_the_web`. It holds outcomes, causes, both legacy tables,
  `ELIGIBILITY_REASONS` and `CAPTURE_FLAG_KINDS`. `phase57-contract.ts` compares it with the web consts
  (`RESULT_OUTCOMES`, `RESULT_CAUSES`, `ELIGIBILITY_REASONS`, `CAPTURE_FLAG_KINDS`) using `toEqual`, and pins its keys.
- **Old clients:** `status` keeps its old values everywhere. The web marks `outcome`/`cause` optional on results and
  `last_result`, and `executions.test.tsx` renders an execution that has neither.

**Consumers of execution results (L-094)**, each updated or opted out:

| Side | Consumer | What it does now |
|---|---|---|
| Writer | genesis-workflows `workflows/test-execution/graph.py` (writes `results.json`) and `testexec/finalizer.result_rows`/`outcome` (writes the rows and the execution status/totals) | opt-out: old statuses; 57-08's graph adapter adds outcomes |
| Backend, updated | `ExecutionStore.results` (parent-aware) · `step_outcomes` (new) · `_history` (`scenario_history`/`case_history`) · `TestDesignStore` case `last_result` · `execution_service.detail` (the results tree) · `api/testflow` runs and steps · `regression_service` items' `last_result` (via `scenario_history`) | carry `outcome` + `cause` beside `status` |
| Backend, opt-out (reads `status` or totals) | `regression_service` summary, trend and `pass_rate` · `chat/story_verification_finalizer` (verify/reject; 57-09 brings the ADR-084 mapping) · `verification_service` view and `api/workbench` `verification_active` (execution status) · `api/applications` `regression` field (Home's badge) · the regression schedule job (`testexec/regression_job`, schedules) | unchanged |
| Web, updated | `types/testing.ts` (`ScenarioResult`, `StepResult`, Phase 57 types) · `types/testdesign.ts` (`CaseLastResult`, `CaseDto`) · `lib/api/testing.ts` | typed; no view reads `outcome` yet (57-11) |
| Web, opt-out (read `status`) | `features/testing/ExecutionPage`, `ExecutionsView`, `RegressionView`, `PassRateChart`, `RegressionBadge`, `logic.ts` status labels and tones · `features/test-design/TestCasePage` last-result badge · Workbench `VerificationSection` · `features/applications/app-signals.ts` + `AppCard` (Home) | unchanged |
| Not a consumer | Run detail (a run's own status) · Schedules (`last_run.outcome` is a schedule-fire outcome, another concept) | — |

The reviewer listed "the case and scenario history routes in `api/testing.py`" as a consumer. No such route
exists: the only reader of `scenario_history` is `regression_service` (grep), so it is covered by the row above.

### 4.5 Fixtures (L-011, L-083)

- New, all from real responses through `create_app` on the 57-05 fixture workspace (`tests/test_flow_index.populate`,
  real git and the recorded real scanner):
  - flow: `flow-graph`, `flow-graph-group`, `flow-graph-issues` (after a retire, so `GraphIssue` is pinned),
    `flow-screen`, `flow-state` (both with provenance and one arrival), `flow-fixtures`, `flow-reindex`;
  - cases and runs: `flow-case`, `flow-case-result`, `flow-regression-mark`, `flow-runs`, `flow-run-steps`;
  - captures: `capture-flagged`;
  - errors: `error-flag-open`, `error-index-stale`, `error-index-unavailable`, `error-not-implemented`;
  - lists: `outcomes`.
- Existing fixtures got only their new keys, with old values kept: `capture-*`/`captures` gained `flags`; the
  `library-*`/`job-replay` items gained `capture_id`; `execution-detail` gained `outcome`/`cause`; the testdesign case
  fixtures gained the four flow fields. After review m1, three files changed one value (`cause` →
  null). No other fixture churned.
- `phase57-contract.ts` checks every new fixture with `Exact<T>` key lists. `contract.test.ts` runs those checks with
  its own, so "every fixture file has a check" covers them. `tests/fixtures/testexec/scan-recorded.json` gained one
  recorded scan, of a case without route values, recorded with node.

### 4.6 Tests and gates

- **New: `tests/test_flow_api.py` (35 tests).**
  - Every route once, with its fixture, and all 13 flow routes answered.
  - A 404 on an unknown app.
  - list = get on the get, the suite tree and the story list.
  - The eligibility table, one rule at a time, and eligible → `not-on-walk` after a failed arrival.
  - `target_screen`: KB-confirmed objects only, and null clears it.
  - 409/503 and the Test Design read still answering.
  - Revalidate after an action retire/restore (no commit) and a case retire.
  - Flags: `flag_open` on accept and on accept-all, a non-blocking note, rejecting the flagged proposal passes,
    resolutions 400/501, an unknown kind blocks.
  - `from_state` 400/501.
  - Route order by behaviour: `regression`, `regression/plan`, `regression/walk-plan`, `test-scenarios/{id}` vs
    `…/plan`, `executions` vs `runs` (L-096). The whole-table shadow check in `test_testing_api` covers the new
    routes too.
  - The outcome lists' one home.
  - Old status kept beside the outcome.
  - The parent-status table and the real finalizer's skipped/unreported rows (M1).
  - A failed HEAD is not re-scanned (m2) and re-index scans once (m3).
  - The kind filter runs before the limit (m5).
  - No chat MCP server names a flow route, and no control-server tool is a test tool (ADR-031, ADR-033).
  - `capture_id` on item get and list.
- **Changed:**
  - `test_testing_api`: its Phase 51 every-route check excludes the 57-06 paths (`PHASE_57`); they have their own.
  - `test_testexec_regression._feature` reads ids with SQL, because the m0027 test seeds a v26 store and the case DTO
    now reads m0031 tables.
  - `test_test_design_store`: the query bound went 6→8 and 5→7 (two grouped queries, constant per read).
  - `test_flow_index.env` was split into `populate()`.
  - Web: `features/testing/contract.test.ts`, `features/test-design/contract.test.ts`, `executions.test.tsx`.
- **Gates at `85709819`** (re-run by the reviewer):
  - genesis `pytest -q` (deselecting `tests/test_config.py::test_server_readiness_probe`, the known docker/Colima
    hang): **2601 passed, 4 skipped**;
  - `ruff check genesis`: clean;
  - web `npm run lint`: 0 errors / 20 warnings (baseline); `npm run typecheck`: clean; `npm test`: **95 files,
    1296 passed** (1277 before);
  - a fresh build is identical to `web/static`.
- Not run: CI (local work; L-112 applies at 57-13) and any live check (not needed; D38 respected).

### 4.7 Review (`reviews/57-06-review.md`, genesis-review)

- **Round 1 at `f8883bbd`: NEEDS_CHANGES.**
  - **M1:** a legacy step `not-run` always read blocked/prerequisite, also under a skipped scenario or a run that
    stopped.
  - **m1:** `failed` claimed cause `assertion`.
  - **m2:** a HEAD that could not be indexed was re-scanned on every read.
  - **m3:** re-index scanned twice on failure.
  - **m4:** eligibility reasons and flag kinds had no both-ways parity.
  - **m5:** the walk filter looked only at the newest 200 executions.
  - **m6:** the consumer list was owed.
  - **n1–n3:** small cost and clarity items.
- **Re-review at `85709819`: SHIP.** Every fix has a regression test that fails on the old code. One new nit, n4: a
  git error in `tree_texts` is not remembered like a failed scan; it is a cheap git call. No change was asked.

### 4.8 Decisions and deviations

- **No ADR deviation.** No chat tool reaches these routes (ADR-031, ADR-033). No route calls QA (ADR-082). No
  execution path was added (ADR-081). Lifecycle changes still go through `LifecycleService` (ADR-050).
- **New module `api/testflow.py`.** The spec names `api/testing.py` and `api/testdesign.py`. The flow routes got
  their own module to keep `testing.py` (1000 lines) the Phase 51 table. `not_implemented_yet` lives in `testing.py`
  and is shared. The regression mark and `target_screen` sit with the other test-case routes in `testdesign.py`.
- **Added `POST …/flow-index/reindex`.** §2 says "the client offers re-index", and nothing else could do it.
- **`POST /test-scenarios/{id}/run` not added.** The run path is the existing executions POST.
- **"Assertions (names)" is served as `{declared, hash}`.** The 57-05 contract stores only a hash of the assertions
  function; it has no names. 57-11 should confirm the inspector works with "declared" until a later spec stores
  labels.
- **Eligibility.** The reasons follow the 57-03 case page's words: `retired`, `unbound`, `legacy`,
  `effect-mutating`, `effect-unknown`, `route-values`, `fixture`, `depends-on` (57-10 §2), `not-on-walk`.
  `not-on-walk` is a stand-in: the state or its screen is not plannable or deprecated, or the state, screen or
  binding has a blocking issue. D8 covers every plannable state, so this is where a state falls off the walk until
  57-10's plan exists.
- **Binding status.** `bound` means the current script's binding row exists (its `source_hash` equals the script's
  `content_hash`, L-103). A script without one reads `legacy`, and no script reads `unbound`. A retired case is not
  indexed (57-05 m2), so it reads `legacy`/`unbound` with eligibility `retired`. The same holds briefly for a script
  saved after the last index; `ensure_current` on Test Design reads keeps that window short.
- **409 vs 503.** 409 `index_stale` when an older index exists (it carries `indexed_at`); 503 `index_unavailable`
  when none was ever built.
- **The failed-HEAD memory (m2)** is in process memory. A restart, a HEAD move or an explicit re-index clears it.
- **Legacy outcomes.** The mapping is in §4.4. The runs list's legacy step key is
  `(scenario key, step position, case)`.
- **Capture flags** apply to recording and compose proposals only. Verification proposals carry none.
- **The flag gate is in `ProposalService.apply`,** the only apply path for those captures, so the decisions route
  can still store an "accept" decision. The apply refuses it.
- **No migration.** m0031 is unchanged (D38 allows an amendment; none was needed). The outcome and step-key columns
  for graph results are 57-08's.

### 4.9 Notes for 57-07..57-11

- **57-07:**
  - Raise flags by writing `[{kind, message}]` on a proposal (kinds from `CAPTURE_FLAG_KINDS`). The DTO adds
    `resolution_options`/`blocks`, and `ProposalService.apply` already refuses with `flag_open`.
  - Replace the 501 branch in `capture_apply` (`api/testing.py`) with the resolution apply. `resolution_problems`
    already validates the body.
  - Replace `create_graph_proposal`'s 501 (`api/testflow.py`).
  - A new flag kind goes into `CAPTURE_FLAG_KINDS`, the web const and `outcomes.json` (regenerate it).
  - D39's `kb_stubs_missing` is not a flag here.
- **57-08:**
  - Replace the 501s of `scenario_plan`, `check_fixture` and `start_recording`'s `from_state` branch.
  - `ScenarioPlan` is typed; keep it or change the type and its fixture together.
  - Graph results: store `outcome`/`cause` and the route-step key (instance, step index, transition id), likely as
    columns on `kb_test_results` (m0031 can still be amended under D38). Make `result_outcome` prefer them, and have
    `runs/{key}/steps` fill `transition_id`.
  - Add `unverified`/`stale` where the stores validate values.
- **57-09:** `PATCH /test-cases/{id}` already stores `target_screen` (KB-resolved); write it at Finalize through
  `TestDesignStore.update_case`'s `_target_screen` validation. The verification finalizer must map outcomes (it reads
  `status` today).
- **57-10:**
  - Replace the walk 501s and add the execution kind `walk`: `RUN_KINDS`/`WALK_EXECUTION_KINDS` in
    `api/testflow.py` already classify it, and `?kind=walk` starts returning rows.
  - Replace the `not-on-walk` proxy in `TestDesignStore._case_flow` with "on a planned route". Add any new reason to
    `ELIGIBILITY_REASONS` (backend, web, `outcomes.json`).
  - `WalkPlan.routes` is `unknown[]`; type it.
- **57-11:**
  - Use `flowGraph({group, depth})`: the landing is depth 1 from `app`, and opening a group uses that group with no
    depth limit.
  - `group_edges` + `in_view: false` groups are the dimmed cards; group labels for site pages are the page stub,
    which may need a KB name.
  - Answer 409 `index_stale` with `reindexFlow`.
  - The inspector's assertions are `{declared, hash}`.
  - The Last run picker reads `runs` + `runSteps`.
  - Probe layout and route time on a real application (L-034); `graph_view` is linear per group after n3 but was
    only measured at fixture size.

### 4.10 Lesson candidates

1. **A legacy status can hide the reason only its parent row knows.** A step `not-run` means "after a failure",
   "inside a skipped scenario" or "the run died". Map a derived outcome from the row and its parent, and test it
   with the real producer's rows (`finalizer.result_rows`), not hand-written ones (review M1).
2. **A level-triggered "make it current" call on every read needs a memory of its last failure.** Otherwise every
   read retries the failing work (here a `node` spawn) and logs a traceback. Remember the failing input (HEAD +
   version) and let only an explicit action retry it (review m2).
3. **Filter before you limit.** A kind filter applied in Python after `LIMIT n` hides old rows of a rare kind
   (review m5).

### 4.11 Code-map changes (bible/03, for genesis-docs)

- **genesis/api:**
  - `testflow.py`: `register_flow_routes` (flow graph, re-index, screens, states, graph proposals, fixtures, plan,
    walk, runs, steps), `RUN_KINDS`, `WALK_EXECUTION_KINDS`;
  - `testing.py`: `not_implemented_yet`, `RecordingBody.from_state`, `CaptureApplyBody.resolutions`, the 409
    `flag_open` mapping;
  - `testdesign.py`: `PUT /test-cases/{id}/regression-mark`, `CaseUpdate.target_screen`, `_flow_current`, revalidate
    after a case retire/restore;
  - `app.py`: one `FlowIndexService` on `app.state.test_flow`, shared with `TestLibraryService`.
- **genesis/kb:**
  - `result_outcomes.py`: the outcome model;
  - `flow_views.py`: `graph_view`, `screen_view`, `state_view`, `fixtures_view`, `screen_group`;
  - `flow_model.py`: `case_binding`, `ride_along_eligibility`, `ELIGIBILITY_REASONS`, `BINDING_STATUSES`;
  - `testdesign.py`: `_case_flow`/`case_flow`, `set_regression_mark`, `_target_screen`;
  - `testexec_store.py`: `CAPTURE_FLAG_KINDS`, `capture_flags`, `ExecutionStore.step_outcomes`,
    `ExecutionStore.list(kinds=)`, `capture_id` on the item DTO.
- **genesis/testexec:**
  - `flow_index.py`: `revalidate_flow`, the failed-HEAD memory;
  - `proposals.py`: `open_flags`, `resolution_problems`, `CaptureFlagOpen`;
  - `library_service.py`: revalidate after retire/restore.
- **web/src:**
  - `types/testing.ts`: the Phase 57 section, the outcome consts, `CAPTURE_FLAG_KINDS`, `ELIGIBILITY_REASONS`;
  - `types/testdesign.ts`: the case flow fields;
  - `lib/api/testing.ts`: the flow, runs and regression-mark calls;
  - `features/testing/phase57-contract.ts`: the 57-06 contract checks.

## Context manifest

```toml
areas    = ["api", "browser-testing"]
adrs     = ["ADR-028", "ADR-031", "ADR-033", "ADR-081"]
lessons  = ["L-011", "L-039", "L-081", "L-094", "L-096", "L-109", "L-122"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-05-flow-model-and-index.md"]
code     = ["genesis/genesis/api/testing.py", "genesis/genesis/api/testdesign.py", "genesis/web/src/types/testing.ts", "genesis/web/src/lib/api/testing.ts"]
upstream = ["57-03", "57-05"]
```
