# Review 61-02 — base 411a0096, range 411a0096..9cd3c38d (genesis-review, 2026-12-31)

What this change does: it fixes the Phase 61 contract as code with no behaviour. New pydantic models
(`genesis/copilot/wire.py`; chat additions in `genesis/chat/wire.py`), six typed `501 not_built` stubs, the
permission answer's `scope` (only `"once"` resolves), four null audit fields on `GET /chat/actions`, TS types and
clients, golden fixtures parsed by both sides, and one piece of logic, `PageDescription.trimmed()`.

Commits reviewed: `d12fecb3` (source, tests, fixtures) and `9cd3c38d` (web/static). Both resolve on master. The
test-speed commits `3dc65077`, `1afea9d3` and `411a0096` sit below the range and were not reviewed.

## Gates (run by the reviewer)

| Gate | Result |
|---|---|
| `.venv/bin/ruff check genesis` | All checks passed |
| app `pytest -q -p no:warnings` (full) | **3620 passed, 5 skipped** (752 s) |
| `pytest -n0 tests/test_copilot_wire.py tests/test_chat_wire.py` | 213 passed |
| `packages/kiro-agent-sdk` pytest | 454 passed (the package is untouched) |
| web `npm run typecheck` | clean |
| web `npm run lint` | 0 errors, 20 warnings (pre-existing, none in touched files) |
| web `npm test` (full) | **150 files, 2271 passed**. No timeouts on this run. |
| stale bundle: `vite build --outDir /tmp/61-02-static` then `diff -r … web/static` | IDENTICAL |

## Checklist

ADRs:
- [OK] ADR-028 / L-010: every new route is under `/api`. The clients use the central `api` client with no `/api`
  literal (`web/src/lib/api/copilot.ts`, `data-model.ts`). `phase61-contract.test.ts` asserts the pathname is
  `/api…`, and `ActionSummary._route_path` refuses an `/api/` template.
- [OK] ADR-031 / ADR-033: nothing executes. `run` and `preview` are 501 stubs, and `scope:"chat"` is always refused
  (`api/chat.py:200-201`), so the grant cannot widen trust before 61-15. The ADR-102 amendment is the umbrella's
  concern, not this sub-spec's.
- [OK] ADR-037: the fixtures hold KB names and UUIDs only, no SAIL (`data-model/view-ready.json`).
- [OK] ADR-100: the change to the frame is additive. `PermissionRequestFrame.action` defaults to null
  (`chat/wire.py:961`). The web key table and guard carry it, and the bundle was rebuilt so the shipped guard
  accepts it.
- [OK] ADR-026 / ADR-012 / ADR-023: no new process, bind or workflow import; the routes are FastAPI handlers.
- [OK] ADR-080: no internal dependency added.
- [N/A] ADR-001, 002, 004, 005, 010, 011, 019, 020, 021, 027, 029, 030, 032, 034, 035, 041, 042, 043, 045, 046, 047,
  049, 050, 051, 053, 055, 059–063, 065, 068, 069, 071, 073–076, 077, 081–099, 101: no graph, agent node, MCP
  injection, registry, credit, UI control, schedule, stage, story, test-execution or nav code is touched. The web
  change is types, clients and fixtures only, with no components (ADR-027/055/093/097 have nothing to apply to).

Lessons:
- [OK] L-011: Python validates every fixture as `dump(parse(file)) == file`
  (`test_every_data_model_fixture_is_its_model_exactly`, `test_every_copilot_fixture_is_its_model_exactly`). TS runs
  key-table guards that tsc checks both ways. Removed, renamed and extra keys fail on both sides
  (`test_a_renamed_or_extra_key_fails…`, "a removed, renamed or extra key fails the guard"). One stub lags; see m2.
- [OK] L-083: the values are real. I checked them by a read-only `immutable=1` query of `~/.genesis/genesis.db`:
  `AS_GSS_Evaluation` has `{urn:com:appian:types:AS:GSS}AS_GSS_Evaluation`, `AS_GSS_Evaluation_SYNCEDRECORD` has
  `e6bc8561-…`, and `_RECORD` has `4db4a62e-…`, all matching `view-ready.json:19-21`. The route template
  `/schedules/{schedule_id}` matches the OpenAPI form of `schedule_routes.py:345`. The page patterns match
  `router.tsx` (`schedules/:id/edit`, `settings/:tab`, `applications/:appUuid/stories/:storyId`).
- [OK] L-129: a grep of the new fixtures for emails, tokens, passwords and personal names finds only key names
  (`appian-dev/LCP_API_KEY` as a prefill key, `secret: true` field metadata). There is no chat text; the notes are
  synthetic page facts.
- [OK] L-096: `test_every_new_route_answers_not_built_from_its_own_handler` walks `_IncludedRouter` and asserts the
  first FULL match is the stub's own handler. The 501 detail names the route and sub-spec, which only that handler
  writes.
- [OK] L-109: the spec is the one home and `copilot/wire.py` the one backend reader. The chat-side shapes are
  re-exported, not copied. `copilot/contract.json` is written from the backend lists and compared by the web.
  Decision 4 (audit fields on `types/config.ts` `CopilotAction`, the existing home of `GET /chat/actions`) follows
  L-109 better than the spec's "chat.ts".
- [OK] L-122: the value sets and error codes are compared both ways: `test_every_value_set_of_a_model_is_a_named_set`
  on both modules, and `contract.json` against `COPILOT_VALUE_SETS`/`COPILOT_ERROR_CODES`/`COPILOT_LIMITS`. The chat
  sets `CardTier`, `PermissionScope` and `AuditScope` are in the chat `contract.json`.
- [OK] L-128: `ActionRunBody` documents the one-segment check for 61-14. It has no behaviour now, and
  `bad_path_param` is in the code table.
- [OK] L-021: `ACTION_RESULT_BODY_MAX = 64 KB` and `truncated` are in the contract; the enforcement is 61-14's.
- [OK] L-081: old clients still work. A body without `scope` reads `"once"` (`api/chat.py:60`). `SendBody` without
  `page`, an old frame without `action`, and stored rows without `meta.page` round-trip unchanged
  (`test_an_old_send_body_and_an_old_frame_still_parse`,
  `test_stored_rows_without_the_new_keys_read_as_null_and_are_written_back_as_read`).
- [OK] L-030 / L-089: `web/**` is touched, so the frontend job runs. The bundle commit was checked after the build
  settled: `git show --stat 9cd3c38d` lists 86 static files, and a fresh build is identical.
- [OK] L-131: decision 10 is correct. `CHAT_FRAME_KEYS` is a runtime constant, so without the rebuild the old bundle
  would drop a frame that carries `action`. One safety claim is not true by its mechanism; see m1.
- [N/A] L-001, 003, 004, 007, 016–019, 024, 025, 027, 031, 039, 041, 042, 044–048, 051, 056, 057, 058, 061, 068,
  069, 073, 086, 087, 088, 092, 093, 098, 099–101, 104, 105, 107, 112–119, 125, 130, 132–136, 139, 141–144: no
  ACP, SSE, secret write, release, pin, finalizer, shell guard, DB, process or UI-behaviour code is touched. L-111 and
  L-112 apply at the release, not here.

## Judging the author's decisions

1. **Error body `{detail, code}`: correct.** `api/chat.py` `_chat_error` → `chat/wire.py:1128-1132` really returns
   `{detail, code}`, and the 60-04 stubs did the same. The spec text `{error: {code, message}}` (§1, §7) is wrong
   about the code it cites. Following the real shape keeps one error body (L-109). No later 61-xx spec quotes the
   wrong shape (grep). Record it in the As built.
2. **No snapshot field: correct.** `SessionSnapshot`/`TurnState`/`PartialReply` (`chat/wire.py:513-575`) have no
   pending-permission row. Pending cards are only the `perm` frame (`turns.py:567-572`) and the `chat_permissions`
   audit. Inventing a row is 61-15's design call. Record in the As built that §5.1's "snapshot row" does not exist,
   so a viewer who reloads during a pending card still sees no card (pre-existing, Phase 13/60).
3. **`scope:"chat"` always 400: correct** for the stub stage, and it fails closed. Order: `_require` comes first
   (404 `session_not_found`), then the scope check, both tested (`test_the_permission_answer_scope`).
4. **Audit fields on `CopilotAction` (types/config.ts): correct.** See L-109 above.
5. **No web run/preview methods: correct.** The test holds the split: `SERVER_ONLY` plus `ROUTES` must equal
   `contract.routes`.
6. **Extra validators: acceptable, with one too strict for the spec.** Most encode the spec's own sentences (secret ⇒
   no prefill, grant only on edit, `ok` iff 2xx, tool iff dedicated). Two narrow it, and the As built must list them
   for 61-05..61-07: (a) `failed ⇒ error` (§2.1 says only "failed only"; see m3); (b) a non-ready view has no
   relationships, other types or groups (§2.1 says this of `tables` only).
7. **PageDescription bounds and drop order: acceptable.** The spec fixes only the 4 KB budget, the counts and
   "never refuse for size". The extra caps only trim, never refuse. I verified that the loop terminates: after
   ids, filters and rows are gone, `page_id` and `tab` are at most 200 characters, which is at most 1,200 bytes each
   even with `\uXXXX` escapes, so the `break` branch is unreachable as commented. The tests cover the budget, the
   order, text cuts, multi-byte paths, idempotent `truncated`, and that the input is not mutated. One nit: n1.
8. **Names: acceptable.** `Param.json_schema` with the alias `schema` is serialized by alias (pydantic 2.13.4;
   `test_a_param_carries_its_schema_under_the_spec_key`). FastAPI response models also emit by alias. TS `PageRef` vs
   Python `Ref` is mapped in the key tables.
9. **Fixture values: OK** (L-083 above).
10. **Rebuild: correct and required** (L-131 above).

## Findings

### Blockers
None.

### Majors
None.

### Minors
- m1 **`CopilotCard` "in-app path" check lets `/\host` through** (`genesis/copilot/wire.py:425-427`). What: the
  check refuses only hrefs that do not start with `/`, or start with `//` or `/api/`. Problem:
  `CopilotCard(kind='open', …, href='/\\evil.example')` is accepted (probed). Browsers parse `\` as `/` in
  special-scheme URLs, so this href navigates off-site. The validator claims a safety property its mechanism does
  not give (L-131). Fix: also refuse any `\` in `href` (and control characters), with one test row in
  `test_the_catalog_and_card_rules`. If skipped: the guard 61-17 relies on to keep a card in-app has a known bypass,
  although today the server resolves hrefs from the program-owned registry.
- m2 **A `/chat/actions` MSW stub no longer matches the real row** (`web/src/features/settings/copilot-settings.test.tsx:27-35`).
  What: the stub rows lack `action_id`, `tier`, `scope` and `outcome_status`, which the backend now always sends
  (`chat/store.py` `_row`). Problem: L-011 / coding-standards §4 say a stub must mirror the real contract. The
  Settings audit table is tested against a shape the server no longer sends, so 61-22's audit columns would start
  from a stub that hides them. Fix: add the four nulls to both stub rows (or serve `copilot/audit-rows.json`).
  `settings-pages.test.tsx:269` was already off-shape before this change and is out of scope.
- m3 **`DataModelStatus` requires an error on every failed status, stricter than §2.1** (`genesis/copilot/wire.py:132-133`).
  What: `(error is not None) != (state == "failed")` raises. Problem: a failed build with no recorded message
  (`state="failed", error=None`) fails `response_model=DataModelView` validation. Once 61-07 returns a model, that
  becomes a 500 instead of the "failed" view. The spec says only that `error` is set on failed alone. Fix: either
  keep the rule and state it in the As built as a requirement on 61-06/61-07 (a failed state always stores a
  one-line error), or relax it to `error is not None ⇒ failed`. The same As-built line should list the second
  narrowing (decision 6b).

### Nits
- n1 **Cutting id/filter keys can merge two keys** (`genesis/chat/wire.py:354-355`). Two distinct keys over 200
  characters that share a 199-character prefix become one, and one value is dropped silently (probed: 2 ids → 1).
  `truncated` is set, so the result stays honest. A fix would cut only values, or skip a key whose cut form is
  already present.
- n2 **`GET /chat/actions` has no `response_model`** (`genesis/api/chat.py:146-150`). `CopilotActionRow` exists and
  `test_the_audit_rows_carry_the_new_fields_as_null` checks the row, but the route does not declare it. Adding
  `response_model=list[wire.CopilotActionRow]` would make the reader the contract's model (L-109) and publish it in
  OpenAPI for 61-10.
- n3 `pages.json` lists `home` at `/`, which the router only redirects to `/applications` (`router.tsx:91`). It is
  harmless as a shape, but 61-16 should not copy it as a real page.

## For the As built (spec §8: shapes changed during the build)
The error body is `{detail, code}`, not `{error:{code,message}}`. There is no snapshot pending-permission row;
`action` is on the frame only. `scope:"chat"` is always 400 until 61-15. The audit fields are typed in
`types/config.ts` `CopilotAction`. The extra validators narrow the spec (failed ⇒ error, non-ready ⇒ no
relationships, other types or groups, `Table.id` identity, `Column.source` names a field, and the others in decision
6). The page caps beyond the spec and the drop order are recorded. `Param.json_schema` is aliased to `schema`. The TS
names are `PageRef`, `DataModelTable` and `DataModelGroup`. Record the build base `b58bf7a4`.

## Not checked
- The real browser: no UI renders these shapes yet, so there is nothing to see.
- `npm test` on the CI image (L-112). The local full run was green with no timeouts, but the author saw 3 timeouts
  under load in untouched files.

## Verdict: SHIP
No blockers or majors, and every gate is green. m1–m3 are small and should be fixed with 61-07, 61-17 or 61-22, or
before the release, and m3 must be decided in the As built either way.

---

# Round 2 — range 9cd3c38d..b7b126ad (genesis-review, 2026-12-31)

One commit, `b7b126ad`, on master (HEAD = `b7b126ad2f97`, clean tree). It touches 6 files, +51/−15:
`genesis/api/chat.py`, `genesis/chat/wire.py`, `genesis/copilot/wire.py`, `tests/test_copilot_wire.py`,
`web/src/features/settings/copilot-settings.test.tsx` and `web/src/test/fixtures/copilot/pages.json`.

## Gates (run by the reviewer at b7b126ad)

| Gate | Result |
|---|---|
| `.venv/bin/ruff check genesis tests/test_copilot_wire.py` | All checks passed |
| app `pytest -q -p no:warnings` (full) | **3638 passed, 5 skipped** (649 s) |
| web `npm run typecheck` | clean |
| `eslint src/features/settings/copilot-settings.test.tsx` | clean |
| `vitest run` copilot-settings + phase61-contract + phase60-contract | 3 files, 125 passed |
| stale bundle: `vite build --outDir /tmp/61-02-r2-static` then `diff -r … web/static` | IDENTICAL |

The full pytest count is 18 higher than round 1 (3620), and the commit adds only 4 test cases. I did not trace the
other 14. The tree was clean, and nothing failed or was skipped beyond the usual 5.

## The fixes

- **m1 — fixed.** `CopilotCard` now refuses any `\` and any C0 control character or DEL in `href`
  (`copilot/wire.py:426-429`). The test rows cover `/\evil.example`, an embedded newline and `/api/runs`
  (`test_the_catalog_and_card_rules`). My probe: `/\x`, `/a\tb` and `/a\x7f` are refused; `/`, `/runs`,
  `/ok/path?x=1#y` and `/%5Cevil` are accepted. That is correct, because a percent-encoded backslash stays in the path
  and is not read as an authority. The validator's claim now holds by its mechanism (L-131).
- **m2 — fixed.** Both MSW rows carry `action_id`, `tier`, `scope` and `outcome_status` as null, and
  `satisfies CopilotAction[]` makes tsc refuse a row that lacks any of them. All four are required `… | null` keys in
  `types/config.ts:238-241`. That satisfies L-011 for this stub.
- **m3 — fixed (relaxed).** The rule now reads `error is not None ⇒ state == "failed"` (`copilot/wire.py:132-133`).
  `test_a_failed_error_is_one_line_and_may_be_absent` checks that a failed view with `error=None` parses, and the
  one-line rule still holds. The As built must still list the other narrowing (decision 6b: a non-ready view has no
  relationships, other types or groups) for 61-05..61-07.
- **n1 — fixed.** `entries()` keeps the first value when two keys cut to the same text and sets `cut`
  (`chat/wire.py:354-368`). `nonlocal cut` binds to the `trimmed()` local (`cut = self.truncated`, line 330). The test
  `test_two_keys_that_cut_to_one_keep_the_first_value` covers it.
- **n2 — fixed.** `GET /chat/actions` declares `response_model=list[wire.CopilotActionRow]`, and
  `test_the_openapi_carries_the_typed_stubs` checks the `items.$ref`. Response validation turns a bad row into a 500,
  so I checked it against real data. Every `copilot_actions` column the model requires is `NOT NULL` in
  `m0006_copilot_actions`. All 4 rows in `~/.genesis/genesis.db` (read with `immutable=1`, outcomes `allowed` and
  `stale`) pass through `CopilotActionStore._row` → `CopilotActionRow.model_validate` with `dump == row`. `outcome` is
  `Optional[str]`, not a literal set, so the legacy value `stale` is still accepted.
- **n3 — fixed.** `pages.json` lists `applications` at `/applications`. No test or fixture depended on the `home`
  page id: `card-fill.json` and the `application.data-model` assertion still resolve, and the remaining `"home"`
  literals in `test_copilot_wire.py` are card rows that do not check the catalog.

## Checklist delta
The round-1 checklist answers stand. The change touches L-011 (m2, OK), L-131 (m1, OK), L-109 (n2: the route now
reads through the contract's model, OK) and L-030/L-089. For L-030/L-089, only a test file and a fixture under `web/**`
changed, so the frontend job still runs, and a fresh build equals the committed `web/static`. No new ADR applies.

## Findings
None new. No blocker, major, minor or nit remains open from round 1.

## Not checked
- The full web `npm test` on this commit. Only the three files above ran. The commit changes one test file and one
  fixture that only Python reads (`grep` finds no web reader of `pages.json`), so no other web suite reads what changed.
- `npm test` on the CI image (L-112), as in round 1.

## Verdict: SHIP
