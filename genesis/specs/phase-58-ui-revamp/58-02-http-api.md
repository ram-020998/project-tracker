# 58-02 — HTTP API: "needs you", run counts and the badge fields

> **Status:** BUILT 2026-12-14 (§9), review SHIP at round 2 (`reviews/58-02-review.md`). Base genesis `369ed680`;
> commits `5896cad6`, `55d7513b`, `5ef4754d` (local, not pushed). Was: SPEC-DRAFTED 2026-12-03. Repo: genesis (`genesis/` backend, `web/src/types`, `web/src/lib/api`).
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

## 9. As built

**Base (for 58-09's `genesis-ctx check --since`):** genesis `369ed68094f7dd2ca48b4114425f532c98a844be` (the Phase 57
release candidate; tree clean on master at start). Other repos untouched.

**Commits (genesis master, local only; nothing pushed or tagged).**
- `5896cad6` — 58-02: the five read-only additions, web types/client/query keys, recorded contract fixtures.
- `55d7513b` — web/static rebuilt from `5896cad6` (87 files, web/static only; L-089 checked with `git show --stat`).
- `5ef4754d` — review round 1: M1 regression test, m1 `RunManager.pending_gate_occurrence`, n1, n2. No bundle change
  (the only web edit is a comment; `npm run build` left web/static identical).

**Changed (backend).**
- New `genesis/services/needs_you.py` (the reader) and `genesis/api/needs_you.py` (`GET /needs-you`, registered in
  `api/app.py` right after the applications routes).
- `genesis/runs/store.py`: `STATUSES`, `FILTER_STATUSES`, `RunStore.filter_counts()`, `latest_failed_since()`,
  `latest_by_app()`.
- `genesis/runs/manager.py`: `pending_gate_occurrence()`; `pending_gate` and `pending_escalation` call it (values
  unchanged, one read fewer).
- `genesis/api/run_routes.py`: `GET /runs/counts`, registered before `GET /runs/{run_id}`.
- `genesis/api/applications.py`: one `_with_signals` helper for the list and the single get (`sync_running`,
  `quality`).
- `genesis/services/application_sync.py`: `latest_sync_runs()` / `sync_running()` on `RunStore.latest_by_app`;
  `latest_sync_run` / `is_sync_running` delegate (this removes the 100-run cap of the old `RunManager.list` read).
- `genesis/kb/app_signals.py`: `active_executions()`, `application_quality()`, `failing_count()`,
  `ACTIVE_EXECUTION_STATUSES`, `FAILING_OUTCOMES` (`QUERIES` still pins the 4 signal statements alone);
  `genesis/kb/store.py`: `KbStore.application_quality()`.
- `genesis/testexec/regression_service.py`: `summary()['active']` reads `active_executions` (any kind, gains `kind`).
- `genesis/kb/features.py`: `FeatureStore.progress()`, `NOT_STARTED`; `genesis/api/features.py`: the list and
  `GET /features/{id}`'s `feature` attach it.
- `genesis/kb/boards.py`: `card_attention()`; `list_boards` adds `attention` (one extra statement for every board),
  `_card_dict` adds `attention` to every board-detail / card read; `add_board` returns `attention: 0`.

**Changed (web, no UI).** `types/needsYou.ts` (new), `types/run.ts` (`RUN_FILTER_STATUSES`, `RunCounts`),
`types/applications.ts` (`sync_running`, `quality`, `ApplicationQuality`), `types/testing.ts` (`ActiveExecution`;
`TestingSummary.active`), `types/features.ts` (`FeatureProgress`, `FeatureStageProgress`; `FeatureSummary` and
`FeatureDetail.feature` carry them), `types/workbench.ts` (`BoardSummary.attention`, `BoardCard.attention?`),
`lib/api/needsYou.ts` (new, `needsYouApi.needsYou()`), `lib/api/runs.ts` (`runsApi.runCounts()`),
`lib/api/index.ts`, `lib/query/keys.ts` (`qk.needsYou = ["needs-you"]`, `qk.runCounts = ["run-counts"]`),
`test/fixtures/progress.ts` (new stub helper), test stubs given the real new fields (stages.test.ts,
useFeaturePoll.test.tsx, testDesign.test.tsx, phase49.test.tsx, workbench.test.tsx, the phase56 mockup fixtures and
their key test).

**Tests.**
- New `tests/test_phase58_api.py` (37 tests): every §2 kind and the order; empty; the gate occurrence (live, resolved
  then cold path, no event → seq 0, answered → gone) agreeing with `pending_escalation`; an app untracked while a gate
  waits (`app: null`); the 7-day edge (6 d 23 h 59 m in, exactly 7 d and 7 d 1 m out); a rerun, a relaunch (new
  inputs) and another workflow (does not clear); a run with no app; the producer lists pinned by source scan;
  suppression for `sync-application` and for `test-execution` (pack and suite), and a non-suppressed impact run and
  early-failed sync run; the cost test; `/runs/counts` route order by behaviour + route walk, and count = filter
  `total` for every value; list = single get for `sync_running` / `quality` / the signals, `summary.active` =
  `quality.active_execution`, sync-status agrees; queue order; `failing_count` over five totals shapes; features list =
  detail for `stages` / `story_count` / `stories_finalized_at`, compact stages = the detail's stage rows; 12
  `card_attention` cases; board `attention` = the detail's per-card flags. M1's test was shown to fail on the old
  capped reader (by me with a temporary revert, by the reviewer with an out-of-tree plugin).
- Changed: `test_applications_api.py::test_sync_rejects_second_while_running` (a real running row instead of a
  patched `list()`), `test_testexec_regression.py` (`active` gains `kind`), the two `latest_by_app` fakes.
- Web: new `src/test/fixtures/phase58-contract.test.ts` (7 tests; both-ways key checks through the real client
  functions, the recording covers all five kinds, run-count keys = `["all", ...RUN_FILTER_STATUSES]`);
  `features/testing/contract.test.ts` checks `active`'s three keys; `phase56-contract.test.ts` SIGNALS gains the two.
- Fixtures recorded from real responses: new `needs-you/{needs-you,needs-you-empty}.json` (recorded with
  `every=True`: `shape()` compares only a list's first element, and the first item has `app: null`),
  `runs/run-counts.json`, `applications/applications-quality.json`, `features/features-list.json`,
  `workbench/boards.json`. Drifted fixtures (`applications/{applications,application}.json`,
  `features/feature-detail.json`, `testing/{board,board-card,summary-active,verification-start}.json`) got only the new
  keys: regenerated, then merged into the HEAD files key by key, so no timestamp or id changed (L-011).
- **Counts (final, at `5ef4754d`):** backend 2981 passed, 5 skipped (+ the deselected probe, below); ruff clean; web
  lint 0 errors (20 old warnings), typecheck clean, vitest **1471** passed (110 files).
- **Measured cost (§2 rule 7):** 10 apps, 1 005 runs, 5 gates: **32.1 ms** best of 5 on the dev machine after the
  first build, **22.5–23.5 ms** after m1 (reviewer's runs). The test asserts < 0.5 s so a CI runner does not flake.

**Review.** `reviews/58-02-review.md`. Round 1 NEEDS_CHANGES (no blocker): M1 the removed 100-run cap had no
regression test → `test_a_long_sync_stays_running_behind_a_hundred_newer_sync_runs`; m1 the gate occurrence id was
worked out a second way and disagreed with `pending_escalation` on the cold path → `pending_gate_occurrence`, one
reader; n1 stale comment; n2 a fake that returned the first match, not the newest. Round 2 **SHIP**.

**Decisions and deviations (interpretations; no ADR deviation).**
1. **`/runs/counts` keys:** `all` + `FILTER_STATUSES` = `active`, `pending`, `running`, `awaiting_input:gate`,
   `awaiting_input:paused`, `done`, `failed`, `cancelled`. The filter accepts any stored status, so every lifecycle
   status is listed (a superset of §3's example, which lacked `pending` and `awaiting_input:paused`). One list in
   `runs/store.py`, mirrored by web `RUN_FILTER_STATUSES` and checked against the recorded keys. The route does not
   reconcile; `GET /runs` reconciles its page's non-terminal runs first, so a run orphaned by a restart can count in
   its stale status until a page read reconciles it.
2. **Duplicate-suppression list (§2 rule 5):** `SYNC_WORKFLOWS = ("sync-application",)` (`kb_syncs` rows come only
   from its `write_kb`; the Hub pull's `hub-pull` rows have no run) and `REGRESSION_WORKFLOWS = ("test-execution",)`
   (regression and regression-pack executions start only through `TestExecutionService`'s one `rm.start`;
   `story-verification` runs verification executions, which are no regression signal). Sync suppression is per app: a
   failed `sync-application` run of an app with a `failed_sync` item is not listed. Regression suppression is per
   execution: only the run whose `inputs.execution_key` is the signal's key.
3. **`failed_sync` source:** `KbStore.list_applications()`'s `last_sync` (the newest `kb_syncs` row), the value Home's
   `needsAttention` reads. A sync run that fails before `write_kb` writes no row; it stays visible as a `failed_run`
   (tested). `since` = the row's finished/started time; `detail` = "The <kind> sync of <app> failed".
4. **Gate items:** `title` = "<workflow.yaml name> · <label>", label by kind: Approval, Escalation, Confirm before
   changes, Review (else "Gate"); `detail` = the prompt's first non-empty line, cut at 140 with "…"; `link` =
   `/runs/<id>` as §2 says (the bell's escalation notice links the Resolve tab instead). `id` seq = the latest
   `gate.awaiting` seq even when the descriptor comes from the checkpoint (the key Resolve proposals and the bell
   use), 0 when the log has none; `since` = that event's time when it is live, else the run's `updated_at`.
5. **Failed runs:** `since` = `updated_at` (a terminal run is not written again). "Under 7 days" is strict. "Newer" =
   a later `created_at`, insertion order on a tie. `detail` = the run's `detail` first line.
6. **`quality.active_execution` and `summary.active`:** the running execution first (one runs per machine, F7), else
   the newest queued — §4 says "newest queued or running"; running first keeps the one doing work. This changes
   `GET …/testing/summary` `active` as §4 asks (was: the suite's only, oldest queued first); its one web reader is the
   summary poll (`features/testing/hooks.ts:56`), which still polls while any execution is active.
7. **`failing_count`:** failed + blocked + unverified + stale + not-run of the signal execution's totals; passed,
   flaky (a pass on retry, ADR-081) and skipped are not counted. `null` with no regression, or when the totals hold no
   `scenarios` (a running execution, or a `test-execution` run that failed before results: `{"error": …}`).
8. **Features `stages[]`:** a stage with no row reads `{status: "not-started", run_status: null}` (the web's own
   word). The list does not run the detail's on-read heal, so a stranded stage can read differently on the list until
   the detail is opened (unchanged heal path). `POST …/features` still returns the bare feature (not a list/detail
   read).
9. **Boards `attention`:** a card counts when its design or implementation run is `failed`, `cancelled` or at
   `awaiting_input:gate`, or its verification run is at a gate (a blocked verification raises one, ADR-084) or
   `failed`/`cancelled` while the card is in Verification — the board card's own red flags (`isDesignFailed`,
   `isImplementationFailed`, `verificationFailed && lane === "verification"`), plus gates. A paused run does not
   count. Every card read now carries `attention: bool` too (the one rule, L-109); `BoardCard.attention` is optional in
   TS because many hand-written card stubs exist, `BoardSummary.attention` is required.
10. **`sync_running`:** the newest `sync-application` run of the app is non-terminal (pending, running, paused or at a
    gate), reconciled — the same reader as `…/sync-status`, the 409 busy guard and the scheduler's skip. Moving that
    reader to one SQL statement removed the 100-run cap (a behaviour fix, M1's test pins it).
11. **No migration** (DB v33), no write endpoint, no UI component change. Web/static was rebuilt only because
    `lib/query/keys.ts` is bundled.

**Open items (not this sub-spec; for genesis-docs to file in the backlog).**
- `tests/test_config.py::test_server_readiness_probe` starts a real `docker run --rm -i img`, which hung on this host
  in `docker-credential-osxkeychain get` (a keychain prompt); the final suite ran with it deselected. Pre-existing;
  stub the handshake (coding-standards §4).
- `tests/test_run_liveness.py::test_live_reconnect_that_missed_nothing_gets_no_resync` failed once under load, then
  passed 3/3 alone and in the reviewer's full run; a pre-existing 55-03 timing flake.

**Lesson candidates.**
- A per-key "newest" reader built on a paged list method inherits the page size: `ApplicationSyncService` filtered
  `RunManager.list(workflow_id=…)` (default 100) in Python, so an app whose running sync was older than 100 other sync
  runs read idle and a second sync could start. Read "newest per key" in one SQL statement (a window), and test it with
  more than a page of newer rows — and check the test against the old code: my first version made the old rows newer
  than the target and passed on the bug.
- `contract_fixtures.shape()` compares a list by its first element only; record a list whose items differ by kind
  (here `app: null` vs an object) with `every=True`, or the first item's nulls hide the others' shapes.

**Code-map changes (for genesis-docs).** `genesis/services/needs_you.py` (new: `needs_you`, `SYNC_WORKFLOWS`,
`REGRESSION_WORKFLOWS`, `FAILED_RUN_WINDOW`, `GATE_LABELS`), `genesis/api/needs_you.py` (new:
`register_needs_you_routes`); `runs/store.py` (`STATUSES`, `FILTER_STATUSES`, `filter_counts`,
`latest_failed_since`, `latest_by_app`); `runs/manager.py` (`pending_gate_occurrence`); `api/run_routes.py`
(`run_counts`); `kb/app_signals.py` (`active_executions`, `application_quality`, `failing_count`,
`ACTIVE_EXECUTION_STATUSES`, `FAILING_OUTCOMES`); `kb/store.py` (`application_quality`); `kb/features.py`
(`progress`, `NOT_STARTED`); `kb/boards.py` (`card_attention`); `services/application_sync.py` (`latest_sync_runs`,
`sync_running`); web `types/needsYou.ts`, `lib/api/needsYou.ts` (new), `qk.needsYou`, `qk.runCounts`,
`test/fixtures/progress.ts`, `test/fixtures/phase58-contract.test.ts` (new).

**For 58-05 / 58-06 / 58-07 / 58-11 — the exact fields and shapes the UI reads.**
- **Needs you (58-04 rail badge, 58-05 strip and drawer):** `needsYouApi.needsYou()` → `NeedsYou` =
  `{items: NeedsYouItem[], counts: {total, gates, failures}}`, query key `qk.needsYou` (`["needs-you"]`; poll 15 s on
  Home, 30 s elsewhere — the hooks are the UI sub-specs'). `NeedsYouItem` = `{id, kind, title, detail, app, since,
  link, action, run_id, workflow_id}`; `kind` ∈ `gate | pre_mutation | failed_run | failed_sync | failed_regression`;
  `app` is `{uuid, name} | null`; `link` is an in-app path to hand to the router as is; `action` is the button label
  ("Review gate", "Review & confirm", "Open run", "Open Syncs", "Open results"). Key rows and the drawer on `id`.
  Items come sorted (gates first, oldest first); the rail badge is `counts.total`.
- **Run counts (58-07 Runs panel):** `runsApi.runCounts()` → `RunCounts` = `{all, active, pending, running,
  "awaiting_input:gate", "awaiting_input:paused", done, failed, cancelled}`; key `qk.runCounts` (`["run-counts"]`).
  Each value is the `total` of `GET /runs?status=<key>` (`all` = no filter), so a count links to that filter.
- **Applications (58-05 health and cards, 58-06 app tree):** every `TrackedApplication` and
  `ApplicationDetail.application` carry `sync_running: boolean` ("Syncing…") and `quality: {active_execution:
  {key, kind, status: "queued" | "running"} | null, failing_count: number | null}`. Link an active execution with
  `executionPath(appUuid, key)`. `failing_count` belongs to `regression` (same execution, `regression.key`); show it
  only when non-null. `needsAttention` (Home) is unchanged: `last_sync.status === "failed"` or regression failed/error.
  `GET …/testing/summary` `active` is now the same object as `quality.active_execution`.
- **Features (58-06 Features table, six-segment bar):** each `FeatureSummary` (and `FeatureDetail.feature`) has
  `stages: {kind, status, run_status}[]` — always five, in the order spec, ux_design, technical_design, breakdown,
  test_design; `status` ∈ `draft | in-progress | in-review | completed | under-change | not-started`; `run_status` is
  a `RunStatus` or null — plus `story_count: number` and `stories_finalized_at: string | null`. The "Stories" segment
  (between Breakdown and Test design) is done when `stories_finalized_at` is set. For stubs use
  `progress()` from `@/test/fixtures/progress`.
- **Boards (58-11 Boards panel):** `workbenchApi.listBoards()` → each `BoardSummary` has `attention: number` (the
  warning dot when > 0) beside `counts` and `total`; each board-detail card has `attention: boolean` (the same rule).

## Context manifest

```toml
areas    = ["api", "runs-worker"]
adrs     = ["ADR-028", "ADR-089"]
lessons  = ["L-010", "L-011", "L-039", "L-066", "L-083", "L-094", "L-096", "L-109"]
code     = ["genesis/genesis/api/needs_you.py", "genesis/genesis/services/needs_you.py", "genesis/genesis/api/run_routes.py", "genesis/genesis/runs/store.py", "genesis/genesis/api/applications.py", "genesis/genesis/kb/app_signals.py", "genesis/genesis/api/features.py", "genesis/genesis/api/workbench.py", "genesis/genesis/kb/boards.py", "genesis/web/src/types/needsYou.ts", "genesis/web/src/types/applications.ts", "genesis/web/src/lib/api/needsYou.ts"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md"]
```
