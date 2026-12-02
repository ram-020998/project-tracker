# 57-08 — Route planner and execution engine

> **Status:** SPEC-DRAFTED 2026-12-02. Repo: genesis (`genesis/testexec/**`: a new planner module, the generator, the
> orchestrator and result model; `genesis/kb/testexec_store.py` for results; consumers listed in As built). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-07. Program code only: no agent plans or
> heals at run time (ADR-081).

## 1. Execution model (D17)

| Concept | Meaning here |
|---|---|
| **Route** | an ordered list of transitions from a role's start state (57-05 §5) to a target state; may include a data setup with `ends_at` as one composite step, and role changes (D22) |
| **Execution instance** | one fresh browser context per role + fresh data, running one route and the cases attached along it; branches never share an instance; *reset* = a new instance |
| **Checkpoint** | after each transition: `matchFingerprint` (57-04) for the target screen, then the target state's assertions if any (D5) |
| **Recovery** | a failed transition or checkpoint stops the instance; every later transition and case in it is **Blocked** with the failing step named; no retry beyond Playwright's configured retries; no agent |
| **Outcome** | Passed · Failed (assertion / product behaviour) · Blocked (prerequisite, checkpoint, fixture) · Unverified (unbound case; a route through an accepted-but-unverified element) · Stale (a stale element on the route) · Skipped (deliberately excluded); each with a `cause` (57-06) |

## 2. Planner (D6, D7, D10, D20, D22)

Input: a scenario (its cases), the index (accepted and verified elements only, no blocking issue, 57-05 §4), fixtures.

1. Classify each case: **bound** (`at` set) → planned; **legacy** (script without `at`) → the legacy adapter (§4);
   **unbound** (no script yet, 57-09) → Unverified, with its target screen and the nearest known state.
2. Resolve each bound case's **data-instance key** (D20B): route identity + every resolved input value (case `data`
   overrides on recorded `default`s; runtime-resolved values are placeholders that equal across cases) + fixture keys
   + role context + `depends_on`.
3. Group cases by key; within a group, order cases by the position of their state along the group's route; a group
   whose cases' states do not lie on one path splits into more instances.
4. For each instance, find a route: a cheapest path (cost = transitions, a role change costs more) from the role start
   state through the needed states in order; prefer a data setup's composite edge when it covers a prefix. Fixtures
   replace the creating prefix: the instance starts by running the fixture's discovery action and checking `expect`.
5. Output = the plan (57-06 `GET …/plan`): instances, routes, order, request cost (instances that create data),
   unbound and legacy cases, reasons for anything Blocked before running (unknown state, fixture missing, unreachable
   hand-off).

The plan is deterministic for the same index and inputs (tested); it is stored as a run artifact when executed.

## 3. Generator: routed specs

- New output beside the existing suites: `suites/routed/<run>/<instance>.spec.ts`, one `test()` per instance, generated
  from the plan; files are generated, never committed by people (as today's `suites/**`).
- Each transition and checkpoint is a `test.step('→ <state name>')`; each case a `test.step('<TC> title')` calling the
  case's check function with its resolved data; role changes open that role's context (`RolePages`, extended, not
  replaced).
- Blocked propagation: a step wrapper records a failed transition/checkpoint and marks the remaining steps as Blocked
  (annotations) instead of letting Playwright skip them silently; the result parser maps them to outcomes.
- Fixture checks run first in their instance; a failure Blocks the instance with cause `fixture`.
- Runs only committed code (ADR-081); `workers: 1` stays unless 57-02/57-12 evidence justifies more.

## 4. Orchestrator and adapters (D24)

- One orchestrator takes a run request (scenario, story verification, regression suite, regression walk) and splits it:
  legacy cases → the **legacy adapter** (today's generator path, unchanged and frozen); bound cases → the **graph
  adapter** (§2–§3). A mixed scenario runs both and merges results.
- Both adapters write one **result model** (D17 outcomes + causes + the old status for old clients, 57-06).
- The Phase 51 regression suite runs through the legacy adapter unchanged (D12).

## 5. Consumers of the new outcomes (L-094, L-122)

The dev lists every reader of execution results, backend and web, and updates each: Workbench Verification and the
story-verification finalizer (Blocked/Unverified → gate, ADR-084 amendment, 57-09), Runs and run detail, the
regression page and Home's regression badge, schedules' last result, the executions API, the reports origin (ADR-085,
unchanged files), and the canonical lists (L-005 if any event kind is added).

## 6. Proof (review proof 3, D25)

Acceptance of this sub-phase: record a small branching flow on QA (create → fill → submit | cancel), derive the graph,
plan a scenario with one case after Submit and one after Cancel, and show two independent instances (two requests),
both passing; then break the Submit transition (a fixture-level change on the copy, never a design-object change,
ADR-082) and show the Submit-side case Blocked, not Failed.

## 7. Tests and gates

Planner unit tests (grouping key, ordering, splits, role changes, fixtures, unbound/legacy, determinism); generator
snapshot tests; Blocked propagation with a step that fails once (L-127 style); orchestrator mixed scenario; result-model
parity both ways (L-122); `pytest`, `ruff`.

## 8. As built

*(genesis-dev fills: commits, the planner algorithm as built, generator layout, the consumer list, the proof run ids,
decisions, lesson candidates.)*

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-081", "ADR-082", "ADR-083", "ADR-084"]
lessons  = ["L-005", "L-093", "L-094", "L-104", "L-107", "L-108", "L-110", "L-120", "L-122", "L-127"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-05-flow-model-and-index.md", "tracker:specs/phase-57-test-flow-model/57-06-http-api.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/kb/testexec_store.py", "genesis/genesis/chat/story_verification_finalizer.py"]
upstream = ["57-05", "57-06", "57-07"]
```
