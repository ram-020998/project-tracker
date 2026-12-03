# Review 57-06 — base e5a4df53 (genesis-review, 2026-12-04)

Reviewed: genesis `master`, commits `b849f4eb` (code, tests, web types, fixtures) and `f8883bbd` (web/static only),
HEAD = `f8883bbd`, tree clean. Spec: `57-06-http-api.md` (As built not yet written).

What this change does: it adds the Phase 57 HTTP contract. `genesis/api/testflow.py` serves the flow graph (with a
group hierarchy and `group`/`depth` slicing), a screen, the state inspector, fixtures, re-index, a runs list and
per-step outcomes, plus 501 stubs for the routes later sub-specs build. Every result DTO gains `outcome` + `cause`
beside the old `status`. The case DTO gains `binding`, `eligibility`, `target_screen` and `regression_marked`. Capture
proposals carry program flags that block apply (409 `flag_open`). The web gets the types, client calls and golden
fixtures recorded from real responses.

## Gates (re-run by the reviewer at f8883bbd)

- `cd genesis && .venv/bin/python -m pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe`
  → **2593 passed, 4 skipped, 1 deselected** in 918 s (the deselected probe hangs on this machine's docker/Colima,
  pre-existing, as 57-05 noted).
- `.venv/bin/ruff check genesis` → All checks passed.
- `cd web && npm run lint` → 0 errors, 20 warnings (baseline). `npm run typecheck` → clean. `npx vitest run` →
  **95 files, 1296 passed**.
- Stale bundle: `npx vite build --outDir /tmp/57-06-static` then `diff -r /tmp/57-06-static web/static` → identical.
  `git show --stat f8883bbd` touches only `web/static/**` (71 files).

## Checklist

ADRs
- [N/A] ADR-001 — no graph or agent control flow changed.
- [N/A] ADR-011 — no agent node added.
- [OK] ADR-012 — the new routes import only `kb/*` and `testexec/flow_index`; no workflow Python enters the app
  process (`api/testflow.py:41-45`).
- [N/A] ADR-019 — no core-major change.
- [N/A] ADR-021 — no workflow, gate or MCP write node.
- [OK] ADR-023 — plain FastAPI routes on the existing `api` router (`api/app.py:232-235`).
- [N/A] ADR-026 — no bind or auth change.
- [N/A] ADR-027 — no UI component added (types, client calls, fixtures only).
- [OK] ADR-028 — every route is on the `/api` router; the client builds paths with `testing(appUuid)` through
  `api.get/post/put` (`web/src/lib/api/testing.ts:166-191`); no `/api` literal in a component.
- [N/A] ADR-029 — no MCP/CLI registry change.
- [OK] ADR-030 — SQLite only, grouped queries in `kb/` (`kb/testdesign.py:_case_flow`, `kb/testexec_store.py:step_outcomes`).
- [OK] ADR-031 — no chat tool reaches these routes: `genesis/mcp/control_server.py` TOOLS are the ten run tools
  (list_launchable_workflows … list_session_runs), none of them names a testing path;
  `test_no_chat_mcp_server_names_a_flow_route` scans `genesis/mcp/**/*.py` for the route words.
- [N/A] ADR-032 — no credit figure.
- [OK] ADR-033 — the two new mutations (`PUT …/regression-mark`, `PATCH …target_screen`) and the capture apply are
  reachable only from the HTTP client; same evidence as ADR-031.
- [N/A] ADR-034 — no skill or sandbox change.
- [N/A] ADR-035 — no run input file.
- [N/A] ADR-037 — no SAIL stored; screen KB objects are uuid/type/name only (`kb/flow_views.py:screen_view`).
- [N/A] ADR-041, ADR-042, ADR-043, ADR-044, ADR-045, ADR-046, ADR-047 — not touched.
- [N/A] ADR-049 — no navigation change.
- [OK] ADR-050 — case retire/restore still goes through `lifecycle.transition` (`api/testdesign.py:389`), library
  items through `self.lifecycle.transition` (`testexec/library_service.py:885`); the regression mark and the target
  screen are not status changes.
- [N/A] ADR-055, ADR-056, ADR-057, ADR-058, ADR-059, ADR-060, ADR-061, ADR-062, ADR-063, ADR-064, ADR-065, ADR-067 —
  not touched (no case DTO field reaches a Hub publish: no `collab`/`hub` module reads `kb_test_*`).
- [N/A] ADR-068 — no design-object write.
- [N/A] ADR-069 — no workflow skill.
- [N/A] ADR-070 — object wiki untouched.
- [OK] ADR-071 — no new story surface.
- [N/A] ADR-072, ADR-073, ADR-074, ADR-075, ADR-076, ADR-077 — not touched.
- [OK] ADR-078 — retire stays retire (no delete); a retired case reads `eligibility.reason = "retired"`.
- [OK] ADR-079 — `target_screen` objects are resolved by `test_impact.resolve_object` (`api/testdesign.py:367-371`);
  `test_patch_accepts_a_target_screen_with_kb_confirmed_objects_only_and_null_clears_it` proves an unconfirmed uuid
  is stored as `null`.
- [OK] ADR-081 — no execution path added; walk run, fixture check and plan answer 501
  (`test_every_flow_route_answers_and_pins_its_contract_fixture`).
- [OK] ADR-082 — the fixture check (a QA call) is a 501 stub; no QA call is made by any 57-06 route.
- [N/A] ADR-083 — no browser agent.
- [OK] ADR-084 — the story-verification path still reads `status`; `outcome`/`cause` are added beside it only.
- [N/A] ADR-085, ADR-086, ADR-087 — not touched.
- [N/A] ADR-089 — no agent node.
- [N/A] ADR-090 — Run Detail graph untouched.
- [N/A] ADR-091 — no delete/replace route.
- [N/A] ADR-092 — Hub site untouched.
- [N/A] ADR-093 — no UI control added.
- [N/A] ADR-094 — no workflow.

Lessons
- [N/A] L-003, L-018, L-118 — no SSE.
- [OK] L-004 — SQLite stores only.
- [OK] L-010 — see ADR-028.
- [OK] L-011 — every new fixture is written by `tests/test_flow_api.py` from a real response (`record(...)` calls,
  e.g. `flow-graph`, `flow-state`, `error-flag-open`); existing fixtures gained keys only (diff shows additions only);
  `phase57-contract.ts` checks each with `Exact<T>` and `contract.test.ts` requires a check per fixture.
- [OK] L-017 — no chat trust change.
- [N/A] L-019 — no secret write.
- [OK] L-025, L-027 — ruff pinned run, clean.
- [OK] L-030 — this change touches `web/**`, so the frontend job runs.
- [N/A] L-031 — no Appian deployment call.
- [OK] L-039 — `test_every_case_read_carries_the_same_flow_fields` compares get, suite tree and story list; the
  capture flags are added in `CaptureStore._dto`, the one builder for get, list and apply.
- [N/A] L-041, L-042, L-043, L-044, L-045 — no agent or SDK change.
- [OK] L-048 — `web/static` rebuilt and committed (identical to a fresh build).
- [N/A] L-051, L-056, L-057 — no release in this sub-spec (L-056 applies at the release commit).
- [N/A] L-058, L-061, L-062, L-063, L-064 — no finalizer or stage.
- [N/A] L-068 — SPA serving untouched.
- [N/A] L-069 — no `<Button asChild>` (no component).
- [N/A] L-071, L-072, L-073, L-074, L-075, L-076, L-082, L-084, L-085, L-086 — not touched.
- [OK] L-081 — old `status` kept on every result DTO (`test_execution_results_keep_their_old_status_beside_the_outcome`);
  the web types mark `outcome`/`cause` optional and `executions.test.tsx` renders an execution without them.
- [OK] L-083 — fixtures are real responses on the 57-05 fixture workspace.
- [N/A] L-087, L-088 — not touched.
- [OK] L-089 — the bundle commit was checked after the build finished (`diff -r`, `git show --stat f8883bbd`).
- [N/A] L-090 — no table layout.
- [OK] L-091 — `set_regression_mark` is one UPDATE; `update_case` keeps its CAS; the flag check runs before any write
  in `ProposalService.apply` (`testexec/proposals.py:198-201`), and the apply's own CAS is unchanged.
- [OK] L-092 — new test module has unique name; no `tests/__init__.py`.
- [N/A] L-093 — no run→app bridge.
- [VIOLATION, partial] L-094 — producers and consumers of the new outcome are not yet listed (the spec §2 asks the
  dev to list every consumer and opt out each); see m6. The code side is additive (every consumer still reads
  `status`), so nothing is broken.
- [OK] L-095 — see ADR-079.
- [OK] L-096 — `test_each_literal_route_is_answered_by_its_own_handler` proves `regression` vs `regression/plan` vs
  `regression/walk-plan`, `test-scenarios/{id}` vs `…/plan`, `executions` vs `runs` by behaviour.
- [N/A] L-098, L-099, L-100, L-101 — not touched.
- [OK] L-103 — the case binding counts only a row whose `source_hash` equals the current script's `content_hash`
  (`kb/testdesign.py:_case_flow` join).
- [N/A] L-104, L-105, L-107 — no process, report or job.
- [OK] L-109 — one builder for the case flow fields (`TestDesignStore._case_flow`, reused by `case_flow` for the
  inspector); one reader for outcomes (`result_outcome`).
- [OK] L-110 — the gates above ran at f8883bbd on an unchanged tree.
- [N/A] L-111 — the brief and spec need no live acceptance for this contract sub-spec; the fleet was not touched.
- [N/A] L-112 — local work; applies at release (give it one CI run before the release commit).
- [N/A] L-113, L-115, L-116, L-117, L-119 — no Kiro, skill or registry change.
- [N/A] L-123 — no CSS.
- [N/A] L-125 — no live DB copied (no live check done).
- [OK] L-128 — no path built from an id: `screens/{key}`, `states/{ref}`, `runs/{key}` are looked up in the index or
  store, never joined to a folder.
- [OK] L-129 — no memory data in fixtures; `c.leaks == []` in the every-route test.
- [N/A] L-130 — no change detection.
- [OK] L-131 — `capture_flags` reads a list of mappings and ignores anything else; an unknown kind blocks
  (`test_every_flag_kind_has_resolutions_and_an_unknown_kind_blocks`).
- [OK] L-132 — the flag guard sits in `ProposalService.apply`, the only apply path for recording and compose
  captures (verification proposals have their own service and carry no flags); accept-all goes through it too.
- [N/A] L-133 — no cached status route.
- [OK] L-122 (outcomes) — `outcomes.json` is written by the backend from `RESULT_OUTCOMES`/`RESULT_CAUSES`/
  `LEGACY_RESULT_OUTCOMES` and compared to the web lists (`phase57-contract.ts` `outcomes`). Not applied to the
  other mirrored lists, see m4.

## Findings

### Blockers
none

### Majors
- M1 **A legacy `not-run` row always reads Blocked / prerequisite, even when the run stopped or the scenario was
  skipped** (`genesis/kb/result_outcomes.py:19-27`). What: `result_outcome(status)` maps from the row's own status
  only, and `not-run` → `("blocked", "prerequisite")`. Problem: Phase 51 writes `not-run` in three situations
  (`testexec/finalizer.py:53-88`, `genesis-workflows/workflows/test-execution/graph.py:251-258`): (a) a step after a
  failure or inside a blocked scenario, where Blocked/prerequisite is right; (b) a scenario the run never started
  because the run stopped (globalTimeout, a crash; its `error_text` is the report error), which is an infrastructure
  cause, not a prerequisite; (c) every step of a **skipped** scenario, which should read Skipped. Reproduced with the
  real functions: `result_rows(plan, {"scenarios": [{"key": "TS-000001", "status": "skipped"}]})` gives the scenario
  row `skipped → skipped` but its step `not-run → blocked/prerequisite`, and the unreported scenario TS-000002 and its
  step `not-run → blocked/prerequisite`. So the runs list's `summary.outcomes` and `runs/{key}/steps` count a timed-out
  or skipped run as blocked prerequisites, and `outcomes.json` and the golden fixtures pin that mapping for 57-08/57-11
  to build on. Fix: give `result_outcome` the parent scenario row's status for a step row (`results()` already returns
  scenario rows first; `step_outcomes` needs a self-join on `(execution_id, scenario_id, case_key IS NULL)`):
  step `not-run` under `skipped` → `skipped/None`; under `not-run` → `blocked/infrastructure`; under
  `failed|flaky|blocked` → `blocked/prerequisite`; a scenario row `not-run` → `blocked/infrastructure`. Add the three
  cases to `test_the_outcome_lists_have_one_home_written_for_the_web` (or a parametrized test) and rewrite
  `outcomes.json`. If skipped: the Last run overlay (57-11) and the runs list show "Blocked: prerequisite" for a run
  that died on infrastructure, which is the distinction D17 exists to make.

### Minors
- m1 **A legacy `failed` row claims cause `assertion`** (`kb/result_outcomes.py:20`). A Phase 51 case that failed on a
  navigation timeout because QA was down is stored `failed` and served `cause: "assertion"`. The docstring admits a
  legacy row cannot tell the two apart; then the honest value is `cause: null`, which the contract already allows.
  Fix: `"failed": ("failed", None)`. If skipped: a consumer that routes `assertion` to a product defect (57-09
  verification, ADR-084) would misroute infrastructure failures of old runs.
- m2 **Every read re-runs the scanner while HEAD cannot be indexed** (`testexec/flow_index.py:ensure_current`, now
  called by every flow route and every Test Design case read via `_flow_current`, `api/testdesign.py:259-266`). After
  a failed re-index `indexed_commit` stays the old commit, so each read calls `_reindex` again; failed texts are not
  cached (`roles.read_defines` caches only successes), so each case get, suite tree and story list spawns `node` again
  and logs a warning with a traceback. Fix: remember the last failed HEAD per app in `FlowIndexService` (in memory) and
  skip the automatic re-index for that same HEAD; the explicit `POST …/flow-index/reindex` bypasses it.
- m3 **`POST …/flow-index/reindex` runs the scanner twice on failure** (`api/testflow.py:94-97`). On
  `FlowIndexUnavailable` it calls `_current`, which calls `ensure_current`, which re-indexes again; if that second
  attempt happens to succeed it returns a 503 with `error_text: null`. Fix: split the refusal-body builder out of
  `_current` (it only needs `store.index_state`) and call it directly.
- m4 **The other mirrored lists have no both-ways parity test** (L-122). `ELIGIBILITY_REASONS`, `CaptureFlagKind` and
  `FlagResolution` are copied by hand into `web/src/types/testing.ts`; the web only checks that a fixture's reason is
  in the web list. If 57-10 adds a backend reason, no test fails until a fixture carries it, and the web union misses
  it. Fix: write `eligibility_reasons` and `flag_kinds` (kind → resolutions, blocks) into `outcomes.json` from
  `kb/flow_model.ELIGIBILITY_REASONS` and `CAPTURE_FLAG_KINDS`, and compare them in `phase57-contract.ts`.
- m5 **`?kind=walk` filters only the newest 200 executions** (`api/testflow.py:170`). With 200 newer scenario runs an
  older walk never appears. Fix: pass the kind set to `ExecutionStore.list` as SQL (`kind IN (…)` / `NOT IN`), then
  apply `limit`.
- m6 **L-094 consumer list owed in As built.** Spec §2 asks for every outcome consumer (Workbench Verification, Runs,
  run detail, regression page, story verification finalizer, Home's regression badge, schedules) with "updated" or
  "opts out, reads status". The code is additive so nothing breaks; write the list in As built.

### Nits
- n1 `screen_view` runs one `kb_objects` query per stub object (`kb/flow_views.py:screen_view`); one `IN (…)` query
  does it.
- n2 `graph_view` returns all app issues in `issues` even for a `group` slice; fine for an issues panel, but say so in
  the contract table.
- n3 `counts()` recomputes `ancestors()` for every state per group (O(groups × states)); fine at fixture size, worth
  one precomputed `state → ancestors` map before 57-11 draws a large app (L-034).

## Decisions the author asked about

- Legacy status → outcome: `flaky → passed` is right (passed on retry, D14.3). `not-run` needs the parent's status
  (M1). `failed → assertion` should be `failed/null` (m1).
- Eligibility's `not-on-walk` proxy (state or screen not plannable, deprecated, or a blocking issue on the state,
  screen or binding) is a fair stand-in until 57-10's walk plan exists, since D8 covers every plannable state. It is
  checked last, so the other reasons win. 57-10 must replace it with "the state is on a planned route"; record that as
  a hand-off.
- Assertions served as `{declared, hash}`: the 57-05 contract stores only a hash, so names cannot be served without
  inventing them. Accept; 57-11 must confirm the inspector mockup (57-03 §3 "state assertions or the route-verified
  sentence") can live with "declared" until a later spec stores labels.
- No `POST /test-scenarios/{id}/run`: correct, the spec row says "(existing run path)", and the executions POST is it.
- Runs kind: `walk` for execution kind `walk`, `scenario` for every Phase 51 kind. Matches D35; fine.
- 409 / 503 split: right, and tested both ways (`test_a_stale_index_is_409_with_its_time_and_a_never_built_one_is_503`).
  An app with no workspace answers 200 with an empty graph (`ensure_current` returns early), which is also right.
- Chat reach (ADR-031/033): verified, see the checklist.

## Not checked

- No live run on the fleet or a store copy (not required; the API was exercised through the full app in tests).
- The 57-11 pages that will draw these shapes do not exist yet, so whether the graph slicing reads well on a large real
  app is unproven (L-034).
- CI was not run (local work; L-112 at release).

## Verdict: NEEDS_CHANGES

Fix M1 with its regression test and rewrite `outcomes.json`; m1 changes the same table, so do it in the same commit.
m2–m5 are small and worth doing now since 57-07..57-11 build on these routes; m6 goes in As built.

---

# Re-review 1 — fix commit 85709819 (genesis-review, 2026-12-04)

Reviewed: `git diff f8883bbd 85709819` (12 files, +270/−61), HEAD = `85709819`, tree clean. `genesis-ctx check --since
f8883bbd` lists areas api, browser-testing, release-ci, security; the round-1 checklist answers stand, with the
changes below. The fleet was not touched (D38).

## Gates (re-run by the reviewer at 85709819)

- `.venv/bin/python -m pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` →
  **2601 passed, 4 skipped, 1 deselected** in 947 s. `tests/test_flow_api.py` alone → 35 passed.
- `.venv/bin/ruff check genesis` → All checks passed.
- `web`: `npm run typecheck` clean; `npm run lint` 0 errors, 20 warnings (baseline); `npx vitest run` → 95 files,
  1296 passed.
- Stale bundle: `npx vite build --outDir /tmp/5706-rr1-static`, `diff -rq` against `web/static` → identical;
  `git status` empty. The fix commit touches no `web/static` file, which is right since no shipped module changed
  (types and the contract check are test/type-only).

## Findings, one by one

- **M1 — fixed.** `result_outcome(status, *, parent, step)` (`kb/result_outcomes.py:32-40`) reads a step `not-run`
  through `LEGACY_NOT_RUN_STEP` (skipped → skipped/None, not-run → blocked/infrastructure, default
  blocked/prerequisite); a scenario row `not-run` → blocked/infrastructure. Both store readers pass the parent:
  `ExecutionStore.results` builds `parents` from the scenario rows (`testexec_store.py:1239-1244`), `step_outcomes`
  self-joins on `(execution_id, scenario_key, case_key IS NULL)` (`:1219-1227`), and `runs/{key}/steps` now serves
  the stored `outcome`/`cause` from `results()` (`api/testflow.py:202-203`), so there is one reader. I checked the join
  key: a plan holds each scenario once with one instance (`generator.py:85-97`, `finalizer.result_rows` keys the
  report by scenario key), so `scenario_key` is unique per execution and the join cannot double-count. The other two
  `result_outcome` callers (`ExecutionStore._history`, `TestDesignStore` `last_result`, `testdesign.py:378-384`) skip
  `not-run` rows in SQL, so they need no parent. Tests: `test_a_legacy_step_reads_by_its_scenario_rows_status` (5
  cases, through `results`, `step_outcomes` and the route) and `test_the_finalizers_rows_for_a_skipped_and_an_unreported_scenario`
  (the real `result_rows`, my round-1 repro) both pass; the old mapping would fail the `skipped` and `not-run` cases.
  `outcomes.json` carries `legacy_not_run_step` with `*` for the default.
- **m1 — fixed.** `"failed": ("failed", None)`; the three fixtures change only `cause` (`execution-detail`,
  `flow-case-result`, `flow-run-steps`), and the two tests that pinned `assertion` now pin `None`.
- **m2 — fixed.** `FlowIndexService._failed[app] = (head, FLOW_INDEX_VERSION)` on a failed reading, popped on a
  success; `ensure_current` checks it under the same per-app lock and raises with the stored `error_text`
  (`flow_index.py:95-117`). There is one `FlowIndexService` per app process (`api/app.py:168`), and the library
  service's after-commit hook calls that same instance (`app.py:211`), so the memory is shared by every path.
  `test_a_failed_head_is_not_rescanned_on_every_read_but_reindex_tries_again` shows 3 graph reads + 3 case reads → one
  scanner call, and the case read still answers 200.
- **m3 — fixed.** `_unavailable` builds the 409/503 from `store.index_state` only; the reindex route calls it on
  `FlowIndexUnavailable` (`api/testflow.py:56-66, 96-99`). The same test asserts the reindex makes exactly one more
  scanner call.
- **m4 — fixed.** `outcomes.json` adds `eligibility_reasons` and `flag_kinds` from `fm.ELIGIBILITY_REASONS` and
  `CAPTURE_FLAG_KINDS`; the web's `CAPTURE_FLAG_KINDS` is now a `const` the two types derive from
  (`types/testing.ts:287-297`), and `phase57-contract.ts` compares all four lists with `toEqual` and pins the
  document's keys, so a value on one side only fails.
- **m5 — fixed.** `ExecutionStore.list(kinds=)` filters in SQL before `LIMIT`, `[]` returns no rows
  (`testexec_store.py:1143-1155`); the route maps `walk` → `[]` and `scenario` → all four execution kinds.
  `test_the_runs_list_filters_by_kind_before_its_limit` passes.
- **m6 — the planned list is close to complete.** I grepped every reader of `kb_test_results`, `ExecutionStore`,
  `results()`, `_history`, `last_result` and `outcome` (backend and `web/src`). Add these to As built:
  - **writer:** `genesis-workflows/workflows/test-execution/graph.py` (writes `results.json`'s statuses, which
    `finalizer.result_rows` reads), keeps the old statuses until 57-08;
  - **updated (additive):** `regression_service` regression items' `last_result` (from `scenario_history` →
    `_history`, now carries `outcome`/`cause`), and the case and scenario history routes in `api/testing.py` (same
    `_history`);
  - **opt-out:** `web/src/features/testing/logic.ts` status labels/tones (read `status`).
  The rest of your list matches what I found. `runtime/preflight.py`, `cli/main.py`, `runs/manager.py` and
  `testing/scan_recording.py` import `testexec` but read no result status; schedules' `outcome` is a different
  concept, as you say.
- **n1 — fixed.** One `IN (…)` query; `ORDER BY id` with a dict means the newest open row wins (`flow_views.py:206-213`).
- **n2 — fixed.** `graph_view` docstring says `issues` is app-wide for a slice.
- **n3 — fixed.** `chains` computed once per screen group (`flow_views.py:172`).

## New findings

### Blockers
none

### Majors
none

### Minors
none

### Nits
- n4 A `WorkspaceError` from `ws.tree_texts` (`flow_index.py:83-87`) records the error but does not set `_failed`, so
  a broken git tree is re-read on every call. That path is a git call, not a `node` spawn, so it is cheap; leave it
  unless 57-11 shows it in a log. No change asked.

## Not checked

- No live run on the fleet or a store copy (not required for this contract sub-spec; D38 respected).
- The `walk` → `[]` branch of the runs list is exercised only by code reading (no walk executions exist before 57-10).
- CI was not run (local work; L-112 at release).

## Verdict: SHIP

M1 and m1–m5 are fixed with regression tests that fail on the old code; n1–n3 are done. Write the m6 consumer list in
As built with the three additions above.
