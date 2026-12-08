# 57-16 — Fixes from live acceptance part 3: multi-start actions, the reuse state map, the replay spec

> **Status:** BUILT 2026-12-08 (§9), review SHIP at round 2. 57-12 part 4 confirmed P3-F1, D53 and D54's backend
> live; its findings (D54's UI path P4-F4, the pre-fill P4-m2) are fixed in **57-17**. SPEC-DRAFTED 2026-12-07 (D53, D54). Repos: genesis (`genesis/kb/flow_*.py`, `genesis/testexec/**`,
> `genesis/db/migrations/m0032_*`, `genesis/api/testing.py`, `genesis/api/testflow.py`, `web/src/features/testing/**`,
> `web/src/types/testing.ts`), genesis-workflows (`workflows/action-capture/**`, `skills/genesis-test-authoring/**`).
> playwright-appian is not touched. Parent: `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** (skills
> `genesis-backend-dev`, `genesis-db-migration`, `genesis-web-dev`, `genesis-workflow-authoring`) after 57-12 part 3
> (NEEDS_CHANGES), before the 57-12 part-4 re-run. Findings, cases and evidence: `reviews/57-12-review.md` "Part 3" and
> 57-12 §4. Each fix gets a regression test that fails on the old code, mutation-checked on a copy, never with git
> checkout (L-110).

## 1. Fixes

| # | Owner | Fix |
|---|---|---|
| P3-F1 | 57-15 F5 (genesis-workflows) | `workflows/action-capture/graph.py:638-639`: the start-route action line writes `as object); }});` (the second half is a plain string, not an f-string). Write `as object); });`. Test: §4. |
| P3-F3 | 57-05, 57-07, 57-08, 57-14, 57-15 F7 | **D53:** an action may start from several states; one transition per (action, start) pair; a reuse from a new state adds a start, never replaces one; m0032. §2. |
| P3-F2 | 57-07 (capture-apply resolutions) | **D54:** `reuse_instead` takes a state map, pre-filled by Genesis, chosen by the person. §3. |
| P3-m1 | 51-10/51-11 (recording start) | A test-user login that QA rejects answers 409 with the reason and the Testing → Setup link, not a bare 500. §5. |
| P3-Obs | 57-07 | After a race, the losing apply's 409 `stale_write` says another capture just changed the workspace and that applying again checks against what it stored (today the `matches_existing_screen` flag appears only on the next apply, with no word why). Message and test only. |

**Not in this sub-spec:** F10 (backlog §9, the user's later phase); story-verification acceptance (D49).

## 2. D53: an action may start from several states (P3-F3)

### 2.1 The contract and the reader

- `templates/lib/index.ts` `ActionMeta.from?: StateRef | StateRef[]`; `to?: StateRef` stays one. A list is non-empty,
  has no duplicates and may hold `@start`; `to` is never `@start` (as today). Both or neither (as today). tsc checks the
  type; a single string stays valid, so every existing file reads as before.
- `scan-refs.mjs` already reads array literals (`literal()`); confirm with a test, change nothing else there.
- `kb/flow_model._read_edge` (`:424-451`) reads a string or a list and yields **one `TransitionDecl` per start**. An
  empty list, a duplicate or a non-literal is an `invalid_declaration` issue, as today.

### 2.2 One transition key, one parser (L-109)

- Every action transition key names its pair: `action:<ACT-key>@<from_ref>`, for example
  `action:ACT-000002@evaluation-created:submitted` or `action:ACT-000002@@start`. Setup keys stay `setup:DS-…` (one
  `ends_at`, unchanged). Fixture result keys stay `fixture:<key>`.
- One Python home: `flow_model.transition_key(kind, item_key, from_ref=None)` and `parse_transition_key(key) -> (kind,
  item_key, from_ref | None)` (kind up to the first `:`, item key up to the first `@`; ACT keys never hold `@`). Every
  reader that splits a key today uses it, at least: `flow_store._element` and `_transition_rows`,
  `flow_views._transition_dto`, `planner.TransitionFact`, `routed.py:214` and `:573`, `recording.start_route`
  (`:600`), `graph_adapter.py`, `capture_apply.record_capture_evidence`, `capture_checks.reuse_edges_to_write`,
  `regression_packs.py`, `api/testflow.py` `run_steps`. List every consumer, writer and producer in As built, backend
  and web (L-094); a reader that keeps a hand-written `partition(":")` on a transition key is a review finding.
- Web: one TS helper (in `web/src/features/testing/flow/`) with the same rule, and a parity test that runs the backend's
  golden keys through both (L-011, L-109). `FlowTransition.id` = the pair key; `action_key` stays the bare `ACT-…`;
  `from` already exists. Labels show the action's name; when the action has several starts, the inspector, the
  route strip and the execution page also show the start state (`ExecutionPage.tsx:70-75` today strips only the kind,
  so it would show the `@…` suffix raw). Update `phase57-contract.ts`, the golden fixtures and the dev mocks.

### 2.3 The index, evidence and lifecycle

- **m0032** (`m0032_*`, Migration through the runner, DB → **v32**): rebuild `kb_test_transitions` without
  `action_id UNIQUE`, with `UNIQUE(action_id, from_ref)`; keep `setup_id UNIQUE`, the CHECK, the FKs and the three
  indexes. Follow L-102: `foreign_keys` off before an explicit `BEGIN` (the runner's mechanism), copy the rows **with
  their ids** so `kb_test_graph_evidence.transition_id` keeps pointing at them, then compare `foreign_key_check` rows
  on (table, rowid, parent) before and after.
- m0032 also rewrites stored keys to the pair form, unambiguously, because before m0032 every action has one
  transition row: `kb_regression_flows.steps_json` (each `action:K` → `action:K@<that row's from_ref>`) and
  `kb_test_results.transition_key` (history; rewritten so the overlay's run picker keeps matching old runs). A key
  whose action has no transition row is left as it is (a flow then reads broken, as today). `kb_test_graph_issues`
  is rebuilt by the next re-index; bump `FLOW_INDEX_VERSION` 1 → 2 so `ensure_current` re-indexes every app on first
  read. Old run folders' `plan.json` files keep their old keys (stored artifacts).
- `flow_store._replace_transitions` (`:266-310`) keys rows by (kind, item id, from_ref). Adding or removing a start
  must not reset the other pairs' evidence: reset a pair's arrivals and `last_verified_at` only when the action's
  body, its `to`, or that pair's own refs change. Compute the "body" from the action's text with the `from` literal
  blanked (one program function, tested); the whole-file `source_hash` join that L-103 readers use stays as it is and
  is rewritten in the same transaction. A start removed from the file deletes that pair's row and evidence in the same
  transaction (L-103).
- Evidence and lifecycle are per pair (the existing `transition_id UNIQUE` evidence row): a replay proves only the pair
  it ran from; `record_replay`, `set_provenance`, `evidence()` and `_proof` address a pair by its full key.
  Validation, reachability, `blocked_elements` and the issue keys use the pair key (the planner blocks on
  `("transition", t.key)`, `planner.py:182`, `:530`).

### 2.4 Capture and apply (reverses 57-15 F7's "replace")

- A capture proposal still carries one `from` (the state this recording used the action from).
- `capture_checks.reuse_edges_to_write` and `ProposalService._reuse_edges_as_updates`: a `reuse` whose action does not
  yet start from the proposal's `from`, with the same `to`, becomes an `update` that **adds** the start
  (`flow_model.add_action_from`, string-aware like 57-15's `set_action_edge` after review m3: a scalar becomes a
  two-item list, a list gains an item, the body is untouched). A pre-57 action with neither literal is written as
  today. The review and apply warnings say "adds the start state …", never "replaced"; the 57-15 M1 staleness guard
  still covers the converted update.
- A `reuse` whose `to` differs from the action's `to` is a blocking capture flag `reuse_to_differs` (new
  `CAPTURE_FLAG_KINDS` entry, web type and fixture): an action that ends in different places is two actions. Its one
  resolution, `as_new_action`, turns the proposal into a new action with the replayed code and the proposal's
  `from`/`to`. Test both.
- `capture_apply.rename_actions` (`:245-258`) and `flow_dependency_problems` (`:261-279`) handle a list `from`; setup
  proposals' `ends_at` are renamed too (today only `kind == "action"` is).
- `flow_model.rewrite_refs` (merge, split, rename) de-duplicates a `from` list it collapses (two starts merged into one
  state leave one item). A split moves the pairs whose start or end is the moved state, not every pair in the file.
- The inspector's Deprecate on a transition acts on the pair: on an action with several starts it removes that start
  (review and apply, as today's graph proposals); on the last start it does what it does today. The dev reads the
  current Deprecate path for transitions and records the result in As built.
- genesis-workflows action-capture: `action_flow_code_problems` (`graph.py:1235`) accepts a code `from` list that
  contains the proposal's `from` with the same `to`; `arrival_checks` and `other_role_proposals` keep using the
  proposal's own `from`. The genesis-test-authoring skill (`SKILL.md:244-255`) says an action may list several start
  states, that a reuse proposal names the one this recording used, and that Genesis adds it.

### 2.5 The planner, flows and runs

- `planner._Graph` already builds one edge per fact; `TransitionFact.item_key` comes from `parse_transition_key`.
  `propose_flow`, `step_alternatives`, `validate_flow`, `flow_routes` and `flow_coverage` work on pair keys; a stored
  flow step names the pair.
- `routed.py` and `recording.start_route` import the action by its bare key (the route module and `actionByKey` are
  unchanged); the generated spec's step labels name the action and, when it has several starts, the start state.
- 57-14's pack routes, the run steps API and the Flow map overlay read pair keys end to end.

## 3. D54: the reuse state map (P3-F2)

- **Detail.** `capture_checks` (`:285-289`) puts in the `matches_existing_screen` flag's `detail`: the stored
  screen's states (key, name, has assertions, `distinct_from`) and `state_map`, the program's suggestion for each of
  the capture's states on that screen. Order: the same assertions hash → that state; else a stored state with the
  same key; else, for a route-verified state, the stored screen's one route-verified state not told apart by
  `distinct_from`; else `null` (*new state*).
- **Resolution.** `reuse_instead` takes `{screen, states: {<capture state key>: <stored state key> | null}}`.
  `resolution_problems` (`proposals.py:89-104`) and `capture_apply._resolve_one` (`:135-140`) refuse (400, naming the
  states) a map that misses a capture state, names a stored state that does not exist on the target screen, or a
  target screen that is not stored. Two capture states may map to one stored state (marks combine by `_merge`'s rule,
  D3). An absent `states` is refused: nothing is released, so no older client needs a default (L-081 checked).
- **Apply.** `capture_apply._rekey` (`:125-129`) renames by the map instead of keeping the capture's state keys;
  `rename_actions`, `renamed_arrivals` and the setups' `ends_at` follow the same `renames`; a mapped state is removed
  from the proposal's `states`, so `screen_files` (`:314-317`) never adds it again; its marks go to the stored state's
  provenance (`record_capture_evidence`), and the stored state's name stays (a differing mark name is a review
  warning). A state left *new* is added as today and still needs an assertion or a `distinct_from` confirmation (the
  existing `indistinguishable_states` path, D5).
- **Web.** The *reuse instead* choice in `flow/CaptureDetails.tsx` (`:93-97`) shows one row per capture state with a
  Genesis `shared/ui` Select (ADR-093) pre-filled from `detail.state_map`; Accept stays off until every row has a
  choice. Types, `capture-flags.ts`, golden fixtures (L-011), jest-axe.
- **Test:** two captures of one list under different state keys (capture 11 `list-open`/`searched`, capture 12
  `open`/`filtered`, as `part3/a18-*.json`): after `reuse_instead` with the suggested map there is one screen with two
  states, no `unreachable_state` or `indistinguishable_states` issue, and `flows/propose` through the list answers a
  route. Mutation: the old `_rekey` → the test fails.

## 4. P3-F1: compile the replay spec

- A test that generates the replay spec with a start route holding an action and a setup (the existing `ROUTE`), and
  also with no route, and **parses it with TypeScript** (`ts.createSourceFile` syntactic diagnostics, through node from
  a real `node_modules`, as genesis's real-node tests do). The genesis-workflows CI image may lack node (L-112): if so,
  the test skips with a reason there, and a second, always-run Python check balances the spec's brackets outside
  strings and comments. As built says where each ran. Mutation: the old line 639 → both fail.
- Raise `ROUTE_WORKFLOW_VERSION` in genesis to the fixed action-capture version (§6): every Record from here whose
  route holds an action fails on 0.5.0, so Genesis must refuse it (L-053).

## 5. P3-m1: a rejected test-user login

- `RecordingService._launch` (`recording.py:316`) opens the session outside the `try/except ApwtError` that wraps
  `record_start_route`. Map `ApwtLoginFailed` (and the `MISSING_CREDENTIALS` `ApwtError`) at recording start to a
  `RecordingError` with problems, which `_call` already answers with 409: "QA refused <role>'s sign-in. Check the test
  user's credentials in Testing → Setup." with the Setup link. The capture still ends `failed` with the reason (L-107).
  Never put the username or password in the message (ADR-083). Test with the apwt client stubbed to raise; mutation:
  the old path → 500.

## 6. Rules and versions

- Schema: m0032 only (m0031 is frozen, D47), forward-only, through the runner; tested on **online-backup copies** of
  main (v31 → v32, with its real pack flows if any) and userb (v30 → v31 → v32), and on `~/.genesis-57-12b`'s store
  (v31, holds RP-000002 and part 3's flows) copied the same way (L-125). Row counts unchanged, `integrity_check` ok,
  every stored flow step in pair form.
- Fleet: no restart of main or userb (D38, D47). Main keeps running the 57-15 code until restarted; any later main
  restart migrates it to v32 (forward-only), so take an online backup of main at v31 first and say so in As built.
- Versions (unreleased; 57-13 releases them): action-capture 0.5.0 → **0.6.0** (P3-F1 and D53's code check),
  genesis-test-authoring 0.6.0 → **0.7.0** (D53 text), `skills-registry.json` and `SKILL.md` in step, `META.skills` /
  `workflow.yaml` current (ADR-094); genesis `ROUTE_WORKFLOW_VERSION` → 0.6.0. No apwt change.
- QA rules unchanged for the build (no live session; ADR-082, D48 for the re-run).

## 7. Gates

genesis full `pytest` (deselect `tests/test_config.py::test_server_readiness_probe`, the known Colima hang) + `ruff
check genesis`; web lint, typecheck, test, `npm run build`, then commit `web/static` separately and check it with `git
show --stat` after the build has exited (L-089); genesis-workflows `validate_library`, `validate_skills` (strict front
matter, L-115), `pytest workflows`, ruff. Report the baseline counts before any change (57-15 final: genesis 2787
passed / 4 skipped; web 103 files / 1385; workflows 734).

## 8. Re-run (57-12 part 4, with the user)

After genesis-review SHIPs this diff, on a store copy at :8792 (never :8790) with merge-assist-dev as QA on the copy
only (D48): **A4** both halves (the F5 replay from the start state with no heal, and the refusal on a wrong screen);
**A9** end to end (R1, R2 with the D52 checkbox, R3 reusing the Evaluations link from the officer's home: the review
says it adds a start and R1's transition stays; the cross-role pack run on one request; D50's verification by the
pack run; F9 at a real checkpoint; the read-only ride-along; pack B with the Cancel flow on its own request; a broken
transition Blocks only its flow); **P3-F2** (record a stored list again under different state keys and resolve with the
suggested map: no duplicate states, routes through it); **A6** (transition keys changed); **A5**'s overlay and run
picker over pair keys; **A21** (Home badge after the pack run); A12's width probe if time allows. Store: a fresh online
backup of main (D55; the kept `~/.genesis-57-12b` is gone).

## 9. As built

*genesis-dev, 2026-12-08. Review: SHIP (round 2); live acceptance (57-12 part 4) still open.*

**Bases.** genesis `3b75108b`, genesis-workflows `9704c89` (both clean at start). playwright-appian not touched.
Baseline before any change: genesis 2787 passed / 4 skipped (1 deselected, the Colima probe); web 103 files / 1385;
genesis-workflows `pytest workflows` 734 — the 57-15 final counts.

**Commits (local only; nothing pushed or tagged).**

| Repo | Commit | What |
|---|---|---|
| genesis | `4ea213c5` | P3-m1 |
| genesis | `0f2817db` | D53 (backend, m0032, web source, fixtures) |
| genesis | `f0ccf620` | P3-F1's `ROUTE_WORKFLOW_VERSION` → 0.6.0 |
| genesis | `f58ae0ad` | D54 and P3-Obs (one apply path, tested together; the message names both) |
| genesis | `6d18263b` | `web/static` alone (85 files, all under `web/static/`, checked with `git show --name-only`; a fresh rebuild afterwards left the tree clean, L-089) |
| genesis | `4bdd35de` | comments that name a transition key show the pair form |
| genesis | `20e54b13` | review round 1: M1, M2 tests; m1–m4 fixes; n1 |
| genesis | `5fda88b1` | `web/static` alone for round 1 (84 files; a fresh rebuild left the tree clean) |
| genesis-workflows | `bae15f9` | P3-F1, D53's code check, the skill text, versions |
| genesis-workflows | `f51c294` | P3-F1's always-run check split into its own test |

### Each fix, its test, its mutation

Every mutation ran on the working copy, restored from a `/tmp` copy, never with git checkout (L-110), with
`PYTHONDONTWRITEBYTECODE=1`.

- **P3-F1** (genesis-workflows `graph.py` `_route_lines`): `"as object); });"`.
  - `test_p3_f1_the_replay_spec_brackets_balance` always runs, with no node. It checks the brackets of the spec with
    the start route (the existing `ROUTE`: an action and a setup) and with no route, outside strings and comments.
  - `test_p3_f1_the_replay_spec_is_valid_typescript` parses both specs with `ts.createSourceFile` (syntactic
    diagnostics) through node and the workspace TypeScript from `real_node_modules()`. Without node it skips with
    a reason.
  - Where each ran: here (macOS, node 20, TypeScript 5.9.3) both passed. With `PATH=/usr/bin:/bin` (no node, as in
    the `python:3.13` CI image) the bracket test passed and the parse skipped. I did not run the CI image itself.
  - Mutation: the old line 639 → both fail.
  - genesis `ROUTE_WORKFLOW_VERSION` = (0, 6, 0). Start refuses 0.4.0 and 0.5.0 for Record from here and for
    other-role data (L-053). Mutation: the old 0.5.0 threshold → the `[0.5.0]` case fails.
- **P3-m1** (`recording.RecordingService._launch`): `open_session`'s `ApwtLoginFailed` becomes a `RecordingError`
  with problems (409): "QA refused <role>'s sign-in. Check the test user's credentials in Testing → Setup."
  - The web's existing `fixForProblem` turns "test user" into the Open Setup link, so no web change was needed.
  - No username or password goes in the text (ADR-083). The capture ends `failed` with the reason (L-107).
  - `ApwtLoginFailed` already covers `MISSING_CREDENTIALS` (`errors._BY_CODE`).
  - Test: `test_p3m1_a_rejected_test_user_login_is_409_and_fails_the_capture`. Mutation: the old path → the error
    escapes (500).
- **D53** (P3-F3). The rule: an action may start from several states, with one transition per (action, start).
  - Contract: `lib/index.ts` `ActionMeta.from?: StateRef | readonly StateRef[]`. The real tsc typechecks the
    two-item list in the capture tests.
  - The real scanner reads the array literal with no change to `scan-refs.mjs`. Its reading is recorded in
    `tests/fixtures/testexec/scan-recorded.json`, and `test_testexec_roles` re-scans every recorded text with the
    real scanner.
  - Reader: `_read_edge` yields one `TransitionDecl` per start, each with `body_hash` (`action_body_hash`: the file
    with its `from` literal blanked). An empty list, a duplicate or a non-ref is `invalid_declaration`
    (`test_d53_a_bad_from_list_is_an_invalid_declaration`).
  - Keys: `flow_model.transition_key` / `parse_transition_key`. Web twin: `flow/transition-key.ts`. Parity runs over
    `transition-keys.json`, written from the Python reading (`test_d53_the_transition_key_golden_file_…`;
    `transition-key.test.ts` and the contract registry's `transition-keys` check).
  - Store: rows are keyed (kind, item id, `from_ref`). A pair's arrivals and `last_verified_at` reset only on a
    `body_hash` or `to` change. A removed start deletes its row, and the evidence cascades, in the replace
    transaction (L-103).
  - Capture: a reuse from a new start becomes an update that adds the start (`add_action_from`); the review and
    apply say "adds the start state …". A reuse with another `to` raises the blocking `reuse_to_differs` flag, whose
    resolution `as_new_action` makes a new action from the replayed library text with the proposal's `from`/`to`.
  - Main test: `test_d53_a_second_capture_reusing_an_action_from_a_new_state_adds_a_start_and_keeps_the_first_pair`.
    Two mutations each make it fail: F7's "replace" (always `set_action_edge`), and the whole-file evidence reset
    (`source_hash` instead of `body_hash`, which leaves the first pair `accepted` instead of `verified`).
  - Also tested: `reuse_to_differs` + `as_new_action`; merge and split over pair keys
    (`test_d53_a_merge_renames_the_flow_steps_whose_start_it_merges`, `test_d53_a_split_moves_only_the_pairs_it_names`);
    planner pairs, labels and a blocked pair (`test_d53_each_start_…`, `test_d53_a_blocked_pair_blocks_only_itself`).
  - genesis-workflows: `action_flow_code_problems` accepts a code `from` list holding the proposal's `from` with the
    same `to` (`test_d53_a_code_from_list_that_holds_the_proposals_start_passes`). Mutation: the old tuple compare →
    the test fails.
  - Web: `ExecutionPage` (the route strip and "First not passed"), the split dialog and the graph-capture review
    show the item key, plus "from <start>" when one action has several pairs there, never a raw `@…` key.
    Mutations: the old raw key in `ExecutionPage` and the old `touches.join` in `CaptureDetails` each fail their
    test.
- **D54** (P3-F2).
  - `matches_existing_screen.detail` = `{screen, stored_states, state_map}` (`capture_checks.reuse_state_map`). The
    rule order is tested in `test_d54_the_suggested_state_map_follows_its_rule_order`.
  - `flow_model.assertions_hash` gives, from a proposal's check sources, the value the index stores. The D54 test
    compares it with a real index row.
  - `reuse_instead` requires `states`, with no default (L-081 checked: nothing released takes another form). A map
    that misses a state, names a state the target lacks, or names an unstored target is refused (400).
  - Apply: `_rekey` renames by the map and drops mapped states from the proposal. Their marks become the stored
    state's provenance; the stored name stays, and a differing name is an apply warning.
  - Test: `test_d54_reusing_a_list_recorded_under_other_state_keys_…`, built from `part3/a18-*.json`'s facts
    (`list-open`/`searched` against `open`/`filtered`). After the apply there is one screen with two states, no
    `unreachable_state` or `indistinguishable_states`, and `propose_flow` routes to the list. Mutation: the old
    `_rekey` → `CaptureFlagOpen` (states nothing tells apart remain), so the test fails.
  - `test_d54_a_state_left_new_…` checks that a state left new still raises `indistinguishable_states` (D5).
  - Web: one `shared/ui` Select per capture state (ADR-093), pre-filled from `state_map` (`reuseChoice`). Accept stays
    off until every row has a choice (`resolutionComplete`), and jest-axe passes. Mutation: `resolutionComplete` →
    true → two web tests fail.
  - L-011: `flag-matches-existing-screen.json` is recorded from a real `check_proposals` flag and checked against
    `ReuseStateDetail`/`StoredStateChoice`.
- **P3-Obs.** The race's 409 comes from the library item CAS inside `create_many`. A test reproduces it by having the
  "winner" save the item between the loser's read and its write.
  - The 409 keeps `{error, expected, actual}` and adds `message` ("Another capture just changed the workspace, so
    nothing was applied. Apply again: Genesis checks this capture against what that apply stored.").
  - `api/testing.stale_write` adds `message` only when the raiser set one, so every other stale write keeps the
    house shape (asserted).
  - The captures panel shows the message. Mutations (backend: no message; web: the fixed text) each fail their test.

### m0032 and the store copies

- m0032 is `m0032_action_starts`, DB v32. It rebuilds `kb_test_transitions` through the runner's
  `foreign_keys_off` (L-102) with `UNIQUE(action_id, from_ref)` and a nullable `body_hash`. It keeps `setup_id
  UNIQUE`, the CHECK, the FKs and the three `ix_*` indexes, copies rows with their ids, and carries the AUTOINCREMENT
  mark. It also rewrites `kb_regression_flows.steps_json` and `kb_test_results.transition_key` to the pair form. A
  key whose action has no row stays as it was. Old run folders' `plan.json` files are not touched.
- `tests/test_flow_migration_m0032.py` covers: a fresh DB reaches v32; two starts allowed, the same pair refused,
  setups keep one start; v31 → v32 keeps row ids, values and evidence, rewrites the keys and keeps the sequence mark;
  without `foreign_keys_off` the DROP would cascade into the evidence. The m0031 tests are scoped to
  `MIGRATIONS[:31]` (m0031 is frozen). The schema-version pins in 10 test files moved 31 → 32.
- Store copies (online backup from a `mode=ro` source, L-125; nothing written to a live store):
  - main (`~/.genesis/genesis.db`, v31) → v32: 75 tables, counts unchanged, integrity ok, no new FK violation, schema
    = a fresh store's.
  - userb (`~/.genesis-fleet/instances/userb/state/genesis.db`, v30) → v31 → v32: the same results.
  - Neither store has a transition, flow or result key yet (0 rows), so the key rewrite ran on real data only in the
    unit test.
  - **`~/.genesis-57-12b` does not exist on this machine** (a search of `~` found no copy), so the run on RP-000002
    and part 3's real flows is **not done**. It is the first thing to do on the part-4 copy:
    `GENESIS_M0032_REAL_COPY=<copy>/genesis.db pytest tests/test_flow_migration_m0032.py -s`.
  - **Closed by D55 (the user, 2026-12-08):** dropped; part 4 runs on a fresh backup of main at v32.
- Backup: main at v31 was online-backed-up to `~/Genesis/backups/phase57-16-pre-v32-20261208/genesis.db` (integrity
  ok, v31, 512 runs). Main and userb were not restarted. Main's next restart migrates it to v32 (forward-only), and
  that backup is the way back.

### The transition-key consumer list (§2.2, L-094)

The format is `action:<ACT>@<from_ref>` / `setup:<DS>` / `fixture:<key>`. A grep for `partition(":")` /
`split(":", 1)` on a transition key in `genesis/` finds none left; `routed.py:255` splits the generator's own
import-map keys, not transition keys.

- **Builders and parsers** (through `flow_model.transition_key` / `parse_transition_key`):
  - `flow_store`: `_element`, which addresses a pair by its key and `from_ref`; the replace's held-issue key; and
    `_transition_rows`, whose SQL builds the same key, pinned by the round-trip test.
  - `flow_views._transition_dto`.
  - `planner.TransitionFact.kind` / `item_key`.
  - `routed` (scenario spec generation and the Record-from-here route module).
  - `recording.start_route`.
  - `capture_apply`: `record_capture_evidence` (provenance and replay on the pair this capture ran) and the split
    in `graph_files`.
  - `capture_checks.action_starts`, used by `reuse_edges_to_write` and `reuse_to_differs`.
  - `proposals._pair_key_renames`, which renames flow steps after a merge or split.
  - Web: `flow/transition-key.ts`, used by `ExecutionPage`, `ProposalActions` (split) and `CaptureDetails`, and by
    `phase57-contract` (graph and state transitions; the golden keys).
- **Opaque consumers** (carry the key, never split it; checked to receive the pair form):
  - Graph validation issue keys: `flow_model.validate`, `blocked_elements`.
  - The planner's block checks `("transition", t.key)` at `:183` and `:531`, and the planner's routes, steps and
    alternatives.
  - `route_service.read_plan_graph`.
  - `graph_adapter.lifecycles` and the result rows' `transition_key`.
  - `kb_test_results` (written by the store).
  - `api/testflow.run_steps` (`transition_id`).
  - `regression_packs` steps (`_steps`, `rewrite_end_states`, and the new `rewrite_step_keys`).
  - `pack_service` (`validate_flow` over stored steps).
  - Graph-proposal `touches` and `move.transitions`.
  - Web: overlay maps (`derive.ts`, `overlay.ts`), `layout.ts`, `flow-logic.ts` (run steps ↔ flow steps), and
    `AddToRegressionDialog`/`PacksSection`/`PlanPanel`, which show the backend's `label`.
- **Writers of stored keys:** the store's replace, m0032, `graph_adapter.graph_rows` (results), `pack_service`
  `add_flow`/`update_flow` (flows from proposals), and `rewrite_step_keys`.
- **Fixtures:** 9 golden fixtures edited key-only (L-011: ids and timestamps untouched). `contract_fixtures.record`
  now also compares transition keys by value, because a shape-only match had hidden the drift. Mutation: one stale
  key in `flow-graph.json` fails the pin.
- **Not touched:** the phase-57 dev mockups use their own `Transition` model (ids like `t1`) and parse no API key.

### Gates (final)

| Gate | Result |
|---|---|
| genesis `pytest` (deselect `test_server_readiness_probe`) | **2812 passed, 5 skipped** after review round 1 (2809 before it; the new skip is the opt-in m0032 real-store test) |
| `ruff check genesis` | clean |
| web `eslint .` | 0 errors (20 warnings, all in files this change does not touch) |
| web `tsc --noEmit` | clean |
| web `vitest` | **104 files / 1393** after round 1 |
| `npm run build` + `web/static` | committed alone, verified |
| genesis-workflows `validate_library` | 19 passed |
| genesis-workflows `validate_skills` | 5 passed (strict front matter) |
| genesis-workflows `pytest workflows` | **737** |
| genesis-workflows ruff | `workflows/action-capture` clean; `ruff check .` reports 20 findings, the same 20 as at the base (`pyproject.toml`: pre-existing, CI runs no ruff here) |

### Decisions and deviations

1. **`FLOW_INDEX_VERSION` 2 → 3, not 1 → 2.** 57-07 had already set it to 2 (`1a588e03`), so the spec's "bump to 2"
   would have forced no re-index. The intent (re-index every app on first read after m0032) needs 3.
2. **Deprecate on a transition (§2.4).** There is no Deprecate path for a transition today. The inspector's
   Deprecate acts on a screen or a state (`ProposalActions`, `graph_proposal` `deprecate` takes `<screen>` or
   `<screen>:<state>`), and a transition goes away only when its file changes. So there is no current behaviour to
   keep "on the last start". I built none (out of scope). A per-pair Deprecate would be new UI and a new graph op
   for genesis-spec to decide.
3. **The inspector's transition rows are unchanged.** An "in" row already reads "ACT-… from <start>", and an "out"
   row starts at the inspected state, so two pairs of one action read apart without the helper.
4. **D54's route-verified rule.** "The stored screen's one route-verified state not told apart by `distinct_from`"
   is built as "exactly one route-verified stored state". Two route-verified states are always `distinct_from` each
   other, or D5 blocks them, so the two readings agree.
5. **D54 and P3-Obs share one commit.** Their hunks interleave in `proposals.py` and the capture tests.
6. **P3-Obs adds a key to `stale_write`.** `detail.message` is optional and set only by the capture apply. The house
   `{error, expected, actual}` stays for every caller (the existing `error-stale.json` fixture is unchanged).
7. **`as_new_action`'s new file.** It goes beside the old action as `<slug>-to-<to-state>.ts`, numbered if taken,
   with the library text's key literal replaced by `ACT-NEW` (51-07).

### Lesson candidates

- **A contract fixture pinned by shape alone drifts in its values** (an L-011 recurrence). D53 changed every action
  key, and every fixture pin still passed. `contract_fixtures.record` now compares transition keys by value. Other
  value-bearing contracts (ids the web parses) may want the same.
- **A version constant may already have moved.** The spec said `FLOW_INDEX_VERSION` 1 → 2, but it was already 2.
  Read a constant's history (`git log -L`) before bumping it.
- **A test with an always-run half and an optional half must be two tests.** One test that skips when the tool is
  missing reports "skipped" even though its always-run check passed (P3-F1, L-112).
- **Build a race repro around the real CAS.** A sequential second apply never reaches the losing CAS (it raises the
  flag instead). Injecting the winner's write between the loser's read and write showed which CAS fires.

### Code-map changes

- `kb/flow_model`: `transition_key`, `parse_transition_key`, `assertions_hash`, `action_body_hash`,
  `add_action_from`, `move_action_refs`; `TransitionDecl.body_hash`.
- `db/migrations/m0032_action_starts`.
- `testexec/capture_checks`: `needs_flow`, `action_starts`, `reuse_state_map`, the `reuse_to_differs` flag.
- `testexec/capture_apply`: `reuse_map_problems`, `_rekey(states=)`.
- `testexec/proposals`: `_reuses_as_new`, `_pair_key_renames`, `_mapped_name_warnings`, `STALE_APPLY_MESSAGE`.
- `kb/regression_packs.rewrite_step_keys`.
- `testexec/planner.transition_label`.
- `testexec/recording.LOGIN_REFUSED_MESSAGE`.
- Web: `flow/transition-key.ts`; `capture-flags.reuseChoice`; `logic.staleMessage`; `CaptureDetails` `StateMap`;
  the `ReuseStateDetail` and `StoredStateChoice` types.
- Fixtures: `transition-keys.json` and `flag-matches-existing-screen.json`.
- `CAPTURE_FLAG_KINDS.reuse_to_differs`.
- DB v32; `FLOW_INDEX_VERSION` 3.
- Versions (unreleased; 57-13 releases them): action-capture 0.6.0, genesis-test-authoring 0.7.0.

### Notes for the re-run (57-12 part 4)

- ~~Before anything else, run m0032 on the part-4 store copy.~~ Dropped by D55: the part-4 copy is a fresh backup of
  main, which holds no flows; flows are built on v32.
- Install action-capture 0.6.0 and genesis-test-authoring 0.7.0 on the copy. Record from here refuses 0.5.0.
- A9's R3: the review should say "adds the start state '@start'", and R1's pair should stay `verified`.
- P3-F2: choose *reuse instead* and check that the map rows are pre-filled.

### Review

**Round 1** (genesis-review, `reviews/57-16-review.md`): NEEDS_CHANGES, no blockers. Fixed in `20e54b13`, each with a
test that fails on a mutation of the fix:

- **M1** (a removed start's row and evidence had no test, L-103):
  `test_d53_review_m1_a_removed_start_takes_its_pair_and_evidence_and_leaves_the_other_pair`.
- **M2** (setups' `ends_at` rename untested): the D54 apply test now carries a setup ending on the capture's own
  state; its file and index row follow the map.
- **m1**: a carried pair (`body_hash` NULL) compares `source_hash`/`to`, so code changed before the first v32
  re-index resets it.
- **m2**: a split naming a key the index no longer holds is refused ("re-index and propose again") instead of
  committing nothing moved.
- **m3**: the reuse-instead rows come from the proposal's states, so a flag stored before D54 (no `state_map`) still
  keeps Accept off until each row is chosen.
- **m4**: "a new state" under a key the stored screen already has is refused, naming the key.
- **n1**: the `overlay.ts` comment shows the pair key.

The reviewer judged all seven decisions/deviations acceptable.

**Round 2:** **SHIP** (genesis-review, `reviews/57-16-review.md` "Round 2"). All seven round-1 findings are closed, and
the reviewer re-ran each guarding mutation. One new nit is left open:

- **n2** (open, non-blocking; for 57-13 or a follow-up): `reuse_map_problems`' m4 check looks only at live stored
  states. A capture state mapped to "a new state" under the key of a *deprecated* stored state is not refused; its
  marks attach to the deprecated state, and the index then raises `case_on_unusable_state`. Fix: check against every
  stored key and say the state is deprecated.

Live acceptance (57-12 part 4) is still open (L-111).

## Context manifest

```toml
areas    = ["browser-testing", "db"]
adrs     = ["ADR-050", "ADR-081", "ADR-082", "ADR-083", "ADR-093", "ADR-094"]
lessons  = ["L-011", "L-053", "L-081", "L-089", "L-091", "L-094", "L-102", "L-103", "L-107", "L-109", "L-110", "L-112", "L-115", "L-125"]
docs     = ["tracker:specs/phase-57-test-flow-model/reviews/57-12-review.md", "tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-05-flow-model-and-index.md", "tracker:specs/phase-57-test-flow-model/57-15-acceptance-fixes.md"]
code     = ["genesis/genesis/kb/flow_model.py", "genesis/genesis/kb/flow_store.py", "genesis/genesis/kb/regression_packs.py", "genesis/genesis/testexec/**", "genesis/genesis/db/migrations/**", "genesis/web/src/features/testing/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-05", "57-07", "57-08", "57-14", "57-15"]
```
