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
