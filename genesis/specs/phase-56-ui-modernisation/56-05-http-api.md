# 56-05 — HTTP API: system items, built-in apwt, HTML preview, application signals, Home range, memory paging

> **Status:** BUILT 2026-11-26 (genesis `bba95926`, `c63a6ae7`, `00147344`; review SHIP). SPEC-DRAFTED 2026-11-25; 56-02 verdict folded in 2026-11-26 (D16, D19, D25). Repo: genesis (`genesis/api/`, `genesis/dist/`, `genesis/agents/`,
> `web/src/types`, `web/src/lib/api`). Parent: `specs/phase-56-ui-modernisation.md`. Built by **genesis-dev** first in
> the build, before 56-03 and 56-04. It owns the contract table, the web types and the golden fixtures for the phase.
> Every change is **additive** apart from the new 409s. No migration (F6).

## 1. System items (D5, ADR-091 draft)

- **One definition in code:** `genesis/dist/system_items.py` (new), with `system_workflow_ids() -> frozenset[str]`
  built from the sources that already exist, not a hand-copied list (L-109):
  - the `workflow_id` of every system schedule (`DEFAULT_JOBS` / `DEFAULT_MEMORY_JOBS`, wired in `api/app.py:~316`)
  - `agent-prompt`
  - every workflow in the stage binding registry (L-062)
  - every workflow a Workbench lane launches
  
  The dev lists each source with file:line in As built. A test fails if a system schedule's workflow is missing.
- **Fields:**
  - `GET /catalog` items and the installed list gain `system: bool` (`api/catalog_routes.py:38-45`).
  - Custom agents gain `source: "custom" | "library"` (`api/custom_agents.py`, `agents/store.py`). Every stored row is
    `custom` (F6).
  - Skills keep `source`.
  - MCP/CLI keep `tier` / `source`, and CLIs add tier `built-in` (§2).
- **409 refusals** use the house error shape plus `code: "system_item"` and a message naming the item:

| Route | Refused when |
|---|---|
| `DELETE /library/{id}` (`catalog_routes.py:94` → `dist/install.py:92`) | `id` ∈ `system_workflow_ids()` |
| `DELETE /skills/{id}` (`api/skills.py:187`) | the skill's `source == "library"` |
| `DELETE /config/mcp-servers/{name}` (`config_routes.py:133`) | no custom entry by that name and a curated one exists (today a 200 no-op). Deleting a custom override of a curated name stays allowed and reverts to curated, as today |
| `DELETE /config/clis/{name}` (`:182`) | the same rule, plus `apwt` always |
| `DELETE /custom-agents/{id}` | `source == "library"` |

- Any other route that removes these items is refused the same way (L-094; the dev lists them all). Examples:
  bulk uninstall, a ⌘K action, a chat copilot tool. ADR-033 already gives chat no config tools; confirm it.
- An install or update of a system workflow still works. Only removal is refused.

## 2. apwt as a built-in CLI (D6)

- The response that feeds `useCliResources()` (the `cli-cards` list, `web/src/features/settings/hooks.ts:364-390`)
  gains one synthesized card, built in genesis and never written to `cli-registry.json` or the custom store:
  - `name: "apwt"`, `title: "Playwright Appian"`, `tier: "built-in"`
  - `version` from `VENDORED_APWT_VERSION` (`testexec/vendor.py`)
  - `available` from `testexec/runtime.py`
- Creating a custom CLI named `apwt` is refused with 409 (`code: "name_reserved"`).
- `GET /config/testing/runtime` (`api/testing.py:115`) is unchanged. The detail panel reads it.

## 3. HTML preview typing (D7)

`api/_shared.py:12-37`: `_PREVIEW_KIND` gains `.html` and `.htm` → `"html"`, and `_media_type` → `text/html;
charset=utf-8`. The artifact route (`api/run_routes.py:340-355`) still returns JSON, with the content in `content` and
`truncated` as today. Any route that serves the raw file for "open in new tab" keeps the 54-10 protection
(`Content-Security-Policy: script-src 'none'`, `X-Content-Type-Options: nosniff`) or gains it now; list each route in
As built.

## 4. Application signals (D12)

- `GET /applications` (`api/applications.py`) items gain `open_features: int`, `stories_in_progress: int`,
  `regression: {status, at} | null` and `last_activity_at: str | null`. `regression` is the app's **newest regression
  execution**, filtered by kind (not the newest execution of any kind: 56-02's review found an adhoc pass shown as the
  regression). Its `status` is one of `passed`, `failed`, `error`, `blocked` or `running`, and the card shows all of them
  (D16).
- These are computed in **one query or a fixed small number**, not one per application. Test this with 10 apps by
  counting queries.
- The dev defines each count from existing columns and records the definition. A starting point:
  - open features = features not archived whose stages are not all completed
  - stories in progress = stories on a board lane other than Backlog and Done
  - last activity = the latest of feature activity, a run for the app and a sync
  
  The mockup's numbers ("5 open features", "11 stories in progress") were raw counts, not a definition. The definition
  recorded here wins, and the dev states the numbers it gives for the real app.
- `GET /applications/{uuid}` returns the same fields (L-039). The Application page header (D19: Objects, Open
  features, Stories in progress, Last sync) reads them.

## 4b. Home range (D25)

`GET /home` (`genesis/api/home.py`, `build_home`) takes an optional `days` = `1`, `7`, `30` or `all` (any other value
answers 422):
- The 4 KPIs (`total_runs`, `success_rate`, `avg_duration_ms`, `total_credits` + `credits_provenance`) count only runs
  created in the window.
- `active` stays live, not windowed.
- `trend` has hourly buckets for `1` (24), daily for `7` and `30`, and weekly for `all` (from the first run, capped at
  104 weeks, then rolled up into one oldest bucket). Each bucket is `{start, runs, succeeded, failed}`; add `start`
  beside `date` without renaming it.
- The response echoes `window: {days, since}`.
- With no `days`, the response is byte-for-byte today's (all-time KPIs, 14 daily buckets), so old callers keep working.
  Test that.
- The query count stays fixed: it filters the single `store.list` pass, with no extra per-run calls.

## 5. Memory list paging and sort (D14)

`GET /memory` (`api/memory.py`, `memory/`):
- Add `offset` (or an opaque `cursor`), `sort` (`created`, `updated`, `importance`, `text`) and `order` (`asc`,
  `desc`).
- Items carry `created_at` and `updated_at`. Add whichever is missing.
- The response carries `total`, or `has_more` with `next`.
- Defaults keep today's behaviour for old callers.
- The store opens read-only where it only reads (L-131).

## 6. Navigation footer and health (D13)

Use what exists first: the update status that `UpdateBanner` reads, Kiro sign-in from preflight or `kiro_auth`, and
environment health from the environments routes. Only if no route gives the dev environment's reachability cheaply,
add `GET /system/shell-status` → `{dev_env: {label, reachable, checked_at} | null, update: {available, latest} | null,
kiro: {signed_in}}`, cached for up to 60 s so the sidebar never triggers repeated Appian calls. Record which one was
chosen.

## 7. Contract table, types, fixtures

As built gets one table: route, change, request, response, status codes. Add `web/src/types` changes and golden fixtures
from real responses for every changed route (L-011). Prove route order for any new route (L-096).

## 8. Tests and gates

- pytest per route, covering each 409 and each allowed delete (custom MCP override, custom CLI, user skill, user
  agent, a non-system library workflow).
- The `system_workflow_ids()` coverage test.
- The query-count test for §4.
- `GET /home`: each `days` value, a 422 for a bad value, bucket edges (a run at a bucket boundary, the `all` cap), and
  the no-`days` response unchanged against a recorded fixture.
- Memory paging edges: last page, empty, sort ties.
- `cd genesis && .venv/bin/python -m pytest -q -p no:warnings` and `.venv/bin/ruff check genesis`.
- Web: `npm run lint && npm run typecheck && npm test` for the types and fixtures.

## As built

**Status:** built 2026-11-26 by genesis-dev; review **SHIP** at round 2 (`c63a6ae7`). Repo `genesis` only; no
migration (F6); every change is additive apart from the new 409s. One product question stays open for the user
(Decisions 2).

### Commits (genesis, master, local only; not pushed or tagged)

| sha | what |
|---|---|
| `bba95926` | feat(56-05): the whole API change, its tests, the web types, client calls and golden fixtures, and the rebuilt `web/static` (one commit: source and bundle together) |
| `c63a6ae7` | fix(56-05): review round 1 — shell-status reads the local update tags only (M1), docstring (n1), blank line (n2) |
| `00147344` | test(56-05): review round 2 n4 — the shell-status test asserts the fetch flag after the requests (test only) |

Base revision `94ed1174`. The bundle was proven current after the commit: a fresh `npm run build`, then a separate
`git status --short --untracked-files=all` → empty (L-089); the reviewer's own build into `/tmp` was identical.

### Contract table

All routes under `/api` (ADR-028). "409 refusal" = `{detail, code}` at the top level (`api/_shared.refusal`), the
house shape of 51-10's `_refused`; `detail` names the item.

| Route | Change | Request | Response | Status codes |
|---|---|---|---|---|
| `GET /catalog` | items gain `system: bool` | — | `CatalogEntry[]` + `system` | 200 |
| `GET /catalog/available` | items gain `system: bool` | — | `AvailableEntry[]` + `system` | 200, 400, 502 (unchanged) |
| `DELETE /library/{id}` | refused for a system workflow | — | `{ok, removed}` | 200; **409 `system_item`** |
| `DELETE /skills/{id}` | refused when `source == "library"` (read from the source marker, without parsing the manifest, so a malformed skill stays removable). **Narrowed by 56-04 §0 (D27, D33):** refused only while an installed workflow declares the skill in `workflow.yaml` `skills`, or while an installed workflow has no `skills` key; the `detail` names those workflows | — | `{ok}` | 200, 404, 400; **409 `system_item`** |
| `GET /skills`, `POST /skills` (**56-04 §0**) | items gain `system: bool`, `required_by: [workflow ids]`, `protected_reason: "declared" \| "unknown_workflows" \| null`, `unknown_workflows: [workflow ids]` (fixtures `skills/skills.json`, `skills/skills-protected.json`, `skills/skill-system-item.json`) | — | `SkillInfo[]` / `SkillInfo` | unchanged |
| `GET /skills/{id}` (**56-06 §0**, D36) | `manifest` gains the same four protection fields, from the same `system_skill_requirements()` reader as the list (fixture `skills/skill-detail.json`) | — | `SkillDetail` (`manifest: SkillProtection & {…}`) | 200, 404, 400 (unchanged) |
| `DELETE /skills/{id}`, `POST /skills {replace: true}` (**56-12 §1, §3**; D43) | protection keys on the declared id **whatever the source** (a declared local copy is refused too); a library skill also while an unknown workflow is installed. A replace of an existing protected id is refused under `library_lock` with the delete's 409. The detail leads "'<id>' can't be deleted or replaced." and names declaring system workflows as "Genesis needs this for <ids> (a system workflow / system workflows)" without uninstall advice; other declaring workflows "…; uninstall it/them first" (fixtures `skills/skill-replace-refused.json`, `skills/skill-system-item.json`, `skills/skill-needed-by-system.json`) | — | `{ok}` / `SkillInfo` | **409 `system_item`** |
| `GET /skills`, `GET /skills/{id}`, `POST /skills` (**56-12 §2, §3**; D44) | items and `manifest` gain `required_by_system: [workflow ids]` (the part of `required_by` on `system_workflow_ids()`) and `library_differs: bool` (the library at its latest ref has the id and the installed copy's files differ by git blob id). The library side is cached 60 s and waited for at most 5 s; no token, a failure or a timeout gives `false` | — | `SkillInfo` / `SkillDetail` | unchanged |
| `POST /skills/{id}/restore-library` (**56-12 §2**; D44) | overwrites the installed copy with the library's version at the latest ref through `SkillInstaller.update` (the Update path); allowed while protected (fixtures `skills/skill-restore.json`, `skills/skill-same-as-library.json`) | — | `SkillInfo` (`source: "library"`, `library_differs: false`) | 200; 404 (not installed, or not in the library); **409 `same_as_library`**; 400 (no library configured), 502 |
| `DELETE /config/mcp-servers/{name}` | refused when the name is curated and has no custom entry. A custom override of a curated name still deletes and reverts to curated; an unknown name is still a 200 no-op | — | `{ok}` | 200; **409 `system_item`** |
| `DELETE /config/clis/{name}` | the same rule, plus `apwt` always | — | `{ok}` | 200; **409 `system_item`** |
| `POST /config/clis`, `PUT /config/clis/{name}` | the name `apwt` is reserved (PUT upserts, so it is guarded too) | `{name, spec}` / `{spec}` | `{name, spec}` | 200, 400; **409 `name_reserved`** |
| `GET /config/cli-cards` | one synthesized card appended: `{name: "apwt", binary: "apwt", title: "Playwright Appian", tier: "built-in", version, note, install_hint, available, status}`; a stale custom `apwt` card is dropped so the name shows once | — | `CliCard[]` (`title`/`tier`/`version` only on apwt) | 200 |
| `GET /custom-agents`, `GET/POST/PUT /custom-agents/{id}` | every agent gains `source: "custom" \| "library"` (always `custom` today) | — | `CustomAgent` + `source` | unchanged |
| `DELETE /custom-agents/{id}` | refused for `source == "library"` | — | — | 204, 404, 409 `{detail, used_by}` (unchanged); **409 `system_item`** |
| `GET /runs/{id}/artifacts/{name}`, `GET /chat/sessions/{sid}/outputs/{name}`, `GET /runs/{id}/artifacts`, `GET /runs/{id}/documents`, `GET /chat/sessions/{sid}/outputs` | `.html`/`.htm` → `preview_kind: "html"`, `media_type: "text/html; charset=utf-8"`; content stays JSON with `content` + `truncated` (256 KB preview cap) | `mode` | unchanged shape | unchanged |
| `GET /runs/{id}/artifacts/{name}/download`, `GET /chat/sessions/{sid}/outputs/{name}/download` | raw file, now with `Content-Security-Policy: script-src 'none'; object-src 'none'` and `X-Content-Type-Options: nosniff` for every file type (still `attachment`) | — | the file | unchanged |
| `GET /applications` | items gain `open_features`, `stories_in_progress`, `regression: {status, at} \| null`, `last_activity_at` | — | `TrackedApplication[]` | 200 |
| `GET /applications/{uuid}` | `application` gains the same four fields (L-039) | — | `ApplicationDetail` | 200, 404 |
| `GET /home` | optional `days` | `?days=1\|7\|30\|all` | no `days`: today's response byte for byte. With `days`: windowed KPIs, `trend[]` buckets gain `start`, top-level `window: {days, since}` | 200; **422** for any other `days` |
| `GET /memory` | `offset` (≥ 0, wins over `page`), `sort` (`created\|updated\|importance\|text`), `order` (`asc\|desc`, default `desc`); the response gains `offset` and `has_more` (it already had `total`, `page`, `page_size`; items already had `created_at`/`updated_at`). No `sort` = today's order | query | `MemoryList` | 200; **422** for a bad `sort`/`order`/negative `offset` |
| `GET /memory/review` | unchanged shape; reads through the read-only store | — | — | 200 |
| `GET /system/shell-status` (**new**) | the navigation's health dot and footer (§6) | — | `{dev_env: {label, reachable, checked_at} \| null, update: {available, latest} \| null, kiro: {signed_in, email}}`, cached 60 s | 200 |

Web types (`web/src/types`): `CatalogEntry.system`, `SystemItemRefusal` (`catalog.ts`); `CliCard.title/tier/version`
(`config.ts`); `CustomAgent.source` (`customAgents.ts`); `ApplicationSignals`, `RegressionSignal(Status)`,
`TrackedApplication extends ApplicationSignals`, `ApplicationDetail.application & ApplicationSignals`
(`applications.ts`); `TrendBucket.start?`, `HomeDays`, `HomeWindow`, `HomeData.window?` (`home.ts`);
`MemoryFilters.offset/sort/order`, `MemorySort`, `MemoryList.offset/has_more` (`memory.ts`); `ShellStatus`
(`system.ts`); `PreviewKind` + `"html"` (`artifact.ts`). Client (`web/src/lib/api`): `homeApi.get(days?)`,
`systemApi.shellStatus()`; `memoryApi.list` already passes every filter. `useHome` now calls `homeApi.get()` explicitly
(passing `homeApi.get` as `queryFn` would have sent TanStack's query context as `days`).

Golden fixtures (recorded from real responses by `tests/test_phase56_api.py`, checked by
`web/src/test/fixtures/phase56-contract.test.ts` through the real client functions with `Exact<T>` key lists):
`catalog/catalog.json`, `catalog/system-item.json`, `settings/cli-cards.json`, `settings/name-reserved.json`,
`applications/applications.json`, `applications/application.json`, `home/home.json`, `home/home-7.json`,
`memory/memory-list.json`, `system/shell-status.json`, `runs/artifact-html.json`; `agents/agent-list.json` re-recorded
by `test_schedules_api.py` with only the `source` key added (timestamps restored, L-011 Phase 54).

Route order (L-096): the only new route is the static `GET /system/shell-status`; no `/system/{param}` route exists.
`test_shell_status_degrades_and_is_not_shadowed` walks `original_router` (FastAPI 0.139+) and proves the first GET
route matching the path is `shell_status`; the response keys prove the handler answered.

### §1 System items — the one list and its sources

`genesis/dist/system_items.py:42` `system_workflow_ids()` (cached; lazy imports, since the sources live above `dist`):

| Source | file:line | Workflows |
|---|---|---|
| System schedules (`workflow_id` now on each default that starts a run; `ensure_defaults` ignores the key; seeded by `api/app.py:316`) | `runtime/sync_jobs.py:54` (`ApplicationSyncService.WORKFLOW_ID`, `services/application_sync.py:28`), `sync_jobs.py:67` (`SYNC_DOCUMENTS_WORKFLOW`, `:46`), `runtime/memory_jobs.py:33,39` | `sync-application`, `sync-documents`, `memory-consolidation`, `memory-maintenance` (`kb-hub-pull` starts no run) |
| Agent prompt | `runtime/schedule_targets.py:33` | `agent-prompt` |
| Stage binding registry (L-062) | `chat/stage_finalizer.py:249` `_BINDINGS`, read through `bound_workflow_ids()` (`:265`) | `ux-design-analysis`, `technical-design-analysis`, `feature-breakdown-analysis`, `test-design-analysis` |
| Workbench lanes | `chat/story_design_finalizer.py:36`, `chat/story_implementation_finalizer.py:44`, `testexec/verification.py:39` | `story-design-analysis`, `story-implementation`, `story-verification` |
| Testing (beyond the spec's list; see Decisions) | `testexec/execution_service.py:40`, `testexec/compose.py:35`, `testexec/recording.py:47` | `test-execution`, `setup-composer`, `action-capture` |
| Application page Business Map (beyond the spec's list) | `dist/system_items.py:30` `BUSINESS_MAP_WORKFLOW`, now read by `api/applications.py` | `generate-business-map` |

The job handlers start the same value their default names (`sync_jobs.py`, `memory_jobs.py` `_WORKFLOW`), so the list
and the launch are one fact (L-109).

Removal paths (L-094), every one listed: `DELETE /library/{id}` (`catalog_routes.py:98` → `Installer.remove`, its only
caller); `DELETE /skills/{id}` (`skills.py:189`; `SkillInstaller.remove` has no caller); `DELETE
/config/mcp-servers/{name}` (`config_routes.py:163`); `DELETE /config/clis/{name}` (`:221`); `DELETE
/custom-agents/{id}` (`custom_agents.py:120`). There is no bulk uninstall route, no CLI uninstall command
(`cli/main.py`), no ⌘K delete action (`web/src` has no removal call outside the five clients) and no chat tool that
removes anything: the chat control MCP (`mcp/control_server.py`) offers only run tools, so ADR-033's "no config tools"
holds. Schedules already refuse system rows (`ScheduleForbidden`). Install and update of a system workflow still work.

### §2 apwt

The card is built in `api/config_routes.py` `_apwt_card` and appended in the route, not in
`ConfigService.cli_cards()`, so `/home`'s `integrations` (which reads `cli_cards()`) is unchanged. `available` is
`testexec/runtime.detect(settings)["ok"]`, the same report `GET /config/testing/runtime` (unchanged) returns to the
detail panel (L-109). Nothing is written to `cli-registry.json` or `cli-custom.json` (asserted).

### §3 Raw-file routes and their headers

| Route | Headers |
|---|---|
| `GET /runs/{id}/artifacts/{name}/download` (`run_routes.py:335`) | gains `READ_ONLY_HTML_HEADERS` (CSP `script-src 'none'; object-src 'none'`, `nosniff`) |
| `GET /chat/sessions/{sid}/outputs/{name}/download` (`run_routes.py:397`) | gains the same |
| Stage, story-stage, spec-CR and design HTML views (`features.py:753,1581`, `workbench.py:369,554`, `change_requests.py:107`) | already had them (54-10); untouched |

No other route serves a raw file.

### §4 Count definitions (`genesis/kb/app_signals.py`) and the real app's numbers

- **open_features** — the app's features whose five stages (`StageStore.VALID_STAGES`: spec, UX design, technical
  design, breakdown, test design) are not all `completed` in `kb_feature_stages`. A stage never started has no row and
  keeps the feature open. Features have no archived state.
- **stories_in_progress** — cards on the app's Workbench board (`kb_board_cards`) whose lane (`kb_stories.status`) is
  neither `to-do` nor `done`. A story not on the board does not count.
- **regression** — the newest (`id`) execution of kind `regression` whose status is passed, failed, error, blocked or
  running; queued and cancelled are skipped. `at` = `finished_at`, else `started_at`, else `created_at`.
- **last_activity_at** — the latest of a feature, feature-stage, story or story-stage update, a run whose
  `inputs.app_uuid` is the app, and a KB sync (`finished_at`, else `started_at`); newest text per source, the per-source
  winners compared as UTC instants.
- **Queries:** 4 for any number of applications (`QUERIES`; the test counts SELECTs for 1 and 10 apps). The existing KB
  counts in `KbStore.list_applications` are still 4 per app (unchanged, out of scope); the signals are merged in the
  route, because the genesis-kb MCP returns `list_applications` to agents.

The real app, read through a `mode=ro`/`immutable` handle on `~/.genesis/genesis.db` (the reviewer got the same):

| App | open_features | stories_in_progress | regression | last_activity_at |
|---|---|---|---|---|
| AS GSS Full Application (2 782 objects) | **3** (Multi Round Evaluations: no test design; New Test Feature: no stages; Leave Request Management: spec draft. Document Builder and Evaluation Instructions are complete) | **11** (on the board: 3 design-review, 7 code-review, 1 design; its 2 to-do cards not counted; stories off the board not counted) | **error**, 2026-11-05T05:27:11.298393+00:00 (TE-000011; the newer TE-000012 is adhoc) | 2026-11-23T19:58:54.633620+00:00 (a story update) |

The mockup's "5 open features" was the raw feature count; by the definition above it is 3. Its "11 stories in
progress" matches.

### §4b Home range

`build_home(..., days=None)`: no `days` takes the legacy path (`_legacy_trend`), pinned by
`tests/fixtures/home_no_days.json`, recorded from the base revision's code (the reviewer re-ran the base `home.py` and
got it byte for byte). With `days`: `total_runs`, `succeeded`, `failed`, `success_rate`, `avg_duration_ms`,
`tool_calls` and the credits (with provenance, ADR-032) count runs created at or after `since`; `active` and
`active_runs` stay live. Buckets: `1` = 24 hourly ending with the current UTC hour; `7`/`30` = daily ending today (UTC);
`all` = weekly (Monday 00:00 UTC) from the first run's week, at most 104, the oldest weeks rolled into bucket 0 (whose
`start` is the first run's week). `since` = the first bucket's start (`null` for `all`), so the buckets add up to
`total_runs` (L-109). Still one `store.list` pass and the three batch event aggregates.

### §5 Memory

`MemoryStore.list_memories(sort, order)`; ties break on `id` in the same direction, so offset pages never overlap.
`GET /memory` and `/memory/review` read through `MemoryStore(ReadOnlyDatabase(path))` (`mode=ro`), proven by a write
that must fail (L-131). The other memory read routes still use the read-write store (outside §5).

### §6 Navigation footer: the choice

`GET /system/shell-status` was added, because no route says whether the dev environment answers:
`/config/environments/dev/check` checks configuration only, and `?live=true` spawns the Dev MCP. The update state
(`updater.check(settings, fetch=False)`, the local tags that the update banner's `/system/update` fetches every 5 min)
and Kiro (`kiro_auth.status()`) are read from the same functions as their own routes. Reachability is one
credential-free `HEAD` to the dev environment's URL (3 s timeout; any HTTP answer, even a 401, is reachable). The
answer is cached 60 s under a lock. **Addition beyond the spec's shape:** `kiro.email`, because 56-06 shows
"Kiro · <account>".

### Changed

Backend: `dist/system_items.py` (new), `kb/app_signals.py` (new), `api/_shared.py`, `api/catalog_routes.py`,
`api/config_routes.py`, `api/skills.py`, `api/custom_agents.py`, `api/applications.py`, `api/home.py`,
`api/memory.py`, `api/run_routes.py`, `api/system.py`, `api/app.py` (passes `config` to the system routes),
`agents/store.py`, `skills/store.py` + `skills/service.py` (`source_of`), `kb/store.py` (`application_signals`),
`memory/store.py` (sort/order), `runtime/sync_jobs.py` + `runtime/memory_jobs.py` (`workflow_id`),
`chat/stage_finalizer.py` (`bound_workflow_ids`). Web: the types and clients listed above, `features/overview/hooks.ts`,
fixtures, `web/static`.

### Tests

- New `tests/test_phase56_api.py` (34 tests): the source scan (every `.start("<literal>")` and `*WORKFLOW`/`*WORKFLOW_ID`
  constant is on the list), the list's sources, each system schedule's handler starting its listed workflow; each 409
  and each allowed delete (custom MCP override and custom-only, custom CLI override and custom-only, user skill, user
  agent, a non-system library workflow); the apwt card, its live availability, `name_reserved` on POST and PUT, no
  duplicate with a stale custom entry; HTML preview + truncation + download headers; the signal definitions, every
  regression status, the 4-query count for 1 and 10 apps, list/get parity; `/home` byte-for-byte without `days`, each
  `days` value, bucket edges (a run at a bucket start, the `all` roll-up, fewer than 104 weeks, no runs), the 422s;
  memory default order, sorts and ties, offset paging to the last page and past it, empty list, bad params, the
  read-only negative control; shell-status values, the 60 s cache, `fetch=False`, degradation, route order, and
  `env_reachable` against a local 401 server and a closed port. Helpers: `tests/home_fakes.py`,
  `tests/fixtures/home_no_days.json`.
- Changed: `tests/test_skills_api.py` (a library skill delete is now 409, D5), `tests/test_chat_api.py` (html preview and
  download headers on a session output), `tests/test_config.py` (`cli-cards` now holds the apwt card).
- Web: `web/src/test/fixtures/phase56-contract.test.ts` (10 tests); `phase54-contract.test.ts` (`CustomAgent.source`).
- Gates: backend `.venv/bin/python -m pytest -q -p no:warnings` → 2449 passed, 3 skipped (reviewer's run at
  `bba95926`; after `c63a6ae7` the touched files re-run: 111 passed); `.venv/bin/ruff check genesis` clean. Web
  `npm run lint` 0 errors (20 warnings, all pre-existing); `npx tsc --noEmit` clean; `npm test` 89 files, 1080 tests;
  `npm run build` + clean status.

### Review

`reviews/56-05-review.md`. Round 1 (at `bba95926`): **NEEDS_CHANGES** — M1 (shell-status ran `git fetch` under its
lock on every cache miss) fixed in `c63a6ae7`; m1 (every library skill is now undeletable) needs the user's answer;
m2 (this As built) done; n1, n2 fixed; n3 noted below. Round 2 (at `c63a6ae7`): **SHIP**, with m1 carried to the user
and the condition that genesis-docs does not write ADR-091's skill clause until the user answers. Its optional n4
(make the fetch assertion fail with its own message) is done in `00147344`, a test-only change.

### Decisions and deviations

1. **The system workflow list is wider than §1's four sources.** D5 defines it as "the ones Genesis itself launches",
   and the ADR-091 draft's rule says "platform-launched workflows". A grep found four more platform launches
   (`test-execution`, `setup-composer`, `action-capture`, `generate-business-map`); uninstalling any of them breaks a
   platform feature. They are on the list, and the source-scan test keeps it complete. `adr-drafts.md` is updated to
   match. The reviewer agreed. Not an ADR deviation.
2. **Every library skill is now undeletable (D5 as approved).** This removes the only way to uninstall a library skill.
   **Open for the user** (review m1): keep it, and note it in ADR-091, or narrow it to library skills that an installed
   workflow declares (ADR-069), as the workflow rule is narrowed.
3. Download routes send the CSP/`nosniff` headers for every file type, not only HTML (harmless for an attachment).
4. `/system/shell-status` added (§6), with `kiro.email` beyond the spec's shape.
5. Windowed `/home` also windows `succeeded`, `failed` and `tool_calls` (the parts of the KPIs), so every number in
   `metrics` except `active` describes the same runs.
6. The application signals are merged in the route, not in `KbStore.list_applications`, to keep the genesis-kb MCP's
   output unchanged.
7. Until 56-04 lands, Settings → CLI shows apwt twice (the new card and the old `TestingRuntimeCard`), and the merged
   view labels it `curated`, because `useCliResources` sets the tier itself. 56-04 reads `CliCard.tier`.

### Lesson candidates

- A TanStack `queryFn: api.get` passes the query context as the first argument; when a client function gains an
  optional parameter, wrap every `queryFn` that passed it bare (`useHome` would have sent the context as `days`).
- A cached status route must not do a remote fetch under its lock: read local state and leave the fetch to the route
  that owns it (56-05 M1, `updater.check(fetch=False)`).
- To prove "no default changed", record the old response from the base code with a frozen clock before editing, and
  compare bytes, not shapes (`home_fakes.py`).

### Code-map changes

- `genesis/dist/system_items.py` — the system-item definition (`system_workflow_ids`, `BUILTIN_CLI`, codes).
- `genesis/kb/app_signals.py` — the application work signals (4 queries).
- `genesis/api/system.py` — `GET /system/shell-status` (60 s cache, `env_reachable`).
- `genesis/api/home.py` — `days` windows (`WINDOWS`, `ALL_WEEKS_CAP`).
- `genesis/chat/stage_finalizer.py` — `bound_workflow_ids()`.
- Backlog: route the other memory read routes through the read-only store (review n3); `KbStore.list_applications`
  still runs 4 queries per app for its KB counts.

## Context manifest

```toml
areas    = ["api", "config-secrets", "distribution", "memory", "observability-credits"]
adrs     = ["ADR-005", "ADR-006", "ADR-028", "ADR-029", "ADR-032"]
lessons  = ["L-010", "L-011", "L-012", "L-039", "L-062", "L-094", "L-096", "L-109", "L-131"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
code     = ["genesis/genesis/api/catalog_routes.py", "genesis/genesis/api/skills.py", "genesis/genesis/api/config_routes.py", "genesis/genesis/api/custom_agents.py", "genesis/genesis/api/_shared.py", "genesis/genesis/api/applications.py", "genesis/genesis/api/home.py", "genesis/genesis/api/memory.py", "genesis/genesis/dist/**"]
```
