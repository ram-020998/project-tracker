# Phase 57 — follow-ups and deferred items

> Created during the Phase 57 build (57-09, 2026-12-04). Build findings and deferrals the sub-phases deliberately did
> not do. Items reference `specs/phase-57-test-flow-model/57-01-findings.md` and the sub-spec As builts.

## 1. An apwt subcommand guard for browser agents (Phase 52 input; 57-09 review deviation)

57-04 §6.10 and the 57-09 spec assumed Genesis keeps an "apwt subcommand allowlist" that `fingerprint` had to join.
None exists: a browser agent node trusts Kiro's shell as a whole (`genesis_core/nodes/agent.py` `NODE_BUILTINS`) and
reaches apwt through the program-owned prefix `cd <checkout> && PLAYWRIGHT_APPIAN_HOME=… npx --no-install apwt -s
<session>` (`integrations/apwt/client.py` `agent_prefix`). ADR-083 records the unrestricted shell as an accepted risk
until Phase 52 (agent runtime isolation). 57-09 only added `fingerprint` (read-only) to the `genesis-test-authoring`
skill.

If Phase 52 adds a per-command guard instead of (or beside) isolation: a command-parsing PreToolUse check (L-088, not
prefix globs) that allows only the prefix plus the read and act subcommands the skills name (`snapshot`, `fingerprint`,
`record-start`/`record-stop`, the component commands), refuses `open`, `login`, `attach`, `state-save`, `state-load`,
`close` and any other host, and is tested with a bypass corpus and a positive corpus.

## 2. Routed verification evidence in the story report (57-09)

A routed instance's screenshots and traces stay in the Playwright report folder; `results.json` and the verification
report link attachments only for legacy (`scn:`) scenarios, and a heal re-run moves the earlier report to
`report-pass<n>` without carrying the routed attachments (51-09 M1's `carry_attachments` covers legacy only). The
route steps (`routed.json`) carry the error text. Link each failed route step's attachments when the route-step
results gain them (57-11's run views are the natural reader).

## 3. Small 57-09 review nits left as they are

- `VerificationTools.targets` (by key) and `RouteService._targets` (by id) both read `target_screen_json`.
- The grep/tag assembly in `VerificationTools.generate` repeats `TestExecutionService.orchestrate`'s; a helper in
  `testexec/routed.py` would keep the two equal.
- `TestDesignStore._insert_case` writes `target_screen_json` only when set, so a seed of a pre-m0031 store (the m0027
  upgrade test) still inserts through it.
- `genesis-workflows/workflows/test-design-analysis/tests/test_workflow.py`: one blank line, not two, after
  `test_topup_add_steps_into_a_scenario_that_already_spans_screens` (review R3-n1).

## 4. Show a refused verification move (57-09 review R2-m1; route to 57-11)

Since 57-09 m1 the finalizer stores the reason a card move was refused as `refused` in the stage folder's
`result.json`, and `StoryVerificationService.view` returns it, but the web never reads it:
`workbench/VerificationSection.tsx` shows only the red Result badge while the card stays in Verification. Fix: add
`refused?: string` to the verification result type, render one line under the badge ("The card stayed in
Verification: {refused}"), add a vitest with an axe check, rebuild and commit `web/static/`.

## 5. A timing flake in the run-liveness SSE test (pre-existing, Phase 55)

`tests/test_run_liveness.py::test_live_reconnect_that_missed_nothing_gets_no_resync` failed once in a full genesis run
during 57-09 (`[] == ['run.final']`), passed 5/5 alone and with its file, and passed in the reviewer's full run. No
57-09 commit touches `genesis/runs` or the routes. Give the test a deterministic wait for the `run.final` frame.

## 6. A "needs the output of" marker on a transition (57-10 D41 follow-up, review m1)

D41 lets a walk route hand back to a role it already used, but the walk still never takes the same transition twice
and cannot tell a return that needs the earlier role's data from another branch of that role. Three limits follow:
- a return path that re-uses a transition from the role's earlier path (e.g. the officer's `@start → list:open` before
  and after the approver acts) is a second route on fresh data, not a hand-back;
- after the other role acts, a hand-back may run the role's other branch on the same data. Harmless when it is a read
  (the officer's list page); a false result when it is a mutating alternative (cancel or update on the record just
  submitted), pinned by `test_known_limit_a_hand_back_after_the_other_role_acts_may_run_another_branch_on_the_same_data`.
  So a walk's `request_cost` is one per route, not an upper bound;
- a walk session must act (no two hand-offs in a row, 57-10 As built §6.13), so when the role's other branch takes the
  hand-back first, the step that needs the earlier data (see the approved result) is its own route on fresh data
  again (pinned by `test_known_limit_a_hand_back_spent_on_another_branch_leaves_see_result_on_fresh_data`).

A per-transition marker ("needs the output of …", the counterpart of D36's missing "creates" marker) would let the walk
route a return through the earlier data only, and make `request_cost` exact. Needs a findings decision first.

## 7. Execution statuses have no web/backend parity test (57-12 part 1 re-review; pre-existing)

The web copies the execution statuses by hand, and nothing compares them with `VALID_EXECUTION_STATUSES`. Phase 57 did
not add an execution status (Unverified and Stale results read as execution `blocked`, 57-08 §8.4), so this is a
pre-existing gap of the L-122 kind, not a Phase 57 regression. Fix: write the list into `outcomes.json` from the backend
test, derive the web type from a const array, and compare both ways in `phase57-contract.ts`, as 57-12's fix did for
execution kinds and schedule target types.

## 8. The executions-list fixture holds only an adhoc row (57-12 part 1 re-review)

`web/src/test/fixtures/testing/executions*.json` lists one adhoc execution. Record it again from a real response that
also holds a scenario run and a `regression_pack` run (L-011), so the list view's contract covers every kind.

## 9. Pack coverage overlay on the application overview (57-12 F10; the user's later-phase change)

On the Flow map's application overview, a pack's *Regression coverage* overlay neither opens nor highlights the groups
its flows pass. The user asked for this as a change in a later phase (not a Phase 57 fix): with a pack picked, the
overview highlights every group a flow of the pack passes, and opening one shows the pack's route through it.
