# 57-17 — Fixes from live acceptance part 4: linked inputs, data-aware routes, capture hardening

> **Status:** BUILT 2026-12-09 (§9), review SHIP at round 2. 57-12 part 5 found P5-F1 (this sub-spec's P4-F1 check walks
> only from `@start`) and P5-F2; fixed in **57-18**. P5-m1: *Update testing runtime* is offered by `tsconfig.json`, not
> `lib/index.ts`. SPEC-DRAFTED 2026-12-08 (D56, D57, D58). Repos: genesis (`genesis/testexec/**`, `genesis/kb/**`,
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

*genesis-dev, 2026-12-09 (two sessions). Review: **SHIP** (round 2). Live acceptance (57-12 part 5) still open.*

### §2.2 settled first: which values a capture has (from the part-4 evidence and the code)

Read before building, from `evidence/57-12/part4/p4-f5-route-input-names.json`, `a9-r1-and-hand-edits.json`,
57-12 §4 "Part 4" (captures 15 and 18) and the code at the bases.

- **The trace's typed values.** The v2 trace keeps each `input`/`set_value`/`select` value the person typed. The
  segment agent copies them into each proposal's `input` (`{<input>: <recorded value>}`), and the D20A checks
  (`flow_problems`, `action_flow_code_problems`) hold the contract's `default` equal to it. For a reused action the
  proposal's `input` is the same map over the library contract's inputs. So **every action proposal's recorded
  input values are on the capture** (`proposals[].input`); Genesis needs nothing new for them.
- **Recorded steps' outputs.** Nothing records a value an action outputs **during the recording**: no action code
  runs while the person records; a created id is only text on the screen. The replay (D52) runs every proposal
  again with its recorded inputs on QA, so its outputs are **new** values (capture 12's replay created another
  evaluation with another PIID; the healer had to fix the duplicate PIID). The replay spec today drops them
  (`await step(ctx, input)`, `graph.py:705`). So a recorded step's outputs can equal a later recorded input only
  when the output echoes a recorded input (an action that types a PIID and outputs it), which is exactly the
  "earlier step's own typed input" rule. A created id (a PIID made by a recorded create, then typed into a recorded
  search) **cannot be matched by value** inside one recording; the review lets the person link it by hand (D56
  "sets a link to any earlier output"). 0.7.0 makes the replay keep every step's outputs (below) so the echo case
  works.
- **`unique()` values.** `unique(prefix)` runs inside an action's code (it is not an input), so its value reaches
  Genesis only when the action outputs it, as a replay output like any other: no separate source.
- **The start route's outputs (Record from here).** These are the values that matter: the route runs live in the
  recorder's own browser session, so what it creates is what the person then sees and types. Capture 15 (from
  `evaluation-created:submitted`): the route's ACT-000011 output `solicitationPiid` = the new evaluation's PIID, and
  the person typed that PIID into the list search (`searchTerm`). Capture 18 (from `evaluations-list:searched`): its
  P1 clicked a row link named `'<title> - <PIID>'`, which holds the route's PIID as a whole word. Today nothing
  keeps them: `route_module_js` merges each step's outputs into a local `data` and drops it, and the trace's
  `start_state` holds only the screen and state.

So the link rule runs over (1) the start route's step outputs (Record from here) and (2) each earlier recorded
step's replay outputs, against each later action's recorded `input`. Both are written by program code, scrubbed
like the traces (L-105).

**Start-route outputs mechanism (the dev's pick, §2.2 second bullet): the route module writes a side file; no apwt
change.** Genesis generates the route module (`routed.route_module_js`), and apwt runs it in the recorder's own Node
process (`src/recorder/index.ts:461` `await r.route(page)`), so the module itself writes
`[{key, label, outputs}]` per step with `node:fs` to the recording's home
(`<testing>/recordings/<id>/route-outputs.json`, outside the workspace, never committed). At Stop Genesis
secret-scans it with the trace (L-105), and the capture's run gets it as `start-route-outputs.json` beside
`start-route.json`. Why not the trace key: it needs a trace-schema change and a playwright-appian release before any
Genesis could use it, and the module already holds every value. No credential can reach it: the route signs in
through Genesis's saved state (ADR-083) and the file holds only what actions return.

**Bases.** genesis `5fda88b1`, genesis-workflows `f51c294`, playwright-appian `7f43b73` (all clean at start).
Baseline before any change (sequential runs, L-110): genesis `pytest` 2812 passed / 5 skipped (1 deselected, the
readiness probe); web vitest 104 files / 1393; genesis-workflows `pytest workflows` 737; playwright-appian 102 files /
1501 (two real-browser tests, `tests/agent/browser/act.test.ts` and `observe.test.ts`, timed out at 5 s under the
full run's load and passed alone, 45/45: timing, not a regression).

**Commits (local only; nothing pushed or tagged).**

| Repo | Commit | What |
|---|---|---|
| genesis | `e07c843e` | D56 + D57 + P4-F3 (Genesis side) + the 0.7.0 minimum (session 1) |
| genesis | `6849ce97` | P4-F2 (session 1) |
| genesis | `3e32be67` | P4-F1, P4-F4, P4-m2 backend; `outcomes.json`; two e07c843e follow-ups (below) |
| genesis | `22c2ebdd` | P4-F1 and P4-F4 web |
| genesis | `b9577a77` | P4-m3 |
| genesis | `9298f6c9` | P4-m4 / D58 (backend, web, fixtures) |
| genesis | `ea40087f` | D58: the Phase 56 mockup fixture keeps its regression's key |
| genesis | `c3d9de33` | `web/static` alone (85 files, all under `web/static/`, checked with `git show --name-only`; a fresh rebuild afterwards left `git status --short --untracked-files=all` empty, L-089) |
| genesis-workflows | `f74d521` | action-capture 0.7.0, genesis-test-authoring 0.8.0 (D56 replay outputs and `routeInput` links, P4-F1 `v_segment`, P4-F3 baseline typecheck, P4-Obs1 and prompt lines, `segment_guidance`) |
| playwright-appian | `65aec75` | P4-m1 (D-122), no version bump |
| genesis | `6e5330b3` | review M1 |
| genesis | `7711ab2c` | review M2 |
| genesis | `95689bfb` | review M3 (it also carries m1's one-line test change, harmless before `77a7ae4e`) |
| genesis | `77a7ae4e` | review m1, N2 |
| genesis-workflows | `6600998` | review M3's skill line, N1 |

The e07c843e follow-ups found by this session's first full run: `tests/test_testing_api.py`'s fake run manager still
reported action-capture 0.2.2, below the new 0.7.0 minimum, so `test_every_phase_51_route_answers_without_a_secret`
failed at Start with 409; and `regression-pack-run.json` lacked the plan steps' new `links` key (contract drift in
`test_a_pack_runs_each_flow_on_one_request_…`). The fake now reports 0.7.0; the fixture gained only `links: {}` (the
regenerated timestamps, ids and commit were restored, L-011).

### Each fix, its test, its mutation

Every mutation ran on the working copy through `/tmp/57-17/mutate.py` (or `mutate2.py` for vitest), which backs the
file up to `/tmp`, applies one text replacement, runs the tests, restores it from the backup and checks the sha256
(never git checkout, L-110), with `PYTHONDONTWRITEBYTECODE=1` and the module's `__pycache__` deleted.

- **D56 linked inputs (P4-F5)** and **D57 data-aware routes (P4-F6)** (session 1, `e07c843e`, `f74d521`). Tests:
  `tests/test_testexec_links.py` (19: the reader, the planner's `(state, role, produced)` search, `flow_data_gaps`,
  alternatives, `validate_flow`, the 400 text, a hand-off, a case `data` override, the part-4 A9 shape, routed and
  Record-from-here runs with a different input name, the missing value Blocked), the recording tests (route outputs,
  link proposals), `test_action_capture_workflow.py` (D56 ×2). Mutations: M1 the search ignores data needs → 5 fail;
  M2 alternatives unfiltered → 1; M3 `validate_flow` without the data check → 1; M4 route steps emit no `links` → 2;
  M5 `RouteRun` runs a step with a missing value → 1; M6 the route module ignores links → 1; M7 link proposals ignore
  the start route → 1; M8 apply ignores link choices → 2; M9 a reuse keeps its fixed input → 1; M10
  `LinkedField.default?: Literal` (tsc) → 1; W3 the replay keeps no outputs → 1; WEB1 links never sent → 2; WEB2 no
  proposed-link note → 2.
- **P4-F1** (`3e32be67`, `22c2ebdd`, `f74d521`). Genesis: `capture_checks.unreachable_state_flags` (the stored
  states and transitions plus the capture's states and its action/setup proposals' from → to, read by
  `flow_model.reachable_by_role`, the rule `validate`'s `unreachable_state` uses) raises the blocking
  `state_unreachable` flag naming the states and any reuse; resolutions `drop_state` (the states leave the proposal; a
  new screen left with no state is not written) and `rerun_segment` (refused as an apply step; its own route `POST
  …/captures/{id}/rerun-segment` → `RecordingService.rerun_segment`, `ready → analysing`, decisions cleared, the
  guidance in the new run's `segment_guidance`). The apply's re-check now runs after `rename_actions`. Web: the kind,
  labels, a *Re-run segment* button under the flag (never an Apply resolution). Workflow: `v_segment`'s
  `unreached_state_problems`, the prompt and skill line. Tests: `test_p4_f1_capture_8_…` (a reuse from `@start` across
  `form-open`/`filled`; Accept refused; Re-run refused as an apply step; Drop the state applies with no blocking
  `unreachable_state`), `test_p4_f1_capture_12_…` (a site-home state no action reaches; a reached one is not flagged),
  `test_p4_f1_rerun_segment_…`, the API 409/404s in `test_testing_api.py`, four web tests in `flow/capture.test.tsx`
  (Re-run posts `{}` and Accept stays off, Drop the state enables Accept, jest-axe). Mutations: P1a no flag → 2 fail;
  P1b `drop_state` keeps the states → 1; P1c the guidance is not passed → 1; P1d no `ready → analysing` edge → 1; P1e
  the re-check before the renames → 2; P1f an emptied new screen is written → 1; W1 `v_segment` without the check → 1;
  WEB4 Re-run counts as resolved → 2; WEB5 the panel never wires Re-run → 1.
- **P4-F2** (session 1, `6849ce97`). `test_p4_f2_remove_script_…` (real tsc). Mutations F2a keep the importing suites
  → 1; F2b the old error filter → 1.
- **P4-F3** (session 1). Genesis Start/Stop `workspace_problem` (409 at Start, a failed capture with no run at Stop):
  `test_p4_f3_a_workspace_that_does_not_typecheck_…`; mutations G1/G2 → 1 each. Workflow: the baseline typecheck in
  `generate`; W2 → 1.
- **P4-F4** (`3e32be67`, `22c2ebdd`). `apply_resolutions` applies `matches_existing_screen` first; `_rekey` records
  `state_renames`; `_mapped_pairs` translates a Distinct or Merge pair through it and drops a pair whose states are all
  mapped. Web: `settledByReuse` — a complete *reuse instead* map that puts every state an `indistinguishable_states` or
  `state_unreachable` flag names onto a stored state settles it for Accept (the server's re-check raises no flag for
  states the stored file holds; the map-only parametrization proves the two agree, L-109). Tests:
  `test_p4_f4_capture_16_…[distinct|merge|None]`, `test_p4_f4_mapped_pairs_…`, `test_p4_f4_a_pair_with_a_state_left_new_…`
  (the kept pair names `sorted` and the stored states), and in the web the capture-16 body sent through
  `CapturesPanel` (Distinct + reuse instead; the body the backend test applies), the map alone, the unit rule.
  Mutations: F4a the old resolution order → 1 (`[distinct]`, 400 "has no state filtered"); F4b all-mapped pairs kept →
  2 (`[merge]` 400 "only a state this recording proposes can be merged", and the mixed test); F4c pairs not translated
  → 2; WEB3 the map settles nothing → 2.
- **P4-m1** (`65aec75`, D-122; BIBLE §1.6 "Two reads" line): `waitForScreen` keeps the most recent settled read and on
  a timeout returns its differences (and that read as `last`) with `timeout`; `unsettled` only when none settled.
  Test `D-122 (Genesis 57-17 P4-m1): a settled wrong heading, then unsettled reads` (a start form whose heading
  differs, then a region that changes every 120 ms; passed three runs in a row). Mutation PM1 (the last read's
  differences, as before) → 1.
- **P4-m2** (`3e32be67`): `reuse_state_map(actions=, transitions=)` adds, after the old rules, the same-transition
  rule (a capture action into a route-verified state starting where a stored transition into the stored screen
  starts, its start read through the map built so far) and then mark order when the route-verified counts match.
  Tests: `test_p4_m2_…` (mark order; three states against two → all null) and the transition-rule assert in the mixed
  P4-F4 test (three states, so mark order cannot apply). Mutations M2a no transition rule → 1 (the first try survived,
  because mark order gave the same map for capture 16's shape; the mixed test was added for it); M2b no mark order → 1.
- **P4-m3** (`b9577a77`): `CaptureFinalizer._upload_warnings` → `capture_checks.upload_names` (the trace's
  `file_upload` values) and `upload_file_warnings`: a name missing from the capture run's checkout
  `tests/resources/` is one `upload_file_missing` warning naming the files and `<workspace>/tests/resources/`. Every
  recording (v1 or v2), replayed or skipped. Test `test_p4_m3_…` (one file committed, one not, a `../` name; none
  when both are there; none without an upload). Mutations M3a the warning not stored → 1; M3b a path-like name counts
  → 1.
- **P4-m4 / D58** (`9298f6c9`): `kb/app_signals`' regression gains the execution `key`; `GET …/testing/summary`
  gains `regression` from the same producer (`latest`/`active` keep the suite counts); `RegressionBadge` shows Home's
  tone and words for every status, linking to the execution, and polls while it runs. Tests:
  `test_the_list_and_the_single_get_carry_the_same_signals` (list = get = summary for a suite app, a pack app and an
  app with none, L-039), the three signal tests with `key`, web `phase49.test.tsx` (a failed pack run with a passed
  suite → "Regression pack failed" linking to TE-000012, jest-axe; the suite's running from the recorded
  `summary-active.json` and passed; none → nothing; a failing read → nothing). Mutations M4w the header reads only the
  suite → 1; M4b the summary carries no regression → 1.
- **P4-Obs1** (session 1): `_start_state_prompt_lines`; W4 → 1.

### Decisions and deviations

1. **Start-route outputs: a side file, no apwt change** (§2.2 above).
2. **P4-F2 refuses with 422, not 409.** The spec said "409 … as `save_case_script` does"; `save_case_script` answers
   422 (`TypecheckError`), so remove does the same.
3. **P4-F3 in the workflow fails the run at `generate`; it does not stop at the gate.** genesis-core's standard
   escalation gate always offers Retry (ADR-089), which would spend credits on a checkout no answer can change;
   failing before the first agent turn spends none. Not an ADR deviation: the gate covers agent nodes and `generate` is
   program code before any; the trio on `segment` is unchanged (ADR-011). The escalate prompt still says the checkout
   is fixed at the run's start (L-106). Genesis's own Start/Stop check (409) makes this path defence in depth.
4. **Re-run segment is a capture action, not an apply resolution.** The flag lists it (one home for the kind's
   options, `CAPTURE_FLAG_KINDS`), the apply refuses it with the reason, and the web shows a button that calls the
   route. A refused re-run is a 409 and the capture keeps its proposals; a re-run whose new analysis fails ends the
   capture `failed` like any analysis (its old proposals are gone; the trace is kept).
5. **P4-F4's web rule** (`settledByReuse`) closes a state flag only when every state it names maps to a stored state,
   which is exactly when the server's re-check cannot raise it; a state left new keeps the flag (and the server keeps
   that pair, translated).
6. **P4-m3 checks the run's checkout, not the workspace folder on disk.** A run exports the workspace's HEAD (`git
   archive`), so an uncommitted file in `tests/resources/` is missing for every run; the capture's checkout is that
   export. A checkout pruned before a late reconcile skips the check (no false warning).
7. **D58 keeps a link.** The header badge links to the execution (51-11 §2.7 did for a failed suite run), so the
   producer gained `key`; Home's card does not use it.

### The linked-input consumer list (L-094)

`lib/index.ts` (`InputField`/`LinkedField`), `scan-refs.mjs` and `_contract` (store `from`/`recorded`), the
`flow_model` reader (`_contract_link_problems`, `set_input_links`), `route_service.read_plan_graph`
and `items` (`links`/`outputs` of actions and setups), the planner (`_transition_step`, the search, `validate_flow`,
`step_alternatives`, `propose_flow`, `plan_scenario`/`route_to`, `pack_plan`), `routed` (spec, support,
`RouteRun.inputs`, the route module), `recording.start_route`, action-capture `routeInput`,
`capture_checks.input_links`, the finalizer (`_with_links`), `proposals` apply (`checked_link_choices`,
`kept_update_links` (review M3: an agent `update` keeps a stored link), `_links_written`), the API body (`CaptureApplyBody.links`), the web review (`InputLinks`, `linksToSend`). `data_key`
is unchanged: a link is the same for every case, and a case override already counts as a value.

### Planning time (D57)

On an online backup of `~/.genesis-57-12c/genesis.db` (`?immutable=1` source, integrity ok, schema 32), opened only
in `/tmp/57-17/plan/` (script `time_propose.py`): the store's one indexed application is the largest real graph, 15
states and 16 transitions, two roles. Its stored contracts declare no `from` (the index predates the reader), so the
search tracks no name: `propose_flow` to each of the 15 states took median 0.22 ms, max 0.48 ms; the A9 shape
(`evaluation-tasks:task-done` via `task-assigned`, `task-completed`) median 0.43 ms over 20 runs. With the part-4 A9
link added in memory (ACT-000015's `searchTerm` takes `solicitationPiid`; ACT-000011 and ACT-000012 output it):
median 0.24 ms, max 0.34 ms over the 15 states, and the route to `evaluations-list:searched` passes ACT-000011 (0.27
ms). The synthetic 400-state, 1200-edge graph with 6 tracked names (session 1) took about 29 ms per propose.

### Gates (final)

| Gate | Result |
|---|---|
| genesis `pytest -q` (deselect `tests/test_config.py::test_server_readiness_probe`) | 2845 passed, 5 skipped; after the round-1 fixes 2847 passed, 5 skipped |
| genesis `ruff check genesis` | clean |
| web `eslint .` | 0 errors (20 warnings, all in files this sub-spec does not touch) |
| web `tsc --noEmit` | clean |
| web `vitest run` | 105 files, 1405 passed |
| web `npm run build` + `web/static` | `c3d9de33`; fresh rebuild → clean tree |
| genesis-workflows `validate_library` / `validate_skills` | 19 workflows / 5 skills passed |
| genesis-workflows `pytest workflows` | 743 passed (again after `6600998`, with validate_library 19 and validate_skills 5) |
| playwright-appian lint, typecheck, build, test | clean; 102 files, 1502 passed |

### What reaches the fleet now (L-099)

main (:8760) and userb (:8761) run `genesis serve` from this checkout's editable venv. The **SPA** (`web/static`) is
served from the checkout, so it is live on both now, against server processes started before these commits: the header
badge reads `summary.regression`, which the running servers do not send, so **the Application header shows no
regression badge on main and userb until they restart** (Home is unaffected). *Re-run segment* calls a route the
running servers lack; they never raise `state_unreachable`, so the button cannot appear. The Python changes
(including the 0.7.0 minimum and `FLOW_INDEX_VERSION` 4) take effect only at a restart, which this sub-spec did not do
(D38, D47); after one, captures need action-capture 0.7.0 installed (57-13). *Update testing runtime* is offered by
the template `tsconfig.json` (and the apwt version), not by the `lib/index.ts` change: `lib/` reaches a workspace
through `sync_lib` at a capture's start (`testexec/workspace.py:184-186`; corrected by 57-18 P5-m1). Never press it
on a workspace holding a proof apwt build: it puts the vendored 0.3.1 back, which Phase 57 refuses (57-13 §2).

### Lesson candidates

1. **Run the whole suite before committing a raised minimum or a changed response shape, not only the sub-spec's
   files.** `e07c843e` raised the action-capture minimum to 0.7.0 and added `links` to plan steps; a test fake still at
   0.2.2 and a recorded fixture without `links` stayed red until the next full run. (Extends L-110/L-112.)
2. **A UI gate and a server rule over the same flag need one test that sends the UI's minimal body to the server.**
   The web's "the map settles the pair" rule is safe only because the server's re-check agrees; the map-only
   parametrization proves it (L-109).
3. **Pick mutation-observable cases per option.** Keeping an all-mapped pair was harmless for Distinct (the stored
   states were already distinct) and destructive for Merge; the transition rule was hidden by mark order on capture
   16's shape. A mutation that survives names the case the tests lack.
4. **Check a run's inputs where the run reads them.** A run exports the workspace's HEAD, so an upload file must be
   committed; a disk check of the workspace folder would pass while every run fails.
5. **Mutation runs on one file share one backup: run them one per message.** In round 1 the reviewer sent two
   mutations of `graph.py` in one message; one restore copied the other's mutated text into the working tree
   (caught by the sha check, repaired). The same message rule (L-089) also caught me once (N1's edit beside its
   commit). A runner that keys its backup by run, or refuses when a backup exists, would make it structural.

### Code-map changes

- genesis `testexec/capture_checks.py`: `unreachable_state_flags`, `RERUN_SEGMENT_GUIDANCE`, `reuse_state_map(actions=,
  transitions=)`, `upload_names`, `upload_file_warnings`, `UPLOAD_DIR`, `input_links` (session 1).
- genesis `testexec/capture_apply.py`: resolution order, `_rekey` `state_renames`, `_mapped_pairs`, `drop_state`,
  `rerun_segment` refusal. `testexec/proposals.py`: the re-check after `rename_actions`; an emptied new screen skipped;
  `checked_link_choices`, `_links_written` (session 1).
- genesis `testexec/recording.py`: `rerun_segment`, `_analyse(from_status=, guidance=)`, route outputs and
  `start_route` links (session 1), `workspace_problem` at Start/Stop, `CAPTURE_WORKFLOW_VERSION`/`ROUTE_WORKFLOW_VERSION`
  0.7.0. `testexec/capture_finalizer.py`: `_upload_warnings`, `_with_links` (session 1).
- genesis `kb/testexec_store.py`: `CAPTURE_FLAG_KINDS.state_unreachable`; capture edge `ready → analysing`.
- genesis `api/testing.py`: `POST …/captures/{id}/rerun-segment` (`CaptureRerunBody`); `CaptureApplyBody.links`
  (session 1). `kb/app_signals.py`: regression `key`. `testexec/regression_service.py`: `summary().regression`.
- genesis planner/route/flow-model/routed/library changes of session 1: `planner` `(state, role, produced)` search,
  `step_needs`, `step_gives`, `tracked_names`, `need_sentence`, `unmet_need`, `flow_data_gaps`, issue kind
  `missing_input`; `flow_model` `_contract_link_problems`, `set_input_links`, `FLOW_INDEX_VERSION` 4;
  `routed` `RouteRun.inputs(…, links)`, `route_module_js(outputs_file=)`; `library_service.suite_specs_importing`,
  `remove_case_script` (P4-F2); `lib/index.ts` `InputField`/`LinkedField`.
- genesis web: `flow/capture-flags.ts` `settledByReuse`, labels for `state_unreachable`/`drop_state`/`rerun_segment`;
  `flow/CaptureDetails.tsx` `FlagRow(onRerunSegment, settled)`; `ProposalsReview`/`CapturesPanel` Re-run wiring;
  `testingApi.rerunSegment`; `RegressionBadge` reads `summary.regression`; `useTestingSummary` polls a running
  regression; types `TestingSummary.regression`, `RegressionSignal.key`; `flow/InputLinks.tsx`, `flow/input-links.ts`
  (session 1).
- genesis-workflows `action-capture/graph.py` 0.7.0: `REPLAY_OUTPUTS`, `outputs_of`, `_OUTPUTS_TS`, `routeInput` links,
  `unreached_state_problems`, `checkout_baseline_problem`, `_start_state_prompt_lines`, `segment_guidance`.
- playwright-appian `src/fingerprint/read.ts` `waitForScreen` (D-122).
- Review round 1: planner `_legwise`, `_layered`, `_Paths(until=)`; `proposals.kept_update_links`;
  `capture_apply.flow_dependency_problems` reads `state_refs`. (Session 1's `FlowModel.action_links` was removed in
  the same sub-spec: no net code-map entry.)

### Review

**Round 1** (genesis-review, `reviews/57-17-review.md`): NEEDS_CHANGES, no blockers. Each finding, its fix, its
regression test and the mutation (on the working copy, restored by sha256):

- **M1** *Drop the state* could write an accepted action on a dropped state (a blocking `unknown_state_ref`).
  `capture_apply.flow_dependency_problems` now checks each ref against the states the screen proposals still declare
  (`capture_checks.state_refs`). Test `test_p4_f1_review_m1_drop_state_refuses_while_…` (the reviewer's probe:
  refused naming P2, nothing committed; with P2 rejected the drop applies with no blocking issue). Mutation R1 (the
  new check off) → 1 fails.
- **M2** `propose_flow` refused a via the valid route passes, since each leg keeps only its cheapest arrival. The
  leg-by-leg search stays the primary (its routes and every message are unchanged); when it refuses and a linked
  input is tracked, `_layered` searches the legs as one (state, role, produced, leg) graph (`_Paths(until=)` stops at
  the first goal). Why not always the one-graph search: it changes the route on a graph with no links (the
  `test_via_states_make_…` R2-m1 case found a cheaper approver-only route, cost 8 against the pinned 10), and 57-14
  §3 / D45 define a flow as legs from the previous arrival. Test `test_d57_review_m2_…` (the reviewer's probe: the
  via flow equals the no-via route, cost 5; with no producer at all the leg-2 refusal stands). Mutation R2 (no
  fallback) → 1 fails. The wide-graph timing test (< 2 s) still passes.
- **M3** An agent `update` of a linked action wrote the input fixed (the D20A checks require the recorded `default`)
  while the review showed it linked. `proposals.kept_update_links` writes back each stored link the person did not
  change; a person's choice wins (None = fixed). The skill (genesis-test-authoring 0.8.0, unreleased) says so. Test:
  `test_d56_a_reused_stored_action_…` extended (a later update with a new label keeps `from: 'solicitationPiid'` and
  warns; a cleared link writes it fixed). Mutation R3 (the old choices) → 1 fails.
- **m1** `FlowModel.action_links` had no reader; removed (links have one reader, the stored contract).
- **N1** the `generate` comment said `v_segment` subtracts a baseline; it now says any tsc error stops there.
- **N2** a refused Record-from-here start now removes the route's outputs folder too (L-105). Test: the refusal
  test's fake route writes outputs first; mutation N2 → 2 fail.

My own slip (L-089): the N1 comment edit and the `6600998` commit went out in one message. `git show --stat`
afterwards shows both files in the commit, and the workflows gates were re-run after it (743, 19, 5).

**Round 2** (genesis-review, `reviews/57-17-review.md` "Round 2"): **SHIP**. All six round-1 findings closed; the
reviewer re-ran R1, R2, R3 and N2 one at a time (1, 1, 1 and 2 failures, each restore sha256-checked) and probed
renames (Merge, Reuse instead) for M1, hand-offs, determinism, error text and timing for M2's fallback (20 routes on
the 400-state graph with two vias in 0.74 s), and dropped, renamed and cleared inputs for M3. It accepted M2's
leg-by-leg-first design. N3 (this code-map list named the removed `action_links`) is fixed above. Not checked by the
reviewer: the full genesis suite (mine: 2847 / 5), a stored link that changes between Ready and Apply (a rare
single-user race; `kept_update_links` writes the analysis-time `current`), and live behaviour (57-12 part 5).

### Notes for the 57-12 part-5 re-run

- On the :8792 copy: install action-capture 0.7.0 and genesis-test-authoring 0.8.0 (Genesis now refuses 0.6.0 for a
  capture and for Record from here); update the testing runtime (offered by the template `tsconfig.json`, not by
  the `lib/index.ts` change, 57-18 P5-m1); the index re-indexes
  (`FLOW_INDEX_VERSION` 4).
- **P4-m1 needs a newer apwt.** Genesis vendors playwright-appian v0.3.1; D-122 is on playwright-appian `main`
  unreleased (labelled for v0.4.0, 57-13). A4's refusal message shows the fix only with that build vendored.
- A9: the PIID link comes from the start route's outputs (Record from here) or is set by hand in the review for a
  value created inside the same recording (§2.2); the review lists reused stored actions' inputs too.
- P3-F2 through the UI: *Reuse the existing screen* alone now settles the pair (the map is pre-filled by the
  transition rule); a Distinct with it also applies.
- P4-F1: the flag offers Drop the state and Re-run segment; Re-run starts a new analysis of the same recording.
- D58: compare the header badge with Home after a pack run.

## Context manifest

```toml
areas    = ["browser-testing", "workflows-library"]
adrs     = ["ADR-011", "ADR-081", "ADR-082", "ADR-083", "ADR-093", "ADR-094"]
lessons  = ["L-011", "L-039", "L-053", "L-089", "L-094", "L-099", "L-105", "L-106", "L-109", "L-110", "L-115", "L-125"]
docs     = ["tracker:specs/phase-57-test-flow-model/reviews/57-12-review.md", "tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-08-route-planner-and-execution.md", "tracker:specs/phase-57-test-flow-model/57-16-part3-fixes.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/kb/flow_model.py", "genesis/web/src/features/testing/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**", "playwright-appian/src/fingerprint/read.ts", "playwright-appian/src/recorder/**"]
upstream = ["57-07", "57-08", "57-14", "57-16"]
```
