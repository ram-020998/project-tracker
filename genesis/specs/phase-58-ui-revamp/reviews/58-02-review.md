# Review 58-02 — base 369ed680 (genesis-review, 2026-12-14)

What this change does: it adds read-only API surface for the Phase 58 UI. `GET /needs-you` lists waiting gates,
pre-mutation confirms, recent failed runs, failed syncs and failed regressions in one pass. `GET /runs/counts` returns
one count per `GET /runs?status=` filter value. `GET /applications` (list and single) gains `sync_running` and
`quality`, the features list and detail gain `stages[]` and `story_count`, and the boards list gains `attention`.
Web types, the API client, query keys and recorded contract fixtures mirror the new fields. Commits reviewed:
`5896cad6` (code, tests, web) and `55d7513b` (web/static rebuilt). Both exist on master; the tree is clean.

Scope check: no write endpoint (every new route is a GET: `api/needs_you.py:12`, `api/run_routes.py:175`); no
migration (no file under `genesis/db/` in the diff; DB stays v33); no UI component changed (web changes are
`types/`, `lib/api/`, `lib/query/keys.ts`, fixtures and tests only). The one Phase 57 behaviour change,
`GET …/testing/summary` `active` widened to any execution kind plus `kind`, is what spec §4 asks for ("widen the
shared reader"). Its only web reader is the poll in `features/testing/hooks.ts:56`, which still works.

## Checklist

`genesis-ctx check --since 369ed680 --repo genesis`: 139 changed files (87 of them web/static). Areas: api,
runs-worker, kb-sync, features-stages, stories-workbench, web-shell, browser-testing, security, release-ci.

### ADRs that apply to this diff
- [OK] ADR-028 — all endpoints under `/api`; the client adds the prefix centrally. Evidence: routes are registered on
  the `api` router (`api/app.py:146-148`, `api/run_routes.py:175`); `lib/api/needsYou.ts:6` calls
  `api.get("/needs-you")` and `lib/api/runs.ts:46` calls `api.get("/runs/counts")` with no `/api`. Tests hit
  `/api/needs-you` and `/api/runs/counts`.
- [OK] ADR-012 — the app never imports workflow Python. `needs_you.wf_name` reads `loader.meta_of`, which is
  `yaml.safe_load` of `workflow.yaml` (`dist/loader.py:68-70`). graph.py is never loaded.
- [OK] ADR-021 / ADR-009 — gates are only read. `pre_mutation` gets its own kind and "Review & confirm" action
  (`services/needs_you.py:129-135`). Nothing answers or auto-approves a gate.
- [OK] ADR-089 — a relaunch or restart creates a new run, which clears a failure under D7. Covered by
  `test_any_newer_run_of_the_same_workflow_and_app_clears_a_failure` (case `r3-relaunch`).
- [OK] ADR-030 — SQLite only. The new store reads (`latest_failed_since`, `latest_by_app`, `filter_counts`) keep
  DB-agnostic signatures (`runs/store.py:192-235`).
- [OK] ADR-050 — no status is written. The new code only reads. `reconcile_status` was already called on the
  sync-status read and is idempotent (`runs/manager.py:703-715`).
- [OK] ADR-060 / ADR-078 — `story_count` counts `kb_stories`, which exist only after Finalize; `stages[]` covers all
  five `StageStore.VALID_STAGES`, `test_design` included (`kb/features.py:92-123`).
- [OK] ADR-061 / ADR-084 — `card_attention` matches the board card's own flags. It counts failed or cancelled design
  and implementation runs, gate waits, and a verification at a gate or failed in the Verification lane
  (`kb/boards.py:55-65`). That mirrors `types/workbench.ts:74-121` and `StoryCard.tsx:32`.
- [OK] ADR-081 / ADR-082 — executions are only read (`kb/app_signals.py:134-189`). Nothing is launched.
- [OK] ADR-026 / ADR-063 — no auth and no Hub surface added; this is a local read-only API.
- [OK] ADR-027 / ADR-093 / ADR-055 — no component, control or token change. Web changes are types, client,
  keys and fixtures only.
- [OK] ADR-080 / ADR-019 — no package, pin or `CORE_MAJOR` change.
- [OK] ADR-077 — process only; this review used `genesis-ctx check/adr/lesson`.
- [N/A] ADR-001, 003, 007, 008, 010, 011, 013, 018, 022, 023, 024, 025, 029, 031, 032, 033, 034, 035, 036, 037, 038,
  039, 041, 042, 043, 044, 045, 046, 047, 049, 053, 054, 056, 057, 058, 059, 062, 064, 065, 066, 067, 068, 069, 070,
  071, 072, 073, 074, 075, 076, 079, 083, 085, 086, 087, 088, 090, 091, 092, 094. The diff adds read-only HTTP readers
  and web types. It touches no graph or node, chat, MCP/CLI registry, Kiro launch, KB sync write path, stage
  finalizer, story lifecycle, document store, schedule, Hub, memory, report origin, run-graph snapshot, system-item
  list or workflow declaration that these ADRs govern.

### Lessons
- [OK] L-010 — see ADR-028 above.
- [OK] L-011 — every new shape has a type (`types/needsYou.ts`, `RunCounts`, `ApplicationQuality`,
  `FeatureProgress`, `ActiveExecution`, `BoardSummary.attention`, `BoardCard.attention`). The fixtures are recorded
  from real responses in `tests/test_phase58_api.py` (`record(...)`). `phase58-contract.test.ts` checks the keys both
  ways. Changed fixtures got only the new keys.
- [OK] L-039 — list and single get share one helper. `_with_signals` serves both application routes
  (`api/applications.py:82-91`, `:125`), and `FeatureStore.progress` serves both feature routes
  (`api/features.py:470-472`, `:497`). Proven by `test_sync_running_and_quality_on_the_list_and_the_single_get` and
  `test_the_features_list_carries_every_stage_and_the_story_count_as_the_detail_does`.
- [OK] L-066 — no whole-log fold. Each gated run gets `pending_gate` plus two `eventlog.latest` reads
  (`needs_you.py:123-127`). The 1 005-run case took **37.4 ms**, best of 5, on this machine (the author measured
  32 ms; spec target < 100 ms).
- [OK] L-083 — the fixtures use real shapes: real `TE-` keys, ISO timestamps with `+00:00`, real run statuses
  (`awaiting_input:gate`, `awaiting_input:paused`).
- [OK] L-094 — the duplicate suppression lists every producer. Pinned by
  `test_the_producer_lists_are_every_workflow_behind_a_sync_or_regression_signal`: one `rm.start` in
  `execution_service.py`, and `begin_sync` only in `kb/store.py`. I checked by hand that the test-execution inputs
  carry `execution_key` (`testexec/execution_service.py:485`); the verification launcher
  (`verification_service.py:88`) is not a regression. Both suppressions have a test (pack and suite, plus a
  non-suppressed impact run). The one consumer of the widened `active` was checked (`hooks.ts:56`).
- [OK] L-096 — `/runs/counts` is registered before `/runs/{run_id}` (`run_routes.py:174-181`). The order is proven
  by behaviour plus a route walk through `original_router` (`test_run_counts_is_not_shadowed_by_the_run_id_route`).
- [OK] L-109 — each value has one reader. `card_attention` serves `list_boards`, `get_board` and `get_card`
  (`kb/boards.py:113`, `:467`). `active_executions` serves both the summary and `quality`. `FILTER_STATUSES` is one
  list, mirrored by web `RUN_FILTER_STATUSES` and checked against the recorded backend keys. Exception: see m1 on
  the gate occurrence id.
- [OK] L-091 / L-097 / L-108 — no new check-then-write and no terminal write. `reconcile_status` adopts the durable
  `run.final` only; it never fails a peer's run.
- [OK] L-026 — the new routes are sync `def`, so they run in the threadpool. No async node.
- [OK] L-005 / L-122 — no new event kind. The reader uses the existing `GATE_AWAITING` / `GATE_RESOLVED`
  constants.
- [OK] L-025 / L-027 — ruff is pinned and clean (see Gates).
- [OK] L-030 / L-089 — the bundle commit touches web/static only (`git show --stat 55d7513b`: 87 files). A fresh
  out-of-tree build is identical (see Gates).
- [OK] L-110 — every gate below was run by me at HEAD `55d7513b`, from a clean tree.
- [OK] L-111 — no live acceptance in scope; 58-09 owns it (see Not checked).
- [N/A] L-003, 004, 008, 009, 012, 014, 015, 016, 017, 018, 019, 020, 021, 023, 031, 032, 033, 034, 035, 037, 040,
  041, 042, 043, 044, 045, 048, 050, 051, 055, 056, 057, 058, 059, 060, 061, 062, 063, 064, 065, 068, 069, 071, 072,
  073, 074, 075, 076, 077, 078, 079, 080, 081, 082, 084, 085, 086, 087, 088, 090, 092, 093, 095, 098, 099, 100, 101,
  103, 104, 105, 106, 107, 112, 113, 115, 116, 117, 118, 119, 120, 121, 123, 124, 125, 126, 127, 128, 129, 130,
  131, 132, 133. The diff touches no SSE stream, secret write, ACP/MCP call, parser, KB sync write, finalizer, Hub
  pull, release or pin, Playwright report, agent shell, migration, memory store, path join or cached status route.
  L-056/057/112 belong to the release (58-10).

### Gates (run by me)
- [OK] `cd genesis && .venv/bin/python -m pytest -q -p no:warnings` gave **2981 passed, 5 skipped** (matches the
  claim).
- [OK] `.venv/bin/ruff check genesis` gave "All checks passed!".
- [OK] `cd web && npm run lint` gave 0 errors and 20 warnings (pre-existing, as claimed).
- [OK] `npm run typecheck` (`tsc --noEmit`) is clean.
- [OK] `npx vitest run` gave **110 files, 1471 passed**.
- [OK] Stale bundle: `npx vite build --outDir /tmp/58-02-static` then `diff -r /tmp/58-02-static web/static` gave
  IDENTICAL.
- [N/A] playwright-appian lint/typecheck/test/build and genesis-workflows `validate_library` / pytest: neither repo
  changed. The browser-testing area is listed only because `testexec/regression_service.py` changed.

## Findings

### Blockers
None.

### Majors
- M1 **The fix for the 100-run cap in the sync reader has no regression test**
  (`services/application_sync.py:36-60`, `runs/store.py:219-235`).
  - What: before this change, `latest_sync_run` read `self._runs.list(workflow_id="sync-application")`.
    `RunManager.list` defaults to `limit=100` (`runs/manager.py:1435`), so only the 100 newest sync runs were
    searched. The change reads `RunStore.latest_by_app` (one window query, no cap). The brief names this as a fix.
    It changes `is_sync_running`, which backs the 409 busy guard (`application_sync.py:124`), the scheduler's
    skip-if-running (`runtime/sync_jobs.py:208`) and `GET …/sync-status`.
  - Problem: no test fails if the cap comes back. The real SQL is exercised only with 3 apps and 4 sync runs
    (`test_sync_running_and_quality_on_the_list_and_the_single_get`). Both fakes were rewritten to model
    `latest_by_app` (`tests/test_application_sync_service.py:30-44`, `tests/test_sync_jobs.py:40-54`), so they test
    the fake. Concrete case: 10 apps on a daily sync produce 100 sync runs in 10 days. Under the old reader, an app
    whose newest sync run is older than those 100 shows no run on sync-status. It also lets a second sync start
    (no 409) while its long sync is still `running`.
  - Fix: add one test against the real store, in `tests/test_phase58_api.py` beside the §4 test. Insert app X's
    sync run as `running`, 2 days old. Insert 100 newer `sync-application` runs for other apps. Assert
    `GET /api/applications` gives X `sync_running is True`, `GET …/X/sync-status` returns X's run, and
    `POST …/X/sync` returns 409.
  - If skipped: a later "simplify to `manager.list`" brings the cap back unnoticed, and this review's rule (a fixed
    bug ships with its regression test) is not met.

### Minors
- m1 **The gate occurrence id is worked out a second way, and the docstring's claim of agreement with
  `pending_escalation` is wrong** (`services/needs_you.py:9`, `:125-128`; `runs/manager.py:843-847`).
  - What: needs-you re-runs `pending_gate`'s live check (two more `eventlog.latest` reads per gated run) and uses
    seq 0 on the cold path. `pending_escalation` uses the latest `gate.awaiting` seq even when that event is already
    resolved.
  - Problem: take an escalation gate that was raised and resolved, after which the run is back at the gate through
    the cold path. That is the state `test_a_gate_uses_its_latest_unresolved_occurrence_and_the_cold_path` builds.
    needs-you gives `gate:<run>:0`, while the Resolve proposals and the bell notice key the same gate on the old
    seq. The docstring says "0 on the cold path, as `pending_escalation`", which is false in exactly that case.
    The web will key the drawer on this id (§2).
  - Fix: add one manager reader, `pending_gate_occurrence(run_id) -> (gate, seq) | None`, holding the durable-first
    rule once. `pending_escalation` and `needs_you` both call it. This also drops the two extra log reads. At
    minimum, correct the docstring.

### Nits
- n1 **A stale comment** at `web/src/types/testing.ts:827`: "`latest` and `active` keep the suite's counts".
  `active` is now any kind (the comment four lines above says so). Fix: change it to "`latest` keeps the suite's
  counts".
- n2 **A fake that does not mirror its contract** (`tests/test_sync_jobs.py:47-53`). The fake `latest_by_app`
  returns the first match in list order. The real one returns the newest by `created_at` and then rowid. No current
  test depends on the difference (one run per app). Fix: sort by `created_at` descending, as the fake in
  `test_application_sync_service.py:37` does (coding-standards §4).

## Spec conformance notes (no finding)
- §3: the keys are `all` plus `FILTER_STATUSES` (`active` and all seven statuses), a superset of the spec's example
  list. That fits "one entry per status value the filter accepts". Parity is proven per value by
  `test_each_count_equals_the_runs_filter_total`.
- §5: `stories_finalized_at` already comes through `f.*` in `list_features` (`kb/features.py:71`) and is asserted in
  the §5 test.
- §2 rules 5 and 7 ask the **As built** to list the producer workflow ids (`sync-application`, `test-execution`)
  and the measured time. 58-02 has no As built section yet; genesis-dev must write both into it.

## Not checked
- Live behaviour on the fleet (real gated runs, the cold-path worker spawn under Home's 15 s poll, real
  `kb_test_executions` totals). This is out of scope by the brief; 58-09 runs the phase's live acceptance.
- The cost of `GET /needs-you` when many gated runs are on the cold path. Each one spawns a `get_state` worker
  through `_gate_from_checkpoint`, per poll. The spec accepts that cost, and I did not measure it.

## Verdict: NEEDS_CHANGES
Fix M1 (one real-store regression test for the removed 100-run cap). m1, n1 and n2 are recommended but do not block.
Every gate is green.

---

# Round 2 — `5ef4754d` on top of `55d7513b` (genesis-review, 2026-12-14)

What changed since round 1: one commit, `5ef4754d` (5 files, +55 −25). It adds the M1 regression test, adds
`RunManager.pending_gate_occurrence` (m1), and fixes the n1 comment and the n2 fake. No web/static change was needed:
the only web edit is a doc comment. The tree is clean at `5ef4754d`.

## Round 1 findings

- **M1: RESOLVED.** `tests/test_phase58_api.py::test_a_long_sync_stays_running_behind_a_hundred_newer_sync_runs`
  runs on the real store. It creates `s-long` (running, 2 days old) for `app-long` plus 100 newer `done`
  `sync-application` runs for ten other apps. It then asserts `sync_running is True` on `GET /api/applications`,
  `s-long` on `…/sync-status`, and 409 "already running" on `POST …/sync`. This is the case and fix round 1 asked
  for.
  - I checked that the test catches the bug myself, without editing the repo. A pytest plugin outside the tree
    (`/tmp/m1mut/m1mut.py`, loaded with `-p m1mut`) put back the old reader: `RunManager.list(workflow_id=…)`, whose
    default page is the 100 newest runs. Result: `1 failed, 36 passed`, and only the new test failed (assertion at
    `test_phase58_api.py:374`, the `sync_running` line). Without the plugin, `test_phase58_api.py`,
    `test_sync_jobs.py` and `test_application_sync_service.py` gave **62 passed**.
- **m1: RESOLVED.** `pending_gate_occurrence` (`runs/manager.py:830-847`) now holds the durable-first rule in one
  place. `pending_gate` returns `occ[0]`, and `pending_escalation` returns `(occ[0], occ[1])`.
  - Old behaviour is kept. On the live path, `pending_gate` still returns the `gate.awaiting` payload. On the cold
    path it still returns the enriched checkpoint descriptor. `pending_escalation`'s seq is still the latest
    `gate.awaiting` seq whether or not that event was resolved, and 0 when the log has none. So its 8 callers
    (`chat/resolve.py` ×5, `runtime/notifications.py:232`, `runtime/scheduler.py:489`, plus the 5 `pending_gate`
    callers) see the same values, with one fewer log read.
  - `needs_you` now uses the same reader (`services/needs_you.py:122-126`). On the cold path after a resolved
    occurrence, its id `gate:<run>:<seq>` now matches the seq Resolve and the bell use. The test asserts this
    directly: `item["id"] == f"gate:r-g:{again}"` and `pending_escalation("r-g")[1] == again`. The test also covers
    a run with no `gate.awaiting` at all: seq 0 from both readers.
  - The module docstring and the cost note are corrected. The cost per gated run fell from four log reads to two.
  - Small point (not a finding): `since = raised_at or rec.updated_at` would also fall back if an event's `ts` were
    an empty string. Event `ts` is always set by `EventLog`, so this cannot happen today.
- **n1: RESOLVED.** `web/src/types/testing.ts:827` now reads "`latest` keeps the suite's counts".
- **n2: RESOLVED.** The fake `latest_by_app` sorts by `created_at` descending (`tests/test_sync_jobs.py:49`), the same
  as the real store and the other fake. It does not break ties on rowid as the store does. No test has a tie.

## Checklist delta

The round 1 checklist stands. This commit changes behaviour only in `runs/manager.py` (the same values, read once)
and `services/needs_you.py` (the cold-path id). It adds no route, migration, event kind, write or web shape.
- **L-109:** now OK with no exception. The gate occurrence has one reader.
- **L-110:** OK. Every gate below was run by me at `5ef4754d` from a clean tree. The M1 mutation was run, not only
  read.
- **L-066:** OK. The needs-you perf test printed **22.5 ms** and **23.5 ms** (1 005 runs, best of 5), down from 37.4 ms
  in round 1.
- Every other line is unchanged from round 1.

## Gates (run by me at `5ef4754d`)

- [OK] Full backend suite: `.venv/bin/python -m pytest -q -p no:warnings --deselect
  tests/test_config.py::test_server_readiness_probe` gave **2981 passed, 5 skipped, 1 deselected** in 21 min 38 s.
  `test_run_liveness.py` passed in this run, including `test_live_reconnect_that_missed_nothing_gets_no_resync`.
- [OK] `.venv/bin/ruff check genesis`: "All checks passed!". `ruff check` on the two changed test files: clean too.
  The repo-wide `ruff check tests` reports 66 errors, but none are in this diff's files and CI does not run that
  gate.
- [OK] `npm run lint`: 0 errors, 20 warnings (the same as round 1).
- [OK] `npm run typecheck`: clean.
- [OK] `npx vitest run`: **1471 passed**.
- [OK] Stale bundle: `npx vite build --outDir /tmp/58-02-r2-static`, then `diff -r` against `web/static` gave
  IDENTICAL.

## The author's two notes

- **(a) `test_server_readiness_probe` hangs: does not block.** I reproduced it. Run alone under `timeout 60`, it did
  not finish. The test calls `svc.test_server("appian-atlas", …)` with docker present (`tests/test_config.py:278`).
  That starts a real `docker run`, which waits on the macOS keychain credential helper. This depends on the host, not
  on the code. `git diff --stat 369ed680..5ef4754d -- genesis/config genesis/mcp tests/test_config.py` is empty, and
  the test passed in the round 1 full run. A unit test that starts real docker breaks coding-standards §4 ("no test
  should need a live … network"). That is a pre-existing problem, so it goes to the backlog, not to this sub-spec.
  Suggested backlog item: stub the handshake in that test.
- **(b) `test_live_reconnect_that_missed_nothing_gets_no_resync` flaked once: does not block.** It passed in my full
  run, and the author got 3/3 when running the file alone. This diff does not touch `/runs/{id}/live`,
  `tests/test_run_liveness.py` or the event bus. The test is sensitive to timing: `_live_with`
  (`test_run_liveness.py:473-487`) waits for a subscriber on one thread while the stream reads `?after=` on another,
  so a slow host can change which frames arrive. This is a pre-existing flake from 55-03. Log it in
  `specs/backlog/phase-55-follow-ups.md` if it happens again.

## Not checked (round 2)

The same as round 1: there is no live fleet behaviour (58-09 owns it), and I did not measure the cold-path worker
cost under Home's poll. The 58-02 **As built** must still list the producer workflow ids and the measured time
(spec §2 rules 5 and 7). That is a doc item for genesis-dev, not a code finding.

## Verdict: SHIP

All four round 1 findings are fixed. M1's regression test fails on the old reader and passes on the fix. Every gate is
green. Neither note (a) nor (b) is caused by this diff, and neither blocks.
