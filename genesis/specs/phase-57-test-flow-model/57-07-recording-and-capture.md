# 57-07 — Recording builds the model: screen and state proposals, matching, apply, Record from here

> **Status:** IN BUILD 2026-12-04 (genesis `1a588e03` + `a3120a3e`, local): §2b, D39 and the capture-side §1/§3 are
> built; the workflow (§2, §4), apply (§5) and the review are open; see §7 and its Resume note. SPEC-DRAFTED 2026-12-02; 57-02 verdict folded in 2026-12-02 (D29 moves Record from here to 57-08; D30 record-type check); 57-03 verdict folded in 2026-12-03 (D32 two places, D34 flag resolutions); D39 missing-stubs warning and D40 labelled assertions (§2b) added 2026-12-03. Repos: genesis (`testexec/recording.py`, `testexec/proposals.py`,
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

*(genesis-dev, 2026-12-04, session 1 of 2+. Base: genesis `master` `85709819`; genesis-workflows `master` `43c3f12`
(untouched so far). No version bump, tag or push: the release is 57-13. The fleet was not restarted (D38); no live
check was run.)* **Status: partly built, not reviewed. Read the Resume note (§7.8) first.**

### 7.1 Commits (genesis `master`, local, not pushed)

| Commit | What |
|---|---|
| `1a588e03` | §2b labelled assertions (D40) and D39's `kb_stubs_missing` graph warning |
| `a3120a3e` | §1 the capture-folder L-105 scan, the v2 gate, the start-state check and the graph snapshot; §3 the program flags in `CaptureFinalizer` |

genesis-workflows: nothing yet. project-tracker: the local commit with this As built.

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
- **Not done yet:** saved QA logins in a `finally` on the replay path (phase-55 follow-up 3 is in the workflow's
  `_replay_sync`, §7.8).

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
- **Flags are computed at finalize time.** Apply (next session) must re-run `check_proposals` on the resolved
  proposals, keeping resolved kinds closed, so a graph that changed between Ready and Accept is caught.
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

### 7.8 Resume note (session 1 → 2)

**Done:** §2b, D39, §1 genesis side, §3 (§7.2–§7.5). **Next, in this order:**

1. **genesis-workflows `action-capture` 0.4.0** (skills `genesis-workflow-authoring`; ADR-011/089/094):
   - a program step that writes `outline.json` from a v2 trace (split candidates = `landmarks.start/end`, per-action
     `landmark` pointers `action:<i>:before|after`, `mark:<i>`; the actions with their 0-based page-order index);
     the prompt adds the outline, `graph_path` and the skill section **only for v2**; a v1 trace gets today's
     prompt and validator byte for byte (D12, test it);
   - the proposal shape Genesis now reads: screen `{id: "S1", kind: "screen", match: reuse|new, key, name,
     landmark: <pointer>, fingerprint: <ExpectedFingerprint copied from that read, no viewTabs/recordType>, states:
     [{key, name, marks: [<mark index>], assertions?: {label: "async (page) => …"}, distinct_from?}]}`; actions gain
     `from`/`to` (`'@start'` or `'<screen>:<state>'`) and `contract.inputs[].default` = the recorded `input`;
   - `v_segment` rules: pointer resolves to a non-null read and the fingerprint is derivable from it (path equal;
     overlay equal or `{present: true}` with a heading/section from the read; headings/sections ⊆ the read's);
     reuse names a stored screen, new a fresh key; state keys and names unique per screen (one state reached twice
     stays one state); every mark in exactly one state with the person's name (marks win, D3); assertion labels
     ≤ 120 and checks contain `expect(`; `from`/`to` name a proposed or stored state, `to` ≠ `@start`; the scanner's
     reading of each new/updated action equals its proposal's `from`/`to`/defaults;
   - the replay (§4): for v2, after each action step `waitForScreen` on its `to` (and `from` before the first),
     results as Playwright annotations → `result.json` `arrivals: [{proposal, ref, here, missing, view_tabs}]`; the
     `.auth` removal in a `finally` (phase-55 follow-up 3, L-107, test with a raising runner);
   - META 0.4.0 + `workflow.yaml` (optional `graph_path` input), registry patch; the skill's **Screens and states**
     section with strict-YAML front matter (L-115: test with PyYAML `safe_load`);
   - tests with a v2 fixture trace built from real 57-04 shapes (`playwright-appian/tests/recorder/*v2*` output or
     `evidence/57-04/acceptance.json`, signals only; scrubbed); `ci/validate_library.py` incl. the skills gate and
     `pytest`.
2. **genesis apply (§5)**, a new `testexec/capture_apply.py` used by `ProposalService.apply`:
   - resolutions and their params: `reuse_instead {screen?}`, `new_screen_landmark {landmark: {headings?|sections?}
     from the read}`, `update_fingerprint` (the stored screen goes stale until re-verified, D21 — check what
     `flow_lifecycle.decide` does on `changed`), `new_screen {key?, name?}`, `record_type_landmark {record_type,
     landmark?}` (landmark required unless `cross_app`; `local` allowed for cross-app), `acknowledge`, `distinct`
     (writes `distinct_from` both ways, stored states too), `merge {into?}`, `confirm_state`; 400 on a bad param;
     resolved flags closed; then `check_proposals` again (resolved kinds stay closed) and `open_flags`; replace the
     501 in `api/testing.capture_apply`;
   - screen proposals in apply: an accepted action needs its `from`/`to` screen accepted (extend
     `dependency_problems`); new files with `screen_file_text`, a stored screen's file edited in the canonical form
     Genesis writes (add states, `distinct_from`, fingerprint line, remove a merged state; refuse a hand-edited
     file); state refs rewritten in action code by a rename map; `ws` tsconfig brought current first
     (`_tsconfig_stale` → `_update_tsconfig` under the lock; refuse with its reason); screen files in `extra_files`
     of the one commit; after the commit and re-index: `set_provenance` per screen/state/transition (proposer human
     for a mark, else agent; `source_action`; `recorded_at` = the mark's `at`; environment `qa`), `record_view_tabs`
     (the `observed_view_tabs`), `record_arrival(source='capture', data_key=f"capture:{id}", view_tabs=…)` from the
     result's `arrivals`, `record_replay` for transitions whose replay passed at their code; store the resolved
     proposals on the capture;
   - `create_graph_proposal` (`api/testflow.py`) merge / split / deprecate through the same review and apply path
     (decide how a graph proposal is stored: check the `kb_test_captures.kind` values m0026 allows); a merge
     rewrites `from`/`to`/`at` of the merged state in every file in one commit;
   - web: `CaptureProposal` gains the optional screen fields; the review data carries the states' labels.
3. Gates: full genesis `pytest` (deselect the known `test_server_readiness_probe` docker hang), `ruff check
   genesis`; web `npm run lint && npm run typecheck && npm test` and the build; genesis-workflows
   `ci/validate_library.py` + `pytest`.
4. Spawn `genesis-review` with base genesis `85709819` / genesis-workflows `43c3f12`; fix to SHIP; finish this As
   built (prompt and skill diffs, the final flag/resolution table, lesson candidates, notes for 57-08..57-11,
   code-map changes); commit in all three repos. Never push; do not push genesis-workflows (its pins would name an
   untagged genesis).

**Open problems:** none blocking. The v2 replay's `waitForScreen` needs apwt 0.4.0 in the workspace (vendored at
57-13); a v2 trace only comes from that recorder, so gate the arrival checks on v2.

### 7.9 Lesson candidates so far

1. **A tightened declaration form is best refused by the reader, not by changing what the scanner emits for the
   old form**: the old form's recorded scans stayed valid, and the refusal could name the decision (D40).
2. **"Every observed item is in the stored set" has a first-time case**: the stored set grows from observations,
   so the first observation of a new item fits nothing; say what the person must decide instead of matching by
   the remaining items (D30).

*(genesis-dev fills at the end: prompt changes, the skill §, the final flag table, review verdict, notes for
57-08/57-11, code-map changes.)*

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-081", "ADR-082", "ADR-083"]
lessons  = ["L-042", "L-064", "L-076", "L-083", "L-104", "L-105", "L-107", "L-110", "L-115"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-51-test-execution-engine/51-07-action-library-and-recording.md", "genesis-workflows/skills/genesis-test-authoring/SKILL.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/api/testing.py", "genesis/genesis/api/testflow.py", "genesis/genesis/kb/flow_model.py", "genesis/genesis/kb/flow_store.py", "genesis/genesis/db/migrations/m0031_test_flow.py", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-04", "57-05", "57-06"]
```
