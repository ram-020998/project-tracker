# 57-09 — Test Design (screen-first scenarios, target screens) and story verification (binding, check-only scripts)

> **Status:** SPEC-DRAFTED 2026-12-02 · BUILT 2026-12-04, review SHIP (§6). Repos: genesis-workflows (`workflows/test-design-analysis/**`,
> `workflows/story-verification/**`, `skills/genesis-test-authoring/SKILL.md`), genesis (`kb/testdesign.py`,
> `services/testdesign_stage.py`, `chat/story_verification_finalizer.py`, `api/testdesign.py` for `target_screen`).
> Parent: `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-08.

## 1. Test Design: screen-first grouping (D6, D7; ADR-078 amendment)

- `compose_scenarios_prompt` (`workflows/test-design-analysis/graph.py:1388`) changes from "an end-to-end flow a tester
  runs" to: *a scenario groups the cases a story's change needs verified, preferably all on one screen; split by
  screen; a hand-off check is an ordinary case on the screen where it is verified; never add `e2e-N` cases*. The rule
  "every case in at least one scenario" stays; "at least 2 steps" becomes "at least 1 step" (a one-screen change may
  have one case).
- The verify critic checks the new rule (cases of one scenario share a target screen unless the scenario says why).
- Program invariants (graph.py ~695-730) adjust to the step-count change.
- Existing finalized scenarios are not rewritten (D12); a top-up run uses the new rule.

## 2. Target screen on every case (D11)

- `design_cases_prompt` asks for `target_screen: {name, objects: [KB object refs]}` per case; objects follow L-095
  (UUID only when the KB confirms it). Finalize stores it in `kb_test_cases.target_screen_json` (57-05 §2; the column
  exists, NULL by default) through the testdesign store, and it is added to the case DTO and the web types.
- `PATCH /test-cases/{id}` accepts it (57-06); the case page shows it (57-11).

## 3. Story verification: binding and check-only scripts (D11, D13, D19)

- The `author` agent (`workflows/story-verification/graph.py:776-802`) gets the graph snapshot (screens, states,
  fingerprints, KB objects resolved from stubs) as files (L-042). Its exploration may use the read-only
  `apwt fingerprint --json` on its program-opened session: add `fingerprint` to Genesis's apwt subcommand allowlist and
  to the `genesis-test-authoring` skill (57-04 As built §6.10 found neither lists it), with a bypass and a positive
  corpus for the guard (L-088).
- For each case it proposes `at`, `effect` (default `unknown` unless the checks clearly only read or navigate),
  `data` (overrides of recorded inputs) and `fixtures`, and writes a **check-only** `defineCase` (no navigation, no
  route).
- **Program check:** the proposed state's screen resolves (via its stubs, 57-05 §6) to KB objects; they must overlap the
  case's `target_screen.objects`; on disagreement or when no state fits, the workflow pauses at a gate whose prompt is
  built from that state (L-106): *confirm the proposed state*, *pick another*, or *leave unbound*.
- A case with no fitting state stays **unbound**: no script, outcome Unverified, with *Record from the nearest known
  state* (57-07 §1) offered from the gate and the case page.
- Reliability trio on the author node (ADR-011) and the standard escalation gate (ADR-089) unchanged.

## 4. Verification results (ADR-084 amendment)

- Verification runs the story's scenarios through the orchestrator (57-08 §4). The finalizer reads `status` today
  (57-06 §4.4 consumer list); it must read `outcome`/`cause` from `kb/result_outcomes`. **From 57-08 §8.11:** the
  execution reads `blocked` for Unverified and Stale results, so map Blocked, Unverified **and Stale** to the gate.
- **Author guidance for case scripts (57-08 §8.2, §8.8):** declare `effect` (only read-only cases share an instance
  and can be depended on); `depends_on` only on a read-only case; route values via `data`; there is no "creates"
  marker, so the plan's request cost is an upper bound. Put this in the `genesis-test-authoring` skill and the author
  prompt.
- Mapping: all Passed → Done; any Failed (assertion/product) → Implementation; any Blocked or Unverified, none Failed →
  the gate (never Implementation), with the causes listed; Stale → the gate with "revalidate". The finalizer stores the
  terminal state before announcing it (L-093) and records the run's final status (L-120).

## 5. Tests and gates

Prompt/critic fixtures (feature 6's real shapes, scrubbed): screen-first grouping, no `e2e-N`, target screens; binding
check (agree, disagree → gate, none → unbound); finalizer mapping table; genesis-workflows `validate_library` +
`pytest`; genesis `pytest`, `ruff`.

## 6. As built

> **Status:** BUILT 2026-12-04, review **SHIP** (round 3). All commits local, not pushed, not tagged. No fleet restart
> (D38); no live QA run (acceptance is 57-12).

### 6.1 Commits

| Repo | Base → head | Commits |
|---|---|---|
| genesis (`master`) | `ebc2d943` → `7a2f9578` | `7c438180` feat (§2–§4); `7a2f9578` fix (review M1, m1, m2, n2, the m3 vendored goldens) |
| genesis-workflows (`master`) | `4b7e2ce` → `4499b7d` | `57c5788` feat test-design-analysis 0.3.0; `e793da8` feat story-verification 0.3.0 + genesis-test-authoring 0.5.0; `771b0d9` fix (m3, m4, n2); `4499b7d` fix (round 2 R2-m2) |

Versions: `test-design-analysis` 0.3.0, `story-verification` 0.3.0 (registry.json follows), skill
`genesis-test-authoring` 0.5.0. No migration (`current_version` stays 31 on a store that has 57-05's m0031).

### 6.2 Test Design (§1, §2) as built

- **`compose_scenarios_prompt`** changed from "an end-to-end flow a tester runs, plus a few new end-to-end cases" to
  **screen-first**: a scenario groups the cases a story's change needs verified, preferably on one screen; a scenario
  that spans screens says why in `screenReason`; it never adds cases (no `e2e-N`); at least **1** step.
  `singleStepReason` is gone; `screenReason` replaces it (the HTML shows "Spans screens: …").
- **`design_cases_prompt`** asks every case for `targetScreen {name, objects}`: the screen where its Then is verified,
  KB objects only (a UUID only from the KB, never invented). A hand-off between stories is an ordinary case on the
  screen where it is verified.
- **Critic item (6):** screen-first grouping (flag a scenario whose cases sit on different screens without a reason).
- **Program rules** (`v_cases`, `v_scenarios` = `check_scenarios`, and `check_suite` after normalization and heal
  patches): every new case names a target screen; a scenario has ≥ 1 step; a scenario spanning screens needs a
  `screenReason`; the scenario turn may add no case. Top-up `addSteps` (`_add_step_problems`, both callers): refused
  when the scenario already holds the case (m3), or when the inserted case brings a new target screen into a scenario
  that has one (m4). A finalized scenario that already spans screens still takes a case on one of its screens or one
  with no screen, since Genesis does not store `screenReason` (R2-m2). A case finalized before 57-09 has no screen
  and is not counted. `_norm_existing` reads both `target_screen` and `targetScreen` (round 1 hid every existing
  screen from the rule because the blackboard copy is already normalized).
- **Genesis:** Finalize and an accepted top-up write `kb_test_cases.target_screen_json` through
  `TestDesignStore._target_screen`; each screen object is resolved by `_design_target_screen` with the same
  `resolve_object` as the case's object links, so a UUID is kept only when the KB confirms it (L-095).
  `validate_design` checks the shape. Existing finalized scenarios are untouched (D12).

### 6.3 Story verification (§3) as built

- **Genesis `testexec/verification_flow.py`** (new, pure except one DB read): `flow_graph_snapshot` (the author's
  `inputs/flow-graph.json`: screens with fingerprint, KB objects from their stubs, states; transitions; fixtures;
  never check code or a view-stub set, D30); `overlay_binding_decls` (the overlay's case scripts read by the workspace
  scanner + `model_from_scan`, no second parser, L-109); `check_bindings` with kinds `agree` / `unchecked` (run) and
  `disagree` / `unknown_state` / `unbound` (need the person); `verification_verdict` + `row_outcomes` (§6.5);
  `classifications` / `classify_rows` / `plan_keys` (moved here from the finalizer, now also over routed plans).
- **`VerificationTools`** (`testexec/verification.py`): `bindings`, `flow_graph`, `targets`, `_route_plans`;
  `generate()` routes every story scenario that has a bound or unbound case through 57-08's planner and graph adapter
  (routed specs into the checkout only, D30), honouring the person's Leave unbound; `routed_rows` (the graph adapter's
  rows, evidence once per step, labelled `scenario_key`/`case_key`); `verdict`.
- **The app** (`verification_service.py`) writes `inputs/flow-graph.json` (index made current, best effort) and each
  case's `target_screen`. `check()` and `_launch` refuse story-verification older than **0.3.0**
  (`MIN_WORKFLOW_VERSION`, m2); `_launch` refuses playwright-appian older than 0.4.0 (routes).
- **story-verification 0.3.0:** the author writes **check-only** `defineCase` scripts (`at`, `effect`, `data`,
  `fixtures` as literals, no navigation) or lists a case in `authored.json` `unbound [{case_key, reason,
  nearest_state?}]`; it may run `apwt fingerprint --json`. `v_author` refuses a script without `at`, writes
  `bindings.json` and checks the plan (`--list` over legacy suites and route instances). The new program node `bind`
  sends `disagree` / `unknown_state` / `unbound` rows to the gate. `execute`, `reexecute` and `triage` cover the routed
  instances; `routed.json` comes from `tools.routed_rows` (n2). `decide` uses `tools.verdict`; `send_back` sets
  `sent_back: true` in `result.json`.
- **genesis-test-authoring 0.5.0:** §8 check-only scripts (declare `effect`; `depends_on` only on a read-only case;
  route values via `data`; no "creates" marker, so the request cost is an upper bound; unbound cases); `apwt
  fingerprint --json` in §6.

### 6.4 The gate shape

One `escalation_gate("escalate", …)` (ADR-089), with `extra_options` `send_back` (always) and `leave_unbound`
(available only when `FROM_KEY == "bind"`). Registrations:

| key | failed_node | retry_to | accept_to |
|---|---|---|---|
| `open_sessions` | open_sessions | open_sessions | accept_as_passed |
| `decide` | decide | execute | accept_as_passed |
| `bind` (new) | author | author | execute |

The `bind` prompt is built from the open rows (`_binding_line`, L-106): Accept confirms the proposed states (a case
with no state stays unbound and reads Unverified); Retry asks the author for another state (budget reset); Leave
unbound runs without those scripts; Send back; Stop. The `decide` prompt names each case's outcome and cause, and the
Stale ones for revalidation. Edges: `author → bind → execute | escalate`; `leave_unbound → execute`.

### 6.5 The outcome mapping (ADR-084 amendment)

`verification_verdict` over rows read through `kb/result_outcomes` (stored outcome wins; a legacy step row reads by
its scenario row); one home for the worker's `decide` and the app's finalizer.

| Story cases | Decision | Card |
|---|---|---|
| every story case Passed | `passed` | Done (proposals prepared) |
| any Failed **and** the triage classed it `product` | `failed` | Implementation, with the defects |
| any Blocked / Unverified / Stale, none Failed | `blocked` | the gate (never Implementation); Stale cases named for revalidation |
| a failed row the triage classed `script` | the case reads Unverified (script defect, marked broken) | per the rest of the table |
| a failed row classed `blocked` | Blocked / infrastructure | the gate |
| no story case ran | `blocked` | the gate |

**Finalizer (`chat/story_verification_finalizer.py`):** adds the routed rows via `_graph_rows`, records
`totals.run_status` (L-120), stores the terminal state before the move (L-093), and `_refusal` re-checks the card move
against the stored rows: Done needs every story case Passed; Implementation needs a Failed product defect unless the
person sent it back (`sent_back`) or accepted. A refusal is stored as `refused` in the stage folder's `result.json`
(returned by `StoryVerificationService.view`) and logged once (m1).

### 6.6 Tests and gates

- genesis new tests: `test_verification_flow.py` (`test_check_bindings_kinds`, `test_overlay_unbound_rules`,
  `test_the_verdict_table`, `test_a_blocked_case_lists_its_outcome_and_cause_for_the_gate`,
  `test_bindings_agree_disagree_and_unbound_on_the_real_index`,
  `test_generate_routes_the_bound_and_unbound_cases_and_the_verdict_reads_the_routed_rows`);
  `test_story_verification.py` (`test_a_routed_verification_stores_its_route_rows_and_moves_the_card_by_them[product|script]`
  through the real `RunManager._finalize`, `test_a_blocked_story_never_goes_to_implementation_unless_the_person_sent_it_back`
  incl. the stored `refused` and one log, `test_a_passed_decision_needs_every_story_case_passed`,
  `test_the_launch_refuses_a_runtime_without_routes`,
  `test_an_older_story_verification_workflow_is_refused_before_the_card_moves`,
  `test_the_inputs_carry_the_flow_graph_and_the_target_screens`); `test_test_design_store.py`
  (`test_finalize_and_topup_store_the_target_screen_with_kb_confirmed_uuids_only`).
- genesis-workflows new tests (14): the screen-first rules and feature 6's shapes, no new cases, the critic and case
  prompt, the two top-up add-step tests; `test_decide_from_genesis_verdict`, the binding rows and prompt, bind →
  execute, every binding-gate answer through the compiled graph (`genesis.testing.escalation`), Leave unbound only at
  the binding gate, the decide prompt's causes and Stale cases.
- **Gates at the heads:** genesis pytest (deselecting `test_config.py::test_server_readiness_probe`, the known docker
  hang) **2718 passed**, 4 skipped (reviewer, round 2; the dev's run had 2717 + one flake of
  `test_run_liveness.py::test_live_reconnect_that_missed_nothing_gets_no_resync`, untouched Phase 55 code, 5/5 alone,
  backlog §5); `ruff check genesis` clean; web vitest 95 files / 1302, typecheck clean, lint 0 errors (20 warnings);
  out-of-tree `vite build` identical to `web/static` (no bundle commit; only types and fixtures changed).
  genesis-workflows pytest **721**, `validate_library` 19, `validate_skills` 5. The R2-m2 test was mutation-checked on
  a copy (the round-2 condition fails it).

### 6.7 Review

`reviews/57-09-review.md`. Round 1 NEEDS_CHANGES (M1 routed finalizer untested; m1 refusal only in the log; m2
version skew; m3 duplicate step in the goldens; m4 top-up could make a scenario span screens; m5 As built; n1–n4).
Round 2 SHIP (M1, m2, m3, m4, n2 fixed; n1, n3, n4 accepted to backlog §3; new minors R2-m1, R2-m2). Round 3 SHIP
(R2-m2 fixed; R2-m1 routed to 57-11, backlog §4; nit R3-n1, one blank line in `test_workflow.py`).

### 6.8 Decisions and deviations

1. **Deviation (accepted by the reviewer): no apwt subcommand allowlist.** §3's premise, inherited from 57-04 §6.10,
   was wrong: Genesis has no apwt subcommand allowlist (a browser agent node trusts Kiro's shell as a whole,
   `NODE_BUILTINS`; ADR-083 accepts that risk until Phase 52). Only the skill lists `fingerprint` (read-only, widens
   nothing). The L-088-style guard is filed as Phase 52 input (backlog §1).
2. **`unchecked` runs without asking.** A bound case whose screen or target screen has no KB-confirmed object (a NEW
   interface, a screen whose stubs resolve to nothing, a pre-57-09 case with no target screen), or that is checked at
   `@start`, runs: nothing can disagree. Only `disagree`, `unknown_state` and `unbound` pause the run. §3 did not say
   this.
3. **An overlay script without `at` is refused** by `v_author`; committed legacy scripts still run on the legacy
   adapter.
4. **A bound or unbound case routes its scenario** to the graph adapter; a scenario of legacy scripts only stays on
   the legacy adapter.
5. **Coupling:** verification cannot run until 57-13 vendors playwright-appian 0.4.0, and this app requires
   story-verification ≥ 0.3.0 (`MIN_WORKFLOW_VERSION`); the 0.3.0 workflows need genesis at or after `7a2f9578`.
   Release them together (L-057).
6. **Failed requires the triage class `product`** (the triage is the judge, ADR-084); a failure classed `script`
   reads Unverified and marks the case broken.
7. **The worker records the routed evidence** (arrivals and replays, `once=True` per step), so the finalizer's pass
   adds nothing.
8. **`screenReason` replaces `singleStepReason`.**
9. **"Record from the nearest known state"** exists only as gate text plus `nearest_state` in the rows; no action is
   built here (57-11).

### 6.9 Lesson candidates

1. Grep for a mechanism a spec names before planning around it (the "apwt subcommand allowlist" did not exist).
2. A normalizer over a blackboard copy must be idempotent: `_norm_existing` read only the raw key, so the already
   normalized copy lost every existing target screen and the m4 rule saw none.
3. A guard that re-checks a decision against stored rows must honour the person's gate answers (Send back, Accept),
   or it overrides them (L-106 applied to a finalizer).
4. A mutation check followed by `git checkout <file>` reverts uncommitted work in that file: mutate a copy, or commit
   first.

### 6.10 Code-map changes (for genesis-docs)

- New: `genesis/testexec/verification_flow.py` (`flow_graph_snapshot`, `overlay_binding_decls`, `check_bindings`,
  `needs_person`, `classifications`, `plan_keys`, `classify_rows`, `row_outcomes`, `verification_verdict`;
  `FLOW_GRAPH`, `BINDING_KINDS`).
- Changed: `testexec/verification.py` (`VerificationTools.bindings/flow_graph/targets/_route_plans/routed_rows/
  verdict`, `generate` routing); `testexec/verification_service.py` (`_flow_graph`, `_workflow_problem`,
  `MIN_WORKFLOW_VERSION`, the 0.4.0 runtime refusal); `chat/story_verification_finalizer.py` (routed rows,
  `run_status`, `_refusal`, stored `refused`); `kb/testdesign.py` (`_design_target_screen`, Finalize/top-up write
  `target_screen_json`); `services/testdesign_stage.py` (`validate_design` target screen); web
  `types/testdesign.ts` (`ProposedCase.targetScreen`) and fixtures.
- genesis-workflows: `test-design-analysis` 0.3.0 (`_spans_screens`, `_add_step_problems`, `_norm_target_screen`,
  critic (6)); `story-verification` 0.3.0 (`bind`, `leave_unbound`, `open_bindings`, `decide_from`, the `bind` gate
  registration); `skills/genesis-test-authoring` 0.5.0 §8.

### 6.11 Notes for 57-10..57-13

- **57-11 (pages):** show the case's `target_screen`; the bind rows (`bindings.json`, `authored.json` `unbound`); the
  stage's `refused` (**R2-m1**: `refused?: string` on the verification result type, one line under the Result badge
  in `workbench/VerificationSection.tsx`, a vitest with axe, rebuilt `web/static/`); a **Record from the nearest known
  state** action (today only gate text + `nearest_state`); link routed attachments (backlog §2).
- **57-12 (acceptance):** needs playwright-appian 0.4.0 in the workspace and the 0.3.0 workflows installed on the
  acceptance server (L-033); check a real author binding from `flow-graph.json`, `apwt fingerprint --json` on a real
  session, the bind gate's answers in the browser, a routed product defect → Implementation, and a refused move.
- **57-13 (release):** release genesis first (the 0.3.0 workflows need genesis ≥ `7a2f9578`, and the app refuses
  story-verification < 0.3.0); vendor playwright-appian 0.4.0.

## Context manifest

```toml
areas    = ["features-stages", "browser-testing"]
adrs     = ["ADR-078", "ADR-079", "ADR-084"]
lessons  = ["L-042", "L-064", "L-076", "L-083", "L-093", "L-095", "L-106", "L-115", "L-120"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/adr-drafts.md", "tracker:specs/phase-49-test-design/49-01-findings.md"]
code     = ["genesis-workflows/workflows/test-design-analysis/**", "genesis-workflows/workflows/story-verification/**", "genesis-workflows/skills/genesis-test-authoring/**", "genesis/genesis/kb/testdesign.py", "genesis/genesis/services/testdesign_stage.py", "genesis/genesis/chat/story_verification_finalizer.py", "genesis/genesis/api/testdesign.py"]
upstream = ["57-05", "57-06", "57-08"]
```
