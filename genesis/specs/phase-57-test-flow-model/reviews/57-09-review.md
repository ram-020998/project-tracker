# Review 57-09 — genesis base ebc2d943 → 7c438180; genesis-workflows base 4b7e2ce → e793da8 (genesis-review, 2026-12-02)

What this change does: test-design-analysis 0.3.0 groups scenarios by the screen they are verified on, gives every
case a `targetScreen`, refuses new `e2e-N` cases, and Genesis stores that screen at Finalize and top-up (KB-confirmed
UUIDs only). story-verification 0.3.0 has the author write check-only case scripts bound to flow-graph states. A new
`bind` program node sends disputed or unbound bindings to the standard gate, which gains a `leave_unbound` answer.
Execution runs legacy suites plus routed specs. Genesis's one `verification_verdict` decides the outcome, and the app
finalizer re-checks the card move against the stored rows.

Commits resolved: genesis `7c438180` (one commit over `ebc2d943`); genesis-workflows `57c5788`, `e793da8` over
`4b7e2ce`. All local, unpushed. No fleet restart; no live QA run (D38; acceptance is 57-12).

## Gates (re-run by the reviewer)

| Gate | Result |
|---|---|
| genesis `pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` | **2715 passed, 4 skipped, 1 deselected** (16 m 57 s), exit 0 |
| genesis `ruff check genesis` | All checks passed |
| web `npm run lint` | 0 errors, 20 warnings, exit 0 |
| web `npm run typecheck` | clean |
| web `vitest run` | **95 files, 1302 passed** |
| stale bundle (`vite build --outDir /tmp/57-09-static` + `diff -r … web/static`) | identical (diff exit 0); no bundle commit needed |
| genesis-workflows `ci/validate_library.py` | PASSED, 19 workflows |
| genesis-workflows `ci/validate_skills.py` | PASSED, 5 skills (front matter strict, L-115) |
| genesis-workflows `pytest -q workflows --ignore=workflows/_fixtures` | **719 passed** |

## Checklist

`genesis-ctx check` mapped both diffs to 8 areas and listed most ADRs/lessons. These are the ones that apply:

- [OK] ADR-001: LangGraph owns control flow. `bind` and `leave_unbound` are program nodes with conditional edges (`story-verification/graph.py:1420-1440`); the agent never routes.
- [OK] ADR-011 / ADR-089: the reliability trio is unchanged on `author` (`attach_reliability(... nxt="bind")`). The binding check uses the one standard `escalation_gate`, registered as `key="bind", retry_to="author", accept_to="execute"` (`graph.py:1416`). `leave_unbound` is an `extra_options` entry with `available` gating (`graph.py:1401-1407`, `1259`). Tests: `test_every_binding_gate_answer_takes_its_route`, `test_leave_unbound_is_offered_only_at_the_binding_gate`.
- [OK] ADR-012: `graph.py` imports nothing from Genesis. It calls `VerificationTools.bindings/generate/verdict` through the tools object. The reexecute copy of `route:`/`@route-` matches `routed.project_of/tag_of` (`genesis/testexec/routed.py:133-138`).
- [OK] ADR-010 / ADR-018 / L-042: the flow graph goes to the author as `inputs/flow-graph.json` (`verification_service.py` `_write_inputs` → `_flow_graph`), and bindings go to `bindings.json`. State keeps only `bind.open` rows and `bind.unbound` keys.
- [OK] ADR-078 (amendment): scenarios are screen-first with ≥ 1 step, `screenReason` only when a scenario spans screens, and no new cases. This is enforced in `check_scenarios` (`test-design-analysis/graph.py:1728`) and `check_suite` (`:750`), and the critic has item (6). Finalized scenarios are untouched (D12). Tests: `test_check_scenarios_*`, `test_feature_6_shapes_the_journey_is_refused_and_screen_first_groups_pass`.
- [OK] ADR-079 / L-095: target-screen objects are resolved by the same `resolve_object` as object links, so a UUID is kept only when the KB confirms it (`kb/testdesign.py` `_design_target_screen`). Test: `test_finalize_and_topup_store_the_target_screen_with_kb_confirmed_uuids_only` (a fake UUID is stored unresolved).
- [OK] ADR-084 (amendment): `verification_verdict` (`verification_flow.py:234`) maps all Passed → passed, a Failed product defect → failed, and Blocked/Unverified/Stale → the gate, never Implementation. The finalizer's `_refusal` (`story_verification_finalizer.py:250`) enforces this on stored rows. Tests: `test_the_verdict_table` (10 rows), `test_a_blocked_story_never_goes_to_implementation_unless_the_person_sent_it_back`, `test_a_passed_decision_needs_every_story_case_passed`.
- [OK] ADR-082 / ADR-083: the agent still uses Kiro's shell with the `npx --no-install apwt -s <session>` prefix. `fingerprint` is read-only. See the deviation section.
- [OK] ADR-093: the web change is types and fixtures only; no new controls.
- [OK] ADR-094: `META.skills` is unchanged (`SKILLS = ["playwright-appian","genesis-test-authoring"]`); validate_library passes.
- [OK] L-064 / L-076: the scenario turn emits refs only, over one shared pool (`compose_scenarios_prompt`).
- [OK] L-083: the fixtures are feature 6's shapes (`feature6_pool.json`). One fixture pair now encodes a duplicate step (m3).
- [OK] L-093: `store.finish(...)` runs in `_finish_execution` before `_transition`, which is last and is the idempotency sentinel.
- [OK] L-106: the bind gate prompt is built from the open rows (`_escalate_prompt` `key == "bind"` → `_binding_line`). The decide prompt names each case's outcome and cause plus the Stale ones. Test: `test_the_decide_prompt_names_each_cause_and_stale_cases_for_revalidation`.
- [OK] L-109: overlay scripts are read by the workspace scanner plus `model_from_scan` (`verification_flow.overlay_binding_decls`); there is no second parser.
- [OK] L-115: skill version 0.5.0; validate_skills runs the strict front-matter check.
- [OK] L-120: `totals["run_status"] = rec.status` on every path (`story_verification_finalizer.py:182`). Test asserts `ex["totals"]["run_status"] == "done"`.
- [OK] L-128: `overlay_decls` reads paths only after `overlay_problems` has enforced `^cases/TC-\d+\.ts$` (`_check_author_sync` order), and it skips `..`.
- [VIOLATION] L-110 / coding-standards §4 (test with the change): the finalizer's routed branch has no test. See M1.
- [OK] L-094: callers of the moved `classifications`/`classify_rows` (finalizer, `_mark_broken`) were updated, and `generate()`'s new keyword arguments have defaults. `decide_outcome`/`story_case_status` were deleted and only their own test used them (replaced by `test_decide_from_genesis_verdict`).
- [OK] L-088 (guard plus bypass/positive corpus): N/A as built. No apwt subcommand guard exists to extend (see Deviation).
- [OK] Gates: every gate listed above is green.
- [N/A] All other listed ADRs/lessons (chat, KB sync, memory, hub, parser, db migrations: no migration here, `current_version` unchanged).

## Deviation: `fingerprint` in "Genesis's apwt subcommand allowlist"

**Acceptable; do not build a guard here.** I confirmed that Genesis has no apwt subcommand allowlist:

- `grep` for an apwt allow/command list in `genesis/genesis` and `genesis/packages` finds none.
- `NODE_BUILTINS` in `genesis_core/nodes/agent.py:37` grants the shell as a whole.

ADR-083 records the browser agent's unrestricted shell as the accepted risk until Phase 52 (agent runtime
isolation). It names Phase 52 as the fix, not a per-command guard. `apwt fingerprint --json` is read-only, so allowing
it widens nothing the shell could not already do. A new command-parsing guard would be a new security mechanism, and
it belongs with Phase 52's isolation design (L-088 applies when that guard is built).

Two things are still owed:

- The As built must record the deviation and say that the spec's premise, inherited from 57-04 §6.10, was wrong.
- The guard idea must be filed in `specs/backlog/` as Phase 52 input.

The skill now lists `fingerprint` (`SKILL.md` §6, §8).

## Findings

### Blockers
None.

### Majors

- M1 **The finalizer's routed path is untested** (`genesis/chat/story_verification_finalizer.py:153-158, 174-176, 193-198, 271`).
  - What: since 0.3.0, every story-case script is check-only, so every real verification has `plan.json.routed`. The finalizer then:
    - adds `selection["routed"]`;
    - builds rows through `exec_finalizer._graph_rows`;
    - classifies the routed rows;
    - widens `all_cases` and `skip` through `plan_keys([], routed)`;
    - in `_mark_broken`, maps a script defect to a case through `routed_ids`;
    - in `_refusal`, re-reads those stored routed rows to allow or refuse the card move.
  - Problem: `grep routed tests/test_story_verification.py` finds nothing. Every finalizer test writes a legacy-only `plan.json` (`_write_run` uses `env.svc.plan(...)`). Nothing fails if, for example:
    - the stored graph rows lose `case_id` or `classification`, so `verdict()` sees no Failed product defect and refuses every real "failed" decision, leaving the card stuck in Verification;
    - `routed_ids` mis-maps a key, so a routed script defect is never marked broken.

    `test_generate_routes_…_verdict_reads_the_routed_rows` covers the worker-side `VerificationTools.verdict`, not the app finalizer's stored-row path.
  - Fix: add one `test_story_verification.py` case through the real `RunManager._finalize` (L-093 pattern). Write a `plan.json` with a `routed` plan from `tools.generate(...)` and a routed step document. The case should assert:
    - (a) the stored execution rows include the route steps (`step_kind`), with the product classification on the failed case row;
    - (b) a "failed" decision moves the card to Implementation;
    - (c) the same rows with a `script` class leave the card in Verification and mark the routed case broken.
  - If skipped: the main 57-09 production path reaches 57-12 live acceptance unproven, with a refusal that only logs (m1).

### Minors

- m1 **A refused card move is visible only in the server log and repeats on every board read** (`story_verification_finalizer.py:224-228`).
  - What: `_refusal` returns False after `log.error`. The stage is not completed, nothing is written to the execution or stage, and `reconcile_story_stage` re-runs `finalize_run` on each read, logging again each time.
  - Problem: a run that says "failed" but whose stored rows show no Failed product defect leaves the card in Verification. The run looks finished, and the person sees no reason.
  - Fix: store the refusal once where the card and execution pages already read, for example the story stage row or the verification's `result.json` copy in the stage folder, so the person sees why. Log at most once per run.
- m2 **Version skew: a story-verification < 0.3.0 run behaves wrongly under this app** (`verification_service.py` `_launch`; `story_verification_finalizer.py:250-254`).
  - Case 1: app at 7c438180 with the library still at story-verification 0.2.1 (installing is a separate step, L-033). The old `send_back` writes no `sent_back`, so `_refusal` overrides the person's "Send back to Implementation" when no product defect failed.
  - Case 2: the old author writes navigating scripts while committed 57-08 bindings route a scenario. `generate()` then raises "a routed verification needs its execution key", because 0.2.1 passes none.
  - Fix: in `_launch`, refuse an installed story-verification older than 0.3.0 with the reason, the same way it refuses playwright-appian < 0.4.0 two lines above.
- m3 **A regenerated fixture pair now encodes a duplicate step, and a test pins it** (`tests/test_test_design_stage.py:508-509`; the vendored `proposals.json` and `test-design.json` goldens).
  - What: the new design golden puts TC-000002 in TS-000001, and the unchanged top-up golden still inserts TC-000002 into TS-000001 at position 3. The test now expects `["TC-000001","TC-000005","TC-000002","TC-000002"]`.
  - Problem: the fixtures no longer show a real top-up, and nothing refuses an `addSteps` of a case its scenario already holds (`check_scenarios`, `graph.py:1735-1750`). The scenario page's reorder (`case_ids`) becomes ambiguous for such a scenario.
  - Fix: change the golden `addSteps` entry to a case not in TS-000001 (or to another scenario), and add the refusal to `check_scenarios`.
- m4 **A top-up `addSteps` can make an existing scenario span screens unchecked** (`test-design-analysis/graph.py:1735-1750`, `check_suite:750`).
  - What: the screen rule is applied to new scenarios only. Inserting a new case on screen A into an existing post-57-09 scenario whose cases are on screen B passes both validators. The prompt only says "Prefer …".
  - Fix: in `check_scenarios`/`check_suite` top-up mode, compute `_spans_screens` over the existing scenario's steps plus the inserted case. Refuse when it spans screens (an `addSteps` has no `screenReason`). Cases from before 57-09 have no screen and still do not count.
- m5 **As built is empty** (`57-09-test-design-and-verification.md` §6 still has the placeholder).
  - It must record the commits, the gate shape, the mapping, the fingerprint-allowlist deviation, and the `unchecked` decision. `unchecked` means a case runs without the person when either side has no KB-confirmed object, for example a NEW interface or a pre-57-09 case with no target screen. That is a reading of §3 the spec does not state.
  - It also needs the notes for 57-11/57-12: "Record from the nearest known state" appears only as gate text, not as an action.

### Nits

- n1 `VerificationTools.targets` (by key, `verification.py:326`) duplicates `RouteService._targets` (by id), which `_route_plans` also calls privately (`:391`). One reader by id would do; `bindings()` could map keys to ids from the plan.
- n2 `_execute_sync` and `_reexecute_sync` call the full `tools.verdict(..., triage=None)` only to get `routed_rows`, which re-runs `record_evidence` (made harmless by `once=True`). Calling `tools.routed_rows(...)` directly says what is meant.
- n3 `_insert_case` builds its SQL around a test that seeds a v26 store (`kb/testdesign.py:1123-1130`). It works, but production SQL now bends to a test fixture; a comment pointing at the test is all that keeps it.
- n4 The grep/tag assembly in `VerificationTools.generate` is a near-copy of `TestExecutionService.orchestrate` (`execution_service.py:198-202`). A shared helper in `routed.py` would keep the two equal.

## Not checked

- A live run on QA: the author binding real cases from `flow-graph.json`, `apwt fingerprint --json` on a real session, routed specs running, and the bind gate in the browser. This is deferred to 57-12 per D38, and no fleet restart was done.
- Whether test-design-analysis 0.3.0's prompts produce screen-first scenarios and correct `targetScreen` objects on a real feature. Only the validators and fixtures were checked, not a model turn.
- The routed finalizer path end to end (M1); I reasoned about it from the code but did not prove it.

## Verdict: NEEDS_CHANGES

Fix M1 (a finalizer test over a routed plan: stored route rows, the failed and script-defect moves, the broken mark).
Also do m5: the As built, including the accepted fingerprint deviation and a backlog item for the Phase 52 guard.
m1–m4 should go in the same round; they are small. Every gate is green.

## Round 2 — genesis 7c438180 → 7a2f9578; genesis-workflows e793da8 → 771b0d9 (genesis-review, 2026-12-04)

The delta is one commit per repo, all local and unpushed. There was no fleet restart and no live QA run (D38;
acceptance is 57-12). I read both diffs whole, plus `VerificationTools.verdict`, `recording._version`,
`_norm_existing`/`check_suite`/`check_scenarios`, the web `VerificationSection.tsx`, and the new
`specs/backlog/phase-57-follow-ups.md`.

### Gates (re-run by the reviewer on the heads)

| Gate | Result |
|---|---|
| genesis `pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe tests` | **2718 passed, 4 skipped, 1 deselected** (17 m 13 s), exit 0 |
| genesis `ruff check genesis` | All checks passed |
| web `vitest run` (the top-up fixtures changed) | **95 files, 1302 passed** |
| web `npm run typecheck` / `npm run lint` | clean / 0 errors, 20 warnings |
| stale bundle (`vite build --outDir /tmp/57-09-r2-static` + `diff -r … web/static`) | identical (exit 0) |
| genesis-workflows `ci/validate_library.py` / `ci/validate_skills.py` | PASSED 19 / PASSED 5 |
| genesis-workflows `pytest -q workflows --ignore=workflows/_fixtures` | **720 passed** |

**The liveness flake.** `test_run_liveness.py::test_live_reconnect_that_missed_nothing_gets_no_resync` passed in my
full run. No 57-09 commit touches it or its code: `git log ebc2d943..HEAD -- tests/test_run_liveness.py genesis/runs
genesis/api/routes` is empty. It is a pre-existing timing flake, unrelated to this change, and does not block.

### Per-finding status

- **M1: fixed.** `test_a_routed_verification_stores_its_route_rows_and_moves_the_card_by_them[product|script]` runs
  through the real `RunManager._finalize` (L-093). It uses a `plan.json` whose only story scenario is a
  `plan_scenario(...)` routed plan, plus that instance's step document. It asserts:
  - `selection.routed` is stored;
  - the stored rows with `step_kind == "case"` carry the instance key. `next(...)` raises on an empty list, so the
    list cannot be empty;
  - the failed case row has `(outcome, cause, classification) == ("failed", "assertion", cls)`;
  - `status == "failed"` and `run_status == "done"` (L-120);
  - the lane is `implementation` for a product defect and `verification` for a script defect;
  - `automation_status == "broken"` only for a script defect, which covers the `routed_ids` mapping.

  All three cases I asked for are covered.
- **m1: partly fixed. Carried as R2-m1 below.** The refusal is now stored as `refused` in the stage folder's
  `result.json` (`story_verification_finalizer.py:206, 227-232`), and `StoryVerificationService.view` returns it. It
  is logged only when the reason changes. Because the file is recopied on every pass, a later non-refused pass drops
  the field. The test covers the stored field, the view, and no second log on reconcile. The person still cannot see
  it, though: the web never reads `refused` (see R2-m1).
- **m2: fixed.** `MIN_WORKFLOW_VERSION = (0, 3, 0)` and `_workflow_problem()` (`verification_service.py:58, 249-260`)
  are checked in `check()` before the card moves and again in `_launch`, which catches a downgrade after the start.
  An unreadable version reads as `(0,)` and is refused (`recording._version`). Test:
  `test_an_older_story_verification_workflow_is_refused_before_the_card_moves`, where the card stays in `deployment`.
  Small point: the refusal reuses `code="not_installed"` for an outdated workflow. That is acceptable because the
  message says "update … to 0.3.0 or later".
- **m3: fixed.** `_add_step_problems` refuses an `addSteps` whose scenario already holds the case, in both
  `check_scenarios` and `check_suite`, so the heal path is covered too
  (`test-design-analysis/graph.py:708-727, 777-778, 1777-1778`). The goldens now insert TC-000004, a pre-57-09 case
  with `target_screen: null`, so the top-up test expects `TC-000001, TC-000005, TC-000004, TC-000002` with no
  duplicate. The vendored genesis goldens and the web fixtures follow. Tests:
  `test_topup_add_steps_never_duplicate_a_step_or_make_a_scenario_span_screens`, plus the heal duplicate in
  `test_topup_heal_patches_add_steps`.
- **m4: fixed, with one edge case. See R2-m2.** Insertions into one scenario add up, a case with no screen is not
  counted, and `_norm_existing` now reads both `target_screen` and `targetScreen`. Without that last change the
  blackboard copy hid every existing screen, so the commit also fixes a real bug that round 1 missed. The span case
  is tested.
- **m5: open, as planned.** The As built must contain:
  - the commits of both rounds;
  - the gates;
  - the fingerprint-allowlist deviation, including that the 57-04 §6.10 premise was wrong (backlog §1 is filed and
    adequate);
  - the `unchecked` binding decision: a case runs unasked when either side has no KB-confirmed object;
  - the `MIN_WORKFLOW_VERSION` coupling, so the app and the library must release together (L-057);
  - the 57-11/57-12 note that "Record from the nearest known state" is gate text, not an action;
  - R2-m1 and R2-m2 as routed follow-ups;
  - backlog §2, routed attachments.
- **n2: fixed.** `_execute_sync`/`_reexecute_sync` call `tools.routed_rows(...)` directly. `routed_rows` labels
  `scenario_key`/`case_key`, and `verdict` returns the same list (`verification.py:476-501, 528`).
- **n1, n3, n4: accepted.** They are filed in backlog §3.
- **Fingerprint-allowlist deviation: accepted.** It is filed as Phase 52 input in backlog §1, which correctly names
  L-088, the bypass and positive corpora, and the subcommands to refuse.

### New findings

#### Blockers / Majors
None.

#### Minors

- R2-m1 **A refused card move is stored but not shown** (`web/src/features/workbench/VerificationSection.tsx:227-228`).
  - What: the Results block renders `Result: <Badge>{v.result.decision}</Badge>`. For the m1 case it shows a red
    "failed" while the card stays in Verification. `refused` is not in `VerificationView`'s type, and no component
    reads it (`grep -rn refused web/src` finds nothing in testing or workbench).
  - Problem: the person still sees no reason, which was m1's point. The reason is only in the API body.
  - Fix: add `refused?: string` to the result type, and render a line under the badge such as "The card stayed in
    Verification: {refused}". Add one vitest with an axe check, then rebuild and commit `web/static/`.
  - Where: this round, or 57-11 (run views) if it is routed there in the As built and backlog. It does not block,
    because the stage stays visibly in Verification and the run report is reachable.
- R2-m2 **A top-up cannot add any case to a finalized scenario that already spans screens**
  (`test-design-analysis/graph.py:720`).
  - What: `_spans_screens(steps + [case])` is non-empty whenever the existing scenario already covers two screens.
    Design mode allows such a scenario when it has a `screenReason`, but Genesis does not store `screenReason` at
    Finalize (`grep screen_reason genesis/kb/testdesign.py` finds nothing), and `_norm_existing` keeps none. So
    every `addSteps` into such a scenario is refused, even a case on one of its screens. The agent then retries
    until it makes a new scenario, or escalates.
  - Fix: refuse only when the insert adds a screen the scenario did not already span, i.e.
    `len(_spans_screens(new)) > len(_spans_screens(old))` or a set comparison. Add a test with an existing scenario
    on screens A and B plus an insert on A.
  - Severity: minor, because it needs a post-57-09 multi-screen scenario plus a top-up. It can be routed to the
    backlog.

#### Nits
None new.

### Not checked (round 2)

- Everything in round 1's Not checked still applies: no live QA run, no real model turn, no browser (57-12, D38).
- The m1 refusal text in a browser (R2-m1: there is none to see).

### Verdict: SHIP

There are no blockers or majors, and every gate is green on both heads. Both M1 cases are proven through the real
finalizer, and m2, m3, m4 and n2 are fixed with tests. R2-m1 and R2-m2 are minors. Write them, together with the
m5 items above, into the As built, and either fix them or file them in `specs/backlog/phase-57-follow-ups.md`
before the phase release. Releasing the app needs story-verification 0.3.0 in the same release (MIN_WORKFLOW_VERSION).

## Round 3 — genesis-workflows 771b0d9 → 4499b7d (genesis-review, 2026-12-04)

Scope: one local, unpushed commit, `4499b7d` (`graph.py` +6/−3, `tests/test_workflow.py` +22). genesis is unchanged
at `7a2f9578` with a clean tree, so the round 2 genesis gates still hold. No push, tag or fleet restart (D38).

### Gates (re-run by the reviewer at 4499b7d)

- `pytest -q workflows/test-design-analysis`: 98 passed.
- `pytest -q` (whole library): 721 passed.
- `python ci/validate_library.py`: LIBRARY VALIDATION PASSED (19 workflows). `python ci/validate_skills.py`: SKILLS
  VALIDATION PASSED (5 skills).
- `ruff check workflows/test-design-analysis`: All checks passed.

### R2-m2: fixed

`_add_step_problems` (`graph.py:723-725`) now refuses an insert only when all three hold: the result spans screens,
the inserted case has a target screen, and that screen is not among the screens the scenario's steps already have
(`had`, taken from the steps so far, so accumulated inserts count). Traced by case:

- A scenario on screen A plus a case on B: `had={A}`, the result spans, and B is new, so it is refused. m4 still
  holds, and the round 2 test `test_topup_add_steps_never_duplicate_a_step_or_make_a_scenario_span_screens` still
  passes.
- A scenario on A and B plus a case on A or B: accepted. A case on C: refused.
- A case with no screen, or a scenario whose steps have no screens: accepted, as before.

The new test `test_topup_add_steps_into_a_scenario_that_already_spans_screens` covers a two-screen TS-000001 taking a
case on each of its screens and a case with no screen, and then refusing a third screen. Both paths are covered
because both callers (`check_suite:781` and `check_scenarios:1781`) go through the same function. With the round 2
condition (`if spans:`), the first insert (case-1 on A into A+B) would be refused and the first assertion would fail.
That agrees with the dev's mutation check. I did not re-run the mutation, because I am read-only on code.

Nit (new, R3-n1): `test_workflow.py` has one blank line, not two, between the new test and
`test_topup_drops_add_steps_into_unknown_scenarios`. ruff's default rules do not flag it. Fix it if the file is
touched again.

### R2-m1: routing accepted, but not yet written down

I agree that R2-m1 belongs in 57-11: it is a display change in the verification view and does not block, because the
card visibly stays in Verification. However, as of this round, no file records the routing. `grep R2-m1` over
`specs/` finds only this review, and neither `specs/backlog/phase-57-follow-ups.md` nor a 57-11 file mentions
`refused`. Before the phase release, write it into the 57-09 As built and into the 57-11 scope or the backlog, with
round 2's fix text (`refused?: string` on the result type, one line under the badge, a vitest with axe, and a rebuilt
`web/static/`).

### Verdict (round 3): SHIP

R2-m2 is fixed with a regression test, every gate is green, and there is no new finding above a nit. Round 2's
release condition still applies: the app needs story-verification 0.3.0 in the same release (MIN_WORKFLOW_VERSION).
