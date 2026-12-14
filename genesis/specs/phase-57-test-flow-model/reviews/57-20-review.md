# Review 57-20 — bases genesis `9f611a6f`, genesis-workflows `01675de`, playwright-appian `4146d4a` (genesis-review, 2026-12-11)

Heads reviewed: genesis `8930c352` (source, tests, fixtures, probe) + `9279d121` (`web/static` only: 92 files, every one
under `web/static/`), genesis-workflows `5b042e8`, playwright-appian `554ac7b`. All three resolve; nothing is pushed or
tagged. Code review of the whole diff only. No QA, no fleet. The live re-run is 57-12 part 7.

What this change does: it fixes the part 6 findings.
- **Uploads (D-125, action-capture 0.10.0).** An unlabelled upload is addressed by its instructions or as the only
  upload in its scope, and `v_segment` refuses a non-`fixture()` upload and a guessed label.
- **D66.** Stale elements are planned again and re-checked by runs. A failure under a case's own data no longer marks
  the graph.
- **Look-alike states.** Same-checks pairs are flagged, and checks that pass on another state are flagged from replay
  evidence. A reused screen's new states can be mapped, and a parallel action reused.
- **Bound link templates.** A contained match is proposed as a template such as `'{solicitationPiid} - {title}'`.
- **Review page (U1–U8)** and the U9 `input_has_no_value` flag.
- **Minors** m2–m7, the nits, and the probe extended to six pages plus zoom, text size and contrast.

## Gates (re-run by the reviewer, trees left as found)

| Gate | Result |
|---|---|
| genesis `pytest -q -p no:cacheprovider --deselect tests/test_config.py::test_server_readiness_probe` | **2940 passed, 5 skipped, 1 deselected** in 1353.9 s (log `/tmp/57-20-review-pytest.log`) |
| genesis `ruff check genesis` | All checks passed |
| web `npx tsc --noEmit` | exit 0 |
| web `npx eslint .` | 0 errors, 20 warnings (the pre-existing 20) |
| web `npx vitest run` | **109 files, 1463 passed** |
| web `npm run build` (in tree), then `git status --short --untracked-files=all` in a later message | **empty**: the committed bundle is fresh. The entry chunk `index-CHcLyZEq.js` has 0 `xyflow` / `elk.layered` hits |
| genesis-workflows `ci/validate_library.py` / `ci/validate_skills.py` | 19 workflows / 5 skills PASSED |
| genesis-workflows `pytest -q workflows --ignore=workflows/_fixtures` | **762 passed**; `ruff check workflows/action-capture` clean |
| playwright-appian `npm run lint`, `npm run typecheck`, `npm test` | clean, clean, **105 files / 1537 passed** |
| probe `node scripts/probes/phase57-product.mjs --out /tmp/57-20-review/probe` | **122 entries, all clean**, 0 page or console errors, 0 unstubbed reads. Vite on :5179 was closed afterwards |
| reviewer scratch test `/tmp/57-20-review/test_scratch_m1_pre57.py` (outside the tree) | **FAILS**: see B1 |

After every step: `git status` was empty in all three repos, and HEADs were unchanged. main (pid 50488 :8760) and
userb (pid 41258 :8761) were untouched; :8790 was not used.

## Checklist

### ADRs
- [N/A] ADR-001 (LangGraph owns control flow): no graph topology changed. action-capture keeps its nodes, and the new checks are program code in `_check_segment_sync` / `_replay_sync`.
- [N/A] ADR-003, ADR-007, ADR-008, ADR-013: no change to the local-app shape, roles, bundling or config UI.
- [OK] ADR-011 (reliability trio): no new agent node. `upload_problems` extends the existing `v_segment` validator (`graph.py:1924`). `validate_library` passed.
- [N/A] ADR-019: `CORE_MAJOR` untouched.
- [OK] ADR-021: no new write or deploy MCP node.
- [OK] ADR-026: U7 has no "by whom" (deviation 15). The page adds no actor or auth.
- [OK] ADR-027: shared primitives (`Badge`, `Select`, `Field`, `Input`, `RelativeTime`) and design tokens (`bg-primary-subtle`, `bg-surface-1/2`, `text-fg`/`fg-muted`, `border-border-strong`). No raw palette colours in the diff.
- [N/A] ADR-028: no new endpoint, and no `/api` in a component.
- [N/A] ADR-029, ADR-031, ADR-032, ADR-033, ADR-034, ADR-045, ADR-086: no trust, chat, credit or skill-provisioning change.
- [OK] ADR-030: no schema change. The DB stays v33, and `assertions_hash` already exists (`m0031_test_flow.py:101`).
- [N/A] ADR-035, ADR-037, ADR-041 to ADR-044, ADR-046, ADR-047, ADR-049, ADR-055 to ADR-065, ADR-067, ADR-070 to ADR-080, ADR-084, ADR-085, ADR-087, ADR-089, ADR-091, ADR-092: their areas were touched only by routing (`domain/transitions.py`, `VerificationSection.tsx`). Their rules did not change.
- [OK] ADR-050 (one lifecycle authority): the new edge `(stale, restore) → accepted` is in `GRAPH_TRANSITIONS` (`domain/transitions.py:284`). `flow_lifecycle.decide` only picks the action (`flow_lifecycle.py:49-71`), and the change goes through `FlowIndexStore._lifecycle_event` → `LifecycleService.transition` (`flow_store.py:133-143`). A grep found no other writer of a graph element's lifecycle. A pair outside the table returns None (`flow_lifecycle.py:71`).
- [OK] ADR-068: no design-object write. The P6-m1 / m3 file writes are Library workspace code.
- [OK] ADR-069 / ADR-094: action-capture `META.skills` is unchanged. genesis-test-authoring is 0.11.0 in its front matter and in `skills-registry.json`, and action-capture is 0.10.0 in META, `workflow.yaml` and `registry.json`. `validate_library` and `validate_skills` passed. Genesis `CAPTURE_WORKFLOW_VERSION = (0, 10, 0)` (`recording.py:115`).
- [OK] ADR-081: test code stays as workspace files. `state-checks.ts` is generated for one replay and never committed. Stored picks are added to the screen file through the apply commit (`capture_apply.screen_files`).
- [OK] ADR-082 / ADR-083: the extra replay checks are read-only `expect`s on the QA session the replay already has. Credentials are not touched.
- [OK] ADR-093: `grep` of the diff finds no `<select`, date/time `<input` or `window.confirm`. ESLint guard has 0 errors. The template and value editors use `Field` + `Input`.

### Lessons
- [OK] L-011: new shapes mirrored. `contract.test.ts` has `LINK_ROW_NO_VALUE` and the template check; `phase57-contract.ts` has `FLOW_READING.stale` and `FLOW_ISSUE_ALL.adopt`. `CAPTURE_FLAG_KINDS` is compared both ways through `outcomes.json` (`phase57-contract.ts:364`, `test_flow_api.py:685-687`).
- [OK] L-015: lazy graph libraries. The entry chunk has 0 `xyflow` / `elk.layered` hits (reviewer build).
- [OK] L-034: opens at zoom 1 with a 0.9 floor, Controls and MiniMap (`CaptureGraph.tsx:121-123, 237-240`). The probe reads zoom 1.00 on every capture case.
- [OK] L-053: every recording needs 0.10.0, and the words in `OLD_CAPTURE_WORKFLOW` say why (`recording.py:115-124`). The fakes moved (`test_57_20_versions_are_in_step`).
- [OK] L-089: `9279d121` holds only `web/static` (92 files, `git show --name-only`). The reviewer's rebuild left the tree clean, read in a later message.
- [OK] L-090: the probe covers the six pages at 1280 / 1440 / 1920 px in both themes, and the reviewer reproduced 122 clean entries. One gap in the contrast composite: **m4**.
- [VIOLATION→B1] L-094 (every producing path): `_values_written` assumes the proposal is still a `reuse`. Two earlier converters change it first: F7's edge write and D53's as-new. See **B1**.
- [OK] L-109: one reader each.
  - Links: `flow_model.parse_link` / `link_names` / `link_code` / `link_problem` are used by `_contract_link_problems`, `testexec_store._contract`, `set_input_links`, the planner (`tracked_names`, `step_needs`), `routed` / `recording` (`link_code`) and `proposals.checked_link_choices`. No other template parser exists; the generated JS only joins parts.
  - Look-alike states: `flow_model.indistinguishable_pairs` is used by `validate` (`flow_model.py:985-998`) and `capture_checks._state_flags` (`capture_checks.py:690-701`).
  - Landing: `landing_unusable` is used by `validate` → `route_service.read_plan_graph` → `planner.landing_warnings`.
- [OK] L-110: every fix lists a mutation run on a copy and restored by sha256. The reviewer used no `git checkout` and made no tree edit; the scratch test lives in `/tmp`.
- [OK] L-115: SKILL.md front matter still uses the `>-` block, and `validate_skills` passed.
- [OK] L-117: the probe uses the product's own pages and fixtures. Its negative controls are the p1–p4 mutations.
- [OK] L-122: the kind list is checked both ways (see L-011).
- [OK] L-123: no `/NN` opacity modifier on a `var()` colour in the diff. Tints use `*-subtle`, and the probe composites every tint in both themes.
- [OK] L-091 / L-097 / L-108: no new check-then-write. Lifecycle writes stay inside `record_arrival` / `record_replay` transactions through the service.
- [OK] L-103: `FlowIndexStore.unadopted` joins live catalog rows and excludes retired ones (`flow_store.py:759-768`).
- [OK] L-105 / L-129: no evidence with QA values committed by this sub-spec. The probe uses fixtures only.
- [N/A] L-010, L-012, L-014, L-017, L-025, L-027, L-030, L-041 to L-045, L-048, L-051, L-055 to L-058, L-061 to L-064, L-068, L-069, L-071 to L-076, L-081 to L-088, L-092, L-093, L-095, L-096, L-098 to L-101, L-104, L-107, L-111 to L-113, L-116, L-119, L-125, L-128, L-130, L-131: their areas were touched only by routing; the rules are not affected by this diff. L-111: acceptance stays open as 57-12 part 7, as the sub-spec says.

### Gates
- [OK] every gate in the table above, re-run by the reviewer.

## D66 through ADR-050 (asked)

- **Planner.**
  - `GRAPH_PLANNABLE` now includes stale. `route_floor` returns `unverified` for stale and `blocked` for broken or
    deprecated (`flow_lifecycle.py:77-86`).
  - Every `stale_ok` / `g_stale` path is gone. `validate_flow` returns `stale` (`stale_on_route`), and
    `FLOW_STATUSES = ("valid", "broken")`.
  - `pack_flow_rows` reads a `not_run` flow as Blocked (`graph_adapter.py:276-281`).
- **Decide.**
  - Arrival: a stale element verified at its current declaration → `verify`; else `verified_by` → `verify`; else
    `restore` (`flow_lifecycle.py:49-58`).
  - Replay: a stale transition → `restore` unless `was_verified` (`:60-61`).
  - A failure: stale → broken (`disagree`).
  - Tests: the decide table (`test_flow_index.py:395-410`), `test_a_never_verified_stale_element_needs_two_different_data_passes`,
    and the orchestrator test through the real `RunManager._finalize`.
- **After the run.** `_proven` is never true for an element that was stale when planned (`graph_adapter.py:164-168`).
  So a re-check reads Unverified, and the next run can read Passed.
- **Case override.**
  - `overrides` lists only the inputs whose value is the case's own data. `route_values` keeps only values that differ
    from the recorded defaults (`planner.py:420-427`, `:625-642`), so an ordinary step never carries it. I checked
    this because carrying it everywhere would have hidden every failure.
  - `record_evidence` drops a failing arrival and skips a failing replay for such a step (`graph_adapter.py:95-98, 113-115`).
    A pass is still recorded.
  - Test: `test_57_20_a_failure_under_a_cases_own_data_leaves_the_graph_alone_and_a_pass_still_counts`. It checks the
    screens, states and transitions unchanged, then the same failure without the override marks the state stale.
  - **Limit:** the taint covers only the overridden step itself. See **m1**.

## Capture flags end to end (asked)

`capture_checks` raises the flags in `reused_screen_flags`, `checks_pass_elsewhere`, `picked_checks_failed` and
`input_value_flags`. From there:
- `testexec_store.CAPTURE_FLAG_KINDS` gains six kinds (`testexec_store.py:105-118`).
- `capture_apply._resolve_one` handles `remove_check`, `map_states`, `reuse_stored` / `keep_new_action`, and
  `link_input` / `give_value` (`capture_apply.py:261-286`).
- `proposals.apply` writes them through `_parallel_actions`, `_values_written` and the `inputs_to_link` check.
- On the web: `CAPTURE_FLAG_KINDS` (`types/testing.ts:401-411`), `capture-flags.ts` labels (pinned for every kind by
  `part6.test.tsx`), and `StateMap` / `noValueResolutions`.
- Evidence path: action-capture `arrivals_of` keeps `states`. The result's `arrivals` go to the capture finalizer
  (`capture_finalizer.py:88, 249`) and to the apply re-check (`proposals.py:697, 707, 748`).

One break, in `give_value` on the U9 shape itself: **B1**.

## action-capture 0.10.0 (asked)

- `upload_problems` runs after `proposal_problems` (`graph.py:1924`).
- `state_checks_ts` imports stored screens from the `graph.json` `path`, checked against `^screens/…\.ts$`. It merges
  the picked marks, or the agent's checks, per state.
- In `_ARRIVE_TS`, each check races a 5000 ms timer. The `%` arguments are in the right order: stateResults first, then
  waitForScreen (`graph.py:705-740`).
- `arrivals_of` keeps only booleans (`:1646-1655`).
- Versions and registries are in step (ADR-094 line above).
- Findings: the per-check budget has no per-arrival bound (**m2**), and the `{ only: true }` address is not tied to
  its scope (**m3**).

## Web review page vs U1–U8 (asked)

U1 OK: opens at zoom 1 centred on the first flagged state, and the probe reads 12.0 px minimum text (n2: a flagged
action does not count). U2 OK: the minimum contrast the probe read was 4.61:1 (dark, link list case) and 5.18:1
(light). U3 OK: `isSelected` is shared by the graph, the step list and the cards; the selected card has an accent bar,
the tint and scroll into view (deviation 16). U4 OK: `cardOrder` gives visit order with step numbers, and notes sit
inside their cards (`warningsByCard`). U5 OK: `pathWords`, the record type by name, raw ids behind *Details*. U6 OK:
`LIST_MAX`, an option label with "N steps give it, nearest P", and the list measured at 512 px inside the window
(n1, n3). U7 OK except "by whom" (deviation 15): no decision controls, and `FlagRow` / `PickedRow` / `InputLinks` are
read-only, pinned by `capture-review.test.tsx`. U8 OK: `captureTitle`.

## Findings

### Blockers
- B1 **`give_value` (the U9 resolution) is refused for a reused action that apply first turns into an update**
  (`genesis/testexec/proposals.py:915-918`, called after `:415-419`).
  - What: apply runs `_reuse_edges_as_updates` (F7/D53) before `_values_written`. A reused action that declares no
    `from`/`to` (every pre-57 action) or gains a start is converted to `match: "update"` first. `_values_written` then
    accepts only `match == "reuse"` and raises.
  - Problem: this is exactly U9's case. The test's own docstring says "the stored pre-57 action's input had no
    default".
    - The reviewer's scratch test (`/tmp/57-20-review/test_scratch_m1_pre57.py`) reuses the repo's `real` fixture. It
      creates the test's search action without its `from`/`to` line, reuses it, and resolves `input_has_no_value`
      with `give_value`.
    - Result: `LibraryError: proposal P1: only a reused stored action's input is given a value here`.
    - The shipped test `test_57_20_m1_…` (`tests/test_testexec_links.py:756`) uses `SEARCH_CODE`, which already
      declares `from`/`to` (`:414`), so it never meets the conversion. The same refusal hits a reuse resolved
      `as_new_action` (`_reuses_as_new`).
  - Fix: in `_values_written`, accept a proposal F7 already turned into an update (`match == "update"` with
    `edge_written`). Build on `p.get("applied_code") or text`, as `_links_written` does for non-reuse proposals
    (`proposals.py:887-888`), and keep `code` as the replayed text. Add the regression test above (a pre-57 action with
    no `from`/`to`), and mutation-check it.
  - If skipped: in part 7, *Give it a value* on R2's stored pre-57 action answers 400. The only way out is a link,
    which a value with no producer cannot have.

### Majors
- none beyond B1. B1 also carries its missing regression test.

### Minors
- m1 **D66's case-override taint stops at the overridden step** (`genesis/testexec/graph_adapter.py:95-98, 113-115`).
  - What: only a step whose own plan entry has `overrides` is spared.
  - Case: a case sets `ACT-fill.startDate = ''`, and the fill's target state has no check on Start Date (route-verified,
    or a check on another field). The fill step passes. The next step, *submit*, fails because Appian keeps the form
    ("Start Date is required"). Its failing arrival and replay mark the summary state and the submit transition stale,
    and a second such run breaks them. That is the harm D66 set out to stop, moved one step later.
  - The sub-spec §3 wording ("a step whose inputs include a case data override") is met literally; D66's intent is
    broader ("a failure in a step run with a case's own data override is that case's failure").
  - Fix (needs a genesis-spec call): taint every later step of the instance once an overridden step has run, in the
    same `record_evidence` loop (one boolean). Or confirm the per-step reading in D66.
- m2 **The look-alike evidence has no per-arrival or total time budget**
  (`genesis-workflows/workflows/action-capture/graph.py:710-722`, test timeout `:971`).
  - What: each check of every state of the screen is raced against 5000 ms. A check of another state is expected to
    fail, and a failing `expect` runs its full timeout. So each arrival costs about (states − 1) × checks × 5 s.
  - Case: the Evaluations list in capture 12/14 holds four or more states. With two checks each, that is about 30 s
    per arrival. Eight arrivals on it add about 240 s to a replay whose test timeout is 600 s (`timeout: 600_000`),
    before the recording's own steps. A long recording then fails the replay on time alone.
  - A timed-out check also keeps running in the background (the race is not cancelled).
  - Fix: give other states' checks a short budget (for example 1500 ms), or give the arrival one shared deadline.
    Alternatively, measure a part 7 replay's duration and record the number.
- m3 **`v_segment` accepts `fileUpload({ only: true })` without the scope the trace counted in**
  (`graph.py:508`).
  - What: `_FILE_UPLOAD_CALL` matches any receiver, and `_ONLY_ADDR` checks only the argument.
  - Case: the trace says `upload_only_in_scope` for a field in section *Documents* on a page with two upload fields.
    The agent writes `appian.fileUpload({ only: true })`. `v_segment` passes, and the run fails "2 upload fields match
    it here".
  - D-125 says the only-in-scope address "always writes its scope".
  - Fix: record the action's scope in `trace_upload_addresses["only"]` and require the call's receiver to be that
    `section('…')` / `dialog('…')` (or the page when the trace has no scope). Add a test with the page-level call.
- m4 **The probe's contrast composite ignores opacity above the first opaque background**
  (`scripts/probes/phase57-product.mjs:385-394`, `bgOf`).
  - What: the loop multiplies `opacity` only up to the first opaque background and then breaks.
  - Case: put an opacity dim on the `<li data-proposal>` (no background when not selected). Every badge inside it
    (an opaque tint) stops the walk at the badge, so the li's opacity is never counted. The probe would pass faded
    badge words.
  - p2 was caught because that dim sat on the element that holds the background.
  - Fix: keep multiplying `op` up to the root after the background walk stops (one more loop). Add a p5 mutation with
    `opacity-50` on the li.

### Nits
- n1 `shared/ui/select.tsx:185`: `SearchableSelect` loses its `max-w-none`, so every searchable list in the app is now
  capped at 32rem and truncates long options (with a `title`). It is reasonable, but it is a shared-control change not
  named in deviation 18. Say so in As built.
- n2 `CaptureGraph.tsx:203`: U1's "first flag" looks only at state nodes. A recording whose only flag is on an action
  (for example `parallel_action`, `input_has_no_value`) opens on the first step. Also consider `laid.model.edges`
  flags.
- n3 the probe's "covers its row's buttons" check is not mutation-proven (said in As built). It is fine as a guard,
  but not evidence.
- n4 `ProposalsReview.tsx:186`: the card click is on an `<li>` with no role or key handler (mouse only). The keyboard
  path is the step list, so no a11y loss, but say so in the docstring.
- n5 deviation 17's app-wide `Badge` tone contrast (warning 4.16:1, success 4.27:1 light) has no backlog entry yet.
  genesis-docs should file it.

## Deviations (asked)
- **15 (U7 without "by whom"): acceptable.** Genesis is single-user with no auth (ADR-026), and a capture stores no
  actor. Adding one would need m0034 for a value that is always the same person. The user should confirm in part 7.
- **16 (dimming without opacity): acceptable, and right.** U2's 4.5:1 is a measurable rule. U3 says only "dimmed, not
  hidden", and the border, shadow and tint carry that. The probe's p2 showed the opacity dim at 2.0–3.7:1. Edge lines
  still use stroke opacity 0.4, which is a graphic, not text.
- **17 (`fg` words on tints on the review page; app-wide Badge tones left): acceptable as scoped**, provided the
  backlog item is filed (n5). Changing about 330 badges at once on the live fleet is a design-system change for its
  own sub-spec. Inside this page every badge was measured at ≥ 4.5:1.
- **18 (two pages outside the review page): acceptable.** The scenario plan's fixture badge and the Verification
  stats grid are layout fixes the probe found within P6-m6's scope. Each is pinned (`part6.test.tsx` "the probe's
  findings, pinned") and probe-mutated (p4). Add n1 to this list.
- 19 (the probe exempts disabled controls): acceptable under WCAG 1.4.3. The read-only page's absence of controls is
  pinned by `capture-review.test.tsx`.

## Not checked
- Anything live: QA replays (the real cost of m2), the upload on GAM Test, the look-alike flags on real arrivals, and
  the review page in a headed browser. All of this is 57-12 part 7.
- My own mutation runs: none on the tree. B1 was proven by a scratch test outside it. The author's mutation table
  (a1–a7, f1–f12, d1–d8, e1–e13, h1–h9, m1a–m5, n1–n3, w1–w22, p1–p4, g1–g2, r1) was not re-run.
- `test.skip` for a landing Block on a real Playwright retry (`routed.py` n3): read only, not run.
- The state-checks module against a stored screen file whose checks use `routeValue(data)` beyond the fixtures in
  `test_testexec_state_checks.py`.
- CI (57-13).

## Verdict: NEEDS_CHANGES

B1 must be fixed with its regression test: the U9 resolution fails on the pre-57 shape it was built for. Every gate is
green and the rest of the diff is sound. D66 goes through the one lifecycle authority, the readers are single, the
mirrors and versions are in step, and the review page meets U1–U8 within the accepted deviations. m1 needs a
genesis-spec decision before part 7. m2 should be fixed, or measured in part 7. m3 and m4 are small fixes.

---

# Round 2 — heads genesis `5b54e3a8` + `c12f62e8`, genesis-workflows `d755ef0`, project-tracker `0e26614` (genesis-review, 2026-12-11)

Reviewed: the diffs `8930c352..5b54e3a8`, `9279d121..c12f62e8` and `5b042e8..d755ef0`, the callers of the changed
functions (`ProposalService.apply` → `_reuse_edges_as_updates` / `_reuses_as_new` / `_parallel_actions` →
`_values_written` → `_links_written`; `record_evidence`; the recorder's `scope` and the generator's upload scoping in
playwright-appian `src/recorder/listener.ts:225-233`, `src/generator/analyze.ts:407-419`), and As built §10
(decisions 20–23, Review). playwright-appian is unchanged (`554ac7b`).

## Gates (re-run by the reviewer, one pytest at a time, trees left as found)

| Gate | Result |
|---|---|
| genesis `pytest -q -p no:cacheprovider --deselect tests/test_config.py::test_server_readiness_probe` | **2943 passed, 5 skipped, 1 deselected** in 1264 s (`/tmp/57-20-review/r2-pytest.log`), matching the As built |
| genesis `tests/test_testexec_state_checks.py` (the real-node m2 test, timing-based) run alone 6 times | 2 passed each time |
| genesis `ruff check genesis` | All checks passed |
| web `tsc --noEmit` / `eslint .` | exit 0 / 0 errors, 20 warnings (the pre-existing 20) |
| web `vitest run` | **109 files, 1464 passed** |
| web `npm run build`, then `git status --short --untracked-files=all` in a later message | **empty**. `c12f62e8` holds only `web/static/` (0 other paths) |
| genesis-workflows `validate_library` / `validate_skills` | 19 / 5 PASSED |
| genesis-workflows `pytest -q workflows --ignore=workflows/_fixtures`; `ruff check workflows/action-capture` | **762 passed**; clean |
| probe `node scripts/probes/phase57-product.mjs --out /tmp/57-20-review/probe-r2` | **122 entries, all clean**, 0 page/console errors, 0 unstubbed reads; :5179 closed afterwards |
| round-1 scratch `/tmp/57-20-review/test_scratch_m1_pre57.py` (the pre-57 shape) | **passes** now |
| new scratch `/tmp/57-20-review/test_scratch_r2_d53.py` (the D53 shape) | **FAILS**: see R2-M1 |

Afterwards all four trees had empty `git status`, and HEADs were unchanged (`c12f62e8`, `d755ef0`, `554ac7b`,
`0e26614`). main (pid 50488, :8760) and userb (pid 41258, :8761) were not touched, and :8790 was not used. No mutation
was run on a tree. Each mutation result below is the author's (As built), apart from the scratch tests.

## Each round-1 finding

- **B1: fixed for the F7 path, not for the D53 path.**
  - F7 path: the pre-57 reuse that F7 turned into an update now takes its value in `applied_code` (`proposals.py:928-930`).
    `test_57_20_review_b1_…` (`tests/test_testexec_links.py:825`) is the round-1 scratch case. It asserts the default,
    the kept edge and the contract's default. The round-1 scratch passes too.
  - D53 path: still broken. The fix says it covers a reuse resolved `as_new_action` (docstring `proposals.py:907-909`,
    and As built Review "B1"), but nothing tests that, and it does not work. See **R2-M1**.
- **m1: fixed, under the broader reading** (deviation 20, judged below).
  - `record_evidence` sorts each instance's results by `index`. A boolean `tainted` is set from the first step with
    `overrides` (`graph_adapter.py:94-100`). From that step on, a failing arrival is dropped and a failing replay is
    skipped. A pass is still recorded, and so is the session landing.
  - Test: `test_57_20_review_m1_a_later_failure_after_a_cases_own_data_is_the_cases_too` (`tests/test_testexec_routed.py:540`).
    The override is on step 0 and step 1 fails, and the lifecycles stay unchanged. The control run without the
    override demotes an element. The control's assertion is an `or` (state or transition stale), which is loose but
    enough to prove the taint.
  - The module docstring was not updated (**n7**).
- **m2: fixed.**
  - `arrive_ts(own, other, others)` fills `_ARRIVE_TEMPLATE`. I checked the seven `%` arguments against their
    placeholders: three in the comment, then `Date.now() + others`, then `own`/`other`, then `ARRIVAL_TIMEOUT_MS`.
    The order is correct.
  - The own state is sorted first (`graph.py:747`). Own refs and `STATE_CHECKS` keys are both full `screen:state`
    refs, which the real-node test proves: `evaluations-list:filtered` gets the own budget.
  - A state the budget never reached is left out (`if (done)`).
  - Worst case per arrival: the own state's checks × 5 s, then at most 20 s for the others. Against capture 12/14's
    shape (8 arrivals × at most about 12 s), that is about 96 s instead of about 240 s within the 600 s test timeout.
    The real number is still a part 7 measurement.
  - Two wording gaps, both nits: **n8**.
- **m3: fixed.**
  - `trace_upload_addresses["only"]` now holds `(type, label)` from the action's `scope`, or `("page", None)`.
  - The call's receiver is read by `_SCOPE_CALL`, anchored on `).` right before `fileUpload(` within 400 characters.
  - This matches playwright-appian. Its generator scopes a `fileUpload` only for a labelled `section` / `dialog`
    scope (`analyze.ts:407-419`), and the taxonomy has exactly those two scope types. So the workflow wants the same
    call the generated spec writes.
  - A scope held in a variable (`const docs = appian.section('Documents'); docs.fileUpload({ only: true })`) reads as
    the page, so it is refused. That fails closed, and the agent is told the form to write. Acceptable.
  - Test: the extended `test_57_20_the_label_and_only_forms_follow_the_trace` covers the page call and another
    section (both refused) and a page-counted field (wants the page).
- **m4: fixed.**
  - After the background walk stops, a second loop multiplies the opacity of every ancestor up to the root
    (`phase57-product.mjs:396-397`). When the first loop already reached the root, `e?.parentElement` skips the
    second loop.
  - The author's mutation p5 reports 2 entries. My probe re-run is clean.
- **n1**: deviation 21. **n2**: `openingFocus` (`capture-graph.ts:209-215`) also counts a flagged edge's target, with
  three cases pinned in `capture-graph.test.tsx:111`. **n3**: stated. **n4**: comment added (`ProposalsReview.tsx:187-188`).
  **n5**: handed to genesis-docs in the Review section. All OK.

## Findings (round 2)

### Blockers
- none.

### Majors
- R2-M1 **`give_value` is still refused for a reuse resolved `as_new_action` (D53), the half of B1 that the fix
  claims to cover** (`genesis/testexec/proposals.py:928`, with the cause at `:856`).
  - What: `_reuses_as_new` builds its output from `{k: v … if k not in ("key", "as_new_action")}` with `match: "new"`
    and no `edge_written` (`:856-860`). By the time `_values_written` runs, the proposal carries neither marker. The
    new `elif p.get("edge_written") or p.get("as_new_action")` is false for it, and `:932` raises.
  - Case: the scratch test `/tmp/57-20-review/test_scratch_r2_d53.py` uses the repo's `real` fixture.
    - It stores `SEARCH_CODE` with a `from`/`to` and an input with no default.
    - It builds a reuse to a different state with `as_new_action: True` and `input_values`. This is the shape
      `capture_apply._resolve_one` gives when *Save as a new action* and *Give it a value* are both chosen. Both flags
      can sit on one reuse: `input_value_flags` checks only `match == "reuse"` and a `no_value` row
      (`capture_checks.py:959-960`), and `reuse_to_differs` is independent of it.
    - It then calls `_reuses_as_new` and then `_values_written`, the order `apply` uses (`:414-422`).
    - The keys after D53 are `[applied_code, area, code, code_sha256, contract, from, id, input_values, kind, match,
      name, path, replay, role, to]`, with `match: new`.
    - Result: `LibraryError: proposal P1: its inputs cannot be given a value in the code (proposal P1: only a reused
      stored action's input is given a value here) — edit it by hand, then apply again`.
  - Problem: the person resolves both blocking flags, and Apply answers 400. The way out ("edit it by hand") is not
    available on a read-only proposal. The claim in the docstring and in As built is untested.
  - Fix (smallest): make the second branch match what `_links_written` does for every non-reuse proposal (`:887-889`).
    Either replace the `elif` condition with `else` for a proposal that carries `code`, or have `_reuses_as_new` keep a
    marker such as `"as_new_action": True` (check that no later reader treats that key as "not yet converted" first).
    - Add a regression test that goes through `apply` with both resolutions (`reuse_to_differs: as_new_action` +
      `input_has_no_value: give_value`), asserting the new file holds the default and the stored file is unchanged.
    - Mutation-check the test.
    - While there: the warning at `:937` uses `p.get('key')`, which is None after D53. It reads "None: input
      searchTerm now has the value …". Use `p.get("key") or pid`, as `_links_written` does (`:894`).

### Minors
- none.

### Nits
- n6 **A refusal is wrapped twice** (`proposals.py:921-922, 932` inside the `try` that ends at `:933`).
  - `LibraryError` subclasses `ValueError` (`library_service.LibraryError.__mro__`). Before this fix, the refusal
    was raised outside the `try`. Now `except (OSError, ValueError)` catches it and re-wraps it as "its inputs cannot
    be given a value in the code (proposal P1: only a reused …) — edit it by hand", which is the message R2-M1 shows.
  - Fix: raise the refusals before the `try`, or add `except LibraryError: raise` first. `_links_written` has the same
    pattern (`:880` inside the `try` at `:891`), which predates this fix.
- n7 **`graph_adapter.py` module docstring (`:14-17`) still states the per-step reading** ("a step run with a case's
  own data override … records no failure"). The code (`:90-100`) and deviation 20 now say "from that step on". Update
  the docstring so the next reader does not "fix" the code back.
- n8 **Decision 22 and decision 7 are not exact.**
  - Decision 7 still says "5000 ms per check" with no pointer to decision 22.
  - In `_ARRIVE_TEMPLATE`, `const others = Date.now() + OTHER_STATES_MS` is set before the own state runs
    (`graph.py:746`). The own state's time therefore counts against the "20 000 ms together" for other states.
  - A state reached with a sliver of budget (`Math.min(1500, others - Date.now())` of a few ms) is recorded with that
    check failed, not "left out".
  - Neither can raise a wrong flag. Both can only hide a look-alike.
  - Fix: start the deadline after the own state, or say both in decision 22. Mark decision 7 "superseded by 22".

## Deviations (asked)

- **20 (an override taints the rest of its instance): acceptable, and the better reading.**
  - D66's purpose is that a case's own data never demotes a shared element. The per-step reading only moved that harm
    one step later, as the round-1 m1 case showed.
  - The cost is lost negative evidence on the part of the route after an override, in that instance only. Passing
    arrivals and replays still count, and default-data instances and other runs still see a real break.
  - The alternative (taint only until a later step's state check passes) would need a judgement of which failures
    the data could cause. Genesis cannot make that judgement from evidence, so the simple rule is right.
  - One consequence to tell the user when they confirm it in part 7: a scenario whose every case overrides on its
    first step never demotes anything on its route. Such a route's breakage is found only by other scenarios, packs
    or a fixture run. Record that in the confirmation.
- **21 (`SearchableSelect` capped at 32rem): acceptable.** It is now named as a shared-control change (round-1 n1).
  The probe and vitest are green with it.
- **22 (look-alike budgets): acceptable**, with n8's wording corrections. The own state keeps a full budget (it
  decides `state_ok`), and the others are bounded. Leaving out an unreached state cannot raise a false flag.
- **23 (`{ only: true }` on the counted scope): acceptable, and correct.** It agrees with playwright-appian's
  generator (`analyze.ts:407-419`) and with D-125's "always writes its scope".

## Not checked (round 2)
- The author's mutations b1, m1x, m2a, m2b, m3a, p5 and n2a were not re-run. My writes to code trees are denied, so I
  relied on the two scratch tests outside the trees instead.
- Anything live (part 7): the real replay duration under the m2 budgets, and the m1 taint on a real case run.
- `_locks_written` after a D53 conversion with `locks` (the same marker question as R2-M1). I did not probe it, and
  it is worth one assertion in R2-M1's test.
- CI (57-13).

## Verdict (round 2): NEEDS_CHANGES

R2-M1 must be fixed with a regression test through `apply`. The B1 fix covers the F7 (pre-57) path but not the
D53 (`as_new_action`) path that its docstring and As built claim, and a scratch test proves that path still answers
400. It is a one-branch change. m1–m4, n1–n5 and the n2 test are done. Every gate is green at the same counts as the
As built (genesis 2943 / 5, vitest 1464, workflows 762, probe 122 clean, fresh bundle). Deviations 20–23 are
acceptable. n6–n8 are small and can go with the R2-M1 commit.

---

# Round 3 — heads genesis `369ed680`, genesis-workflows `990d33a`, project-tracker `53c89dc` (genesis-review, 2026-12-14)

Reviewed: the diffs `c12f62e8..369ed680` (`proposals.py`, `graph_adapter.py`, two test files), `d755ef0..990d33a`
(`workflows/action-capture/graph.py`), the As built changes in `53c89dc`, and the callers in `ProposalService.apply`
(`proposals.py:409-430`: `_reuses_as_new` → `_values_written` → `_links_written` → `_locks_written`). The producer of
`input_values` is the only one: `capture_apply.py:271-286` (`give_value`, raised only on a reuse's
`input_has_no_value`). No web change (`web/static` stays `c12f62e8`); playwright-appian unchanged (`554ac7b`).

## Gates (re-run by the reviewer, one pytest at a time, trees left as found)

| Gate | Result |
|---|---|
| scratch `/tmp/57-20-review/test_scratch_r2_d53.py` (the D53 shape that failed in round 2) | **passes** |
| scratch `/tmp/57-20-review/test_scratch_m1_pre57.py` (the pre-57 shape) | passes |
| `tests/test_testexec_links.py` + `test_testexec_state_checks.py` + `test_testexec_routed.py` + both scratches | **122 passed** in 151 s |
| `tests/test_testexec_state_checks.py` (timing-based) run alone 7 times in sequence | 2 passed each time (6.6–19.7 s) |
| genesis full `pytest -q -p no:cacheprovider --deselect tests/test_config.py::test_server_readiness_probe` | **2944 passed, 5 skipped, 1 deselected** in 1280 s (`/tmp/57-20-review/r3-pytest.log`), matching the As built |
| genesis `ruff check genesis` | All checks passed |
| genesis-workflows `pytest -q workflows --ignore=workflows/_fixtures` | **762 passed** |
| genesis-workflows `ruff check workflows/action-capture` | All checks passed |
| genesis-workflows `python ci/validate_library.py` | LIBRARY VALIDATION PASSED (19) |

Afterwards all four trees had empty `git status --untracked-files=all` and HEADs unchanged (`369ed680`, `990d33a`,
`554ac7b`, `53c89dc`). main (pid 50488, :8760) and userb (pid 41258, :8761) were not touched; :8790 was not used. The
mutations r2m, m2c and m2d are the author's (As built); my writes to code trees are denied, so the round-2 scratch,
which failed on `5b54e3a8` and passes on `369ed680`, stands in for r2m.

## Each round-2 finding

- **R2-M1: fixed.**
  - `_values_written` (`proposals.py:902-939`) now has two branches: a `reuse` becomes an update of the stored file
    (unchanged), and every other action carrying `input_values` gets them in its `applied_code` (`:930-932`), the same
    rule `_links_written` (`:888-890`) and `_locks_written` use. That covers both F7 (an update with `edge_written`)
    and D53 (`match: "new"`, no marker). A non-reuse that did not come from a reuse cannot carry `input_values`: the
    only writer is the `give_value` resolution (`capture_apply.py:285`), and its flag is raised only on a reuse.
  - The warning uses `p.get("key") or pid` (`:936`); the test asserts it starts with `P1:`.
  - Test: `test_57_20_review_r2_m1_give_value_on_a_reuse_saved_as_a_new_action` (`tests/test_testexec_links.py:858`)
    goes through `apply` with both flags raised by the real `check_proposals` (asserted) and both resolutions. It
    asserts the stored file is byte-identical, a new key, the default in the new file, the new `to`, and the warning.
  - Round-2 "Not checked" item (`_locks_written` after D53): closed by reading. Its non-reuse branch (`:980-982`, the `else` after `locks = todo`)
    writes into `applied_code` with no marker check, so a D53 conversion with `locks` is handled the same way.
- **n6: fixed.** The not-an-action refusal is raised before the `try` (`proposals.py:920-923`), so it reaches the
  person as written. `_links_written` (`:880-883`) and `_locks_written` (`:961-964`) keep the old pattern; that
  predates 57-20 and is not a finding of this sub-spec.
- **n7: fixed.** The `graph_adapter.py` module docstring (`:15-18`) now says "from the first step run with a case's own
  data override … on", matching the code and deviation 20.
- **n8: fixed.**
  - `_ARRIVE_TEMPLATE` (`graph.py:747-761`): `others` starts at 0 and is set to `Date.now() + others_ms` when the
    first other state starts (`:752`), so the own state's time no longer counts against it. A failed check on a
    budget below `other_ms` breaks with `done = false` (`:757`), so a cut-short state is left out. A pass on a
    cut-short budget is still recorded, which is right (a pass is a verdict).
  - The template uses named placeholders (`:724`), which removes the seven-argument ordering risk I checked by hand in
    round 2. Each placeholder is filled from the dict; the shipped `_ARRIVE_TS` and the real-node test both render.
  - The test (`tests/test_testexec_state_checks.py:148-159`) gives the others 300 ms: `waiting` fails on its full
    200 ms and is kept as a failure, `stuck` gets about 100 ms and is left out, and at `filtered` (own state, 300 ms
    slow check) `list-open` still runs, which fails under the old start-of-arrival deadline (author's m2d → 1).
  - Decision 7 now points at decision 22; decision 22 states the later deadline and the cut-short rule.

## Findings (round 3)

### Blockers
- none.

### Majors
- none.

### Minors
- none.

### Nits
- none new.

## Not checked (round 3)
- The author's mutations r2m, m2c and m2d were not re-run (writes to code trees are denied); the round-2 scratch is
  the independent evidence for r2m.
- Anything live (part 7): the real replay duration under the m2/n8 budgets, the m1 taint on a real case run, and a
  real *Save as a new action* + *Give it a value* apply from the review page.
- CI (57-13).

## Verdict (round 3): SHIP

R2-M1 is fixed in the shared function with a regression test through `apply` that raises both flags for real, and
the round-2 scratch that proved the bug now passes. n6–n8 are done, and n8's change is pinned by a test that the old
deadline fails. Every gate is green at the As built counts (genesis 2944 / 5 skipped, ruff clean; workflows 762,
`validate_library` 19, ruff clean). No new problem found. Live acceptance (part 7) is still open.
