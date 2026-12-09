# 57-18 — Fixes from live acceptance part 5: the landing state, cross-recording links

> **Status:** SPEC-DRAFTED 2026-12-09 (D59, D60). Repos: genesis (`genesis/kb/flow_*.py`, `genesis/testexec/**`,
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

*(genesis-dev fills: bases, commits, each fix with its test and mutation result, how the start read maps to a state
(§2.2), m0033 and the store-copy checks, the START consumer list as changed (L-094), gates, decisions/deviations,
lesson candidates, code-map changes, review.)*

## Context manifest

```toml
areas    = ["browser-testing", "db"]
adrs     = ["ADR-081", "ADR-082", "ADR-083", "ADR-093", "ADR-094"]
lessons  = ["L-011", "L-053", "L-089", "L-094", "L-102", "L-107", "L-109", "L-110", "L-115", "L-117", "L-125"]
docs     = ["tracker:specs/phase-57-test-flow-model/reviews/57-12-review.md", "tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-17-part4-fixes.md", "tracker:specs/phase-57-test-flow-model/57-05-flow-model-and-index.md"]
code     = ["genesis/genesis/kb/flow_model.py", "genesis/genesis/kb/flow_store.py", "genesis/genesis/testexec/**", "genesis/genesis/db/migrations/**", "genesis/web/src/features/testing/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-05", "57-07", "57-08", "57-14", "57-17"]
```
