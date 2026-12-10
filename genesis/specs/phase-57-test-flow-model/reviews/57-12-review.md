# Review 57-12 part 1 — the whole of Phase 57 (genesis-review, 2026-12-05)

Bases and heads (resolved with `git rev-parse`):

| Repo | Base | Head | `genesis-ctx check` |
|---|---|---|---|
| genesis | `017349c7` (= `44e48eee~1`) | `31f1b766` | 344 changed files (250 outside `web/static`) |
| playwright-appian | `38f87fd` | `408441d` | 40 changed files |
| genesis-workflows | **`43c3f12`** | `4499b7d` | 24 changed files |

The brief's genesis-workflows base `4b7e2ce~1` resolves to `6ffe6b3`, which is the 57-07 feature commit itself
(action-capture 0.4.0). Diffing from there would skip 57-07's main change, so I used its parent `43c3f12` (the v0.29.0
release), as the 57-07 As built and the umbrella ledger imply.

What this phase does: it builds a flow model of each application (screens, workflow states and transitions) from
recordings. The model's facts live in the test workspace files and genesis.db indexes them. Cases bind to states,
and a program planner runs them on planned routes with the outcomes Passed, Failed, Blocked, Unverified, Stale and
Skipped. Regression runs person-selected flows grouped into packs, which replace 57-10's coverage walk (D43). Test
Design becomes screen-first, story verification binds cases to states, and the web gains the Flow map and its pages.

This is part 1 only: the independent review and the gates. **Live acceptance (§3, A1–A22) has not been run.** The
release must wait for it (L-111).

## Checklist

All three checks list almost every ADR and lesson, because the diff touches every area (`web/static` alone maps to
web-shell, web-runs, chat and others). I answer the lines that this phase's code reaches with evidence, then the rest
as a group.

### ADRs (genesis, playwright-appian, genesis-workflows)

- [OK] ADR-081 (one home for test code, program-only executions). Screens, `from`/`to`, `at`/`effect`/`data` and
  fixtures live in the workspace files. m0031's tables are an index written only by `FlowIndexStore.replace` from the
  scanner (`m0031_test_flow.py:3-8`). `test_files_to_index_to_files_round_trip` (`tests/test_flow_index.py:193`)
  checks files → index → files. No route writes a graph fact. Merge, split and deprecate go through
  `POST …/graph-proposals`, which creates a reviewable `graph` capture (`api/testflow.py:187-200`). D46: the case page
  shows the effect and links to the script (`CaseFlowSection.tsx:99-106`). Routed specs are generated into the run's
  checkout and never committed (57-08 decision 2; the 57-08 reviewer placed this inside ADR-081 (5)).
- [OK] ADR-082 (QA only, as test users). Pack runs, routed runs and fixture checks check readiness before they queue
  or launch (`execution_service.py:366`, `:453`, `fixture_check.py:73-81`). The scan below found no QA host
  and no test username in any committed file.
- [OK] ADR-083 (credentials never reach an agent). The story-verification author reads `inputs/flow-graph.json`,
  which holds graph data only. Passwords reach only the Playwright child (`runner.py:120`). Route steps never fill a
  password, because login is the saved storage state.
- [OK] ADR-084 and its amendment. `verification_verdict` (`testexec/verification_flow.py:234-256`) gives
  `failed` → Implementation only for a Failed case. Blocked, Unverified, Stale and Skipped with nothing Failed give
  `blocked`, which goes to the gate.
- [OK] ADR-078 and its amendment. test-design-analysis 0.3.0 refuses new cases and `e2e-N` refs in `v_scenarios`
  (`workflows/test-design-analysis/graph.py:1511`, `:1737`). Packs are retired, not deleted (`api/testflow.py:337`).
- [OK] ADR-079 / L-095. A target screen from a workflow or from the case page resolves each object against the KB
  (`kb/testdesign.py` `_design_target_screen`; `api/testdesign.py:367`).
- [OK] ADR-087. The `regression_pack` target allows at most one schedule per pack, checked inside BEGIN IMMEDIATE
  (`runtime/schedule_store.py:213-232`). The suite rule still counts only `regression` targets. A `blocked`
  execution does not count toward the auto-pause (`runtime/scheduler.py:68`). The amendment's text is still the
  walk's (m3).
- [OK] ADR-050. Graph lifecycle moves go through `GRAPH_TRANSITIONS` and `LifecycleService` (`kb/flow_lifecycle.py:1-8`).
- [OK] ADR-072. `RP-` and `RF-` keys come from `kb_sequences` inside the create transaction (`kb/testdesign.py:81-88`,
  `kb/regression_packs.py:122`, `:231`).
- [OK] ADR-028 / ADR-031 / ADR-033. Every new route is under `/api`. `test_no_chat_mcp_server_names_a_flow_route`
  (`tests/test_flow_api.py`) keeps the routes out of chat.
- [OK] ADR-036 / ADR-037. The parser change is a three-line allowlist that stores URL stubs, which are metadata
  (`genesis_appian_parser/api.py`). No SAIL is stored.
- [OK] ADR-011 / ADR-089 / ADR-094 / ADR-006 / ADR-019 / ADR-012 (genesis-workflows). `validate_library` passed for 19
  workflows: reliability lint, META↔yaml, skills declarations, catalog and pins. The bind gate is the standard
  escalation gate with a *Leave unbound* extra. The trace helpers are copied into the workflow so that `graph.py`
  stays standalone.
- [OK] ADR-093 / ADR-027. ESLint has 0 errors, so the native-control guard holds. vitest includes jest-axe.
- [N/A] Every other ADR on the three lists (001–010, 013–018, 020–027, 029–030, 032, 034–035, 038–049, 051–071, 073–077,
  080, 085, 086, 088, 090–092). Those lines come from areas that only the rebuilt bundle or untouched layers map to.
  This phase adds no Hub, collaboration, memory, chat-mode, KB-sync, report-origin or Kiro-engine code. ADR-090:
  `run-detail/graph/layout.ts` and `ElkEdge.tsx` changed only to share the layout with the Flow map, and the run-detail
  tests pass.

### Lessons

- [OK] L-094 / L-122 (every consumer, lists tested both ways). Outcomes, causes, statuses, eligibility reasons, flow
  statuses, flow issue kinds and capture flag kinds each have one backend list
  (`kb/result_outcomes.py:14-15`, `kb/flow_model.py:765`, `kb/testexec_store.py`). That list is written into
  `outcomes.json` and asserted equal by `test_the_outcome_lists_have_one_home_written_for_the_web`
  (`tests/test_flow_api.py:648`). The web compares the same file with its own lists
  (`features/testing/phase57-contract.ts:312-318`). Web label maps are `Record<…>` over those types
  (`flow/meta.ts:36,50,110`, `logic.ts:115`), so tsc fails when one is missing. **Gap:** execution kinds and schedule
  target types have no both-ways test (m1).
- [OK] L-109. The fingerprint is read only by apwt (`src/fingerprint/read.ts`, `model.ts`). Routed specs and the
  fixture check import `waitForScreen` from playwright-appian (`testexec/routed.py:274`, `:598`). Screen fingerprints
  in proposals must be copied from a trace read: the workflow's `fingerprint_from_read` (`action-capture/graph.py:950`)
  checks this, and a person's landmark must come from the same read (`capture_apply.py:44-55`).
- [OK] L-103. Transitions cascade from actions and setups, and bindings cascade from case scripts
  (`m0031_test_flow.py:114-152`). `test_index_rows_cascade_with_their_catalog_source` (`tests/test_flow_migration.py:113`)
  covers it.
- [OK] L-102 / L-125 (m0031 as finally amended). m0031 only adds tables and columns, is forward-only and has no down.
  Its last change is `0055f7d2` (2026-12-05 12:48), before main's restart (backups 21:45, D47). I ran it myself on
  online-backup copies, never a file copy: userb v30 → `migrate` applied `[31]`, a second `migrate` applied `[]`,
  `integrity_check` ok and `foreign_key_check` 0 rows. The migrated userb copy, main's copy (migrated by the D47
  restart) and a fresh store have identical schemas: 165 objects, and the only two differences are LangGraph's
  `checkpoints`/`writes`, which the saver creates and no migration owns. The opt-in real-store test is stale since
  D47 (m2).
- [OK] L-105 / L-129 (secrets in evidence). I read both fleet instances' test-user passwords in-process, without
  printing them, and ran `runner.secret_files` (raw, JSON, `\u`-JSON, HTML/XML forms; zips and the report's embedded
  zip opened) plus a base64 check over 524 files. Those are every file added or modified in the three repos since
  their bases, plus the whole phase-57 tracker folder. Result: **0 hits**. The QA host and the test usernames appear
  in 0 committed files. The committed screenshots are 57-03 mockups and the 57-11 stubbed-API probe; none comes from
  QA. Data-bearing dialog titles in the 57-02 reads are hashed (`h:…`).
- [OK] L-101. No new `npx` call lacks `--no-install` (diff grep over genesis and genesis-workflows: 0).
- [OK] L-104 / L-107 / L-108. A fixture check registers its pid dir for reaping (`api/testflow.py:233`) and removes
  saved logins and the checkout in a `finally` (`fixture_check.py:120-123`). A queued pack run that cannot launch ends
  `error` through the CAS `_fail` (`execution_service.py:419-428`).
- [OK] L-091. Pack and flow creation, `rewrite_end_states` and the per-pack schedule check take the write lock first.
- [OK] L-124. A pack run names its pack in the durable `regression_pack_id` column, which the busy check and
  `last_run` read.
- [OK] L-096. The literal `regression/flows/propose` is registered beside `{flow_id}` routes that take only
  PATCH/DELETE. `test_flow_api` asserts that `PATCH …/propose` is 405/422.
- [OK] L-128. Fixture keys match `^[a-z0-9][a-z0-9-]*$` (`kb/flow_model.py:40`). The check route accepts only a
  key already in the index (`api/testflow.py:217`).
- [OK] L-015. The main chunk is `index-Jjv7NqHR.js`, 2,722,693 B, and holds no elkjs (`org.eclipse.elk`) or React
  Flow (`react-flow__`) strings.
- [OK] L-011 / L-039. The new fixtures are recorded from real responses (57-06, 57-14 reviews). The pack list and get
  share one builder.
- [OK] L-106. The bind gate's prompt is built from the binding rows (57-09).
- [OK] L-110. Pack runs never promote actions: `_promote_actions` roots on passed scenarios only, and a pack run has
  none (`testexec/finalizer.py:246-256`). This is the conservative reading of D28.
- [OK] L-112. The new genesis tests that need node skip without it (the `installed` fixture,
  `tests/test_testexec_library.py:77`), so the python:3.13 CI image will skip them. The CI-image run itself is 57-13's.
- [OK] L-042 / L-115 (genesis-workflows). Agents read their inputs as files. `validate_skills` passed for 5 skills
  with a strict front-matter check.
- [N/A] L-057 / L-033 / L-119 / L-056. Pins (genesis-workflows still on `genesis.git@v0.85.0`), vendoring apwt 0.4.0
  and the tag all belong to the 57-13 release.
- [N/A] Every other lesson on the three lists (L-001–L-093 not named above, L-097–L-100, L-113, L-114, L-116–L-118,
  L-120, L-121, L-123, L-126, L-127, L-130–L-133). Those areas are not reached: no SSE, no ACP/v3 engine, no
  memory, no fork, no Hub, and no new startup sweep.

### Gates (each re-run by me)

| Gate | Result |
|---|---|
| playwright-appian `npm run lint` | eslint `--max-warnings 0` clean, prettier clean |
| playwright-appian `npm run typecheck` | clean (both tsconfigs) |
| playwright-appian `npm test` | **102 files / 1498 passed** |
| genesis `ruff check genesis` | All checks passed |
| genesis `pytest -q --deselect tests/test_config.py::test_server_readiness_probe` | **2768 passed, 4 skipped, 1 deselected** (20 min 10 s) |
| parser `ruff check .` / `pytest` | clean / **54 passed, 1 skipped** |
| web `npm run lint` | 0 errors, 20 warnings (the known react-refresh / exhaustive-deps ones) |
| web `npm run typecheck` | clean |
| web `npm test` | **103 files / 1381 passed** |
| web fresh build `npx vite build --outDir /tmp/57-12-static` then `diff -r` against `web/static` | **identical** |
| genesis-workflows `ci/validate_library.py` (genesis venv) | PASSED, 19 workflows |
| genesis-workflows `ci/validate_skills.py` | PASSED, 5 skills |
| genesis-workflows `pytest -q workflows --ignore=workflows/_fixtures` (genesis venv) | **721 passed** |

The genesis-core and kiro-agent-sdk packages are unchanged since the base, so I did not re-run them. CI was not run
and nothing was pushed.

## The ten review points (57-12 §1) and the extra checks

1. **Identity (D2, D4): OK.** A new screen whose required fingerprint equals a stored one is flagged
   `matches_existing_screen`, and a reuse whose fingerprint differs is flagged `fingerprint_differs`
   (`testexec/capture_checks.py` `check_proposals`). Names are labels only. apwt's R1 replaces the segment after
   record, start-process, action and task with `<id>` (`src/fingerprint/model.ts:80-93`). Its negative corpus
   (`tests/fingerprint/model.test.ts:270`) and Genesis's scrub guard keep data out. There is one page reader (above,
   L-109).
2. **Files are the one home (D13): OK.** See the ADR-081 and L-103 lines. Every mutating route in `api/testflow.py`,
   `api/testing.py` and `api/testdesign.py` writes either code (library saves and case scripts, which are the files),
   a reviewable proposal, or a catalog row that holds a person's choice (packs, flows, `regression_marked`, target
   screens; D43 (9)).
3. **Lifecycle (D21): OK.** `verified_by` needs two passing arrivals with different known `data_key`s
   (`kb/flow_lifecycle.py:33-36`). A fixture instance's data key is the same on every run, so it never verifies alone.
   `route_floor` returns `unverified` for any accepted element (`:73-80`). Planning uses accepted and verified only
   (`GRAPH_PLANNABLE`).
4. **Execution (D17, D24): OK.** A failed transition or checkpoint Blocks the rest of the route with a distinct cause
   (`testexec/routed.py:414-455`: `assertion`, `infrastructure`, `state_corruption`, `fixture`). No agent runs at run
   time; story verification's triage runs after the run, as ADR-084 already allows. The Phase 51 generator goldens
   (`tests/fixtures/testexec/generated*`, `tests/test_testexec_generator.py`) are unchanged since the base and still
   pass, so the legacy output is byte-identical. `test_a_scenario_with_no_bound_case_is_unchanged_by_the_orchestrator`
   (`tests/test_testexec_orchestrator.py:174`) covers the split. One result model serves both adapters
   (`result_outcome`).
5. **Outcomes everywhere (L-094, L-122): OK for the six outcomes,** with the m1 gap for execution kinds and schedule
   targets. I checked 57-08 §8.5's consumers and the ones 57-14 added: Home's `regression.source`
   (`kb/app_signals.py`, `app-signals.ts` `regressionLabel`), the executions filter and labels
   (`ExecutionsView.tsx:24-29`), the schedule wizard, detail and logic (`regression_pack`), and the scheduler outcome map.
6. **Ride-along (D9, D19): OK.** `ride_along_eligibility` refuses `mutating`, then any effect not read-only or
   navigation (so `unknown`), then data, fixtures, `depends_on`, and anything not on a valid flow
   (`kb/flow_model.py:780-807`). After a ride-along case, the screen is checked again. A mismatch is
   `state_corruption` and stops the route (`routed.py:427-440`). A ride-along assertion failure does not stop it.
7. **Fixtures (D20): OK.** A missing fixture, a stale one or one with several roots is refused with cause `fixture`
   (`testexec/planner.py:322-332`). A failed fixture step Blocks with cause `fixture` (`routed.py:455`). A fixture check
   that fails with no cause stores `fixture` (`fixture_check.py:116-117`).
8. **Safety: OK.** See ADR-082/083, L-101, L-104, L-105 and L-107 above. The toolbar's bypass and positive corpora
   pass (`tests/recorder/toolbar.test.ts:184`, `:219`).
9. **Test Design / verification (57-09): OK.** There is no `e2e-N` (point 9 evidence above). Target screens keep a
   UUID only when the KB confirms it (L-095). The verification mapping sends Blocked, Unverified, Stale and Skipped to
   the gate (`verification_flow.py:251-253`).
10. **ADR drafts: they drift from what was built.** See m3.

- **D43 / D45: OK.** A flow is stored only from the steps the person confirms: `add_flow` stores the client's list
  only when it is valid now and never reorders it (`api/testflow.py:345-353`). `flows/propose` takes ordered `via`
  states (`:303-315`), and the dialog sends them (`AddToRegressionDialog.tsx:34,65`). A merge or split rewrites flow
  end states in the same apply (`testexec/proposals.py:455-479`). **No coverage-walk path is left:** `git grep -i walk`
  over `genesis/`, `web/src` (outside `/dev`), `tests` and the three changed workflows finds only two comments, both
  saying the walk was replaced (`planner.py:52`, `schedule_store.py:45`).
- **D46: OK** (`CaseFlowSection.tsx:99-106`; no API writes `effect`).
- **No 501 or `not_implemented` anywhere: OK.** `git grep -E "\b501\b|not_implemented|notImplemented"` over genesis
  `genesis/`, `web/src`, `tests`, genesis-workflows `workflows`/`skills` and playwright-appian `src` gives 0 hits.
  The only `NotImplementedError` is LangGraph's, named in a `runtime/checkpoint.py` comment.

## Findings

### Blockers

None.

### Majors

None.

### Minors

- m1 **Execution kinds and schedule target types are not tested both ways against the backend**
  (`web/src/types/testing.ts:455`, `web/src/features/schedules/wizard-model.ts:13`,
  `web/src/features/testing/contract.test.ts:204`; owner 57-14, on 57-06's contract). What: the backend's lists are
  `VALID_EXECUTION_KINDS` (`kb/testexec_store.py:63`) and `TARGET_TYPES` (`runtime/schedule_store.py:46`). The web
  copies them by hand as the `ExecutionKind` and `TargetType` unions. `contract.test.ts`'s `row()` still accepts only
  the four Phase 51 kinds. Problem: adding a sixth execution kind or a fifth target type to the backend passes every
  test, while the web filter, labels and wizard silently lack it. This is the L-122 case, and the outcome lists right
  beside them already avoid it. Also, an executions-list fixture can never carry a `regression_pack` row, because
  `row()` would refuse it, so the list's pack-row shape is unchecked. Fix: in
  `test_the_outcome_lists_have_one_home_written_for_the_web`, add `execution_kinds` and `schedule_target_types` to
  `outcomes.json`. Export const arrays beside the two unions, assert them equal in `phase57-contract.ts`, and use the
  array in `row()`. If skipped: the next kind or target can be missed silently.
  - **Fixed in genesis `3e463ff1`** (bundle `f1088594`; genesis-dev, 2026-12-05). `outcomes.json` gains
    `execution_kinds` (`VALID_EXECUTION_KINDS`) and `schedule_target_types` (`TARGET_TYPES`), written by
    `test_the_outcome_lists_have_one_home_written_for_the_web`. The web lists are const arrays, `EXECUTION_KINDS`
    (`types/testing.ts`) and `SCHEDULE_TARGET_TYPES` (`types/schedules.ts`); `ExecutionKind` and `TargetType`
    (`wizard-model.ts`) derive from them. `phase57-contract.ts` compares both with `outcomes.json`, and a type-level
    `Same<>` ties `ScheduleTarget["type"]` and `ScheduleTargetInput["type"]` to the list, so tsc fails on a variant
    in only one of them. `contract.test.ts` `row()` uses `EXECUTION_KINDS`, and a new check runs
    `regression-pack-run.json` through `row()` with `ROW` + `PACK_RUN_EXTRA`, so a pack row's shape is now pinned.
    Other copies (L-094): the Executions kind filter is built from `KIND_LABEL` (a `Record<ExecutionKind>`, same
    order as before). On the backend, `GLOBAL_TIMEOUT_S`, `_RUN_TITLES` and the scheduler's target handlers are tested
    against the two lists (`test_every_backend_map_over_execution_kinds_or_target_types_covers_the_one_list`). Left
    as is: `APP_TARGETS` (a deliberate subset) and the phase54 dev mockup's own `TargetType`.
    Mutation checks: an extra web kind fails `outcomes.json matches its type`; an extra target type fails tsc in
    `phase57-contract.ts:32` and `ScheduleWizardPage.tsx:42`. The executions-list fixture still holds only an
    `adhoc` row (not re-recorded here).
- m2 **The opt-in L-125 migration test fails since D47** (`tests/test_flow_migration.py:185`, `:213`; owner 57-05).
  What: `test_m0031_on_an_online_backup_of_the_real_store` backs up `~/.genesis/genesis.db` read-only and asserts that
  it is at v30. Problem: main is at v31 since the D47 restart, so `GENESIS_M0031_REAL_COPY=1 pytest … -k real_store`
  fails with "the real store is at v31". I ran it: 1 failed. It only opened the store read-only. The one store left
  at v30 is userb's, which this test cannot reach. Fix: take the store path from the variable
  (`GENESIS_M0031_REAL_COPY=<path>`), and when the copy is already at v31, assert that `migrate` applies `[]` and that
  the schema equals a fresh store's (what I checked by hand above). If skipped: the documented L-125 proof cannot be
  re-run before the release, and 57-13's own check would fail if it tries.
  - **Fixed in genesis `3e463ff1`** (genesis-dev, 2026-12-05; m0031 unchanged, D47). `GENESIS_M0031_REAL_COPY=1`
    copies main's `~/.genesis/genesis.db`; any other value is a store's path. The test accepts a source at v30
    (`migrate` applies `[31]`, the new tables are empty) or at v31 (`migrate` applies `[]`). Either way it checks
    `integrity_check` ok, no new `foreign_key_check` row, every table's row count unchanged, and a schema equal to a
    fresh store's. The comparison collapses SQL whitespace, because main's oldest `run_events` CREATE text is
    indented differently, and leaves out LangGraph's `checkpoints`/`writes`. The test prints which case ran. Both
    runs used an online backup from a `mode=ro` connection, never the live file:
    - main (`GENESIS_M0031_REAL_COPY=1`): **already v31, nothing applied**; 75 tables, counts unchanged
      (`kb_test_actions` 8, `kb_test_cases` 126, `kb_objects` 3348); schema = a fresh store's (163 objects). 1 passed.
    - userb (`=~/.genesis-fleet/instances/userb/state/genesis.db`): **v30 → v31, migration applied**; 64 tables,
      counts unchanged (`kb_objects` 2790); schema = a fresh store's (163 objects). 1 passed.
    - Afterwards the live stores read v31 (main) and v30 (userb) (`mode=ro&immutable=1`). Neither server was
      restarted: pids 50488 (:8760) and 41258 (:8761) were unchanged.

  Gates for both fixes (genesis `3e463ff1`): `pytest -q --deselect tests/test_config.py::test_server_readiness_probe`
  **2769 passed, 4 skipped** (17 min 39 s); `ruff check genesis` clean, and the two touched test files clean; web
  `typecheck` clean, `lint` 0 errors (the 20 known warnings), `npm test` **103 files / 1382 passed**; `npm run build`
  committed as `f1088594` (84 files: the hash cascade), and a second fresh build `diff -r` gave identical.
- m3 **The ADR drafts do not match what was built** (`adr-drafts.md`; owner 57-14 for regression, 57-08/57-09 for
  the rest; filed by genesis-docs at 57-13). What and fix, line by line:
  - `:44`, `:49` ADR-096 is still titled and ruled as "the regression walk". It should say regression packs of
    person-confirmed flows (D43), proposed through ordered via states (D45). Each flow is one instance on one request.
    A broken or stale flow reads Blocked/Stale with its reason, and a merge or split rewrites flow end states.
  - `:97`, `:100` The ADR-087 amendment still says "regression walk". It should be the `regression_pack` target, at
    most one schedule per pack, beside the suite's one per application.
  - `:92` The ADR-084 amendment names Blocked and Unverified. The code also sends Stale and Skipped to the gate
    (`verification_flow.py:251-253`). It should also name the bind gate and its *Leave unbound* answer (57-09).
  - `:13`, `:35` ADR-095 says genesis.db "only indexes" the files. The DB also holds program-owned evidence,
    lifecycle and provenance (`kb_test_graph_evidence`), observed view tabs, and a person's selections (packs, flows,
    `regression_marked`, target screens), as m0031's own docstring says.
  - `:56-58` ADR-096's causes list omits `prerequisite` and `unbound` (`kb/result_outcomes.py:15`).
  - `:82-86` The ADR-081 amendment should state that routed specs are generated into the run's checkout and never
    committed. ADR-081 (2) says generated specs are committed (57-08 decision 2).

  57-13 §3 (lines 51-53) and 57-14 §10.14 already plan the first two. The other four are not written down anywhere.
  If skipped: Genesis files non-negotiable rules that contradict the code.

### Nits

- n1 The brief's genesis-workflows base `4b7e2ce~1` skips the 57-07 feature commit (see the header). The ledger
  (umbrella §7) lists `6ffe6b3, 4b7e2ce` for 57-07, so 57-13's release notes should diff from `43c3f12`.

## Not checked

- **Live acceptance, all of §3 (A1–A22).** This includes the deferred proofs: the 57-04 headed toolbar check (A2), the
  57-08 branch proof (A6) and the 57-14 pack proof (A9). It is part 2 of 57-12.
- The real-browser width and theme probe of the §2 pages (A12; 57-11 decision 6). Only jsdom and jest-axe cover them.
- The CI-image run (L-112): 57-13's, by the brief.
- Visual content of the 134 committed screenshots. By folder they are 57-03 mockups and the 57-11 stubbed-API probe
  (no QA). Image content cannot be text-scanned.
- QA data other than passwords, the QA host and the test usernames. "QA data" has no defined needle, so I spot-checked
  that the 57-02 reads hash data-bearing titles.
- A line-by-line re-read of every sub-spec diff. Twelve per-sub-spec reviews, all ending SHIP, covered that depth. I
  read the cross-cutting paths above, the call sites they touch, and m0031 in full.
- userb (:8761) runs the shared editable venv at v30 without a restart (D38/D47). A worker it spawns imports the new
  code. This is accepted, and nothing in part 1 touched it.

## Verdict: SHIP

There are no blockers and no majors, and every gate is green as re-run above. Fix m1–m3 before or at 57-13: m1 and
m2 each with a test, and m3 in `adr-drafts.md` before filing. This SHIP is for code review and gates only. **Live
acceptance (§3) is still open, and the release waits for it (L-111).**

## Re-review of the m1 and m2 fixes (genesis-review, 2026-12-05)

Scope: only the m1 and m2 fixes, genesis `31f1b766..f1088594`. `3e463ff1` holds source, tests and `outcomes.json`
and touches no `web/static` file. `f1088594` touches only `web/static` (84 files). The working tree is clean.
`genesis/db/**`, `kb/testexec_store.py` and `runtime/schedule_store.py` are unchanged (`git diff --quiet`), so
m0031 is untouched (D47).

**m1: OK.** `test_the_outcome_lists_have_one_home_written_for_the_web` writes `execution_kinds`
(`VALID_EXECUTION_KINDS`) and `schedule_target_types` (`TARGET_TYPES`) into `outcomes.json` and asserts that the file
equals them. `phase57-contract.ts` compares both lists with `EXECUTION_KINDS` and `SCHEDULE_TARGET_TYPES` using
`toEqual`, so a value in only one list, or a different order, fails. `ExecutionKind`, `ScheduleTargetType` and the
wizard's `TargetType` derive from the arrays. The `Same<>` tie is non-distributive. When either union differs, the
const's type becomes `false & true` = `never`, so `= true` fails tsc. `row()` now takes `EXECUTION_KINDS`, and
`regression-pack-run.json` goes through `row()` with `ROW` + `PACK_RUN_EXTRA`. `KIND_OPTIONS` is built from
`KIND_LABEL` and keeps its old order (verification, regression, regression_pack, impact, adhoc). The new backend test
ties `GLOBAL_TIMEOUT_S`, `_RUN_TITLES` and the scheduler's handlers to the two lists.
I grepped for other copies, backend (`genesis/**/*.py`) and web (`web/src/**`):
- `validate_target` reads `TARGET_TYPES` itself, and `testflow.py:407` derives the pack/scenario filter from
  `VALID_EXECUTION_KINDS`.
- No migration has a `CHECK` on either column.
- The web `t.type === …` chains (`schedules/logic.ts`, `wizard-model.ts`, `ScheduleDetailPage.tsx`) narrow the tied
  `ScheduleTarget` union, and `CONFIGURE_TITLE` is a `Record<TargetType>`. A new variant therefore fails tsc or falls
  into a branch that tsc checks.
- `APP_TARGETS` and the phase54 mockup's `TargetType` are deliberate exceptions, as the note says.

I found no missed copy of either list. Two small spellings remain (n2 below).

**m2: OK.** The test opens the source only through `file:<store>?mode=ro` plus `src.backup(dst)`. Every later read and
the migrate step run on the copy. The source may be at v30 (`[31]` applied, new tables empty) or v31 (`[]` applied).
Either way the test checks integrity, the foreign-key subset, row counts and `schema_migrations` + `len(applied)`, and
that the schema equals a fresh store's. It prints which case ran. I re-ran it read-only:
- main (`=1`): "already v31, nothing applied; 75 tables … kb_objects=3348; schema = a fresh store's (163 objects)".
  1 passed.
- userb (`=…/instances/userb/state/genesis.db`): "v30 -> v31, migration applied; 64 tables … kb_objects=2790;
  schema = a fresh store's (163 objects)". 1 passed.
- Afterwards (`mode=ro&immutable=1`) main reads v31 and userb v30. The listeners are still pids 50488 (:8760) and
  41258 (:8761), so neither server was restarted.

**web/static: OK.** A fresh `npx --no-install vite build --outDir /tmp/57-12-rr-static` matches `web/static`
(`diff -r`: identical). The bundle commit is separate.

**Gates (re-run by me):**
- `pytest -q tests/test_flow_api.py tests/test_flow_migration.py`: 49 passed, 1 skipped (the opt-in test).
- `ruff check genesis` plus the two test files: clean.
- `npm run typecheck`: clean. `npm run lint`: 0 errors.
- `vitest run src/features/testing src/features/schedules src/test/fixtures`: 27 files, 415 passed.

### Findings

No blockers, majors or minors.

- n2 (nit, pre-existing) `api/testflow.py:35` `PACK_EXECUTION_KINDS = ("regression_pack",)` spells the pack kind out
  again instead of using `kb/testexec_store.PACK_EXECUTION_KIND`. Case: rename the kind, and `_run_kind`
  (`:394`) files pack runs under "scenario". Fix: `(PACK_EXECUTION_KIND,)`.
- n3 (nit) `tests/test_flow_migration.py:201` A mistyped `GENESIS_M0031_REAL_COPY=<path>` skips quietly ("1 skipped")
  when the person asked for a proof. Fix: skip only when the variable is unset, and assert `REAL_STORE.is_file()` in
  the test.
- Outside m1's scope, the same L-122 class: execution statuses are hand-copied on the web (`ExecutionStatus`
  `types/testing.ts:459`, `STATUS_OPTIONS` `ExecutionsView.tsx:28`, `row()`'s status list) and are not compared with
  `VALID_EXECUTION_STATUSES`. This is for the backlog, not for this fix.

### Not checked

- The full suites. I ran only the scoped gates above. The author's full runs (2769 passed; web 1382) were not
  repeated.

### Verdict: SHIP

m1 and m2 are fixed, each with a test. Their gates are green and the bundle is fresh. Live acceptance (§3) is still
open, as before (L-111).

**After the re-review (genesis-dev, 2026-12-05):** n2 and n3 were fixed in genesis `ca6b158e`, which touches the
backend and tests only and needs no bundle.
- n2: `api/testflow.py` drops `PACK_EXECUTION_KINDS`, and `_run_kind` compares with
  `kb/testexec_store.PACK_EXECUTION_KIND`.
- n3: the real-store test skips only when `GENESIS_M0031_REAL_COPY` is unset, and asserts that the store is a file.
  `=/tmp/no-such-store.db` now fails with "names no store".

Re-run on `ca6b158e`:
- `ruff check genesis` plus the two test files: clean.
- `pytest tests/test_flow_api.py tests/test_flow_migration.py tests/test_testexec_orchestrator.py` and the pack and
  flow test files: 56 passed, 1 skipped.
- The opt-in test on fresh online backups: main "already v31, nothing applied" (1 passed); userb "v30 -> v31,
  migration applied" (1 passed).

The execution-status gap (above) is left for the backlog, as the re-review says.

## Part 2 — live acceptance (genesis-review with the user, 2026-12-06)

The run is on a store copy at :8792 (genesis `ca6b158e`, proof-only apwt 0.4.0, the master workflows). The fleet was
not restarted. **QA = merge-assist-dev**, by the user's sign-off, because the QA host has no DNS record: a temporary
ADR-082 deviation. Every row's result and the rows not run are in 57-12 §4; the evidence is in `evidence/57-12/`.

### Findings

**Blocker**
- **F3 [57-11]** The Flow map crashes when a group opens, and per the user also on *Application overview* and other
  interactions. The cause: `keepPreviousData` keeps `FlowCanvas` mounted, and its first render pairs the old `laid`
  with the new `groupById`, so `FlowCanvas.tsx:265` gets an undefined group.
  - Case: open the *source-selection* card while *my-activities* is not a neighbour.
  - Fix: keep the graph a layout was made for, beside the layout, and render only a matching pair. Add a rerender
    regression test.

**Major**
- **F1 [57-07]** `graph.py:1283` says `'<screen>:<state>'`, so the agent writes proposal ids (`S2:form-open`), and
  the message at `:1093` never names the key.
  - Fix: say "screen key, never its id", name the key in the message, and add a fixture with S-id refs.
- **F2 [57-07, `recording.py:478-492`]** The capture launch exports HEAD without `sync_lib`, unlike `compose.py:212`.
  A pre-57 workspace's scanner reads `from`/`to` as `None`, and the first capture fails.
  - Fix: call `sync_lib` before `head()`, with a test.
- **F4 [57-07 prompt/skill]** When a mark lands on a stored screen, the agent drops `marks` and proposes screen files
  or a screen `update`. Seen in captures 10, 11, 13 and 14.
  - Fix: document a reused screen that gains a state, and add a fixture.
- **F5 [57-07 + 57-08 §3b]** A Record-from-here replay starts on a blank page instead of at its start state.
  - Fix: pass the route to the run and replay it first; test it with no heal.
- **F6 [57-07 + 57-04]** A click that opens a new tab is proposed as a same-page step, the replay cannot follow it,
  and the healer misdiagnoses it.
  - Fix: record the opener in the trace, then either follow the new tab or refuse with "stay in one tab".
- **F7 [57-07]** A reuse whose code does not declare the proposal's `from`/`to` (a pre-57 action, or an action
  reused from another state) is accepted, and the index silently lacks the transitions: 6 unreachable states after
  capture 11.
  - Fix: require an update with the literals.
- **F8 [57-07 + 57-08/57-14]** A second-role recording cannot replay green on its own, because it has none of the
  first role's data.
  - Fix: decide between replaying the cross-role route first and marking it "proved by the first routed run".
- **F9 [57-07 + 57-08]** A data-bearing heading (a PIID typed in the recording) is kept as a landmark, so the first
  routed run fails that screen and D4 can never learn that it is data.
  - Fix: flag or drop landmarks that contain values typed in the recording, or match unverified screens on their
    required signals only. Add a fixture.

**Minor**
- **F10 [57-11]** On the application overview, a pack's coverage overlay neither opens nor highlights the groups
  its flows pass. The user also asked for this as a later-phase change.
- **F3 note:** D31's dimmed neighbour cards appear only for groups joined by an edge (`flow_views.py:168`).
- **Observation:** a thrown error in a transition is labelled `infrastructure` (`routed.py:426`), even when the
  cause is a route value.

### Not checked

Every row and part-row that 57-12 §4 lists as not run, including A10 (backlogged by the user). Also not checked:
the copy's traces and reports, which are not committed and are deleted with the copy; and CI (57-13).

### Verdict: NEEDS_CHANGES

F3 blocks, and F1, F2 and F4–F9 are major. Proof 3 (A6) passed. Proof 4 (A9) passed except for the cross-role end to
end (F9). Re-run A2, A4, A5, A9, A18 and A20 after the fixes.

## Part 3 — re-run on the 57-15 build (genesis-review with the user, 2026-12-07)

Build: genesis `3b75108b`, genesis-workflows `9704c89` (action-capture 0.5.0, genesis-test-authoring 0.6.0),
playwright-appian `7f43b73` as a proof-only 0.4.0. A fresh store copy `~/.genesis-57-12b` at :8792; the fleet was not
restarted. QA = merge-assist-dev **on the copy only** (D48 extended by the user). Results per row are in 57-12 §4;
evidence is in `evidence/57-12/part3/`.

| Row | Result |
|---|---|
| A20 | PASS: a real capture with no gate answered |
| A2 | PASS: 0 key entries, 0 toolbar references, 3 marks; F1, F2, F9 held |
| A4 | FAIL on P3-F1: the route drive works, the replay spec does not compile; the wrong-screen refusal not run |
| A18 | PASS: simultaneous applies left one file per screen and blocking flags on the second |
| A9 | FAIL on P3-F3: stopped by the user before the pack run |
| A5 | PASS with F10 (minor, backlogged): no crash by mouse or keyboard, every other group dimmed |
| F6 check | PASS: refused at Stop, opener named, no agent turn |
| F9 check | PASS: a typed PIID dropped from a heading and flagged |

### Findings

**Major**
- **P3-F1 [57-15 F5, genesis-workflows `workflows/action-capture/graph.py:638-639`]** The replay spec for Record from
  here does not compile.
  - Case: capture 8 (run `r-f663465934c2`) from `create-evaluation:filled`. The route steps were ACT-000010, then
    ACT-000011. The replay stopped with `SyntaxError … (47:204)`, because `"as object); }});"` is a plain string, not
    an f-string, so it writes `}}`. No recorded step ran. The healer named the cause twice, then the run escalated
    (about 4.5 credits), and the user chose Stop.
  - Why the tests missed it: `test_f5_the_replay_spec_runs_the_start_route_before_the_recording` checks substrings,
    and `test_f5_…_with_no_heal` stubs the runner. Nothing compiles the spec (L-110).
  - Fix: `"as object); });"`, and a test that compiles the spec with an action and a setup in the start route, run
    through the workspace typecheck or Playwright's parser and mutation-checked.
- **P3-F2 [57-07 capture-apply resolutions]** `reuse_instead` keeps the capture's own state keys.
  - Case: capture 11 stored the Evaluations list as `list-open`/`searched`; capture 12 recorded the same list as
    `open`/`filtered`. After `reuse_instead` the one screen holds four states, and the earlier pair has no
    transition. That gave 2 `unreachable_state` and 8 `indistinguishable_states` issues, all blocking. Blocking
    issues leave planning (`flow_model.py:46`), so `flows/propose` to `task-assigned` answered "no route". The user
    repaired it with two Merge proposals from the inspector.
  - Fix: let `reuse_instead` take a state map (proposal state → stored state) chosen by the person, or have the apply
    propose a Merge for each new state whose fingerprint equals a stored one. Add a test with two captures of one
    list under different state keys.
- **P3-F3 [57-05 model and m0031, with 57-07/57-15 F7, 57-08, 57-14; needs a spec decision]** An action can hold
  only one `from`, so reusing it from a second starting state erases the first.
  - Scenario, step by step:
    1. R1 (capture 12) stores the Evaluations-link click ACT-000002 as `evaluation-created:submitted → evaluations:open`.
    2. R3 (capture 16) clicks the same link from the officer's home. The agent rightly reuses ACT-000002, with
       `from: '@start'`.
    3. The review shows only a `reuse_edge_written` warning, which does not block Accept all.
    4. Applying would rewrite ACT-000002's one `from` (57-15 F7's "replace"). R1's transition is deleted and
       *submitted* has no way out.
    5. The cross-role pack (create, submit, assign, the specialist completes, the officer sees it) can no longer be
       built.
    Re-recording R3 another way works only on an app that has a second way in. A state reachable only through a
    shared link (a site menu, a record link) has no way round it.
  - Where the limit lives: `defineAction`'s single `from`/`to` literals, read by `lib/scan-refs.mjs`; m0031
    `kb_test_transitions.action_id INTEGER UNIQUE` (`m0031_test_flow.py:117`); and the per-transition lifecycle and
    the `action:<key>` flow steps that depend on them. No D-entry argues for one `from`.
  - Fix:
    - `from` may list several states, and there is one transition per (action, from) pair, through m0032 (m0031 is
      frozen, D47; test on online backups of main and userb, L-125);
    - evidence and lifecycle are kept per pair;
    - a reuse from a new state adds a pair instead of replacing (this reverses F7's accepted "replace");
    - flow steps name the pair;
    - until then, make it a blocking flag.
    - Regression test: two captures reuse one action from two states, and both flows stay valid.
  - The 57-15 reviewer and I accepted F7's "replace" in that review. Live use shows it was wrong.

**Minor**
- **P3-m1 [51-10/51-11, `genesis/api/testing.py` `_call`]** A recording start with a test-user password that QA
  rejects answers a bare 500 Internal Server Error, because `ApwtLoginFailed` is not mapped. Case: capture 6 (it
  ended `failed`). Fix: map apwt login errors to 409 with the problem and the Testing → Setup link, and add a test.
- **F10 [57-11]** It is still present: a pack's coverage overlay neither expands nor highlights its flows' states.
  It was outside 57-15's scope and is the user's later-phase change (backlog).

**Observation**
- After a race, the losing apply first answers a bare `stale_write`. The `matches_existing_screen` flag appears only
  on the person's next apply.

### Confirmed fixed on this build

F1, F2, F3 (by mouse and keyboard, plus the full dimming), F4, F6 (refuse), F7 (pre-57 actions saved with from/to),
F8/D50 + D52 (replay skipped, entered accepted), F9/D51. Not confirmed: F5 (blocked by P3-F1) and Obs (no transition
broke during a run).

### Not checked

- A4's refusal on a wrong screen, and its F5 replay (blocked by P3-F1).
- A9 from the pack run onwards: D50's verification by a pack run, F9 at a real checkpoint, R3, and part 2's
  ride-along, pack B and broken-flow results.
- A6 and A12. 57-15 touched code they use (Obs; `FlowCanvas`), but their pass criteria are unaffected, and the
  mouse pass covered the canvas.
- The rows part 2 never ran (57-12 §4). CI (57-13).
- The copy's traces and reports. They are not committed and are deleted with the copy.

### Verdict: NEEDS_CHANGES

P3-F1, P3-F2 and P3-F3 are major. P3-F3 needs a genesis-spec decision on multi-`from` actions (m0032). After the
fixes, re-run A4 (both halves) and A9 end to end. The release waits (L-111).

## Part 4 — re-run on the 57-16 build (genesis-review with the user, 2026-12-08)

Build: genesis `5fda88b1`, genesis-workflows `f51c294` (action-capture 0.6.0, genesis-test-authoring 0.7.0,
test-design-analysis 0.3.0, story-verification 0.3.0 installed on the copy), playwright-appian `7f43b73` as a
proof-only 0.4.0. A fresh online backup of main, `~/.genesis-57-12c` (D55), migrated v31 → **v32** on the first start
(integrity ok, `foreign_key_check` empty, flow index re-indexed to scanner version 3). Server :8792, reports :8892; the
fleet was not restarted and :8790 was not used. **QA = GAM Test**, the real QA: its host now resolves, so the user chose
it and D48's deviation was not used (ADR-082 holds). Results per row are in 57-12 §4 "Part 4"; evidence in
`evidence/57-12/part4/`.

| Row | Result |
|---|---|
| A4 | PASS, both halves: the replay ran the start route then the recording with no heal (P3-F1 fixed); a wrong stored screen was refused with nothing kept (P4-m1 on the message) |
| P3-F2 | Backend PASS under a workaround (applied through the API); the UI path FAILS (P4-F4); the pre-fill gives nothing here (P4-m2) |
| A9 | PASS under hand edits: D52, D53, the cross-role pack on one request, D22 across roles, D50, F9 at real checkpoints, the ride-along, pack B on its own request, a broken transition affecting only its flow, retry cost 2. The product cannot build the flow without the edits (P4-F5 blocker, P4-F6) |
| A6 | PASS on the pair-key build: 2 instances / 2 requests, both pass; broken Submit → its case Blocked (prerequisite), Cancel passes |
| A5 | PASS: overlay and run picker over pair keys (the user, mouse and keyboard; API keys match the graph) |
| A21 | PASS: the Home card shows the pack result labelled regression packs (P4-m4 on the header badge) |
| A12 | PARTIAL: 46 Flow map views clean; the other pages not probed |

### Findings

**Blocker**
- **P4-F5 [57-07 segment prompt/skill and its D20A check; 57-08 planner and generators] A route never feeds a value it
  created to a later step.**
  - Mechanism: the planner gives every action step all its recorded defaults as fixed inputs
    (`testexec/planner.py:431-441` `_transition_step`, `route_service.py:64-68`); the generators take an earlier
    output only for an input with no fixed value (`routed.py:221-224`, `:581-584`, `inputs()` `:387-390`); and every
    recorded input carries a default (action-capture `graph.py:1213-1217`). D20 (A)'s runtime-resolved input (no
    default) exists in the model, but nothing produces one. Names don't line up either: ACT-000011 outputs
    `solicitationPiid`, ACT-000015 took `searchTerm`; the specialist's lookup took a task number no step outputs.
  - Case: capture 18 (R1, Record from here from `evaluations-list:searched`). Its replay spec calls ACT-000015 with the
    fixed `{solicitationPiid: <capture 15's PIID>}` (`replay-ws/replay/replay.spec.ts:57`), and its P1 clicked the row
    link recorded from that same evaluation and passed. So R1 was recorded and replayed on capture 15's evaluation, not
    on the one its route created. A pack run would do the same on every run and could read Passed on the wrong record;
    D22's "finding the data through earlier outputs" never happens for a Phase 57 recorded action.
  - Fix: (1) an input whose recorded value equals an earlier step's output in the same recording, or is built from it,
    is proposed with no default under that output's name (program code from the trace, or the agent with a program
    check); (2) the capture review shows the binding and lets the person set it; (3) a routed test and a Record-from-here
    test in which a later step receives an earlier output, mutation-checked (the old "defaults always fixed" rule fails
    them).
  - If skipped: every regression pack that searches for or opens what it created tests a stale record.

**Major**
- **P4-F1 [57-07: genesis `capture_checks.check_proposals`, action-capture `v_segment`, the segment prompt] A reused
  action that spans the person's marks leaves the marked states with no way in.**
  - Case: capture 8. Marks `form-open`, `filled`, `submitted`; the agent reused the pre-57 ACT-000001 (the whole
    create) from `@start` to `create-evaluation:submitted`. The screen proposal kept `form-open` and `filled`, no action
    started or ended there, and after the apply `flow_model.validate` would raise blocking `unreachable_state` for both
    (`flow_model.py:733-738`), so no route reaches *filled*. The review showed only a reuse warning. Second case: capture
    12 proposed the site home as `my-activities:open`, a state no action reaches (blocking until capture 13's Cancel was
    merged into it).
  - Fix: a blocking capture flag (program code) when a proposed state is no action proposal's `from` or `to`, with the
    resolutions "split the reuse at the marks" / "drop the state"; one prompt and skill line ("a mark ends one action
    and starts the next; never reuse an action across a mark"); a test with a reuse spanning two marks, mutation-checked.
- **P4-F2 [51-18 R-m5, genesis `library_service.remove_case_script`; pre-existing] *Remove script* breaks the workspace
  typecheck.**
  - Case: TS-000002/TS-000024 retired, then TC-000007's script removed (`bb36208`): `suites/DS-000001/001-TS-000002.spec.ts`
    and `002-TS-000024.spec.ts` still import `../../cases/TC-000007`, so `tsc` fails (TS2307) and every later capture's
    `v_segment` fails.
  - Fix: remove or regenerate the suite specs that import the case in the same commit, or typecheck before the commit
    and refuse naming the importing files (as `save_case_script` and `_update_tsconfig` do); a test with a suite spec
    importing the case.
- **P4-F3 [action-capture `_check_segment_sync`, the replay, the healing tier] A workspace broken before the agent's
  turn is blamed on the agent, and no gate answer can pass.**
  - Case: capture 10 (run `r-cae2a9b8731a`): the run's checkout (exported at its start) holds P4-F2's broken suites.
    `v_segment` failed three times on files outside the proposals; the reviewer's repair at HEAD (`22af81d`) never
    reached the run; Retry failed again; Accept failed in the replay's own typecheck; the healer restarted the whole run
    and failed again. 8 agent turns, 11.3 metered credits, nothing recorded. The gate's prompt doesn't say the checkout
    is fixed at the run's start. (The reviewer advised Retry, then Accept: both wrong for this reason.)
  - Fix: typecheck the checkout before the first agent turn (or subtract its baseline errors) and stop at once with
    "the workspace itself does not typecheck: <files>", no agent retry, no heal; a test with a pre-broken checkout,
    mutation-checked.
- **P4-F4 [57-16 D54: `capture_apply._resolve_one` "distinct"/"merge" vs `_rekey`; `screen_files` :358, :384] *Reuse
  instead* with a state map cannot be applied from the UI.**
  - Case: capture 16. S2 carries `matches_existing_screen` and `indistinguishable_states (filtered, open)`. With *reuse
    instead* (`open → list-open`, `filtered → searched`) the mapped states leave the proposal, but the Distinct pair is
    stored in the capture's keys (`capture_apply.py:221-224`), so the apply calls `set_distinct('filtered','open')` on
    the stored `evaluations-list` file and answers 400 "evaluations-list has no state filtered" (`flow_model.py:993`).
    The UI keeps Accept off until that flag has a choice. Every unasserted list hits it, which is P3-F2's own case. The
    D54 test resolves `reuse_instead` alone.
  - Fix: pass the distinct/merge pairs through the reuse map, and drop the indistinguishable flag when every state in
    its pair is mapped to a stored state; a test resolving `reuse_instead` + Distinct on one proposal, mutation-checked.
- **P4-F6 [57-08 planner, 57-14 `flows/propose`] The planner ignores data needs.**
  - Case: with ACT-000015's `solicitationPiid` made runtime (P4-F5's workaround) and ACT-000014's new `@start` pair
    (D53), `propose` to `evaluation-tasks:task-done` via `task-assigned`, `task-completed` answered **valid** with the
    officer going home → Evaluations list → search, never creating the evaluation whose PIID the search needs
    (`part4/a9-flow-propose.json`).
  - Fix: treat an input with no default as a data need; a route is valid only when an earlier step of the instance (any
    role) outputs that name, and the cheapest-route search includes the producer; a test with this graph shape.

**Minor**
- **P4-m1 [playwright-appian `src/fingerprint/read.ts` `waitForScreen`, `src/recorder/index.ts` `describeMissing`]** A
  wrong-screen refusal names only the last read's signals; the last read gets only the few ms left and reads unsettled.
  Case: capture 14 (only the heading differed): "the page did not settle; timed out after 10000 ms". Fix: report the
  most recent settled read's differences with the timeout; a test with a page whose heading differs.
- **P4-m2 [57-16 D54 `capture_checks.reuse_state_map`]** The suggested map is empty (`{open: null, filtered: null}`) for
  two unasserted states on a screen with two route-verified states, P3-F2's own case. Fix: also match by the transition
  into the state (same start, the stored action's `to`) or by mark order; a test with the part-4 shapes.
- **P4-m3 [57-07 capture review / the test workspace]** A recorded upload replays through
  `fixture(<name>)` = `<workspace>/tests/resources/<name>`; Genesis neither puts the file there nor warns, and with the
  replay skipped (D52) the gap shows only at the first pack run. Fix: a review warning naming the file and the folder,
  and a way to add the file from the review.
- **P4-m4 [spec gap, D42/D43 (12)]** The Application page header's `RegressionBadge` reads `GET /testing/summary`, which
  counts only Phase 51 suite runs (`regression_service.summary`), so after the failed pack run the header shows nothing
  while Home shows the failure. genesis-spec to decide whether the header follows D43 (12).

**Observations**
- Each Record from here capture (13, 15, 16, 18, 21) lost its first agent turn to the program check "S1: states must
  list the screen's states this recording reached" (about 1–1.5 credits each): the prompt doesn't tell the agent to
  list the start state.
- Add to regression lists states, not actions: after capture 13's Merge (the reviewer's advice) the Cancel flow is found
  only as "My activities · My activities open".
- An Unverified pack run reads execution status `blocked` (`finalizer.py:110`, by design); a missing field reads cause
  `assertion` (57-15 Obs).
- The reviewer's shell guard (L-088) did not refuse `mkdir`, `sqlite3 .backup`, `rsync` and `chmod` into
  `~/.genesis-57-12c` (the writes the user asked for), while it refused `cp` into the workspace.

### Confirmed fixed on this build

P3-F1 (A4: the replay spec with a two-action start route compiles and runs, no heal). P3-F3 / D53 (R3 adds `@start`,
R1's pair stays verified; both pairs in one flow; pair keys in stored flows, run steps, the overlay and the plan).
P3-F2 / D54's backend apply (one screen, no issue, a route through it). P3-m1 was not exercised (both logins
succeeded). F8/D50/D52, F9/D51 and F6 held where seen.

### Not checked

- A21 for an application with only a Phase 51 suite (the copy tracks one app).
- A12's pages other than the Flow map, and any page at three widths by eye.
- P3-m1 live (no login was refused) and P3-Obs live (no apply race).
- A9's broken-by-retire path (part 2 passed it); a pack flow broken in the middle (its downstream Blocked is shown in A6).
- The rows part 2 and part 3 never ran (57-12 §4). CI (57-13).
- The copy's traces, run folders and reports beyond the files read for evidence: not committed, deleted with the copy.

### Verdict: NEEDS_CHANGES

P4-F5 is a blocker; P4-F1, P4-F2, P4-F3, P4-F4 and P4-F6 are major; P4-m1..m4 are minor. What 57-16 fixed holds live
(P3-F1, D53, D54's backend), and proofs 3 (A6) and 4 (A9) pass, A9 only under hand edits. P4-F5 and P4-F6 need a
genesis-spec decision on run-time inputs (D20 (A)) before genesis-dev builds the fixes. The release waits (L-111).

### Evidence scan (L-105) and clean-up

- **Scan:** `/tmp/57-12c/scan.py` ran genesis's `runner.secret_files` (raw, JSON, `\u`-JSON, HTML/XML forms, zips
  opened) and a second, independent check (every `\uXXXX` decoded, HTML entities unescaped, zips opened) over the 22
  evidence files of `evidence/57-12/part4/` and the added lines of the four edited docs (57-12, this review, 57-08,
  57-14), for both test users' passwords and usernames and the QA host name. Self-test first: 30 planted needles (5
  needles × raw, JSON, `\u`-JSON, HTML, XML, zip) all found by `secret_files`, a fully `\u`-escaped needle found by the
  decoded check, a clean file flagged by neither. Result: **0 hits** in both checks. Not scanned: the copy's traces, run
  folders and reports (not committed; deleted with the copy).
- **Clean-up:** the copy's server (pid 40321) is stopped; :8792, :8892 and the probe's :5179 are free; the fleet (main
  pid 50488 :8760, userb pid 41258 :8761) and :8790 (pid 23960) are untouched. No browser (`ms-playwright` count 0) or
  apwt process is left. No saved login: the workspace `.auth/` is empty, no storage state is in the copy's testing or
  run folders, and no `genesis-rec-login-*` folder is in the temp dir. Main's store and environments were never
  changed.
- **Kept until the user says to delete them:** `~/.genesis-57-12c`, which **holds a copy of the secrets** (main's
  `secrets.json`, the test users' passwords and the Appian credentials), and `/tmp/57-12c` (scripts, the apwt scratch
  build, the placeholder upload, the probe's screenshots).

## Part 5 — re-run on the 57-17 build (genesis-review with the user, 2026-12-09)

Build: genesis `77a7ae4e`, genesis-workflows `6600998` (action-capture 0.7.0, genesis-test-authoring 0.8.0,
test-design-analysis 0.3.0, story-verification 0.3.0 installed on the copy), playwright-appian `65aec75` as a
proof-only 0.4.0 (shasum `b8772e00…`). A fresh online backup of main, `~/.genesis-57-12d`: v31 and integrity ok before
the first start; **v32**, integrity ok, `foreign_key_check` empty and the flow index at **version 4** after it.
*Update testing runtime* clicked before the proof build went in. Server :8792, reports :8892; the fleet was not
restarted and :8790 was not used. QA = GAM Test (ADR-082). Results per row are in 57-12 §4 "Part 5"; evidence in
`evidence/57-12/part5/`.

The recorder runs the workspace's own apwt (`genesis/integrations/apwt/client.py:123`, `ApwtClient.binary` =
`<workspace>/node_modules/.bin/apwt`), which on this copy is the proof build, so row 6 belongs to this part, not 57-13.

| Row | Result |
|---|---|
| 1. A9 end to end | NOT RUN: the base recording (capture 8) cannot be applied (P5-F1) |
| 2. P3-F2 through the UI | NOT RUN (needs the base flow) |
| 3. P4-F1 | The split PASSES (twice, the pre-57 whole-create action not reused); the `state_unreachable` flag FAILS: it fires on every state (P5-F1). *Re-run segment* works as a mechanism and gives the same shape |
| 4. P4-F2, P4-F3 | PASS: Remove script (UI) removes the importing suite specs in the same commit, tsc clean; Start on a non-typechecking checkout → 409 naming the file, nothing started, 0 credits; the next capture starts cleanly |
| 5. D58 | NOT RUN (no pack run) |
| 6. A4's message (P4-m1) | NOT RUN (Record from here needs a stored state); checkable on the proof build at the next re-run |
| 7. A12's other pages | NOT RUN (probe not extended; no flow on the copy) |

### Findings

**Blocker**
- **P5-F1 [57-17 P4-F1: genesis `testexec/capture_checks.py:331-372` `unreachable_state_flags`; action-capture
  `graph.py:1252` `unreached_state_problems` with `graph.py:1172-1174`] A recording that starts on the site home
  cannot be applied while the home screen has no reachable state, i.e. the first recording of every application.**
  - Mechanism, in order:
    1. `v_segment` refuses a screen proposal with no state ("states must list the screen's states this recording
       reached", `graph.py:1174`). The site home is a screen the recording passes, so it gets a state.
    2. New in 0.7.0: every state a screen proposal adds must be some action or setup proposal's `from` or `to`
       (`graph.py:1252-1279`).
    3. The only action touching the home screen is the first one, so the agent starts it at `my-activities:home`
       (run 1) or `my-activities:open` (the re-run), not at `'@start'` as the prompt says (`graph.py:1531`). The
       re-run's reasoning: "Starting at '@start' would leave the 'open' state unreachable, so I'll use
       'my-activities:open'". Its first pass had tried `'@start'` with no home state, and rule 1 refused it.
    4. Genesis's backstop builds the graph the apply would leave and walks only from `START`
       (`capture_checks.py:360` → `flow_model.reachable_by_role`, `flow_model.py:686`). Nothing leads from `@start` to
       the home state, so every new state is flagged, and Accept is refused.
  - Case: capture 8, both runs (`r-763d854d6aea`, `r-5185c9d3edb7`). The capture's own proposals through
    `unreachable_state_flags` (`/tmp/57-12d/probe_unreach.py`, read-only):

    | First action starts at | Home screen state | Flagged |
    |---|---|---|
    | `my-activities:open` (as proposed) | kept | `open`, `form-open`, `filled`, `submitted` |
    | `'@start'` | kept | `open` only |
    | `'@start'` | none | nothing, but rule 1 refuses it |

  - Why no resolution helps: *Drop the state* on the home state leaves the first action starting from a dropped state,
    which the apply refuses (57-17 review M1); *Re-run segment* runs the same three rules (observed: same shape).
  - Why it got through: 57-17's tests feed each rule a hand-made proposal set (`test_p4_f1_capture_12_…` has the
    first action at `'@start'` and the home state unreached). No test runs a site-home recording's proposals through
    `v_segment` and then Genesis's check, and part 4's capture 12 passed only because neither check existed.
  - Message: "no action reaches create-evaluation:form-open" reads false (the first action reaches it); it means
    nothing connects the state to the start.
  - Fix (a genesis-spec decision): either the state a recording starts on counts as `'@start'` (the first action's
    `from` may be the start screen's state, and reachability treats it as a start; the Cancel recording that later
    lands on My activities then reaches the same state), or the start screen needs no state (rule 1 exempts it) and
    the first action must start at `'@start'`. Both checks must give the same answer (L-109). Regression test: a v2
    site-home recording's proposals through `v_segment` and Genesis's finalize together, mutation-checked.
  - If skipped: no application can get its first flow into the graph; every row built on a flow (A9, P3-F2, A4,
    D58, A5, A6) stays blocked.

**Major**
- **P5-F2 (code reading; not reached live) [57-17 D56: `testexec/capture_checks.py:667-724` `input_links`,
  `web/src/features/testing/flow/InputLinks.tsx:25-26`] The capture review cannot link a value across recordings,
  so a second role's lookup stays fixed.**
  - Mechanism: a proposal's link options are the start route's outputs (Record from here) and the same recording's
    earlier proposals (`options[name] = label`, `capture_checks.py:704`). Record from here is single-role
    (`recording._route_steps`: "a route of role_key alone", `recording.py:331-348`), so a second role's recording
    (R2: the specialist from `'@start'`, *This flow continues another role's data*) has no producer at all.
  - Case (part 4's A9 shape): R2's first action looks up the task the officer created. Part 4 hand-edited it to take
    the officer's `taskName`; in this build the review offers no option, so the pack's specialist step would search
    for the recorded task, which is part 4's P4-F5 left open across roles. The planner already carries data across
    hand-offs (57-17 D57 tests); only the capture review cannot write the link.
  - Fix: offer, for a recording marked as continuing another role's data (or any recording), the outputs of the
    stored actions that can precede its start on some route (the planner's `step_gives` over the roles); a test with
    the R1 → R2 shape. Confirm live at the next re-run.

**Minor**
- **P5-m1 [57-17 As built "What reaches the fleet now"]** It says the `lib/index.ts` change offers *Update testing
  runtime* on every app. The button is offered only by the apwt version or `tsconfig.json`
  (`testexec/workspace.py:184-186`); here `tsconfig.json` offered it, and `lib/` reached the workspace through
  `sync_lib` at capture 8's start (`f6a54e6`). Also: with a proof apwt in the workspace the button is offered again
  and would put the vendored 0.3.1 back, which Phase 57 then refuses (`routed.route_apwt_problem`). Fix the As built
  line; say in 57-13's notes that the button must not be pressed on a proof-build workspace.

**Nit**
- `recording.workspace_problem` (`recording.py:112-129`) typechecks the workspace folder; its docstring says it checks
  what the run exports (git HEAD). They differ only for an uncommitted change, which Genesis never leaves.

**Observations**
- Each run lost its first agent turn to `v_segment` (1.33 and 1.55 credits): rule 1 in run 1; rule 1 and the D20A
  "default = the recorded value" check in the re-run. The first is part of P5-F1.
- The reviewer's shell guard (L-088) refused `rm -rf ~/.genesis-57-12c` (the user ran the delete script) but did not
  see the writes inside `bash /tmp/57-12d/make-copy.sh` and `install-on-copy.sh`, which wrote into `~/.genesis-57-12d`
  as the user asked. Same class as part 4's observation (backlog §16).

### Confirmed on this build

The P4-F1 split at the marks (twice; part 4's capture 8 reused the whole-create action). D56's replay outputs
(`replay-outputs.json`: the fill step outputs `solicitationPiid`, `title`, `evaluationLabel`) and the input rows in the
review (P2's six inputs listed, none proposed, correctly: nothing earlier produces them). *Re-run segment*: ready →
analysing → ready with the guidance in the new prompt. P4-F2 (UI) and P4-F3 (Start). The setup: v32, flow index
version 4, the 0.7.0 minimum accepted.

### Not checked

- Everything after the base recording: A9 (links from the start route, links set by hand, reused actions' inputs in
  the review, D57's route through the create, the pack runs), P3-F2's UI path with and without Distinct, P4-m2's
  pre-fill, P4-m3's upload warning, D58, A4's message, A12's other pages.
- P4-F3's workflow-side baseline check (Genesis refused first, so no run reached it).
- P5-F2 live. The rows parts 2–4 never ran. CI (57-13).
- The copy's traces, run folders and reports beyond the files read for evidence (not committed).

### Verdict: NEEDS_CHANGES

P5-F1 is a blocker: it stops every flow at its first recording, so A9 and the rows after it could not run. P5-F2 is
major from code reading. What 57-17 fixed and could be reached holds live (the split at the marks, the replay
outputs, Re-run segment's mechanism, P4-F2, P4-F3). The release waits (L-111).

### Evidence scan (L-105) and clean-up

- **Scan:** `/tmp/57-12d/scan5.py` (part 4's scanner on the new paths) ran genesis's `runner.secret_files` (raw,
  JSON, `\u`-JSON, HTML/XML forms, zips opened) and the independent decoded check over the 6 evidence files of
  `evidence/57-12/part5/` and the added lines of the three edited docs (57-12, this review, 57-14), for both test
  users' passwords and usernames and the QA host name. Self-test first: 30 planted needles (5 × raw, JSON, `\u`-JSON,
  HTML, XML, zip) all found, a fully `\u`-escaped needle found by the decoded check, a clean file flagged by neither.
  Result: **0 hits** in both checks. Not scanned: the copy's traces, run folders and reports (not committed).
- **Clean-up:** the copy's server (pid 76307) is stopped; :8792 and :8892 are free; the fleet (main pid 50488 :8760,
  userb pid 41258 :8761) and :8790 (pid 23960) are untouched. No browser or apwt process is left. No saved login: the
  workspace `.auth/` is empty, the recordings' apwt `session.json` files hold no storage state, and no
  `genesis-rec-login-*` folder is in the temp dir. Main's store, lockfile and environments were never changed.
- **Part 4's copies deleted** (the user's approval): `~/.genesis-57-12c` and `/tmp/57-12c`, by the user's run of
  `/tmp/57-12d/delete-part4-copies.sh` (the reviewer's shell guard refused the `rm`).
- **Kept until the user says otherwise:** `~/.genesis-57-12d`, which **holds a copy of the secrets** (main's
  `secrets.json`: the test users' passwords and the Appian credentials), with capture 8 left `ready` (unapplied); and
  `/tmp/57-12d` (scripts, the apwt scratch build, the placeholder upload, headless screenshots, run summaries; no
  credential).

## Part 6 — re-run on the 57-18 + 57-19 build (genesis-review with the user, 2026-12-10)

Build: genesis `9f611a6f`, genesis-workflows `01675de` (action-capture 0.9.0, genesis-test-authoring 0.10.0,
test-design-analysis 0.3.0, story-verification 0.3.0 installed on the copy), playwright-appian `4146d4a` as a
proof-only 0.4.0 (shasum `359f89aa…`, workspace commit `4a8d582`). A fresh online backup of main, `~/.genesis-57-12e`:
v31, integrity ok and `foreign_key_check` empty before the first start; **v33**, integrity ok, `foreign_key_check`
empty and **`FLOW_INDEX_VERSION` 6** after it. *Update testing runtime* pressed once before the proof build went in,
never after. Server :8792, reports :8892; the fleet was not restarted and :8790 was not used. QA = GAM Test (ADR-082).
No capture was pending, so nothing from before `688e980d` needed discarding. Results per row: 57-12 §4 "Part 6";
evidence: `evidence/57-12/part6/`.

| Row | Result |
|---|---|
| 1. The first recording (D59, D61, D63) | PASS (LPTA recorded first; the user kept it) |
| 2. The value branch (D61) | PASS for the outcome (two locked actions, two branches); *save as new action* NOT REACHED (the agent proposed a new action) |
| 3. A9 end to end | FAIL on "no hand edits" (P6-F1); PASS for the start-route PIID link, R2's `taskName` link (D60), D57's route through the create with no via, the landing check at every session start, the officer's hand-back case (TE-000015), the ride-along, pack B, a broken transition isolated |
| 4. P3-F2 on the review page | NOT REACHED (the agent reused the stored screen) |
| 5. The landing | PASS: Record from the landing, `'@start'` normalisation, a moved landing Blocks naming the expected state and the read page, D60 groups in both themes; P6-m4 |
| 6. A4 / D58 / A6 / A5 / A12 / judgement | A4 PASS (both halves, P4-m1 fixed); D58 PASS; A6 PASS; A5 PASS; A12 PARTIAL; the review page judged not readable (P6-F5) |

### Findings

**Major**
- **P6-F1 [action-capture prompt/skill and `v_segment`; playwright-appian `components/file-upload.ts`,
  `core/taxonomy.ts`] A recorded upload never runs.**
  - Mechanism, in order:
    1. A run finds an upload's file only through `fixture('<name>')` (`tests/resources/<name>`); apwt's own codegen
       writes that (`core/taxonomy.ts:111`).
    2. The QA upload field has no label: R2's trace has `{type: file_upload, attributes: {instructions: …}}` and no
       label, so apwt's codegen wrote `TODO: no label for file_upload` and no line.
    3. The agent wrote its own: `fileUpload('Upload Document(s)').upload(input.documentFile)`, the bare file name and a
       guessed label (the form's heading). Neither the prompt nor the skill says "an upload reads `fixture()`"; Genesis's
       own `upload_file_missing` warning assumes it does.
    4. The replay was skipped (another role's data, D52), so the first run is the first test.
  - Case: TE-000013 "upload file not found: <name>" with the file committed in the run's checkout; after the
    `fixture()` workaround (`7724495`, adopted) TE-000014 "locator.setInputFiles: Timeout 15000ms exceeded". Each
    failing run created 2 evaluations and 2 tasks (one retry).
  - Why it is general: every recorded upload, in every application; an unlabelled upload field cannot be addressed
    by apwt at all (`fileUpload(label)` only).
  - Fix: action-capture's prompt and skill say an upload reads `fixture('<name>')` and `v_segment` refuses an
    `upload(…)` that does not; apwt addresses an unlabelled upload (its instructions text, or the only upload in its
    section or form) and records that address; with no address the action says so instead of guessing. A regression
    test with R2's trace shape, mutation-checked.
- **P6-F2 [genesis `kb/flow_lifecycle.py`, `testexec/planner.py:557-562`, `execution_service.py` (stale flows in
  `not_run`), the action replay refusal; 57-05 D21, 57-14] A stale element cannot be revalidated.**
  - Mechanism: a failing arrival marks a state stale (D21); the planner refuses a route through a stale element
    (scenarios read Stale, `flows/propose` says "revalidate it first"), a pack run lists a stale flow in `not_run`,
    `POST …/actions/<key>/replay` answers "an action is not replayed on its own … use Run dependents" (Phase 51
    scenarios and setups only), and the web has no revalidate action. `flow_lifecycle` restores a stale element on one
    passing arrival, which nothing Genesis runs can make.
  - Case: TE-000022 (A6's break, a case's own data `ACT-000011.startDate = ''`) made `create-evaluation:filled`
    stale; after it TC-000004 plans Stale and Pack A's RF-000001 and Pack B's RF-000004 read stale and are skipped.
  - Also: the failure came from the case's data override (D10), yet the shared graph element took the blame.
  - Fix (a genesis-spec decision): a run may pass a stale element as its re-check (reading Unverified or Stale, never
    Passed), or the Flow map gets *Revalidate* for a stale element; and a failure under a case's data override does
    not mark the graph element stale. Regression test: a failing then a passing run through one state.
- **P6-F3 [genesis `capture_checks._state_flags` `:545-578`, `flow_model.validate` `:890-901`; 57-19 R4 §4, 57-16
  D54] Two states nothing tells apart are not flagged when both have checks; a reused screen's new states cannot be
  mapped onto stored ones.**
  - Case 1 (capture 12): the user picked the grid at *list-open* and at *searched*; both got only "Evaluations has
    rows"; no flag. D5 looks only at states with no checks. 57-19 §4 says "the existing rule sees the difference"; it
    sees only presence. Also seen: *document-uploaded*'s picked text shows before any upload too, and
    *completed-task*'s "My Workspace" is on every My activities view.
  - Case 2 (capture 14): the user's second pass through the list named its marks *open* and *filtered*; the agent
    reused the screen and proposed them as new states beside the stored *list-open* and *searched*, with two new
    actions parallel to ACT-000002 and ACT-000003; no flag, and the D54 map is offered only for a new screen.
  - Fix: identical check sets on one screen count as indistinguishable (both rules, L-109); on a reused screen offer
    "this is stored state X" for a new state, and flag a new state reached by an action from the same state as a
    stored one.
- **P6-F4 [genesis `capture_checks.input_links` (D56 "contains"), `flow_model.set_input_links`] A link proposed
  because the recorded value contains an output replaces the whole value.**
  - Case (capture 12): *Open evaluation* clicks the row link named `<PIID> - <title>` by exact name
    (`row().link(name, exact)`); linked, it would get `<PIID>` and fail; kept fixed, it clicks the old evaluation. It
    worked here only because the stored pre-57 action has no default and clicks the first row's link. *Add task*'s
    name became `<PIID>` instead of `Upload <PIID>`.
  - Fix: write a contained match as the recorded text with the output part bound (`'{solicitationPiid} - {title}'`),
    as 57-19's text checks do (`bound_parts`); test with this shape.
- **P6-F5 [genesis `web/src/features/testing/CaptureReviewPage.tsx`, `flow/CaptureGraph.tsx`, `ProposalsReview`,
  `shared/ui/select.tsx`] The capture review page is hard to read and to work with (the user's D64 judgement).**
  U1 the graph opens at zoom 0.55 (card text about 5–6 px) and cut off on the right; U2 low contrast in both themes
  (cards, groups, notes and badges near their background); U3 selecting a graph item does not highlight its rows, nor
  a row its node; U4 the details are still the stacked list (notes before their cards, screens then actions, no visit
  numbers); U5 internal ids shown raw (view-tab stubs, a record type UUID); U6 the link list 2721 px wide on a 1440 px
  window, covering its own buttons; U7 an applied capture still shows disabled decision buttons; U8 a placeholder title
  ending in ':'. The proposed changes are in `part6/review-page-ux.json`; D64 sends them to the next fix round.

**Minor**
- **P6-m1** [`InputLinks.tsx`, `input-links.linksToSend`] For a reused stored input with no default the review says
  "Fixed: <recorded value>" and *Keep it fixed*; nothing is written and the input gets no value at run time.
- **P6-m2** [`capture_checks.py:390-403`] Record from here's start screen gets a blocking `fingerprint_differs` when
  the agent copies the start read's landmarks (capture 15), although apwt has just checked that screen against the
  stored fingerprint.
- **P6-m3** [`capture_apply.py:411-414`] A pick on a mark at a stored state is shown under "Checks from the elements
  you picked" but never written (a reused screen only gains new states); nothing says so.
- **P6-m4** [`planner.landing_of` via `state_problem` "has a blocking graph issue"; `flow_model.landing_states`] A
  landing whose screen has a blocking issue is silently dropped by the planner while the graph still shows it; the run
  (TE-000019) passed with no landing check and no warning. One reader (L-109), and the "routes start unchecked" warning.
- **P6-m5** [`pack_service` flow reading] After an edit made outside Genesis and not adopted, the flow reads broken
  with "its action or setup was retired, or no longer declares where it goes"; the reason should name the unadopted
  change and *Adopt*.
- **P6-m6** [`scripts/probes/phase57-product.mjs`] A12's probe covers the Flow map, the capture review and the
  Library rows, not the scenario plan, case page, regression packs page, Verification section, Schedules pack picker
  or execution page; its opening-zoom floor (0.55) and its geometry checks pass the page the user found unreadable; it
  measures no contrast.

**Nits**
- The stored error text of a failed state check keeps ANSI colour escapes (`[2mexpect([22m…`, TE-000022).
- The moved-landing reason lists "timeout" as a differing field and names the read page by its path only.
- A landing Block is retried once (2 extra sign-ins, no data).

**Observations**
- Agent turns lost to `v_segment`: capture 9 (P1 `from` written two ways), 10 (an empty array, then D20A defaults),
  12 (D20A defaults): about 6.9 of the 20.54 credits.
- The D61 *save as new action* path was not reached: the agent proposed a new action for the Best Value recording.
- D60's *Earlier outputs* = any producer that can run on some route from a role's start (`reachable_producers`, as
  reviewed in 57-18), not "before this recording's start".
- The user built Pack B (RP-000003) in the UI while the reviewer built RP-000004 through the API: two identical packs
  on the copy.

### Confirmed on this build

D59: the landing written at a site-home first recording; the landing normalised to `'@start'` (ACT-000010 and
ACT-000002); both roles' landings on one state; the landing check at every session start in every run; the hand-back
case reloads and checks the landing (TE-000015); a moved landing Blocks; Record from the landing. D60: the officer's
`taskName` linked into the specialist's recording; the groups in both themes. D61: two locked actions, the planner
passes the locked value, an override refused. D63: radio, picker, date, text, grid, section, multiple-dropdown and
text picks written as checks, each verified at a run arrival, and "Start Date has a value" catching a real negative.
D57 (no via), D56 (the start route's PIID), D58, A4 with P4-m1, A5, A6, the ride-along and ineligibility, pack B,
an isolated broken transition. P5-F1 is fixed (the first recording applies), P5-F2 fixed live.

### Not checked

- *Save as new action* (D61's reuse path) live; P3-F2's UI path; R6/D65 (removing a test user) live; a start-page
  recording declaring no landing, live.
- A task completed by a run (the upload, P6-F1); R2's last two transitions verified by a run.
- A12's six pages; the rows parts 2–5 never ran (A1, A3 remainder, A7, A8, A10, A11, A13–A17, A19, A22 remainder);
  CI (57-13).
- The copy's traces, run folders and reports beyond the files read for evidence (not committed).

### Verdict: NEEDS_CHANGES

No blocker: the first recording applies and the cross-role flow is built from recordings alone up to the upload. Five
majors: P6-F1 stops A9 end to end; P6-F2 takes a branch out of every later run after one failure; P6-F3 and P6-F4 let
wrong graphs and inputs in without a flag; P6-F5 is the user's judgement of the review page. The release waits
(L-111).

### Credits, QA data, evidence scan (L-105) and clean-up

- **Credits (metered):** 20.54 for captures 9–17 (9: 5.03, 10: 3.91, 12: 3.94, 13: 3.24, 14: 1.66, 15: 1.28, 17:
  1.48; 11 and 16 never ran a workflow). Pack and scenario runs are program only.
- **QA data on GAM Test, through the UI as the app's test users:** about 18 evaluations (captures 9, 12, 14, 17: the
  recording and its replay each; TE-000013 and TE-000014 two each; TE-000015..19 and TE-000021 one each), 7 document
  tasks assigned, 1 task completed with an upload (R2, by the user, with their own document). No design object,
  deployment or MCP write.
- **Scan:** `/tmp/57-12e/scan6.py` (part 5's scanner on the new paths) ran genesis's `runner.secret_files` (raw,
  JSON, `\u`-JSON, HTML/XML forms, zips opened) and the independent decoded check over the 19 evidence files of
  `evidence/57-12/part6/` and the added lines of the four edited docs (57-12, this review, 57-14, 57-08), for both
  test users' passwords and usernames and the QA host name. Self-test first: 30 planted needles found, a fully
  `\u`-escaped needle found by the decoded check, a clean file flagged by neither. Result: **0 hits** in both checks.
  Local paths and typed PIIDs scrubbed from the capture summaries. Not scanned: the copy's traces, run folders and
  reports (not committed).
- **Clean-up:** the copy's server (pid 62142) is stopped; :8792 and :8892 are free; the fleet (main pid 50488 :8760,
  userb pid 41258 :8761) and :8790 (pid 23960) are untouched. No browser (`ms-playwright` 0) or apwt process is left.
  No saved login: the workspace `.auth/` is empty, none of the copy's 32 `session.json` files holds cookies, no
  `genesis-rec-login-*` folder in the temp dir. Main's store, lockfile and environments were never changed.
- **Changes on the copy only** (workspace commits, all left in `~/.genesis-57-12e`): `caacdec` (Update testing
  runtime), `4a8d582` (the proof apwt), `615df5c` (the placeholder upload), the acceptance case scripts, `7724495`
  (the `fixture()` workaround, adopted), and the reverted breaks `c7a3059`/`140e87b`, `90890c2`/`756550f`,
  `d02c2eb`/`c057932`, `003e9db`/`3abfb7b`.
- **Kept until the user says otherwise:** `~/.genesis-57-12e` (it **holds a copy of the secrets**) and `/tmp/57-12e`
  (scripts, the proof build, headless screenshots, run summaries; no credential). The older copies `~/.genesis-57-12d`
  and `~/.genesis-57-19` also hold secrets: their deletion is the user's call.
- **Observation:** the reviewer's shell guard (L-088) refused a write to a path built from a variable, but not the
  writes inside `bash /tmp/57-12e/*.sh` into `~/.genesis-57-12e` (writes the user asked for), as in parts 4 and 5
  (backlog §16).
