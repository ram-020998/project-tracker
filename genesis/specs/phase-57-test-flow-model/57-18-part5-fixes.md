# 57-18 — Fixes from live acceptance part 5: the landing state, cross-recording links

> **Status:** BUILT 2026-12-10, review SHIP (round 2); live acceptance open (57-12 part 6). Spec drafted 2026-12-09
> (D59, D60). Repos: genesis (`genesis/kb/flow_*.py`, `genesis/testexec/**`,
> `genesis/db/migrations/m0033_*`, the workspace `lib/` templates, `web/src/features/testing/**`,
> `web/src/types/testing.ts`), genesis-workflows (`workflows/action-capture/**`, `skills/genesis-test-authoring/**`,
> `workflows/story-verification/**` only for `flow-graph.json`'s landing). playwright-appian is not touched. Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** (skills `genesis-backend-dev`, `genesis-db-migration`,
> `genesis-web-dev`, `genesis-workflow-authoring`) after 57-12 part 5 (NEEDS_CHANGES), **before 57-19**; 57-12 part 6
> runs after both. Findings and evidence: `reviews/57-12-review.md` "Part 5", 57-12 §4 "Part 5",
> `evidence/57-12/part5/`. The code study behind D59 (every START consumer, file:line) is summarised in §2's notes; the
> dev re-reads each place before changing it. Each fix gets a regression test that fails on the old code,
> mutation-checked on a copy, never with git checkout (L-110).

## 1. Fixes

| # | Owner | Fix |
|---|---|---|
| P5-F1 (blocker) | 57-05, 57-07, 57-08, 57-17 P4-F1 | **D59:** a role's landing state. §2. |
| P5-F2 | 57-17 D56 | **D60:** the review's link list holds every stored action's outputs in the application. §3. |
| P5-m1 | 57-17 As built | The As built line says `lib/index.ts` offers *Update testing runtime*; it is `tsconfig.json` (and the apwt version). Correct the line; 57-13 says the button must not be pressed on a workspace holding a proof apwt build (it would put the vendored 0.3.1 back, which Phase 57 refuses). |
| Nit | 57-17 P4-F3 | `recording.workspace_problem` (`recording.py:112-129`): make the docstring match the code (it typechecks the workspace folder), or typecheck the exported HEAD; say which. |
| Obs | action-capture | The D20A "default = the recorded value" check cost a re-run its first agent turn: say in the segment prompt that a proposal's input `default` is the recorded value, verbatim. |

## 2. D59: the landing state (P5-F1)

### 2.1 Contract, reader, index

- `templates/lib/index.ts` `ScreenState` gains `start_of?: readonly string[]` (role keys, sorted, no duplicates).
  `scan-refs.mjs` passes it (its state-key allowlist, `:185`); `flow_model`'s screen reader, `_STATE_LINE`,
  `_state_line`, `ScreenFile.parse`, `add_state`, `text()` and `screen_file_text` read and write it together, so a
  screen file round-trips (L-109). A role key that is not one of the application's test roles is an
  `invalid_declaration`; two states declaring the same role are a blocking `duplicate_landing` issue.
- **m0033** (additive, through the runner): `kb_test_states.start_of_json TEXT NOT NULL DEFAULT '[]'`;
  `flow_store._replace_states` and the readers carry it. It is not part of `decl_hash` (a landing change does not reset
  the state's arrivals). `FLOW_INDEX_VERSION` 4 → 5 (read its history first). Before writing m0033, check read-only that
  main and userb are below v33; test on online-backup copies of both (L-125).
- One helper, `flow_model.landing_states(view) -> {role: state_ref}`, is the only reader of the landing; everything
  below goes through it, and `graph.json` (`capture_checks.graph_snapshot`) and `flow-graph.json` carry its result as
  `start_states` (L-109).

### 2.2 Writing the landing at apply

- A recording began right after sign-in when its trace has no `start_state` (not Record from here). For such a
  recording, the state its start read is assigned to gets `start_of: [<the recording's role>]` at apply (program code).
  The dev confirms from the trace and the proposals how the start read maps to a proposed state (the `start` read
  pointer, the first screen proposal's state) and records it. If the role already has a different landing, the apply
  raises a blocking capture flag `landing_differs` (resolutions: *replace the landing*, *keep the stored landing* and
  treat this state as an ordinary state); a test for both.
- **`@start` stays canonical** for a session's start: a proposal whose `from` is its role's landing state (stored, or
  being declared by this capture) is written `from: '@start'`; `reuse_edges_to_write` / `action_starts` treat `'@start'`
  and the role's landing as one start, so no second D53 pair is added (both spellings, both directions, tested).

### 2.3 Reachability: one seed, every walk

At an instance start and after a hand-off, a role is at both `@start` and its landing state. Seed the landing beside
`@start` for its role in: `flow_model.reachable_by_role` (and so `validate`: `unreachable_state`, `handoff_no_entry`),
`capture_checks.unreachable_state_flags`, `capture_checks.other_role_only_states` (D50), the planner's sources and its
hand-off edge target (`planner.py:~244-253`, `:488`, `propose_flow` `starts0`, `flow_routes`), and in action-capture
`v_segment`'s `unreached_state_problems` (`graph.py:~1252-1279`, which also accepts the recording's own start state)
and `other_role_proposals` (`:679`), both from `graph.json`'s `start_states`. Mid-route, arriving on the landing state
is that state only (no `@start` action is offered there), as today. A test runs a real site-home recording's proposals
through `v_segment` and then Genesis's finalize and apply together (the shape of part 5's capture 8, both runs),
mutation-checked; and a regression test pins that with no `start_of` declared, every planned route, pack flow and
validation result is unchanged (the existing golden routes).

### 2.4 The landing check at every session start

- The first step of every session (instance start, and the first step after a hand-off), **whatever its kind**
  (transition, fixture or case), navigates to the site and, when the role has a landing state, waits for its
  fingerprint (`waitForScreen`, D27) before the step runs. A wrong landing Blocks the session (cause `prerequisite`,
  the reason naming the expected and the read screen); a pass records an arrival for the landing state (data key = the
  instance), so it verifies over runs (D21). Carried on the step's meta (e.g. `landing?: Checkpoint`), not as a new step
  kind: `ROUTE_STEP_KINDS`, result rows and the run-steps API keep their shapes; the step's result carries the landing
  outcome and arrival.
- This also fixes the latent gap the study found: a hand-off followed directly by a case step did not reload the site
  (`handoff` reached only the next transition step, `planner._plan_dict`, `pack_plan`). Test: officer → specialist →
  officer's case on My activities.
- A case bound to `@start` is checked against its role's landing when one exists; `verification_flow`'s "unchecked"
  wording follows.

### 2.5 Record from here, graph edits, the Flow map

- Record from here from a landing state (or `@start`) starts a plain recording with the expected-screen check (apwt
  `record_start` with `start_state`), never an empty route module; catch `GeneratorError` around
  `build_route_module` (`recording.py:~384`) so any other empty route fails the capture with its reason (L-107).
- Merge carries `start_of` to the merged-into state (union; a role then landing on two states is refused naming both);
  Split keeps it on the original; Deprecate of a landing state is allowed and raises a graph warning "<role> has no
  landing state; its routes start unchecked".
- Flow map, inspector and route strips show the landing ("start of officer") on the state; `@start` renders as today.
  Web types, fixtures and the contract check (L-011).

## 3. D60: link targets from the whole application (P5-F2)

- `capture_checks.input_links` (`:667-724`) adds, after the start route's and the same recording's earlier outputs,
  every output of the application's stored actions and setups (any role), each labelled by output, action and role.
  Order: producers that can precede this recording's start on some route (the planner's `step_gives` over the graph
  from every role's start), then the rest under "other outputs in this application". Dedupe by output name with the
  producers listed. `InputLinks.tsx` shows the two groups (shared `Select`, ADR-093). Proposed links stay as D56
  (value matches only); these are options for the person.
- Choosing one writes `from: '<output>'` as D56; D57 then puts the producer before the linked step or answers "no
  route" naming it.
- Test: the R1 → R2 shape (the officer's *assign task* outputs `taskName`; the specialist's recording searches by a task
  name) — the review offers `taskName` from the officer's action, the link is written, and a pack flow officer →
  specialist plans the assign before the search and feeds the value across the hand-off; mutation: the old option list
  → the option is missing.

## 4. Rules and versions

- Schema: m0033 (§2.1) only. Fleet: no restart of main or userb (D38, D47). Never :8790.
- Versions (unreleased; 57-13 releases them): action-capture 0.7.0 → **0.8.0** (`start_states`, the start-state rule,
  the prompt), genesis-test-authoring 0.8.0 → **0.9.0** (the landing, the link list), story-verification's
  `flow-graph.json` reader if it changes (bump its patch and say so), `skills-registry.json` / `SKILL.md` /
  `META.skills` / `workflow.yaml` in step (ADR-094). Genesis's minimum action-capture → 0.8.0 (L-053).
- Backlog: §17, one action whose branches differ by value (D61's option a).

## 5. Gates

genesis full `pytest` (deselect `tests/test_config.py::test_server_readiness_probe`) + `ruff check genesis`; web lint,
typecheck, test, `npm run build`, then commit `web/static` separately and check it after the build has exited (L-089);
genesis-workflows `validate_library`, `validate_skills` (L-115), `pytest workflows`. Report the baseline counts first
(57-17 final: genesis 2847 passed / 5 skipped; web 105 files / 1405; workflows 743).

## 6. Next

57-19 builds on this diff; 57-12 part 6 runs after genesis-review SHIPs both (57-19 §8).

## 7. As built

*genesis-dev, 2026-12-09/10 (two sessions; the first ran out of context before committing). Review: **SHIP** (round
2, `reviews/57-18-review.md`). No live check in this sub-spec; 57-12 part 6 owns it.*

**Bases.** genesis `77a7ae4e`, genesis-workflows `6600998`. playwright-appian not touched. Baseline before any change
(57-17 final): genesis 2847 passed / 5 skipped (the readiness probe deselected); web 105 files / 1405; workflows 743.

**Commits (local only; nothing pushed or tagged).**

| Repo | Commit | What |
|---|---|---|
| genesis | `7bffa36c` | D59, D60, the nit, the 0.8.0 minimum: source, tests, fixtures |
| genesis | `edeb30a6` | `web/static` alone (86 files, all under `web/static/`, `git show --stat`; a fresh rebuild afterwards left `git status --short --untracked-files=all` empty, L-089) |
| genesis | `688e980d` | review round 1: B1, M1, m1, N1, N2 (web change type-only: a rebuild left the tree clean, so `edeb30a6` stays the bundle) |
| genesis-workflows | `9c688d0` | action-capture 0.8.0, genesis-test-authoring 0.9.0, registries in step (ADR-094) |
| genesis-workflows | `a6e85d7` | review B1: the optional `start_path` input |

### §2.2 settled: how the start read maps to a proposed state

From capture 8's trace and both runs' proposals (`tests/fixtures/testexec/capture8/`, scrubbed: no host, URL, typed
PIID or test-user name). The v2 trace's first read has the pointer `start`; the segment agent puts the site home's
screen proposal on it (`landmark: "start"`). **The rule** (`capture_checks.start_read_state`, copied into
action-capture as `start_read_state`, parity test `test_d59_the_workflow_copy_of_the_start_read_rule_agrees_with_genesis`):
the first screen proposal whose `landmark` is `start`; on it, the state holding a mark made before the first action
(`after_action < 0`), else its one state without a mark, else its only state, else none; a state mapped onto a stored
one (*reuse instead*, D54) counts under its stored key. Capture 8 run 1 → `my-activities:home`, run 2 →
`my-activities:open` (no marks on the home; one state each). **When a recording declares it**
(`declared_landing`): a v2 trace with no `start_state` (not Record from here), **no start page** (review B1, below),
and no `keep_landing` choice.

### Each fix, its test, its mutation

Every mutation ran on the working copy through `/tmp/57-18/mutate.py` (backs the file up, one replacement, runs the
tests, restores from the backup and checks the sha256; refuses while a backup exists; never git checkout, L-110),
with `PYTHONDONTWRITEBYTECODE=1` and `__pycache__` deleted, one per message.

- **P5-F1 / D59, the landing state.**
  - *Contract and reader.* `StateDecl.start_of`, `GraphState.start_of` + `usable`; `_start_of_problem` (a sorted,
    once-each list of role keys; one not in `kb_test_users` is an `invalid_declaration`); `landing_states(view)` the
    one reader; issues `duplicate_landing` (blocking, on each state) and `no_landing_state` (warning); `_STATE_LINE`,
    `_state_line`, `ScreenFile.parse/add_state/set_start_of/text`, `screen_file_text`; `templates/lib/index.ts`
    `ScreenState.start_of`, `scan-refs.mjs` allowlist. Tests: `test_d59_a_screen_file_round_trips_start_of`,
    `test_d59_the_reader_checks_start_of[…]`, `test_d59_two_landings_for_one_role_block_both_and_a_deprecated_landing_warns`.
  - *m0033 + store.* `kb_test_states.start_of_json TEXT NOT NULL DEFAULT '[]'` (guarded `ADD COLUMN`, no rebuild),
    outside `decl_hash`; `FlowIndexStore.landings`, `role_keys`; `FLOW_INDEX_VERSION` 5. Tests:
    `test_d59_m0033_adds_the_column_keeps_every_state_and_is_idempotent`,
    `test_d59_the_store_keeps_start_of_outside_the_declaration_so_a_landing_change_keeps_the_arrivals`; the v32 → v33
    pins across the store tests; the m0032 tests pinned to `MIGRATIONS[:32]`.
  - *Reachability, one seed.* `reachable_by_role`, `unreachable_state_flags(landings=capture_landings(…))`,
    `other_role_only_states(…, landings)`, the planner's `_Graph` (at `@start` a role also takes its landing's
    out-transitions; mid-route the landing offers only its own), action-capture `unreached_state_problems` and
    `other_role_proposals` (from `graph.json` `start_states` + the start read, `session_start_refs`).
  - *The real recording test (the user's rule).* `test_d59_capture_8_passes_v_segment_on_both_runs[…]` (the real
    `v_segment` of action-capture 0.8.0 loaded standalone) and
    `test_d59_capture_8_finalizes_applies_and_plans_from_the_landing[run1|run2|run1 first pass]` (Genesis's real
    `CaptureFinalizer`, apply, index and planner: no `state_unreachable`, `start_of` written, P1 `from: '@start'`, no
    blocking issue, every state routed from the officer's start with the landing checked first).
  - *No landing declared, nothing changes (the user's rule).*
    `test_with_no_landing_declared_every_route_flow_and_validation_is_as_at_the_base` against
    `tests/fixtures/testexec/no-landing-golden.json`, recorded at the base before any change (plans, flow proposals,
    validation and pack plans of the existing planner graphs).
  - *Apply.* `check_proposals(role=)` puts `landing: {role, state, replaces}` on the start screen proposal or the
    blocking `landing_differs` flag (`replace_landing` / `keep_landing`); `screen_files` writes `start_of` and strips
    a replaced landing; `normalized_starts` writes a start at the landing as `'@start'` (a reuse keeps its stored
    spelling); `same_start` in `reuse_edges_to_write`. Merge unions `start_of` and refuses a role landing twice; Split
    keeps it; Deprecate warns. Tests: `test_d59_a_different_landing_is_a_flag_and_replace_moves_the_role`,
    `test_d59_keep_the_stored_landing_and_the_state_is_an_ordinary_one`, `test_d59_one_start_two_spellings_both_directions`,
    `test_d59_merge_carries_start_of_and_refuses_a_role_landing_twice`.
  - *§2.4, the landing check at every session start.* `planner._session_marks` (first step of every session, any
    kind: `landing`; a case step after a hand-off: `handoff`, the latent gap); `routed.RouteRun.landing` (a wrong
    landing → `WrongLanding` → Blocked, cause `prerequisite`, naming the expected and the read screen); the arrival in
    `graph_adapter.record_evidence` (`…:landing`); `verification_flow.check_bindings` checks a `@start` case against
    its role's landing. Tests: `test_d59_a_route_leaves_from_the_landing_and_its_first_step_checks_it`,
    `test_d59_a_case_on_the_landing_is_checked_at_the_session_start_and_one_at_start_too`,
    `test_d59_mid_route_the_landing_is_that_state_only`,
    `test_d59_officer_specialist_officer_case_on_my_activities_reloads_and_checks_the_landing`,
    `test_d59_a_hand_off_straight_to_a_case_carries_handoff_and_the_landing`,
    `test_d59_a_wrong_landing_blocks_the_session_naming_both_screens_and_a_pass_is_an_arrival` (a real node run of
    `_routed.ts`), `test_d59_the_generated_spec_puts_the_landing_checkpoint_on_a_sessions_first_step`,
    `test_d59_the_landing_arrival_is_recorded_for_the_landing_state`,
    `test_d59_a_start_case_is_checked_against_its_roles_landing_and_unchecked_without_one`; the routed golden
    `tests/fixtures/testexec/routed/_routed.ts` rewritten.
  - *§2.5.* Record from here from `@start` = from the landing, or a plain recording when there is none; from a landing,
    `route_service.build_landing_module` (deviation 1); `GeneratorError` caught (L-107); `api/testing.py` accepts
    `from_state='@start'`. Test `test_d59_record_from_a_landing_or_start_is_a_plain_recording_with_the_screen_check`.
    Flow map: `flow_views` `start_of` on graph, screen and inspector states; `LandingBadge` ("Start of officer") on the
    canvas and in the inspector; `RouteStrip` "lands on <state>". Test
    `test_d59_the_flow_map_inspector_and_snapshots_show_the_landing`.
  - *Mutations.* G1 no landing seed in `reachable_by_role` → 8 fail; G2 `start_of` dropped from the scan-refs
    allowlist → 7; G3 `normalized_starts` off → 4; G4a `_session_marks` off → 7; G4b the case hand-off mark off → 1;
    G5 the planner's `@start` alias off → 4; G6 the `WrongLanding` branch off → 2 (incl. the routed golden); G9
    `unreachable_state_flags` without the capture's own landing → 7 (P5-F1 back); G10 no `landing_differs` → 2; G11
    Record from a landing builds the empty route again → 1; W1 the workflow's `session_start_refs` without the start
    read → 2 workflow tests and Genesis's capture-8 `v_segment` test; W2 the replay call site without role/trace → 1;
    W3 `other_role_proposals` back to `{START_REF}` → 2; W4 `start_states` ignored → 3.
- **P5-F2 / D60, link targets from the whole application.** `capture_checks.input_links(library_outputs=)` (options
  with `producers` and `group` in `LINK_GROUPS` = earlier / other, deduped by name);
  `CaptureFinalizer._library_outputs` (every stored, not retired action and setup output, `precedes` from the new
  `planner.reachable_producers`); `shared/ui/select.tsx` option `group` (menu: `DropdownMenu.Group` + `Label`;
  searchable: `role="group"` lists; both jest-axe clean); `InputLinks.tsx` two groups, searchable above 10 options
  (`LINK_GROUP_LABEL`, `optionLabel` in `input-links.ts`). Tests:
  `test_d60_a_second_roles_lookup_links_to_the_first_roles_output_and_the_flow_feeds_it_across_the_hand_off` (the
  R1 → R2 shape on capture 8: the officer's *Fill evaluation details* output offered in `earlier`, the link written,
  a flow officer → specialist plans the fill before the search across the hand-off),
  `test_d60_the_link_list_holds_every_stored_output_grouped_and_deduped`, `test_d59_reachable_producers_names_what_can_run_before_a_start`;
  web `select.test.tsx` (groups, both variants, keys across groups), `input-links.test.tsx` (two groups from the
  real `capture-input-links-d60.json`, every producer named, a pre-57-18 option, searchable above 10). Mutations: G7 no
  `library_outputs` → 1; G8 `precedes` always false → 1; WEB1 Select groups flattened → 3; WEB2 InputLinks passes no
  group → 1; WEB3 never searchable → 1.
- **Web for D59.** Tests: `FlowCanvas.test.tsx` (the card's name and badge), `actions.test.tsx` (the inspector from the
  real `flow-state-landing.json`), `route-strip.test.tsx` (from the real `scenario-plan-landing.json`: a case step and
  a transition each first in their session), `capture.test.tsx` (`landing_differs` through `CapturesPanel`, the body
  sent = the body the backend apply test applies; every backend flag kind has a label). Mutations WEB4 `planSteps`
  drops the landing → 1; WEB5 no `LandingBadge` → 2; WEB6 no `landing_differs` label → 2; WEB7 RouteStrip never
  marks → 1.
- **P5-m1.** 57-17 As built corrected in two places (*Update testing runtime* comes from the template `tsconfig.json`
  or the apwt version; `lib/` reaches a workspace through `sync_lib`); 57-13 §2 already carried the proof-build
  warning and now says the minimum action-capture is 0.8.0.
- **Nit.** `recording.workspace_problem`: the docstring now says it typechecks the workspace folder (the code is
  unchanged; it differs from the exported HEAD only by an uncommitted change, which Genesis never leaves).
- **Obs.** The segment prompt and SKILL.md say a contract input's `default` is the recorded value **verbatim**. Test
  `test_57_18_the_segment_prompt_and_skill_say_the_landing_and_verbatim_defaults`.
- **Versions.** action-capture 0.8.0 (META, `workflow.yaml`, `registry.json`), genesis-test-authoring 0.9.0
  (`SKILL.md`, `skills-registry.json`), `META.skills` unchanged; Genesis `CAPTURE_WORKFLOW_VERSION` 0.8.0 with
  `OLD_CAPTURE_WORKFLOW` naming why. Test `test_57_18_versions_are_in_step`. story-verification: its `graph.py` only
  names `flow-graph.json` in a prompt, so it is unchanged and not bumped; the file gains `start_states`
  (`test_story_verification.py` pins the key set).

### Review round 1 fixes (`688e980d`, `a6e85d7`)

- **B1** (a start-page recording declared a wrong landing). `RecordingService.start` keeps `request.start_path`;
  `_analyse` passes it as action-capture's optional `start_path` input; `capture_checks.opened_on_a_start_page`;
  `declared_landing`/`check_proposals(start_page=)` in the finalizer and both apply re-checks (`proposals._flow`).
  Workflow: `session_start_refs(start_page=)` counts no start read, passed through `unreached_state_problems`,
  `flow_problems`, `other_role_proposals`, `_check_segment_sync`, `_replay_sync`; a prompt line for a start page.
  Tests: `test_review_b1_a_recording_opened_on_a_start_page_declares_no_landing` (capture 8 with a start page; a
  control without one), `test_57_18_review_b1_*` (recording), `test_57_18_b1_*` (workflow, 3); `test_testing_api.py`
  and `recording.json`, `capture.json`, `captures.json` gained only `request.start_path` (L-011). Mutations R1–R5 → 1
  each.
- **M1** (the fixture check skipped the landing). `fixture_check.plan` builds its step through
  `planner._session_marks(first=True)`. Test `test_57_18_review_m1_the_check_starts_by_checking_the_roles_landing`
  (a wrong landing reads `prerequisite`, never blames the fixture, and records the landing arrival). R6 → 1.
- **m1.** `routed.route_module_js` checks the landing before its first step. Test
  `test_review_m1_record_from_here_checks_the_landing_before_its_route` (a real node run). R7 → 1.
- **N1** `test_roles` → `role_keys`. **N2** the landing is read once per Record from here (test asserts one read; R8 →
  1).

### Store-copy checks (m0033, L-125)

Read-only first: main `~/.genesis/genesis.db` v31, userb `~/.genesis-fleet/instances/userb/state/genesis.db` v30.
`/tmp/57-18/store_copy_check.py` opened each live file `?mode=ro`, copied it with SQLite's online backup into
`/tmp/57-18/store/` and migrated only the copy (report `/tmp/57-18/store/report.json`): main v31 → v33 (applied 32,
33), userb v30 → v33 (31, 32, 33); `integrity_check` ok and `foreign_key_check` empty before and after; row counts
unchanged except `schema_migrations` (and userb's new m0031 tables at 0); a second migrate applies nothing; the column
is `TEXT NOT NULL DEFAULT '[]'`. Both stores hold 0 `kb_test_states` rows, so the default on existing rows is proven
by the unit test only. The live files were not touched.

### The START consumer list as changed (L-094)

`flow_model` (`reachable_by_role`, `validate` via `_landing_issues`), `capture_checks` (`unreachable_state_flags`,
`other_role_only_states`, `reuse_edges_to_write`/`same_start`, `graph_snapshot` `start_states`, `declared_landing`),
the planner (`_Graph`, `targets`, `_plan_dict`/`_session_marks`, `validate_flow`, `step_alternatives`, `flow_routes`,
`pack_plan`, `reachable_producers`), `route_service.route_to` and `read_plan_graph`, `fixture_check.plan` (M1),
`routed.route_module_js` (m1), `recording` (`start`, `_landing`, `other_role_states`), `proposals.normalized_starts`,
`verification_flow` (`flow-graph.json` `start_states`, `check_bindings`), `flow_views`, `routed`/`graph_adapter`,
action-capture (`unreached_state_problems`, `other_role_proposals`, `session_start_refs`). The producers of "began
right after sign-in": no `start_state` and no `start_path` (B1).

### Gates (final)

| Gate | Result |
|---|---|
| genesis `pytest -q` (deselect `tests/test_config.py::test_server_readiness_probe`) | 2892 passed, 5 skipped |
| genesis `ruff check genesis` | clean |
| web `eslint .` | 0 errors, 20 warnings (the pre-existing 20; one new warning in `InputLinks.tsx` fixed by moving its constants to `input-links.ts`) |
| web `tsc --noEmit` | clean |
| web `vitest run` | 106 files, 1422 passed |
| web `npm run build` + `web/static` | `edeb30a6`; rebuilt after `7bffa36c` and after `688e980d`, tree clean each time |
| genesis-workflows `validate_library` / `validate_skills` | 19 workflows / 5 skills passed |
| genesis-workflows `pytest workflows` | 754 passed |

The 88 "no recorded scan for …" warnings in `tests/test_testing_api.py` are the same count at the base (a worktree
of `77a7ae4e` with `-rP`): not this change.

### Decisions and deviations

1. **Record from a landing passes a route module that does nothing** (`build_landing_module`, with the landing's
   `expect.json`), not "a plain recording". apwt accepts `--start-state`/`--expect` only with `--route`, so this is
   how apwt still checks the screen before it records; changing apwt was out of scope. A deviation from §2.5's words
   "never an empty route module" (the intent holds: no route is built from no steps). Review: acceptable.
2. **Known limit, regression-flow proposals:** a hand-off from the landing reached mid-route is still allowed. The
   empty-session rule holds because the landing is an alias at `@start`, not a separate node (mid-route it is its own
   `(state, role)` node with a step behind it). Review: acceptable.
3. **Floor unchanged:** the landing's lifecycle is not part of the route floor (the landing check runs every session
   and records an arrival). Review: acceptable.
4. **Messages unchanged:** the `state_unreachable` wording is as before.
5. **story-verification not bumped:** its `flow-graph.json` reader is unchanged.
6. **B1 changes D59 (1)'s rule (spec correction for genesis-spec / genesis-docs).** 57-01 line 262 says the landing is
   written for a recording that "began right after sign-in (no `start_state`; not Record from here)"; as built it is
   also **no start page** (`request.start_path`). A start-page recording falls back to the 0.7.0 rule (its first
   state needs an action), also when the start page happens to be the landing. action-capture 0.8.0 gains the optional
   `start_path` input.
7. **m2 kept as the spec asks (open question for genesis-spec, to the backlog).** A `start_of` naming a role that is
   not one of the application's test users is an `invalid_declaration`, which leaves the whole screen file out of the
   index; the roles are read at re-index time while the index's freshness key is HEAD + `FLOW_INDEX_VERSION`, so
   removing a test user shows up at the next unrelated commit. The option the review named: a per-state warning, with
   the unknown role ignored by `landing_states` (it already filters by `view.roles`).
8. **m3, pending start-page captures from before `688e980d`:** their request has no `start_path`, so Accept would
   still declare a landing on the start page's state. No code fallback (the trace's `start_url` is not read). For
   57-12 part 6: discard or re-record any start-page capture made on a 57-18 pre-review build before accepting it.
9. **N3 left:** `fixture_check` imports `planner._session_marks` (the reuse is right; a public alias is optional).

### Lesson candidates

1. **A proxy for "where the session began" must list every way a recording can begin.** "No `start_state`" meant
   "began at sign-in" only until the start page was remembered (B1). When a rule keys on the absence of a field, list
   every producer of that absence (L-094's producers).
2. **A hand-built plan is a second planner.** The fixture check built its one step by hand and missed the session
   mark the planner adds (M1); route any step a run will execute through the planner's own helper.
3. **Never let one replacement remove the line you are not changing.** A `str_replace` whose old text included the
   next line (`record("recording", rec)`) dropped the fixture check silently; it was caught only because the
   assertion line was re-read. Keep the old text to the lines that change.
4. **Batching an edit with the run that uses it (L-089) happened twice in this session** (a test edit with its
   fixture-recording run, a contract-check edit with a grep); both outcomes were re-run alone and correct.

### Code-map changes

- genesis `kb/flow_model.py`: `StateDecl.start_of`, `GraphState.start_of`/`usable`, `landing_states`,
  `_start_of_problem`, `_landing_issues`, issue kinds `duplicate_landing`/`no_landing_state`, `ScreenFile.set_start_of`,
  `model_from_scan(roles=)`. `kb/flow_store.py`: `start_of_json`, `landings`, `role_keys`. `db/migrations/m0033_landing_states.py`.
  `testexec/flow_index.py`: `FLOW_INDEX_VERSION` 5, roles to the reader. `kb/flow_views.py`: `start_of` on states.
  `kb/testexec_store.py`: `CAPTURE_FLAG_KINDS.landing_differs`.
- genesis `testexec/capture_checks.py`: `stored_graph_states`, `stored_landings`, `capture_landings`,
  `start_read_state`, `declared_landing(start_page=)`, `opened_on_a_start_page`, `same_start`, `LINK_GROUPS`,
  `graph_snapshot` `start_states`, `input_links(library_outputs=)`, `check_proposals(role=, start_page=)`.
  `testexec/capture_apply.py`: `start_of` in `screen_files` and Merge. `testexec/proposals.py`: `normalized_starts`,
  `_flow` `role`/`start_page`. `testexec/capture_finalizer.py`: `_library_outputs`.
- genesis `testexec/planner.py`: `PlanGraph.landings`, `landing_of`, `session_starts`, `_session_marks`,
  `reachable_producers`. `testexec/route_service.py`: `build_landing_module`. `testexec/routed.py`: `meta.landing`,
  `RouteRun.landing`, `WrongLanding`, `route_module_js`'s landing check. `testexec/graph_adapter.py`: the landing
  arrival. `testexec/fixture_check.py`: the plan through `_session_marks`. `testexec/recording.py`: `_landing`,
  `start_path` on the request and the input, `CAPTURE_WORKFLOW_VERSION` 0.8.0. `testexec/verification_flow.py`:
  `start_states`, the `@start` case check. `templates/lib/index.ts` `ScreenState.start_of`; `scan-refs.mjs`.
- genesis web: `shared/ui/select.tsx` option `group`; `flow/badges.tsx` `LandingBadge`; `flow/meta.ts` `landingWords`
  and issue labels; `flow/RouteStrip.tsx` `landing`; `flow/flow-logic.ts` `planSteps` landing; `flow/InputLinks.tsx`
  groups; `flow/input-links.ts` `LINK_GROUP_LABEL`, `optionLabel`; `flow/capture-flags.ts` labels; types
  `start_of`, `landing`, `InputLinkOption`, `LINK_GROUPS`, `CaptureRequest.start_path`.
- genesis-workflows `action-capture/graph.py` 0.8.0: `start_read_state`, `session_start_refs`, the `start_path`
  input, `_start_page_prompt_lines`, `unreached_state_problems`/`flow_problems`/`other_role_proposals` take role and
  start page. `skills/genesis-test-authoring/SKILL.md` 0.9.0.

### Review

Round 1 (`reviews/57-18-review.md`): NEEDS_CHANGES (B1 blocker, M1 major, m1, m2, N1, N2); the four deviations judged
acceptable. Round 2: **SHIP** (the reviewer re-ran R1 and R5; full genesis suite 2892 / 5, web 106 / 1422, workflows
754, validate 19 / 5), holding on the As built recording decision 6 (D59 wording), 7 (m2), 8 (m3) and deviations 1–3.
New in round 2: m3 (recorded as decision 8) and N3 (decision 9).

### Notes for 57-12 part 6

- After the release (57-13): action-capture 0.8.0 and genesis-test-authoring 0.9.0 installed; the index re-indexes
  (`FLOW_INDEX_VERSION` 5); DB → v33 (back up first).
- Discard or re-record any start-page capture made on a 57-18 pre-review build before accepting it (decision 8).
- Check live: a site-home first recording applies with `start_of` written; Record from the landing (the no-op module
  with apwt's screen check); a pack run's first step of each session checks the landing (and a moved landing Blocks
  naming both screens); the D60 groups in the capture review in both themes (jsdom only so far).

## Context manifest

```toml
areas    = ["browser-testing", "db"]
adrs     = ["ADR-081", "ADR-082", "ADR-083", "ADR-093", "ADR-094"]
lessons  = ["L-011", "L-053", "L-089", "L-094", "L-102", "L-107", "L-109", "L-110", "L-115", "L-117", "L-125"]
docs     = ["tracker:specs/phase-57-test-flow-model/reviews/57-12-review.md", "tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-17-part4-fixes.md", "tracker:specs/phase-57-test-flow-model/57-05-flow-model-and-index.md"]
code     = ["genesis/genesis/kb/flow_model.py", "genesis/genesis/kb/flow_store.py", "genesis/genesis/testexec/**", "genesis/genesis/db/migrations/**", "genesis/web/src/features/testing/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-05", "57-07", "57-08", "57-14", "57-17"]
```
