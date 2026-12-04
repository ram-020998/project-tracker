# 57-07 — Recording builds the model: screen and state proposals, matching, apply, Record from here

> **Status:** BUILT 2026-12-04, review **SHIP** (re-review), local commits only (genesis `1a588e03` … `1b7e4c92`;
> genesis-workflows `6ffe6b3`, `4b7e2ce`); see §7. SPEC-DRAFTED 2026-12-02; 57-02 verdict folded in 2026-12-02 (D29 moves Record from here to 57-08; D30 record-type check); 57-03 verdict folded in 2026-12-03 (D32 two places, D34 flag resolutions); D39 missing-stubs warning and D40 labelled assertions (§2b) added 2026-12-03. Repos: genesis (`testexec/recording.py`, `testexec/proposals.py`,
> `testexec/compose.py` where touched, the capture finalizer, `api/testing.py` recordings), genesis-workflows
> (`workflows/action-capture/**`, `skills/genesis-test-authoring/SKILL.md`). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-06.

## 1. Recording (D3, D16)

- Genesis starts the apwt v0.4.0 recorder (vendored, 57-13) with the toolbar enabled; the trace is v2 (57-04 §2).
  Read it per 57-04 As built §6.3/§6.10: `schema_version` `playwright_appian.trace.v2`; `landmarks.{start,end}`;
  per-action `landmark.{before,after}` only on page-group starts and place/overlay changes (it may sit one action
  late, never invented); `marks[].{after_action, name, fingerprint, at}` (`fingerprint` is null when the screen was
  unsettled — such a mark becomes a state the human must confirm); `start_state`. `record stop --json` gives the
  `marks` and `landmarks` counts.
- **Scrub (L-105):** apwt does not scrub mark names or landmark text (57-04 As built §6.8, review m4). Genesis runs its L-105 scan over
  the whole capture folder, the trace included, before anything is committed or shown to an agent; a hit fails the
  capture loudly.
- `RecordDialog` gains nothing mandatory; the toolbar is how states are marked. The dialog explains it in one line.
- **Record from here moves to 57-08 (D29):** its Genesis wiring needs the route function that 57-08's generator
  produces. 57-07 only makes the capture side ready for it: a v2 trace with `start_state` is accepted, and its first
  landmark is checked against the start state's screen.
- Every error path reaches a terminal state (L-107); saved QA logins are removed in a `finally` (fixes phase-55
  follow-up 3 on the recording path).

## 2. action-capture: proposals (D2, D3, D5, D23)

- The `segment` agent's inputs gain the v2 trace's landmarks and marks and a **graph snapshot** (screens, states and
  their fingerprints) next to the library snapshot (files, L-042).
- Proposal kinds gain `screen` (with `states`) beside `action` and `setup`. Every action proposal carries `from`/`to`
  state refs; every input carries its recorded `default` (D20A).
- Rules for the agent (the `genesis-test-authoring` skill gains a §: *Screens and states*, front matter strict YAML,
  L-115):
  - every human mark becomes a state with the human's name (marks win, D3);
  - every split point without a mark gets a proposed state (agent-named);
  - match each landmark against existing screens: `reuse` an existing screen when its fingerprint matches, else
    `new`; never invent a fingerprint — copy the trace's landmark;
  - propose state assertions only when the recording shows a stable, observable condition (a validation message, a
    status label); otherwise leave none (route-verified, D5). Each assertion gets a short human **label** saying what
    it checks (D40);
  - never let the arriving action define a state (D2): the same state reached twice is one state.
- One agent turn handles the whole recording (the items must agree, L-076); a large recording is decomposed
  deterministically, not by fanning out per item (L-064).

## 2b. Labelled state assertions (D40; amends 57-05 and 57-06)

- **Contract:** `ScreenState.assertions` becomes `Record<string, (page) => Promise<void>>` (label → check), literal
  labels, in `lib/index.ts`; tsc refuses the old bare-function form.
- **Reader:** `scan-refs.mjs` emits the labels (sorted) and one hash per check; the old form is
  `invalid_declaration`. Legacy files (no `defineScreen`) print exactly as before (re-check every recorded text).
- **Model and store:** `flow_model` carries the labels; `screen_file_text` writes the map canonically (round-trip
  test); m0031 gains `kb_test_states.assertion_labels_json` (an amendment allowed while D38 holds — confirm no live
  store holds v31 first); `has_assertions` = at least one label.
- **API:** the inspector's `assertions` becomes `{declared, labels, hash}`; update `StateInspector`, the `flow-state`
  fixture and the contract check together (L-011).
- **Review UI data:** the capture proposal's states carry their labels so the review (57-11) and the
  *indistinguishable_states* resolution show them.

## 3. Program checks (D2, D4, D23)

`proposal_problems` (or a sibling) adds, before the human sees anything:

- a `new` screen whose fingerprint equals an existing screen's → flag "matches existing screen *X*";
- a `reuse` whose fingerprint differs from the reused screen → flag "fingerprint differs";
- two proposed states on one screen, both without assertions → require the human's *distinct* confirmation in review;
- an action whose `from`/`to` is not a proposed or existing state; a proposed screen whose fingerprint fails 57-04's
  rules (e.g. a per-instance id left in place);
- **record type (D30):** for a record-view screen, program code resolves the record type by matching the observed view
  tabs against `record_type_view_stubs` (57-05 §6); exactly one match → set the reference; several → flag "ambiguous
  record type" for the human to pick and add a second landmark; none in this app's KB → a local record-type key with
  the observed set (cross-app). Observed tabs are written to `kb_test_observed_view_tabs` on apply.
- **KB without URL stubs (D39):** when the application's KB holds record types but none carries a `url_stub` (parsed
  before Phase 57), raise a warning on the capture review "KB has no URL stubs for this application — run a full
  sync"; it does not block accept; record-type resolution uses the QA-observed set meanwhile. Graph validation raises
  the same warning (`kb_stubs_missing`, severity warning) so the Flow map shows it.

The validator rejects malformed proposals and the trio retries (ADR-011); flags are not errors — they are shown in the
review. **A flag blocks acceptance until resolved (D34)**, each kind with its own resolution:

| Flag | Resolutions | Blocks accept |
|---|---|---|
| matches existing screen *X* | reuse *X* instead · keep new and add a discriminating landmark | yes |
| fingerprint differs from the reused screen | update the stored fingerprint (screen → stale until re-verified, D21) · make it a new screen | yes |
| ambiguous record type (D30) | pick the record type · add a second landmark | yes |
| tab seen on QA but not in the KB (D30) | acknowledge (recorded in `kb_test_observed_view_tabs`) | no (a note) |
| two states nothing tells apart (D5) | mark distinct (writes `distinct_from`) · merge into one state | yes |

Program code applies the chosen resolution; *accept all* is refused while any blocking flag is open; there is no
"accept anyway". **Two places, two screens (D32):** a proposed reuse across different places (e.g. a start form vs the
same interface in a record-action dialog) raises *fingerprint differs*; the same screen under different hosting site
pages is one screen (R1) and raises nothing.

## 4. Replay as evidence (D4, D21)

The existing replay (`replay` ↔ `heal`) also checks every `from`/`to` state's screen on arrival (apwt `waitForScreen`,
D27) and records the observed view tabs. Results are stored as arrivals in `kb_test_graph_evidence` (57-05). A replay uses the recorded
data, so it proves the transition, not fingerprint stability (same-data arrivals do not verify, 57-05 §3).

## 5. Review and apply (D3, D13, D21)

- **Inputs from 57-06 As built (§4.2, §4.9):** raise flags by writing `[{kind, message}]` on a proposal (kinds from
  `CAPTURE_FLAG_KINDS`; the DTO adds `resolution_options`/`blocks`; `ProposalService.apply` already refuses with
  `flag_open`); replace the 501 in `capture_apply` (`api/testing.py`, body already validated by
  `resolution_problems`) and in `create_graph_proposal` (`api/testflow.py`); a new flag kind goes into
  `CAPTURE_FLAG_KINDS`, the web const and `outcomes.json` together. D39's `kb_stubs_missing` is a graph issue, not a
  capture flag.
- **Inputs from 57-05 As built (§8.13):** write screens and fixtures with `kb/flow_model.screen_file_text` /
  `fixture_file_text` (canonical literals) and the action/case flow fields as literals; pass `capture_id` in
  `TestLibraryStore.create(fields)` and call `FlowIndexStore.set_provenance(...)` after apply; record replay arrivals
  with `record_arrival(..., source='capture', data_key=<record>, view_tabs=…)` (or `record_view_tabs`); resolve a
  record view's type against `kb/screen_objects.all_view_stub_sets` (key = the KB UUID, else `local:<slug>`); bring
  the workspace tsconfig current before the first `screens/` file, or tsc will not cover it. Existing KB objects carry
  the URL stubs only after a full sync (57-05 §8.9).
- The capture review (57-11 draws it) shows screen and state proposals with their flags, and lets the human rename,
  pick reuse/new, confirm *distinct*, or reject. Nothing joins the workspace until accepted (51-01 D13.6 kept).
- Apply writes `screens/*.ts` and the action/setup files, commits them (`origin='record'`), stamps `capture_id` on the
  catalog rows (57-05 §2) and records provenance (capture, time, proposer per element), then re-indexes (57-05 §2).
- **Graph proposals** from the Flow map (merge, split, deprecate; 57-06 `POST …/graph-proposals`) go through the same
  review and apply path: a merge rewrites the references (`from`/`to`/`at`) of the merged state in every file in one
  commit; a split asks the human which transitions and cases go where.

## 6. Tests and gates

- Workflow tests with a v2 fixture trace (scrubbed, real shapes, L-083): marks win; reuse vs new; the four flags; one
  state reached twice stays one state.
- Apply round trip: files written, index rows, provenance, `capture_id`.
- Record from here: covered in 57-08 §3b (D29).
- genesis `pytest`, `ruff`; genesis-workflows `ci/validate_library.py` (incl. the `skills` declaration, ADR-094) and
  `pytest`.

## 7. As built

*(genesis-dev, 2026-12-04, sessions 1–3. Base: genesis `master` `85709819`; genesis-workflows `master` `43c3f12`.
No version bump, tag or push: the release is 57-13; genesis-workflows must not be pushed before it (its pins would
name an untagged genesis). The fleet was not restarted (D38); no live check was run.)* **Status: built, review
SHIP (§7.10).**

### 7.1 Commits (local, not pushed)

| Repo | Commit | What |
|---|---|---|
| genesis | `1a588e03` | §2b labelled assertions (D40) and D39's `kb_stubs_missing` graph warning |
| genesis | `a3120a3e` | §1 the capture-folder L-105 scan, the v2 gate, the start-state check and the graph snapshot; §3 the program flags in `CaptureFinalizer` |
| genesis | `48f22de9` | §5 apply (resolutions, screen files, evidence) and graph proposals (was the session-2 wip) |
| genesis | `9ecda79a` | `web/static` rebuilt for `48f22de9` |
| genesis | `aa099eeb` | session-3 gaps: apply re-checks screens, arrivals follow renames, graph-capture store failure, graph captures in the Proposals panel, web types + `capture-graph` fixture, the gap tests |
| genesis | `2c513d16` | review B1, B2, M1, m1, m2 |
| genesis | `1b7e4c92` | re-review m3 and the two nits (+ `web/static`) |
| genesis-workflows | `6ffe6b3` | action-capture 0.4.0 + genesis-test-authoring 0.4.0 (§7.8) |
| genesis-workflows | `4b7e2ce` | review B2: a state check must be on one line (validator + skill) |

project-tracker: this As built and `reviews/57-07-review.md`.

### 7.2 §2b as built (D40; amends 57-05 and 57-06)

- **Contract** (`lib/index.ts`): `StateAssertions = Readonly<Record<string, (page: Page) => Promise<void>>>`;
  `ScreenState.assertions?: StateAssertions`. The real `tsc` refuses the old bare function (tested with node).
- **Reader** (`scan-refs.mjs` `labelledChecks`): a state's `assertions` object literal reads as `{label: sha256 of
  that check}` with the labels sorted. A computed, spread or repeated label, or a value that is not a function, puts
  `assertions` in `dynamic` (→ `not_literal`). The 57-05 bare function still reads as its sha256 **string**, so its
  recorded scans did not change; `flow_model` refuses a string as `invalid_declaration` ("the bare function form is
  not read, D40"). Legacy files (no `defineScreen`) print exactly as before.
- **Model and store:** `StateDecl.assertion_labels` (sorted); `assertions_hash` = `digest` of the label → hash map;
  `has_assertions` = at least one label. Labels must be non-blank, trimmed, ≤ 120 characters
  (`ASSERTION_LABEL_MAX`). `screen_file_text` takes `assertions` as `{label: TypeScript source}` and writes the map
  sorted by label (round-trip test). `FLOW_INDEX_VERSION` 1 → **2** (every index re-reads once).
- **m0031 amendment** (allowed by D38: main `~/.genesis/genesis.db` and userb
  `~/.genesis-fleet/instances/userb/state/genesis.db` were both read-only checked at **v30** first, `mode=ro`):
  `kb_test_states.assertion_labels_json TEXT NOT NULL DEFAULT '[]'` in the `CREATE TABLE`. DB stays v31.
- **API:** the state inspector's `assertions` = `{declared, labels, hash}`; `FlowIndexStore.screens()` states carry
  `assertion_labels`. Web: `StateInspector`, the `flow-state` fixture (one key added, no other churn) and the
  `phase57-contract.ts` key list changed together (L-011).

### 7.3 D39 as built

- `kb/screen_objects.kb_stubs_missing(conn, app)`: the KB holds record types and none carries its own `url_stub`.
- Graph issue `kb_stubs_missing` (`ISSUE_KINDS`, **warning**), element `application` / key `kb`, message
  `KB_STUBS_MISSING_MESSAGE` = "KB has no URL stubs for this application — run a full sync", raised only when the
  graph has a screen. The web `GraphIssue.element_kind` gained `"application"`.
- The capture side raises the same words as a capture **warning** (`proposals.warnings`), never a flag (§7.5).

### 7.4 §1 as built (genesis side)

- **L-105** (`runner.secret_files`, used by `RecordingService._secret_scan` at Stop, right after the debug trace is
  dropped and before the trace is read): every test-user password of the application (`secret_values`) in every
  written form (`_forms`: raw, JSON, `\u`-JSON, XML/HTML), zips and the HTML report's embedded zip opened, over the
  whole `captures/<id>/` folder. A hit **scrubs** the folder (`scrub_dir`) and fails the capture with the file
  names; a scan that cannot run fails it too (fail closed). Nothing reaches an agent either way.
- **v2 gate:** a v2 trace needs `action-capture` ≥ **0.4.0** (`FLOW_WORKFLOW_VERSION`, D37: never drop marks
  silently); checked at Stop.
- **Start state** (D29 capture side): a v2 trace with `start_state` must name a stored state and its
  `landmarks.start` must match that screen (`capture_checks.start_state_problem`); otherwise the capture fails.
- **Graph snapshot:** the run gets `graph.json` (input `graph_path`): the stored screens (key, name, fingerprint,
  record type, lifecycle, states with names, `assertion_labels`, `distinct_from`), from `FlowIndexService`
  (`ensure_current` first, best-effort: an unreadable index gives `screens: []` and the reason). Wired in
  `api/app.py` (`flow_index=test_flow`).
- **Saved QA logins:** the replay's `.auth` is removed in a `finally` in the workflow's `_replay_sync` (phase-55
  follow-up 3, §7.8).

### 7.5 §3 as built: the flags (`testexec/capture_checks.py`, run by `CaptureFinalizer._check_flow`)

Runs only when the result has a `screen` proposal, against `FlowIndexStore.capture_facts(app)` (stored screens,
`all_view_stub_sets`, KB record types, the D39 fact) and the run's `trace.json`. A check that raises fails the
capture loudly (unchecked identity never reaches the review). Each flag is stored as `{kind, message, detail}`;
the DTO adds `resolution_options`, `blocks` and now `detail`.

| Flag | Raised when | `detail` | Resolutions | Blocks |
|---|---|---|---|---|
| `matches_existing_screen` | a `new` screen's required fingerprint equals a live stored screen's | `screen` | `reuse_instead`, `new_screen_landmark` | yes |
| `fingerprint_differs` | a `reuse` whose required fingerprint differs (D32: another place, e.g. a dialog over the record view); another hosting page has the same R1 path and raises nothing | `screen`, `stored`, `recorded` | `update_fingerprint`, `new_screen` | yes |
| `ambiguous_record_type` | the observed tabs fit several KB record types' stored sets; **or** (decision, §7.6) QA shows a tab no stored set holds, `cross_app: true`, `unknown_tabs` | `candidates`, `tabs` | `record_type_landmark` | yes |
| `qa_only_view_tab` | the type resolved and some observed tab is not in its KB views (it was seen on QA before) | `record_type`, `tabs` | `acknowledge` | no |
| `indistinguishable_states` | two states of the screen (stored ones counted, at least one new) have no checks and no `distinct_from` | `pairs` | `distinct`, `merge` | yes |
| `unsettled_mark` (**new kind**) | a state made from a mark whose `fingerprint` is null | `states` | `confirm_state` | yes |

- Record type (D30): one fit → `fingerprint.recordType = {key}`; no KB type at all → `local:<screen key>`; a reuse
  keeps its screen's type when it fits. `landmarks.viewTabs` is removed from the proposal's fingerprint (never in the
  file); the observed set is kept as `observed_view_tabs` for apply (`record_view_tabs`).
- The new kind went into `CAPTURE_FLAG_KINDS`, the web const and `outcomes.json` together. A resolution in the
  apply body may be an option string or `{choice, …params}` (`CaptureApplyBody`, web `FlagResolutionChoice`); the
  param shapes are listed in the web type and in §7.8.
- **Legacy (D12):** `proposals_from_run` copies `from`, `to`, `fingerprint`, `landmark`, `states` (and the result's
  `arrivals`) only when present, and `check_proposals` returns actions and setups unchanged; a result without
  screens is stored exactly as before (tested).
- `TestLibraryService.create_many` passes a spec's `capture_id` to `TestLibraryStore.create`; `ProposalService.apply`
  sets it for every new item (57-05 §2's missing link).

### 7.6 Decisions and deviations so far

- **The old function form keeps its scan output** (a sha256 string) and is refused in Python, so no recorded scan
  of the old form had to change and the refusal message can name D40.
- **A tab no stored set holds blocks as `ambiguous_record_type` (cross-app), not as the non-blocking
  `qa_only_view_tab`.** D30's rule is "every observed tab ∈ the stored set"; on a first capture of a view dev
  removed, no type fits, and linking it by the remaining tabs would be a guess (57-04's vendor negative). After the
  person picks, apply records the tabs as observed, so the next capture fits and gets only the note.
- **Flags are computed at finalize time and again at apply** (§7.10): apply re-checks every capture that has
  screen proposals, resolutions or not, so a graph that changed between Ready and Accept is caught.
- **Large recordings (L-064):** the plan is a deterministic program outline of the trace (split candidates, marks,
  action indices) and Genesis-written screen files, so the one `segment` turn (L-076) emits only small JSON.
- No ADR deviation.

### 7.7 Tests and gates so far

- New: `tests/test_capture_checks.py` (12: every flag kind, D32 both ways, the record-type cases, view tabs out of
  the file, D39 as a warning, trace pointers, the start state); in `test_testexec_recording.py` the escaped
  password in a mark name (scrubbed, failed, no run), the fail-closed scan, the v2 gate, the graph snapshot, the
  start state, and the finalizer's flags with a legacy action kept as is; in `test_flow_index.py` the old form
  refused by `tsc` and by the reader (real node), the label rules, the labels in the index, the `kb_stubs_missing`
  kind; `test_flow_api.py` a labelled state through the inspector; `test_flow_migration.py` the new column.
- `ruff check genesis` clean. Testing-area suites (`test_testexec_*`, `test_testing_api`, `test_flow_*`,
  `test_capture_checks`, `test_test_design_store`): **496 passed, 1 skipped** (the opt-in real-store copy). The
  full genesis `pytest` has **not** been run yet.
- Web: `npm run typecheck` clean; `vitest run src/features/testing` 237 passed; `npm run build` leaves
  `web/static` unchanged (checked after the build exited, L-089). `lint` and the full `vitest` not run yet.

### 7.8 Session 2 as built (2026-12-04)

**Commits:** genesis-workflows `6ffe6b3` (action-capture 0.4.0 + the skill); genesis `48f22de9` (**wip**: §5 apply
and graph proposals; gates not all run, `web/static` not rebuilt).

- **action-capture 0.4.0** (`workflows/action-capture/graph.py`): `trace_outline` → `outline.json` in `generate`
  (v2 only); the segment prompt adds the outline, `graph_path` and the skill section only for v2; `flow_problems`
  (screen ids `S1…`, reuse a stored key / new a fresh one, fingerprint copied from the read its `landmark` points at
  — path equal, overlay equal or `{present: true}` with a heading/section, landmarks ⊆ the read's, no
  `viewTabs`/`recordType`; marks win and each mark is in exactly one state; one state reached twice is one state;
  labelled observe-only checks ≤ 120 / ≤ 2000 chars with `expect(`; `from`/`to` on every action; recorded inputs as
  `default`); `action_flow_code_problems` on the scanner's reading; `arrival_checks` + `arrive()` (apwt
  `waitForScreen`, Playwright annotations `genesis-arrival`) in the loose replay only → `arrivals` in `replay.json`
  and `result.json`; the replay's `.auth` removed in a `finally` (phase-55 follow-up 3). Optional input
  `graph_path`, artifact `outline.json`, META ↔ yaml, `registry.json` 0.4.0. **v1 unchanged:** the v1 prompt (with
  and without `setup_request`), `proposal_problems`, `replay_spec_ts` and `replay_outcome` were compared with
  HEAD's 0.3.1 `graph.py` by a one-off script: identical. Tests: 25 new (`create-evaluation.trace.v2.json` derived by
  script from playwright-appian's recorder trace + 57-02 reads, read by apwt 0.4.0 `analyze`/`generate`;
  `flow-action-scan.json` = the real scanner on `create-evaluation.flow-action.ts`). Gates: pytest **703**,
  `validate_library` 19, `validate_skills` 5 (strict YAML front matter, L-115), ruff clean.
- **genesis-test-authoring 0.4.0** (skill + `skills-registry.json`): new §5 subsection **Screens and states**
  (outline/graph inputs, reuse vs new, never write a fingerprint, marks win, one state reached twice, labelled
  checks only for stable conditions, `from`/`to` + defaults in `defineAction`, Genesis writes `screens/`).
- **genesis apply (`testexec/capture_apply.py`, wip):** `apply_resolutions` (params: `reuse_instead {screen?}`,
  `new_screen_landmark {landmark}`, `update_fingerprint`, `new_screen {key?, name?}`, `record_type_landmark
  {record_type | 'local', landmark?}` (landmark required unless `cross_app`), `distinct`, `merge {into?}`,
  `acknowledge`, `confirm_state`); `ProposalService._resolve` re-runs `check_proposals` and `close_resolved` keeps
  resolved kinds closed, except a `matches_existing_screen` that still holds after `new_screen_landmark` (400);
  renames go into `applied_code` (the replayed `code` keeps its hash: only state-ref literals differ, like the key
  literal, L-110); `flow_dependency_problems`; `screen_files` (new → `screen_file_text`, stored →
  `flow_model.ScreenFile` canonical editor, a hand-edited file is refused); `TestWorkspace.ensure_tsconfig_current`
  before the first screen file; screen files in the one commit; the applied capture stores the resolved proposals;
  `record_capture_evidence` after commit + re-index (provenance human for marks else agent, `recorded_at` = mark
  `at`, environment `qa`; `record_view_tabs`; arrivals `source='capture'`, `data_key='capture:<id>'`, state only
  when it has no checks; `record_replay` for transitions replayed at their code). The `capture_apply` 501 is
  replaced (`resolutions` passed to `apply`). `capture_checks`: a local record-type key seen before is reused, a
  `record_type_chosen` is kept, flags are recomputed on every pass.
- **Graph proposals (wip):** capture kind `graph` (`VALID_CAPTURE_KINDS`, `_LISTED_KINDS`);
  `POST …/graph-proposals` → `ProposalService.propose_graph_change` → a `ready` capture with one proposal `G1`
  (`graph_proposal`: merge `{from, into}` same screen; split `{state, new_state: {key, name}, move: {transitions,
  cases}}`; deprecate `{element}`); applied through `POST …/captures/{id}/apply` → `_apply_graph` → `graph_files`
  (merge rewrites every literal ref in every flow file of HEAD, one commit through `create_many` updates / cases /
  extra files; a file no item owns is refused). Consequence to flag: a re-saved action follows the save rules
  (changed code → Draft until replayed again, L-110).
- **Web (wip):** `CaptureProposal` screen fields + `CaptureStateProposal`, `Capture.kind` + `"graph"`,
  `CAPTURE_KIND_LABEL.graph`, `KIND_LABELS` screen/graph, `CapturesPanel` label; `logic.test.ts` updated.
- **Tests (genesis):** `tests/test_capture_apply.py` (7: new screen end to end on a real workspace with real tsc;
  tsconfig brought current; dependency; reuse_instead + rename + still Ready; bad landmark / bad choice 400; distinct
  and merge; editor round trip + `rewrite_refs`); `test_flow_api.py` graph tests (merge one commit, split, deprecate,
  400s); the 57-06 resolution test now expects the apply. Last runs: `test_flow_api` + `test_capture_apply` +
  `test_testexec_roles` 71 passed; web typecheck clean, lint 0 errors / 20 warnings, `npm test` 1295/1296 before
  the `logic.test.ts` fix (re-run not confirmed).

### 7.10 Session 3 as built (2026-12-04): verification, gaps, review

**Verified `48f22de9`:** web testing vitest 237, full `npm test` 1296, lint 0 errors (20 pre-existing warnings,
none in `features/testing`), typecheck clean; `npm run build` changed `web/static` (chunk hashes), committed as
`9ecda79a` and checked with `git show --stat` after the build exited (L-089).

**Gaps closed (`aa099eeb`):**
- **Apply re-checks screens every time** (`ProposalService.apply` → `_recheck` → `_resolve`), resolutions or not.
  A capture without screen proposals skips it (D12: legacy captures apply exactly as before).
- **Arrivals follow the resolutions** (`capture_apply.renamed_arrivals`): renames are collapsed to final refs
  (`_collapsed`: a reuse then a merge on one proposal), arrivals at a rejected screen and malformed entries are
  dropped (L-023).
- **Graph captures:** a store failure in `propose_graph_change` fails the capture (L-107); the Library's Proposals
  panel lists `graph` captures (they were filtered out on the web although the backend listed them, L-094); web
  types `CaptureArrival`, `GraphProposal`, `GraphResult` (`CaptureProposals` union); fixture `capture-graph.json`
  recorded from the real merge response and checked in `phase57-contract.ts` (L-011).
- **Test infrastructure:** the graph API tests ran a real `npm ci` per test through `create_many` → `ws.ensure`
  (the `api` fixture has no `node_modules`); it hung on a busy npm cache. They now use `gapi` (the session's
  `installed` runtime linked in, its lockfile committed).
- **L-094 sweep** (capture kind `graph`, `CaptureFlag.detail`, capture `warnings`): backend `VALID_CAPTURE_KINDS`,
  `_LISTED_KINDS`, `FLAGGED_CAPTURE_KINDS` (graph carries no flags: correct), `_settle_on_read` (no finalizer for
  graph; `reconcile_capture` skips it), discard (ready/failed; analysing with no run after m2), the 404 text; web
  `Capture.kind`, `CapturesPanel` filter and discard, `CAPTURE_KIND_LABEL`, `KIND_LABELS`, the API doc comment.
  `detail` is on the DTO, the web type and `capture-flagged.json`; the 409 `flag_open` body carries no `detail` (the
  review reads the capture's stored flags). `warnings` is on `RecordingResult` and kept in the applied doc; no web
  panel shows it yet (57-11).

**Review (`reviews/57-07-review.md`):** first pass **NEEDS_CHANGES** (B1, B2, M1, m1, m2), fixed in `2c513d16` +
`4b7e2ce`; re-review **SHIP** with m3 and two nits, fixed in `1b7e4c92`:
- **B1** a flag raised only by the apply-time re-check could not be resolved (resolutions were checked against the
  stored flags). Apply now re-checks first and validates/applies against the re-checked flags (their `detail`);
  on a `flag_open` 409 it stores the re-checked proposals when kinds or details differ
  (`CaptureStore.set_proposals`, CAS on `row_version`); the route's duplicate pre-check is gone.
- **B2** a multi-line state check made apply fail as "edited by hand?" (`ScreenFile` reads one state per line).
  The workflow refuses a line break (the trio retries), the skill says "one line", and Genesis refuses it by name.
- **M1** an arrival at a stored state with checks counted as a passing state arrival; the checks now also come from
  the index (`has_assertions`, read after the re-index; no index → no state arrival).
- **m1** (L-128) screen and state keys go through `flow_model.plain_key` before they become a path.
- **m2** the graph-capture fallback keeps the original error; an analysing graph capture with no run can be
  discarded (backend and, m3, the panel).

**Tests and gates at the final heads (genesis `1b7e4c92`, genesis-workflows `4b7e2ce`):**
- New genesis tests: `test_capture_apply.py` +7 (arrivals finalizer → apply → evidence; `update_fingerprint`;
  `new_screen` with refs and arrivals following; `record_type_landmark` incl. its 400s; the re-check at apply then
  resolved with `reuse_instead`; a stored checked state gets a screen arrival only; multi-line check and bad key
  refused); `test_flow_api.py` +3 (a file no item owns is refused, nothing committed, then discarded; a store
  failure fails the graph capture; both writes failing keeps the first error and the capture is discardable);
  web +2 (`library.test.tsx`: a graph capture reviewed and applied, with axe; Discard of an analysing graph
  capture) and the `capture-graph` contract check. Workflow +1 (the one-line check rule).
- Mutation checks (`PYTHONDONTWRITEBYTECODE=1`, L-110): removing the re-check without resolutions, passing raw
  arrivals, and disabling the index-based checks each made their tests fail.
- genesis `pytest -q --deselect tests/test_config.py::test_server_readiness_probe`: **2641 passed, 4 skipped, 1
  deselected** at `2c513d16` (16:47; the reviewer: 17:09); after `1b7e4c92` the capture/flow/testing/recording
  suites 118 passed; `ruff check genesis` clean.
- web: `npm test` **95 files / 1299**, typecheck clean, lint 0 errors, `web/static` committed with the source.
- genesis-workflows: pytest **704**, `validate_library` **19**, `validate_skills` **5**.

**Not verified:** no live run — a real `segment` turn on a v2 recording, the apwt 0.4.0 toolbar and replay
arrivals on QA, the panel in a real browser — is 57-12's (D38: the fleet was not restarted; both stores read-only
at v30). No CI-image run (L-112, 57-13). Concurrent applies of the same new screen were not probed.

### 7.11 The final flag and resolution table (D34)

| Flag | Raised when | `detail` | Resolution → params | What program code does | Blocks |
|---|---|---|---|---|---|
| `matches_existing_screen` | a `new` screen's required fingerprint equals a live stored screen's | `screen` | `reuse_instead {screen?}` | the proposal becomes `reuse` of that screen; its state refs are renamed in the actions (`applied_code`) and arrivals | yes |
| | | | `new_screen_landmark {landmark: {headings\|sections}}` | the landmark (taken from the proposal's own read) joins the fingerprint; refused (400) if the re-check still matches | |
| `fingerprint_differs` | a `reuse` whose required fingerprint differs (D32: another place) | `screen`, `stored`, `recorded` | `update_fingerprint` | the stored file's fingerprint is replaced (the declaration change resets its evidence, D21) | yes |
| | | | `new_screen {key?, name?}` | a new screen (`<key>-2`… by default), refs and arrivals renamed | |
| `ambiguous_record_type` | the observed tabs fit several record types, or a tab fits no stored set (`cross_app`, `unknown_tabs`) | `candidates`, `tabs` | `record_type_landmark {record_type \| 'local', landmark?}` | `recordType` set and kept on re-check (`record_type_chosen`); a landmark is required unless `cross_app`; the tabs are recorded as observed | yes |
| `qa_only_view_tab` | the type resolved and QA shows a tab its KB views lack | `record_type`, `tabs` | `acknowledge` | nothing (a note); apply records the tabs | no |
| `indistinguishable_states` | two states of a screen (one new) with no checks and no `distinct_from` | `pairs` | `distinct` | `distinct_from` written both ways | yes |
| | | | `merge {into?: {state: other}}` | the new state goes into the other; a person's mark name wins (D3); refs renamed | |
| `unsettled_mark` | a state made from a mark whose fingerprint is null | `states` | `confirm_state` | nothing more (the person confirmed it) | yes |

A resolved kind stays closed on the re-check except `matches_existing_screen` after `new_screen_landmark`, which
must not hold any more. The D39 `kb_stubs_missing` warning is a capture `warnings` entry, never a flag.

### 7.12 Decisions and deviations (final)

- §7.6's decisions stand. Added in session 3:
- **Apply re-checks every capture with screens and stores new flags on the refusal** (B1): the flags shown in the
  review are the ones apply will enforce; a concurrent write wins the CAS and the next apply re-checks.
- **A state check is one line** (B2): chosen over a multi-line reader because the checks are agent-written and
  short; collapsing newlines would change template-literal meaning.
- **Graph captures are listed in the Library's Proposals panel until 57-11** draws their review (generic rows).
- No ADR deviation.

### 7.13 Lesson candidates

1. **A tightened declaration form is best refused by the reader, not by changing what the scanner emits for the
   old form**: the old form's recorded scans stayed valid, and the refusal could name the decision (D40).
2. **"Every observed item is in the stored set" has a first-time case**: the stored set grows from observations,
   so the first observation of a new item fits nothing; say what the person must decide instead of matching by the
   remaining items (D30).
3. **A check that runs again later must also be resolvable later**: when apply re-checks, validate the person's
   resolutions against the re-checked findings and store them on the refusal, or a finding raised only then can
   never be cleared (B1).
4. **A writer and its line-based reader must agree on line breaks in embedded source**: Genesis wrote an
   agent-authored check as given and then refused its own file; refuse at the agent's validator (the trio retries)
   and again at the writer, by name (B2).
5. **Evidence about a stored element must read the stored element's facts**, not only the proposal's: a reuse never
   re-proposes a stored state's checks, so an arrival looked "route-verified" (M1).
6. **A test fixture without the runtime can make an apply run a real `npm ci`** (`create_many` → `ensure`): link a
   session-installed runtime instead; a hang with no child process at the timeout is the sign.

### 7.14 Notes for 57-08..57-11

- **57-08 (planner/generator, Record from here):** `capture_checks.start_state_problem(trace, screens)` already
  refuses a v2 trace whose `landmarks.start` does not match its `start_state`'s screen (wired at Stop); 57-08 only
  replaces the `from_state` 501 and passes `--start-state`. Capture evidence uses `source='capture'`,
  `data_key='capture:<id>'` (one per capture, so capture arrivals alone never verify a fingerprint); routed runs
  must use their own instance data keys. A state with checks gets only screen arrivals from a capture replay.
- **57-09:** nothing new from 57-07.
- **57-10:** nothing new from 57-07.
- **57-11 (Flow map, capture review):** draw `graph` captures (`GraphProposal`: merge `{from, into, touches}`, split
  `{state, new_state, move}`, deprecate `{state|null}`) and screen proposals (`CaptureStateProposal` with check
  labels, `fingerprint`, `observed_view_tabs`, `resolved`); flags carry `detail` (table §7.11) and the apply body
  takes `{choice, …params}`; a `flag_open` 409 may have stored new flags (refetch, `row_version` moved); show the
  capture doc's `warnings` (`kb_stubs_missing`); the panel currently renders graph proposals as generic rows.

### 7.15 Code-map changes (for genesis-docs)

- `genesis/testexec/capture_checks.py` (new): trace helpers, D30 record-type resolution, the D34 flags, D39 warning,
  `start_state_problem`, `graph_snapshot`.
- `genesis/testexec/capture_apply.py` (new): `apply_resolutions`, `close_resolved`, `rename_actions`,
  `renamed_arrivals`, `flow_dependency_problems`, `screen_files`, `record_capture_evidence`, `graph_proposal`,
  `graph_files`.
- `genesis/testexec/proposals.py`: `apply(resolutions=)` with the re-check, `propose_graph_change`, `_apply_graph`,
  `_flow`, `_recheck`, `_store_rechecked`, `_resolve`.
- `genesis/kb/flow_model.py`: `ScreenFile` (canonical editor), `rewrite_refs`, `plain_key`, labelled assertions,
  `kb_stubs_missing` issue; `kb/screen_objects.kb_stubs_missing`; `kb/flow_store.capture_facts`.
- `genesis/kb/testexec_store.py`: capture kind `graph`, flag kind `unsettled_mark`, flag `detail`,
  `CaptureStore.set_proposals`.
- `genesis/testexec/workspace.py` `ensure_tsconfig_current`; `runner.secret_files`; `recording.py` the Stop scan,
  v2 gate, start-state check, `graph.json`.
- m0031: `kb_test_states.assertion_labels_json`.
- Web: `types/testing.ts` (`CaptureStateProposal`, `CaptureArrival`, `GraphProposal`, `GraphResult`,
  `FlagResolutionChoice`), `CapturesPanel` (graph captures), fixture `capture-graph.json`.
- genesis-workflows: `action-capture` 0.4.0 (`trace_outline`, `flow_problems`, `arrival_checks`, `arrivals_of`,
  `graph_path`, `outline.json`); `genesis-test-authoring` 0.4.0 §5 *Screens and states*.

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-081", "ADR-082", "ADR-083"]
lessons  = ["L-042", "L-064", "L-076", "L-083", "L-104", "L-105", "L-107", "L-110", "L-115"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-51-test-execution-engine/51-07-action-library-and-recording.md", "genesis-workflows/skills/genesis-test-authoring/SKILL.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/api/testing.py", "genesis/genesis/api/testflow.py", "genesis/genesis/kb/flow_model.py", "genesis/genesis/kb/flow_store.py", "genesis/genesis/db/migrations/m0031_test_flow.py", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-04", "57-05", "57-06"]
```
