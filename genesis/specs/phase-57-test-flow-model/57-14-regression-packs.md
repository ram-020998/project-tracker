# 57-14 — Regression packs: person-selected flows (reworks 57-10)

> **Status:** SPEC-DRAFTED 2026-12-05 (D43). Repo: genesis (`genesis/testexec/**`, `genesis/kb/**`, `genesis/api/testflow.py`,
> schedules, `genesis/db/migrations/m0031_test_flow.py`, web types/fixtures only). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-10 (and its D41 fix) and **before 57-11**, which
> draws it. Supersedes 57-10's coverage-driven walk planner for regression (D8 refined, D18's objective dropped for
> regression); keeps 57-10's runner, ride-along runtime, result rows, evidence and schedule plumbing.

## 1. What changes and why (D43)

57-10 built a walk that covered every eligible state and transition and chose its own routes. After a role hand-back it
cannot tell which next step belongs on the same request (57-10 §6.13, the D41b probe): "see Approved" and "Cancel" look
alike in the graph. The user's model removes the guess: **regression runs only flows a person selected**, grouped into
**packs**; each flow is an explicit ordered route on one request.

## 2. Model

- **Regression flow:** `{id, app_uuid, pack_id, key (RF-<n>), name, end_state ("<screen>:<state>"), steps: [transition
  keys in order], role_path, position, created_at, updated_at, row_version}`. Starts at `@start` (`SITE_URL`) of its first
  role; role changes follow D22 (a hand-back is allowed, an empty session is not, D41); one execution instance, one
  request (D17).
- **Regression pack:** `{id, app_uuid, key (RP-<n>), name, description, position, retired_at, row_version}`; many per app.
  A flow belongs to one pack (copy a flow to put it in another).
- **Storage:** new catalog tables in genesis.db (an m0031 amendment while D38 holds: confirm main and userb are still at
  v30, read-only, first), not files — packs are a person's selection, like scenarios and `regression_marked`. Keys
  allocated inside the create transaction (L-091).
- **Graph edits:** a merge/split/deprecate apply (57-07 §5) rewrites affected flow step keys in the same apply; a
  retired action or removed transition leaves the flow **broken** with its reason, never silently shortened.

## 3. Proposing a flow (option a)

- `POST …/testing/regression/flows/propose {end_state, role?}` → the cheapest route from a role's `@start` to the state
  (57-08 planner Dijkstra over (state, role), `HANDOFF_COST`, plannable elements only, no empty session), returned as
  `{steps, role_path, states, issues}`. Deterministic. No route → 400 with the reason (unreachable, blocked, stale).
- The person confirms or adjusts: **adjust** = pick an alternative incoming transition at any step from the graph (the
  API returns, per step, the alternatives that keep the route connected). Genesis validates the final list.
- `POST …/regression/packs/{pack}/flows {name, end_state, steps}` stores it after validation (§4).

## 4. Validation (every write and every read)

Each step exists in the index and is plannable (GRAPH_PLANNABLE, not in `blocked_elements`); consecutive steps connect
(`to` of one = `from` of the next, or a D22 role change to the next role's `@start`); no empty session; the last step
reaches `end_state`. A read that finds a problem marks the flow **broken** (blocking issue) or **stale** with the reason;
running a pack runs its valid flows and reports a broken flow as Blocked (cause `prerequisite`) with its reason.

## 5. Running a pack

- `POST …/regression/packs/{pack}/run` (Run is the approval, ADR-082): one execution of kind `walk` renamed or aliased
  `regression_pack` (the dev picks and keeps `?kind=` filters and 57-06 fixtures in step); each flow is one routed
  instance `RF-<n>` through 57-10's runner (`RouteRun`, step documents, ride-along slots, `record_evidence(source=
  'walk'|'pack')`, one route row per flow, the post-run floor rule).
- **Ride-along (D9):** marked cases whose state is on one of the pack's flows ride at their first slot; eligibility reads
  "on a flow of some pack"; the reason `not-on-walk` becomes `not-on-regression-flow` (backend, web, `outcomes.json`).
- **Request cost** = number of valid flows in the pack.
- **Coverage** shown per pack: the states and transitions its flows pass, out of the app's total, as information only.

## 6. What leaves 57-10

`planner.walk`'s coverage-greedy route choice, `walk-plan`'s `uncovered` as a failure list and the D41 hand-back guard
work are retired; `GET …/regression/walk-plan` / `POST …/walk/run` become the pack routes (keep or 410 the old paths —
nothing is released, so prefer removing them and updating the fixtures). Keep `HANDOFF_COST`, the Dijkstra, `Walk.slot`
logic for ride-along placement on a given flow, `walk_route_rows`, and the execution-kind plumbing.

## 7. API (amends 57-06)

| Route | Shape |
|---|---|
| `GET …/regression/packs` | `{packs: [{id, key, name, description, flow_count, request_cost, coverage: {states, transitions}, last_run, schedule, issues}]}` |
| `POST …/regression/packs` · `PATCH …/packs/{id}` · retire | create, rename, describe, retire (retire, not delete, ADR-078 style) |
| `GET …/regression/packs/{id}` | pack + flows `[{id, key, name, end_state, steps: [{index, transition, from, to, role, lifecycle, label}], role_path, status: valid\|stale\|broken, reason?}]` + `ride_along` + `ineligible_marked` |
| `POST …/regression/flows/propose` | §3 |
| `POST …/regression/packs/{id}/flows` · `PATCH …/flows/{id}` · `DELETE …/flows/{id}` | add (validated), rename/reorder/re-steps, remove a flow from its pack |
| `POST …/regression/packs/{id}/run` | starts the pack execution; 409 not ready, 400 no valid flow |
| `GET …/runs?kind=…` / `runs/{key}/steps` | pack runs listed; instance keys `RF-<n>` |

Web types and golden fixtures from real responses (L-011); list = get (L-039); route order by behaviour (L-096).

## 8. Schedules (ADR-087 amendment) and Home (D42)

- Target `{type: "regression_pack", app_uuid, pack_id}`; at most one schedule per pack; replaces 57-10's
  `regression_walk` target (unreleased, so no migration of user rows). The handler reads only the row and durable tables
  (L-124); a retired pack's schedule is skipped with a reason.
- Home's badge: the newest pack execution of the app if any, else the Phase 51 suite (`source: "pack" | "suite"`); the
  57-11 change follows this.

## 9. Tests and gates

Propose (determinism, hand-back flow submit → approve → see result as one route, no empty session, alternatives keep the
route connected); validation table (each failure kind) on write and read; merge/split rewrite flow keys; a broken flow
runs as Blocked with its reason; a pack run through the real `RunManager._finalize` (two flows, a ride-along, a broken
transition Blocking only its flow); eligibility `not-on-regression-flow`; schedule target and one-per-pack; Home source.
Mutation-check the new rules on copies (L-110). genesis pytest + ruff; web lint/typecheck/test; `web/static` separately
if the bundle changes (L-089).

**Proof (deferred to 57-12, with A2/A6):** on the copy, build a pack with the approve happy path (create → submit →
approve → officer sees Approved) as one flow and the Cancel branch **not** in it; run it: one request, the officer's
check passes on the approved request; a second pack holding the Cancel flow runs on its own request.

## 10. As built

*(genesis-dev fills: commits, schema, API as built, what was removed from 57-10, decisions, lesson candidates, notes for
57-11..57-13.)*

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-081", "ADR-082", "ADR-087"]
lessons  = ["L-011", "L-039", "L-091", "L-094", "L-096", "L-103", "L-110", "L-122", "L-124"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-10-regression-walk.md", "tracker:specs/phase-57-test-flow-model/57-08-route-planner-and-execution.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/kb/testexec_store.py", "genesis/genesis/api/testflow.py"]
upstream = ["57-08", "57-10"]
```
