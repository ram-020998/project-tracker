# 57-10 — The regression walk and ride-along cases

> **Status:** SPEC-DRAFTED 2026-12-02. Repo: genesis (`genesis/testexec/**` walk planner, `kb/` regression marks,
> schedules wiring). Parent: `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-09.

## 1. The walk (D8, D18)

- A **walk** is an application-level run: a practical, low-cost set of executable routes that covers every eligible
  state and transition of the graph (accepted/verified, no blocking issue, not deprecated). No promised minimum.
- Planner (program code, deterministic): repeatedly take an uncovered transition; build the cheapest route from a role
  start state through it (57-08 §2 step 4); extend the route greedily with further uncovered transitions reachable
  without backtracking; each route is one execution instance (fresh data). Role changes follow D22.
- Each checkpoint checks fingerprint + assertions; a broken transition Blocks the rest of its route only.
- **Coverage** reported per walk: states covered/total, transitions covered/total; uncovered items listed with the
  reason (unreachable, broken, excluded). Conditional coverage is not measured (D18, D26).

## 2. Ride-along cases (D9, D19)

- **Inputs from 57-08 As built (§8.2–§8.4, §8.11):** reuse `planner` (Dijkstra over (state, role), `HANDOFF_COST`),
  `routed` (`RouteRun`, the per-attempt step documents), `graph_adapter.record_evidence` with `source='walk'` and the
  result columns (`instance_key`, `step_index`, `step_kind`, `transition_key`, `outcome`, `cause`); add `walk` to the
  execution kinds; the post-run floor rule (§8.4) applies unchanged.
- **Inputs from 57-06 As built (§4.8, §4.9):** replace the walk 501s and add the execution kind `walk`
  (`RUN_KINDS`/`WALK_EXECUTION_KINDS` in `api/testflow.py` already classify it); replace the `not-on-walk` proxy in
  `TestDesignStore._case_flow` with "on a planned route"; add any new reason to `ELIGIBILITY_REASONS` (backend, web,
  `outcomes.json`); type `WalkPlan.routes`.
- `PUT /test-cases/{id}/regression-mark` (57-06) sets `kb_test_cases.regression_marked` (m0031, default 0); the
  case's `binding.effect` (57-05 index) decides ride-along; walk arrivals are reported with
  `record_arrival(source='walk', …)`.
- **Eligible** when all hold: the case is bound; its `effect` is `read-only` or `navigation`; its state lies on a route
  the walk takes; it sets no `data` overrides and needs no fixture (it uses the route's recorded defaults); it has no
  `depends_on`. Eligibility is computed on marking and on every re-index, and shown with its reason (57-06).
- In the walk, an eligible case runs at its state's checkpoint. Its assertion failure is reported against the case
  (cause `assertion`) and the route continues; an infrastructure failure, or a fingerprint mismatch after the case
  (cause `state_corruption`), stops the route and Blocks what follows.
- A marked but ineligible case does not run in the walk and is listed with its reason.

## 3. Beside the Phase 51 regression suite (D12)

- The existing regression suite (`kb_regression_items` over feature scenarios) keeps running through the legacy adapter
  (57-08 §4); the regression page shows both (57-11).
- Schedules (ADR-087 amendment): a user schedule may target an application's walk (`kind: regression_walk`) beside a
  regression suite; system schedules unchanged. The schedule row holds everything the loop decides from (L-124).

## 4. Proof (review proof 4, D25)

Acceptance: on the QA graph from 57-08 §6 plus one more branch, a walk covers 100 % of eligible transitions, runs one
read-only marked case along the way without an extra request, lists a mutating marked case as ineligible, and shows a
deliberately broken transition Blocking only its own route.

## 5. Tests and gates

Walk planner (coverage, determinism, role changes, unreachable items); eligibility table (each rule on/off); a
ride-along assertion failure continues, a state corruption stops; schedule targeting; `pytest`, `ruff`.

## 6. As built

*(genesis-dev fills: commits, the walk algorithm as built, coverage numbers on QA, decisions, notes for 57-11/57-12.)*

## Context manifest

```toml
areas    = ["browser-testing", "runs-worker"]
adrs     = ["ADR-081", "ADR-082", "ADR-087"]
lessons  = ["L-094", "L-107", "L-110", "L-122", "L-124"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-08-route-planner-and-execution.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/kb/testexec_store.py", "genesis/genesis/kb/regression_notes.py"]
upstream = ["57-05", "57-06", "57-08"]
```
