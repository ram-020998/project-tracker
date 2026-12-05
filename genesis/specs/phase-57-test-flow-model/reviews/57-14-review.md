# Review 57-14 — base 51db7566 (genesis-review, 2026-12-05)

Commits reviewed: `0055f7d2` (code, tests, web types/fixtures) and `33ce1536` (web/static rebuild only), both present on
`master`; HEAD = `33ce1536`, tree clean. Diff read: `git diff 51db7566..33ce1536`.

What this change does: it replaces 57-10's coverage walk with regression packs, which are named sets of person-selected
flows stored as catalog rows (m0031 amended: `kb_regression_packs`, `kb_regression_flows`,
`kb_test_executions.regression_pack_id`). The planner keeps the 57-08 Dijkstra and now proposes, validates and adjusts
one flow, and plans a pack's valid flows as `RF-<n>` instances through 57-10's runner with ride-along cases. Broken and
stale flows are reported as Blocked or Stale rows. The schedule target becomes `regression_pack` (one per pack), and
Home's badge prefers the newest pack run.

## Checklist

`genesis-ctx check --since 51db7566 --repo genesis` listed 147 files and 227 lines. Most ADR and lesson lines come from
the areas that the `web/static` rebuild touches (features-stages, stories-workbench, web-shell, web-runs and others).
Those are answered as a group at the end.

### ADRs
- [OK] ADR-081: test code stays in files and genesis.db holds the catalog. Packs and flows are catalog rows holding a
  person's selection, the same as scenarios and `regression_marked` (D43 (9)). The run executes committed code from the
  workspace HEAD (`pack_service.RegressionPackService._graph` calls `ensure_current` first; `execution_service._launch`
  re-plans from HEAD). Executions are program-only and no agent is involved.
- [OK] ADR-082: a pack runs only through 57-10's routed runner on QA as the app's test users. `POST …/packs/{id}/run`
  is the approval (`api/testflow.py` `run_pack` docstring). Readiness is checked before anything is queued
  (`execution_service.start_pack`, `test_settings.readiness`). `test_flow_api` asserts a 409 with problems on an app
  that has no QA environment.
- [OK] ADR-087: the target `{type: regression_pack, app_uuid, pack_id}` lives in `scheduled_jobs`. It is shape-checked
  in `schedule_store.validate_target` and limited to one schedule per pack inside BEGIN IMMEDIATE
  (`_one_regression_per_app`). Retired and foreign packs are refused (`schedule_routes._check_regression` :230-238). The
  page displays and edits it (`ScheduleDetailPage`, `wizard-model.draftOf/targetOf`). Mutations m3 and r10 are killed.
- [OK] ADR-028: every new route is under `/api` (`base` in `testflow.py`). The web client builds paths through
  `testing(appUuid)`.
- [OK] ADR-031/033: no chat tool names the routes. `test_no_chat_mcp_server_names_a_flow_route` now also covers
  `regression/packs` and `regression/flows`.
- [OK] ADR-072-style keys: `RP-`/`RF-` come from `kb_sequences` inside the create transaction
  (`regression_packs.create_pack/create_flow`, `test_keys_come_from_the_counters_inside_the_create_transaction`).
- [OK] ADR-078 retire-not-delete: packs are retired (`retire_pack`), and a retired pack refuses edits, flow adds and
  flow deletes with a ConflictError. My mutation r5 is killed.
- [OK] ADR-093: no native select or confirm was added. The wizard and detail changes reuse `shared/ui`. The ESLint
  guard is green (0 errors).
- [N/A] Every other ADR on the list (001–080 except those above, 083–086, 088–092, 094): these lines come from the
  rebuilt bundle's areas or from untouched layers. The change has no agent node, LangGraph graph, chat, Hub, memory, KB
  sync or report-origin code.

### Lessons
- [OK] L-011: the new fixtures `regression-pack-created`, `-flow-proposal`, `-flow`, `-flow-invalid`, `-packs`,
  `-pack`, `-pack-run` and `schedules/schedule-regression-pack` are written by `record()` from real responses
  (`test_flow_api.py:202-217,377-378`, `test_testexec_orchestrator.py:266`, `test_schedules_api.py:259`). The
  hand-added `regression_pack_id` and `source` keys in the older fixtures are checked by `record()`'s shape equality on
  every backend run, which the suite passes.
- [OK] L-039: one builder (`RegressionPackService._summary`) serves the list and the get. `test_flow_api` asserts
  `{k: got[k] for k in listed} == listed` twice. The case DTO's eligibility comes from one `_case_flow` for the get and
  every list.
- [OK] L-091: every create, update, retire and flow write starts with `BEGIN IMMEDIATE`, and keys are allocated after
  the lock (`regression_packs.py`). The one-per-pack check runs inside the schedule write's lock.
- [OK] L-094: the removed `walk` kind, `regression_walk` target, `not-on-walk` reason, `WALK.<n>` keys, `walk-plan`
  and `walk/run` are gone from backend and web. Grep finds them only in the `/dev` mockups (57-03, out of scope) and in
  negative tests (`test_schedules_api.py:273`, `test_scheduler.py:965`, `test_testexec_store.py:548`). The new kind,
  column and target reach the store, finalizer, graph adapter, routed regex, runs list, ExecutionsView
  (`Record<ExecutionKind>`, so tsc enforces it), schedules (store, targets, routes, web) and app_signals.
- [OK] L-096: the literal `regression/flows/propose` (POST) is shown by behaviour to answer before `{flow_id}`
  (`test_flow_api.py:621-624`: POST answers with alternatives; PATCH on the literal path gives 405 or 422).
- [OK] L-103: flow steps hold no foreign key into the derived index on purpose. The flow is the source, and a missing
  transition reads broken on every read, never silently. `regression_pack_id` uses ON DELETE SET NULL, and
  `_launch` refuses a pack execution whose pack is gone.
- [OK] L-110: the dev's 11 mutations ran on `/tmp/57-14-mut/base`, which differs from `0055f7d2` in
  `execution_service.py` and `pack_service.py`. I diffed both; the differences are a docstring and a local variable
  with the same behaviour. I reran 12 mutations of my own on `git archive 33ce1536` (`/tmp/57-14-rev-mut/run.py`,
  `results.txt`): 10 were killed and 2 survived (findings M2 and m1 below).
- [OK] L-122: `outcomes.json` now carries `flow_statuses` and `flow_issue_kinds`. The backend writes and compares it
  (`test_the_outcome_lists_have_one_home_written_for_the_web`). The web compares it both ways with `toEqual`
  (`phase57-contract.ts:308-317`). `not-on-regression-flow` is in both lists.
- [OK] L-124: the `regression_pack` handler decides only from the row's target and durable tables (packs, executions,
  the flow index) (`schedule_targets._regression_pack`). The busy check is per pack (dev's m8 and m8b are killed).
- [OK] L-026: the schedule handler moves its work off the event loop (`asyncio.to_thread`), and the routes are plain
  `def`.
- [OK] L-089: `web/static` is rebuilt in its own commit `33ce1536`. A fresh `npx vite build --outDir
  /tmp/57-14-rev-static` compared with `diff -r` against `web/static` shows no difference.
- [OK] L-092: there is no new `test*` symbol outside the tests.
- [OK] L-093 / L-120: the pack run goes through the real `RunManager._finalize`
  (`test_a_pack_runs_each_flow_on_one_request_with_a_ride_along_case_and_a_broken_flow_blocks_only_itself`), and
  `start_pack` returns the execution that follows the run.
- [OK] L-102: the change only adds columns (`ADD COLUMN`) and `CREATE … IF NOT EXISTS` tables. There is no rebuild.
  `test_flow_migration` covers the new tables and column.
- [N/A] All other listed lessons (L-003…L-133 not named above): their areas are pulled in by the bundle rebuild or by
  untouched code (SSE, chat, Kiro ACP, KB parser, Hub, memory, reports origin, process reaping).

### Gates (rerun by me)
- [OK] genesis pytest at `33ce1536`, run in the repo, read-only, with `-p no:cacheprovider --deselect
  tests/test_config.py::test_server_readiness_probe`: **2762 passed, 4 skipped, 1 deselected** in 18m53s. This matches
  the dev's claim.
- [OK] `ruff check genesis`: all checks passed.
- [OK] web `npm run typecheck`: exit 0. `npm run lint`: 0 errors and 20 warnings (the baseline). `npx vitest run`:
  **95 files, 1310 tests passed**.
- [OK] stale bundle: the fresh build is identical to the committed `web/static`.
- [OK] focused copy run (`/tmp/57-14-rev`, 11 files): 384 passed, 1 skipped.

## Findings

### Blockers
None.

### Majors
- M1 **A proposal can never produce the happy path that needs another role's action, and the alternatives cannot
  extend a route** (`genesis/testexec/planner.py:644-720` `step_alternatives` / `propose_flow`).
  What the code does: `propose_flow` returns the cheapest (state, role) path. `step_alternatives` offers only a single
  transition into the same state as a replacement for a span, so an adjustment can shorten or swap steps but never add
  them.
  The concrete case, on the test's own `_approval_graph()`, which I ran:
  - `propose_flow(g, "result:approved")` returns `[ACT-000009]` with role path `[officer]`. That is the officer
    opening the result straight from @start, with no submit and no approval.
  - `propose_flow(g, "result:approved", role="approver")` returns `[ACT-000007, ACT-000009]`. The approver opens the
    task without approving it, then the officer opens the result.
  - `propose_flow(g, "tasks:approved", role="officer")` returns `[ACT-000001, ACT-000007, ACT-000008]`. The officer
    opens a form and abandons it.
  - Every step's `alternatives` is `[]`.

  This is the D41b problem again: the graph has no "needs the output of" relation, so the cheapest route skips the
  work the end state depends on. The §9 test item "Propose (… hand-back flow submit → approve → see result as one
  route …)" is not met. `test_a_proposal_hands_back_to_a_role_on_the_same_request_and_never_opens_an_empty_session`
  proves the hand-back with `validate_flow` on a hand-written step list, not with a proposal. The §9 proof deferred to
  57-12 (A9) builds exactly this approve flow. Through propose plus alternatives (D43 (4), the 57-11 UI's model) the
  person cannot reach it; only a raw `steps` list typed by hand works.
  Fix: this needs a user decision.
  - Smallest option: `propose` takes an optional ordered `via: [state ref]` (for example `summary:submitted`,
    `tasks:approved`). Each leg is the cheapest continuation from where the last leg ended, with the same Dijkstra and
    the no-empty-session rule. Add a test that proposes submit → approve → see as one flow
    (`via=[summary:submitted, tasks:approved]` gives officer, approver, officer).
  - Alternative: `propose` with a `steps` prefix extends that prefix to `end_state`.

  Either way, name the limit in the As built and in the 57-11 notes.
  If skipped: the 57-11 "Add to regression" flow proposes routes that pass in the graph but test nothing, or fail live
  (an approver who never approves), and A9 can only be built by typing transition keys.

- M2 **The Stale reading of a flow that did not run has no test** (`genesis/testexec/graph_adapter.py:262`).
  What the code does: a `not_run` flow whose status is `stale` gets a row with `status="stale"`, `outcome="stale"` and
  `cause=None`; every other not-run flow gets Blocked with cause `prerequisite`.
  Problem: my mutation r1 (`stale = False`, so every not-run flow reads Blocked) survives all 384 tests of the 11
  affected files. D43 (8) and §4 require "Blocked/Stale per D17/D21". The only end-to-end case
  (`test_a_pack_runs_each_flow…`) has a broken flow, never a stale one.
  Fix: in that test, or a sibling, make one flow stale (an element on its route marked stale) and assert its flow row
  is `("stale", "stale", None)` with its reason, and that the execution status is `blocked`.
  If skipped: a regression that turns every not-run flow into Blocked/prerequisite would pass, and story verification
  would route a revalidation need as a prerequisite failure.

### Minors
- m1 **No test proves that an alternative keeps the session's role** (`planner.py:671`). My mutation r3 deletes the
  role filter and survives. `test_each_alternative_keeps_the_route_connected` uses a one-role graph. Case: on a
  two-role graph, an approver's transition into a state reached in an officer session would be offered, and the
  spliced flow would be broken (`role`). Fix: add a two-role case to that test and assert that every splice validates.
- m2 **A pack schedule save refused on `target.pack_id` shows no message** (`web/src/features/schedules/
  ScheduleWizardPage.tsx:305`). `_check_regression` refuses with `field="target.pack_id"` when the pack is retired or
  belongs to another app (`schedule_routes.py:236-238`). `stepOfField` opens Configure, but only
  `errors["target.app_uuid"]` is rendered there. Case: edit a pack schedule whose pack was retired, or change the
  application in Configure, then Save. The wizard jumps to Configure with no text. Fix: render
  `<FieldMessage text={errors["target.pack_id"]} />` next to the app picker and add one test for the refusal.
- m3 **The case DTO reads every active pack's flows unvalidated against HEAD** (`kb/testdesign.py` `_regression_routes`
  → `pack_service.regression_routes`). This is the same behaviour as 57-10's walk, and it is correct because the case
  routes call `_flow_current` first. Noted only so that 57-11 keeps calling `ensure_current` before a case read; no
  change asked.

### Nits
- n1 **In a role-less app, validation accepts a second session that hands off to no role**
  (`planner.py:580-596`). I ran `validate_flow` with `roles=()` and steps `[ACT-1 (@start→form:open), ACT-5
  (@start→list:open)]`: the result is `valid` with no issues, and `pack_plan` gives role path `[None]` and a hand-off to
  None. `propose_flow` never produces this, and such an app cannot pass readiness. Fix: when `named` is empty, report
  `role_path` for any session after the first.
- n2 `api/testflow.py:381` calls the private `executions.packs._pack`. A public `pack()` getter would be cleaner; this
  is optional.
- n3 The sub-spec's §10 As built is still the placeholder. Per the work loop the dev writes it after this review. It
  should record M1's limit, that `rewrite_end_states` runs in its own transaction right after the files' commit and
  re-index (a failure is logged, and the flow then reads broken through `unknown_end_state`/`wrong_end`), and that a
  ride-along case runs once per pack, at its first flow.

## Not checked
- D38's read-only check that main and userb are still at v30 (2026-12-05): the user ruled out touching `~/.genesis` and
  the userb store, so I take it from the dev. No stale v31 acceptance copy exists (`~/.genesis-57-*` is absent), so the
  amended m0031 is safe for 57-12's fresh copy.
- The §9 live proof (deferred to 57-12 A9 by the user) and any live acceptance: not run, as instructed.
- The schedules wizard and detail in a real browser and in both themes: checked by vitest and jsdom only.

## Verdict: NEEDS_CHANGES

Gates are green and the rules hold, but two majors remain:
- M1 needs a user decision (waypoints or a prefix for propose), plus a proposal-level hand-back test.
- M2 needs a Stale not-run flow test.

m1 and m2 are small and should go in the same round.

## Round 2 — 33ce1536..b7be40c6 (genesis-review, 2026-12-05)

Commits reviewed: `f209d16c` (fixes for round-1 M2, m1, m2, n1, n2), `ee386e56` (`web/static` rebuilt for `f209d16c`
only) and `b7be40c6` (D45, via states). All three are on `master`; HEAD = `b7be40c6`, tree clean. Diff read:
`git diff 33ce1536..b7be40c6` without `web/static`, 13 files.

What this round does: it closes round 1's findings, and it builds D45, the user's answer to M1. `POST
…/regression/flows/propose` now takes `via`, a list of states in order. `planner.propose_flow` runs the 57-08 Dijkstra
one leg at a time (`@start` → via₁ → … → end). Each leg starts from the node where the previous leg arrived, and the
legs are joined and validated as one flow. A leg with no route gives a 400 that names the leg. Without `via`, the
result is the old single-leg proposal with the old messages.

### Checklist (`genesis-ctx check --since 33ce1536 --repo genesis`: 84 files, 142 lines)

Most of the 84 files are the `ee386e56` bundle. ADR and lesson lines that come only from the bundle's areas are N/A,
as in round 1.

- [OK] ADR-081 / ADR-082: no change to execution, storage or the QA rule. `propose` is a read and writes nothing
  (`pack_service.propose`).
- [OK] ADR-028: the route is unchanged under `/api`. The web client adds `via?` to the body only
  (`lib/api/testing.ts:197`).
- [OK] ADR-031/033: no chat surface changed. `test_no_chat_mcp_server_names_a_flow_route` passes.
- [OK] ADR-093: the wizard fix reuses `FieldMessage` (`ScheduleWizardPage.tsx:306`). Lint shows 0 errors.
- [N/A] All other ADRs on the list. This round touches only the planner, the pack service, one route body, web
  types, a fixture and one wizard line.
- [OK] L-011: I regenerated the fixtures on a copy (`/tmp/57-14-rev2-fx`, `GENESIS_WRITE_CONTRACT_FIXTURES=1`,
  `test_every_flow_route_answers_and_pins_its_contract_fixture`). The new `regression-flow-proposal.json` is
  byte-identical to the committed file. `regression-flow.json` differs only in `created_at`/`updated_at`. The web
  check pins `via` (`phase57-contract.ts:285-291`, `PROPOSAL` has `via: true`) and now requires at least one
  alternative to be shape-checked.
- [OK] L-039: list = get is unchanged. `pack_row` is the same function as `_pack`, renamed.
- [OK] L-094: the callers of `propose_flow` are `pack_service.propose` only, and the callers of `_pack`/`pack_row` are
  `pack_service` and `api/testflow.py:384` (grep over `genesis`, `web/src` and `genesis-workflows`). genesis-workflows
  does not use the planner, so its gates are N/A.
- [OK] L-096: no route was added or reordered.
- [OK] L-110: the dev's `run2.py` (3) and `run3.py` (5) mutations ran on `/tmp/57-14-mut` copies. I ran 8 of my own on
  `git archive b7be40c6` (`/tmp/57-14-rev2-mut/run.py`, `results.txt`):
  - 6 were killed: w2 hand-off from @start, w3 cost of the last leg only, w4 origin overwritten per leg, w5 no stale
    fallback, w7 via states not pre-checked, w8 via not echoed.
  - w6 (the `_node_order` tie-break dropped) is an equivalent mutant. `flow_roles` is sorted (`planner.py:523`), so
    `goals` is already in node order and `min` is stable.
  - w1 survived; see R2-m1.
- [OK] L-122: no new outcome or issue kind.
- [OK] L-089: `ee386e56` holds only `web/static` (71 files). `b7be40c6` holds no `web/static` file. A fresh `npx vite
  build --outDir /tmp/57-14-rev2-static` is identical to `web/static` at HEAD (`diff -r`, no output).

### Round-1 findings

- M1 → D45: **resolved** (details below).
- M2: **resolved.** The new test `test_a_stale_flow_is_reported_stale_and_never_run_and_the_execution_reads_blocked`
  (`test_testexec_orchestrator.py:334`) makes `update-details` stale. It asserts that `not_run` holds `RF-000002`
  with status `stale`, that no spec file is generated for it, and that after the real `RunManager._finalize` the flow
  row is `("stale", "stale", None)` with "stale" in `error_text` and the execution is `blocked`. The dev's `r-M2`
  mutant is killed.
- m1: **resolved.** The two-role case was added to `test_each_alternative_keeps_the_route_connected`
  (`test_testexec_planner.py:367-379`). The approver's `ACT-000008` is not offered, and every splice validates with
  `["officer"]`. The dev's `r-m1` mutant is killed.
- m2: **resolved.** `<FieldMessage text={errors["target.pack_id"]} />` is at `ScheduleWizardPage.tsx:306`. The vitest
  "a pack schedule the server refuses on its pack shows why on the configure step" checks a 422 on `target.pack_id`
  and shows the text on Configure.
- m3: no change was asked; the note for 57-11 is kept in §10.14.
- n1: **resolved.** `planner.py:594-596` reports `role_path` for a second session in a role-less app. The test at
  `test_testexec_planner.py:427-430` gives `broken` with `["role_path"]`.
- n2: **resolved** as `RegressionPackService.pack_row`.
- n3: **resolved.** §10 is written.

### D45 against §3

- **Legs, each from where the last arrived:** `planner.py:719-737`. `targets = [*via, end_state]`. Each leg runs
  `_Paths(edges_ok, sources)` and takes `goal = min(goals, (d, _node_order))`. Then `sources = (goal,)` and the
  edges are joined, so the next leg starts from the arrived (state, role).
- **No empty session across legs:** hand-off edges are dropped only at `@start` nodes (`allowed`, `:714-716`). A leg
  goal is never `@start`, because `@start` is refused as a target at `:703`. The last edge into a non-start state is
  therefore a transition, so a hand-off at the next leg's start always follows an action. The joined list is then
  checked by `validate_flow` (D41 rule), and w2 is killed.
- **Determinism:** `test_the_proposal_is_deterministic` now runs 20 shuffles with `via` (`:312-318`).
- **400 naming the leg:**
  - The prefix is `leg N (<from> → <to>): ` (`leg_name`, `:700-701`). Not-a-state and not-plannable are checked up
    front for every target (`:703-711`), and stale-only and unreachable are checked per leg (`:723-729`).
  - `FlowProposalError` maps to 400 (`api/testflow.py:277`).
  - Tests: `test_a_via_leg_with_no_route_is_named_with_its_reason` covers unreachable leg 2, unknown leg 1,
    deprecated leg 1 with a role, and unknown leg 2. `test_flow_api.py:217-220` checks the 400 over HTTP.
- **Without via, unchanged:** `leg_name` is `""` and `frm` applies to leg 1 only, so the old messages are byte-equal.
  The existing parametrized `test_a_proposal_with_no_route_says_why` passes unchanged (w5 is killed there).
- **Alternatives unchanged:** `step_alternatives` is not touched. The proposal fixture now carries one alternative
  (`setup:DS-000001` replacing `[0, 1]`).
- **The required tests:**
  - `test_via_states_make_the_approve_happy_path_one_flow_and_without_via_the_cheapest_route_stays`
    (`test_testexec_planner.py:258`). `via=[summary:submitted, tasks:approved]` gives ACT-1, 2, 3, 7, 8, 9 as one
    flow. It asserts role path `officer → approver → officer`, `valid` with no issues, two hand-offs at `@start`,
    `cost` 10, and `request_cost` 1 through `pack_plan`.
  - The same test checks that without `via` the result is `[ACT-000009]` with role path `[officer]`, as before.
  - Over HTTP, `test_flow_api.py:204-206` asserts the cheapest route without `via` and `via == []`.

### Gates (rerun by me)

- [OK] genesis pytest in the repo at HEAD `b7be40c6`, read-only (`-p no:cacheprovider --deselect
  tests/test_config.py::test_server_readiness_probe`): **2765 passed, 4 skipped, 1 deselected** in 17m11s. This
  matches the dev's claim, and the tree stayed clean.
  - A run on the `git archive` copy gives 2745 passed, 21 skipped and 3 failed. All three failures are
    `test_platform_packages.py::test_library_installed_from_this_repo`, and the extra skips are git-only tests: both
    come from the copy not being the install origin and having no `.git`. The total, 2769, is the same.
- [OK] Focused 11 files on the copy: 387 passed, 1 skipped (round 1: 384 passed; plus the 3 new tests).
- [OK] `ruff check genesis` and the three changed test files: all checks passed.
- [OK] web on the copy: `npm run typecheck` clean; `npm run lint` 0 errors, 20 warnings (baseline); `npx vitest run`
  **95 files, 1311 tests passed**.
- [OK] stale bundle: identical (see L-089).

### Findings

#### Blockers
None.

#### Majors
None.

#### Minors
- R2-m1 **No test fails when the next leg may start as a role other than the one that arrived**
  (`planner.py:737` `sources = (goal,)`).
  - What the code does: it is right. The next leg continues from the arrived (state, role).
  - Problem: my mutant w1 (`sources = every role at the via state that leg 1's search reached`) survives all 94 tests
    of the planner, flow API, pack and orchestrator files.
  - Concrete case (`/tmp/57-14-rev2-mut/w1_case.py`): take the approval graph and add an approver path `tasks:approve
    → tasks:review → tasks:check → summary:submitted` and an approver transition `summary:submitted →
    tasks:approved`. Then propose `via=[summary:submitted, tasks:approved]`.
    - At HEAD the result is ACT 1, 2, 3, 7, 8, 9: `valid`, officer → approver → officer, cost 10.
    - Under w1 it is ACT 1, 2, 3, 13, 9: `broken` with `[role_path, role]`, cost 7. The approver's step is joined
      straight after the officer's, with no hand-off.
  - This is the D45 rule "each leg from the node the previous leg arrived at", and the dev's v2 mutant (restart at
    `@start`) does not cover it.
  - Fix: add the graph above as a case in `test_via_states_make_the_approve_happy_path…`, asserting `valid` and the
    six keys.
  - If skipped: a refactor that "frees" the leg start would propose broken flows whenever a via state is shared by
    two roles. The proposal is validated, so it would show `broken` and not run silently, but the person could not
    build that flow by proposal.

#### Nits
- R2-n1 Stale docstrings: the `planner.py` module docstring (`:46`), `FlowProposalError` (`:517`, "the end state is
  unknown…") and `pack_service.py:5-6` still describe a single-target proposal. Add "through the `via` states".
- R2-n2 As built §10.14 (57-12) still says "Record the user's M1 decision". The decision is already recorded as D45 in
  57-01-findings. Replace it with "A9 uses `via` (D45), §10.11 step 4".

### As built §10 accuracy

Checked against the code and my runs:
- The status line, the §10.1 commits, §10.4's via bullets, §10.6's propose row and §10.10's tests, mutations
  (14 + 5) and gate numbers (2765/4/1; 95/1311) are accurate.
- §10.11 step 4 uses `via` and notes the no-via result.
- §10.12 item 12 records the per-leg greedy choice. That matches D45 ("the cheapest route for each leg").
- Only R2-n2 is stale.

### Not checked
- The §9 / §10.11 live proof and any live acceptance: deferred to 57-12 (A9), not run, as instructed.
- D38: main (:8760) and userb (:8761) were not restarted, and `~/.genesis` and the userb store were not touched.
- The wizard refusal message in a real browser and both themes: checked by vitest only.

### Verdict: SHIP

No blockers or majors remain, and every gate is green and reproduced. D45 is built as §3 says, and the required
happy-path and no-via tests are present. R2-m1, a one-case test, and the two nits can go in with 57-11 or as a small
follow-up commit before 57-13.
