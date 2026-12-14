# 58-02 — HTTP API: "needs you", run counts and the badge fields

> **Status:** SPEC-DRAFTED 2026-12-03. Repo: genesis (`genesis/` backend, `web/src/types`, `web/src/lib/api`).
> Parent: `specs/phase-58-ui-revamp.md`. Built by **genesis-dev** first in the phase (S1), after every Phase 57
> sub-spec is built (D2). Read-only additions only: no write endpoint, no migration (the DB stays at Phase 57's v33,
> D21). **Folded from Phase 57's As built (2026-12-14):** the regression signal carries `source`/`key` and prefers
> pack runs; `GET …/testing/summary` `active` covers only the suite; execution kinds include `regression_pack`.

## 1. Why

The new Home, rail, app tree, Features table, Runs panel and Boards panel show data no single call returns today
(58-01 §4). D6–D8 add it on the server, so the browser never fans out one request per run, feature or board.

## 2. `GET /needs-you` (new; D6, D7)

Module: a reader in `genesis/genesis/services/needs_you.py` (pure, testable with stores) and a route in
`genesis/genesis/api/needs_you.py`, included in the app like the other routers (ADR-028).

**Response:**

```json
{
  "items": [
    {
      "id": "gate:<run_id>:<gate_seq>",
      "kind": "gate | pre_mutation | failed_run | failed_sync | failed_regression",
      "title": "string",
      "detail": "string | null",
      "app": {"uuid": "string", "name": "string"} ,
      "since": "ISO-8601 UTC",
      "link": "/runs/<id> | /applications/<uuid>?tab=syncs | …",
      "action": "Review gate | Review & confirm | Open run | Open Syncs | Open results",
      "run_id": "string | null",
      "workflow_id": "string | null"
    }
  ],
  "counts": {"total": 0, "gates": 0, "failures": 0}
}
```

`app` is `null` when an item has no application. `id` is stable for one occurrence (a gate's `gate_seq` from its
`gate.awaiting` event; `run:<run_id>`; `sync:<app_uuid>:<sync_id>`; `regression:<app_uuid>:<execution or suite key>`),
so the web can key rows and the drawer.

**Rules:**

1. **Gates.** Every run with status `awaiting_input:gate` (`genesis/runs/store.py:28`). Read the descriptor with
   `RunManager.pending_gate` (durable-first, `genesis/runs/manager.py:818`); `kind == "pre_mutation"` → item kind
   `pre_mutation` (action "Review & confirm"), any other gate kind (approval, escalation, review) → `gate` (action
   "Review gate"). `since` = the `gate.awaiting` event's time (fallback: the run's `updated_at`). `title` = the
   workflow name and the gate's short label; `detail` = the gate prompt's first line, cut at 140 characters. `link` =
   the run page. `app` from the run's `inputs.app_uuid` resolved to a tracked application name; unknown → `null`.
2. **Failed runs (D7).** A run counts when its status is `failed`, it finished less than 7 days ago, and no newer run
   exists for the same `(workflow_id, inputs.app_uuid)` (a run with no app: the same `workflow_id` and no app). A
   rerun, a restart (a relaunched run, ADR-089) or any newer run clears it. Action "Open run".
3. **Failed syncs.** Each tracked app whose latest sync failed (the existing `app_signals` reader). `since` = that
   sync's time, `link` = `/applications/<uuid>?tab=syncs`, action "Open Syncs".
4. **Failed regressions.** Each tracked app whose regression signal is `failed` or `error` (the same reader; Phase 57
   prefers the newest pack run; the signal is `{status, at, source: pack|suite, key}`). `link` = that execution's page
   (`…/testing/executions/<key>`, the same target as Phase 57's `RegressionBadge`, L-109), action "Open results"; the
   title uses Phase 57's `regressionLabel` wording ("Regression pack failed" / "Regression suite failed").
5. **No duplicates (L-094).** A failed run whose failure is already an item of kind `failed_sync` or
   `failed_regression` (the KB sync workflow's run for that app; a test-execution run behind that app's regression
   signal) is not listed again as `failed_run`. List in As built every workflow id that produces a sync or regression
   signal and prove each one is suppressed by a test.
6. **Order.** Gates and pre-mutation first, then failures; inside each, oldest `since` first.
7. **Cost.** One store query for gated runs, one for failed runs of the last 7 days plus the newest run per
   `(workflow, app)` key, one read of the app signals; one `pending_gate` per gated run (a log read; the checkpoint
   only on the cold path). No per-item HTTP. Test with 10 apps and 1 000 runs: under 100 ms on the dev machine (record
   the number).

`counts.gates` = items of kind gate + pre_mutation; `counts.failures` = the rest.

## 3. `GET /runs/counts` (new; D8)

`{"all": n, "active": n, "awaiting_input:gate": n, "running": n, "done": n, "failed": n, "cancelled": n}`: one entry per
status value the `GET /runs?status=` filter accepts today (read the accepted set from `run_routes.py` / the
`manager.py:167` map; one list, L-109), plus `all`. Built on `RunStore.counts_by_status()`
(`genesis/runs/store.py:178`). **Register it before `GET /runs/{run_id}`** and prove the order by behaviour (L-096).
Each count must equal `GET /runs?status=<value>`'s `total` (a parity test over a fixture with every status).

## 4. `GET /applications` additions (D8)

Each item gains:
- `sync_running: bool` — a KB sync run for the app is pending or running (the same reader `GET
  /applications/{uuid}/sync-status` uses).
- `quality: {"active_execution": {"key": str, "kind": str, "status": str} | null, "failing_count": int | null}` —
  `active_execution` = the app's newest queued or running execution of **any** kind, regression packs included (today
  `GET …/testing/summary` `active` carries only the suite's, per the Phase 57 survey; widen the shared reader, don't
  add a second one); `failing_count` = the not-passed scenarios or flows of the execution behind the regression signal
  (`regression.source` pack or suite, `regression.key`; Phase 57 prefers the newest `regression_pack` execution),
  `null` when there is no regression yet.

`GET /applications/{uuid}` returns the same fields from the same reader (L-039, L-109; a parity test).

## 5. Features list additions (D8)

`GET /applications/{uuid}/features` items gain:
- `stages: [{"kind": "spec|ux_design|technical_design|breakdown|test_design", "status": str, "run_status": str|null}]`
  — all five, in that order, with the same values `GET /features/{id}` returns (`stages[]`);
- `stories_finalized_at: str | null` and `story_count: int`.

One reader for list and detail (L-039). The web derives the six-segment bar (Spec · UX · Technical design · Breakdown
· Stories · Test design): "Stories" = done when `stories_finalized_at` is set (58-01 §3, 58-06 §4).

## 6. Boards `attention` (D8)

`GET /workbench/boards` items gain `attention: int` = the board's cards that have a failed or gate-waiting run (the
same flags the board detail cards carry: `design_run_status`, the `*_failed` flags, a blocked verification). One
helper used by both the list and the detail (L-109).

## 7. Web types and client

- `web/src/types/` mirrors every new shape; golden fixtures from a real response (L-011, L-083), and a test fails on a
  key added or missing on either side.
- `web/src/lib/api/` gains `needsYou()`, `runCounts()`; the `/api` prefix is added centrally (ADR-028, L-010).
- Query keys: one `needs-you` key shared by Home and the rail (polled every 15 s on Home, 30 s elsewhere); one
  `run-counts` key for the Runs panel.

## 8. Tests and gates

- pytest: every rule in §2 (each kind; the 7-day edge; a rerun clearing a failure; a run with no app; the duplicate
  suppression per workflow id; order; an app untracked while a gate waits), §3 (route order, parity), §4–§6 (list vs
  single parity; values from a real store fixture).
- Contract fixtures for web (L-011).
- `cd genesis && .venv/bin/python -m pytest -q -p no:warnings`, `.venv/bin/ruff check genesis`; web `npm run lint &&
  npm run typecheck && npm test`.

## Context manifest

```toml
areas    = ["api", "runs-worker"]
adrs     = ["ADR-028", "ADR-089"]
lessons  = ["L-010", "L-011", "L-039", "L-066", "L-083", "L-094", "L-096", "L-109"]
code     = ["genesis/genesis/api/needs_you.py", "genesis/genesis/services/needs_you.py", "genesis/genesis/api/run_routes.py", "genesis/genesis/runs/store.py", "genesis/genesis/api/applications.py", "genesis/genesis/kb/app_signals.py", "genesis/genesis/api/features.py", "genesis/genesis/api/workbench.py", "genesis/genesis/kb/boards.py", "genesis/web/src/types/needsYou.ts", "genesis/web/src/types/applications.ts", "genesis/web/src/lib/api/needsYou.ts"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md"]
```
