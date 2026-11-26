# Review 56-05 — base 94ed1174, head bba95926 (genesis-review, 2026-11-26)

What this change does: it adds the Phase 56 HTTP contract ahead of the UI sub-specs. System items get one definition
(`dist/system_items.py`), a `system`/`source` field and a 409 `{detail, code}` on every delete route. `apwt` becomes a
synthesized built-in CLI card with a reserved name. `.html` previews as `html`, and the raw downloads carry the read-only
headers. Tracked applications gain four work signals (4 queries for any number of apps). `GET /home?days=` adds a
windowed variant, and with no `days` the old response is unchanged. `GET /memory` gains offset/sort/order through a
read-only handle. There is a new cached `GET /system/shell-status`.

Scope: code-only (no live acceptance for this sub-spec). Diff read: `git diff 94ed1174..bba95926 -- ':!web/static'`
(52 files). `git rev-parse --short HEAD` = `bba95926`, the one local commit; the tree is clean.

## Gates (re-run by the reviewer)

| Gate | Result |
|---|---|
| `.venv/bin/python -m pytest -q -p no:warnings` | **2449 passed, 3 skipped** in 980 s (includes the author's test_config fix) |
| `.venv/bin/ruff check genesis` | All checks passed. (`ruff check tests` reports 28 errors, all in files this diff does not touch; CI does not gate `tests`) |
| `npm run lint` | 0 errors, 20 warnings (pre-existing) |
| `npx tsc --noEmit` | exit 0 |
| `npx vitest run` | 89 files / 1080 tests passed |
| Stale bundle: `npx vite build --outDir /tmp/56-05-static` + `diff -r` vs `web/static` | identical (BUNDLE_FRESH) |
| Legacy `/home` pin | I ran the **base** `home.py` (`git show 94ed1174:genesis/api/home.py`) on `home_fakes` with `FrozenDateTime`: its output equals `tests/fixtures/home_no_days.json` byte for byte → `True`. The no-`days` claim holds. |
| Real-app signals | `application_signals` through a `mode=ro` handle on `~/.genesis/genesis.db`: AS GSS Full Application → `open_features 3, stories_in_progress 11, regression {error, 2026-11-05T05:27:11.298393+00:00}, last_activity_at 2026-11-23T19:58:54.633620+00:00`. Matches the author's numbers. |

## Checklist

ADRs (the `genesis-ctx check --since 94ed1174` list):
- [N/A] ADR-001, 002, 004, 008, 009, 010, 011, 018, 020, 021, 025, 051, 066, 067, 069, 088, 089, 090: no graph, node, agent-turn, gate, HITL, run-graph or MCP-injection code changed (the diff touches only API routes, stores, two job constants and web types).
- [OK] ADR-003 — still local. The only new outbound call is a credential-free HEAD to the user's own dev env URL (`api/system.py` `env_reachable`).
- [OK] ADR-005 / ADR-029 — the curated tier stays read-only: `DELETE /config/mcp-servers|clis/{name}` now refuses a curated name with no custom entry (`config_routes.py` `_curated_only`), and deleting a custom override still reverts to curated (`test_mcp_delete_refuses_a_curated_server_and_allows_custom_ones`, `test_cli_delete_refuses_curated_and_apwt_and_allows_custom_ones`). `apwt` is never written to `cli-registry.json` or the custom store (asserted in `test_apwt_is_a_built_in_cli_card_and_its_name_is_reserved`).
- [OK] ADR-006 / ADR-007 — non-system library workflows stay uninstallable (`DELETE /library/prog` → 200 in `test_catalog_marks_system_workflows_and_refuses_their_removal`). Install and update are untouched (`catalog_routes.py`: only `library_remove` gained the check).
- [OK] ADR-012 — the app does not import workflow Python. `system_items` reads platform constants, not `graph.py`.
- [N/A] ADR-013, 016, 017, 019, 022, 024, 035, 036, 037, 038, 039, 040, 041, 042, 043, 044, 045, 046, 049, 050, 053, 055–065, 068, 070–079, 080, 081, 083, 084, 085, 086: the diff does not touch these areas' behaviour (no parser, KB-sync, stage, story-lifecycle, Hub, test-execution, report-origin or Kiro-launch code). The signal reads of `kb_features`/`kb_stories`/`kb_test_executions` are read-only SELECTs.
- [OK] ADR-023 / ADR-026 — new routes are plain FastAPI routes on the existing router. No new bind or auth surface.
- [OK] ADR-027 — no new web dependency. Only types, two client calls and fixtures changed.
- [OK] ADR-028 / L-010 — `/system/shell-status` sits on the `/api` router (`register_system_routes(api, …)`). The client calls `api.get("/system/shell-status")` and `homeApi.get` uses the central client (`web/src/lib/api/home.ts`, `system.ts`). No component builds a URL.
- [OK] ADR-030 — no migration (F6). Signals are computed on read (`kb/app_signals.py`) and `CustomAgent.source` has no column.
- [OK] ADR-031 / ADR-033 / ADR-034 — chat gets no new tool. I grepped `genesis/chat` for uninstall/delete tools: none exist, so ADR-033's "no config tools" still holds. The skill sandbox is untouched.
- [OK] ADR-032 / L-016 — windowed credits come from the same `eventlog.credits_*` aggregates over the counted runs, and `credits_provenance` is kept (`home.py` `all_run_ids = [r.run_id for r in counted]`; `test_home_bucket_edges` asserts `(1.75, "partial")`).
- [OK] ADR-047 / ADR-087 — the system schedules' workflows are now protected from uninstall. `DEFAULT_JOBS`/`DEFAULT_MEMORY_JOBS` carry `workflow_id`, and the handlers start that same value (`test_each_system_schedule_starts_a_system_workflow`).
- [OK] ADR-048 / L-070 — the reachability probe uses the dev-tagged env's `url` and sends no secret.
- [OK] ADR-052 / ADR-054 — `memory.db` stays separate. The list reads it through `ReadOnlyDatabase` (`api/memory.py` `ro_store`).
- [OK] ADR-077 — review done through `genesis-ctx`. No bulk docs were read.
- [OK] ADR-082 — no QA or test-execution path changed. `apwt` availability only reads `testexec.runtime.detect` (0.11 s measured here).

Lessons:
- [OK] L-011 — types mirror every changed route, and `web/src/test/fixtures/phase56-contract.test.ts` checks each fixture with `Exact<T>` key lists through the same client functions. Fixtures are recorded by `tests/test_phase56_api.py` (`record(...)`). `agent-list.json` only gained `source`, and `phase54-contract.test.ts` was updated.
- [OK] L-012 — the merged CLI view still joins `cli-cards` with `clis` by name. A stale custom `apwt` does not duplicate the card (`test_a_stale_custom_apwt_entry_does_not_duplicate_the_card`).
- [OK] L-039 — list and single get carry the same signals (`test_the_list_and_the_single_get_carry_the_same_signals`). `KbStore.list_applications` is unchanged for the genesis-kb MCP.
- [OK] L-062 — stage-bound workflows come from `stage_finalizer._BINDINGS` via `bound_workflow_ids()`, not a copy.
- [OK] L-066 — `/home` stays one `store.list` pass plus 3 batch event aggregates (`mgr.store.calls == 1 and mgr.eventlog.calls == 3`).
- [OK] L-094 — I listed every removal path: `Installer.remove` (only `DELETE /library`), `SkillInstaller.remove` (no route calls it), `SkillService.remove` (only `DELETE /skills`), `config.delete_mcp_server|delete_cli`, `agents.delete` (only their routes). The CLI (`cli/main.py`) has no uninstall. The launch scan in `test_every_workflow_platform_code_launches_is_a_system_workflow` covers every literal `.start("…")` and every `*WORKFLOW`/`*WORKFLOW_ID` constant. I also grepped the non-literal starts (`features.py:937/983/1052`, `workbench.py:311/431`, `testexec/{compose,execution_service,recording,verification_service}.py`, `services/application_sync.py:126`, `custom_agents.py:154`): each resolves to a listed id. User-schedule and `POST /runs` starts take user-chosen ids and are correctly not system.
- [OK] L-096 — `test_shell_status_degrades_and_is_not_shadowed` proves by matching that the first GET route matching `/system/shell-status` is `shell_status`, and it walks `original_router` for FastAPI 0.139+.
- [OK] L-109 — one home per fact: `system_workflow_ids()` reads the launching modules' constants. `api/applications.py` and `sync_jobs.py` now read `BUSINESS_MAP_WORKFLOW` / `SYNC_DOCUMENTS_WORKFLOW` / `ApplicationSyncService.WORKFLOW_ID`. `apwt.available` is the runtime's own `detect()["ok"]`. KPIs and buckets count the same window (`total_runs == sum(b["runs"])`).
- [OK] L-131 — the mechanism is `mode=ro`, shown with a negative control (`test_the_memory_list_reads_through_a_read_only_handle`: an UPDATE through the handle raises `readonly`).
- [OK] L-083 / L-117 — fixtures use real shapes: mixed `…Z` and `…+00:00` timestamps, every regression status (parametrized), adhoc vs regression, and stories off the board.
- [OK] L-091 / L-097 / L-108 — no new check-then-write. The 409 checks are read-then-refuse ahead of an existing delete, and the shell-status cache is in-process under a lock.
- [OK] L-025 / L-027 — ruff is pinned and was not changed.
- [OK] L-030 / L-056 / L-089 — the commit carries `web/**` and the rebuilt `web/static` (fresh build identical).
- [OK] L-092 — no `tests/__init__.py` was added. The helper `tests/home_fakes.py` has no `test*` symbol.
- [N/A] L-001–L-009, L-013–L-015, L-017–L-024, L-026, L-028, L-029, L-031–L-037, L-040–L-055, L-057–L-061, L-063–L-065, L-068–L-082, L-084–L-088, L-090, L-093, L-095, L-098–L-101, L-104–L-107, L-110–L-130 (except L-117 above): the diff does not touch these lessons' areas (SSE, ACP/v3, parser, KB sync, Hub, releases, test execution, forks, process reaping, memory briefs). L-111 is noted under Not checked.

Gates (listed by check): every backend and web gate above was run → green.

## Findings

### Blockers
None.

### Majors
- M1 **`/system/shell-status` runs a `git fetch` under its lock on every cache miss** (`genesis/api/system.py:138`, called under `with lock:` at `:103`).
  - What: `_shell_status` calls `updater.check(settings)`, whose default `fetch=True` runs `git fetch --quiet --tags` with a 120 s timeout (`runtime/updater.py:126,195`). This happens while the route's lock is held.
  - Problem: on a managed install (ADR-046; editable checkouts return early, so neither the fleet nor these tests hit it), take a half-up VPN where GitLab and the dev env blackhole TCP. That is the very state the health dot exists to show (D13). Each cache miss then blocks for up to 3 s (HEAD) + 120 s (fetch) + 15 s (`kiro-cli whoami`). Every other `shell-status` request queues on the lock for that long, and the sidebar shows nothing instead of "unreachable".
  - Even when healthy, the sidebar's 60 s cache means one GitLab fetch per minute per instance, 5× `UpdateBanner`'s 5-minute `/system/update` poll (`UpdateBanner.tsx:25`). D13 asked that the footer "never trigger repeated" remote calls.
  - No test covers a slow update source.
  - Fix: call `updater.check(settings, fetch=False)`. It reads the local tags, which `/system/update` (the banner, every 5 min) keeps fresh. If 56-06 retires the banner, keep its 5-minute `/system/update` query. Add a test where a slow `check` with `fetch=True` would fail, for example asserting `fetch=False` is passed.
  - If skipped: the footer and health dot hang for up to about 2 minutes in exactly the degraded-network case, on every shipped install.

### Minors
- m1 **Decision (2): every library skill is now permanently installed** (`genesis/api/skills.py:194`; `tests/test_skills_api.py` `test_delete_library_skill_is_refused_as_a_system_item`).
  - What: D5 and the ADR-091 draft say `source == "library"` skills are system items, and the code does exactly that. It is not a deviation.
  - Problem: skills are installed selectively (`POST /skills/install`; ADR-034 and ADR-006's selective-install spirit). A user who installs `gam` by mistake now has no route, CLI or UI to remove it. The only escape is editing `~/.genesis` by hand. Before this commit, the same delete answered 200 and dropped the lockfile entry. Workflows got the narrower rule ("only what Genesis launches"); skills got the blanket one.
  - Fix (needs the user's yes, not a code-only change): either confirm D5 as written and add "library skills are uninstalled only by …" to ADR-091, or narrow the rule to library skills that an installed workflow declares via `kiro_node(skills=[...])` (ADR-069), mirroring the workflow rule.
  - If skipped: shipped as approved, with no uninstall path for library skills.
- m2 **The sub-spec's As built is still empty** (`56-05-http-api.md` "As built"). §1, §3, §6 and §7 ask the dev to record:
  - the system-list sources with file:line;
  - every removal route covered, and the ADR-033 confirmation;
  - every raw-file route and its headers;
  - which footer option was chosen (shell-status) and why;
  - the extra `kiro.email` field;
  - the count definitions and the real-app numbers;
  - the contract table and the L-096 proof.

  The facts are all in the code and the commit message; they need to reach the As built so 56-03, 56-04 and 56-06 read one table. Fix: fill it in before handing back.

### Nits
- n1 **`last_activity_at` is "compared as UTC instants" only across sources** (`genesis/kb/app_signals.py:91`, docstring line 16).
  - What: the inner `MAX(at) … GROUP BY app, src` picks the newest row per source by text. Only the per-source winners are compared as instants (`:105`).
  - Case: two rows in one table, `2026-03-01T10:00:00Z` (Hub) and `2026-03-01T10:00:00.500000+00:00` (local). The text MAX picks the earlier `…Z`, so the error is under 1 s.
  - Fix: reword the docstring to "newest text per source, instants across sources". The behaviour is acceptable.
- n2 `genesis/agents/store.py:90-91`: the new `source` field sits directly against `@classmethod` (the blank line was removed). Restore the blank line.
- n3 Only `GET /memory` and `/memory/review` moved to `ro_store`. The other read routes (`/memory/graph`, `/entities`, `/relationships`, `/{id}`) still use the read-write `store`. §5 scopes the rule to the list, so this is fine for 56-05. Worth a backlog line if L-131 should hold for every read route.

## Decisions the author asked me to scrutinise
1. **System workflow list beyond the four spec sources**: agree. D5 defines the list as the workflows Genesis itself launches. `test-execution`, `setup-composer`, `action-capture` and `generate-business-map` are all started by platform code (`testexec/*.py`, `api/applications.py:256`), and uninstalling them would break those features. The scan test enforces completeness (L-094).
2. **Every library skill undeletable**: conforms to D5, but needs the user's explicit re-confirmation (m1).
3. **CSP/nosniff on every download, not only html**: agree. Both routes are `attachment` downloads (`content-disposition` asserted). The headers are harmless for non-HTML types and protect any file type a browser might sniff and render.
4. **New `/system/shell-status`**: agree that a new route is justified. `dev/check` checks configuration only, and `?live=true` spawns the Dev MCP. The update half needs M1's fix. `kiro.email` is additive, typed in `ShellStatus` and in the fixture; record it in As built (m2).

## Not checked
- The interim web state before 56-04: today's CLI tab shows `apwt` twice (the new card plus `TestingRuntimeCard` at `CliTab.tsx:46`, which 56-04 removes). No browser look was done (code-only review).
- Live behaviour of `env_reachable` against the real dev env (corporate proxy or TLS interception). Only a local 401 server and a closed port were tested.
- A managed (`dist.json`) install. M1 is inferred from `updater.check`'s code path, not observed.
- Live acceptance of Phase 56 as a whole (L-111). It is open until the UI sub-specs land.

## Verdict: NEEDS_CHANGES
Fix M1: pass `fetch=False`, plus a test. Fill in the As built (m2). Get the user's yes or no on m1. Nits are optional. Every
gate is green, and the rest of the contract (409s, signals, `/home` window, memory paging, fixtures) is correct and well tested.

---

# Round 2 — head c63a6ae7 (on bba95926; sub-spec base 94ed1174), genesis-review, 2026-11-26

Diff read: `git diff bba95926..c63a6ae7` (4 files, +13/−6: `api/system.py`, `kb/app_signals.py`, `agents/store.py`,
`tests/test_phase56_api.py`). No `web/**` file changed, so `web/static` is still the round 1 bundle that I proved
fresh. HEAD = `c63a6ae7`.

## Gates (re-run)

| Gate | Result |
|---|---|
| `.venv/bin/ruff check genesis` | All checks passed |
| `pytest tests/test_phase56_api.py tests/test_custom_agents.py tests/test_schedules_api.py tests/test_skills_api.py` | 131 passed in 43 s |
| `pytest tests/test_config.py` / `tests/test_chat_api.py` (both edited by bba95926) | 14 passed / 16 passed |
| All six files in one run, `--durations=6` | 161 passed in 205 s. The slow test is `test_config.py::test_server_readiness_probe` (166 s), which attempts a real docker MCP handshake on this host. It takes 16 s alone, this diff did not change it, and it is unrelated to 56-05. An earlier unbounded run of the same set hit my 600 s tool timeout for the same reason. |

## Round 1 findings

- **M1: fixed.** `api/system.py:141` now calls `updater.check(settings, fetch=False)`. In `runtime/updater.py:194`,
  `fetch=False` skips the `git fetch` and reads only `git tag --list`. The one remaining fetching caller is
  `GET /system/update` (`system.py:32`, the banner), as intended. The test protects the fix:
  - `test_shell_status_reports_and_caches` fakes `check(s, fetch=True)` and asserts `fetch is False`.
  - The route's `except Exception` swallows that `AssertionError` and sets `update` to `None`.
  - The test's first equality check expects `update == {"available": True, "latest": "v0.85.0"}`, so that check
    fails. A fetch therefore fails the test, though the failure reads as a dict mismatch (n4).
  - The docstring and the comment explain why.
- **m2: done, and it matches the code.** I spot-checked every file:line in the As built. All of these hold:
  - the system-list sources: `sync_jobs.py:46,54,67`, `memory_jobs.py:33,39` with `_WORKFLOW` at `:43`,
    `schedule_targets.py:33`, `stage_finalizer.py:249,265`, `story_design_finalizer.py:36`,
    `story_implementation_finalizer.py:44`, `verification.py:39`, `execution_service.py:40`, `compose.py:35`,
    `recording.py:47`, `application_sync.py:28`, `system_items.py:30` and `app.py:316`;
  - the removal routes: `catalog_routes.py:98`, `skills.py:189`, `config_routes.py:163,221` and `custom_agents.py:120`;
  - the raw downloads at `run_routes.py:335,397`, which set the headers at `:341,402`;
  - the routes that already set `READ_ONLY_HTML_HEADERS`: `features.py:753,1581`, `workbench.py:369,554` and
    `change_requests.py:107`;
  - 34 collected tests in `test_phase56_api.py` and 10 in `phase56-contract.test.ts`.

  The ADR-033 claim also holds. `mcp/control_server.py` exposes only run tools (`list_launchable_workflows`,
  `get_workflow_inputs_schema`, `check_launch_readiness`, `get_run_status`, `get_run_steps`, `get_pending_gate`,
  `list_session_runs`, `start_run`, `respond_to_gate`, `cancel_run`). It has no removal or config tool. The As built
  also covers the contract table, the count definitions with the real app's numbers (which I reproduced in round 1),
  the shell-status choice with `kiro.email`, the L-096 proof, the decisions, the lesson candidates and the code-map
  changes.
- **m1: still open, and acceptable for SHIP as a question for the user.** The code implements D5 as the user approved
  it. It is a policy choice, not a defect. It can be reversed cheaply: the refusal is one check in `api/skills.py`, and
  `SkillService.remove` is untouched. The As built records it as decision 2, open for the user. Condition: genesis-docs
  must not write ADR-091's skill clause until the user answers. If the answer is to narrow the rule, the change goes
  into a follow-up, with a test for an allowed delete of an undeclared library skill.
- **n1: fixed.** The `app_signals.py` docstring now says the newest text wins per source, and the per-source winners
  are compared as instants.
- **n2: fixed.** The blank line at `agents/store.py:91` is back.
- **n3: recorded** as a backlog line in the As built's code-map changes.

## New findings

- n4 (nit, optional): the `fetch` assertion in `test_shell_status_reports_and_caches` is caught by the route's
  `except Exception`. A regression therefore fails on the dict comparison, not with the M1 message. A clearer form
  would record the flag (`calls["fetch"] = fetch`) and assert it after the request. The test still catches the bug as
  written.

No blockers, majors or minors.

## Not checked (round 2)

- Everything in round 1's Not checked still applies: the interim double `apwt` on the CLI tab until 56-04,
  `env_reachable` against the real dev environment, a managed (`dist.json`) install, and Phase 56 live acceptance
  (L-111).
- I did not re-run the full backend suite or the web gates. The round 2 diff touches three backend files and one test
  file, and no web file. The round 1 full run (2449 passed) covers the rest.

## Verdict: SHIP

M1 is fixed and has a test that fails on a fetch. The As built is complete and matches the code. The nits are
resolved. m1 goes to the user as an open product decision (D5 as approved versus narrowing it to workflow-declared
skills), and ADR-091's skill clause waits for that answer.
