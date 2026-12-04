# Review 57-08 — base 1b7e4c92 (genesis-review, 2026-12-04)

Commits reviewed: `8d0eb929` (code, tests, web src, fixtures) and `e4c8db77` (web/static only), genesis `master`;
HEAD = `e4c8db77`, tree clean. Diff read: `git diff 1b7e4c92..e4c8db77` (45 files outside `web/static`).

What this change does: a pure route planner (`testexec/planner.py`) turns a scenario's bound cases into execution
instances with cheapest routes over (state, role), and a routed generator (`testexec/routed.py`) writes one
Playwright `test()` per instance into the run's checkout, with `waitForScreen` checkpoints and Blocked propagation.
`TestExecutionService` now splits every run between the unchanged legacy adapter and this graph adapter; the
finalizer stores per-route-step rows (m0031 amended with `outcome`, `cause` and the step key), records routed
evidence and applies the D21 floor. The scenario plan, the fixture check and Record from here replace their 501s.

## Checklist

ADRs (from `genesis-ctx check --since 1b7e4c92 --repo genesis`):
- [OK] ADR-001 — no agent orchestrates; the planner is pure program code (`planner.py` module docstring, no LLM call anywhere in the diff).
- [OK] ADR-010 — run state untouched; the plan lives in the execution's `selection` and `<run>/plan.json` (`execution_service.py` `_launch` `prepare`), bulk step documents under the run folder.
- [N/A] ADR-011 — no agent node added or changed.
- [OK] ADR-012 — Playwright runs in the test-execution run's worker / a job thread; the app process imports no workflow Python.
- [N/A] ADR-019 — no `CORE_MAJOR` change.
- [OK] ADR-021 — no new MCP write node; QA data changes only through the UI as test users (ADR-082).
- [OK] ADR-023 — routes added to the existing FastAPI app (`api/testflow.py`, `api/testing.py`).
- [OK] ADR-024 — all new DB access is sync in threadpool / worker code; nothing blocking on the event loop (`route_service.py` docstring, sync `def` routes).
- [OK] ADR-026 — no new bind or listener.
- [OK] ADR-027 — web changes reuse `Tile`, tones and existing tokens (`ExecutionPage.tsx:94-96`).
- [OK] ADR-028 — new routes under `/api` (`/test-scenarios/{id}/plan`, `…/fixtures/{key}/check`); no `/api` literal in components.
- [N/A] ADR-029 — no MCP/CLI registry change.
- [OK] ADR-030 — SQLite, additive columns only.
- [N/A] ADR-031 — chat untouched.
- [N/A] ADR-032 — no credit figures.
- [N/A] ADR-033 — chat copilot untouched.
- [N/A] ADR-034 — skills untouched.
- [N/A] ADR-035 — no run input files.
- [OK] ADR-036 — no KB source change; `record_type_view_stubs`/`screen_objects` read the local KB only.
- [OK] ADR-037 — no SAIL stored; fingerprints only.
- [N/A] ADR-041 — documents untouched.
- [N/A] ADR-042 — features/specs untouched.
- [N/A] ADR-043 — Lavish untouched.
- [N/A] ADR-044 — stage model untouched.
- [N/A] ADR-045 — chat surface untouched.
- [N/A] ADR-046 — install/launch untouched.
- [N/A] ADR-047 — no system schedule change.
- [N/A] ADR-049 — no nav change.
- [OK] ADR-050 — flow-element lifecycle moves still go through `FlowIndexStore._proof` → `LifecycleService` (unchanged path; `once=` only skips a duplicate before it).
- [N/A] ADR-054 — memory.db untouched.
- [OK] ADR-055 — no new design language.
- [N/A] ADR-056 … ADR-060 — feature stages untouched.
- [N/A] ADR-061 — boards untouched.
- [N/A] ADR-062 — Design lane untouched.
- [N/A] ADR-063 / ADR-064 / ADR-065 — no Hub publish of the new columns or rows.
- [N/A] ADR-067 — no healing.
- [OK] ADR-068 — no design-object mutation; no delete tool.
- [N/A] ADR-069 — no `kiro_node`.
- [N/A] ADR-070 — object wiki untouched.
- [N/A] ADR-071 — story page untouched.
- [N/A] ADR-072 — no story ids.
- [N/A] ADR-073 — package tools untouched.
- [N/A] ADR-074 — KB sync untouched.
- [N/A] ADR-075 / ADR-076 — specs untouched.
- [N/A] ADR-077 — agent system untouched.
- [N/A] ADR-078 / ADR-079 — Test Design catalog shapes unchanged (only `last_result` reads stored outcome, `kb/testdesign.py:378-386`).
- [OK] ADR-080 — one repo, no package dependency added.
- [OK] ADR-081 — program-only; the routed specs are generated into the checkout and import only committed actions/setups/cases/screens (`routed.py:instance_spec_ts`, `_module`), the legacy suites are still committed by `write_generated` (`execution_service.py:378`). The routed glue itself is not committed (dev decision 2); I agree this is inside ADR-081 (5) because D30 forbids committing the embedded view-stub sets, and `plan.json` makes the run reproducible.
- [OK] ADR-082 — fixture check and routed runs use `qa_site_url` and the test users only (`api/app.py` wiring, `fixture_check.py:93-95`).
- [OK] ADR-083 — credentials only in the Playwright child's env (`runner.py:116-131`); the route module has no login (`routed.py:route_module_js` `as:` throws); saved logins removed in `finally` (`recording.py` `_launch`, `fixture_check.py:109-110`).
- [OK] ADR-084 — Unverified/Stale with no failure → execution `blocked` (`finalizer.py:110-112`); the story-verification gate wiring is 57-09's (57-09 §4 "Verification runs … through the orchestrator").
- [N/A] ADR-085 — reports origin unchanged.
- [N/A] ADR-086 — no Kiro start.
- [N/A] ADR-087 — schedules unchanged.
- [N/A] ADR-088 — no agent prompt.
- [N/A] ADR-089 — no escalation gate.
- [N/A] ADR-090 — Run Detail untouched.
- [N/A] ADR-091 — no system item.
- [N/A] ADR-092 — Hub site untouched.
- [OK] ADR-093 — no native controls added (lint 0 errors).
- [N/A] ADR-094 — no workflow META.

Lessons:
- [N/A] L-003 — no SSE change.
- [OK] L-004 — results in SQLite; JSON files are per-run artifacts only.
- [OK] L-005 — no event kind added (grep of `emit(`/`publish(`/`CANONICAL_KINDS` in the diff: none).
- [OK] L-010 — `/api` prefix (see ADR-028).
- [N/A] L-017 / L-018 / L-019 — chat trust, SSE framing, secret writes untouched.
- [OK] L-025 / L-027 — ruff pinned, `ruff check genesis` clean.
- [N/A] L-030 — no release here.
- [N/A] L-031 — no Deployment API.
- [OK] L-039 — `results()`/`step_outcomes()`/`_history()` and `TestDesignStore.last_result` all read the stored outcome the single reader promises (`testexec_store.py:1232-1290`, `testdesign.py:378-386`).
- [N/A] L-041 / L-042 / L-043 / L-044 / L-045 — no agent authoring, SDK embedding or ACP.
- [OK] L-048 — `templates/route-build.mjs` ships beside the module (`ROUTE_BUILDER = Path(__file__)…`); it is inside the `genesis/testexec` package. Not checked: whether `pyproject` package-data globs `*.mjs` for a non-editable install (see Not checked).
- [N/A] L-051 / L-056 / L-057 — no release.
- [OK] L-058 — the graph rows are built inside the existing level-triggered `TestExecutionFinalizer.finalize_run`; evidence failures are logged with `log.error` (`finalizer.py:227-236`).
- [OK] L-061 — scoped to the execution's own run (`for_run`, `run_id` check, unchanged).
- [N/A] L-062 / L-063 / L-064 — stages / agent turns.
- [N/A] L-068 / L-069 / L-071 / L-072 / L-073 / L-074 / L-075 / L-076 — not touched.
- [OK] L-081 — old `status` kept on every row; new totals keys only when present; `CaseLastResult.status` widened, `outcome` optional (`types/testdesign.ts:56`).
- [N/A] L-082 / L-084 / L-085 / L-086 / L-087 — not touched.
- [OK] L-083 — fixtures use real shapes (`scan-recorded.json`, golden `_routed.ts`, `scenario-plan.json` written from a real response in `test_flow_api.py`).
- [N/A] L-088 — no agent guard.
- [OK] L-089 — static committed separately; `npx vite build` into `/tmp/57-08-static` + `diff -r` vs `web/static`: identical.
- [N/A] L-090 — no table layout.
- [OK] L-091 — evidence writes take `BEGIN IMMEDIATE` before the `once` read (`flow_store.py:453-454`); the finish is the existing CAS (`StaleWriteError`).
- [OK] L-092 — new test modules have no `__init__.py`; `FixtureCheckService`/`RouteService` are not named `test*`; `TestExecutionService.__test__ = False` kept.
- [OK] L-093 — `store.finish` precedes `_after`; no new event.
- [VIOLATION] L-094 — two consumers missed: `regression_service._point` totals drop `unverified`/`stale` (M2) and the execution detail has no title for a routed-only scenario (m1). The other readers are updated (`step_outcomes`, `results`, `scenario_history`, `last_result`, `runs/{key}/steps`, `detail`, `outcome`, web labels/tones/totals).
- [OK] L-095 — `nearest_states` matches KB-confirmed object UUIDs only (`route_service.py:nearest_states`).
- [OK] L-096 — no new path-param overlap (`/test-scenarios/{id}/plan` existed as a 501).
- [N/A] L-098 / L-099 / L-100 / L-101 — no install/version/CI-variable/npx change. (`route_service` runs `node` from `which`, not `npx`.)
- [N/A] L-102 — additive `ADD COLUMN` only (`m0031_test_flow.py:239-241`).
- [N/A] L-103 — no derived index added.
- [OK] L-104 — fixture-check job registers the runner's pid dir (`api/testflow.py` `ctx.add_pid_dir(run_dir / ".pids")` = `procs.PIDS_DIR`); recorder tracking unchanged (`login.track_recorder`).
- [OK] L-105 — `scrub_dir(self.data_dir / "routed", secrets)` before the finalizer reads the step documents (`runner.py:156`); route steps never fill a password (login is the saved storage state).
- [OK] L-107 — Record from here: refusals before a capture row exists, `_fail` on any launch exception, route dir + login + partial trace removed in `finally` (`recording.py` `_launch`); fixture check: `.auth` removed in `finally`, the job framework ends the job on an exception. Untested for the fixture check (M3).
- [OK] L-108 — terminal write is the existing CAS; `once=` keeps a second finalize pass from adding proofs.
- [OK] L-109 — one plan shape served by `GET …/plan`, stored in `selection.routed`, read by the generator and the finalizer.
- [OK] L-110 — I re-ran every gate at `e4c8db77` (Gates below), counting only what ran.
- [OK] L-111 — §6 live proof not run; recorded as open acceptance below.
- [N/A] L-112 — no release.
- [N/A] L-113 / L-115 / L-116 / L-117 — Kiro v3 untouched.
- [N/A] L-118 — no SSE.
- [N/A] L-119 — no tarball fetch.
- [N/A] L-123 — no opacity token classes added.
- [OK] L-124 — the finalizer decides from the durable execution row (`selection.routed.plans`) and run files.
- [N/A] L-125 — no DB copy.
- [OK] L-127 — "a step that fails once" is a real second attempt (`test_a_transition_that_fails_once_blocks_the_rest_then_its_retry_passes_as_flaky`).
- [OK] L-128 — instance/run keys are regex-checked before they become paths (`routed.py` `_check_instance`, `_check_run`); `_module` refuses absolute and `..` paths.
- [N/A] L-129 — no memory evidence.
- [N/A] L-130 / L-131 / L-132 / L-133 — not touched.

Spec-named lessons not in the check output: L-120 [OK] — Record from here returns the capture of the started recording; a run's final status is recorded by the existing finalizer. L-122 [OK] — `VALID_RESULT_STATUSES` ↔ web `RESULT_STATUSES` through `outcomes.json` both ways (`test_flow_api.py:466-480`, `logic.test.ts` "result statuses (57-08)", `phase57-contract.ts` `outcomes`).

Gates (re-run by me at `e4c8db77`):
- [OK] `pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` → **2672 passed, 4 skipped, 1 deselected** in 988.86 s (skips: the m0031 real-copy opt-in and 3 real-memory opt-ins). Matches the dev's count. The deselected test is the pre-existing hang (57-05 backlog).
- [OK] targeted: planner, routed, orchestrator, record-from-here, flow API, flow migration, execution → 121 passed, 1 skipped.
- [OK] `ruff check genesis` + the four new test modules → All checks passed.
- [OK] web `npm run lint` → 0 errors (20 pre-existing warnings); `npm run typecheck` clean; `npx vitest run` → 95 files, 1301 passed.
- [OK] stale bundle: fresh `vite build` to `/tmp/57-08-static`, `diff -r` vs `web/static` → identical.
- [N/A] playwright-appian, genesis-workflows gates — neither repo changed.

## Findings

### Blockers
None.

### Majors
- M1 **The floor read after the run's own evidence turns another instance's pass into Stale, and the result depends on instance order** (`graph_adapter.py:113-123` `_floored`, called from `graph_rows`; evidence first at `finalizer.py:228`).
  What: `record_evidence` applies every instance's arrivals and replays in plan order, then `graph_rows` floors each passed step with `route_floor` over the *post-run* lifecycles, mapping `blocked` + `"stale" in seen` to `stale`.
  Problem: the planner never routes through a stale element (`state_problem`/`_usable`), so a `stale` in `seen` can only come from this run's own demotions (or a re-index in between). Case: instances `TS-1.1` and `TS-2.1` (two scenarios) both pass `form:open`; `TS-1.1`'s later checkpoint on the same screen fails. A failing arrival is `disagree` (verified → stale, `flow_lifecycle.py` docstring). If `TS-2.1` was recorded before `TS-1.1`, the screen ends stale and every step of `TS-2.1` reads Stale, its scenario Stale and the execution `blocked`; with the opposite order the passing arrival restores the screen ("one passing re-check restores an element that was verified") and `TS-2.1` reads Passed. Probe (graph_rows + merge with post-run lifecycles `form:open → [verified, stale]`, step results all passed): `[(None, 'stale'), ('transition', 'stale'), ('case', 'stale')]`. A scenario that fully passed is reported as needing revalidation because of a different scenario's failure.
  Fix: floor after evidence only for the promotion D21 intends: in `_floored`, return `unverified` when `route_floor(seen) == "unverified"` and otherwise leave a passed step passed (drop the `stale` branch), or compute the stale/blocked part from the plan's floor. Add a test with two instances where one fails on a shared screen, in both orders.
  If skipped: the §6 proof's "break Submit" can turn the Cancel-side instance Stale whenever the break lands on a shared screen, and story verification (57-09) would send a passing story to its gate.

- M2 **Regression results drop Unverified and Stale** (`regression_service.py:247-252` `_point`; L-094).
  What: the latest/trend point copies a fixed key list `("scenarios","passed","failed","flaky","blocked","skipped","not-run")`.
  Problem: `split()` routes regression-suite scenarios too (it reads every non-retired scenario of the app), so a regression execution can end with `totals = {scenarios: 4, passed: 2, unverified: 2, …}`; the Regression page's latest result and trend then show 4 scenarios with 2 passed and nothing else, and the two Unverified scenarios vanish. `pass_rate` is right (0.5) but the totals no longer add up.
  Fix: add `"unverified", "stale"` to the tuple (zero when absent) and the matching optional keys on the web regression point type; one test with a graph scenario in a regression execution.

- M3 **The fixture check's run path has no test** (`fixture_check.py:79-110` `FixtureCheckService.check`).
  What: a new job kind that exports HEAD, generates a one-step routed spec, runs Playwright on QA, reads the step document, records routed evidence and stores `last_check`.
  Problem: the only coverage is the 409 refusal in `test_flow_api.py:193-196`; nothing exercises a passing check, a failing check (cause `fixture`), the cancel return, the evidence written under `check-<stamp>`, or the `.auth` removal in `finally` (L-107). The routed tests' fake `record_fixture_check` (`test_testexec_routed.py:234`) covers `record_evidence`, not this service.
  Fix: a service test with a fake runner that writes a step document (passed, failed, none) and asserts `last_check`, the arrival's data key and that `checkout/.auth` is gone; plus the cancelled path.

### Minors
- m1 **A routed-only scenario has no title on the execution page** (`execution_service.py:444`). `titles` come from `selection["scenarios"]`, which is the legacy plan only; a scenario whose cases are all bound is in `selection.routed.plans` with `{id, key}` only, so `node["title"]` is `None`. Fix: add the routed scenarios' titles (carry `title` in the plan's `scenario`, or read them from `TestDesignStore`).
- m2 **A routed scenario never reads Flaky** (`graph_adapter.py:183`). `merge_scenario_rows` turns `flaky` into `passed`, and case rows are never flaky after a transition retry (in attempt 1 they were Blocked, not failed), so a route that passed on retry counts as Passed in `totals.flaky` and in `scenario_history`'s flaky badge, unlike a legacy scenario (D14.3). Fix: when the worst case status is passed and any step row of the scenario is `flaky`, store the scenario row as `flaky`.
- m3 **The fixture check does not require playwright-appian 0.4.0** (`fixture_check.py:55-71`). Routed runs and Record from here refuse below `ROUTED_MIN_APWT`; the fixture check does not, so on a 0.3.1 workspace the spec fails to import `waitForScreen`, no step document is written, and `last_check` is stored as `ok: false, cause: infrastructure, error: "the instance did not run"`, which reads as a broken fixture. Fix: add the same version check to `plan()`'s problems (one shared helper with `_routed_problems`/`_route_steps`).
- m4 **Fixture-check folders are never pruned** (`fixture_check.py:51-53`). Every check leaves `artifacts/fixture-checks/<app>/<key>-<stamp>/` with a full HEAD export, a Playwright report and traces; nothing deletes them (no other reference to `CHECKS_DIR`). Fix: remove `checkout` in the `finally` and keep only the report, or add the folder to the existing retention sweep (ADR-022).
- m5 **`depends_on` a case that is not read-only is always refused** (`planner.py:375`, `:397`). The dependency's instance is closed by its own effect, so the dependent gets "whose instance cannot continue". That is consistent with D19 ("mutating cases run in their own execution instance"), but it means `depends_on` works only on read-only dependencies; the planner test uses a read-only creator (`test_testexec_planner.py:109`). Record this in the As built (and the 57-09 author guidance) or let a dependent continue after its own dependency.
- m6 **The sub-spec's As built is empty** (`57-08-route-planner-and-execution.md` §8). The code points at it for decisions 1 and 6 (`planner.py` docstring "57-08 As built", `types/testing.ts` `creates_data`). Fill it (commits, algorithm, consumer list, decisions, the open §6 proof) before close.

### Nits
- n1 `record_fixture_check` in `record_evidence` (`graph_adapter.py` fixture branch) is not `once`-guarded like arrivals and replays; a second finalize pass rewrites `last_check` with an older run's result, possibly over a newer manual check. Pass the execution key and skip when `last_check.execution` already equals it.
- n2 `RouteService.build_route_module` (the HEAD export, the `node_modules` symlink, the build) runs only through a fake in `test_testexec_record_from_here.py:67`. Python's `rmtree` unlinks the symlink without following it, so the workspace's `node_modules` is safe, but one test asserting it survives would pin that.

## The dev's decisions
1. `request_cost` = every non-fixture instance: agreed as an upper bound, since 57-05 has no "creates" marker. The same bound applies to D21 (an instance that creates no data still gets its own data key, so two navigation-only instances verify a screen); name both in the As built.
2. Routed specs and the run's config generated into the checkout only: agreed (ADR-081 OK above).
3. Floor after the run's evidence: agreed for promotion (two instances' arrivals verify an accepted screen); not for demotion (M1).
4. A failed transition → Blocked scenario, a failed case → Failed: agreed; matches §6 ("Blocked, not Failed").
5. `split()` falls back on `ensure_current` failure: agreed (D12).
6. Route into another role's state starts at that role's start: agreed as a documented limit.

## Not checked
- §6 live proof on QA (branching flow, two instances, broken Submit → Blocked): not run, by instruction. It needs apwt 0.4.0 in a workspace (Genesis vendors 0.3.1 until 57-13) and a human-driven headed recording. **Acceptance of 57-08 is open.**
- Real routed runs, the real `waitForScreen`, and `record start --route` against apwt 0.4.0: only against fakes (`test_testexec_routed.py` runs real node with fake `@playwright/test`/`playwright-appian`).
- main and userb at DB v30 before the m0031 amendment (D38): `sqlite3 -readonly ~/.genesis/genesis.db` could not open the file from this session; I rely on the dev's read-only check.
- Package data for `templates/route-build.mjs` in a non-editable install (L-048): not built as a wheel here.
- The web pages (Executions, Execution, Verification totals) in a browser, both themes.

## Verdict: NEEDS_CHANGES
Fix M1 (no Stale from another instance's demotion, with a two-order test), M2 (regression totals keep `unverified`/`stale`) and M3 (a test of `FixtureCheckService.check`). The minors are small and can land in the same fix commit; m6 (As built) is required before 57-08 closes. All gates are green at `e4c8db77`.

## Re-review (round 2) — genesis-review, 2026-12-04

Commits reviewed: `fb426a92` (code, tests, web src, the scenario-plan fixture) and `e9e64e34` (web/static only);
HEAD = `e9e64e34`, tree clean. Diff read: `git diff e4c8db77..fb426a92` (21 files), plus the callers of the changed
functions (`finalizer.py:232` → `lifecycles(store, app, routed)`; `record_fixture_check` callers in
`graph_adapter.record_evidence` and `FixtureCheckService.check`; `route_apwt_problem` in its three users).

### Round-1 findings

- **M1 — fixed.** `_floored` (`graph_adapter.py:149-152`) now only maps passed → unverified; no Stale comes from
  this run's demotions. Each plan step carries its own elements' `lifecycles` when planned (`planner.py:420-456`,
  order transition, state, screen, matching `graph_rows`' `now` at `graph_adapter.py:168-170`); `lifecycles(store,
  app, plans)` (`graph_adapter.py:104-140`) reads an on-route element as verified when its passing arrivals verify it
  (`verified_by`, two data keys) or a transition has a passing replay; `_proven` = verified then or now. I checked the
  order-independence argument against the ladder (`flow_lifecycle.decide`, `flow_store._proof`): the passing
  arrivals of an element are the same set whatever order the instances are recorded in, and `_reset_arrivals`
  (`flow_store.py:403-406`) clears them on a declaration change, so old evidence cannot verify a re-declared
  element. The dev's objection to my round-1 suggestion holds (with "keep only the Unverified floor", A's rows still
  depend on whether B's pass or fail was recorded last). Old plans with no `lifecycles` degrade to "verified now"
  (`zip_longest` → `(None, now)`). Test `test_another_instances_failure_on_a_shared_screen_never_floors_this_instances_pass`
  (6 cases) passes. **My mutation probe** (a throw-away test outside the repo monkeypatching `graph_adapter`):
  removing the evidence override fails `promoted-a-first`; both changes together fail `verified-a-first` and
  `promoted-a-first`; but `_proven = now == "verified"` **alone passes all 6** (see n3).
- **M2 — fixed.** `regression_service._point` totals include `unverified`, `stale` (`regression_service.py:250-251`);
  web `TrendPoint.totals` requires both (`types/testing.ts:642`); `RegressionView.tsx:359-362` shows blocked /
  unverified / stale when > 0. Tests `test_a_regression_point_keeps_the_graph_scenarios_unverified_and_stale`
  (through the real `finalizer.outcome`, totals add up) and `regression.test.tsx` "counts graph scenarios…" pass. No
  golden fixture carries a regression point (grep `pass_rate` in `web/src/test/fixtures`: none).
- **M3 — fixed.** `tests/test_testexec_fixture_check.py` exercises `FixtureCheckService.check` over a real flow index,
  real `RouteService` and a real git export: pass (last_check, the arrival's `routed:fixture:` data key and
  `source_id`, the generated spec names, `.auth` and `checkout` gone, the step document kept), fail (cause
  `fixture`, `missing`), no document (`infrastructure`), cancelled before and after Playwright, pruning, the 0.4.0
  refusal, and n1.
- **m1 — fixed.** `plan_for` passes `title` (`route_service.py:160-161`), the plan's `scenario` carries it
  (`planner.py:468`), `detail` fills a missing title from `selection.routed.plans` (`execution_service.py:437-440`);
  web type and contract check updated (`phase57-contract.ts:226`). Test in `test_testexec_orchestrator.py:155-164`.
- **m2 — fixed.** `merge_scenario_rows` (`graph_adapter.py:208-218`): with `_RANK` flaky = passed = 4, a flaky
  graph scenario now replaces a passed legacy row and a flaky legacy row is kept. Test
  `test_a_route_step_that_passed_on_retry_makes_the_scenario_flaky` covers graph-only, over a passed legacy row, and
  no retry.
- **m3 — fixed.** One helper `routed.route_apwt_problem` used by `_routed_problems`, `RecordingService._route_steps`
  and `FixtureCheckService.plan` (`fixture_check.py:75-78`); tested by `test_a_check_needs_the_route_capable_playwright_appian`.
- **m4 — fixed.** `checkout` removed in the `finally` after `.auth` (`fixture_check.py:121-122`); `_prune` keeps the
  newest `CHECKS_KEPT` = 5 by exact `re.escape(key)-<stamp>` fullmatch, so `legacy-evaluation-2-…` is never touched
  (tested). The current check's folder has the newest stamp and is always kept.
- **m5 — open by design**, now in `planner.py`'s module docstring (lines 41-43); to be named in the As built.
- **m6 — open** (the As built is written after this verdict; not blocking per the brief, required before close).
- **n1 — fixed.** `record_fixture_check(once=)` reads and writes under `BEGIN IMMEDIATE` (`flow_store.py:542-553`,
  L-091), skipping when the stored `execution` equals the result's. The named residue (a manual check between a
  crashed first pass and its reconcile) is accepted; the fixture check's own direct write passes no `execution` and
  is never skipped.
- **n2 — fixed.** `test_removing_the_route_folder_never_touches_the_workspaces_node_modules` passes.

### New findings

- **n3 (nit) — the planned-lifecycles half of M1 has no test of its own.** With `_proven` replaced by
  `now == "verified"` and the evidence override kept, all 6 M1 cases pass, because in the `verified` case the
  pre-run arrivals (`r1`, `r2`) also verify the screen after the run. The planned half matters only when an
  element verified at plan time has no verifying evidence afterwards (for example its passing arrivals rotated out
  of `ARRIVALS_KEPT` by later failures, or it was re-indexed away between plan and finalize). Smallest fix: one
  `graph_rows` unit case with a step whose `lifecycles` are `["verified", "verified"]` and a `current` that reads
  `["stale", "stale"]`, asserting Passed. Not blocking: the code is correct by reading, and the mutation removing
  both halves is caught.
- **n4 (nit) — a pruned check folder can still be what an old fixture-check job's result points at** (`check` =
  the folder name in `last_check` is only overwritten by the next check, which is always kept, so `last_check`
  itself never dangles). Only an older job record's folder is gone. Acceptable; mention it in the As built with m4.

No blocker, major or minor findings this round.

### Gates (re-run by me at `e9e64e34`)

- [OK] `pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` → **2687 passed,
  4 skipped, 1 deselected** in 1004.32 s (foreground). Matches the dev's count.
- [OK] targeted: routed, fixture_check, regression, orchestrator, planner, record-from-here, flow API, flow index →
  199 passed.
- [OK] `ruff check genesis` + the six changed test modules → All checks passed.
- [OK] web `npm run typecheck` clean; `npm run lint` 0 errors (20 pre-existing warnings); `npx vitest run` → 95
  files, 1302 passed.
- [OK] stale bundle (L-089): fresh `npx vite build --outDir /tmp/57-08-r2-static`, then a separate `diff -r` against
  `web/static` → identical; `git status --short --untracked-files=all` empty.

### Checklist delta from round 1

- L-094 — now **OK**: the two missed consumers (regression point, routed-only title) are covered; the new `lifecycles`
  argument has one caller (`finalizer.py:232`) and `record_fixture_check(once=)` two (both checked).
- L-107 — now **OK with a test** (fixture check: `.auth` and `checkout` removed on pass, fail, no document and both
  cancel paths).
- L-091 — OK: `record_fixture_check` takes the write lock before its read.
- L-110 — OK: every count above is from a step I ran at `e9e64e34`.
- L-111 — the §6 live proof is still not run. All other round-1 lines stand.

### Not checked (unchanged from round 1)

- **§6 live proof on QA** (branching flow, two instances, broken Submit → Blocked): not run. It needs apwt 0.4.0 in
  a workspace copy and a human-driven headed recording. **Acceptance of 57-08 stays open.**
- Real routed runs, `waitForScreen` and `record start --route` against apwt 0.4.0; main/userb at DB v30 before the
  m0031 amendment; package data for `templates/route-build.mjs` in a non-editable install; the pages in a browser.

### Verdict: SHIP

M1–M3 and m1–m4, n1, n2 are fixed and tested; all gates are green at `e9e64e34`. n3 and n4 are optional. Before
57-08 closes: write the As built (m6), naming m5, the n1 residue, n4, and the open §6 live acceptance.
