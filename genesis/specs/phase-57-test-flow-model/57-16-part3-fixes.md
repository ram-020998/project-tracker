# 57-16 — Fixes from live acceptance part 3: multi-start actions, the reuse state map, the replay spec

> **Status:** SPEC-DRAFTED 2026-12-07 (D53, D54). Repos: genesis (`genesis/kb/flow_*.py`, `genesis/testexec/**`,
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
picker over pair keys; **A21** (Home badge after the pack run); A12's width probe if time allows. Recommended copy: the
kept `~/.genesis-57-12b`, re-copied fresh from main if the user prefers; the kept copy proves m0032 on real pack flows.

## 9. As built

*(genesis-dev fills: bases, commits, each fix with its test and mutation result, m0032 and the store-copy checks, the
consumer list (§2.2), gates, decisions/deviations, lesson candidates, code-map changes, review, notes for the re-run.)*

## Context manifest

```toml
areas    = ["browser-testing", "db"]
adrs     = ["ADR-050", "ADR-081", "ADR-082", "ADR-083", "ADR-093", "ADR-094"]
lessons  = ["L-011", "L-053", "L-081", "L-089", "L-091", "L-094", "L-102", "L-103", "L-107", "L-109", "L-110", "L-112", "L-115", "L-125"]
docs     = ["tracker:specs/phase-57-test-flow-model/reviews/57-12-review.md", "tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-05-flow-model-and-index.md", "tracker:specs/phase-57-test-flow-model/57-15-acceptance-fixes.md"]
code     = ["genesis/genesis/kb/flow_model.py", "genesis/genesis/kb/flow_store.py", "genesis/genesis/kb/regression_packs.py", "genesis/genesis/testexec/**", "genesis/genesis/db/migrations/**", "genesis/web/src/features/testing/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-05", "57-07", "57-08", "57-14", "57-15"]
```
