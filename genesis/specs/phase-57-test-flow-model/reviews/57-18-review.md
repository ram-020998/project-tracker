# Review 57-18 — base genesis `77a7ae4e`, genesis-workflows `6600998` (genesis-review, 2026-12-09)

Reviewed: genesis `7bffa36c` (source, tests, fixtures) + `edeb30a6` (`web/static` only, 86 files); genesis-workflows
`9c688d0`; the uncommitted project-tracker edits to `57-17-part4-fixes.md` and `57-13-release-and-onboarding.md`.
playwright-appian untouched. Both commits resolve; trees clean.

What this change does: D59 gives each test-user role a landing state (`start_of` on a screen state, m0033's
`kb_test_states.start_of_json`, one reader `flow_model.landing_states`). Every reachability walk and the planner seed
the landing beside `@start` at a session start, `@start` stays the stored spelling, the routed run checks the landing
before each session's first step, and a recording that began "right after sign-in" declares its start-read state the
landing at apply. D60 adds every stored action/setup output of the application to the capture review's link options,
grouped "earlier" / "other" in the shared `Select`.

## Gates (run by me)

| Gate | Result |
|---|---|
| genesis `pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` | 2887 passed, 5 skipped, 1 deselected (20 min 24 s) |
| genesis `ruff check genesis` (+ `tests/test_testexec_landing.py`) | All checks passed |
| web `npm run lint` | 0 errors, 20 warnings (the pre-existing 20) |
| web `npm run typecheck` | clean |
| web `npx vitest run` | 106 files, 1422 passed |
| stale bundle: `npx vite build --outDir /tmp/57-18-static` then `diff -r /tmp/57-18-static web/static` | identical |
| `git show --stat edeb30a6` / `git diff --stat 7bffa36c edeb30a6 -- . ':!web/static'` | only `web/static` (86 files) |
| genesis-workflows `ci/validate_library.py` | PASSED, 19 workflows (skills + internal-pin checks OK) |
| genesis-workflows `ci/validate_skills.py` | PASSED, 5 skills |
| genesis-workflows `pytest -q workflows --ignore=workflows/_fixtures` | 751 passed |
| genesis-workflows `ruff check workflows/action-capture` | All checks passed |
| playwright-appian gates | N/A, repo not touched |

m0033 store check: I read the dev's `/tmp/57-18/store_copy_check.py` (live files opened `?mode=ro`, copied with
`sqlite3.backup`, only copies migrated) and `/tmp/57-18/store/report.json`: main v31 → v33, userb v30 → v33, integrity
ok and 0 FK violations before and after, second migrate applies nothing, column `TEXT NOT NULL DEFAULT '[]'`. Both
stores hold 0 `kb_test_states` rows, so the column's default on existing rows is proven only by
`test_d59_m0033_adds_the_column_keeps_every_state_and_is_idempotent`. `/tmp/57-18/backup/` is empty (no mutation left
open). I did not re-run the dev's mutations.

## Checklist

### ADRs (genesis-ctx check, both repos)
- [N/A] ADR-001 — no control-flow change; v_segment stays a program validator.
- [N/A] ADR-003, ADR-007, ADR-008, ADR-013, ADR-015, ADR-016, ADR-017, ADR-023, ADR-024 — no change to hosting, roles-as-tags, app bundling, config UI, build order, names, language or engine.
- [N/A] ADR-005, ADR-020, ADR-029 — no MCP/CLI registry or trust change.
- [OK] ADR-006 — action-capture stays a self-contained folder; `registry.json` 0.8.0 = META = workflow.yaml (`validate_library` passed).
- [OK] ADR-010, ADR-018, ADR-022 — `start_states` travels in `graph.json` / `flow-graph.json` files, not in state.
- [OK] ADR-011, ADR-089 — no agent node added; reliability lint in `validate_library` passed.
- [OK] ADR-012 — the workflow carries its own copy of `start_read_state` (`graph.py:1254-1280`), no Genesis import; parity test `test_d59_the_workflow_copy_of_the_start_read_rule_agrees_with_genesis`.
- [N/A] ADR-014 — no new workflow.
- [OK] ADR-019 — `CORE_MAJOR` untouched; changes additive.
- [OK] ADR-021, ADR-068, ADR-082 — no new write/deploy MCP node; recordings and routed runs stay QA, UI only.
- [N/A] ADR-026, ADR-028 — no new endpoint; `POST …/recordings` now accepts `from_state='@start'` (`api/testing.py:830-835`), still under `/api`.
- [OK] ADR-027, ADR-055, ADR-093 — `InputLinks.tsx` uses the shared `Select`; option groups were added inside `shared/ui/select.tsx` (both variants), tokens only (`text-fg-subtle`, `tone="primary"`); ESLint guard clean.
- [N/A] ADR-030..ADR-037, ADR-039..ADR-043, ADR-045..ADR-050, ADR-052..ADR-054, ADR-056..ADR-067, ADR-069..ADR-076, ADR-079, ADR-084..ADR-088, ADR-090..ADR-092 — areas not touched (chat, credits, skills-in-chat, KB/parser, documents, features, workbench, collab/Hub, memory, run detail, system items, Hub site).
- [OK] ADR-077 — pack/check used; no `--trust-all-tools`.
- [OK] ADR-078, ADR-081 — test code stays files in the per-app workspace; `start_of` lives in the screen file, the DB holds only the index column; the landing check runs committed code.
- [OK] ADR-080 — one repo, no new internal dependency.
- [OK] ADR-083 — Record from a landing passes a generated no-op route module and `expect.json`; no credentials reach it (`route_service.py:269-285`).
- [OK] ADR-094 — action-capture `META.skills` unchanged; genesis-test-authoring 0.9.0 in `SKILL.md` and `skills-registry.json`; the CI skills check passed.

### Lessons
- [OK] L-011 — new web fixtures are recorded from real outputs by the backend tests (`contract_fixtures.record` in `test_testexec_landing.py`: `flow-graph-landing`, `flow-state-landing`, `scenario-plan-landing`, `capture-landing-differs`, `capture-input-links-d60`) and checked in `contract.test.ts` / `phase57-contract.ts` with `Exact<>` key sets. `StepResult` (web) keeps its shape because the landing outcome does not reach result rows (`graph_adapter.graph_rows`), as §2.4 asks.
- [OK] L-053 — `CAPTURE_WORKFLOW_VERSION` 0.8.0 (`recording.py:108`), refusal text updated; 57-13 minimum 0.8.0.
- [OK] L-089 — bundle committed separately; my rebuild is identical.
- [OK] L-092 — `landing_states` migration object not `test_*`; `test_no_module_or_symbol_named_test_outside_tests` passes. See nit N1 (a method named `test_roles`).
- [VIOLATION] L-094 — two session-start paths were not reached: the fixture check's hand-built plan (M1) and the Record-from-here route module (m1); and a producer of "no `start_state`" that did not begin at sign-in was missed (B1).
- [OK] L-102 — `ADD COLUMN` guarded by `PRAGMA table_info`, no rebuild, through the runner.
- [OK] L-107 — `_launch` catches `GeneratorError` with the reason; the outer `except BaseException` in `start` (`recording.py:316-318`) still fails the capture on every other error, including `RoutePlanError` from `build_landing_module`; tested ("the route has no steps" → capture `failed`).
- [OK] L-109 — one reader: `landing_states` (flow_model), reached by `FlowIndexStore.landings`, `capture_checks.stored_landings`, `PlanGraph.landings` (`route_service.read_plan_graph`), `graph.json`/`flow-graph.json` `start_states`; the workflow reads only `start_states`. `ScreenFile`/`_STATE_LINE`/`_state_line` round-trip `start_of` (test `…round_trips_start_of`).
- [OK] L-110 — mutation evidence per the brief (one per message, sha256 restore); backup folder empty; the no-landing golden was recorded at the base.
- [OK] L-115 — SKILL.md front matter only changes `version`; `validate_skills` passed.
- [OK] L-117 — the capture-8 test runs the real trace and proposals through the real `v_segment` and Genesis finalize/apply/plan.
- [OK] L-125 — online backup from `?mode=ro` sources.
- [OK] L-099 — `FLOW_INDEX_VERSION` 5 is its own constant with its history (`flow_index.py:39-46`).
- [OK] L-022 — action-capture `graph.py` gains no `from __future__`.
- [OK] L-081 — older captures: `InputLinkOption.producers/group` optional on the web; `optionLabel` falls back to `producer`.
- [N/A] L-003..L-010, L-012..L-021, L-023..L-034, L-039, L-042..L-049, L-051, L-055..L-057, L-061, L-064, L-068..L-075, L-076, L-083, L-085, L-087, L-088, L-090, L-091, L-093, L-095, L-096, L-098, L-100, L-101, L-103..L-106, L-111..L-113, L-116, L-118, L-119, L-123, L-124, L-128..L-133 — not in the changed code paths (no SSE, secrets, MCP, release, glab, npx, reports, gates, memory or SQLite write-then-validate changes). L-111: no live acceptance in this sub-spec; 57-12 part 6 owns it.

## Findings

### Blockers

- B1 **A recording made with a start page declares a wrong landing** (`capture_checks.py:191-201` `declared_landing`;
  `recording.py:255-263`). What: "began right after sign-in" is taken to mean "a v2 trace with no `start_state`". The
  Record dialog still offers a start page (`RecordDialog.tsx:44,102`, `start_path`), which opens the recorder on that
  URL, not on the sign-in landing; its trace also has no `start_state`, and Genesis stores the start page nowhere
  (`request` holds only `setup`, `from_state`, `other_role_data`). Problem: the officer records "Search evaluations"
  with start page `/suite/sites/x/page/evaluations`. The start read is the Evaluations list, so `check_proposals` sets
  `landing` on that state (no stored landing yet: no flag), and apply writes `start_of: ['officer']` on
  `evaluations-list:open`. `normalized_starts` then rewrites the search action's `from` to `'@start'` in its code.
  From then on every officer session's first step carries `landing: evaluations-list:open`; `RouteRun.landing` loads
  `SITE_URL`, reads My activities and Blocks every officer session ("did not land on evaluations-list:open"), and the
  search action is planned from the site home, where it cannot run. action-capture 0.8.0 accepts the same recording
  too (`session_start_refs`, `graph.py:1284-1300`), where 0.7.0 refused it. D59 (57-01 line 262) uses the same proxy,
  so the spec needs the correction as well. Fix: store the start page on the capture (`request["start_path"]` in
  `RecordingService.start`), pass it through `check_proposals` (and to action-capture's `request`), and return None
  from `declared_landing` / skip the start read in `session_start_refs` when a start page was given. Test: a v2 trace
  with `start_path` declares no landing and leaves P1's `from` alone. If skipped: the first start-page recording of a
  role breaks every routed run of that role and rewrites its action code.

### Majors

- M1 **The fixture check skips the landing check** (`fixture_check.py:81-86`). What: `FixtureCheckService.plan` builds
  its one fixture step by hand, not through `planner._plan_dict`, so it never gets `_session_marks`'s `landing`.
  Problem: §2.4 says the first step of every session, a fixture step included, checks the landing; a scenario
  instance that starts with the same fixture does (`_plan_dict`, `first=True`). When the officer's sign-in no longer
  lands on My activities, a scenario run Blocks with "officer did not land on …" (cause prerequisite), but *Check
  fixture* runs the discovery action on the wrong page and stores a failed fixture check, so the fixture is blamed;
  it also records no landing arrival. No test covers it (`grep landing tests/test_testexec_fixture_check.py`: none).
  Fix: `step = _session_marks(graph, {...}, first=True, handoff=False)` in `plan`, plus a test that the plan's step
  carries `landing` when the role has one. If skipped: the same landing fault gives two different verdicts.

### Minors

- m1 **Record from here does not check the landing before its route** (`routed.py:648-700` `route_module_js`).
  What: `route_to` returns the planner's transition steps, whose first carries `landing`, but the route module ignores
  it and drives the first action straight after sign-in. Problem: with a moved landing, Record from here to
  `create-evaluation:form-open` refuses with the first action's locator error instead of naming the landing (the
  routed run does name it). Fix: when `steps[0].get("landing")`, emit one `arrive(page, 'the landing', <expected>,
  timeout)` before the first step. Or record it as a deviation.
- m2 **An unknown role in `start_of` drops the whole screen, at an unrelated later commit**
  (`flow_model.py:370-383` `_start_of_problem`, `flow_index.py:100-102`). What: the reader refuses a `start_of` naming a role that is not
  in `kb_test_users` as an `invalid_declaration`, which leaves the whole screen file out of the index, and the roles are
  read at re-index time while the index's freshness key is HEAD + `FLOW_INDEX_VERSION` only. Problem: after the officer
  test user is removed, nothing changes until the next workspace commit (any library save); then `screens/my-activities.ts`
  disappears from the index with every state on it, and its transitions and cases become unknown refs. The spec asks
  for `invalid_declaration`, so this is the spec's rule meeting the existing drop-the-file behaviour. Fix (spec call):
  report an unknown role as a per-state warning and ignore it in `landing_states` (which already filters by
  `view.roles`), instead of dropping the file. If kept: say so in the As built.

### Nits

- N1 `FlowIndexStore.test_roles` (`flow_store.py:744`): a non-test symbol named `test*` (L-092's rule text). It is a
  method of a non-`Test` class, so pytest does not collect it and the AST gate passes; rename to `role_keys`.
- N2 `RecordingService._landing` is read twice per Record from here (`recording.py:258` and `:404`), each with
  `ensure_current`; a re-index between them (or a read error on the second) turns a landing recording into an empty
  route (`GeneratorError`, capture failed). Pass the landing resolved in `start` into `_launch`.

### Deviations the dev will record (judged)

1. A no-op route module + `expect.json` for Record from a landing: acceptable. It meets D59 (7)'s intent (apwt checks
   the screen; no route built from no steps) given apwt's `--route` requirement; record it as a deviation from the
   spec's words "never an empty route module".
2. Regression-flow hand-off from the landing reached mid-route: acceptable; mid-route the landing is a separate
   `(state, role)` node with at least one step behind it, so no session is empty (`_Graph.__init__`, planner.py:265-276).
3. The landing's lifecycle not in the route floor: acceptable; the landing check runs every session and records an
   arrival, so the state is proven by the run itself, and a case on the landing still carries its lifecycles.
4. `state_unreachable` wording unchanged: fine.

### Checked and fine (no finding)

- START consumers: `reachable_by_role`, `unreachable_state_flags` (with this capture's landing via
  `capture_landings`), `other_role_only_states`, the planner (`_Graph` alias at `@start`, `targets`, `flow_routes`
  slots, `pack_plan` riders at `(i, -1)` and after a hand-off, `validate_flow` sessions, `step_alternatives`,
  `reachable_producers`), action-capture `unreached_state_problems` / `other_role_proposals`, `verification_flow`
  `check_bindings`, `route_to`. `propose_flow`'s `starts0` and `flow_routes` origins start at `(START, role)` and get
  the landing through `_Graph`'s alias. The web's `@start` uses (FlowCanvas `startRole`, labels) are display only.
- §2.4 hand-off → case gap: `_session_marks` sets `handoff` on a non-transition step; `instance_spec_ts` copies it to
  meta; `RoutePages.startAt(role, restart)` reloads (`test_d59_a_hand_off_straight_to_a_case…`, and the node driver
  test shows two `goto`s).
- Merge union + refusal, Split keeps, Deprecate warns (`no_landing_state`); `replace_landing` removes the role from the
  old state in the same apply, `keep_landing` declares none.
- No-landing path: `no-landing-golden.json` recorded at the base pins plans, proposals, validation and packs.
- D60: options deduped by name with `producers`, `earlier` before `other`; the R1 → R2 test links across the hand-off
  and plans the producer first; Select groups and the searchable variant keep keyboard order across groups (tests).
- Tracker: P5-m1 corrected in 57-17 (two places); 57-13 minimum action-capture 0.8.0 and the proof-build warning.
- Spec nit (`workspace_problem` docstring now says it typechecks the folder) and obs (verbatim `default` in the
  segment prompt and SKILL.md) are done.

## Not checked

- Live behaviour: no fleet start, no browser, no real apwt `record start --route` with the no-op module (57-12 part 6).
- The dev's mutations (W1–W4, G1–G11, WEB1–WEB7) were not re-run; I read the tests they kill.
- m0033 on a store with real `kb_test_states` rows (both fleet copies have 0).
- The Select group headings in both themes in a real browser (jsdom only).

## Verdict: NEEDS_CHANGES

Fix B1 (store the start page; no landing from a start-page recording, in Genesis and in action-capture's
`session_start_refs`, with a test) and M1 (fixture check plan through `_session_marks`, with a test). m1, m2, N1 and
N2 may be fixed or recorded in the As built.

## Round 2 (genesis-review, 2026-12-09)

Reviewed: genesis `688e980d` (`git diff edeb30a6 688e980d`, 16 files) and genesis-workflows `a6e85d7`
(`git diff 9c688d0 a6e85d7`, 3 files); sub-spec base still genesis `77a7ae4e`, workflows `6600998`. Both trees clean
(`git status --short --untracked-files=all` empty in both), `/tmp/57-18/backup/` empty after my mutations.

### Gates (run by me)

| Gate | Result |
|---|---|
| genesis `pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` | 2892 passed, 5 skipped, 1 deselected (20 min 40 s) |
| genesis `ruff check genesis` | All checks passed |
| web `npm run typecheck` | clean |
| web `npx vitest run` | 106 files, 1422 passed |
| web `npm run lint` | 0 errors, 20 warnings (the pre-existing 20) |
| stale bundle | not rebuilt: the web diff is `web/src/types/testing.ts` (one optional field) and three JSON fixtures, none in the bundle; tree clean |
| genesis-workflows `ci/validate_library.py` | PASSED, 19 workflows |
| genesis-workflows `ci/validate_skills.py` | PASSED, 5 skills |
| genesis-workflows `pytest -q workflows --ignore=workflows/_fixtures` | 754 passed |
| genesis-workflows `ruff check workflows/action-capture` | All checks passed |

`ruff check tests/test_testexec_recording.py` reports one F811 at line 1161 (`installed` fixture parameter); it comes
from `e07c843e6`, an ancestor of the base, and CI lints only `genesis`. Not this change.

Mutations re-run by me (copy-based with `/tmp/57-18/mutate.py`, sha256 restore, one per message):
- R1 `declared_landing` ignores `start_page` (`capture_checks.py`) → `test_review_b1_a_recording_opened_on_a_start_page_declares_no_landing` fails (1 failed, 41 passed); restored.
- R5 workflow `session_start_refs` ignores `start_page` (`graph.py:1304`) → `test_57_18_b1_a_start_page_recording_counts_no_start_read` fails (1 failed, 123 passed); restored.
R2–R4 and R6–R8 were not re-run; I read the tests they target (below).

### Round-1 findings

- **B1 — fixed.** The start page now travels the whole way. `RecordingService.start` stores it on the request
  (`recording.py:267-268`; it is already exclusive with `from_state`, line 253); `_analyse` gives it to action-capture as
  `inputs.start_path` (`recording.py:676-677`, `request` is the dict from line 636). `opened_on_a_start_page(cap)`
  (`capture_checks.py:191-195`) feeds `declared_landing(..., start_page=)`, which returns None
  (`capture_checks.py:205`), and it is passed by every `check_proposals` caller: the finalizer
  (`capture_finalizer.py:237`) and both apply re-checks through `proposals._flow` (`proposals.py:657, 666, 706`).
  `git grep check_proposals(` finds no other caller. In the workflow, every caller of `session_start_refs` gets the
  flag: `unreached_state_problems` ← `flow_problems` ← `_check_segment_sync` (`graph.py:1671`) and
  `other_role_proposals` ← `_replay_sync` (`graph.py:1719-1720`). META `inputs_schema.start_path` = workflow.yaml
  (`validate_library` parity passed). The prompt line appears only with a start page (test). The stored landing and
  the Record-from-here `start_state` still count (test). The capture-8 test drives v_segment, the real finalizer,
  the apply refusal, the store and `_recheck`, and has a control without a start page that still declares the
  landing. With a start page the first state needs an action again, so the 0.7.0 rule is back. That is the
  conservative choice, also when the start page happens to be the landing. Backend fixtures gained only
  `request.start_path`, recorded by `test_every_phase_51_route_answers_without_a_secret` (L-011).
- **M1 — fixed.** `fixture_check.plan` builds its step through `planner._session_marks(..., first=True,
  handoff=False)` (`fixture_check.py:83-87`), which adds `landing` only when the role has one (`planner.py:610-620`). So
  the no-landing plan is unchanged (`step == {**plain, "landing": land}`). The test shows the generated spec carries
  the landing, a wrong landing reads `cause: prerequisite`, and the arrival is recorded as `…:0:landing`.
- **m1 — fixed.** `route_module_js` puts the landing `arrive` ahead of the first step when `steps[0].landing` is set
  (`routed.py:659-667`). `items.expected` holds every screen's fingerprint (`route_service.py:239`), so a landing on
  any screen resolves. A real node run of the module gives the check order `[summary, form]` and the error "officer
  did not land on summary:open after sign-in: …". A missing fingerprint raises `GeneratorError`, which `_launch`
  turns into a failed capture with the reason (L-107). As with the module's other intermediate checks, this one
  compares the screen fingerprint only, not the state's marks. apwt's `--expect` still checks the final screen.
  Acceptable.
- **m2 — kept, acceptable for SHIP.** The spec asks for `invalid_declaration`, and the failure needs a removed test
  user plus a later workspace commit. This is a spec question, not a code defect. Condition: the As built records it
  as an open question for genesis-spec, and it goes into the backlog with the round-1 fix option (a per-state warning,
  ignored by `landing_states`).
- **N1 — fixed.** `role_keys` (`flow_store.py:744`, the one caller `flow_index.py:100`).
- **N2 — fixed.** `start` reads the landing once (`recording.py:259`) and passes it to `_launch`, which compares
  `from_state == landing` (`recording.py:410`). `_landing` now runs for any `from_state`, not only `@start`. It never
  raises (it catches and logs), so this adds no new refusal. The test asserts `routes.reads == 1`.

### New findings

- m3 (minor) **A capture recorded with a start page before `688e980d` and applied after it still declares a
  landing.** What: such a capture's `request` has no `start_path`, because nothing stored it then. At Accept,
  `proposals._flow` therefore gives `start_page=False`, and `_resolve`'s re-check puts `landing` on the start page's
  state. The trace does carry `start_url` (e.g. `tests/fixtures/testexec/create-evaluation.trace.json`), but nothing
  reads it. This applies only to captures already finalized on a 57-18 pre-review build, such as the fleet's 57-12
  part 5 captures. Fix (either one): in the 57-12 part 6 checklist / As built, say to discard or re-record any pending
  start-page capture made before `688e980d`; or fall back to the trace's `start_url` when it differs from the QA site
  home. No code change is needed for SHIP.
- N3 (nit) `fixture_check.py:23` imports the private `planner._session_marks` from another module. It is the right
  reuse, the alternative being a second copy (L-109). A public alias would read better, but this is optional.

### As built must say (genesis-dev, before 57-12 part 6)

1. B1 changes D59 (1)'s rule. 57-01 line 262 still says "began right after sign-in (no `start_state`; not Record from
   here)". The As built must list "and no start page (`request.start_path`)" as a spec correction for genesis-docs or
   genesis-spec, together with action-capture 0.8.0's new optional `start_path` input.
2. m2 as an open spec question (above).
3. m3's handling of pending start-page captures.
4. The round-1 deviations 1–3 (the no-op route module for Record from a landing, the mid-route hand-off from the
   landing, the landing's lifecycle not in the route floor).

### Not checked

- Live: no fleet, no browser, no real `apwt record start --route` with the landing-checking module (57-12 part 6).
- The dev's R2–R4 and R6–R8 mutations (I re-ran R1 and R5).
- Captures already on the fleet stores (m3 is reasoned from code, not counted).

## Verdict (round 2): SHIP

B1 and M1 are fixed with tests that fail under mutation (R1 and R5 re-run). m1, N1 and N2 are fixed. Keeping m2 is
acceptable as a spec question. m3 and N3 need no code change. The SHIP holds on the As built recording items 1–4
above.
