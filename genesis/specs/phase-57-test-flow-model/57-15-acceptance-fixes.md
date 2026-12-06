# 57-15 — Fixes from live acceptance (57-12 part 2)

> **Status:** PARTIAL (genesis-dev, 2026-12-06) — 6 of 9 in-scope fixes built and committed locally (F3, F2, F1,
> F4, F9, Obs); F7, F5, F8, F6 remain (see §5.7 Resume note). Review not yet spawned (waits for the whole diff).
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

*(genesis-dev, 2026-12-06, session 1. Bases: genesis `ca6b158e`, genesis-workflows `4499b7d`. No push, no tag.
The fleet was not restarted; no live check was run — the live re-run is 57-12 part 3. **Status: PARTIAL — 6 of the
9 in-scope fixes done (F3, F2, F1, F4, F9, Obs); F7, F5, F8, F6 remain (resume note below). Review not yet spawned**
— it waits for the whole diff.)*

Baseline before any change (L-110): genesis `pytest -q -p no:warnings --deselect
tests/test_config.py::test_server_readiness_probe` → **2769 passed, 4 skipped, 1 deselected** at `ca6b158e`.

### 5.1 Commits (local, not pushed)

| Repo | Commit | What |
|---|---|---|
| genesis | `50c4ca3b` | F3 (FlowCanvas pair + `_neighbour_cards`), F2 (`recording.py` sync_lib), F9 (`capture_checks` typed-landmark drop), Obs (`routed.py` cause); tests + routed golden |
| genesis | `531a58fc` | `web/static` rebuilt for `50c4ca3b` (F3 FlowCanvas) |
| genesis-workflows | `b282bcf` | F1 (`flow_problems` S-id message + v2 prompt), F4 (prompt + skill); action-capture 0.4.0→0.5.0, genesis-test-authoring 0.5.0→0.6.0 |

project-tracker: this As built.

### 5.2 Each fix, with its test and mutation result

- **F3 (blocker) [57-11 web + 57-06 backend].** `FlowCanvas` now keeps the graph a layout was made for beside the
  layout in one state value (`{graph, layout}`) and derives every node/edge map from `laid.graph`, never the
  incoming `graph` prop. Under `keepPreviousData` the canvas stays mounted across a group change, so the old code
  paired a fresh `groupById`/`stateByKey` with the previous layout's boxes and `.get(id)!` threw
  (`FlowCanvas.tsx:265`). Dimmed-neighbour note: `flow_views._neighbour_cards` returns **every** other top-level
  group (not only edge-joined) when a group is open (D31). Tests: `FlowCanvas.test.tsx`
  "re-rendering to a different group does not crash on the previous layout" (rerender from one opened group to
  another whose ids all differ); `test_flow_api.py::test_an_opened_group_dims_every_other_top_level_group_not_only_edge_joined`.
  Mutation (on /tmp backups, restored): `lg = graph` → the rerender test throws at `FlowCanvas.test.tsx:134`; the
  old `_neighbour_cards` else-branch → the backend test fails (group C missing).
- **F2 [57-07, `recording.py`].** `RecordingService._analyse` calls `ws.sync_lib(username=username)` before
  `ws.head()`/export, as `compose.py:212` does, so a pre-57 workspace scans with the current `lib/scan-refs.mjs`.
  Test: `test_testexec_recording.py::test_capture_launch_brings_lib_up_to_the_template_before_exporting` (a pre-57
  placeholder lib/ at HEAD; after stop the exported checkout's `lib/index.ts` is the template). Mutation (remove the
  `sync_lib` line): the checkout keeps `export {};` → assertion fails.
- **F1 [57-07].** `flow_problems` builds `by_id` (screen proposal id → key); an action `from`/`to` that uses a
  screen proposal id (`S2:open`) is refused with a message that names the right key (`evaluation-summary:open`),
  and the "required" and "not a state" messages now say "the screen's KEY … never a screen proposal id like S1".
  The v2 segment prompt spells out that S1/S2 are proposal ids and from/to use the screen **key**. Tests:
  `test_f1_an_s_id_in_from_to_is_refused_and_names_the_screen_key` + a parametrize case (`to="S2:created"`).
  Mutation (disable the `by_id` branch): the F1 test fails.
- **F4 [57-07 prompt/skill].** The segment prompt and the genesis-test-authoring skill (§5) now state that a mark
  (or split point) on a **reused** screen is a new state inside the reuse proposal's `states` — never a new screen
  file and never a stored-screen `update`. The program already accepts this shape (a reuse proposal with a state
  the stored screen lacks). Test: `test_f4_a_reused_screen_gains_a_state_from_a_mark_is_accepted` (asserts
  `_flow_good`'s reuse-gains-state shape passes; this is a guard, since F4 is a prompt/skill fix, not a code-path
  change).
- **F9 (D51) [57-07 capture checks].** `capture_checks.typed_values` reads the recording's `input`/`set_value`/
  `select` values (trimmed, len ≥ 2); `drop_typed_landmarks` removes any heading, section or string overlay that
  contains one; `check_proposals` drops them from the fingerprint before the matches/differs checks and adds a
  capture **warning** `landmark_is_typed_value` (a generic `{kind,message}`, so no web-type change). Tests:
  `test_f9_a_landmark_that_is_a_value_you_typed_is_dropped_and_flagged` and
  `test_a_structural_heading_that_is_not_typed_is_kept`. Mutation (skip the drop): the F9 test fails.
- **Obs [57-08/57-10 `routed.py` SUPPORT_TS].** A thrown transition error is classified by the ride-along rules
  (57-10 §6.4): `isInfrastructure(e) ? 'infrastructure' : 'assertion'`, instead of always `infrastructure`. Only
  the browser/page/network going away stays `infrastructure`. The routed golden `_routed.ts` was regenerated.
  Tests: `test_obs_a_transition_route_value_error_is_assertion_only_a_real_infra_error_is_infrastructure`, and the
  existing fail-once test now expects cause `assertion` for `button 'Save' not found`. Mutation (revert to
  `: 'infrastructure'`): the Obs test fails.

### 5.3 m0032

None. No schema change was needed for these six fixes (m0031 stays frozen, D47).

### 5.4 Gates (this session)

- genesis: `pytest` over the affected files `tests/test_capture_checks.py tests/test_testexec_recording.py
  tests/test_testexec_routed.py tests/test_flow_api.py` → **131 passed**; `ruff check genesis` clean. (The full
  suite was green at the `ca6b158e` baseline; only these areas changed.)
- web: `tsc --noEmit` clean; `eslint .` 0 errors (20 known warnings); `vitest run` **103 files / 1383 passed**
  (+1, the F3 rerender test); `npm run build` committed as `531a58fc`, and a fresh rebuild left the tree clean
  (L-089).
- genesis-workflows: `validate_library` 19, `validate_skills` 5, `pytest workflows` **724 passed**.
- playwright-appian: untouched this session (F6 not done).

### 5.5 Decisions / deviations

- F9 is a capture **warning**, not a blocking flag: D51 says the landmark is *dropped* and *flagged in the review*,
  not that the person must resolve it. A warning is the existing non-blocking review channel (like
  `kb_stubs_missing`), so no new `CAPTURE_FLAG_KINDS` entry, resolution or web type was needed.
- F3's dimmed-neighbour fix was extracted into `_neighbour_cards` so the two branches (landing vs opened) are
  unit-testable without a third disconnected group in the shared 57-05 fixture.
- genesis-test-authoring's `skills-registry.json` version was lagging at 0.4.0 while `SKILL.md` already read 0.5.0
  (a pre-57-09 miss, not gate-enforced); I synced the registry to the new 0.6.0.
- No ADR deviation.

### 5.6 Lesson candidates

- A query keyed by a value you open (`keepPreviousData`) hands a still-mounted child the **next** inputs while its
  derived state describes the **previous** ones: derive everything from the value the state was built for, and keep
  the pair together, or a `.get(id)!` on a stale id throws (F3; sharpens L-034's "level of detail, not fit").
- "Every observed item is in the set" and "a landmark is in the read" both have a blind spot for **typed data**:
  the read legitimately contains the value the person typed, so a from-the-read check passes while the signal is
  data — compare against the recording's typed values and drop the match (F9/D51).

### 5.7 Resume note (for a fresh session) — F7, F5, F8, F6 REMAIN

Four majors are not done. They are the deepest, interrelated changes to the capture/replay/apply path (and F6
spans playwright-appian), and each wants care the recorder/replay fragility shown in acceptance deserves. Start
from genesis `531a58fc`, genesis-workflows `b282bcf`. Then:

- **F7 [57-07, genesis `proposals.py`/`capture_apply.py`].** A `reuse` action whose stored **code** does not
  declare the proposal's `from`/`to` (a pre-57 action, or one reused from another state) must become an `update`
  that writes the literals, so the index gets the transitions (A9 saw 6 unreachable states; the copy was patched by
  hand). Plan: in `ProposalService.apply`, before `create_many`, scan each `reuse` action's file (the workspace
  scanner, as the workflow's `action_flow_code_problems` does) and compare its declared `from`/`to` with the
  proposal's; on a mismatch, rewrite the `defineAction({…})` to add/replace the `from`/`to` literals and move it to
  the `updates` list, and surface it in the capture review (a warning or a plan note). The hard part is the code
  rewrite — there is no "insert from/to into a defineAction" helper today (`rewrite_refs` only renames existing
  literals; `ScreenFile` is for screens). Either add a small, scanner-anchored text edit in `flow_model` or have
  the workflow re-propose these as `update`. Test that after apply the index has the transitions (fails on old).
- **F5 [57-07 + 57-08 §3b].** A Record-from-here capture's **replay** (action-capture `_replay_sync`) must first
  run the same route module to the start state, then the recording — it starts on a blank page today and leans on
  the healer. The route module (`route.mjs`, built by genesis `RouteService.route_to` into the capture home for the
  *recording*) must be carried to the replay and run before the proposals' actions. Likely: pass the route module
  (or the start-state route) as a capture input and have `replay_spec_ts` navigate it first. Test with no heal.
- **F8 (D50) [57-07 + 57-08/57-14].** An action whose from-state is reachable only through another role's
  transition must be marked *needs another role's data*, its standalone replay skipped (not failed), entered as
  *accepted*, and verified by the first routed/pack run that passes it. Needs role reachability: the graph snapshot
  (`capture_checks.graph_snapshot`) carries **no transitions/roles** today, so add them, compute reachability by
  the recording's role from `@start`, mark + skip in the replay, say so in the review, and on the 57-08/57-14 pack
  side record the replay + verify on the first passing run. The spec chose option (b) precisely to avoid cross-role
  replay inside the capture.
- **F6 [57-04 + 57-07, incl. playwright-appian recorder].** A click that opens a new browser tab is proposed as a
  same-page step; the replay can't follow it and the healer misdiagnoses it. Record the opener in the trace
  (`pageIndex` + the opening action) in the apwt recorder, then in action-capture **either** follow the new tab in
  the replay **or** refuse the proposal with "stay in one tab" — pick the one the recorder and replay can support
  and say so plainly in the review; tell the healer about the tab. If this touches the recorder, activate
  `genesis-playwright-appian-dev` and run that repo's gates (lint/typecheck/test; no version bump — 57-13 cuts
  v0.4.0).

When all four land: run the full genesis `pytest`, the web gates + build + static commit, the genesis-workflows
gates, playwright-appian gates if F6 touched it; then spawn `genesis-review` on the whole 57-15 diff (bases genesis
`ca6b158e`, genesis-workflows `4499b7d`, playwright-appian its 57-12 head) and record the verdict here; then the
57-12 part-3 re-run (A2, A4, A5, A9 cross-role, A18, A20).


## Context manifest

```toml
areas    = ["browser-testing", "web-shell"]
adrs     = ["ADR-081", "ADR-082", "ADR-083"]
lessons  = ["L-015", "L-034", "L-076", "L-083", "L-105", "L-107", "L-110", "L-115"]
docs     = ["tracker:specs/phase-57-test-flow-model/reviews/57-12-review.md", "tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-07-recording-and-capture.md", "tracker:specs/phase-57-test-flow-model/57-11-flow-map-and-pages.md"]
code     = ["genesis/web/src/features/testing/flow/**", "genesis/genesis/testexec/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-07", "57-08", "57-11", "57-14"]
```
