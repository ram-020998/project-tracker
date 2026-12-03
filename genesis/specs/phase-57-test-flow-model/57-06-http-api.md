# 57-06 — HTTP API: flow graph, inspector, plans, eligibility, fixtures, outcomes

> **Status:** SPEC-DRAFTED 2026-12-02; 57-03 verdict folded in 2026-12-03 (D33–D36: plan warnings and cost, per-step outcomes, runs list, flag resolutions). Repo: genesis (`genesis/api/testing.py`, `genesis/api/testdesign.py`,
> `web/src/types/testing.ts`, `web/src/lib/api/testing.ts`, golden fixtures). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-05 and before 57-07..57-11, which build on these
> shapes; 57-03's verdict may add fields. Owns the contract table, the web types and the golden fixtures (L-011). All
> routes under `/api` (ADR-028); every change is **additive** for existing callers.

## 1. Contract table

App-scoped routes live under `/applications/{app_uuid}/testing/…` (as Phase 51's). Register specific paths before
generic `{id}` ones and prove the order by behaviour (L-096).

| Route | Shape (summary) | Sub-spec |
|---|---|---|
| `GET …/flow-graph?group=&depth=` | `{groups: [{id, kind: app\|site_page\|record_type\|screen, label, parent, counts}], screens: [...], states: [{key, screen, name, lifecycle, route_verified, case_count, regression_count, issues}], transitions: [{id, from, to, action_key, role, lifecycle}], issues: [...], index_at}`; `group`/`depth` return one level for large graphs (L-034) | 57-11 |
| `GET …/screens/{key}` | screen + fingerprint in plain fields + states + KB objects resolved from its stubs (57-05 §6) | 57-11 |
| `GET …/states/{screen}:{state}` | inspector: assertions (names), cases (id, key, title, scenario keys, regression mark), in/out transitions with role, provenance, lifecycle, evidence summary | 57-11 |
| `POST …/graph-proposals` `{kind: merge\|split\|deprecate, …}` | creates a reviewable proposal (same review/apply path as captures, 57-07 §5); never edits files directly (D13) | 57-07 |
| `POST …/recordings` (existing) | body gains optional `from_state: "<screen>:<state>"` (Record from here) | 57-08 |
| `GET …/fixtures`, `POST …/fixtures/{key}/check` | fixtures + last validation; a check runs discovery on QA (program-opened session) | 57-08 |
| `GET /test-scenarios/{id}/plan` | `{instances: [{key, role_path, route: [transition ids], cases: [case ids in order], fixtures, creates_data}], instance_count, request_cost, warnings: [{kind: mutating_on_fixture, case_id, fixture}], unbound: [{case_id, target_screen, nearest_state}], not_plannable: [{case_id, reason}], legacy: [case ids], blocked_reasons: [...]}` — computed, never stored; `request_cost` = instances whose route passes a data-creating transition (D36); the fixture warning is D33 | 57-08 |
| `POST /test-scenarios/{id}/run` (existing run path) | unchanged request; the result uses the D17 outcome model | 57-08 |
| `GET …/regression/walk-plan` | `{routes: [...], coverage: {states: {covered, total}, transitions: {covered, total}}, ride_along: [{case_id, state, route}], ineligible_marked: [{case_id, reason}]}` | 57-10 |
| `POST …/regression/walk/run` | starts a walk execution | 57-10 |
| `PUT /test-cases/{id}/regression-mark` `{marked: bool}` | returns the case with `eligibility: {eligible, state?, reason?}` | 57-10 |
| `GET /test-cases/{id}` and every list carrying cases | gain `binding: {status: bound\|unbound\|legacy, state?, effect?, data?, fixtures?}`, `target_screen`, `regression_marked`, `eligibility` (list = get, L-039) | 57-09, 57-10 |
| `PATCH /test-cases/{id}` (existing) | accepts `target_screen` | 57-09 |
| Execution results (existing executions API) | each case/transition result gains `outcome ∈ {passed, failed, blocked, unverified, stale, skipped}` and `cause ∈ {assertion, infrastructure, state_corruption, prerequisite, fixture, unbound, null}` beside the old status, which keeps its old values for old clients (L-081). **Outcomes are keyed per route step** (`instance key, step index, transition or case id`), never per state: a state reached on two routes can be Passed on one and Blocked on the other (D35) | 57-08 |
| `GET …/testing/runs?kind=walk\|scenario&limit=` | the application's executions, newest first: `{id, kind, title, started_at, status, summary}`; with `?id=` (or `GET …/testing/runs/{id}/steps`) the per-route-step outcomes the *Last run* overlay draws (D35) | 57-08, 57-11 |
| Capture proposal accept (existing Phase 51 review routes) | each proposal carries `flags: [{kind, message, resolution_options}]`; accept is refused (409 `flag_open`) while a flag is unresolved; the request carries the chosen `resolution` per flag (reuse instead · update fingerprint · new screen + landmark · record type + landmark · acknowledge · distinct · merge); *accept all* is refused while any flag is open (D34) | 57-07 |

## 2. Rules

- **Inputs from 57-05 As built (§8.5, §8.13):** every read calls `FlowIndexService.ensure_current(app)` first;
  `FlowIndexUnavailable` → 409 `index_stale` (or 503 when the reader cannot run) carrying the stored `error_text`.
  Serve `FlowIndexStore.screens / transitions / bindings / fixtures / issues / evidence / index_state`; issues carry
  `element_kind` / `element_key` (`screen` = key, `state` = `screen:state`, `transition` = `action:ACT-…` /
  `setup:DS-…`, `binding` = `case:TC-…`, `fixture` = key) and `severity`. Call `store.revalidate(app)` after a retire
  or restore (57-05 review m4). Add `ContractField.default` to the web types and fixtures (57-05 review n2), and expose
  `capture_id`, `target_screen_json` and `regression_marked` with their web types (L-011).
- **Outcome list:** one backend list; the web list and the golden fixtures are tested against it both ways (L-122);
  the dev lists every consumer, backend and web (Workbench Verification, Runs, run detail, regression page, story
  verification finalizer, Home's regression badge, schedules), and updates or opts out each (L-094).
- **Plans are computed**, read-only, and cheap enough for a page load; a plan that needs a QA call (fixture check) says
  so and does not call QA itself.
- **Errors:** house shape; a stale index answers 409 `index_stale` with the index time, and the client offers re-index.
- **No agent tools:** none of these routes is exposed to chat (ADR-031, ADR-033).

## 3. Tests

Route-order behaviour tests (L-096); list = get parity (L-039); fixtures from real responses on a fixture workspace
(L-011); outcome parity both ways (L-122); old clients: executions without the new fields still parse.

## 4. As built

*(genesis-dev fills: commits, the final contract table, fixtures, consumer list, decisions.)*

## Context manifest

```toml
areas    = ["api", "browser-testing"]
adrs     = ["ADR-028", "ADR-031", "ADR-033", "ADR-081"]
lessons  = ["L-011", "L-039", "L-081", "L-094", "L-096", "L-109", "L-122"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-05-flow-model-and-index.md"]
code     = ["genesis/genesis/api/testing.py", "genesis/genesis/api/testdesign.py", "genesis/web/src/types/testing.ts", "genesis/web/src/lib/api/testing.ts"]
upstream = ["57-03", "57-05"]
```
