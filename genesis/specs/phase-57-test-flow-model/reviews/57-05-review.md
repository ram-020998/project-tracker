# Review 57-05 — base 5ae1b59a, build e1d8f1d7 (genesis-review, 2026-12-02)

What this change does: it adds the flow model to the per-app test workspace (`defineScreen`, `defineFixture`, an
action's `from`/`to`, a setup's `ends_at`, a case's `at`/`effect`/`data`/`fixtures`/`depends_on`) and extends the one
TypeScript scanner to read them. Python turns the scanner's output into a derived index (m0031, DB v31) written by
`FlowIndexStore.replace` in one `BEGIN IMMEDIATE` transaction, with program-held evidence, a D21 lifecycle routed
through the ADR-050 `LifecycleService`, and a graph validation recomputed after every write. The parser keeps the
Record Type / Site / Control Panel `url_stub`, and `kb/screen_objects.py` resolves screens to KB objects and produces
the D30 view-stub set. Code-level review only; no web, no routes (57-06).

Commit resolved: `git rev-parse --short e1d8f1d7` = e1d8f1d7 = HEAD of genesis master; one commit over 5ae1b59a;
working tree clean.

## Gates (run by the reviewer)

| Gate | Result |
|---|---|
| `cd genesis && .venv/bin/python -m pytest -q -p no:warnings` | **2559 passed, 4 skipped** in 908 s (the brief's one timing failure, `test_run_liveness…resync`, passed in this run) |
| `cd genesis && .venv/bin/ruff check genesis` (+ the two new test files) | All checks passed |
| parser `pytest -q` / `ruff check .` | green (1 skipped, as before) / All checks passed |
| `tests/test_flow_index.py` + `tests/test_testexec_roles.py` with `-rs` | 105 passed, **0 skipped** (the real-node scanner/typecheck test ran) |
| `GENESIS_M0031_REAL_COPY=1 pytest tests/test_flow_migration.py -s` | 4 passed; "real-store copy: v30 -> v31, 64 tables, counts unchanged (kb_test_actions=8, kb_test_cases=126, kb_objects=3348)" |
| genesis-workflows `ci/validate_library.py` | LIBRARY VALIDATION PASSED (19) |
| genesis-workflows `pytest -q workflows --ignore=workflows/_fixtures` | 678 passed (sync-application 50, action-capture 65, setup-composer 45, story-verification 36 also run alone) |
| web lint/typecheck/vitest/build, stale-bundle | N/A: no `web/**` file in the diff (`git diff --stat` 5ae1b59a e1d8f1d7) |
| playwright-appian gates | N/A: repo not changed |

## Checklist

### ADRs
- [N/A] ADR-001 — no graph/agent code in the diff.
- [OK] ADR-010 — index rows hold pointers, hashes and small JSON; no bulk in state (m0031 DDL).
- [N/A] ADR-011 — no agent node.
- [OK] ADR-019 — no `CORE_MAJOR` change; changes additive.
- [N/A] ADR-021 — no workflow/gate.
- [OK] ADR-024 — store is sync with DB-agnostic signatures; docstring tells async callers to use `asyncio.to_thread` (flow_store.py:22).
- [N/A] ADR-026 — no bind/serve change.
- [N/A] ADR-027 — no web.
- [OK] ADR-028 — no route added (57-06 owns them).
- [N/A] ADR-029, ADR-031, ADR-032, ADR-033, ADR-034, ADR-035 — no MCP/chat/credit/skill/run-input code.
- [OK] ADR-030 — SQLite, repository methods take app ids and dicts, no engine-specific types leak.
- [OK] ADR-036 — KB still fed by the dev-tagged env only; nothing new writes `kb_objects`.
- [OK] ADR-037 — only `url_stub` (metadata) added to the allowlist (packages/genesis-appian-parser/genesis_appian_parser/api.py:48,53,56); `test_no_sail_keys_in_any_metadata` and `test_known_code_strings_absent_from_result` green; new `test_record_type_site_and_control_panel_keep_their_own_url_stub`.
- [N/A] ADR-038 — no MCP install change.
- [OK] ADR-039 — the KB stays code-free.
- [N/A] ADR-041, ADR-042, ADR-043, ADR-044, ADR-045, ADR-046, ADR-047, ADR-049 — not touched.
- [OK] ADR-050 — every lifecycle change goes through `_lifecycle_event` → `flow_lifecycle.decide` → `build_graph_lifecycle_service(...).transition(..., conn=c)` (flow_store.py:109-118; domain/lifecycle.py:412-437), audited on the same connection (`LifecycleAuditStore.record(conn=…)`, kb/lifecycle_audit.py:27-31). The only `UPDATE … SET lifecycle` is the service's write callback with a CAS on `lifecycle=?` (flow_store.py:101-105). Inserts set the initial `accepted`/`deprecated` directly, the same pattern as the other stores. (The ladder itself has a D21 gap: M1.)
- [N/A] ADR-054 — memory.db untouched.
- [N/A] ADR-055 — no UI.
- [N/A] ADR-056, ADR-057, ADR-058, ADR-059, ADR-060, ADR-061, ADR-062, ADR-063, ADR-064, ADR-065, ADR-067, ADR-068, ADR-069, ADR-070, ADR-071, ADR-072, ADR-073 — not touched. No collab reader of the altered tables (`grep kb_test_actions|kb_test_cases genesis` lists no collab module), so the frozen Hub contract is unaffected.
- [OK] ADR-074 — incremental sync unchanged; the stubs arrive on the next full sync (see "KB_FORMAT_VERSION decision").
- [N/A] ADR-075, ADR-076, ADR-077 — not touched.
- [N/A] ADR-078 — no Test Design stage change (`target_screen_json` is an unused column until 57-09).
- [OK] ADR-079 — `screen_objects` returns only `(app_uuid, object_uuid)` pairs with a current `kb_objects` row (kb/screen_objects.py:96-125, `_page_objects` 128-142).
- [OK] ADR-080 — one repo, one commit, no internal dependency entry added.
- [OK] ADR-081 — facts live in workspace files; the index is derived from committed texts only (`TestWorkspace.tree_texts`, workspace.py:549-556); no code copied into the DB (assertion bodies are stored only as a sha256).
- [OK] ADR-082 — fixtures are QA-only discovery declarations; nothing executes here.
- [OK] ADR-083 — no agent shell change.
- [N/A] ADR-084, ADR-085 — not touched.
- [N/A] ADR-086, ADR-087, ADR-088, ADR-089 — not touched.
- [N/A] ADR-091 — no delete/replace route.
- [N/A] ADR-092, ADR-093, ADR-094 — not touched.

### Lessons
- [OK] L-004 — SQLite tables, no JSON side files.
- [N/A] L-017 — no chat trust.
- [OK] L-025 / L-027 — ruff pinned as before; clean.
- [OK] L-026 — sync store; no async node writes.
- [N/A] L-030 — no web; nothing to force.
- [N/A] L-031 — no export code.
- [OK] L-032 — screens keyed by `(app_uuid, key)` and deduped by the reader (`_dedupe`, flow_model.py:459-473).
- [N/A] L-035, L-036, L-037, L-038 — no dependency-extraction change.
- [OK] L-039 — no list/get pair with diverging derived fields (`screens()`, `transitions()`, `bindings()` each have one reader).
- [N/A] L-041, L-042, L-043, L-044, L-045 — no agent/ACP/SDK code.
- [N/A] L-050 — sync flow unchanged.
- [N/A] L-051, L-056, L-057 — no release here (57-13).
- [N/A] L-058, L-061, L-062, L-063, L-064, L-069, L-071, L-072, L-073, L-074, L-075, L-076 — not touched.
- [VIOLATION→minor] L-077 — the scanner-failure half is OK: a reading with any file error is never written (flow_index.py:64-71, `test_a_partial_reading_never_replaces_the_index`). The declaration half is not: a present-but-unreadable file still deletes its screen and evidence (m1).
- [OK] L-079 — `diff_hash` is computed from the raw object (`api.py:139`), so the new allowlisted keys do not change change detection.
- [OK] L-081 — no new default turns a job on; `KB_FORMAT_VERSION` not bumped (decision judged below).
- [N/A] L-082, L-083, L-084, L-085, L-086 — not touched.
- [N/A] L-087, L-088 — no doc/agent-system change.
- [N/A] L-089 — no bundle.
- [N/A] L-090 — no table UI.
- [OK] L-091 — `replace`, `record_arrival`, `record_replay`, `record_view_tabs`, `set_provenance`, `kb_check`, `revalidate` all run `BEGIN IMMEDIATE` before their first read (flow_store.py:128, 398, 425, 440, 471, 492, 521); `record_fixture_check` is one UPDATE checked by `rowcount`; the lifecycle write is a CAS (101-105).
- [OK] L-092 — no `tests/__init__.py`; no non-test `test*` symbol added (migration object named `flowindex`, m0031:232-233).
- [OK] L-093 — no run→app bridge.
- [OK with minor] L-094 — every `ws.change` in `TestLibraryService` re-indexes (library_service.py:601, 728-729, 810, 874, 905); `proposals.py:255` (a trace under `captures/`) and `sync_lib` (`lib/`) commit outside FLOW_DIRS and are covered by `ensure_current`'s HEAD check. The docstring list (library_service.py:23-25) is accurate.
- [OK] L-095 — see ADR-079; `in_kb` is recomputed from current rows at every re-index (`_refresh_in_kb`, flow_store.py:453-462).
- [N/A] L-096 — no routes.
- [N/A] L-098, L-100 — not touched.
- [OK] L-099 — `KB_FORMAT_VERSION` stays 1 (reverted) and the index has its own `FLOW_INDEX_VERSION` (flow_index.py:41). What still reaches the fleet at save time is listed below.
- [OK] L-101 — judged below: satisfied, by a stronger mechanism than the spec text.
- [OK] L-102 — additive only (CREATE TABLE IF NOT EXISTS, ADD COLUMN guarded by `PRAGMA table_info`), no rebuild, no `foreign_keys_off` (m0031:44-51, 225-229). Note M2: fixing it after release would need a rebuild.
- [OK] L-103 — transitions cascade from `kb_test_actions`/`kb_test_setups`, bindings from cases and case scripts, evidence from its element (m0031:111-112, 133-134, 178-180; `test_index_rows_cascade_with_their_catalog_source`, `test_a_deleted_library_item_takes_its_transition_and_evidence_with_it`); every reader of transitions and bindings joins to the source and drops rows whose `source_hash` moved on (`_transition_rows` 580-589, `_binding_rows` 591-596; `test_a_transition_indexed_before_a_later_save_is_not_read_until_the_reindex`); `_view` (validation) reads through the same two functions. Retired cases are not filtered (m2).
- [N/A] L-104, L-105, L-107 — no process/report/job code.
- [OK] L-109 — one reader: `roles.read_defines` → Genesis's own `lib/scan-refs.mjs`; Python only interprets (`model_from_scan`). Legacy entries print unchanged (flow keys only when present; case flow keys only beside `at`, scan-refs.mjs:196-199); `test_testexec_roles` re-scans every recorded text; `test_the_lib_contracts_typecheck_and_the_real_scanner_agrees` ran with real node.
- [OK] L-110 — gates run by me at e1d8f1d7 (table above).
- [OK] L-111 — no acceptance claimed; none in scope.
- [N/A] L-112 — no release; 57-13 should give the phase one CI run.
- [N/A] L-113, L-115, L-116, L-117, L-119 — not touched.
- [N/A] L-123 — no web.
- [OK] L-124 — lifecycle and `kb_sync_id` live on the durable rows; `ensure_current` decides from `indexed_commit`, `scanner_version`, `kb_sync_id` on the row.
- [OK with nit] L-125 — the migration was tested on an online-backup copy (`src.backup(dst)`); the source is opened `immutable=1` (n3).
- [N/A] L-128 — paths come from `git ls-tree` and go through `roles._safe`; no id-to-path join.
- [OK] L-129 — the recorded fixture JSON (`tests/fixtures/testexec/scan-recorded.json`) holds synthetic workspace texts; no memory or user data.
- [OK] L-130 — the index keys on content hashes, not mtimes.
- [OK] L-131 — "never fails the save" is true by mechanism: `after_commit` catches `Exception` and the error recorder separately (flow_index.py:102-111); `test_the_default_hook_never_fails_the_save`.

### Brief items verified
1. Contracts — OK: `ScreenFingerprint` has no `viewStubs`; `recordType: {key}` only (lib/index.ts ScreenFingerprint); `ContractField.default`, `from`/`to`, `ends_at`, `CaseOptions` keys present; tsconfig and `LAYOUT_DIRS` include `screens/`, `fixtures/`.
2. One reader / L-101 — OK (below).
3. m0031 — OK: tables, FKs, CASCADEs and ADD COLUMNs as stated; no status CHECK exists on execution tables (only m0026's structural suite-kind CHECK, m0026:74), so none to change for D17.
4. Store — OK apart from M1, M2, m1-m3.
5. Validation — OK: `ISSUE_KINDS` (flow_model.py:49-70) has every kind incl. `record_type_ambiguous`, `qa_only_view_tab`, `handoff_no_entry`, `unreachable_state`, `ambiguous_fingerprint`, `indistinguishable_states`; one fixture per kind (`test_each_graph_issue_kind`, `test_each_reader_issue_kind`); the D30 candidate set is every KB record type ∪ observed ∪ referenced (`all_view_stub_sets`, screen_objects.py:76-85).
6. Parser + resolver — OK; the Control Panel stub is stored, not resolved (said in the module docstring).
7. `KB_FORMAT_VERSION` — agree (below).
8. DTOs — OK: `capture_id`, `target_screen_json`, `regression_marked` are popped (testexec_store.py:658, testdesign.py:369-372); web untouched. `contract.inputs[].default` does reach the DTO (n2).
9. Legacy D12 — OK: `test_every_phase_51_fixture_text_indexes_to_nothing` (≥ 20 texts → empty model, no issues), `test_the_generator_output_is_unchanged_with_an_index` (51-06 golden files).
10. Hook — OK (n1 on placement in `create_many`).
11. `real_node_modules` — OK (scan_recording.py:54-55).

### Judgement: the reader command vs L-101
`roles.scan_texts` resolves `node` by `shutil.which` on Genesis's minimal PATH, copies **Genesis's own** template scanner (not the workspace's possibly hand-edited `lib/scan-refs.mjs`) into a scratch folder, symlinks the workspace's `node_modules`, and runs `[node, "lib/scan-refs.mjs", …]` (roles.py:117-135). No package name is resolved through npm at all, so there is no registry fallback for a non-TTY shell to auto-install. That meets L-101's intent better than `npx --no-install`. Record the deviation from the spec text in the As built.

### Judgement: `KB_FORMAT_VERSION` stays 1 in 57-05
I agree with reverting the bump in this sub-spec. Bumping now would make every fleet app re-export in full at its next scheduled sync (L-099 trap 1) and would red the 4 genesis-workflows pins. The deferral is also safe for the KB itself. `diff_hash` is computed from the raw object (api.py:139), and a full sync refreshes unchanged rows' `metadata_json` in place (kb/store.py:439-471). So the stubs arrive without new SCD versions, without Object Wiki noise and without a `kb-changed` wave in `_kb_check`.

The claim that "auto does one at the latest every full_every_days" needs one qualification. The age rule applies only when the requested mode is `auto` (sync-application graph.py:249-253 with `enforce_age=requested == "auto"`, 553). An app whose schedule requests `incremental` never gets the stubs without a format bump or a manual full sync. 57-07 (D30 record-type resolution at capture time), 57-08 (`record_type_view_stubs`) and the Settings site suggestions all depend on the stubs. 57-13 should therefore bump `KB_FORMAT_VERSION` to 2 together with the 4 workflow pins, and install the workflow release first, as L-099 trap 1 requires. If 57-13 does not bump, the release notes must tell users to run Sync with mode full per application.

### What reaches the fleet before release (L-099 Phase 55 note) — state it in the As built
- The tsconfig template changed, so `needs_runtime_update()` is now true for every existing workspace on main and userb (workspace.py:183-186). The Testing page offers "Update testing runtime" now.
- The `lib/index.ts` and `scan-refs.mjs` templates changed. The next library save, case-script save or compose on the fleet commits "Update Genesis's lib/ helpers" into the user's real workspace (`sync_lib`, library_service.py:482/710/790, compose.py:212). The changes are additive, and legacy scans are unchanged per the tests.
- The `after_commit` hook and m0031 take effect when the server process restarts, because `RunManager` migrates at init (runs/manager.py:179). After any `gsm restart` before the release, the fleet DBs go to v31. This is forward-only, and v0.85.0 code tolerates v31 because the runner only skips versions it has already applied. A process that loads the new code against a v30 DB hits a missing table, and the hook swallows that error.
- The parser allowlist is live too: the next full sync on the fleet writes `url_stub` into metadata (metadata only).

## Findings

### Blockers
none

### Majors
- M1 **A stale or broken element is verified by one passing arrival, even if it was never verified (D21)** (`genesis/kb/flow_lifecycle.py:46-47`; pinned by `tests/test_flow_index.py:384`). What: `decide` maps any passing arrival on `stale`/`broken` to `verify`, without `verified_by`. Problem: a new screen is `accepted`. Its first arrival fails (e.g. an overlay is missing), so `accepted → stale` through `(ACCEPTED, "disagree")`. A capture replay with the **same data** then passes, and the screen becomes `verified`. Probe: `decide('accepted','arrival',ok=False,…)` → `disagree`, then `decide('stale','arrival',ok=True,arrivals=[{ok:False,r1},{ok:True,r1}])` → `verify`. The element is now plannable as verified, so `route_floor` lets a route over it report Passed. D21 requires two passing arrivals with different data and says same-data arrivals never verify. The "one passing re-check restores it" rule is only sound for an element that was verified before. Fix: pass `was_verified = evidence.last_verified_at is not None` from `_proof` into `decide`. For `stale`/`broken` with `ok`, return `verify` only when `was_verified or verified_by(arrivals)`. Add the accepted → fail → same-data-pass case (stays stale) and the different-data case (verifies) to `test_decide` and to the store-level ladder test. If skipped: 57-08 reports Passed on routes the model has not proven, which D21 forbids.
- M2 **`UNIQUE (app_uuid, path)` on screens and fixtures breaks the re-index when a key moves to another file** (`genesis/db/migrations/m0031_test_flow.py:84` and `:169`; the UPDATE order in `genesis/kb/flow_store.py:156-177` and the fixture upsert at 303-318). What: `_replace_screens` updates rows by key in path order. The fixture upsert's `ON CONFLICT(app_uuid, key)` does not cover a conflict on `path`. Problem, probed on a fresh v31 DB: index screen `x` at `screens/a.ts`, then commit `y` in `screens/a.ts` and move `x` to `screens/b.ts`. `replace` raises `IntegrityError: UNIQUE constraint failed: kb_test_screens.app_uuid, kb_test_screens.path`. The index then stays at the old commit: every `after_commit` logs a failure, and every `ensure_current` (57-06 routes, 57-08 planner) raises `FlowIndexUnavailable` until someone changes the files. A file swap (a.ts ↔ b.ts) fails the same way, and fixtures share the problem. Fix, while m0031 is unreleased: drop both `UNIQUE (app_uuid, path)` constraints. Key uniqueness plus the reader's one-default-export-per-file rule already guarantee one row per file within a commit. After release this becomes a table rebuild (L-102). Add a regression test for "key moves to another file / two files swap". If skipped: a rename that 57-07's apply step or a person can easily make wedges the app's flow index.

### Minors
- m1 **A present file whose declaration became unreadable deletes its screen and evidence** (`genesis/kb/flow_store.py:159-160` for screens; `:271-273` for transitions whose `from`/`to` became invalid). What: `replace` keeps only what the model holds, and `_read_screen` drops a file that has any reader issue (`not_literal`, `invalid_declaration`, `view_stubs_in_file`). Problem: someone edits `screens/x.ts` outside Genesis to use `name: NAME` (a constant). tsc still passes, and the commit is adopted. The re-index then deletes the screen, its states and all their arrivals and verified lifecycle through the cascade. Fixing the file brings the screen back as `accepted` with no evidence. That is the L-077 failure (a partial reading treated as complete) one level down from the scanner-error guard at flow_index.py:64-71. Fix: in `replace`, do not delete rows whose `path` (screens, fixtures) or catalog item (transitions) has a reader issue in this model. The blocking reader issue already keeps them out of planning.
- m2 **Retired cases are still indexed and validated** (`genesis/kb/flow_store.py:224-234` `_catalog`, `_replace_bindings` 275-301, `_binding_rows` 591-596). What: transitions skip retired items (line 249), but bindings do not skip retired cases, while `case_keys` excludes them (`_view`). Problem: a retired TC with `at` and `depends_on` still produces `binding` rows and issues, and `bindings()` hands it to 57-08. A live case that depends on a retired one gets "names TC-…, which is not another case of this application", which is wrong because the case exists but is retired. Fix: filter `tc.status != 'retired'` in `_catalog`'s case query (flow_store.py:229-231) and in `_binding_rows`; name a retired dependency as retired in the message.
- m3 **Two concurrent re-indexes can write an older commit's reading after a newer one** (`genesis/testexec/flow_index.py:54-80`; `replace` has no ordering guard). Problem: two saves (two tabs, or a save racing an `ensure_current` read) read HEAD = X and HEAD = Y. If Y's `replace` commits first and X's second, the index describes X. Every item that differs fires `changed` and resets its arrivals (flow_store.py:178-180, 266-269). The next `ensure_current` re-indexes Y and resets them again, so verified elements drop to accepted and lose their evidence. Fix: hold a per-app process lock around `reindex` and read `ws.head()` inside it. The workspace module's `path_lock` already exists. Likelihood is low for one user, so this is minor.

### Nits
- n1 `self._flow_reindex(app_uuid)` sits inside `create_many`'s `try … except BaseException` compensation (`genesis/testexec/library_service.py:601-610`). If the injected `flow_index` callable raises, or a `KeyboardInterrupt` arrives during the node scan, the except branch removes the catalog rows of a commit that has already landed. Move the call after the `try`.
- n2 `contract.inputs[].default` now reaches the library DTO (`genesis/kb/testexec_store.py:145-150`), but the web `ContractField` (web/src/types/testing.ts:133-138) and the golden fixtures do not have it. It appears only for files that declare a default, so nothing breaks today. 57-06 should add it to the types and fixtures (L-011).
- n3 The real-store test opens the source with `immutable=1` (`tests/test_flow_migration.py:150`). Immutable mode ignores the WAL and assumes no writer, so a copy of a running server's store misses un-checkpointed pages and could tear during a checkpoint (`integrity_check` would catch that). Use `mode=ro` so the backup sees a consistent snapshot that includes the WAL, which is the point of L-125.

## Not checked
- Live behaviour on the fleet: out of scope for 57-05. I did not open a fleet workspace or watch the `sync_lib` commit or the "update available" flag appear.
- `test_testexec_roles`'s "both repos' recorded scans" parity: it passed in the suite, but I did not re-derive the recorded JSON myself.
- How long a re-index takes on a large workspace (one `git show` per file per save): not measured.

## Verdict: NEEDS_CHANGES
Fix M1 (D21 verification after a stale mark) and M2 (drop the path UNIQUEs while m0031 is unreleased), each with a
regression test. m1–m3 should be fixed in the same pass or filed for 57-06/57-07 with an owner. All gates are green.

## Re-review — fix commit e5a4df53 (genesis-review, 2026-12-02)

Scope: `git diff e1d8f1d7 e5a4df53` (9 files: m0031, `kb/flow_lifecycle.py`, `kb/flow_model.py`, `kb/flow_store.py`,
`testexec/flow_index.py`, `testexec/library_service.py`, two test files, `scan-recorded.json` +223/−0), read against
the whole `5ae1b59a..e5a4df53` diff. `git rev-parse --short` e5a4df53 = HEAD of master; working tree clean.
`genesis-ctx check --since e1d8f1d7` lists the same areas as round 1 (browser-testing, db, release-ci, security). Every
round-1 checklist answer still holds. The changed answers are below.

### Gates (run by the reviewer at e5a4df53)

| Gate | Result |
|---|---|
| `pytest tests/test_flow_index.py tests/test_flow_migration.py tests/test_testexec_roles.py -rs` | 116 passed, 1 skipped (only the opt-in real-store test); the real-node scanner/typecheck test ran |
| `GENESIS_M0031_REAL_COPY=1 pytest tests/test_flow_migration.py -s` | 4 passed; "real-store copy: v30 -> v31, 64 tables, counts unchanged (kb_test_actions=8, kb_test_cases=126, kb_objects=3348)", now copied over `mode=ro` |
| `ruff check genesis` + the two new test files | All checks passed |
| Full suite, first run: `timeout 1700 pytest -q -p no:warnings -o faulthandler_timeout=300` | Hung at 11 %. The faulthandler dump at 0:05:00 shows `tests/test_config.py:278 test_server_readiness_probe` → `config/service.py:350 test_server` → `:291 introspect_mcp_server` → `asyncio.run` waiting in `select`. I killed that run (it was my own process). |
| Full suite, second run: same command plus `--deselect tests/test_config.py::test_server_readiness_probe` | **2566 passed, 4 skipped, 1 deselected** in 904 s (log `/tmp/g57-05-rereview-full2.log`) |
| Fleet DB versions (read-only, Python `sqlite3` `mode=ro`) | `~/.genesis/genesis.db` max(version) = 30, no `kb_test_screens`; `~/.genesis-fleet/instances/userb/state/genesis.db` = 30, no `kb_test_screens` |
| parser, web, playwright-appian, genesis-workflows | N/A: the fix commit touches none of them (`git diff --stat e1d8f1d7 e5a4df53`) |

**The deselected test.** I agree with the author's judgement. I reproduced the hang, with the same stack. The test
calls the real `docker` after it injects a `which` that finds `/usr/bin/docker` (test_config.py:274-278), and its own
comment assumes the handshake "can't actually start". With Colima running on this machine, the handshake neither
completes nor fails. `git diff --stat 5ae1b59a e5a4df53 -- genesis/config tests/test_config.py genesis/mcp
packages/kiro-agent-sdk` is empty, so 57-05 cannot cause this. The test passed in my round-1 full run. This is a
pre-existing test that depends on the machine's environment. It is not a 57-05 finding, but it should go to the backlog
(stub the introspection, or give it a timeout).

### Round-1 findings, verified

- **M1 — fixed.** `decide` restores a `stale`/`broken` element on one pass only when `was_verified`; otherwise it
  needs `verified_by(arrivals)`, the same rule that `accepted` uses (flow_lifecycle.py:47-53). `_proof` passes
  `ev["last_verified_at"] is not None` (flow_store.py:425-426). `_reset_arrivals` now also clears `last_verified_at`
  and `kb_sync_id` (flow_store.py:401-405), so a verification of an older declaration no longer counts. I also checked
  that the cleared `kb_sync_id` cannot break `_kb_check`, because that query only selects rows with `ev.kb_sync_id IS
  NOT NULL` (flow_store.py:552-554). The path verified → `kb-changed` → stale → one pass → verified is still correct,
  because the element was verified at its current declaration. Tests: the new `test_decide` rows (never-verified
  stale with same data → None, with different data → verify; broken without a verification → None).
  `test_a_never_verified_stale_element_needs_two_different_data_passes` covers my probe case (accepted → fail →
  same-data pass stays stale) and also covers a file change after verification (evidence `([], None, None)`; a failure
  followed by one pass does not verify).
- **M2 — fixed.** Both `UNIQUE (app_uuid, path)` constraints are gone, and a comment explains why (m0031:83-88, 170).
  The fixture upsert still conflicts only on `(app_uuid, key)`. No fleet DB has applied m0031 (both are at v30, checked
  above), so the change to the migration text reaches no store. `test_a_key_that_moves_to_another_file_and_two_files_that_swap_reindex`
  covers a screen swap and a fixture key that moves to a new file while another key takes its old path; it ends with
  `issues == []`.
- **m1 — fixed.** `_held` collects blocking `file` issues by path, plus `view_stubs_in_file` issues by
  `screen:<key>`, which is the element `_read_screen` reports them on (flow_model.py:344). Screens keep their row and
  their state ids, so `to`/`at` references still resolve. Transitions (not retired), bindings and fixtures are kept the
  same way. Each kept element gets a `kept from the last reading Genesis could use: …` issue. That issue uses the
  reader kind, so its source is `reader` and its severity is blocking. It is rewritten at every re-index, because the
  reader issues are deleted and re-inserted (flow_store.py:160). The element keys match the ones the readers use
  (`action:KEY` = `_transition_rows`'s `element_key`; `case:KEY` = validation's `ek`, flow_model.py:603). A kept
  transition or binding whose catalog hash has moved on is also hidden by the L-103 hash join, so planning never reads
  the stale row, and the evidence survives until the file reads again.
  `test_an_unreadable_declaration_keeps_the_last_good_rows_and_their_evidence` covers all four kinds and asserts that
  the four kept elements are in `blocked_elements`.
- **m2 — fixed at the index.** `_catalog`'s case query and `_binding_rows` both filter out retired cases, so the
  binding of a retired case is deleted at the next re-index, because `script_of` no longer has it. `GraphView` now
  carries `retired_case_keys`, and `validate` reports "…, which is retired". Test:
  `test_retired_cases_are_not_indexed_and_a_retired_dependency_is_named`. One gap remains, which also existed in the
  round-1 code: see m4.
- **m3 — fixed.** `_lock` = `path_lock(<root>.flow-index)`, an in-process `threading.Lock`
  (genesis_core/util/atomic_json.py:31-39). `reindex` reads HEAD inside the lock, and `ensure_current` holds the same
  lock across its read-decide-reindex sequence (flow_index.py:56-101). The lock cannot deadlock. All five
  `_flow_reindex` calls run after `ws.change` has returned (library_service.py:611, 730, 811, 875, 906), so no caller
  holds the workspace lock. `ws.head()` and `tree_texts` take no lock (workspace.py:494-556). No caller passes an
  explicit `commit=` (grep `reindex\(.*commit=` → none). `test_two_reindexes_of_one_app_never_overlap` shows the two
  re-indexes never overlap (`[1, 1]`) and that the newer commit's reading is the one kept. The two servers have
  separate DBs and separate workspaces, so a process-local lock is enough.
- **n1 — fixed.** `_flow_reindex` and `return results` moved after the `except BaseException` block
  (library_service.py:610-612).
- **n2 — deferred to 57-06, as recorded in the As built.** Acceptable, because no web code is in scope.
- **n3 — fixed.** The real-store test copies over `mode=ro` (test_flow_migration.py:151), and that run passed (gates).

### New finding

- m4 (minor) **A retire or restore without a commit leaves the stored graph issues stale until the next commit or KB
  sync.** Files: `testexec/flow_index.py:87-101` (`ensure_current` re-indexes only on a new HEAD, a new scanner
  version or a newer sync) and `testexec/library_service.py:880-887` (`transition` makes no `_flow_reindex` call).
  Test Design retires cases through its own `LifecycleService` path, which never touches the flow index. The
  problem: case B has `depends_on: [A]`, and A is retired in Test Design. `bindings()` drops A at once, but B's
  stored issues still show no problem, so B looks plannable. If A is then restored, B keeps the blocking "…, which is
  retired" issue, or "not another case" if A was retired before the last re-index. B stays out of planning until an
  unrelated commit lands. An action retire behaves the same way for issues such as `unreachable_state`. Nothing
  reads these issues before 57-06/57-08, so this does not block 57-05. Fix (57-06, owner: whoever builds
  `ensure_current`'s readers): also run `revalidate` when the catalog status of the app's cases, actions or setups
  has changed since the last index. A cheap way is to store a status stamp on the `kb_test_flow_index` row. Another
  way is to have both the library `transition` and the Test Design retire/restore call the flow hook.

### What reaches the fleet before release — still complete

I checked the round-1 list against the fix diff. The fix commit changes no `lib/` or tsconfig template, does not
touch the parser, and adds no default or job. So the four round-1 items (`needs_runtime_update()`, the `sync_lib`
commit, m0031 plus the `after_commit` hook at the next restart, `url_stub` at the next full sync) are still the whole
list. One addition to the m0031 item: the m0031 text changed after e1d8f1d7. A DB migrated to v31 by e1d8f1d7 code
would keep the two path UNIQUEs for good, because the runner never re-applies a version. Both fleet DBs are at v30
today, so the fleet must not be restarted on e1d8f1d7 code. Any later restart applies the fixed m0031.

### Not checked

- The live fleet (out of scope for 57-05, as in round 1).
- `test_server_readiness_probe` on this machine: it hangs for the environment reason given under Gates, so it was
  deselected. It touches no 57-05 code.

### Verdict: SHIP

M1 and M2 are fixed, each with a regression test. m1–m3, n1 and n3 are fixed and tested. n2 is deferred to 57-06 with
a record in the As built. The gates are green: 2566 passed with the environment-hung test deselected, ruff is clean,
and the real-store migration copy passed. File m4 for 57-06/57-08, and file the readiness-probe hang in the backlog.
