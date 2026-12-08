# 57-17 — Fixes from live acceptance part 4: linked inputs, data-aware routes, capture hardening

> **Status:** SPEC-DRAFTED 2026-12-08 (D56, D57, D58). Repos: genesis (`genesis/testexec/**`, `genesis/kb/**`,
> `genesis/api/testing.py`, `genesis/api/testflow.py`, the workspace `lib/` templates, `web/src/features/testing/**`,
> `web/src/types/testing.ts`, the Application page header), genesis-workflows (`workflows/action-capture/**`,
> `skills/genesis-test-authoring/**`), playwright-appian (`src/fingerprint/read.ts`, `src/recorder/**` for P4-m1 and
> the start route's outputs only). Parent: `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** (skills
> `genesis-backend-dev`, `genesis-web-dev`, `genesis-workflow-authoring`, `genesis-playwright-appian-dev`) after 57-12
> part 4 (NEEDS_CHANGES), before the 57-12 part-5 re-run. Findings, cases and evidence: `reviews/57-12-review.md`
> "Part 4", 57-12 §4 "Part 4", `evidence/57-12/part4/`. Each fix gets a regression test that fails on the old code,
> mutation-checked on a copy, never with git checkout (L-110).

## 1. Fixes

| # | Owner | Fix |
|---|---|---|
| P4-F5 (blocker) | 57-07, 57-08 | **D56:** linked inputs. §2. |
| P4-F6 | 57-08, 57-14 | **D57:** the planner includes the producer of a linked input. §3. |
| P4-F1 | 57-07 | A proposed state no action reaches (a reuse spanning marks, a site home no action reaches) is caught: a `v_segment` program check, then a blocking capture flag. §4.1. |
| P4-F2 | 51-18 (pre-existing) | *Remove script* keeps the workspace typechecking. §4.2. |
| P4-F3 | action-capture, Genesis capture launch | A checkout that does not typecheck stops before any agent turn. §4.3. |
| P4-F4 | 57-16 D54 | *Reuse instead* with a state map combines with Distinct and Merge on the same proposal. §4.4. |
| P4-m1 | playwright-appian (57-04) | A wrong-screen refusal names the differences of the most recent settled read. §5. |
| P4-m2 | 57-16 D54 | The state-map pre-fill also matches by the transition into the state, then by mark order. §5. |
| P4-m3 | 57-07 | A recorded upload whose file is not in `tests/resources/` is a review warning naming the file and the folder. §5. |
| P4-m4 | 57-11, D42/D43 | **D58:** the Application header badge follows Home. §5. |
| P4-Obs1 | action-capture | The segment prompt says a Record-from-here recording lists its start state among the screen's states. §5. |

**Not in this sub-spec:** adding a missing upload file from the capture review (backlog §15); per-start Deprecate
(backlog §13); the role agents' shell-guard gap the reviewer found (backlog §16, genesis-docs); F10 (backlog §9);
story-verification acceptance (D49).

## 2. D56: linked inputs (P4-F5)

### 2.1 The contract and the reader

- `templates/lib/index.ts` `ContractField` gains `from?: string` on **inputs only**: the name of the route data value
  the input takes (an earlier step's output name). An input with `from` has **no `default`**; the recorded value is
  kept as `recorded?: Literal` for display only and is never used as a value. Both on one input, or `from` on an
  output, is an `invalid_declaration` (reader issue, as 57-05). tsc checks the type.
- `scan-refs.mjs` and `_contract` keep `from` and `recorded` in `contract_json`; `flow_model` exposes them;
  `FLOW_INDEX_VERSION` 3 → 4 (read its history first, 57-16 lesson) so every app re-indexes. The template change shows
  "Update testing runtime" again; say so in As built (L-099).
- Data instance key (D20 (B)): a linked input contributes its link (`from` name), not a value.

### 2.2 Proposing links at capture (program code only)

- **Values available.** The dev confirms from the part-4 evidence (captures 15 and 18) and the code which values a
  capture has, and records it in As built: the trace's typed values per action (`input`/`set_value`/`select`), each
  replayed step's outputs (action-capture's replay must write them per step to a run file, e.g. `replay-outputs.json`;
  scrubbed with the traces, L-105), the values apwt substitutes for unique inputs at replay, and, for Record from here,
  the start route's step outputs.
- **Start-route outputs.** Record from here runs the route inside the recorder (`apwt record --route`). The route's
  data (each step's outputs) must reach the capture: apwt writes them into the v2 trace as an additive key (e.g.
  `start_state.route_outputs`, D-entry in playwright-appian, no version bump; 57-13 releases v0.4.0) or the route
  module writes a side file the recorder copies; the dev picks and says which. Never a credential (the route signs in
  through Genesis, ADR-083).
- **Rule.** For each later input, in recorded order: if its recorded value equals an earlier step's output value, or
  contains it as a whole word, propose `from: '<that output name>'` (the nearest earlier producer wins; ties name the
  step). An earlier step's own typed input counts as its output only when that action outputs a value equal to it (an
  action that types a PIID and outputs it). Values shorter than 3 characters never link (57-15 m5's rule).
- **Review.** The capture review lists, per action proposal and per **reused stored action** on the recording's path,
  each input with its recorded value and either the proposed link or "fixed: <value>". The person accepts, clears or
  sets a link to any earlier output (a shared `Select`, ADR-093). Accept needs no choice (links are proposals, fixed is
  the default), but every proposed link shows until accepted or cleared.
- **Apply.** A new action is written with its links. A reused stored action whose links change becomes an `update`
  that writes the `from` literals and removes the `default` (string-aware edit like `set_action_edge` / `add_action_from`;
  the body untouched; 57-15 M1's staleness guard covers it). Warnings name each link written.
- **The skill and segment prompt:** an action outputs every value it creates or reads that a later step may need
  (ids, PIIDs, task numbers); output names describe the value, not the field.

### 2.3 Routes use links

- `planner._transition_step` (`:431-441`) never puts a linked input in `inputs` (only unlinked recorded defaults and
  case overrides); it emits `links: {<input>: <data name>}` on the step. A case's `data` override for a linked input
  (D10) is a fixed value and wins.
- `routed.py` (`:221-224`, `:581-584`) and `RouteRun.inputs` (`:387-390`) read a linked input from `data[<from>]`
  (not by the input's own name); a linked value missing at run time is a `prerequisite` Blocked step naming the input
  and the data name, never a run with `undefined`. Record from here's route module (`recording.start_route`,
  action-capture `routeInput`) does the same.
- Tests: a routed test and a Record-from-here test where a later step receives an earlier output under a different
  name (create outputs `solicitationPiid`, search takes `searchTerm`); a missing value Blocks; mutation: the old
  "defaults always fixed" rule fails both.

## 3. D57: data-aware routes (P4-F6)

- The search state in `planner.py` (Dijkstra over (state, role), `HANDOFF_COST`) becomes (state, role, produced),
  where `produced` is the set of route data names available so far: outputs of steps already taken (any role, across
  D22 hand-offs), plus the case's `data` overrides and fixture outputs for the instance. A step with a linked input
  whose name is not in `produced` cannot be taken. Only names some linked input needs are tracked, so the state space
  stays small; record the largest real graph's planning time in As built.
- The same rule in `route_to` (Record from here), scenario and verification planning, `flows/propose` and its per-step
  `step_alternatives` (an alternative that drops the producer is not offered), and `validate_flow` on every read (a
  stored flow that lost its producer reads **broken** with the reason).
- No producer reachable → "no route": 400 naming the leg, the input, and the actions that output that name (with their
  states) so the person can add a via state (D45).
- Tests: the part-4 shape (`part4/a9-flow-propose.json`: propose to `evaluation-tasks:task-done` via `task-assigned`,
  `task-completed` must go through the create); a hand-off where the second role's search needs the first role's
  output; a case `data` override that satisfies the need; no producer → the 400 text; mutation: the old state (no
  `produced`) passes the skip-the-create route and fails the test.

## 4. Capture hardening

### 4.1 P4-F1: a proposed state no action reaches

- action-capture `v_segment` (program): refuse a proposal set in which a proposed state is no action or setup
  proposal's `from`/`to` and is not already reachable in the stored graph (`graph.json`), naming the state and, when a
  reuse spans its mark, the reuse ("a mark ends one action and starts the next; never reuse an action across a mark").
  The agent retries within its budget (ADR-011). Prompt and skill gain that line.
- Genesis backstop: at finalize and at every apply, run `flow_model.validate` on the model the apply would produce;
  any `unreachable_state` the capture would introduce is a blocking capture flag `state_unreachable` (new
  `CAPTURE_FLAG_KINDS` entry, web type, fixture) with resolutions *drop the state* and *re-run segment* (with the
  guidance above). Tests: capture 8's shape (a reuse from `@start` to `submitted` across `form-open` and `filled`) and
  capture 12's (a site-home state no action reaches); mutation each.

### 4.2 P4-F2: *Remove script* keeps the workspace typechecking

`library_service.remove_case_script`: in the same commit, regenerate the suite specs that import the case (the compose
path that wrote them) or remove them when their scenario is retired; then typecheck before committing and refuse with
409 naming the importing files if it still fails (as `save_case_script` does). Test: a suite spec importing the case;
mutation: the old remove → tsc fails.

### 4.3 P4-F3: a checkout that does not typecheck stops before any agent turn

- Genesis: capture launch typechecks the run's checkout (it is exported at launch) and refuses with 409 "the
  workspace itself does not typecheck: <files>" before starting the run; no credits spent.
- action-capture (defence in depth): `_check_segment_sync` records the checkout's baseline tsc errors before the first
  agent turn and fails only on errors in files the proposals wrote; a baseline error stops at the gate at once with the
  same text, no agent retry or heal. The gate prompt says the checkout is fixed at the run's start, so Retry and Accept
  cannot repair it (L-106); the escalation offers Stop.
- Tests: a pre-broken checkout (Genesis refuses; the workflow, if started, stops with no agent turn); mutation each.

### 4.4 P4-F4: *Reuse instead* with Distinct or Merge

`capture_apply._resolve_one`: apply the state map first, then translate the Distinct and Merge pairs through it
(`_rekey`'s `renames`), so `set_distinct` names stored states; drop an `indistinguishable_states` flag whose states are
all mapped onto stored states (the stored file already decides them), and keep it for a pair with a state left *new*.
Web: the Distinct/Merge choice and the state map on one proposal both enable Accept. Test: capture 16's shape
(`matches_existing_screen` + `indistinguishable_states (filtered, open)`, map `open → list-open`, `filtered →
searched`) applied **through the UI path** (the web action and the API body it sends); mutation: the old order → 400.

## 5. Minors

- **P4-m1 (playwright-appian):** `waitForScreen` keeps the most recent *settled* read and, on timeout, reports its
  differences from the expected fingerprint (signal and value) with the timeout; "the page did not settle" only when no
  read settled. Test: a page whose heading differs. lint, typecheck, test; no version bump.
- **P4-m2:** `reuse_state_map` adds, after the existing rules: the stored state reached by the same transition (the
  capture's action into the state has the stored action's `to` and start), then mark order on a screen with the same
  number of route-verified states. Test with the part-4 shapes (`{open: null, filtered: null}` today).
- **P4-m3:** a capture review warning `upload_file_missing` naming the file and `<workspace>/tests/resources/`, raised
  at finalize when a recorded upload's file is not there (also when the replay was skipped, D52).
- **P4-m4 (D58):** the header `RegressionBadge` reads the same producer as Home's `regression` (`app_signals`,
  `source: "pack" | "suite"`); `GET /testing/summary` keeps its suite counts for its other readers or gains the same
  field; list = get (L-039); a web test for both sources.
- **P4-Obs1:** the segment prompt (Record from here) says to list the start state among the screen's states this
  recording reached; test that the prompt names it.

## 6. Rules and versions

- Schema: none expected (links live in the files, D13; the plan state is in memory). If one is needed: m0032 is on no
  live store (check main and userb read-only first and record it), so it may still be amended; otherwise m0033. Tested
  on online-backup copies of main and userb (L-125).
- Fleet: no restart of main or userb (D38, D47). Never :8790.
- Versions (unreleased; 57-13 releases them): action-capture 0.6.0 → **0.7.0** (replay outputs, `v_segment` check,
  the baseline typecheck, prompts), genesis-test-authoring 0.7.0 → **0.8.0**, `skills-registry.json` and `SKILL.md`
  in step, `META.skills` / `workflow.yaml` current (ADR-094). Genesis's minimum action-capture for a capture and for
  Record from here moves to 0.7.0 (L-053). playwright-appian stays labelled for v0.4.0 (P4-m1, start-route outputs).

## 7. Gates

genesis full `pytest` (deselect `tests/test_config.py::test_server_readiness_probe`) + `ruff check genesis`; web lint,
typecheck, test, `npm run build`, then commit `web/static` separately and check it after the build has exited (L-089);
genesis-workflows `validate_library`, `validate_skills` (L-115), `pytest workflows`; playwright-appian lint,
typecheck, build, test. Report the baseline counts first (57-16 final: genesis 2812 passed / 5 skipped; web 104 files
/ 1393; workflows 737; playwright-appian 102 files / 1501).

## 8. Re-run (57-12 part 5, with the user)

After genesis-review SHIPs this diff, on a fresh online backup of main at :8792 (never :8790), QA = GAM Test
(ADR-082): **A9 end to end with no hand edits** (R1 records on the evaluation its route created; the review proposes
the PIID link; the pack flow goes through the create; the pack run searches for and opens the new evaluation each run;
the rest of A9 as part 4); **P3-F2 through the UI** (reuse instead + Distinct, with a pre-filled map); **P4-F1** (mark
across a stored action: the agent splits, or the flag shows); **P4-F2/F3** (remove a script, then a capture starts
cleanly); **A4**'s refusal message (P4-m1); the header badge (D58); A12's other pages if the probe is extended.

## 9. As built

*(genesis-dev fills: bases, commits, each fix with its test and mutation result, the values-available finding (§2.2),
the start-route outputs mechanism, planning times (§3), gates, decisions/deviations, lesson candidates, code-map
changes, review, notes for the re-run.)*

## Context manifest

```toml
areas    = ["browser-testing", "workflows-library"]
adrs     = ["ADR-011", "ADR-081", "ADR-082", "ADR-083", "ADR-093", "ADR-094"]
lessons  = ["L-011", "L-039", "L-053", "L-089", "L-094", "L-099", "L-105", "L-106", "L-109", "L-110", "L-115", "L-125"]
docs     = ["tracker:specs/phase-57-test-flow-model/reviews/57-12-review.md", "tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-08-route-planner-and-execution.md", "tracker:specs/phase-57-test-flow-model/57-16-part3-fixes.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/kb/flow_model.py", "genesis/web/src/features/testing/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**", "playwright-appian/src/fingerprint/read.ts", "playwright-appian/src/recorder/**"]
upstream = ["57-07", "57-08", "57-14", "57-16"]
```
