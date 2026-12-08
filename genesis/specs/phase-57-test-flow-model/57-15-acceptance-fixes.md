# 57-15 — Fixes from live acceptance (57-12 part 2)

> **Status:** BUILT (genesis-dev, 2026-12-06): every in-scope fix built and committed locally; review **SHIP**
> (§5.8). The 57-12 part-3 re-run found P3-F1 in F5's replay spec and reversed F7's "replace" (D53); both are fixed
> in **57-16**.
> Repos: genesis (`web/src/features/testing/flow/**`, `testexec/**`, `kb/**`),
> genesis-workflows (`workflows/action-capture/**`, `skills/genesis-test-authoring/**`), playwright-appian (`src/recorder/**`
> for F6 only, if needed). Parent: `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-12 part 2
> (NEEDS_CHANGES), before the 57-12 re-run. The findings, causes and suggested fixes are in
> `reviews/57-12-review.md` "Part 2 — live acceptance"; this sub-spec fixes what is built and states the two decisions
> (D50, D51). Each fix gets a regression test that fails on the old code (mutation-checked on a copy, L-110).

## 1. Fixes

| # | Owner | Fix |
|---|---|---|
| F3 (blocker) | 57-11 | Keep the graph a layout was made for beside the layout and render only a matching pair (`keepPreviousData` paired an old layout with a new `groupById`, `FlowCanvas.tsx:265`); rerender regression test for opening a group that is not a neighbour, *Application overview* and the other interactions the user hit. While there: D31's dimmed neighbour cards appear only for groups joined by an edge (`flow_views.py:168`) — show every other group dimmed, as approved. |
| F1 | 57-07 | The prompt (`graph.py:1283`) says "screen **key**, never its proposal id"; the problem message (`:1093`) names the expected key; fixture with S-id refs refused. |
| F2 | 57-07 | `recording.py:478-492`: call `sync_lib` before `head()` at capture launch (as `compose.py:212`), so a pre-57 workspace scans with the current scanner; test with a pre-57 workspace. |
| F4 | 57-07 | Document (prompt + skill) and accept a **reused screen that gains a state** from a mark: the mark becomes a new state on the stored screen, never a new screen file or a screen `update`; fixture of captures 10/11/13/14's shape. |
| F5 | 57-07 + 57-08 | A Record-from-here capture's replay first runs the same route module to the start state, then the recording; test with no heal. |
| F6 | 57-04 + 57-07 | The trace records the opener of a new tab (`pageIndex` + the opening action); action-capture either follows the new tab in the replay or refuses the proposal with "stay in one tab" — the dev picks the one the recorder and replay can support, and the review says it plainly; the healer is told about the tab, not left to misdiagnose. |
| F7 | 57-07 | A `reuse` whose code does not declare the proposal's `from`/`to` (a pre-57 action, or an action reused from another state) is not accepted as is: it becomes an `update` that writes the literals (program check, flag in the review); test that the index then has the transitions. |
| F8 | 57-07 (+ 57-08/57-14 reads) | **D50:** mark actions whose from-state is reachable only through another role's transition *needs another role's data*; skip their standalone replay without failing; say so in the review; they enter as *accepted*; the first routed/pack run that passes them records the replay and verifies them. Test both halves. |
| F9 | 57-07 + 57-08 | **D51:** drop and flag any proposed landmark that contains a value typed in the same recording; fixture with a typed PIID in a heading. |
| Obs. | 57-08 | A thrown error in a transition is labelled `infrastructure` (`routed.py:426`) even when a route value caused it: classify by the same rules as ride-along (57-10 §6.4), so a route-value or assertion error is not reported as infrastructure. |

**Not in this sub-spec:** F10 (the overview coverage overlay opening and highlighting the groups a pack's flows pass)
is the user's later-phase change, filed in the backlog; story-verification acceptance (D49).

## 2. Rules

m0031 is frozen (D47): any schema change goes into **m0032** (forward-only, through the runner, tested on online-backup
copies of main (v31) and userb (v30), L-125). Don't restart userb; main's code runs as is (D47). QA rules unchanged
(ADR-082, D48 for the re-run).

## 3. Gates

genesis pytest + ruff; web lint/typecheck/test, `npm run build` and `web/static` committed separately (L-089);
genesis-workflows `validate_library`, `validate_skills`, pytest; playwright-appian lint/typecheck/test if F6 touches it
(no version bump: 57-13 releases v0.4.0).

## 4. Re-run (57-12 part 3, with the user)

After genesis-review SHIPs this diff: re-run A2, A4, A5 (incl. the user's judgement of the pack screens), A9 (the
cross-role run end to end), A18 and A20 on the kept store copy (`~/.genesis-57-12`) or a fresh one.

## 5. As built

*(genesis-dev, 2026-12-06, sessions 1–2. Bases: genesis `ca6b158e`, genesis-workflows `4499b7d`, playwright-appian
`408441d`. No push, no tag. The fleet was not restarted (main :8760 and userb :8761 untouched), QA and merge-assist-dev
were not touched, `~/.genesis-57-12` was not touched. No live check was run: that is 57-12 part 3.)* **Status: built,
all ten fixes in scope done (F3, F2, F1, F4, F9, Obs in session 1; F7, F5, F8, F6 in session 2); review: see §5.8.**

Baseline before any change (L-110): genesis `pytest -q -p no:warnings --deselect
tests/test_config.py::test_server_readiness_probe` → **2769 passed, 4 skipped, 1 deselected** at `ca6b158e`.

### 5.1 Commits (local, not pushed)

| Repo | Commit | What |
|---|---|---|
| genesis | `50c4ca3b` | F3 (FlowCanvas pair + `_neighbour_cards`), F2 (`recording.py` sync_lib), F9 (typed-value landmarks), Obs (`routed.py` cause); tests + routed golden |
| genesis | `531a58fc` | `web/static` for `50c4ca3b` |
| genesis | `c5769b6c` | F7, F5, F6 and F8 (Genesis side + Record dialog); tests |
| genesis | `a6ebacdb` | `web/static` for the Record dialog |
| genesis | `3ca4494f` | review M1, M2, M3, m2, m3, m5, n2, n3 |
| genesis | `86c90fda` | `web/static` for the skipped-replay badge |
| genesis | `3b75108b` | re-review r-m1 (the `start_route_failed` review warning) |
| genesis-workflows | `b282bcf` | F1, F4; action-capture 0.4.0→0.5.0, genesis-test-authoring 0.5.0→0.6.0 |
| genesis-workflows | `a7fab13` | F5, F6, F8 (action-capture 0.5.0), skill: one tab, another role's data |
| genesis-workflows | `142df28` | review m1, m4, n4 |
| genesis-workflows | `9704c89` | re-review r-m1 (gate and result name a failed start route), r-n1 |
| playwright-appian | `d60354a` | F6: the v2 trace's `tabs[]` with the opener (D-121); no version bump |
| playwright-appian | `7f43b73` | review m6: the real-browser popup test checks `trace.tabs` |

### 5.2 Each fix, with its test and mutation result

Every mutation was made on a backup under `/tmp/f3-mut/` and the fixed file copied back (`cmp` checked); never with
git checkout.

- **F3 (blocker) [57-11].** `FlowCanvas` keeps `{graph, layout}` in one state value and derives every node and edge map
  from `laid.graph`, never from the incoming prop. Under `keepPreviousData` the canvas stays mounted across a group
  change, so the old code paired a new `groupById` with the previous layout's boxes and `.get(id)!` threw. Dimmed
  neighbours: `flow_views._neighbour_cards` returns every other top-level group when a group is open (D31), the
  landing keeps only the edge-joined ones. Tests: `FlowCanvas.test.tsx` "re-rendering to a different group does not
  crash on the previous layout"; `test_flow_api.py::test_an_opened_group_dims_every_other_top_level_group_not_only_edge_joined`.
  Mutation: `lg = graph` → the rerender throws; the old neighbour rule → group C missing.
- **F2 [57-07].** `RecordingService._analyse` runs `ws.sync_lib` before exporting HEAD (as `compose.py:212`). Test:
  `test_capture_launch_brings_lib_up_to_the_template_before_exporting` (a pre-57 placeholder `lib/`). Mutation: the
  checkout keeps `export {};`.
- **F1 [57-07].** `flow_problems` names the screen key when an action's `from`/`to` uses a screen proposal id
  (`S2:open` → write `'evaluation-summary:open'`); the v2 prompt says "screen key, never its proposal id". Tests:
  `test_f1_an_s_id_in_from_to_is_refused_and_names_the_screen_key` and a parametrize case. Mutation: fails.
- **F4 [57-07].** The prompt and the skill say a mark on a reused screen is a new state inside the reuse proposal,
  never a new screen file or a screen `update`. Test: `test_f4_a_reused_screen_gains_a_state_from_a_mark_is_accepted`
  (the shape of captures 10/11/13/14 passes the rules). A prompt/skill fix: the test guards the accepted shape.
- **F7 [57-07].** `capture_checks.reuse_edges_to_write` compares each `reuse` action's proposed `from`/`to` with the
  index's transition for that action. At apply (`ProposalService._reuse_edges_as_updates`) a mismatch becomes an
  `update` whose `applied_code` is the library file with the literals written by `flow_model.set_action_edge` (only
  the `defineAction` meta object is edited: an existing literal keeps its quote, a missing one is added after the
  brace; a non-literal `from`/`to` or a file with no `defineAction({` is refused with 400). `code` stays the text the
  replay ran and `code_sha256` its replay hash, so a passing replay still proves it (only the literals differ, as a
  57-07 rename). The apply's warnings and, at finalize, a capture warning `reuse_edge_written` say so plainly. Tests:
  `test_f7_a_reused_action_without_from_to_is_saved_with_them_and_the_index_gets_the_transition` (a pre-57 action:
  after apply the file has the literals, the body is untouched, the index has the transition, the item is Ready);
  `test_f7_set_action_edge_replaces_or_adds_only_the_meta_literals`;
  `test_f7_a_reuse_whose_code_lacks_the_transition_is_said_in_the_review`. Mutation (no conversion): the end-to-end
  test fails.
- **F5 [57-07 + 57-08 §3b].** At Stop a v2 trace with `start_state` gets `RecordingService.start_route`: the planner's
  same one-role route (`RouteService.route_to`), each step with its file, the inputs it sets and the runtime inputs
  an earlier output fills, written as `start-route.json` (input `start_route_path`). A route that no longer exists
  fails the capture with the reason. action-capture 0.5.0's `replay_spec_ts(start_route=…)` runs it first (actions by
  their `meta.key`, setups by their default export); without a route the spec is byte-identical. Record from here
  needs action-capture ≥ 0.5.0 (`ROUTE_WORKFLOW_VERSION`, L-053). Tests: genesis
  `test_f5_a_record_from_here_capture_gives_its_run_the_route_to_the_start_state`,
  `test_f5_f8_an_older_action_capture_refuses_record_from_here_and_other_role_data`; workflow
  `test_f5_the_replay_spec_runs_the_start_route_before_the_recording`,
  `test_f5_a_record_from_here_replay_starts_at_its_start_state_with_no_heal`. Mutations: no route passed → the
  workflow test fails; `start_route = None` at Stop → the genesis test fails.
- **F6 [57-04 + 57-07].** Chosen: **refuse** ("stay in one tab"). The replay drives one page and an action's code has
  no way to follow a popup, so following the tab would need new action-authoring and replay support; refusing is
  what the recorder and replay support today. playwright-appian: the v2 trace gains an optional `tabs[]`
  (`page_index`, `opener_index` from `page.opener()`, `opened_after_action` placed like a mark, `at`), only when a tab
  opened (D-121, BIBLE §1.5: additive, no bump). Genesis `capture_checks.new_tab_problem` refuses at Stop, before any
  agent turn or QA replay, when an action ran in a tab ≥ 1, naming the opening action; the workflow refuses the same
  in `generate`. A tab that opened with nothing done in it is not refused: the outline lists it and the segment and
  heal prompts say so, so the healer is told, not left to guess. Tests: apwt `landmarks.test.ts` (listed with opener
  and opening action; absent when none; `page_index ≥ 1`); genesis
  `test_f6_a_flow_that_went_on_in_a_new_tab_is_refused_naming_the_opener`,
  `test_f6_a_recording_that_went_on_in_a_new_tab_fails_at_stop_before_any_run`; workflow
  `test_f6_a_tab_with_the_flow_in_it_is_refused_and_an_idle_tab_is_told_to_the_agents`. Mutations: no `tabs` key,
  no Stop refusal, no `generate` refusal → each fails.
- **F8 (D50) [57-07 + 57-08/57-14].** Genesis puts `other_role` in the run's `graph.json`: `states` =
  `capture_checks.other_role_only_states` (what the recording's role cannot reach alone from `@start` but another
  role's transition reaches), and `whole_recording` = the person's own signal from the Record dialog ("This flow
  continues another role's data", API `other_role_data`, stored on the capture's request). action-capture
  `other_role_proposals` marks each action from such a state and every one after it, or all of them; their replay is
  skipped (`status: skipped`, `needs_other_role`), never failed; with nothing left the replay is `skipped`, the
  verification report is ok (nothing to heal) and the result is not `unverified`. The finalizer adds the capture
  warning `needs_other_role` ("skipped (not failed) … Unverified, never Passed"). Apply records no replay for them,
  so their transitions enter accepted and the items stay Draft; the first routed or pack run that passes the step
  records the replay and verifies the transition (existing `record_evidence`). Tests: genesis
  `test_f8_d50_other_role_only_states_and_the_review_words`, `test_f8_graph_json_names_what_needs_another_roles_data`,
  `test_f8_d50_a_transition_not_replayed_at_capture_is_verified_by_the_first_pack_run_that_passes_it` (both halves:
  Unverified before, verified after the pack run); workflow `test_f8_the_actions_that_need_another_roles_data`,
  `test_f8_a_recording_on_another_roles_data_skips_its_replay_without_failing`,
  `test_f8_only_the_actions_from_another_roles_state_are_skipped`; web `library.test.tsx` "57-15 F8 (D50) …"
  (with axe). Mutations: no skip, no states, no `whole_recording`, no `other_role_data` in the body → each fails. The
  pack-run half pins behaviour that already existed (no new code there), so it has no mutation.
- **F9 (D51) [57-07].** `typed_values` (the trace's `input`/`set_value`/`select` values, trimmed, ≥ 2 characters);
  `drop_typed_landmarks` drops a heading, section or overlay containing one before the identity checks; a capture
  warning `landmark_is_typed_value`. Tests: `test_f9_a_landmark_that_is_a_value_you_typed_is_dropped_and_flagged`,
  `test_a_structural_heading_that_is_not_typed_is_kept`. Mutation: fails.
- **Obs [57-08].** A thrown transition error is classified like a ride-along (57-10 §6.4): `isInfrastructure(e) ?
  'infrastructure' : 'assertion'`. Test:
  `test_obs_a_transition_route_value_error_is_assertion_only_a_real_infra_error_is_infrastructure`; routed golden
  regenerated. Mutation: fails.

### 5.3 m0032

None. No fix needed a schema change (m0031 stays frozen, D47). The new facts live in files (`start-route.json`,
`graph.json`'s `other_role`), the capture's existing `request_json` and its proposals document.

### 5.4 Gates

- genesis (session 2 head): full `pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe`
  → 2784 passed, 4 skipped at `a6ebacdb`; the later heads are in §5.9; `ruff check genesis` clean. (`tests/test_capture_apply.py` keeps its 17 pre-existing `F811`s from the
  fixture-import pattern; the gate is `ruff check genesis`.)
- web: `tsc --noEmit` clean; `eslint .` 0 errors (the 20 known warnings); `vitest run` **103 files / 1384 passed**;
  `npm run build` committed separately, and a fresh rebuild left the tree clean (L-089).
- genesis-workflows: `validate_library` 19, `validate_skills` 5 (strict front matter), `pytest workflows` **730**,
  ruff clean.
- playwright-appian: `npm run lint` clean (prettier fixed two files), `typecheck` clean, `npm run build` then `npm
  test` **102 files / 1501 passed** (one full run had 2 failures in real-browser CLI tests, `agent-act` `--json`
  "Unexpected end of JSON input", which passed on the next two runs: timing under load, unrelated to the recorder).

### 5.5 Decisions / deviations

- **F6: refuse, not follow** (above). The healer is told about an idle tab; a flow that continued in a new tab never
  reaches an agent. The person records again in one tab (open the link in the same tab).
- **F8: two triggers for D50.** The graph rule as D50 words it, plus the person's explicit signal at Record. The A9
  R2 shape (the specialist starts at its own home and finds the officer's task by search) is invisible to the graph
  rule: every specialist state is reachable from the specialist's `@start` by the specialist's own transitions, and
  the graph has no "needs the output of" link (57-08 known limit 6). Without the signal the re-run would fail A9 the
  same way. Additive (an optional API field and a checkbox), deterministic, and the person decides, as with marks.
  **Flagged for the reviewer and the user.**
- **F7: a reuse reused from another state also becomes an update**, as the spec says, and its stored transition is
  replaced (an action declares one `from`/`to`). Both the review warning and the apply warning say "replaced".
  **Flagged for the reviewer.**
- **F9 and the F7/F8 notes are capture warnings, not flags**: they never block Accept (D51 says dropped and flagged in
  the review, not resolved), so no `CAPTURE_FLAG_KINDS` entry, resolution or web type was added; warnings are
  `{kind, message}` and the review shows every kind.
- **Record from here and the other-role option need action-capture 0.5.0** (L-053): an older one would ignore the
  route and the marking.
- genesis-test-authoring's `skills-registry.json` lagged at 0.4.0 while `SKILL.md` read 0.5.0 (pre-existing); both
  now read 0.6.0.
- No ADR deviation.

### 5.6 Lesson candidates

1. A query keyed by what you open (`keepPreviousData`) hands a still-mounted child the next inputs while its derived
   state still describes the previous ones: keep the input beside what was derived from it and render only a
   matching pair (F3).
2. A "taken from the read" check cannot see typed data: the read honestly contains what the person typed, so compare
   landmarks with the recording's typed values (F9, D51).
3. A graph without "needs the output of" links cannot tell that a recording depends on another role's data; when the
   program cannot know, ask the person once, at the point where they know (F8).
4. When an index derives from files, a "reuse as is" must check that the file still declares what the reuse claims,
   or the index silently lacks it (F7).
5. A guard keyed on a record's kind ("only a `reuse` is checked") stops guarding when a later step converts that kind;
   list every guard that reads the field you rewrite before converting (review M1; L-094's kind).
6. A wrapped edit to agent-written code must parse what it edits: a key search that does not skip strings rewrites a
   name instead of the key (review m3).

### 5.7 Notes for the 57-12 re-run (part 3)

- Install action-capture **0.5.0** and genesis-test-authoring **0.6.0** on the acceptance copy, and the playwright-
  appian build with D-121 (`d60354a`) in the copy's workspace (proof-only, as before; 57-13 releases it).
- A9 cross-role: record R2 (the specialist) with **"This flow continues another role's data"** ticked; its replay is
  skipped and the review says so; the pack run then verifies it. Check the PIID heading is dropped (F9 warning).
- A4: Record from here now replays from the start state with no heal (F5); the refusal on a wrong screen is still to
  run.
- A20 / A2: from/to use screen keys (F1); a reused screen gains its marked states (F4); a pre-57 reused action is saved
  with its from/to (F7, warning in the review).
- A5: open groups that are not neighbours, *Application overview*, and the other interactions (F3); every other group
  shows dimmed.
- A9 *Go to evaluation*: a flow that continues in the new tab is refused at Stop with "stay in one tab"; record it in
  one tab.
- A18: the two concurrent applies are still to run.

### 5.8 Review (`reviews/57-15-review.md`)

- **Round 1 (whole diff, genesis `ca6b158e→a6ebacdb`, workflows `4499b7d→a7fab13`, apwt `408441d→d60354a`):
  NEEDS_CHANGES.** No blocker. Majors: **M1** a data setup that used an F7-converted reuse skipped the 51-16 m-2
  staleness guard (L-110); **M2** F9 turned a data-titled dialog into "no dialog" (`overlay: None`); **M3** a failing
  `sync_lib` at Stop left the capture `recording` (L-107). Minors m1 (D50 rule over-skips what the recording itself
  reached), m2 (skipped replay shown red, L-094), m3 (`set_action_edge` not string-aware), m4 (a failing start-route
  step blamed on P1), m5 (short typed values), m6 (`noteTab` untested in a browser); nits n1–n4. The reviewer
  **accepted** the flagged decisions: F6 refuse, F7 replacing a moved transition, F8's person signal.
- **Fixes** (each with a test, each mutation-checked through `/tmp/f3-mut/mutate_r2.py` / `mutate_wf.py`, files
  restored by byte compare): M1 `_stale_reuses` compares the code read at apply with the replay hash for an
  `edge_written` update; M2 `{present: true}`; M3 `sync_lib` wrapped → `_fail`; m1 a state the recording reached
  itself is its own; m2 neutral badge "(another role's data)" + types; m3 `_top_level` blanks strings, comments and
  nested brackets; m4 `route_failed` → `verify_report` targets `start-route` and the heal prompt says the proposals
  never ran; m5 whole words, ≥ 3 characters; m6 `recorder-pages.test.ts` asserts `trace.tabs` (3 stable runs; fails
  without `noteTab`); n2 `CaptureRequest.from_state`/`other_role_data`; n3 line break; n4 `tab_notes` once.
- **Re-review (the delta): SHIP.** No blocker or major. New: **r-m1** (minor) neither the gate nor the review said a
  start route failed; **r-n1** a missing report read as a route failure; **r-n2** the M1 test calls the method, not a
  full apply. Fixed after the SHIP (small, each with a test): r-m1 — `_escalate_prompt` names the route step and
  says Retry cannot fix a stored action, `result.replay` carries `route_failed`, Genesis's finalizer adds the
  `start_route_failed` capture warning; r-n1 — `route_failed` only when a route step failed or the route ran and
  stopped before the recording's steps (its test fails on the round-2 rule). Filed: the core "escalate at once" flag
  (backlog §10), the end-to-end M1 test (§11), the accepted m5 residue (§12).

### 5.9 Final gates and the last commits

- genesis at the final head: full `pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe`
  at `3b75108b` → **2787 passed, 4 skipped, 1 deselected** (baseline 2769); `ruff check genesis` clean. (Round-2 head `86c90fda`: **2787 passed, 4 skipped** — also
  the reviewer's count.)
- web: `tsc` clean, `eslint` 0 errors (20 known warnings), `vitest` **103 files / 1385 passed**; `web/static`
  committed separately each time, a fresh build left the tree clean (L-089; the reviewer's `diff -r` identical).
- genesis-workflows at `9704c89`: `validate_library` 19, `validate_skills` 5, `pytest workflows` **734**, ruff clean.
- playwright-appian at `7f43b73`: lint, typecheck and build clean, `npm test` **102 files / 1501 passed**.

## Context manifest

```toml
areas    = ["browser-testing", "web-shell"]
adrs     = ["ADR-081", "ADR-082", "ADR-083"]
lessons  = ["L-015", "L-034", "L-076", "L-083", "L-105", "L-107", "L-110", "L-115"]
docs     = ["tracker:specs/phase-57-test-flow-model/reviews/57-12-review.md", "tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-07-recording-and-capture.md", "tracker:specs/phase-57-test-flow-model/57-11-flow-map-and-pages.md"]
code     = ["genesis/web/src/features/testing/flow/**", "genesis/genesis/testexec/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-07", "57-08", "57-11", "57-14"]
```
