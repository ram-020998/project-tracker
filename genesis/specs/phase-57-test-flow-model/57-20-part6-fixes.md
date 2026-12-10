# 57-20 — Fixes from live acceptance part 6: uploads, stale re-checks, look-alike states, bound links, the review page

> **Status:** SPEC-DRAFTED 2026-12-10 (D66). Repos: playwright-appian (`src/components/file-upload.ts`,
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
- **Case overrides:** `graph_adapter.record_evidence` records no failure against a graph element for a step whose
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
6. **Not reached in part 6:** D61's *save as new action* (record a reuse with the other value), P3-F2's review-page path,
   R6/D65 (remove a test user), a start-page recording declaring no landing.

## 10. As built

*(genesis-dev fills: bases, commits, each fix with its test and mutation result, the upload address forms, the
look-alike flag's evidence shape, the template grammar, gates, decisions/deviations, lesson candidates, code-map
changes, review, notes for part 7.)*

## Context manifest

```toml
areas    = ["browser-testing", "web-shell"]
adrs     = ["ADR-027", "ADR-050", "ADR-081", "ADR-082", "ADR-083", "ADR-093", "ADR-094"]
lessons  = ["L-011", "L-034", "L-053", "L-089", "L-090", "L-109", "L-110", "L-115", "L-117", "L-123"]
docs     = ["tracker:specs/phase-57-test-flow-model/reviews/57-12-review.md", "tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-19-capture-review-and-picked-checks.md", "tracker:specs/phase-57-test-flow-model/57-17-part4-fixes.md"]
code     = ["playwright-appian/src/components/file-upload.ts", "playwright-appian/src/core/taxonomy.ts", "genesis/genesis/kb/flow_lifecycle.py", "genesis/genesis/kb/flow_model.py", "genesis/genesis/testexec/**", "genesis/web/src/features/testing/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-05", "57-08", "57-14", "57-17", "57-18", "57-19"]
```
