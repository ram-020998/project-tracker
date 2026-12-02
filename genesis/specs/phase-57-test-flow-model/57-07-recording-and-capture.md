# 57-07 — Recording builds the model: screen and state proposals, matching, apply, Record from here

> **Status:** SPEC-DRAFTED 2026-12-02. Repos: genesis (`testexec/recording.py`, `testexec/proposals.py`,
> `testexec/compose.py` where touched, the capture finalizer, `api/testing.py` recordings), genesis-workflows
> (`workflows/action-capture/**`, `skills/genesis-test-authoring/SKILL.md`). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-06.

## 1. Recording (D3, D16)

- Genesis starts the apwt v0.4.0 recorder (vendored, 57-13) with the toolbar enabled; the trace is v2 (57-04 §2).
- `RecordDialog` gains nothing mandatory; the toolbar is how states are marked. The dialog explains it in one line.
- Record from here (`POST …/recordings` with `from_state`, 57-06): Genesis builds a route spec to the state (57-08's
  planner and generator, the role's start state as origin), then starts the recorder by the method 57-02 chose
  (attach or recorder-drives-the-route, 57-04 §4). The session is program-opened and QA-pinned; credentials never reach
  an agent (ADR-083). A route that fails stops before recording, with the failing transition named. One recording at a
  time (unchanged).
- Every error path reaches a terminal state (L-107), including the route-before-recording phase; saved QA logins are
  removed in a `finally` (fixes phase-55 follow-up 3 on this path).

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
    status label); otherwise leave none (route-verified, D5);
  - never let the arriving action define a state (D2): the same state reached twice is one state.
- One agent turn handles the whole recording (the items must agree, L-076); a large recording is decomposed
  deterministically, not by fanning out per item (L-064).

## 3. Program checks (D2, D4, D23)

`proposal_problems` (or a sibling) adds, before the human sees anything:

- a `new` screen whose fingerprint equals an existing screen's → flag "matches existing screen *X*";
- a `reuse` whose fingerprint differs from the reused screen → flag "fingerprint differs";
- two proposed states on one screen, both without assertions → require the human's *distinct* confirmation in review;
- an action whose `from`/`to` is not a proposed or existing state; a proposed screen whose fingerprint fails 57-04's
  rules (e.g. a per-instance id left in place).

The validator rejects malformed proposals and the trio retries (ADR-011); flags are not errors — they are shown in the
review.

## 4. Replay as evidence (D4, D21)

The existing replay (`replay` ↔ `heal`) also checks every `from`/`to` state's fingerprint on arrival (apwt
`matchFingerprint`). Results are stored as arrivals in `kb_test_graph_evidence` (57-05). A replay uses the recorded
data, so it proves the transition, not fingerprint stability (same-data arrivals do not verify, 57-05 §3).

## 5. Review and apply (D3, D13, D21)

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
- Record from here: route failure stops before recording; terminal state on every error path (L-107).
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
code     = ["genesis/genesis/testexec/**", "genesis/genesis/api/testing.py", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-04", "57-05", "57-06"]
```
