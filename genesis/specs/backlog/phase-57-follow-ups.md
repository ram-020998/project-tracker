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

## 10. Let a verification report escalate at once (57-15 re-review r-m1; genesis-core)

When a Record-from-here replay fails on its route to the start state (57-15 F5), no proposal ran, so a heal or a
re-segmenting cannot help: the fault is a stored library action or its QA data. action-capture 0.5.0 says so in the
heal prompt, the gate and Genesis's review, but genesis-core's `attach_healing` still routes any not-ok report to the
heal agent, and any answer other than `patch` becomes the one restart. So the case costs one heal turn, one `segment`
re-run and one more QA replay before the gate. Fix: a report flag (e.g. `escalate: true`) that `_pick_verify` routes
straight to the standard escalation gate (ADR-067, ADR-089), tested through the compiled graph; then set it from
`verify_report` when `route_failed`.

## 11. An end-to-end test of the 57-15 M1 staleness guard (57-15 re-review r-n2)

`test_f7_review_m1_…` calls `ProposalService._stale_reuses` on the converted shape. An end-to-end variant of
`test_f7_a_reused_action_without_from_to_…` would pin the wiring too: a v2 capture whose data setup uses a pre-57
reused action, the action's library file edited after the replay, then apply — the setup stays Draft and `proven` is
`[]`. The wiring was checked by reading `proposals.py` (apply replaces the converted proposals before `by_id`).

## 12. A chosen option that is also a heading word drops that heading (57-15 review m5, accepted)

D51's typed-value rule matches whole words of ≥ 3 characters, so choosing the option "Open" drops the heading "Open
items" (the capture review warns). If it bites, limit `select`/`set_value` values to whole-landmark matches.

## 13. Deprecate one start of an action (57-16 As built decision 2; D53 follow-up)

Since D53 an action may start from several states, but the inspector's Deprecate acts only on a screen or a state
(`graph_proposal` `deprecate` takes `<screen>` or `<screen>:<state>`). A start that no longer works goes stale, then
broken, through its evidence, and today the only way to remove it is to edit the action's `from` list in its file.
A per-pair Deprecate (or "Remove this start") would be a new graph operation: a proposal through the Library's review
and apply that drops one item from `from`, refuses the last one (deprecate the action instead), and rewrites or
breaks pack flows that use the pair. Needs a genesis-spec decision.

## 14. A new state under a deprecated stored state's key (57-16 review round 2 n2)

`reuse_map_problems`' check that refuses "a new state" under a key the stored screen already has (review m4) looks
only at live stored states. Mapping a capture state to "a new state" under the key of a *deprecated* stored state is
not refused; its marks attach to the deprecated state, and the index then raises `case_on_unusable_state`. Fix: check
against every stored key and say the state is deprecated. Non-blocking.

## 15. Add a missing upload file from the capture review (57-12 part 4 P4-m3)

A recorded upload replays through `fixture(<name>)` = `<workspace>/tests/resources/<name>`. 57-17 adds a review
warning naming the file and the folder; adding the file from the review itself (an upload into the workspace,
committed by Genesis, bounded and sanitized as ADR-035 does for run inputs) is left for later.

## 16. The role agents' shell guard let writes into a store copy through (57-12 part 4 observation; genesis-docs)

genesis-review's shell guard (L-088, `--write-root …/specs --write-root /tmp`) did not refuse `mkdir`, `sqlite3
.backup`, `rsync` and `chmod` into `~/.genesis-57-12c`, while it refused `cp` into the workspace. The writes were the
ones the user asked for, but the guard's claim is wider than its mechanism (L-131). For genesis-docs (agent-system):
add those commands to the guard's write parser with a bypass corpus and a positive corpus, and decide how a live
acceptance run gets its store-copy root (an explicit `--write-root` for that session).

## 17. One action whose branches differ by value (D61 option a)

D61 models a value that decides the branch (*Evaluation Method* = Best Value vs LPTA) as one action per value, each
with the deciding input locked, so the two copies must be kept in step. The cleaner model is one action whose
transitions differ by an input condition: (action, from, condition) → to, the planner setting the input to the
condition's value. It changes the transition key again (D53) and needs a schema change, so it was left out of Phase 57.
Revisit when several branch values per form make the copies costly.

## 18. App-wide badge contrast below 4.5:1 (57-20 As built deviation 17)

57-20's probe measures text contrast on the capture review page, where badge words now use the normal text colour on
the tone's tint. Elsewhere the shared warning and success badges read 4.16:1 and 4.27:1 in the light theme (about 330
uses). Fix the shared badge tones once (ADR-027 tokens, L-123), extend the probe's contrast check to every page it
visits, and re-run it at 1280/1440/1920 in both themes.

**Closed for the shared Badge by 58-03 (2026-12-03):** every tone's text is its `--<tone>-on-subtle` token, ≥ 4.5:1 on
the tint over surface-1 and surface-2 in every colour theme × mode (worst: warning 4.76, success 4.89; measured by
`web/src/styles/themes.test.ts` and in Chromium by `scripts/probes/phase58-03-themes.mjs`). The every-page probe at
1280/1440/1920 moves to 58-09.

## 19. Impact-driven test selection and conditional coverage measurement (D26, deferred)

Phase 57 modelled conditional coverage but does not measure it, and does not select tests by impact. Two deferred
items from D26 (57-01 §5): (a) **impact-driven test selection** — the KB links screens to design objects through
their URL stubs (ADR-095), so a changed object could pick the flows/cases whose screens depend on it; needs a findings
decision on the selection UI and how it joins `kb_dependencies` (ADR-079). (b) **Conditional coverage measurement** —
report which modelled conditions a route set actually exercised, beyond the state+transition coverage meters. Both
need a genesis-spec decision first. (The `test_server_readiness_probe` hang from 57-13 §7 is tracked with the two
run-liveness flakes in `specs/backlog/phase-58-follow-ups.md`.)
