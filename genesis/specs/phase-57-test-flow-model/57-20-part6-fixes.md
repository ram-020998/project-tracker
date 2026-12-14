# 57-20 — Fixes from live acceptance part 6: uploads, stale re-checks, look-alike states, bound links, the review page

> **Status:** BUILT locally, review SHIP (round 3) 2026-12-14 (genesis `8930c352`..`369ed680`, web/static `c12f62e8`, genesis-workflows `5b042e8`..`990d33a`,
> playwright-appian `554ac7b`; As built §10); SPEC-DRAFTED 2026-12-10 (D66). Repos: playwright-appian (`src/components/file-upload.ts`,
> `src/core/taxonomy.ts`, the codegen), genesis (`genesis/kb/flow_*.py`, `genesis/testexec/**`, the workspace `lib/`
> templates, `web/src/features/testing/**`, `web/src/shared/ui/select.tsx`, `scripts/probes/phase57-product.mjs`),
> genesis-workflows (`workflows/action-capture/**`, `skills/genesis-test-authoring/**`). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** (skills `genesis-playwright-appian-dev`,
> `genesis-backend-dev`, `genesis-web-dev`, `genesis-workflow-authoring`) after 57-12 part 6 (NEEDS_CHANGES), before
> part 7. Findings, cases and evidence: `reviews/57-12-review.md` "Part 6", 57-12 §4 "Part 6",
> `evidence/57-12/part6/` (the review page: `review-page-ux.json`). Bases: genesis `9f611a6f`, genesis-workflows
> `01675de`, playwright-appian `4146d4a`. Each fix gets a regression test that fails on the old code, mutation-checked
> on a copy, never with git checkout (L-110).

## 1. Fixes

| # | Owner | Fix |
|---|---|---|
| P6-F1 | apwt, action-capture | A recorded upload runs: `fixture()`, and an unlabelled upload field is addressable. §2. |
| P6-F2 | 57-05, 57-08, 57-14 | **D66:** runs re-check stale elements; a case override's failure is the case's. §3. |
| P6-F3 | 57-07, 57-16 D54, 57-19 R4 | Look-alike states are flagged (same checks, or checks that pass on the other state); a reused screen's new states can be mapped onto stored ones. §4. |
| P6-F4 | 57-17 D56 | A link proposed from a contained match keeps the rest of the recorded text (a bound template). §5. |
| P6-F5 | 57-19 R1–R2 | The capture review page, per the user's judgement (U1–U8). §6. |
| P6-m1 (U9) | 57-17 | A reused stored input with no default and no link is a blocking flag, never "Fixed: <value>". §7. |
| P6-m2..m7, nits, Obs | various | §7. |

**Not in this sub-spec:** F10 (backlog §9); story-verification acceptance (D49); *Revalidate* (D66 option b).

## 2. P6-F1: recorded uploads

- **apwt (playwright-appian):** an upload field with no label is addressed by, in order, its instructions text
  (`attributes.instructions`), then "the only upload field" in its section, dialog or form (the scope the component
  library resolves). The recorder writes that address into the trace's upload action and the codegen writes
  `appian.fileUpload({instructions: '…'}).upload(fixture('<name>'))` (or the scoped form); with no address it writes a
  TODO naming why. `fileUpload` accepts the new address form. D-entry, BIBLE line, no version bump (57-13 releases
  v0.4.0). Real-browser test on the harness with an unlabelled upload (instructions only, and only-in-section).
- **action-capture:** the segment prompt and the skill say an upload reads `fixture('<name>')` and uses the address
  the trace gives; `v_segment` refuses an `upload(…)` / `uploadMultiple(…)` whose argument is not `fixture(…)` and a
  `fileUpload('<label>')` whose label is not in the trace's upload action (no guessed label, e.g. the form heading).
- Genesis's `upload_file_missing` warning (57-17 P4-m3) stays; its text names `fixture('<name>')`.
- Tests: R2's trace shape (`{type: file_upload, attributes: {instructions: …}}`, no label) through apwt's codegen and
  through `v_segment`; mutation each.

## 3. P6-F2 / D66: stale elements are re-checked by runs

- `GRAPH_PLANNABLE` gains `stale`; `route_floor` returns `unverified` for a stale element (never Passed); `broken`
  still blocks. Scenario planning, pack flows (`pack_plan`, no `not_run` for a stale flow), `flows/propose` (names the
  stale elements instead of refusing) and `validate_flow` follow.
- `flow_lifecycle.decide` / `FlowIndexStore._lifecycle_event`: a passing arrival or replay on a stale element restores
  it (verified if it was verified at its current declaration, else accepted, D21 as built in 57-05); a failing one makes
  it broken. One authority (ADR-050).
- **Case overrides** (*widened by D67 as built: from the first overridden step to the end of the instance*):
  `graph_adapter.record_evidence` records no failure against a graph element for a step whose
  inputs include a case `data` override (D10; the plan step knows which values came from the case); the case reads
  Failed (cause `assertion`) as today. A pass under an override still counts as an arrival.
- Tests: a failing then a passing run through one state (stale, then restored); a second failure → broken and
  refused; a failure under a case override leaves the state as it was; a pack flow through a stale state runs and reads
  Unverified; mutation each.

## 4. P6-F3: look-alike states

- **Same checks:** two states on one screen whose check sets are identical (same labels and hashes) count as
  indistinguishable, in `flow_model.validate` and `capture_checks._state_flags` through one function (L-109).
- **Checks that pass on the other state:** action-capture's replay, at each arrival on a screen, also runs the checks
  of the screen's other states (this capture's proposed states and the stored screen's states) and records which pass
  (`replay-arrivals` per state). Genesis raises a blocking flag `checks_pass_elsewhere` when every check of a state
  passes at another state's arrival (naming the check and the other state; e.g. "Evaluations has rows" at both
  *list-open* and *searched*; "My Workspace" on every My activities view). Resolutions: *Merge* with that state,
  *Distinct* (the person confirms they differ by route; the state reads route-verified), or *Remove the check*.
- **A reused screen's new states:** the D54 state map is also offered when the agent reused a stored screen and
  proposed new states on it: each new state → a stored state or *new state*, pre-filled by the same check set, then by
  the same reaching transition (an action from the same start into it), then by mark order (57-17 P4-m2's rules). A new
  state reached from the same start state as a stored state by a new action is a blocking flag `duplicate_state` with
  the map as its resolution. After mapping, a new action whose (start, end) equals a stored action's pair is offered
  *Reuse ACT-…* (keeps one action) or *Keep as a new action* (warning).
- Tests: capture 12's shape (grid "has rows" at two states → flagged both ways), capture 14's (a second pass naming
  *open*/*filtered* beside stored *list-open*/*searched* → mapped, the parallel actions reused); mutation each.

## 5. P6-F4: bound links

- `ContractField.from` (inputs) may be an output name (as today) or a **template**: text with one or more
  `{<output>}` parts (`'{solicitationPiid} - {title}'`; `{{`/`}}` for literal braces). The reader validates every name;
  D57's planner treats each name as a need; the generators render the template from the route data; a missing name
  Blocks as today. `FLOW_INDEX_VERSION` bump.
- `capture_checks.input_links`: a match by "contains as a whole word" proposes the recorded text with each matched
  part bound (as 57-19's `bound_parts` for text checks), never the bare output; an exact match stays a bare name. The
  review shows the template; the person may edit it.
- Tests: *Open evaluation*'s `<PIID> - <title>` and *Add task*'s `Upload <PIID>`; mutation: the old bare link fails.

## 6. P6-F5: the capture review page (the user's judgement, D64)

From `review-page-ux.json`:
- **U1 zoom:** open at a readable zoom (≥ 0.9; card text ≥ 12 px) centred on the first step or the first flag; pan and
  the minimap for the rest; a short recording may lay out top to bottom (L-034: level of detail, not fit-to-view).
- **U2 contrast:** cards one surface step above the canvas with a visible border; screen groups on their own tinted
  panel; notes and flags in the warning/info tone tokens (ADR-027 tokens, the `*-subtle` tokens, L-123); every text
  ≥ 4.5:1 in both themes.
- **U3 selection both ways:** a selected node or edge is highlighted in the graph and in the step list; its card(s)
  scroll into view with a left accent bar and the primary-subtle background, the others dimmed, not hidden; clicking a
  card highlights its node.
- **U4 order:** the details follow the step list's visit numbers: each state's card with the action that reaches it,
  its program notes and flags inside the card; "Checks from the elements you picked" once per card.
- **U5 plain words:** view tabs by their labels, the record type by name, fingerprint paths in words; raw ids behind
  a *Details* toggle.
- **U6 the link list:** `shared/ui/select.tsx` gets a max width; an option names the nearest producer and "and N
  more"; the list never covers its row's buttons.
- **U7** an applied or discarded capture is read-only: no decision buttons, one line saying when and by whom.
- **U8** a real title: the recording's name, or its first and last state.
- The probe (P6-m6) checks U1 (opening zoom and text size) and U2 (contrast) so a regression fails it.

## 7. Minors, nits, observations

- **P6-m1 (U9):** a reused stored input with no default and no link gets a blocking flag `input_has_no_value`
  (resolutions: link it, or give a value, written as its `default`); the review never says "Fixed" for it.
- **P6-m2:** a Record-from-here capture whose start read apwt checked against the stored fingerprint gets no
  `fingerprint_differs` for that start screen (`capture_checks.py:390-403`).
- **P6-m3:** a pick on a mark at a stored state is written as an addition to that stored state's checks (the person's
  picks win, D3), shown in the review as "adds this check to stored state X", and the replay must pass it; test.
- **P6-m4:** one reader for the landing (`landing_states`, L-109): a landing whose screen has a blocking issue is
  reported as "<role>'s landing is unusable: <issue>; its routes start unchecked" on the Flow map and in the run's plan,
  and the planner and the graph agree.
- **P6-m5:** a flow broken by an edit outside Genesis that is not adopted names the change and links *Adopt*.
- **P6-m6:** `scripts/probes/phase57-product.mjs` covers the scenario plan, the case page, the regression packs page,
  the Verification section, the Schedules pack picker and the execution page, plus the review page's opening zoom, text
  size and contrast (≥ 4.5:1), at 1280/1440/1920, light and dark (L-090).
- **P6-m7 (Obs, D60 wording):** *Earlier outputs* = producers on some route from a role's start **to this
  recording's start state** (D60), not any producer reachable from a start; or rename the group to what it holds. Say
  which in As built.
- **Nits:** strip ANSI escapes from stored step errors; the moved-landing reason omits `timeout` and names the read
  page by its title and path; a landing Block is not retried (it is not a flaky failure).
- **Obs (credits lost to `v_segment`, about 6.9 of 20.54):** the segment prompt shows one canonical `from` form, says
  `from` is never an empty list, and restates that an input's `default` is the recorded value verbatim (with an
  example); test that the prompt says each.

## 8. Rules, versions, gates

- Schema: none expected; if needed, m0034 (check main and userb read-only first; L-125).
- Fleet: no restart of main or userb (D38, D47). Never :8790.
- Versions (unreleased): action-capture 0.9.0 → **0.10.0**, genesis-test-authoring 0.10.0 → **0.11.0**, registries and
  `META.skills` in step (ADR-094); Genesis's minimum action-capture → 0.10.0 (L-053); playwright-appian a D-entry, no
  bump; `FLOW_INDEX_VERSION` 6 → 7.
- Gates: playwright-appian lint, typecheck, build, test; genesis full `pytest` (deselect the readiness probe) + `ruff
  check genesis`; web lint, typecheck, test, `npm run build`, `web/static` committed separately and checked after the
  build exits (L-089); genesis-workflows `validate_library`, `validate_skills`, `pytest workflows`; the extended probe.
  Baseline counts first (57-19 final: genesis 2910 / 5; web 108 files / 1443; workflows 755; playwright-appian 105 files
  / 1526).

## 9. Re-run (57-12 part 7, with the user)

On `~/.genesis-57-12e` (it holds part 6's recordings, packs and the stale `create-evaluation:filled`), after an online
backup of it; or a fresh backup of main if the user prefers. :8792, never :8790; QA = GAM Test. Install action-capture
0.10.0, genesis-test-authoring 0.11.0 and the proof apwt from playwright-appian HEAD (no *Update testing runtime*
after). Revert the hand edit `7724495` (the `fixture()` workaround) through the Library before any row.

1. **D66:** Pack A and Pack B run through the stale state (Unverified), the state restores, the next run reads Passed;
   a case-override failure leaves the state alone.
2. **P6-F1:** re-record R2's upload step; the replay/run uploads through `fixture()` and the unlabelled field's
   address; A9 end to end with **no hand edits**, including a task completed by a run.
3. **P6-F3:** a second pass through the Evaluations list (new names): mapped onto the stored states, parallel actions
   reused; two states with the same grid check flagged.
4. **P6-F4:** *Open evaluation* and *Add task* links as templates; runs open the evaluation they created.
5. **P6-F5:** the review page judged again (zoom, contrast, selection both ways, order, plain words, link list,
   read-only applied view, title); A12 with the six pages.
6. **Replay time** under the look-alike budgets (5 s per own check; 1.5 s per other state's check, 20 s in total, As
   built decision 22): record each capture's replay duration and whether any state was left out for time.
7. **Not reached in part 6:** D61's *save as new action* (record a reuse with the other value), P3-F2's review-page path,
   R6/D65 (remove a test user), a start-page recording declaring no landing.

## 10. As built

*genesis-dev, 2026-12-10 → 2026-12-11. Three sessions; the first two stopped at the user's request with handovers
(`/tmp/57-20/HANDOVER.md`, `HANDOVER-2.md`). Review: see "Review" at the end. The live re-run is 57-12 part 7 (§9).*

**Bases.** genesis `9f611a6f`, genesis-workflows `01675de`, playwright-appian `4146d4a`. Baseline at the bases, before
any change (logs `/tmp/57-20/baseline/`):

| Repo | Baseline |
|---|---|
| genesis | 2911 passed / 5 skipped (readiness probe deselected) |
| web | 108 files / 1443 |
| genesis-workflows `pytest workflows` | 755 |
| playwright-appian | 105 files / 1526 |

**Commits (local only; nothing pushed or tagged).**

| Repo | Commit | What |
|---|---|---|
| playwright-appian | `554ac7b` | P6-F1 / **D-125**: an upload field with no label is addressed by its instructions or as the only one in its scope (no version bump) |
| genesis | `8930c352` | every genesis fix below: source, tests, contract fixtures, the routed goldens, the extended probe (69 files) |
| genesis | `9279d121` | `web/static` alone: 92 files, all under `web/static/` (`git show --name-only`). A fresh rebuild afterwards, checked in a later message, left `git status --short --untracked-files=all` empty (L-089). The entry chunk holds no `xyflow` or `elk.layered`. |
| genesis-workflows | `5b042e8` | action-capture 0.10.0, genesis-test-authoring 0.11.0, registries in step (ADR-094) |
| genesis | `5b54e3a8` | review round 1: B1, m1, m4, n2, n4 (below) |
| genesis | `c12f62e8` | `web/static` alone: 88 files, all under `web/static/`. A rebuild afterwards, checked in a later message, left the tree clean; the entry chunk is free of the graph libraries. |
| genesis-workflows | `d755ef0` | review round 1: m2, m3 |
| genesis | `369ed680` | review round 2: R2-M1, n6, n7, the n8 test (no web change, so no bundle) |
| genesis-workflows | `990d33a` | review round 2: n8 |

### Each fix, its test, its mutation

**How mutations ran.** Every mutation ran on the working copy through `/tmp/57-20/mutate.py`, one per message (L-110),
with `PYTHONDONTWRITEBYTECODE=1`. The script backs the file up, makes one anchored replacement and runs the tests. It
then restores the file from the backup and checks its sha256. It refuses while a backup exists and never uses
`git checkout`. "→ N" is the number of tests (or probe entries) that failed under the mutation.

- **P6-F1, recorded uploads.**
  - **playwright-appian (D-125):**
    - `fileUpload` takes a `FileUploadAddress` on the page, a section or a dialog (`components/field.ts`
      `uploadFields`). The taxonomy gained `FILE_UPLOAD_FIELD` and `SELECTORS.fileUploadField`, and
      `fieldInstructions` is marked verified.
    - The recorder (`page-helpers.ts` `scopeOf`, `uploadOnlyInScope`) sets the trace attribute
      `upload_only_in_scope: true` (types, trace-keys, schema). Consolidation keeps it and ends an upload's run at its
      file change.
    - The generator (`GenStep.address`, `uploadAddress()`) writes the address. With no address it writes a TODO
      naming why.
    - Tests: `tests/components/file-upload.test.ts`, `tests/recorder/listener-file-upload.test.ts`,
      `tests/generator/branches.test.ts`.
    - Mutations: a1 the generator ignores the address → 4; a2 no only-in-scope mark → 2; a3 no exactly-one rule → 1;
      a4 instructions ignored → 2; a5 no run break → 1; a6 consolidation drops the attribute → 1; a7 the emitter
      writes no address → 3.
  - **action-capture:** `upload_problems`, `trace_upload_addresses` and `_call_arg` in `graph.py`, called from
    `_check_segment_sync` after `proposal_problems`. An `upload(…)` must read `fixture(…)`, `uploadMultiple` must read
    a fixture per file, and `fileUpload(…)` must use an address the trace holds. The segment prompt has an upload
    line, and the skill §4 says "**Uploads read `fixture('<name>')`**". Tests `test_57_20_*upload*` and
    `test_57_20_v_segment_refuses_a_guessed_upload_before_the_typecheck`, over R2's trace shape. Mutations f1–f4 → 1–2
    each.
  - **genesis:** the `upload_file_missing` text now names `fixture('<name>')`. Test in `test_testexec_recording.py`;
    mutation g1 → 1.
- **P6-F2 / D66, stale re-checks.**
  - `domain/transitions.py`: `GRAPH_PLANNABLE` gains `stale`, and there is a new edge `(stale, restore) → accepted`.
  - `flow_lifecycle.decide`:
    - A passing arrival on a stale element verifies it when `verified_by` holds, else restores it.
    - A passing replay verifies a stale transition when it was verified at its declaration, else restores it.
    - `route_floor` reads stale as Unverified.
  - `planner.py`:
    - Every `stale_ok` / `g_stale` path is gone. Refusals read Blocked only.
    - `FLOW_STATUSES = ("valid", "broken")`, and an issue's severity is only `blocking`.
    - New `stale_on_route`. `validate_flow` and `propose_flow` return `stale`.
    - `_transition_step` adds `overrides` when there are any.
  - `graph_adapter.py`:
    - `_proven` is never true for a step that was stale when planned.
    - `record_evidence` records no failing arrival or replay for a step with `overrides`.
    - `pack_flow_rows`: a `not_run` flow reads Blocked.
  - `pack_service.validated` adds `stale`.
  - Web: `meta.ts` lets stale be planned (with `needsBadge`, `recheckWords`), and drops stale from the flow-status
    labels. The packs section gains a re-check note, an Adopt link, and a pre-D66 "stale" status read as broken. The
    propose dialog gains a note.
  - Tests:
    - `test_flow_index.py`: the decide rows, the floor, never-verified.
    - `test_testexec_planner.py`: `test_57_20_a_flow_through_a_stale_element_is_valid_and_names_it` and the
      plan-step `overrides` test.
    - `test_testexec_routed.py::test_57_20_a_failure_under_a_cases_own_data…`.
    - `test_testexec_orchestrator.py::test_57_20_a_stale_flow_runs_as_its_recheck…`, through the real execution
      service and `RunManager._finalize`. The path: Unverified → restored → the next run reads Passed → stale → a
      failing re-check breaks it → the next pack run's flow reads `not_run` Blocked.
    - `test_flow_api.py` eligibility test; `test_testexec_landing.py` golden.
  - Mutations d1–d8 → each ≥ 1.
- **P6-F3, look-alike states.**
  - **One rule.** `flow_model.indistinguishable_pairs` (`no_checks` / `same_checks`) is used by `validate` and
    `capture_checks._state_flags` (L-109). `GraphState.assertions_hash` comes from `flow_store._view`.
  - **New capture flags.**
    - `checks_pass_elsewhere`: resolutions merge, distinct, remove_check.
    - `picked_check_failed`: the replay must pass a pick where it was picked (P6-m3).
    - `reused_screen_flags`: `duplicate_state` (blocking) or `new_states_on_stored_screen` (a note). The D54 state
      map is pre-filled by `reuse_state_map`, never onto a state the new one is declared distinct from.
    - `parallel_action`: raised only when the pair meets a stored action through a map; resolutions reuse_stored and
      keep_new_action.
  - **Apply.** `capture_apply` handles `remove_check`, `map_states`, `reuse_stored` and `keep_new_action`.
    `ScreenFile.add_checks` writes picks on stored or mapped states. `proposals._parallel_actions` turns
    reuse_stored into a reuse.
  - **Replay side.** `picked_checks.mark_checks`, and `recording.STATE_CHECKS` (`state-checks.json`, passed as
    `state_checks_path`).
  - **action-capture.**
    - `_ARRIVE_TS` gains `stateResults` (each check raced against a 5000 ms budget) and `arrive(…, states?, data)`.
    - `state_checks_ts` writes `replay/state-checks.ts` (`// @ts-nocheck`): stored states' checks are imported from
      the `graph.json` screen `path`; this recording's states get their picked checks or the agent's.
    - `replay_spec_ts(state_checks=)`, and `arrivals_of` keeps `states`.
  - Tests:
    - `test_capture_checks.py` 5 × `test_57_20_*`.
    - `test_capture_apply.py` 4 × `test_57_20_*`; the older reuse-instead tests now also resolve `parallel_action`.
    - `test_testexec_picked_checks.py` (the D61 note).
    - `test_testexec_recording.py` 2 × `test_57_20_*`.
    - New `tests/test_testexec_state_checks.py`: a real node run of the generated module and `arrive`, then
      Genesis's flag, plus a never-settling check that proves the budget.
    - action-capture: `test_57_20_the_state_checks_module…`, `…replay_spec_passes…`, `…arrivals_keep…`.
  - Mutations:
    - genesis e1–e6 → each ≥ 1; e7 stored-state picks not added → 1; e8 no distinct filter on the pre-filled map → 1;
      e9 a parallel flag without a map → 1; e10 `_remove_checks` drops nothing → 1; e11 the resolution skips the
      removal → 1; e12 recording writes no `state-checks.json` → 1; e13 mark index off by one → 2.
    - action-capture f5 picked marks ignored → 2; f6 `arrive` never runs the checks → 1 (the real-node test only);
      f7 a failing check reads passed → 1; f8 no 5000 ms budget → 1; f9 `arrivals_of` drops `states` → 2.
- **P6-F4, bound links.**
  - `flow_model.parse_link` is THE reader: a bare identifier, or text with `{name}` parts (`{{` / `}}` literal, at
    least one part). Beside it: `link_names`, `link_code`, `link_template` and `link_problem`.
    `_contract_link_problems` and `testexec_store._contract` use it, and `set_input_links` writes a template as a
    quoted literal.
  - Planner: `tracked_names` / `step_needs` read every name.
  - Generators:
    - `routed.py` SUPPORT_TS gains `Link`, `missingNames` and `linkValue`.
    - `route_module_js`, `recording.start_route` and action-capture's `_ROUTE_TS` `routeInput` get the parts
      (`link_code`) and only join them.
  - Proposals and apply:
    - `capture_checks._bound_link` (through `picked_checks.bound_parts`): a contained match is proposed as the
      template.
    - `proposals.checked_link_choices` accepts a template whose every name is an option.
  - `FLOW_INDEX_VERSION` 7. Web: templates are shown and editable as text (`InputLinks`, `isTemplate`).
  - Tests (`tests/test_testexec_links.py`, `test_57_20_*`):
    - the parser, the reader, the store, `set_input_links`;
    - *Open evaluation* `'{solicitationPiid} - {title}'` and *Add task* `'Upload {solicitationPiid}'`;
    - the planner needs every name;
    - real node runs of `_routed.ts` (template rendered; a missing `title` Blocks), the route module and
      action-capture's `routeInput`;
    - apply writes a template and refuses an unknown name or a bad template;
    - the D56 "contains" test now expects `"{rowLabel} (copy)"`.
  - Mutations: h1 the old bare link → 2; h2–h9 → 1–2 each.
- **P6-F5, the capture review page (U1–U8).**
  - `CaptureGraph.tsx` opens at zoom 1 (floor 0.9), centred on the first flagged state, else the first step, with
    Controls and a MiniMap. Card text is at least 12 px. Cards are `bg-surface-1` with `border-2`, on the screen's
    `bg-primary-subtle` panel.
  - Selection works both ways (`isSelected`, `{kind: "proposal"}`).
  - `ProposalsReview`:
    - Cards follow visit order (`cardOrder`) with step numbers, and the selected card gets the accent bar, the tint
      and a scroll into view.
    - Card notes come from `warningsByCard`.
    - An applied or discarded capture is read-only ("Applied <time> — read-only").
  - Plain words: `pathWords`, a *Details* toggle for raw ids, the record type by name.
  - `shared/ui/select.tsx` gets `LIST_MAX` (32rem) and an option `title`; an option names how many steps give the
    output and the nearest one.
  - `captureTitle`. Web for every new flag and resolution: `capture-flags.ts`, the `map_states` StateMap,
    "Adds this check to stored state X".
  - Tests: `capture-review.test.tsx` (rewritten: U3, U4, U7, U8, the m1 page test), new `flow/part6.test.tsx`
    (15 tests), `capture-graph.test.tsx`, and the input-links / capture / logic / packs / plan tests.
    `contract.test.ts` and `phase57-contract.ts` mirror the new shapes (L-011).
  - Web mutations w1–w14 (session 2) → each ≥ 1. This session's are under P6-m6 below.
- **Minors.**
  - **m1** (U9): `input_has_no_value` (blocking) from the input-link rows' `no_value`. Resolutions link_input /
    give_value; `flow_model.set_input_defaults` writes the value as `default`. Mutations m1a → 1, m1b → 1.
  - **m2**: no `fingerprint_differs` when the trace's `start_state.screen` is the reused screen and landmark
    `start`. Mutation m2 → 1.
  - **m3**: as F3.
  - **m4**: `flow_model.landing_unusable` (a new WARNING issue). `PlanGraph.landing_problems` is read from the stored
    issues by `route_service.read_plan_graph`, and `planner.landing_warnings` adds the warning to scenario and pack
    plans. Mutations m4a → 1, m4b → 1, r1 (the reader drops the warnings) → 1.
  - **m5**: `FlowIndexStore.unadopted`, `PlanGraph.unadopted`; `unknown_transition` names the file and carries
    `adopt`. Mutation m5 → 1.
  - **m7**: see the decisions.
  - **Nits**: `routed.plain_error` strips ANSI (n1 → 1). The moved-landing reason names the page by title and path
    and drops `timeout` (n2 → 1). A landing Block ends the test with `test.skip`, so it is not retried (n3 → 1).
  - **Obs**: the prompt's one form of `from` and the verbatim-default example (f10, f11 → 1 each); the skill's
    "**A check must fail on the screen's other states**" (f12 → 1).
- **P6-m6, the extended probe** (`scripts/probes/phase57-product.mjs`, evidence `evidence/57-20-probe/`).
  - **Coverage.** It now covers the scenario plan, the case page, the regression packs page, the Verification
    section, the Schedules pack picker and the execution page, stubbed from the recorded fixtures by `pageAnswer`.
    It also covers the applied (read-only) capture and the open link list.
  - **What it measures.**
    - On every capture-review case (`measureText`): the opening zoom (≥ 0.9) and the graph's rendered card text
      (font size × zoom, ≥ 12 px).
    - Contrast ≥ 4.5:1 for the graph cards, the step list, the detail cards, the notes and the header. Each colour is
      read through a canvas and composited over its backgrounds with the ancestors' opacity; disabled controls are
      exempt.
    - An open link list: ≤ 512 px, inside the window, over none of its row's buttons.
    - On every page: short labels cut by `truncate`.
  - **First run.** 82 OK of 122. The failures were:
    - 10 px flag and note badges;
    - tone-on-tint badge words (warning 4.16:1, success 4.27:1, light);
    - badges on tinted rows (2.2–3.7:1);
    - the opacity dim (2.0–3.7:1);
    - `fg-subtle` keys on the selected card (3.81:1, dark);
    - disabled decision controls on an applied capture (U7);
    - the link options' count cut off;
    - the scenario plan's fixture status wrapping;
    - the Verification section's stat labels cut at 1280 and 1440 px.
  - **Fixes.**
    - `CaptureFlagBadge` is 12 px compact with `fg` words, and `LandingBadge` takes a `className`.
    - The graph cards' `CARD_BADGE` words are `fg`.
    - Dimming uses a light border and no shadow (graph) or a plain left edge (cards), never opacity.
    - Match, replay and decision badges and the flag's Open/Resolved use `fg` words.
    - Keys use `fg-muted`, and `CaptureDetails`' `fg-subtle` became `fg-muted`.
    - Read-only `FlagRow`, `PickedRow` and `InputLinks` show no controls.
    - `optionLabel` reads "Takes X (N steps give it, nearest P)".
    - `FixtureStatus` reads "Not checked yet" on one line, with a title.
    - `VerificationSection` uses eight stat columns only from `2xl`.
  - **Final run.** 122 entries, all clean, 0 page or console errors, 0 unstubbed reads.
  - **Tests.** `part6.test.tsx` "P6-m6: the probe's findings, pinned" (3 tests); `capture-graph.test.tsx`'s dim pin;
    `capture-review.test.tsx` (`data-dimmed`, no opacity; U7 with a flag: no Remove, Shorten, Accept link, Keep it
    fixed, resolution or value control, and no Open badge); `capture.test.tsx` now pins a replay badge's tone by its
    tint.
  - **Mutations.**
    - Web: w15 the compact flag badge back to 10 px → 1; w16 the cards' opacity dim → 1; w17 `InputLinks` ignores
      read-only → 1; w18 `PickedRow` ignores read-only → 1; w19 `FlagRow` ignores read-only → 1 (first caught only by
      the unit test, so the page test's applied capture got a flag; then the page test alone → 1); w20 the old
      option label → 2; w21 the old fixture badge → 1; w22 the graph's opacity dim → 1.
    - The probe itself: p1 opening zoom 0.55 → 2 entries (zoom; 6.6 px text); p2 the opacity dim → 2 (3.41:1,
      3.70:1); p3 the Select list without `LIST_MAX` → 2 (1064 px); p4 the stats grid back to `lg:grid-cols-8` → 2.
    - Not mutation-proven: the "covers its row's buttons" check.
- **Versions.**
  - action-capture 0.10.0 (META, `workflow.yaml`, `registry.json`; new input `state_checks_path`).
  - genesis-test-authoring 0.11.0 (front matter, `skills-registry.json`); `META.skills` unchanged.
  - Genesis `CAPTURE_WORKFLOW_VERSION` (0, 10, 0) and `OLD_CAPTURE_WORKFLOW` words; the fakes moved to 0.10.0.
  - Tests `test_57_20_versions_are_in_step` and `test_every_recording_needs_action_capture_0_10_0_…`. Mutation g2 → 1.

### The upload address forms (D-125)

Generated code is label-only (D-04):

- `appian.fileUpload('<label>')`: a label, as before.
- `appian.fileUpload({ instructions: '<text>' })`: the innermost upload field whose instructions read exactly that.
- `appian.<scope>('<label>').fileUpload({ only: true })`: the only upload field in that section or dialog (the page
  when there is no scope).

The two label-less forms must match exactly one field, else the upload fails before touching the page, naming the
address and the count. The generated line is always `….upload(fixture('<name>'))`; with no address it is a
`// TODO` naming why. `v_segment` accepts only an address the trace holds: its label (or `aria-label`, or the label
element's text), else its instructions, else `{ only: true }` when the trace says `upload_only_in_scope`.

### The look-alike flag's evidence shape (P6-F3)

action-capture ≥ 0.10.0's replay annotation `genesis-arrival` is
`{proposal, ref, here, missing, view_tabs, states?}`. `states` holds `{"<screen>:<state>": {passed, checks:
{<label>: bool}}}` for every state of the arrival's screen: the stored ones (imported from the screen file) and this
recording's (picked checks, else the agent's). A check counts as passed only when it settles within 5000 ms.
`arrivals_of` keeps only booleans, and the capture stores `proposals.arrivals`.

The flags read it as follows:

- `checks_pass_elsewhere` (blocking): every check of a state with checks passed at another state's arrival. Its
  detail is `pairs: [[state, other]]` and `checks: {state: [labels]}`. It is skipped for a pair confirmed distinct,
  and on a new screen it looks only at the screen's own states.
- `picked_check_failed` (blocking): a picked check read `false` at its own state's arrival. Its detail is
  `states: [..]` and `checks: {state: [labels]}`.

### The template grammar (P6-F4)

`from` is `^[A-Za-z_][A-Za-z0-9_]*$` (an output name, as since 57-17), or text with at least one `{<name>}` part, the
name matching the same pattern. `{{` and `}}` are literal braces; any other `{` or `}` is invalid. At run time a bare
name gives the route value as it is, and a template gives text with each part replaced by `String(value)`. A missing
name Blocks the step (prerequisite), naming every missing name. Only `flow_model.parse_link` parses a template;
generated code gets `link_code`'s parts (`[{text}|{name}]`) and joins them.

### Gates (at `8930c352` / `9279d121` / `5b042e8` / `554ac7b`; review round 1 re-runs at `5b54e3a8` / `c12f62e8` / `d755ef0` in the last column)

| Gate | Result | After review round 1 |
|---|---|---|
| genesis `pytest -q` (readiness probe deselected) | **2940 passed, 5 skipped** in 22 min (`/tmp/57-20/full-genesis-2.log`) | **2943 passed, 5 skipped** (`full-genesis-3.log`) |
| genesis `ruff check genesis` | clean | clean |
| web `tsc --noEmit` | clean | clean |
| web `eslint .` | 0 errors, **20 warnings**: the pre-existing 20, in 15 files, none of them changed by 57-20 | 0 errors, 20 warnings |
| web `vitest run` | **109 files, 1463 passed** | **109 files, 1464** |
| web `npm run build` + `web/static` | `9279d121`; a rebuild afterwards left the tree clean; entry chunk free of the graph libraries | `c12f62e8`, the same checks |
| genesis-workflows `validate_library` / `validate_skills` | 19 workflows / 5 skills passed | the same |
| genesis-workflows `pytest workflows` | **762 passed**; `ruff check workflows/action-capture` clean | 762; ruff clean |
| playwright-appian lint, typecheck, build | clean | unchanged (`554ac7b`) |
| playwright-appian `npm test` (at `554ac7b`, tree unchanged since) | 105 files, **1537** passed | unchanged |
| extended probe (P6-m6) | 122 entries at 1280 / 1440 / 1920, light and dark: all clean (`evidence/57-20-probe/`) | 122, all clean |

No schema change and no m0034: the DB stays v33.

### Decisions and deviations

1. **D66, a stale transition's passing replay** reads verified if it was verified at its declaration, else accepted
   (the new `restore` edge). A passing arrival verifies when `verified_by` holds (two arrivals with different data),
   else it restores.
2. **`FLOW_STATUSES` lost `stale`.** Result rows stored before D66 may still read Stale, and the web shows a pre-D66
   "stale" flow status as broken (a fallback, so an older backend never crashes the new bundle).
3. **`overrides` appear on plan steps only when non-empty**, so no fixture churn.
4. **Stored-only pairs on a reused screen are flagged.** That covers indistinguishable states and
   checks-pass-elsewhere: the review is where a stored graph's new `same_checks` issue gets resolved. Distinct
   writes `distinct_from` and keeps the checks.
5. **`parallel_action` is raised only when the pair meets a stored action through a state map.**
   `new_states_on_stored_screen` is a non-blocking note.
6. **A stored state's picked checks are appended to its screen file**; a label it already holds stays as it is.
7. **The replay's state-check budgets are in decision 22** (review m2 replaced the first flat 5000 ms per check), and
   `state-checks.ts` is `// @ts-nocheck` (generated for one replay, never committed).
8. **The trace attribute is named `upload_only_in_scope`**, and the only-in-scope address always writes its scope.
9. **m7: renamed the group.** `LINK_GROUP_LABEL.earlier` = "From this recording, or from steps a route can reach":
   the group holds `reachable_producers`, not "before this recording's start".
10. **A landing Block ends the test with `test.skip(true, "blocked, not retried: …")`**, so Playwright does not retry
    it.
11. **`stale` is optional in the web types** (an older backend omits it).
12. **Link templates are parsed only in Python**; generated code gets the parts.
13. **`input_has_no_value` is settled from the input list** (a link or a value for every input it names); the flag
    row says so instead of a resolution list.
14. **A `checks_pass_elsewhere` *Remove the check*** can leave a state with no check that then needs Distinct; the
    re-check raises `indistinguishable_states` (tested).
15. **Deviation to confirm (U7, "by whom").** The read-only view says when ("Applied <time>") but not by whom. A
    capture stores no actor, and Genesis is single-user with no auth (ADR-026). Storing one would need a column, so
    an m0034, which this sub-spec avoided.
16. **Deviation to confirm (U3, "the others dimmed").** U2 (every text ≥ 4.5:1) wins over U3's opacity dim. An
    opacity dim took the unselected cards' text to 2.0–3.7:1 (the probe), so dimming is a lighter border and no
    shadow on the graph, and a plain left edge on the cards; text keeps full contrast.
17. **The review page's badges show `fg` words on their tone's tint** (the tint and the icon carry the tone).
    - The shared `Badge` tones are unchanged: warning and success words on their own tint read 4.16:1 and 4.27:1 in
      light, on every page.
    - Changing them is a design-system change across about 330 badges, which the fleet would see at once. It is
      left for a backlog item (genesis-docs).
18. **The probe's fixes reached two pages outside the review page**: the scenario plan's fixture badge and the
    Verification section's stats grid. These are layout fixes the probe found, within P6-m6's scope.
19. **The probe exempts disabled controls from contrast** (WCAG 1.4.3 exempts inactive components). The read-only
    page shows none, which its test checks by name.
20. **Deviation to confirm (D66, review m1): a case's override taints the rest of its instance.**
    - Once a step with a case's own data override has run, every later failure of that instance is the case's and is
      recorded against no graph element. A pass is still recorded.
    - The sub-spec's §3 wording covers only the overridden step. D66 says such a failure "marks nothing stale", and an
      empty Start Date typed by the fill fails the *submit* after it.
    - The cost: a real break later on that route is not seen from such a case's run. Runs without an override still
      see it.
    - Reverting to the per-step reading is one line (`graph_adapter.record_evidence`'s `tainted`).
21. **The shared `SearchableSelect` lost `max-w-none`** (review n1). Every searchable list in the app is now capped at
    32rem, with each long option truncated and given a `title`. It is a shared-control change beside deviation 18.
22. **The replay's look-alike budgets (review m2):**
    - the arrival's own state runs first, at 5000 ms per check;
    - another state's checks get 1500 ms each and 20 000 ms together, a deadline that starts when the first other
      state starts (the own state's time does not count against it, review round 2 n8);
    - a state the shared budget did not reach, or one with a check that failed on less than its full 1500 ms, is left
      out of the arrival (no verdict), so it can raise no flag;
    - a timed-out check is not cancelled (an `expect.poll` cannot be): it ends at its own timeout in the background.
23. **`{ only: true }` must be called on the scope the recorder counted in (review m3):** `section('…')` /
    `dialog('…')` from the trace action's `scope`, else the page (`appian.fileUpload(…)`).

### Lesson candidates

1. **Measure contrast composited on the real page, not a component on its own tint.**
   - The badge tones pass on white, but a badge on a tinted row, a flag box or a selected card stacks two tints.
   - An opacity dim fades the text with its card.
   - Only the probe's composited reading saw either, and jsdom sees no colour at all. Pin the fix with classes; prove
     it with the probe.
2. **"Dimmed" and "readable" conflict when the dim is opacity.** Dim with surface and border, never text opacity.
3. **Prove a probe by mutating what it guards** (p1–p4): a geometry or colour check that never fails is not a check.
   The "covers its buttons" check stayed unproven because its layout cannot occur any more.
4. **A mutation caught only by a unit test proves the function, not its wiring** (w19). Give the page test the data
   that exercises the wire (an applied capture with a flag).
5. **L-089 recurrence.** A vitest run was sent in the same message as the two edits it checked; it was re-run alone
   and passed.

### Code-map changes

- **playwright-appian:** `FileUploadAddress` (`components/file-upload.ts`, `field.ts` `uploadFields`, section and
  dialog `fileUpload`); taxonomy `FILE_UPLOAD_FIELD`, `SELECTORS.fileUploadField`; trace attribute
  `upload_only_in_scope`; generator `GenStep.address`, `uploadAddress()`; D-125.
- **genesis `domain/transitions.py`:** `restore`; `GRAPH_PLANNABLE` with stale.
- **genesis `kb/flow_lifecycle.py`:** D66.
- **genesis `kb/flow_model.py`:**
  - `parse_link`, `link_names`, `link_code`, `link_template`, `link_problem`;
  - `indistinguishable_pairs`, `INDISTINGUISHABLE_REASONS`, `GraphState.assertions_hash`;
  - `landing_unusable` (issue kind);
  - `ScreenFile.add_checks`, `set_input_defaults`, `_single_quoted`.
- **genesis `kb/flow_store.py`:** `unadopted`, the state hash in `_view`.
- **genesis `kb/testexec_store.py`:** six `CAPTURE_FLAG_KINDS` (checks_pass_elsewhere, picked_check_failed,
  duplicate_state, new_states_on_stored_screen, parallel_action, input_has_no_value).
- **genesis `testexec/capture_checks.py`:** `reused_screen_flags`, `checks_pass_elsewhere`, `picked_checks_failed`,
  `input_value_flags`, `_bound_link`, `check_proposals(arrivals=)`, `graph_snapshot` `path`.
- **genesis `testexec/capture_apply.py`:** `_remove_checks`, map_states, reuse_stored / keep_new_action,
  link_input / give_value.
- **genesis `testexec/proposals.py`:** `_parallel_actions`, `_values_written`, template link choices.
- **genesis `testexec/planner.py`:** `stale_on_route`, `landing_warnings`, `PlanGraph.landing_problems` / `unadopted`,
  the `overrides` step key, `FLOW_STATUSES`.
- **Other genesis `testexec/` modules:**
  - `graph_adapter.py`: overrides, the stale floor;
  - `routed.py`: `Link`, `plain_error`, the landing skip, `PW_SHIM_JS.skip`;
  - `recording.py`: `STATE_CHECKS`, `CAPTURE_WORKFLOW_VERSION` 0.10.0;
  - `picked_checks.py`: `mark_checks`;
  - `flow_index.py`: `FLOW_INDEX_VERSION` 7;
  - `route_service.py`: `landing_problems`, `unadopted`, plan `warnings`.
- **genesis web:**
  - `CaptureGraph.tsx` (open zoom, Controls / MiniMap, dim by border);
  - `capture-graph.ts` (`isSelected`, `cardOrder`, `warningsByCard`, `captureTitle`);
  - `ProposalsReview` (`order`, `selected`, `onCardClick`, `cardWarnings`, `finishedAt`, read-only);
  - `CaptureDetails` (`FlagRow` / `PickedRow` read-only, `StateMap` for map_states);
  - `InputLinks` (templates, no-value rows, read-only), `input-links.ts` (`optionLabel`, `isTemplate`,
    `noValueResolutions`);
  - `capture-flags.ts`, `badges.tsx` (`CaptureFlagBadge` 12 px, `LandingBadge className`);
  - `meta.ts` (D66 words), `PacksSection` / `PlanPanel` (`FixtureStatus`) / `AddToRegressionDialog` notes;
  - `shared/ui/select.tsx` `LIST_MAX`, `VerificationSection` stats grid;
  - types `CAPTURE_FLAG_KINDS`, `PlanWarning`, `FLOW_STATUSES`, `FlowReading.stale?`, `InputLinkRow.no_value`.
- **genesis `scripts/probes/phase57-product.mjs`:** `pageAnswer`, `measureText`, the six pages, cut labels.
- **genesis-workflows `action-capture/graph.py` 0.10.0:** `upload_problems`, `trace_upload_addresses`,
  `state_checks_ts`, `STATE_CHECKS_TS`, `stateResults` / `arrive(states, data)`, `_link`, the `state_checks_path`
  input, prompt lines. `skills/genesis-test-authoring/SKILL.md` 0.11.0.

### What reaches the fleet

The fleet runs the dev checkout's editable venv. The rebuilt `web/static` is served to main and userb at once, against
server processes still running the old Python until a restart (none from this session).

- **Over the old backend:** the review page reads the fields it already sends, and the new flag kinds and `stale` are
  absent. A pre-D66 flow status "stale" shows as broken, and plan `warnings` are optional.
- **After a restart:**
  - D66, the new flags and bound links take effect.
  - `FLOW_INDEX_VERSION` 7 re-indexes each application on first read.
  - Recording needs action-capture 0.10.0 (`CAPTURE_WORKFLOW_VERSION`), with the words in `OLD_CAPTURE_WORKFLOW`.
- **apwt:** D-125 reaches runs only with an apwt built from playwright-appian `554ac7b` or later (57-13 releases
  v0.4.0).

### Notes for 57-12 part 7

- Install action-capture 0.10.0 and genesis-test-authoring 0.11.0.
- Use the proof apwt from playwright-appian HEAD (`554ac7b`). Never press *Update testing runtime* after it.
- The copy re-indexes on first read (version 7) and stays at DB v33 (no migration).
- Revert `7724495` (the `fixture()` workaround) through the Library before any row.
- Re-record R2's upload (P6-F1): the trace should carry `instructions` or `upload_only_in_scope`.
- Judge the review page in a real browser (U1–U8). Deviations 15 and 16 are for the user's call.
- The app-wide badge contrast (deviation 17) is a backlog item.

### Review

Round 1 (`reviews/57-20-review.md`): **NEEDS_CHANGES**, with B1 blocker, m1–m4 minor and n1–n5 nits. Deviations 15–19
were judged acceptable (15 to be confirmed by the user in part 7). The reviewer re-ran every gate, and every count
matched the As built. Fixes are in `5b54e3a8`, `c12f62e8` and `d755ef0`; "→ N" = tests that failed under the
mutation, each run alone on the working copy.

- **B1.** *Give it a value* failed on a pre-57 reuse: apply turns it into an update (F7) before the value is written.
  - Fix: `_values_written` writes into the `applied_code` of a reuse already converted (F7's `edge_written`, or D53's
    `as_new_action`), as `_links_written` does.
  - Test: `test_57_20_review_b1_give_value_on_a_pre57_reused_action_that_apply_first_turns_into_an_update`. It is the
    reviewer's scratch case: a stored action with no `from`/`to` and no default; afterwards the file holds the value
    and the edge.
  - Mutation b1 (the branch removed) → 1.
- **m1.** Deviation 20.
  - Test: `test_57_20_review_m1_a_later_failure_after_a_cases_own_data_is_the_cases_too`. The override is on the fill,
    the submit fails, and nothing moves; the control without the override goes stale.
  - Mutation m1x (per-step taint) → 1.
- **m2.** Decision 22.
  - Test: `tests/test_testexec_state_checks.py::test_57_20_review_m2_…`, a real node run. Its budgets are scaled down
    through `arrive_ts(own_ms, other_ms, others_ms)`: a stuck state is left out, and a slow own-state check still
    passes. The workflow test pins the shipped numbers.
  - Mutations: m2a (no shared budget) → 1; m2b (the own state loses its budget) → 0 at first, then → 1 after the test
    gained a slow, passing own-state check.
- **m3.** Decision 23.
  - Test: `test_57_20_the_label_and_only_forms_follow_the_trace`, extended: the page call and another section are
    refused for a section-counted field, and a page-counted field wants the page.
  - Mutation m3a → 1.
- **m4.** `bgOf` keeps multiplying opacity to the root.
  - Probe mutation p5: `opacity-50` on the card `<li>` → 2 entries; the opaque badge inside is counted.
- **n1.** Deviation 21.
- **n2.** `capture-graph.openingFocus`: the graph opens on the first flagged state or the state a flagged action
  reaches. Test in `capture-graph.test.tsx`; mutation n2a → 1.
- **n3.** Stated (the "covers its buttons" check is not mutation-proven).
- **n4.** The docstring says the card click is mouse only; the step list is the keyboard path.
- **n5.** For genesis-docs: a backlog entry for the app-wide `Badge` tone contrast (deviation 17).

Lesson candidate 6: **a mutation that survives names a test that never exercised the clause** (m2b survived until the
test gave the own state a check slower than the others' budget).

Round 2 (same report): **NEEDS_CHANGES**, with R2-M1 major and n6–n8 nits. Deviations 20–23 were judged acceptable,
22 once n8's wording is corrected. Fixes are in `369ed680` and `990d33a`:

- **R2-M1.** B1's D53 half was still refused: `_reuses_as_new` drops `as_new_action` and returns `match: "new"`, so
  the round-1 marker test never matched.
  - Fix: `_values_written` now writes the values into the `applied_code` of every non-reuse action that carries them,
    as `_links_written` does. Only the `input_has_no_value` resolution sets them, and only a reuse can have it.
  - The warning names `key or pid`.
  - Test: `test_57_20_review_r2_m1_give_value_on_a_reuse_saved_as_a_new_action`. It applies *Save as a new action*
    and *Give it a value* together: the new file has the default and the new `to`, and the stored file is unchanged.
  - Mutation r2m (the round-1 marker rule back) → 1.
- **n6.** The not-an-action refusal moved out of the `try`, so it is no longer wrapped twice.
- **n7.** The `graph_adapter` module docstring now says "from the first overridden step on".
- **n8.**
  - The shared deadline starts at the first other state. A failure on a cut-short budget is no verdict (the state is
    left out).
  - Decisions 7 and 22 are reworded.
  - The real-node test now asserts that a state with only about 100 ms left is left out, and that the own state's
    300 ms does not eat the others' budget.
  - Mutations m2c (no cut-short rule) → 1; m2d (deadline before the own state) → 1.
- **For the user (deviation 20):** a scenario whose every case overrides data on its first step never demotes
  anything on its route.

Gates after round 2:

| Gate | Result |
|---|---|
| genesis pytest | 2944 passed, 5 skipped (`/tmp/57-20/full-genesis-4.log`) |
| ruff genesis | clean |
| genesis-workflows `pytest workflows` | 762 |
| `validate_library` | 19 |
| `ruff action-capture` | clean |
| web | unchanged since `c12f62e8` |

Round 3 (same report): **SHIP**, with no new findings.
- The reviewer re-ran: both scratch tests (both pass), the touched files (122 passed), the timing-based state-check
  test 7 times (green each time), the full genesis suite (2944 / 5 skipped), ruff, workflows 762 and
  `validate_library` 19.
- `_locks_written` after a D53 conversion was closed by reading.
- Not re-run by the reviewer: r2m, m2c and m2d (code-tree writes are denied to it); its round-2 scratch stands in for
  r2m.
- Live acceptance stays open: 57-12 part 7.

## Context manifest

```toml
areas    = ["browser-testing", "web-shell"]
adrs     = ["ADR-027", "ADR-050", "ADR-081", "ADR-082", "ADR-083", "ADR-093", "ADR-094"]
lessons  = ["L-011", "L-034", "L-053", "L-089", "L-090", "L-109", "L-110", "L-115", "L-117", "L-123"]
docs     = ["tracker:specs/phase-57-test-flow-model/reviews/57-12-review.md", "tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-19-capture-review-and-picked-checks.md", "tracker:specs/phase-57-test-flow-model/57-17-part4-fixes.md"]
code     = ["playwright-appian/src/components/file-upload.ts", "playwright-appian/src/core/taxonomy.ts", "genesis/genesis/kb/flow_lifecycle.py", "genesis/genesis/kb/flow_model.py", "genesis/genesis/testexec/**", "genesis/web/src/features/testing/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-05", "57-08", "57-14", "57-17", "57-18", "57-19"]
```
