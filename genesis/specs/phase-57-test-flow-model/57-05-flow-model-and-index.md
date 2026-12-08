# 57-05 — The flow model: workspace contracts, the index (m0031), lifecycle, validation, parser stubs

> **Amended by D53 (57-16):** an action's `from` may be a list; one `kb_test_transitions` row per (action, from),
> keyed `action:ACT-…@<from>`; m0032 replaces `action_id UNIQUE` with UNIQUE(action_id, from_ref).
> **Status:** BUILT 2026-12-03 (genesis `e1d8f1d7` + `e5a4df53`, local), review SHIP; see §8. SPEC-DRAFTED 2026-12-02; 57-02 verdict folded in 2026-12-02 (D30: record-type reference, view-stub set, ambiguity check). Repo: genesis (`genesis/testexec/**` incl. the workspace `lib/` templates,
> `genesis/kb/testexec_store.py`, `genesis/db/migrations/m0031_*`, `packages/genesis-appian-parser/`). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** (skills `genesis-backend-dev`, `genesis-db-migration`)
> after 57-04. Owns the model every later sub-spec reads.

## 1. Workspace contracts (D13, D2, D5, D10, D19, D20)

All facts live in the per-app workspace files (ADR-081). Declarations are **literal** (no computed values), like setup
outputs today, so one static reader can index them. Names below are the intent; the dev may adjust them in As built.

- **Screen** — `screens/<slug>.ts`:
  `export default defineScreen({key, name, fingerprint: {place, overlay, landmarks?}, states: [{key, name,
  assertions?: (page) => Promise<void>, distinct_from?: [stateKey], deprecated?}], deprecated?})`.
  `fingerprint` is the apwt **`ExpectedFingerprint`** shape as built (57-04 As built §6.2, §6.10): `place.path` (R1
  form), `overlay` (a string, `null`, or `{present: true}` plus a dialog heading or section when the title carries
  data), `landmarks.headings` on start-process/task screens, `landmarks.sections` where needed; `area` is
  informational only. On a
  record view it carries `recordType: {key}` (a reference to the KB record type, or a local key for a cross-app type)
  and **never a copy of the view-stub set** (D30: the set is resolved at generation, 57-08 §3); apwt ignores
  `landmarks.viewTabs` when `recordType` is given. A state
  with no `assertions` is route-verified (D5); two such states on one screen need `distinct_from` (the human's
  confirmation, written by the apply step after review).
- **Action** — `defineAction({…, from: '<screen>:<state>', to: '<screen>:<state>', inputs: {<name>: {type, required,
  default}}, outputs}, fn)`. `default` is the recorded value (D20A). An action without `from`/`to` is legacy (D12).
- **Case** — `defineCase('TC-…', {role, at: '<screen>:<state>', effect: 'read-only' | 'navigation' | 'mutating' |
  'unknown', data?: {'<action key>.<input>': value}, fixtures?: [fixtureKey], depends_on?: ['TC-…']}, fn)`.
  `fn` holds only the checks (its When + Then from `at`). No `at` = legacy case, run today's way. `effect` defaults to
  `unknown`.
- **Fixture** — `fixtures/<slug>.ts`: `defineFixture({key, name, role, discover: {action: '<search action key>',
  criteria: {…}}, expect: {at: '<screen>:<state>', assertions?}, owner})` (D20C). QA only (ADR-082).
- **Data setups** keep their shape; a setup may declare `ends_at: '<screen>:<state>'` so the planner can use it as a
  route prefix (D20B treats it as one composite edge).
- The `lib/` helpers Genesis writes into the workspace export these functions; `tsc` type-checks them.

## 2. The index — m0031 (D13, D21, D23)

Derived from the files by **one reader** (L-109): a Node script run from the workspace install (the same mechanism
that type-checks today; `npx --no-install`, L-101) that loads the declarations and prints JSON; Python stores it. No
second parser in Python. Re-run on every commit Genesis makes to the workspace and on demand.

New tables (names indicative; follow the m0026 conventions, the migration runner and L-102 for any rebuild):

| Table | Rows | Key columns |
|---|---|---|
| `kb_test_screens` | one per screen file | `app_uuid, key, name, fingerprint_json, path, content_hash, lifecycle, deprecated` |
| `kb_test_states` | one per declared state | `screen_id, key, name, has_assertions, distinct_from_json, lifecycle, deprecated` |
| `kb_test_transitions` | one per action with `from`/`to` (and per setup with `ends_at`) | `action_id | setup_id, from_state_id, to_state_id, role_key, lifecycle` |
| `kb_test_case_bindings` | one per case script with `at` | `case_id, state_id, effect, data_json, fixtures_json, depends_on_json` |
| `kb_test_fixtures` | one per fixture file | `key, name, role_key, discover_json, expect_state_id, owner, last_check_json` |
| `kb_test_graph_evidence` | provenance + proofs | `element_kind, element_id, capture_id, proposer (human/agent), source_action, recorded_at, kb_sync_id, arrivals_json, last_verified_at, last_failure_json` |
| `kb_test_observed_view_tabs` | view-tab stubs seen on QA arrivals, per record type reference (D30) | `app_uuid, record_type_key, view_stub, first_seen_at, last_seen_at, in_kb` |

Columns on existing tables: `kb_test_cases.target_screen_json` (57-09, D11: name + object links) and
`kb_test_cases.regression_marked` (57-10, D9, a person's choice, so DB-held, not code). `kb_test_actions` /
`kb_test_setups` gain `capture_id` (fixes 57-01 §2.3's missing link).

- Index rows are replaced **in the same transaction** as their source's catalog row changes, and deleted with it
  (L-103); every reader that counts rows joins to the source. Write lock first, then validate (L-091).
- The new outcome values (D17) are added to any status `CHECK` constraint on the execution tables here (57-08 owns
  their use).
- Migration is forward-only; DB → v31; tested on a copy of a real store made with the online backup (L-125).

## 3. Lifecycle (D21)

- **proposed** — exists only in a capture proposal (57-07), not in the files. **accepted** — committed to the files
  after review. **verified** — program evidence: a screen's fingerprint read the same on ≥ 2 arrivals with different
  data (any capture replay, routed run or walk counts as an arrival; same-data arrivals do not); a transition replayed
  successfully. **stale** — a later arrival disagreed on a required signal, or a KB object behind the screen's stubs
  changed since `last_verified_at`. **broken** — stale and a re-check failed. **deprecated** — declared in the file.
- The lifecycle is computed from the files + evidence and stored on the index row; every change goes through one
  function (cf. ADR-050's single authority) and is logged in evidence.
- The planner (57-08) uses accepted and verified only; an accepted-but-unverified element on a route makes the result
  Unverified, never Passed (D21).

## 4. Graph validation (D23, D22)

One program check over the index, run after every re-index; results stored and served by 57-06:

- unknown `from`/`to`/`at`/`expect.at` keys; states unreachable from any role's start state;
- two screens with the same required fingerprint (ambiguous); two states on one screen, both route-verified, without
  `distinct_from` (indistinguishable);
- **record-type ambiguity (D30):** any observed view-tab set that is a subset of two record types' stored sets (KB ∪
  observed) — the screen then needs a second landmark; and view tabs seen on QA but absent from the KB (`in_kb = 0`),
  reported as a warning (dev and QA differ), never hidden;
- a role hand-off with no reachable entry for the next role (D22);
- a case bound to a deprecated or broken state; a fixture whose `expect.at` is unknown.

Elements with a blocking issue are excluded from planning and flagged on the Flow map.

## 5. Role start states (D22)

Each role gets an implicit start state (*signed in, site home*) derived from the app's testing settings (the start
path Phase 51 already stores); the planner starts every execution instance there. The dev confirms where that setting
lives and records it.

## 6. Parser: URL stubs (D4, defaults)

- Add the record type's own `url_stub`, the Site's `url_stub` and the Control Panel's `url_stub` to the parser's
  per-type metadata allowlist (`genesis_appian_parser/api.py:~48-70`); they are metadata, not SAIL (ADR-037), so
  `test_no_sail_keys_in_any_metadata` still passes.
- Add a small resolver `screen_objects(place) -> [ (object_uuid, type) ]` in genesis (`kb/`): site + page stub → the
  page's `ui_object_uuid`; record type stub + view stub → the record type (and the view); fixes
  `testexec/settings_service.py:site_suggestions`, which reads a stub nothing stores today (57-01 §3.3 sub-agent note).
  Store a UUID only when the KB confirms it (L-095).
- Add `record_type_view_stubs(app_uuid, record_type_key) -> set[str]` = the KB's full `views[].url_stub` set
  (conditional views included; already in `kb_objects.metadata_json`) ∪ `kb_test_observed_view_tabs` (D30). For a
  record type not in this app's KB, it returns the observed set only. This is the **only** producer of the set; 57-08's
  generator calls it and embeds the result in generated specs. Since a site URL carries no record type, the record type
  of a recorded record view is resolved by matching its observed view tabs against the KB sets at capture time
  (57-07 §3), and confirmed by the human when ambiguous.
- Incremental sync parses only modified objects (ADR-074), so existing objects get the new stubs only on a full
  re-parse. The dev confirms how `KB_FORMAT_VERSION` or a full sync triggers that (L-099, L-081) and picks the least
  surprising path; the release notes say what the user must run.

## 7. Tests and gates

- Reader parity: files → index → files round trip on a fixture workspace; a changed file re-indexes; a deleted file
  removes its rows in the same transaction (L-103).
- Lifecycle transitions table-tested; same-data arrivals never verify.
- Validation: one fixture per issue kind, plus a clean graph.
- Migration test on a copy of a real store; `pytest`, `ruff`; parser `pytest`, `ruff`.

## 8. As built

*(genesis-dev, 2026-12-03. Base: genesis `master` `5ae1b59a`. No version bump, tag or push: the release is 57-13.)*
**Status: built and reviewed (SHIP at `e5a4df53`).**

### 8.1 Commits (genesis `master`, local, not pushed)

| Commit | What |
|---|---|
| `e1d8f1d7` | The build: contracts, the reader, m0031, the model/validation/lifecycle/store, the screen ↔ KB resolver, the service and the library hook, the parser allowlist, tests, version pins 30 → 31 |
| `e5a4df53` | Review round 1: M1, M2, m1–m3, n1, n3 (§8.7) |

project-tracker: the local commit that adds this As built and `reviews/57-05-review.md`.

### 8.2 Workspace contracts as built (`genesis/testexec/templates/lib/index.ts`)

Every value is a literal. A state reference is `'<screen>:<state>'`, or **`'@start'`**, the role's start state
(§8.6). A declaration without the new fields is legacy (D12) and reads as before.

- `defineScreen(meta: ScreenMeta): Screen`. The file is `screens/<slug>.ts` and the call is its `export default`:
  `{key, name, fingerprint: ScreenFingerprint, states: ScreenState[], deprecated?}`.
  - `ScreenFingerprint` = apwt's `ExpectedFingerprint` (57-04 §6.2): `{place: {path, area?}, overlay: string | null |
    {present: true}, landmarks?: {headings?, sections?, viewTabs?}, recordType?: {key}}`. The type has **no
    `viewStubs`**, so tsc refuses a copy of the set (tested). A `viewStubs` key, or `landmarks.viewTabs` beside a
    `recordType`, is a blocking `view_stubs_in_file` issue.
  - `recordType.key` = the KB record type's object UUID when it is in this app's KB, else a local key such as
    `local:vendor`.
  - `ScreenState = {key, name, assertions?: (page) => Promise<void>, distinct_from?: string[], deprecated?}`.
- `defineFixture(meta: FixtureMeta): Fixture`. The file is `fixtures/<slug>.ts`, as the default export: `{key, name,
  role, discover: {action, criteria}, expect: {at, assertions?}, owner}`.
- `ActionMeta.from` / `.to` (both or neither; `to` is never `@start`). `ContractField.default` is a literal, inputs
  only; `_contract` keeps it in `contract_json`.
- `SetupMeta.ends_at` (indexed as one edge `@start → ends_at`, role = the setup's main role).
- `CaseOptions.at`, `.effect` (`read-only | navigation | mutating | unknown`, default `unknown`), `.data`
  (`'<ACT-…>.<input>' → literal`), `.fixtures`, `.depends_on` (TC- keys).
- Layout: `screens/` and `fixtures/` are in `LAYOUT_DIRS`, the template `tsconfig.json` `include` and
  `workspace.FLOW_DIRS`.
- Genesis's file writers: `kb/flow_model.screen_file_text(...)` and `fixture_file_text(...)`. Both write canonical
  literals (sorted keys), so a file reads back to the same text (round-trip test).

### 8.3 The reader

- **Command:** `node lib/scan-refs.mjs <files…>` (`roles.scan_texts`, reached through `roles.read_defines`). It runs in
  a scratch folder that holds the commit's texts, a copy of **Genesis's own** template scanner and a link to the
  workspace's `node_modules`. `TestWorkspace.tree_texts(commit, FLOW_DIRS)` supplies the texts, so the index describes
  **committed** code.
- **Deviation from the spec text** ("`npx --no-install`"): no `npx` is involved. `node` runs a fixed file, so npm never
  resolves a package name. That is stronger than L-101's form; the reviewer agreed. The typecheck still runs
  `npx --no-install tsc`.
- **Legacy output is unchanged.** `scan-refs.mjs` reads `defineScreen` and `defineFixture` (an `assertions` function
  becomes its sha256). It adds `from`/`to`, `ends_at` and the case's flow keys only when they are declared, and the
  case keys only beside `at`. `test_testexec_roles` re-scans every recorded text of both repos.
- Python only interprets the output (`kb/flow_model.model_from_scan`) and stores it. There is no second parser.
- A reading in which **any** file failed (node missing, a timeout) is never written. The last good index stays and
  `error_text` records the failure.

### 8.4 m0031 (`genesis/db/migrations/m0031_test_flow.py`, Migration object `flowindex`, DB → **v31**)

The migration is additive: new tables plus `ADD COLUMN` guarded by `PRAGMA table_info`. It has no rebuild and no
`foreign_keys_off`, so L-102 does not apply. Enum-like columns are validated by the store. The two CHECKs are
structural.

| Table | Columns (FK behaviour) |
|---|---|
| `kb_test_flow_index` | `app_uuid` PK→apps CASCADE, `indexed_commit`, `indexed_at`, `scanner_version` (= `FLOW_INDEX_VERSION`), `kb_sync_id`, `error_text`, `created_at`, `updated_at` |
| `kb_test_screens` | `id`, `app_uuid`→apps CASCADE, `key`, `name`, `fingerprint_json`, `fingerprint_hash`, `record_type_key`, `path`, `content_hash`, `lifecycle`, `deprecated`; UNIQUE(app_uuid, key) (no path UNIQUE, review M2) |
| `kb_test_states` | `id`, `screen_id`→screens CASCADE, `key`, `name`, `position`, `has_assertions`, `assertions_hash`, `distinct_from_json`, `decl_hash`, `lifecycle`, `deprecated`; UNIQUE(screen_id, key) |
| `kb_test_transitions` | `id`, `app_uuid`, `action_id` UNIQUE→actions CASCADE, `setup_id` UNIQUE→setups CASCADE, `from_ref`, `to_ref`, `from_state_id`/`to_state_id`→states SET NULL, `role_key`, `source_hash`, `lifecycle`; CHECK exactly one of action/setup |
| `kb_test_case_bindings` | `id`, `app_uuid`, `case_id` UNIQUE→cases CASCADE, `script_id`→case scripts CASCADE, `at_ref`, `state_id`→states SET NULL, `role_key`, `effect`, `data_json`, `fixtures_json`, `depends_on_json`, `source_hash` |
| `kb_test_fixtures` | `id`, `app_uuid`, `key`, `name`, `role_key`, `discover_json`, `expect_ref`, `expect_state_id`→states SET NULL, `expect_has_assertions`, `owner`, `path`, `content_hash`, `last_check_json`; UNIQUE(app_uuid, key) |
| `kb_test_graph_evidence` | `id`, `app_uuid`, `element_kind`, `screen_id`/`state_id`/`transition_id` (each UNIQUE, CASCADE; CHECK exactly one), `capture_id`→captures SET NULL, `proposer`, `source_action`, `recorded_at`, `environment`, `kb_sync_id`, `arrivals_json`, `last_verified_at`, `last_failure_json` |
| `kb_test_observed_view_tabs` | `id`, `app_uuid`, `record_type_key`, `view_stub`, `first_seen_at`, `last_seen_at`, `in_kb`; UNIQUE(app_uuid, record_type_key, view_stub) |
| `kb_test_graph_issues` | `id`, `app_uuid`, `source` (`reader` \| `graph`), `kind`, `severity`, `element_kind`, `element_key`, `message`, `detail_json`, `created_at` |
| Columns | `kb_test_actions.capture_id`, `kb_test_setups.capture_id` (→captures SET NULL); `kb_test_cases.target_screen_json`, `kb_test_cases.regression_marked INTEGER NOT NULL DEFAULT 0` |

- **D17 outcomes:** no execution or result table has a status CHECK (only m0026's suite-kind CHECK). There was nothing
  to change in the schema. 57-08 adds `unverified` and `stale` to the stores' value sets, together with their
  consumers.
- **Tests:**
  - fresh upgrade;
  - v30 → v31 keeps every row and the new columns default;
  - the catalog cascades;
  - opt-in `GENESIS_M0031_REAL_COPY=1`: an online backup (`mode=ro`) of the real `~/.genesis/genesis.db` went v30 →
    v31 over 64 tables, with row counts unchanged (`kb_test_actions` 8, `kb_test_cases` 126, `kb_objects` 3348) and
    `integrity_check` ok.
- **Fleet:** both fleet DBs were read-only checked at v30 after the M2 change. **Do not restart the fleet on
  `e1d8f1d7` code**: a DB migrated then would keep the old path UNIQUEs, because the runner never re-applies a
  version.

### 8.5 Store, lifecycle, validation

- **`kb/flow_store.FlowIndexStore`** has one writer of the index, `replace(app, model, commit=, scanner_version=)`.
  - It runs in one `BEGIN IMMEDIATE` transaction (L-091). Screens, states and fixtures are upserted by key;
    transitions by their catalog item; bindings by case. Rows the files no longer declare are deleted with their
    evidence.
  - **A file that is present but unreadable keeps its last good rows** and their evidence. A blocking "kept from the
    last reading Genesis could use" issue sits on the element (review m1).
  - Derived rows also go with their catalog source through the CASCADEs. Every reader (`_transition_rows`,
    `_binding_rows`, validation) joins to the source and skips retired items and rows whose `source_hash` ≠ the
    catalog's `content_hash` (L-103).
  - The evidence API: `record_arrival(app, screen, *, ok, data_key, source, state_key=, state_ok=, missing=,
    view_tabs=)`, `record_replay(app, 'action:ACT-…' | 'setup:DS-…', *, ok, source, …)`, `record_view_tabs`,
    `set_provenance`, `record_fixture_check`, `kb_check`, `revalidate`.
  - Reads: `index_state`, `screens`, `transitions`, `bindings`, `fixtures`, `issues`, `evidence`.
  - `source` ∈ capture · routed · walk · replay.
- **The lifecycle (D21)** has one authority: `FlowIndexStore._lifecycle_event`.
  - `kb/flow_lifecycle.decide` picks the action, and the ADR-050 `LifecycleService`
    (`domain/lifecycle.build_graph_lifecycle_service`, `domain/transitions.GRAPH_TRANSITIONS`) applies it on the same
    connection, audited in `lifecycle_transitions`. Entities are `test_screen`, `test_state` and `test_transition`;
    states are `accepted`, `verified`, `stale`, `broken` and `deprecated`.
  - Verified = two passing arrivals with **different** `data_key`s; same-data arrivals never verify. A transition is
    verified by one successful replay.
  - One passing re-check restores a stale or broken element **only if it was verified at its current declaration**
    (review M1). A declaration change resets arrivals, `last_verified_at` and `kb_sync_id`.
  - `kb-changed`: an object behind a verified screen (`screen_objects`) has a version newer than the sync the
    verification was checked against.
  - For the planner: `GRAPH_PLANNABLE` = {accepted, verified}. `route_floor(lifecycles)` → `'blocked'` (an element
    not plannable), `'unverified'` (any accepted element) or `None`.
- **Validation** is `kb/flow_model.validate(GraphView)`, recomputed after every re-index and every piece of evidence.
  `ISSUE_KINDS` gives the severities:
  - reader kinds: `not_literal`, `invalid_declaration`, `duplicate_key`, `view_stubs_in_file`, `not_in_catalog`
    (warning);
  - graph kinds: `unknown_state_ref`, `unknown_input`, `unknown_fixture_ref`, `unknown_case_ref` (names a retired
    dependency as retired), `unknown_action_ref`, `fixture_expect_unknown`, `unreachable_state`, `handoff_no_entry`
    (D22), `ambiguous_fingerprint`, `indistinguishable_states`, `record_type_ambiguous` (D30), `qa_only_view_tab`
    (warning, D30), `case_on_unusable_state`.
  - Reachability is per role, from `@start`, over that role's transitions and the role-less ones. It never enters a
    deprecated or broken state.
  - `blocked_elements(issues)` → `{(element_kind, element_key)}` to exclude from planning. Element keys: `screen` =
    key, `state` = `screen:state`, `transition` = `action:ACT-…` / `setup:DS-…`, `binding` = `case:TC-…`, `fixture` =
    key.
- **`testexec/flow_index.FlowIndexService`** runs the reader through these entry points:
  - `reindex(app)` (on demand);
  - `ensure_current(app)`: re-indexes on a new HEAD or a new `FLOW_INDEX_VERSION` (= 1), and re-runs `kb_check` after
    a newer KB sync;
  - `after_commit(app)`: the hook `TestLibraryService` calls after create/create_many/save/revert/adopt/delete and
    case-script saves and removals. It never fails the save.
  - One re-index runs per app at a time, under `path_lock(<root>.flow-index)` with HEAD read inside it (review m3).

### 8.6 Role start states (§5): where the start path lives

- **Where it is:** `kb_test_settings.site_path` (m0026). It is read by `TestSettingsStore.get(app)["site_path"]` /
  `TestSettingsService.get_settings`, and the full URL is `TestSettingsService.qa_site_url(app)` = QA env URL +
  `site_path`.
- **How a session reaches it:** the runner passes it as `SITE_URL` (`testexec/runner.py:90`). The generated auth setup
  opens `SITE_URL`, then signs in (`generator.py:445`), and every context's `baseURL` is `SITE_URL`.
- **In the model:** the start state is the pseudo-state `@start` (`flow_model.START`), with no screen row. An action
  with `from: '@start'` is an entry edge; a setup's `ends_at` is `@start → ends_at`. A bare `/suite/sites/<site>`
  resolves at runtime to a page stub (R1), so the start screen cannot be named statically.

### 8.7 Review (`reviews/57-05-review.md`, genesis-review)

- **Round 1 at `e1d8f1d7`: NEEDS_CHANGES.**
  - M1: a never-verified stale element was verified by one same-data pass.
  - M2: the path UNIQUEs wedged a re-index when a key moved to another file.
  - m1: an unreadable declaration deleted its rows and evidence.
  - m2: retired cases were indexed.
  - m3: concurrent re-indexes could overlap.
  - n1: the `create_many` hook sat inside the compensation block.
  - n2: `default` is in the DTO but not in the web types.
  - n3: the real-store copy used `immutable=1`.
- **Re-review at `e5a4df53`: SHIP.** Each fix has a regression test.
- **Open:**
  - **m4** (minor, for 57-06/57-08): a retire or restore without a commit leaves the stored graph issues stale until
    the next commit or KB sync. 57-06's reads should `revalidate`, or the lifecycle paths should call it.
  - **n2** (57-06): add `ContractField.default` to `web/src/types/testing.ts` and the fixtures (L-011).

### 8.8 Tests and gates

- **New:** `tests/test_flow_index.py` (86 tests, the real-node one included) and `tests/test_flow_migration.py` (3 +
  1 opt-in). They cover:
  - reader parity: files → index → the same facts, and rows → the same file text;
  - change, delete, a key move and a file swap; an unreadable file kept; a partial reading refused; the L-103
    cascade and the hash join;
  - legacy (D12): every Phase 51 recorded text models to nothing, and the 51-06 golden files are unchanged after a
    re-index;
  - `decide` table-tested; the store ladder through the audited service; deprecation; provenance;
  - one fixture per issue kind plus a clean graph; the D30 set and the QA-only warning; `screen_objects`;
  - site suggestions; the contract `default`; `ensure_current`; the library hook; two re-indexes;
  - the real `tsc` over the contracts (a `viewStubs` copy is refused) and real-scanner parity, run locally with node.
- **Changed:** `scan-recorded.json` (new texts recorded with `GENESIS_WRITE_SCAN_FIXTURES=1`); the version pins 30 →
  31 in 10 test files; `testing/scan_recording.real_node_modules` now checks `typescript/package.json`, because macOS
  clears old `$TMPDIR` files and leaves the folders.
- **genesis, at `e5a4df53`:** `pytest -q` gave **2566 passed, 4 skipped, 1 deselected**; `ruff check genesis` is
  clean.
  - The deselected test is `tests/test_config.py::test_server_readiness_probe`. In this session it hangs because it
    starts the real `docker` and Colima is running on this machine. It is not caused by 57-05 (the reviewer reproduced
    the hang and agreed) and goes to the backlog: stub the introspection or give it a timeout.
  - `test_run_liveness…resync` failed once under load and passed alone 3/3 and in the reviewer's runs.
- **Parser:** `pytest -q` green (1 skipped as before), `ruff check .` clean, the ADR-037
  `test_no_sail_keys_in_any_metadata` green, and a new test for the stubs.
- **genesis-workflows,** against this venv (by the reviewer): 678 passed, `validate_library` 19.

### 8.9 Decisions and deviations

- **The stubs on existing objects:** `KB_FORMAT_VERSION` stays **1**. I bumped it and reverted the bump, and the
  reviewer agreed.
  - Why: with the shared editable venv, a bump makes the fleet's next scheduled sync full at commit time (L-099
    trap 1), and it reds 4 genesis-workflows `sync-application` tests that pin 1 (`test_incremental_sync.py`:
    `test_the_module_reads_the_parsers_kb_format`, `test_incremental_happy_path`,
    `test_kb_from_an_older_format_forces_full`,
    `test_a_baseline_recorded_by_parser_0_3_without_a_format_stays_incremental`).
  - How the stubs arrive: a full sync refreshes unchanged objects' metadata in place (`KbStore._refresh_object_in_place`;
    `diff_hash` is computed from the raw XML), so they come without new SCD versions or a kb-changed wave.
  - **What the user must run, until 57-13 decides:** Sync with mode **full** once per application (`POST
    /applications/{app}/sync` with `mode: full`, or the Sync action). Or wait for an `auto` sync's periodic full
    refresh (`full_every_days`, default 7). A schedule set to `incremental` never gets them.
  - **Recommendation for 57-13:** bump to 2 together with those 4 workflow pins, installing the workflow release first
    (L-099), so the stubs arrive without a manual step.
- **The Control Panel `url_stub`** is stored but not resolved by `screen_objects`: no recorded screen has shown a
  control panel's URL form.
- **The new columns are kept out of the HTTP DTOs** (`capture_id`, `target_screen_json`, `regression_marked`), so the
  contract and the web golden fixtures stay unchanged. 57-06/57-07/57-09/57-10 add them with their web types (L-011).
- **The pure model and lifecycle modules sit in `kb/`** (`flow_model.py`, `flow_lifecycle.py`), beside the store, to
  keep the import direction `testexec → kb`.
- **ADR-050:** graph lifecycles are program-derived and go through the existing `LifecycleService` with their own
  table (`GRAPH_TRANSITIONS`). This follows the ADR; it is not a deviation.
- **Retired library items** take part in no route: their transitions are not indexed, and readers skip them.
- **No ADR deviation.**

### 8.10 What reaches the fleet before release (L-099)

- The tsconfig template changed, so every existing workspace now shows "Update testing runtime".
- The next library save, case-script save or compose commits "Update Genesis's lib/ helpers" into the user's real
  workspace. The change is additive, and legacy scans are unchanged.
- At the next restart the fleet DBs migrate to v31. This is forward-only, and v0.85.0 tolerates it. The re-index hook
  runs after library commits.
- The parser allowlist is live: the next **full** sync writes `url_stub` into metadata.

### 8.11 Lesson candidates

1. **A derived index rebuilt from source files must keep the last good rows of a file it cannot read.** Deleting them
   destroys program-held evidence that the files never carried. This is L-077 one level down: refuse the scanner
   failure as a whole, and hold per file (review m1).
2. **A "re-check restores it" rule needs the element's history.** "Stale + one pass → verified" is sound only for an
   element that was verified at its current declaration. Without that history, it lets a never-proven element skip
   the two-different-data rule (review M1).
3. **Do not put a uniqueness constraint on a column that a keyed rebuild rewrites in place,** such as a file path when
   rows are keyed by key. It fails exactly on the renames and swaps the rebuild exists to follow, and after release
   the fix is a table rebuild (review M2).
4. **macOS clears old files from `$TMPDIR` and leaves the folders,** so a cache keyed on a folder existing silently
   holds a half-deleted install. Check a file inside it.

### 8.12 Code-map changes (bible/03, for genesis-docs)

- **genesis/kb:**
  - `flow_model.py`: contracts → model, `GraphView`, `validate`, `ISSUE_KINDS`, `START`, the file writers;
  - `flow_lifecycle.py`: `decide`, `verified_by`, `route_floor`;
  - `flow_store.py`: `FlowIndexStore`;
  - `screen_objects.py`: `record_type_view_stubs` (the only producer of the D30 set), `all_view_stub_sets`,
    `screen_objects`, `kb_record_types`.
- **genesis/testexec:**
  - `flow_index.py`: `FlowIndexService`, `FLOW_INDEX_VERSION`;
  - `workspace.py`: `FLOW_DIRS`, `tree_texts`, the layout with `screens/` and `fixtures/`;
  - `templates/lib/index.ts`: `defineScreen`, `defineFixture` and the new meta fields;
  - `templates/lib/scan-refs.mjs`: reads the flow model;
  - `library_service.py`: the `flow_index` hook.
- **genesis/domain:** EntityKinds `test_screen`, `test_state`, `test_transition`; LifecycleStates `accepted`,
  `verified`, `stale`, `broken`, `deprecated`; `GRAPH_TRANSITIONS`, `GRAPH_PLANNABLE`,
  `build_graph_lifecycle_service`.
- **genesis/db/migrations:** `m0031_test_flow.py` (DB v31).
- **Parser:** `url_stub` on the Record Type, Site and Control Panel allowlists.

### 8.13 Notes for 57-06..57-11

- **57-06 (HTTP):**
  - Every read calls `FlowIndexService.ensure_current(app)` first, `FlowIndexUnavailable` → a 409/503 with the stored
    `error_text`. Serve `store.screens / transitions / bindings / fixtures / issues / evidence / index_state`.
  - Add `ContractField.default` to the web types and fixtures (n2).
  - Call `store.revalidate(app)` after a retire or restore (m4).
  - Expose `capture_id`, `target_screen_json` and `regression_marked` with their web types.
- **57-07 (capture):**
  - Write screens and fixtures with `kb/flow_model.screen_file_text` / `fixture_file_text`, and the case and action
    flow fields as literals.
  - After apply, call `store.set_provenance(...)` and pass `capture_id` in `TestLibraryStore.create(fields)`.
  - Record arrivals and record-view tabs with `record_arrival(..., source='capture', data_key=<record>,
    view_tabs=…)` or `record_view_tabs`.
  - Resolve a recorded record view's record type by matching its tabs against `all_view_stub_sets`. The key is the KB
    UUID, else `local:<slug>`.
  - Bring the workspace tsconfig current before the first `screens/` file, or tsc will not cover it.
  - The existing KB has the stubs only after a full sync (§8.9).
- **57-08 (planner/generator):**
  - Plan only over `blocked_elements`-free elements in `GRAPH_PLANNABLE` lifecycles. Apply `route_floor` to every
    route: accepted ⇒ Unverified, never Passed.
  - Start every instance at `@start` = `SITE_URL` (§8.6).
  - Embed `record_type_view_stubs(conn, app, key)` as apwt's `recordType.viewStubs`, with `place`, `overlay` and
    `landmarks` from the screen row.
  - Group data instances using `contract.inputs[].default` + `binding.data` + `fixtures` + `depends_on` (D20B).
  - Report `record_arrival(source='routed', data_key=<instance key>)` and `record_replay`.
  - Add `unverified` and `stale` to `VALID_RESULT_STATUSES` and every consumer (D17, L-122).
  - Add `screens/` and `fixtures/` to `LIBRARY_DIRS` if the drift check must cover them.
- **57-09 (Test Design):** `kb_test_cases.target_screen_json` exists (NULL); write it through the testdesign store, and
  add it to the case DTO and the web types.
- **57-10 (walk):** `kb_test_cases.regression_marked` exists (0); `binding.effect` decides ride-along (D9/D19); report
  `source='walk'`.
- **57-11 (Flow map):** issues carry `element_kind` / `element_key` as above; lifecycles are on the rows; the evidence
  carries arrivals, `last_failure` and provenance.
- **57-13 (release):** the `KB_FORMAT_VERSION` bump decision and the 4 workflow pins (§8.9); one CI-image run
  (L-112). Add to the backlog: `test_server_readiness_probe` needs a stub or a timeout.

## Context manifest

```toml
areas    = ["browser-testing", "db", "parser", "kb-sync"]
adrs     = ["ADR-030", "ADR-037", "ADR-050", "ADR-074", "ADR-079", "ADR-081", "ADR-082"]
lessons  = ["L-039", "L-081", "L-091", "L-095", "L-099", "L-101", "L-102", "L-103", "L-109", "L-125"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/adr-drafts.md", "genesis-workflows/skills/genesis-test-authoring/SKILL.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/kb/testexec_store.py", "genesis/genesis/kb/**", "genesis/genesis/db/migrations/**", "genesis/packages/genesis-appian-parser/genesis_appian_parser/**"]
upstream = ["57-02", "57-04"]
```
