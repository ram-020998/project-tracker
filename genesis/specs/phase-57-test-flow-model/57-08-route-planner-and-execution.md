# 57-08 — Route planner and execution engine

> **Status:** SPEC-DRAFTED 2026-12-02; 57-02 verdict folded in 2026-12-02 (D27 checkpoints, D29 Record from here §3b, D30 embedded record-type sets). **BUILT 2026-12-04, review SHIP (round 2); the §6 live proof is open (needs the user, §8.9).** Repo: genesis (`genesis/testexec/**`: a new planner module, the generator, the
> orchestrator and result model; `genesis/kb/testexec_store.py` for results; consumers listed in As built). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-07. Program code only: no agent plans or
> heals at run time (ADR-081).

## 1. Execution model (D17)

| Concept | Meaning here |
|---|---|
| **Route** | an ordered list of transitions from a role's start state (57-05 §5) to a target state; may include a data setup with `ends_at` as one composite step, and role changes (D22) |
| **Execution instance** | one fresh browser context per role + fresh data, running one route and the cases attached along it; branches never share an instance; *reset* = a new instance |
| **Checkpoint** | after each transition: apwt `waitForScreen` (57-04 §1, D27) for the target screen, then the target state's assertions if any (D5) |
| **Recovery** | a failed transition or checkpoint stops the instance; every later transition and case in it is **Blocked** with the failing step named; no retry beyond Playwright's configured retries; no agent |
| **Outcome** | Passed · Failed (assertion / product behaviour) · Blocked (prerequisite, checkpoint, fixture) · Unverified (unbound case; a route through an accepted-but-unverified element) · Stale (a stale element on the route) · Skipped (deliberately excluded); each with a `cause` (57-06) |

## 2. Planner (D6, D7, D10, D20, D22)

Input: a scenario (its cases), the index (accepted and verified elements only, no blocking issue, 57-05 §4), fixtures.

**Inputs from 57-06 As built (§4.4, §4.9):** replace the 501s of `scenario_plan`, `check_fixture` and
`start_recording`'s `from_state` branch; keep `ScenarioPlan` and its fixture in step; store graph results' `outcome`,
`cause` and route-step key (instance, step index, transition id) — likely columns on `kb_test_results`, an m0031
amendment while D38 holds — and make `kb/result_outcomes.result_outcome` prefer them and `runs/{key}/steps` fill
`transition_id`; add `unverified`/`stale` where the stores validate values.

**Inputs from 57-05 As built (§8.5, §8.6, §8.13):** plan only over elements in `GRAPH_PLANNABLE` lifecycles and outside
`flow_model.blocked_elements(issues)`; apply `flow_lifecycle.route_floor` to every route (any accepted element ⇒ at best
Unverified, never Passed); every instance starts at `@start` = the role's `SITE_URL` (`kb_test_settings.site_path`);
group data instances from `contract.inputs[].default` + `binding.data` + `fixtures` + `depends_on`; embed
`record_type_view_stubs(conn, app, key)` as apwt's `recordType.viewStubs` with `place`, `overlay` and `landmarks` from
the screen row; report `record_arrival(source='routed', data_key=<instance key>)` and `record_replay`; add `unverified`
and `stale` to `VALID_RESULT_STATUSES` and every consumer (D17, L-122); add `screens/` and `fixtures/` to
`LIBRARY_DIRS` if the drift check must cover them.

1. Classify each case: **bound** (`at` set) → planned; **legacy** (script without `at`) → the legacy adapter (§4);
   **unbound** (no script yet, 57-09) → Unverified, with its target screen and the nearest known state.
2. Resolve each bound case's **data-instance key** (D20B): route identity + every resolved input value (case `data`
   overrides on recorded `default`s; runtime-resolved values are placeholders that equal across cases) + fixture keys
   + role context + `depends_on`.
3. Group cases by key; within a group, order cases by the position of their state along the group's route; a group
   whose cases' states do not lie on one path splits into more instances.
4. For each instance, find a route: a cheapest path (cost = transitions, a role change costs more) from the role start
   state through the needed states in order; prefer a data setup's composite edge when it covers a prefix. Fixtures
   replace the creating prefix: the instance starts by running the fixture's discovery action and checking `expect`.
5. Output = the plan (57-06 `GET …/plan`): instances, routes, order, the instance count and the **request cost**
   (instances whose route passes a data-creating transition; fixture instances create none, D36), unbound,
   not-plannable and legacy cases, reasons for anything Blocked before running (unknown state, fixture missing,
   unreachable hand-off), and **warnings**: a mutating case that runs on a fixture ("may no longer match its expected
   conditions", D33) — a warning, never a refusal.

The plan is deterministic for the same index and inputs (tested); it is stored as a run artifact when executed.

## 3. Generator: routed specs

- New output beside the existing suites: `suites/routed/<run>/<instance>.spec.ts`, one `test()` per instance, generated
  from the plan; files are generated, never committed by people (as today's `suites/**`).
- Each transition and checkpoint is a `test.step('→ <state name>')`; each case a `test.step('<TC> title')` calling the
  case's check function with its resolved data; role changes open that role's context (`RolePages`, extended, not
  replaced).
- Blocked propagation: a step wrapper records a failed transition/checkpoint and marks the remaining steps as Blocked
  (annotations) instead of letting Playwright skip them silently; the result parser maps them to outcomes.
- Fixture checks run first in their instance; a failure Blocks the instance with cause `fixture`.
- Runs only committed code (ADR-081); `workers: 1` stays unless 57-02/57-12 evidence justifies more.
- **Checkpoints** call apwt `waitForScreen(page, expected, {timeoutMs})` from the package's main entry (D27; default
  10 s, configurable per app), never a single read; a `false` result carries `missing` (the differing signals), which
  becomes the Blocked step's cause detail.
- **Record-type sets (D30):** for every record-view screen on a route, the generator calls
  `record_type_view_stubs` (57-05 §6) and embeds the set in the generated spec's expected fingerprint. The set is never
  written to a committed file. Arrivals during the run add their observed tabs to `kb_test_observed_view_tabs`.
- **Route functions:** besides specs, the generator can emit a route as an importable module whose default export is
  `(page) => Promise<void>`: label-only calls, no login and no credentials. Record from here uses it (§3b).

## 3b. Record from here (D11, D23, D29; moved from 57-07)

- **Inputs from 57-07 As built (§7.14):** `capture_checks.start_state_problem(trace, screens)` already refuses, at Stop,
  a v2 trace whose `landmarks.start` does not match its `start_state`'s screen; 57-08 replaces the `from_state` 501
  and passes `--start-state`. Capture evidence uses `source='capture'` and `data_key='capture:<id>'` (one per capture,
  so capture arrivals alone never verify a fingerprint); **routed runs must use their own instance data keys**, which
  is what lets two routed arrivals with different data verify a screen (D21). A state with checks gets only screen
  arrivals from a capture replay; a routed checkpoint that runs the checks records the state arrival.

- `POST …/recordings` with `from_state` (57-06): the planner finds the route from the role's start state to the state
  (§2 step 4), the generator emits the route module and the expected fingerprint, and Genesis starts
  `apwt record start --detach --json --browser chromium --state <saved login> --url <start page> --route <module>
  --start-state <screen>:<state> --expect <fingerprint.json> [--expect-timeout <ms>]` (57-04 As built §6.10) from a
  saved login, program-opened and QA-pinned. Credentials never reach an agent (ADR-083).
- **Route-module contract (57-04 As built):** default export `(page) => Promise<void>`, label-only calls, no login or
  credentials, loadable by plain Node — emit `.mjs`, not `.ts`. A refusal is exit 1 with `{started: false, error}`
  (detached: `error` only) and no trace; Genesis shows the error and the differing signals.
- A route step that fails, or a start-state mismatch, stops before recording, names the failing transition or the
  differing signals, and leaves no partial trace.
- One recording at a time (unchanged). Every error path reaches a terminal state (L-107); saved logins are removed in a
  `finally`.
- Tests: route failure stops before recording; mismatch refuses; a recording started from a state is accepted by
  action-capture with its `start_state` (57-07 §1).

## 4. Orchestrator and adapters (D24)

- One orchestrator takes a run request (scenario, story verification, regression suite, regression walk) and splits it:
  legacy cases → the **legacy adapter** (today's generator path, unchanged and frozen); bound cases → the **graph
  adapter** (§2–§3). A mixed scenario runs both and merges results.
- Both adapters write one **result model** (D17 outcomes + causes + the old status for old clients, 57-06), with
  outcomes **per route step** (instance key, step index, transition or case), never per state (D35); a legacy result
  is one step per case. The runs list and per-step read (57-06 `GET …/testing/runs`) read this model.
- The Phase 51 regression suite runs through the legacy adapter unchanged (D12).

## 5. Consumers of the new outcomes (L-094, L-122)

The dev lists every reader of execution results, backend and web, and updates each: Workbench Verification and the
story-verification finalizer (Blocked/Unverified → gate, ADR-084 amendment, 57-09), Runs and run detail, the
regression page and Home's regression badge, schedules' last result, the executions API, the reports origin (ADR-085,
unchanged files), and the canonical lists (L-005 if any event kind is added).

## 6. Proof (review proof 3, D25)

Acceptance of this sub-phase: record a small branching flow on QA (create → fill → submit | cancel), derive the graph,
plan a scenario with one case after Submit and one after Cancel, and show two independent instances (two requests),
both passing; then break the Submit transition (a fixture-level change on the copy, never a design-object change,
ADR-082) and show the Submit-side case Blocked, not Failed.

## 7. Tests and gates

Planner unit tests (grouping key, ordering, splits, role changes, fixtures, unbound/legacy, determinism); generator
snapshot tests; Blocked propagation with a step that fails once (L-127 style); orchestrator mixed scenario; result-model
parity both ways (L-122); `pytest`, `ruff`.

## 8. As built

*(genesis-dev, 2026-12-04, sessions 1–2. Base: genesis `master` `1b7e4c92`. No version bump, tag or push: the release is
57-13. The fleet was not restarted (D38); main `~/.genesis/genesis.db` and userb
`~/.genesis-fleet/instances/userb/state/genesis.db` were read-only checked at **v30** before the m0031 amendment.)*
**Status: built, review SHIP (`reviews/57-08-review.md` round 2); §6 live acceptance open (§8.9).**

### 8.1 Commits (genesis, local, not pushed)

| Commit | What |
|---|---|
| `8d0eb929` | the planner, the routed generator, the graph adapter, `RouteService`, the fixture check, the orchestrator split, the result-model columns (m0031 amended), Record from here, the consumers, web types/labels, tests |
| `e4c8db77` | `web/static` rebuilt for `8d0eb929` |
| `fb426a92` | review M1–M3, m1–m4, n1, n2 |
| `e9e64e34` | `web/static` rebuilt for `fb426a92` |
| `ebc2d943` | re-review n3 (a test of the planned half of the floor) |

project-tracker: this As built and `reviews/57-08-review.md`.

### 8.2 The planner as built (`genesis/testexec/planner.py`, pure, no DB, no node)

- **Input:** a scenario `{id, key, title}`, its cases as `PlanCase` (57-06 binding, the role `defineCase` declares,
  the target screen), and a `PlanGraph` read by `RouteService.graph` from the flow index after `ensure_current`:
  states with their and their screen's lifecycle, transitions (`action:ACT-…` / `setup:DS-…`, from, to, role,
  lifecycle), fixtures, `blocked_elements(issues)`, each action's input defaults and the app's test-user roles.
- **Classify:** `legacy` (a script without `at`) → the legacy adapter; `unbound` (no script) → Unverified, cause
  `unbound`, with `target_screen` and `nearest_state` (the first plannable state of the screen sharing the most
  KB-confirmed objects, L-095); `bound` → planned.
- **Usable graph:** `GRAPH_PLANNABLE` lifecycles (accepted, verified), not deprecated, outside `blocked_elements`. A
  case with no route is `not_plannable`: **Stale** when only a stale element stands in its way (the planner retries
  over a graph that allows stale ones to tell), else **Blocked** with a sentence in `blocked_reasons`.
- **The data key (D20B):** `data_key(values, fixtures)` = a 16-character digest of the case's route values that differ
  from the recorded defaults (`route_values`; a value equal to its default is no override, an input with neither is
  resolved at run time and so equal across cases) plus its fixture keys. Role and route identity enter through the
  route itself.
- **Grouping:** cases with one key form a group, ordered by their distance from the group's origin, then their
  scenario position. A case joins an open instance of its group only when its state lies on a cheapest route
  *through* that instance's last state: `d(origin, last) + d(last, state) = d(origin, state)`. Otherwise a new
  instance starts, so branches never share an instance (D17).
- **A case that is not read-only ends its instance** (D19: navigation, mutating or unknown may have moved the page or
  changed the data).
- **`depends_on`:** the case goes into its dependency's instance, after it, whatever it costs to continue; if that
  instance is closed or cannot reach the state, the case is not plannable ("whose instance cannot continue").
  Consequence (review m5): `depends_on` works only on a **read-only** dependency, because a mutating dependency
  closes its own instance.
- **Routes:** Dijkstra over (state, role) from the origin. A transition costs 1, a setup's composite edge also 1 (so
  it beats the actions it covers); a role change costs **`HANDOFF_COST` = 2** and continues from the new role's start
  state (D22). Ties break deterministically: a setup before an action, then the key, a hand-off last (`_edge_order`).
- **Origin:** `@start` (`SITE_URL`, 57-05 §8.6) or, for a fixture instance, the fixture's `expect.at`: the fixture's
  discovery step replaces the creating prefix (D20C) and is step 0.
- **Output** (`GET /test-scenarios/{id}/plan`, `ScenarioPlan`): instances `{key <TS>.<n>, data_key, role_path, route,
  cases, fixtures, creates_data, values, floor, steps}`, `instance_count`, `request_cost`, `warnings`, `unbound`,
  `not_plannable`, `legacy`, `blocked_reasons`. Each step is `{index, kind fixture|transition|case, key, label, role,
  …, lifecycles}`; `lifecycles` = its own elements' lifecycles when planned (transition, state, screen).
- **Cost (D36):** `request_cost` = the instances that do not start from a fixture. It is an **upper bound**: the model
  has no per-transition "creates" marker (decision 1).
- **Warnings (D33):** a mutating case on a fixture → `mutating_on_fixture`, never a refusal.
- **The floor (D21)** is in two places. The plan's `floor` (`route_floor`) says at best Unverified when an element on
  the route is only accepted. After the run, the finalizer applies it again per step (§8.4).
- **Deterministic:** the same index and inputs give the same plan (tested).

### 8.3 The generator as built (`routed.py`, `graph_adapter.prepare_checkout`)

- **Into the run's checkout only, never the workspace and never committed** (decision 2):
  - `suites/routed/<TE-key>/<instance>.spec.ts`: one `test()` per instance, project `route:<instance>`, tag
    `@route-<instance>`, depending on `auth:<role>` for every role on its route;
  - `suites/routed/<TE-key>/_routed.ts` (`SUPPORT_TS`): `RouteRun` and `RoutePages` (`RolePages` extended; a role's
    page starts at `SITE_URL` and again after a hand-off);
  - the checkout's `playwright.config.ts` = the committed config plus the `route:` and any extra `auth:` projects
    (`generator.config_ts(catalog, extra_projects)`; without extras it is exactly the committed text);
  - `<run>/plan.json` = `{execution, plans}` beside `selection.routed.plans` on the execution row.
- **Each step is a `test.step`.** A transition runs its action (route values, the rest resolved at run time) or setup,
  then the checkpoint: apwt `waitForScreen(page, expected, {timeoutMs})` (default `CHECKPOINT_TIMEOUT_MS` = 10 s, D27)
  then the target state's labelled checks. The expected fingerprint embeds `recordType.viewStubs` =
  `record_type_view_stubs(...)`, resolved at generation (D30).
- **Blocked propagation:** a failed fixture check, transition or checkpoint stops the instance. Every later step is
  reported Blocked with the failing step named (an annotation and a `(blocked: …)` step), never skipped silently. A
  failed case is reported against itself and the instance goes on.
- **Per-attempt step documents:** `$GENESIS_RUN_DATA/routed/<instance>.<retry>.json`, rewritten after every step, so
  a run that stops half way still says how far it got. The runner scrubs `data/routed` (L-105). `step_results` reads
  the last attempt; a step it never reached is Blocked (infrastructure, or prerequisite when sign-in failed); a pass
  after an earlier attempt failed is flaky.
- **Record from here (§3b):** `RouteService.route_to(app, role, ref)` (one role, no hand-off) →
  `build_route_module` into `<capture home>/route/`: the HEAD's `actions/`, `setups/`, `lib/` and `_support.ts`,
  transpiled to `.mjs` by `templates/route-build.mjs` with the workspace's own TypeScript (a `node_modules` symlink),
  `_playwright-test.mjs` (a `test.step` pass-through), `route.mjs` (default export `(page) => Promise<void>`,
  label-only, no login) and `expect.json` (the start screen's expected fingerprint). `ApwtClient.record_start_route`
  runs `record start --detach --json --browser chromium --state <login> --url <start> --route route.mjs
  --start-state <screen>:<state> --expect expect.json`. Refusals come before a capture row exists; any launch error
  fails the capture; the saved login, the route folder and a partial trace are removed in a `finally` (L-107).
- **apwt gate:** routed runs, fixture checks and Record from here need playwright-appian ≥ 0.4.0
  (`ROUTED_MIN_APWT`, one helper `route_apwt_problem`).

### 8.4 The result model as built

- **m0031 amended (D38):** `kb_test_results` gains `outcome`, `cause`, `instance_key`, `step_index`, `step_kind`
  (fixture · transition · case) and `transition_key` (`action:…` / `setup:…` / `fixture:<key>`). All are NULL on
  legacy rows and on scenario rows' `step_kind`, so readers that took `case_key IS NULL` as a scenario row also
  require `step_kind IS NULL`. DB stays v31.
- **`VALID_RESULT_STATUSES`** gains `unverified` and `stale`. `result_outcome(..., stored_outcome=, stored_cause=)`
  prefers stored values; legacy rows map from their status as before (57-06 §4.4).
- **Graph rows** (`graph_adapter.graph_rows`): one row per route step (D35) with its old `status` (L-081),
  `outcome`, `cause` (only for failed/blocked), attempts, duration, error and the step key; then unbound
  (Unverified, `unbound`) and not-plannable cases. A failed transition or checkpoint ⇒ later steps Blocked, so the
  scenario reads **Blocked, not Failed**; a failed case reads Failed (decision 4).
- **The floor after the run (review M1):** `record_evidence` first writes arrivals (`source='routed'`, data key
  `routed:<TE>:<instance>`, or `routed:fixture:<key>:<data key>` on a fixture instance) and replays, each once per
  `(execution, instance, step)` (`once=`), and a fixture step's `last_check` once per execution. Then
  `lifecycles(store, app, plans)` reads each on-route element as `verified` when its own evidence verifies it (two
  passing arrivals with different data for a screen or state, a passing replay for a transition). An element is
  proven when it was verified when planned **or** is verified by that read. A passed step after an unproven element
  reads **Unverified**. The run's own arrivals can promote an element (D21); another instance's failure on a shared
  screen never takes back a pass, and the rows do not depend on the order the instances were recorded. No Stale comes
  from this run's demotions: Stale is decided at plan time only.
- **Scenario rows** (`merge_scenario_rows`): one per scenario, the worse of its legacy part and its graph cases;
  flaky when it passed only after a route step's retry (D14.3).
- **The execution:** `finalizer.outcome` reads Unverified/Stale with no failure as execution `blocked`; the totals
  count them apart (`unverified`, `stale`).

### 8.5 Consumers of the new outcomes (L-094, L-122)

| Side | Consumer | Now |
|---|---|---|
| Writer | `finalizer._graph_rows` → `ExecutionStore.finish` (rows in one tx) | writes graph rows beside the legacy ones |
| Backend, updated | `ExecutionStore.results` / `step_outcomes` / `_history` (`scenario_history`, `case_history`) · `TestDesignStore` case `last_result` · `execution_service.detail` (titles also from the routed plans) · `api/testflow` `runs` and `runs/{key}/steps` (`transition_id` filled from `transition_key`) · `finalizer.outcome` · `regression_service._point` (latest and trend totals) · `result_outcomes` | read the stored outcome/cause and the new statuses |
| Backend, opt-out | `chat/story_verification_finalizer` (reads execution status; 57-09 maps Blocked/Unverified to the gate) · `verification_service` view, `api/workbench` `verification_active` · `api/applications` regression field (Home badge reads `failed`) · the regression schedule job · the reports origin (files unchanged) | unchanged, by design |
| Web, updated | `types/testing.ts` (`RESULT_STATUSES`, `ExecutionTotals.unverified/stale`, `TrendPoint.totals`, `ScenarioPlan` incl. step `lifecycles` and `scenario.title`) · `types/testdesign.ts` `CaseLastResult.status` · `logic.ts` labels and tones · `ExecutionPage` "Unverified / stale" tile · `ExecutionsView` totals · `RegressionView` Latest result (blocked/unverified/stale when > 0) · `VerificationSection` label · `outcomes.json` gains `statuses` (both ways, `phase57-contract.ts`) · `scenario-plan.json` fixture | typed and shown |
| Web, opt-out | `RegressionBadge` (failed count) · `PassRateChart` (pass rate) · Run detail | unchanged |
| Event kinds | none added (L-005) | — |

### 8.6 Tests and gates

- **New:** `test_testexec_planner.py` (12: grouping key, ordering, splits, branches, role changes, fixtures,
  unbound/legacy, determinism, the floor and the step lifecycles); `test_testexec_routed.py` (14 functions, 19 cases: golden files,
  real-node `RouteRun` with a step that fails once (L-127), checkpoints, Blocked propagation, evidence once, the floor
  both halves and both orders on a real flow index (M1, n3), flaky scenarios (m2), the route module);
  `test_testexec_orchestrator.py` (4: a mixed scenario through the real `RunManager._finalize`, the apwt gate, an
  unchanged legacy scenario, Record from here's route); `test_testexec_record_from_here.py` (4 functions: a started
  route recording, refusals with no trace, refusals before anything starts, n2);
  `test_testexec_fixture_check.py` (6 functions: pass, fail and no document, cancel before and after the run,
  pruning, the 0.4.0 refusal, n1);
  `test_testexec_regression.py` +1 (M2); `regression.test.tsx` +1; updates to `test_flow_api.py`,
  `test_flow_migration.py`, `test_testexec_execution.py`, `logic.test.ts`, `contract.test.ts`.
- **Mutation checks:** the M1 test fails with the post-run-lifecycle rule (also the reviewer's round-1 suggestion);
  the n3 test fails with `_proven = now == "verified"`.
- **Gates at `fb426a92`** (re-run by the reviewer at `e9e64e34`): `pytest -q -p no:warnings --deselect
  tests/test_config.py::test_server_readiness_probe` → **2687 passed, 4 skipped, 1 deselected** (base 2642 / 4); the
  deselected test is the known hang (57-05 backlog). `ruff check genesis` clean. Web: typecheck clean, lint 0 errors
  (20 pre-existing warnings), vitest **95 files / 1302**; a fresh build is identical to `web/static`. At `ebc2d943`:
  `test_testexec_routed.py` 19 passed, ruff clean.
- Not run: CI (L-112 applies at 57-13); any live check (§8.9).

### 8.7 Review

- **Round 1 at `e4c8db77`: NEEDS_CHANGES.** M1 the post-run floor turned another instance's pass into Stale, by
  instance order; M2 regression points dropped unverified/stale; M3 no test of the fixture check's run path; m1 no
  title for a routed-only scenario; m2 a routed scenario never read flaky; m3 the fixture check lacked the 0.4.0 gate;
  m4 check folders never pruned; m5 `depends_on` only on read-only cases; m6 this As built; n1 `last_check` not
  once-guarded; n2 no test that the route folder's removal spares `node_modules`.
- **Round 2 at `e9e64e34`: SHIP.** Every finding fixed and tested, except m5 (documented, by design) and m6 (this
  section). New nits: n3 (fixed in `ebc2d943`) and n4 (below).

### 8.8 Decisions and deviations

- **No ADR deviation.** Program-only (ADR-081), QA only as test users (ADR-082), credentials only in the Playwright
  child and the saved-login file (ADR-083), lifecycle moves through `LifecycleService` (ADR-050).
1. **Request cost is an upper bound.** Every instance that does not start from a fixture counts, because the model has
   no "creates" marker. The same bound applies to D21: an instance that creates no data still has its own data key,
   so two navigation-only instances verify a screen.
2. **Routed specs are generated into the run's checkout and never committed** (D30 forbids committing the embedded
   view-stub sets); the legacy suites are still committed by `write_generated`, and `plan.json` plus the execution's
   `selection.routed` make the run reproducible. The reviewer agreed this sits inside ADR-081 (5).
3. **The floor is applied after the run's evidence, for promotion only** (§8.4). Chosen over "keep only the
   Unverified floor from the post-run lifecycles" because that rule still depends on which instance was recorded
   last (an accepted screen that B passes and then fails on).
4. **A failed transition or checkpoint ⇒ a Blocked scenario; a failed case ⇒ Failed** (§6's "Blocked, not Failed").
5. **`split()` falls back to the stored index** when `ensure_current` fails, so the legacy path never stops (D12).
6. **Known limits:** a route into another role's state starts at that role's start state unless the case
   `depends_on` a case of the first role (the graph does not say which data a state needs); `depends_on` works only
   on a read-only dependency (m5).
7. **Fixture checks** keep the newest `CHECKS_KEPT` = 5 folders per fixture and remove the checkout when they end. An
   older fixture-check job's record may point at a pruned folder; `last_check` never does (n4).
8. **n1 residue:** a manual fixture check made between a crashed first finalize pass and its reconcile can be
   overwritten by the reconcile (the finalizer re-runs only when its first pass did not finish).
9. **New module names:** `planner.py`, `routed.py`, `graph_adapter.py`, `route_service.py`, `fixture_check.py`; the
   orchestrator lives in `TestExecutionService.split/orchestrate`, not a new class.

### 8.9 The §6 live proof — not run

**Run at 57-12 A6 (2026-12-06): PASS.** On a store copy at :8792, with proof-only apwt 0.4.0 and QA =
merge-assist-dev by the user's sign-off:
- TS-000026 (TC-000001 at *submitted*, TC-000002 at *home*) planned 2 instances and 2 requests.
- TE-000013 read Unverified / Passed, and TE-000014 Passed / Passed.
- TE-000015 had the Submit side broken by a route value. The Fill transition failed; Submit and TC-000001 read
  Blocked (prerequisite), and the Cancel side passed.

Deviation: the required Title/PIID are generated in the action's code, so the break moved one step earlier. Evidence:
`evidence/57-12/a6-branches-proof3.json`. The steps below are kept as written.

**Re-run at 57-12 part 4 (2026-12-08, the 57-16 build, transition keys in pair form): PASS.** Store copy
`~/.genesis-57-12c` at :8792, proof-only apwt 0.4.0, QA = **GAM Test** (the real QA; ADR-082, no deviation).
- TS-000026 (TC-000004 at `evaluation-created:submitted`, TC-000002 at `my-activities:open`, where Cancel lands)
  planned 2 instances and 2 requests; each step names its pair (`action:ACT-000012@create-evaluation:filled`,
  `action:ACT-000013@create-evaluation:filled`).
- TE-000017: both sides passed (every element was already verified).
- TE-000018, Submit broken by the route value `ACT-000011.title = ''` in TC-000004 (step 5 as written): Submit failed,
  TC-000004 read **Blocked (prerequisite)**, the Cancel side passed, and the Submit pair went `stale`. The break hit
  Submit itself this time (the title is an input).
- TE-000016 does not count: the reviewer's own TC-000002 check was wrong.

Evidence: `evidence/57-12/part4/a6-branches-proof3.json`.

**Re-run at 57-12 part 6 (2026-12-10, the 57-18 + 57-19 build): PASS, adapted; one finding after it.** Store copy
`~/.genesis-57-12e` at :8792, proof-only apwt 0.4.0 from `4146d4a`, QA = GAM Test (ADR-082). This copy's graph has no
Cancel recording, so the two branches are the two values of the create's *Evaluation Method* (D61's locked actions).
- TS-000027 (TC-000004 at `create-evaluation:submitted` on the LPTA branch, TC-000006 at
  `create-evaluation:method-chosen-as-best-value`) planned 2 instances and 2 requests; each instance starts with the
  officer's landing check (D59).
- TE-000021: both sides passed (1 evaluation).
- TE-000022, `ACT-000011.startDate = ''` in TC-000004 (step 5): the picked check "Start Date has a value" failed at
  the arrival at `filled`, Submit and TC-000004 read **Blocked (prerequisite)**, the Best Value side passed; nothing
  written on QA.
- D61: TC-000006 overriding the locked `ACT-000014.evaluationMethod` is refused in the plan, naming the input and
  its value.
- After it: `create-evaluation:filled` is stale and nothing Genesis runs can revalidate it, so TC-000004 now plans
  Stale (57-12 part 6 P6-F2).

Evidence: `evidence/57-12/part6/a6-branches-proof3.json`.

Not run, for two reasons: the branching flow must be **recorded by a person in the headed recorder** (an agent cannot
drive it), and it needs playwright-appian ≥ 0.4.0 in a workspace, while Genesis vendors 0.3.1 and the
playwright-appian source on `main` is still labelled 0.3.1. **57-08 acceptance is open.** The user's steps (QA only;
fleet untouched, D38):

1. **Store copy and own port.** `mkdir -m 700 ~/.genesis-57-08`; `rsync -a --exclude 'genesis.db*' --exclude
   'memory.db*' --exclude run ~/.genesis/ ~/.genesis-57-08/` (installed workflows, environments, secrets and the
   `testing/` workspaces, browsers included); then `sqlite3 ~/.genesis/genesis.db ".backup
   '$HOME/.genesis-57-08/genesis.db'"` and the same for `memory.db` (L-125, never a file copy). Start:
   `GENESIS_STATE_DIR=~/.genesis-57-08 GENESIS_ARTIFACTS_DIR=~/.genesis-57-08/runs
   ~/repo-gitlab/ramaswamy.u/genesis/.venv/bin/genesis serve --port 8792` (reports on 8892; the testing dir follows
   the state dir). **Not 8790:** a leftover Phase 55 review server (`/tmp/gr-55-11/venv`, pid 23960 on 2026-12-04)
   still listens there; check the port is free with `lsof -nP -iTCP:<port> -sTCP:LISTEN` first. The copy migrates to
   v31; main and userb stay on v30.
2. **A proof-only apwt 0.4.0 in the workspace copy** (`~/.genesis-57-08/testing/apps/_a-0000e5bc-4a9a-8000-9bbc-011c48011c48_930416`).
   In a scratch clone of `playwright-appian` `main`: `npm ci && npm run build && npm version 0.4.0
   --no-git-tag-version && npm pack`; copy the tarball into the workspace copy's `vendor/`, point `package.json`
   `devDependencies.playwright-appian` at `file:vendor/playwright-appian-0.4.0.tgz`, `npm install`, commit. Never
   commit this tarball to genesis; 57-13 vendors the real release. Run apwt only as `npx --no-install` (L-101).
3. **Record the branching flow** (Evaluation app, site `/suite/sites/source-selection`, role contracting-officer):
   on :8792 Testing → Record, headed: create an evaluation, fill it, mark the state (toolbar *Mark state* or ⌥⇧M),
   Submit, mark it. Apply the capture's proposals (57-07). Then record the Cancel branch *from the filled state*:
   Record from here has no button until 57-11, so start it with `curl -s -X POST
   http://127.0.0.1:8792/api/applications/_a-0000e5bc-4a9a-8000-9bbc-011c48011c48_930416/testing/recordings -H
   'content-type: application/json' -d '{"role": "contracting-officer", "intent": "Cancel branch", "from_state":
   "<screen>:<filled state>"}'` (the recorder drives the route, checks the screen, then opens for recording) → Cancel,
   mark it, stop, apply. `GET …/testing/flow-graph` should show one graph with Submit and Cancel branches (the Flow
   map page is 57-11's). Needs action-capture
   0.4.0 installed on :8792 (genesis-workflows `master`, not released).
4. **Two cases, two instances.** Bind one read-only case at the Submit state and one at the Cancel state (case scripts
   with `at`), put them in one scenario, open `GET /api/test-scenarios/<id>/plan`: expect `instance_count` 2 and
   `request_cost` 2. Run it (Testing → Run): both pass (Unverified until each screen has two arrivals with different
   data; run twice to see Passed).
5. **Break Submit on the copy only** (a route-value change, never a design object, ADR-082): set the Submit-side
   case's `data` so the fill leaves a required field empty, commit, run again: the Submit transition's checkpoint
   fails, the Submit-side case reads **Blocked** (cause prerequisite), not Failed, and the Cancel-side instance still
   passes.
6. **Evidence and clean-up:** keep the execution keys and report paths; scrub the report folders (L-105, the runner
   does `data/routed`); after the last run check with `ps -A -ww | grep -c ms-playwright` that no browser is left
   (L-104, L-107); stop :8792; delete `~/.genesis-57-08` when done (it holds a copy of the secrets).

### 8.10 Lesson candidates

1. **A rule over a lifecycle that the run itself moves is order-dependent:** read what the run proved (the set of
   passing arrivals), not the ladder's last word, and keep the plan-time facts beside it (M1).
2. **A suggested fix needs the same both-orders test as the bug:** the round-1 suggestion still failed one order; the
   test found it before review did.
3. **A new shared version gate belongs in one helper used by every entry point** (runs, fixture checks, Record from
   here): the third copy was the one that was missing (m3).
4. **A per-run folder with a full export needs its own retention from the first commit** (m4).

### 8.11 Notes for 57-09..57-13

- **57-09 (Test Design, verification):** map Blocked and Unverified (and Stale) to the verification gate
  (`chat/story_verification_finalizer` reads execution status today; the execution is `blocked` for them). Author
  guidance for case scripts: declare `effect` (only read-only cases share an instance and can be depended on),
  `depends_on` only on read-only cases, route values via `data`, and there is no "creates" marker (so request cost is
  an upper bound). Write `target_screen` at Finalize (57-06 §4.9).
- **57-10 (walk):** reuse `planner` (Dijkstra over (state, role), `HANDOFF_COST`), `routed` (`RouteRun`, step
  documents), `graph_adapter.record_evidence` with `source='walk'`, and the result columns; add `walk` to the run kinds.
- **57-11 (Flow map):** `runs/{key}/steps` now fills `transition_id`; step rows carry `instance_key`/`step_index`;
  the plan's steps carry `lifecycles` for the route overlay.
- **57-12 (acceptance):** §8.9 is the 57-08 part.
- **57-13 (release):** vendor playwright-appian **0.4.0** (main is labelled 0.3.1); check that `templates/route-build.mjs`
  ships as package data in a non-editable install (L-048); one CI-image run (L-112).

### 8.12 Code-map changes (for genesis-docs)

- New: `testexec/planner.py` (plan_scenario, data_key, route_values, state_lifecycles, HANDOFF_COST),
  `testexec/routed.py` (instance_spec_ts, SUPPORT_TS, step_results, routed_attempts, route_module_js,
  expected_fingerprint, ROUTED_MIN_APWT, route_apwt_problem), `testexec/templates/route-build.mjs`,
  `testexec/graph_adapter.py` (prepare_checkout, record_evidence, lifecycles, graph_rows, merge_scenario_rows),
  `testexec/route_service.py` (RouteService: graph, plan, items, route_to, build_route_module),
  `testexec/fixture_check.py` (FixtureCheckService, the `fixture-check` job).
- Changed: `execution_service` (split, orchestrate, `_routed_problems`, `_launch` writes routed files + plan.json);
  `finalizer` (`_graph_rows`, `outcome`); `generator.config_ts`/`build_catalog(skip_steps=)`; `recording`
  (`start(from_state=)`, `_route_steps`); `integrations/apwt/client.record_start_route`; `kb/flow_store`
  (`record_arrival/record_replay/record_fixture_check(once=)`); `kb/testexec_store` (result columns, statuses);
  `kb/result_outcomes` (stored values win); m0031 (the six result columns); `api/testflow` (plan, fixture check,
  steps' `transition_id`); `api/testing` (recordings `from_state`); `jobs.JOB_KINDS` + `fixture-check`.

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-081", "ADR-082", "ADR-083", "ADR-084"]
lessons  = ["L-005", "L-093", "L-094", "L-104", "L-107", "L-108", "L-110", "L-120", "L-122", "L-127"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-05-flow-model-and-index.md", "tracker:specs/phase-57-test-flow-model/57-06-http-api.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/kb/testexec_store.py", "genesis/genesis/chat/story_verification_finalizer.py"]
upstream = ["57-05", "57-06", "57-07"]
```

### Resume note (sessions 1–2, 2026-12-04)

- **Session 1:** genesis `8d0eb929` (code, tests, web src, fixtures) + `e4c8db77` (web/static). Baseline at
  `1b7e4c92`: pytest 2642 passed / 4 skipped. At `8d0eb929`: 2672 passed / 4 skipped / 1 deselected
  (`tests/test_config.py::test_server_readiness_probe` hangs, pre-existing); ruff clean; web vitest 95/1301, typecheck
  clean, lint 0 errors. main and userb were checked read-only at v30 before the m0031 amendment. Review round 1 =
  NEEDS_CHANGES.
- **Session 2:** fixes `fb426a92` + `e9e64e34` (web/static) + `ebc2d943` (n3 test); pytest 2687 passed / 4 skipped /
  1 deselected; web vitest 95/1302. Review round 2 = **SHIP**. §8 written.
- **Open:** only the §6 live proof (§8.9), which needs the user (a headed recording) and a proof-only apwt 0.4.0.
  Nothing is pushed or tagged.
