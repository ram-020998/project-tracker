# 57-05 — The flow model: workspace contracts, the index (m0031), lifecycle, validation, parser stubs

> **Status:** SPEC-DRAFTED 2026-12-02; 57-02 verdict folded in 2026-12-02 (D30: record-type reference, view-stub set, ambiguity check). Repo: genesis (`genesis/testexec/**` incl. the workspace `lib/` templates,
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

*(genesis-dev fills: commits, final contract names, table DDL, the reader command, decisions, lesson candidates,
code-map changes, notes for 57-06..57-11.)*

## Context manifest

```toml
areas    = ["browser-testing", "db", "parser", "kb-sync"]
adrs     = ["ADR-030", "ADR-037", "ADR-050", "ADR-074", "ADR-079", "ADR-081", "ADR-082"]
lessons  = ["L-039", "L-081", "L-091", "L-095", "L-099", "L-101", "L-102", "L-103", "L-109", "L-125"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/adr-drafts.md", "genesis-workflows/skills/genesis-test-authoring/SKILL.md"]
code     = ["genesis/genesis/testexec/**", "genesis/genesis/kb/testexec_store.py", "genesis/genesis/kb/**", "genesis/genesis/db/migrations/**", "genesis/packages/genesis-appian-parser/genesis_appian_parser/**"]
upstream = ["57-02", "57-04"]
```
