# 57-07 — Recording builds the model: screen and state proposals, matching, apply, Record from here

> **Status:** SPEC-DRAFTED 2026-12-02; 57-02 verdict folded in 2026-12-02 (D29 moves Record from here to 57-08; D30 record-type check); 57-03 verdict folded in 2026-12-03 (D32 two places, D34 flag resolutions); D39 missing-stubs warning and D40 labelled assertions (§2b) added 2026-12-03. Repos: genesis (`testexec/recording.py`, `testexec/proposals.py`,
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

*(genesis-dev fills: commits in both repos, prompt changes, the skill §, flags, decisions, lesson candidates, notes for
57-08/57-11.)*

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-081", "ADR-082", "ADR-083"]
lessons  = ["L-042", "L-064", "L-076", "L-083", "L-104", "L-105", "L-107", "L-110", "L-115"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-51-test-execution-engine/51-07-action-library-and-recording.md", "genesis-workflows/skills/genesis-test-authoring/SKILL.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/api/testing.py", "genesis/genesis/api/testflow.py", "genesis/genesis/kb/flow_model.py", "genesis/genesis/kb/flow_store.py", "genesis/genesis/db/migrations/m0031_test_flow.py", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-04", "57-05", "57-06"]
```
