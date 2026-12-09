# Review 57-17 — genesis 5fda88b1..c3d9de33, genesis-workflows f51c294..f74d521, playwright-appian 7f43b73..65aec75 (genesis-review, 2026-12-09)

Code review only; live acceptance is 57-12 part 5 (with the user, later). All three HEADs resolve (`c3d9de33`,
`f74d521`, `65aec75`), all local, all trees clean at start and at end.

What this change does: a recorded action input can now take an earlier step's output at run time (`from`, D56), and
the route planner only takes a step once the data it needs has been produced (D57). Capture is hardened: a proposed
state no action reaches is refused or flagged (P4-F1), *Remove script* keeps the workspace typechecking (P4-F2), a
checkout that does not typecheck stops before any agent turn (P4-F3), and *Reuse instead* combines with
Distinct/Merge (P4-F4). Minors: apwt names the last settled read's differences (P4-m1), the state-map pre-fill
matches by transition and mark order (P4-m2), an upload-file warning (P4-m3), the header badge follows Home (P4-m4,
D58), and the Record-from-here prompt line (P4-Obs1).

## Checklist

ADRs
- [OK] ADR-011 / ADR-089 — the trio on `segment` is unchanged; the P4-F3 stop is a `ValueError` in the program node
  `generate` (`action-capture/graph.py:1421-1426`) before any agent turn, so no escalation gate is skipped for an agent
  node. `validate_library` passed (19 workflows), and so did the reliability lint. I accept the deviation: a gate whose
  standard options all include Retry cannot help a checkout that is fixed at the run's start.
- [OK] ADR-093 — the new web uses `Select`, `Button` and `Badge` from `@/shared/ui` (`InputLinks.tsx:5`,
  `CaptureDetails.tsx:6`). No native `<select>`/`<input>`/`window.confirm` in the added lines (grep). `eslint` on the
  touched folders is clean.
- [OK] ADR-094 — action-capture's `skills: [genesis-test-authoring, playwright-appian]` is unchanged in both META and
  `workflow.yaml:82`. `validate_library` and `validate_skills` (5) passed. SKILL.md, `skills-registry.json` and the
  `version` (0.8.0) all move together.
- [OK] ADR-081 — links live in the action files (`from`/`recorded` literals, `set_input_links`); the DB holds the
  indexed `contract_json` only.
- [OK] ADR-082 / ADR-083 — the route module writes only what actions return (`routed.py` `record()`); it signs in
  through Genesis's saved state; no credential reaches the outputs file. The replay runs on QA as before.
- [OK] ADR-028 — the new `POST …/captures/{id}/rerun-segment` is under `/api` through the router. The client calls it
  through `testingApi.rerunSegment` (`lib/api/testing.ts:129-132`).
- [N/A] ADR-019, 021, 026, 029, 031–034, 045–047, 049, 061–065, 068, 069, 074, 076–078, 080, 084–087, 091 — not touched
  (no core-major change, no new gate, bind, chat, schedule, release or system-item change).

Lessons
- [OK] L-011 / L-122 — `outcomes.json` carries `state_unreachable` and `missing_input`. It is compared both ways:
  backend `test_flow_api.py::test_the_outcome_lists_have_one_home_written_for_the_web`, web
  `phase57-contract.ts:336-337`. `contract.test.ts` gained `capture-input-links` and `summary.regression`. The
  `regression-pack-run.json` fixture gained only `links: {}`.
- [OK] L-039 / L-109 — `test_the_list_and_the_single_get_carry_the_same_signals` covers list = get = summary for a
  suite app, a pack app and an app with none. All three read `application_signals` (`regression_service.py:283`). My
  mutation (summary `regression: None`) fails it.
- [OK] L-053 / L-099 — `CAPTURE_WORKFLOW_VERSION = (0, 7, 0)` is checked at Start and again at analysis
  (`recording.py:292-293`, `:663-664`), and Record from here's `ROUTE_WORKFLOW_VERSION` is 0.7.0. `FLOW_INDEX_VERSION`
  3 → 4 has its history line. As built says what reaches the fleet.
- [OK] L-089 — `c3d9de33` touches only `web/static/` (85 files; 0 others), and no earlier commit touches
  `web/static`. A fresh `vite build --outDir /tmp/57-17-review/static` is `diff -r`-identical to `web/static`. Run as a
  separate step afterwards, `git status --short --untracked-files=all` was empty.
- [VIOLATION → M3] L-094 — the linked-input consumer list misses the agent's own `update` path (see M3). The other
  consumers I traced are covered: planner (search, `validate_flow`, `step_alternatives`, `propose_flow`,
  `plan_scenario`, `route_to`, `pack_plan`), `verification.py:421`, `pack_service`, routed spec, route module,
  `start_route`, `routeInput`. So is the new flag kind (backend `CAPTURE_FLAG_KINDS`, web `CAPTURE_FLAG_KINDS`,
  `FLAG_LABEL`, `RESOLUTION_LABEL` typed by `Record<FlagResolution,…>`, `outcomes.json`).
- [OK] L-105 — Stop scans `route-out/route-outputs.json` with `secret_files` (raw/JSON/escaped/zip forms) before the
  run gets it (`recording.py:431-434`). `replay-outputs.json` is derived from the replay's JSON report after the runner's
  `_scrub` (`runner.py:143`, before `report` is returned). Only output names, never values, reach the stored review
  (`input_links` stores names and the proposal's own recorded input). One nit: N2.
- [OK] L-106 — the segment escalate prompt now says the checkout is fixed at the run's start and that neither Retry nor
  Accept can repair a file outside the proposals (`graph.py` `_escalate_prompt`). The baseline case itself fails before
  any gate.
- [OK] L-110 — I re-ran the mutations one at a time on the working copy (`/tmp/57-17/mutate.py`, sha256 restore
  checked). Each fails its tests: M1 search ignores data needs → 5 failed; F4a old resolution order → 3 failed; F2
  suites kept → 1; G1 Start without `workspace_problem` → 1; M4b summary without regression → 1; W2 no baseline stop →
  1; W1 `v_segment` without `unreached_state_problems` → 1; PM1 (apwt, last read's differences) → 1. See "Process note"
  for one race of mine, which I repaired.
- [OK] L-115 — `validate_skills` passed (strict front matter).
- [OK] L-123 — no `/<n>` opacity modifier on a token in the added web lines; `bg-primary-subtle` and `bg-surface-2`
  are real tokens (`tokens.css:25,38`).
- [OK] L-128 — `upload_file_warnings` accepts only a plain file name (`Path(n).name == n`, not `.`/`..`);
  `test_p4_m3_…` covers `../`.
- [OK] L-091 / L-108 — Re-run segment's status move is a CAS (`set_status(…, expected_status="ready")`) under the
  service lock; apply keeps its `row_version` CAS.
- [OK] L-107 — a P4-F3 failure in `generate` ends the run failed, and the existing `CaptureFinalizer.finalize_run`
  fails the capture with the run's error. Every `_analyse` refusal on a re-run raises a 409 and leaves the capture
  ready (`recording.py:574-580`).
- [OK] L-096 — `…/captures/{capture_id}/rerun-segment` is a literal suffix beside `apply`/`discard`, with no generic
  sibling it could shadow.
- [N/A] L-017, 025/027 (ruff pin unchanged), 030, 044, 045, 051, 056/057 (no release), 061, 081, 087, 088, 090, 092,
  098, 100, 101 (all `npx` calls in this review used `--no-install`), 103, 104, 111 (said: acceptance open), 112, 113,
  116, 117, 119, 125 (no DB used), 129–131.

Gates (re-run by me, one at a time, foreground)
- [OK] genesis `ruff check genesis` — all checks passed.
- [OK] genesis pytest over the 16 touched or adjacent modules (links, capture apply/checks, flow api/index, regression
  packs, planner, regression, routed, verification flow, recording, library, testing api, phase56 api, execution,
  record from here) — 529 passed. The full suite (2845 / 5 skipped) is the dev's claim; I did not re-run it (~19 min).
- [OK] web `tsc --noEmit` clean; `vitest` on `features/testing`, `test`, `dev/mockups/phase56`, `features/applications`
  — 30 files, 487 passed; `eslint` on the touched folders clean; build identical (above).
- [OK] genesis-workflows `validate_library` 19, `validate_skills` 5, `pytest workflows/action-capture` 113 passed.
- [OK] playwright-appian `lint`, `typecheck` clean; `tests/fingerprint/page-read.test.ts` 12 passed.

## Findings

### Blockers
none

### Majors
- M1 **Drop the state writes an action whose from/to are the dropped states** (`genesis/testexec/capture_apply.py:245-250`;
  the gap is `flow_dependency_problems`, `:352-370`). What: `drop_state` removes the flagged states from the screen
  proposal. The apply then checks only that an accepted action's `from`/`to` names an accepted screen *proposal*, not
  one of its states. Problem: take capture 8 plus a new P2 `create-evaluation:open → create-evaluation:filled`. Nothing
  reaches `open`, so both states are flagged. *Drop the state* applies, writes ACT-000003 from/to the two states that
  no longer exist, and the index holds two blocking `unknown_state_ref` issues for
  `action:ACT-000003@create-evaluation:open`. Reproduced: `/tmp/57-17-review/test_probe_drop.py`. The resolution meant
  to keep the graph clean leaves a blocking issue instead. Fix: in `flow_dependency_problems`, require the ref to be in
  `state_refs(proposals)` (already in `capture_checks.py:635`, with no caller), so this apply refuses with "P2 goes
  through create-evaluation:open". Alternatively, refuse `drop_state` while an accepted action starts or ends at a
  dropped state. Add the probe as a regression test. If skipped: the person gets a broken stored graph from the
  product's own suggested fix and must hand-edit the action.
- M2 **`flows/propose` with a via on the valid route refuses with "no route … with the data it needs"**
  (`genesis/testexec/planner.py:896-921`). What: each leg keeps only its cheapest arrival (`goal = min(goals…)`,
  `sources = (goal,)`), with whatever it happened to produce. A producer needed only by a *later* leg is therefore
  never kept. Problem: on the test's own part-4 graph, `propose_flow(part4(), "evaluations-list:searched")` is valid
  (create → fill → submit → list → search). With `via=["evaluations-list:list-open"]`, a state that route passes, it
  refuses with "leg 2 …: no route reaches evaluations-list:searched with the data it needs … Add a via state the
  producer reaches", because leg 1 took `@start → list-open` directly. Reproduced: `/tmp/57-17-review/test_probe_legs.py`.
  §3 says no producer reachable → "no route", but here one is reachable. Vias are how D45 asks the person to steer, and
  A9 is built with vias. Fix: start each later leg from every node the previous leg settled at its via, each with its
  distance as the start cost (`_Paths` gains per-source start costs), and pick the end by total cost. Add the probe as
  a test. If skipped: a person who names a state the route already passes gets a false refusal and has to guess an
  extra via.
- M3 **An agent `update` of a linked action silently unlinks it, while the review shows it linked** (L-094;
  `genesis/testexec/proposals.py:331-334`; action-capture `flow_problems` `graph.py:1241-1246` and
  `action_flow_code_problems` `:1304-1307`; SKILL.md "keep every input's recorded value as its `default`"). What: an
  `update` proposal must declare each input's recorded `default` (both workflow checks refuse otherwise, and the store
  refuses `from` + `default`). So the agent's updated code always writes the input fixed. The review row's `current`
  is the stored link (`capture_checks.input_links`), so the Select shows "Takes solicitationPiid", and `linksToSend`
  and `checked_link_choices` send and keep only changes from `current`. `_links_written` therefore never runs for that
  input. Problem: after A9, ACT-000015 has `searchTerm: {from: 'solicitationPiid'}`. A later recording through the
  search, where the agent proposes an `update` (a changed label, say), is applied with `searchTerm` fixed to the new
  recording's value. The review showed it linked, no warning names it, and every pack run is back on a stale record
  (P4-F5's blocker). Fix: in `apply`, for each accepted `update`/`reuse→update` action, treat each stored `current`
  link the person did not change as a choice and pass it to `set_input_links` on the applied code. Also say so in the
  SKILL/prompt ("an update keeps a stored input's link; Genesis rewrites it"). Add a test where an update of a linked
  action keeps `from`. If skipped: links decay with every re-recording of a linked action.

### Minors
- m1 **`FlowModel.action_links` is written and never read** (`genesis/kb/flow_model.py:185-186`, `:477-479`). The
  planner reads links from `contract_json` (`route_service.read_plan_graph`). No caller in `genesis/` reads
  `action_links`, yet the As built consumer list names it as a reader. Fix: delete the field and its write, or route
  `read_plan_graph` through it, so links have one reader (L-109).

### Nits
- N1 **A false comment** (`genesis-workflows/workflows/action-capture/graph.py:1422`): it says "v_segment subtracts what
  is already there", but nothing subtracts a baseline (grep `baseline`: only `checkout_baseline_problem` and the stop),
  because `generate` stops on any baseline error. Fix: "a checkout with any tsc error stops here".
- N2 **A refused Record-from-here start leaves `route-out/route-outputs.json` unscanned** (`recording.py:380-399`). The
  `finally` removes `route_dir` and the trace, not the outputs folder. The file holds only action outputs and is
  removed at the next start, but it outlives a failed start with no L-105 scan. Fix: `shutil.rmtree(outputs.parent)`
  beside `route_dir` when `not started`.

## Process note (my own error, repaired)

I started two mutation runs on `action-capture/graph.py` in one message. They ran in parallel and shared
`/tmp/57-17/backup/…graph.py`, so one restore copied the other's mutated text (`RESTORE MISMATCH`), and the working
tree was left with `stop = None` at `graph.py:1424`. I reversed that one replacement in place (no git checkout).
Afterwards `shasum -a 256` of the file equals `git show HEAD:workflows/action-capture/graph.py | shasum -a 256`
(`9f68d44e…0654`) and `git status --short` is empty. I then re-ran both mutations one at a time; both results above
come from those clean re-runs. Nothing else was written outside `/tmp/57-17-review/` and this report.

## Not checked
- The full genesis pytest (2845 / 5 skipped) and full web vitest (105 files / 1405); I ran the touched modules only.
- The full playwright-appian suite (102 files / 1502); I ran lint, typecheck and the changed test file only.
- Live behaviour: A9 end to end, P3-F2 through the UI, the header badge on the fleet, the Re-run segment run, the apwt
  D-122 message through the vendored v0.3.1 (it isn't vendored yet). All of this is 57-12 part 5.
- The planning-time numbers in As built (I did not re-time them; the synthetic wide-graph test passed in the module
  run).
- The rest of the mutation list (M2–M10, P1a–P1f, F4b/F4c, M2a/M2b, M3a/M3b, WEB1–WEB5, W3, W4); I re-ran the nine
  listed above.

## Verdict: NEEDS_CHANGES

No blockers, three majors. M1: Drop the state can write an action on the dropped states, giving a blocking
`unknown_state_ref`. M2: propose refuses a valid route when the person names a via it passes. M3: an agent update of a
linked action silently drops the link that the review shows as current. Each needs its fix and a regression test that
fails on the current code. m1, N1 and N2 are small. The rest holds: each P4 fix matches its §1–§5 text and its 57-12
case, the deviations are justified, the regression tests fail on the old code, the flag kind and signal parity are
tested both ways, `web/static` is fresh, and the gates I re-ran are green.

## Round 2 — genesis c3d9de33..77a7ae4e, genesis-workflows f74d521..6600998 (genesis-review, 2026-12-09)

Input: genesis `6e5330b3`, `7711ab2c`, `95689bfb`, `77a7ae4e`; genesis-workflows `6600998`. No web or
playwright-appian change (`git diff --stat c3d9de33..HEAD` lists no `web/` file), so round 1's bundle check stands.
Both trees were clean at start and at end (`git status --short` empty, run on its own after the last mutation).

### Each round-1 finding

- **M1: closed.** `flow_dependency_problems` (`capture_apply.py:352-378`) now refuses a ref whose screen proposal
  exists but no longer declares the state (`state_refs`, `capture_checks.py:635`). My round-1 probe
  (`/tmp/57-17-review/test_probe_drop.py`) now stops with "P2 goes through create-evaluation:open, which S1 (Create
  evaluation) no longer proposes…", before anything is stored. Renames still pass. `_resolve` runs
  `rename_actions` before the check (`proposals.py:657,666`), so after a Merge an action into the merged-away state
  reads the kept state. Probe `/tmp/57-17-review/test_probe_r2_merge.py` returns `[]` for it, and an unknown screen
  still reads "is not a state of the flow graph". After Reuse instead, the refs are stored refs and are skipped
  before the new branch. `test_p4_f4_a_pair_with_a_state_left_new_…` covers an action into a state left new on the
  stored screen, and it passes. Test `test_p4_f1_review_m1_drop_state_refuses_…` follows the probe and also proves
  the clean apply once P2 is rejected. Mutation R1 (`elif ref not in declared` → `elif False`): 1 failed (that
  test), restored.
- **M2: closed.** `propose_flow` runs `_legwise` first. Only on a `FlowProposalError` with ≥ 2 targets and a tracked
  name does it run `_layered`, one Dijkstra over (state, role, produced, leg), where a node on its leg's target goes
  on to the next leg at cost 0 (`planner.py:896-910, 955-974`). My round-1 probe now gives the no-via route
  (create → fill → submit → list → search, cost 5). I checked the fallback further
  (`/tmp/57-17-review/test_probe_r2_legs.py`, 5 passed):
  - Hand-offs: via list-open, task-assigned and task-completed gives a valid O → S → O route, cost 17, and
    `validate_flow` agrees. Three runs give identical keys and cost (determinism: the heap order is
    `(cost, edge order, node order, seq)`, and leg ends sort as transition `None`).
  - A repeated via passes.
  - `role=specialist` keeps the leg-1 refusal text unchanged.
  - Timing: the 400-state / 1200-edge graph with two vias gives 20 routes in 0.74 s. A worst case where every
    propose refuses and both searches run gives 20 refusals in 0.60 s.
  - The leg end keeps the role that arrived, and a hand-off still goes to `@start`, so R2-m1's rule (no session
    joined without a hand-off) holds in the fallback.
  - When the fallback finds nothing, the leg-by-leg message is re-raised unchanged (the test's `outputs={}` case).
  Mutation R2 (`found = None`): 1 failed (`test_d57_review_m2_…`), restored.
- **M3: closed.** `kept_update_links` (`proposals.py:102-118`) adds each stored `current` link of an `update`
  action proposal as a choice, unless the person chose for that input. The person's choice wins (the `not in mine`
  filter and `{**kept, **mine}`). The rows come from the *proposal's* contract (`input_links`, `capture_checks.py:699`).
  So an update that drops or renames the input keeps nothing, and `set_input_links` never sees a missing input.
  Probe `/tmp/57-17-review/test_probe_r2_kept.py` covers dropped, renamed, reuse, new, cleared, and an extra choice
  (2 passed). A `reuse` that F7 or D53 turns into an update is unaffected, because it is built from the stored text,
  which keeps its `from`. The extended test proves the update keeps `from: 'solicitationPiid', recorded: '87654321'`
  with no `default`, gives a warning, and that a cleared link writes it fixed. The SKILL.md paragraph says the same.
  Mutation R3 (the old `checked_link_choices` alone): 1 failed (`test_d56_a_reused_stored_action_…`), restored.
- **m1: closed.** The field and its write are gone. `grep -rn action_links genesis/ web/src tests/` finds nothing.
- **N1: closed.** The comment now says what `generate` does (`graph.py:1422-1423`).
- **N2: closed.** On a refused from-state start, `recording.py:400-401` removes `route-out/` (`_route_outputs` is
  `<home>/route-out/route-outputs.json`, so only that folder goes). The fake route now writes outputs before the
  refusal. Mutation (the line → `pass`): 2 failed (both parametrised refusal cases), restored.

All four mutations ran one per message through `/tmp/57-17/mutate.py`, and each printed `restored` (sha256 equal).

### M2's design choice (leg-by-leg first): accepted

Leg by leg is what 57-14 §3 / D45 define: each leg continues from the previous leg's cheapest arrival. The pinned
`test_via_states_make_…` R2-m1 case shows that a single one-graph search would change existing routes on graphs with
no links at all (cost 8 against the pinned 10). The fallback changes nothing where leg by leg already succeeds. It
runs only where leg by leg would give a false refusal, and there any valid route is better than "no route". The cost:
with links, adding a via can give a route that is not "leg-cheapest" in the fallback case only. The docstring says
so (`planner.py:870-872`), and As built records it. That trade-off is sound.

### Gates (re-run by me)

- genesis `ruff check genesis`: all checks passed.
- genesis pytest: `test_capture_apply`, `test_testexec_links`, `test_testexec_record_from_here`,
  `test_testexec_planner`, `test_capture_checks`, `test_testexec_recording`, `test_flow_index` gave 274 passed. Every
  other module that imports the changed code (`test_flow_api`, `test_story_verification`, `test_testexec_compose`,
  `test_testexec_fixture_check`, `test_testexec_orchestrator`, `test_testing_api`, `test_verification_flow`,
  `test_regression_packs`, `test_testexec_routed`, `test_flow_index`) gave 307 passed.
- genesis-workflows: `validate_library` 19 passed, `validate_skills` 5 passed, `pytest workflows/action-capture` 113
  passed.

### Round-2 findings

Blockers, majors, minors: none.

Nits:
- N3 **The code-map list still names `action_links` as a session-1 change** (`57-17-part4-fixes.md:441`). Line
  453 says it was removed. The net change is "no field". Drop it from line 441 so `genesis-docs` does not copy a
  removed symbol into the code map.

### Not checked (round 2)

- The full genesis pytest (the dev's 2847 / 5 skipped). I ran the 17 modules above.
- A capture whose stored action's link changes between Ready and Apply (another capture applied in between).
  `kept_update_links` writes the analysis-time `current`. This is a rare single-user race, and I did not probe the
  update staleness guard for it.
- Live behaviour: all of it is 57-12 part 5, as in round 1.

### Verdict (round 2): SHIP

Each round-1 finding is closed by the change it names. Each has a regression test that fails on the old code (R1,
R2, R3 and N2: 1, 1, 1 and 2 failures, each restore sha256-verified). The probes on renames, hand-offs, determinism,
error text, timing and dropped/renamed linked inputs found no new regression. N3 is a doc nit for the write-back.
Live acceptance is still open (57-12 part 5).
