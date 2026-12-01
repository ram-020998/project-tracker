# Review 56-09 — Phase 56 independent review (genesis-review, 2026-11-28)

Status: §1 by genesis-review; §2 gates and §3 live acceptance by genesis-dev (2026-11-28); A1–A13 accepted by the
user. **Verdict: NEEDS_CHANGES** (M1, reproduced live).

Bases: genesis `14721760..0ccfac00` (31 commits, 226 files outside `web/static`), genesis-workflows `2017afb..b4990ba`
(1 commit, 47 files). Both local only. Read-only review: no pytest, npm lint/build or server was run. The only command
that executed code was `npx vitest run src/test/lint-guards.test.ts` (4/4 passed, 1.18 s), which writes no files.

What the phase does: system items (curated MCP/CLI, built-in `apwt`, platform-launched workflows, declared library
skills, library agents) can no longer be deleted (UI hides Delete, backend answers 409). Native selects, date/time
inputs and browser dialogs are replaced by Genesis controls behind an ESLint guard. `.html` documents preview in a
scriptless iframe. Home, the navigation, the Application page and Memory are redesigned from the approved mockups,
over new API fields (application signals, `GET /home?days=`, memory paging and sort, `GET /system/shell-status`).
genesis-workflows declares every workflow's skills (`META.skills`).

## 1. Independent review

### genesis-ctx check

- `genesis-ctx check --since 14721760 --repo genesis`: 301 changed files (incl. `web/static`), areas api, chat,
  config-secrets, core-engine, distribution, documents, features-stages, kb-sync, memory, runs-worker,
  stories-workbench, web-runs, web-shell, workflows-library, browser-testing (the probes under `scripts/probes`).
  90 ADR lines and 121 lesson lines.
- `genesis-ctx check --since 2017afb --repo genesis-workflows`: 47 changed files, area workflows-library; 81 ADR and
  88 lesson lines (a subset of the genesis list).

Checklist (both repos). Lines that matter to this diff, with evidence:

- [OK] ADR-006 — selective install kept: only `system_workflow_ids()` members are refused (`api/catalog_routes.py:98-105`); install/update untouched; `PLAIN_WF` stays removable (`tests/test_phase56_api.py:151-165`).
- [OK] ADR-011 / ADR-089 — no agent node added or rewired; library META changes are `skills` + version bumps only (genesis-workflows `b4990ba`).
- [OK] ADR-012 — the app reads skills only from `workflow.yaml` meta via `Loader.installed()` (`dist/system_items.py:143-157`); `check_declared_skills` compiles graphs only in lint/CI (`lint/contract.py:98-132`).
- [OK] ADR-019 — `CORE_MAJOR = 1` (`packages/genesis-core/genesis_core/types.py:12`); core change is additive (`nodes/agent.py:600-603`, `_genesis_skills`); `registry.json` `genesis_core_major: 1`.
- [OK] ADR-026 — no new non-loopback surface; `GET /system/shell-status` is another `/api` read route.
- [OK] ADR-027 (+ draft amendment) — controls from `shared/ui`; guard in `web/eslint.config.js:8-30,79-87`; see point 3 and n2.
- [OK] ADR-028 — new client calls go through `src/lib/api/*` (no literal `/api` in components; grep clean).
- [OK] ADR-029 — curated tier read-only; custom override delete still allowed (`api/config_routes.py:163-171,221-229`).
- [OK] ADR-031 / ADR-033 — the chat control MCP has no removal tool (`mcp/control_server.py:39-89`: launch, status, gates, cancel only).
- [OK] ADR-032 — Home KPIs keep credit provenance (56-05 As built §4b; `api/home.py:93-116`).
- [OK] ADR-034 / ADR-069 (+ draft amendment) — skills still provisioned per node; declaration matches nodes (point 8).
- [OK] ADR-043 — the annotate paths that inject the Lavish SDK keep scripts by design (`api/features.py:746-748`, `api/workbench.py:362-365`); unchanged this phase.
- [OK] ADR-049 / ADR-055 — nav order unchanged; tokens evolved (`--primary-subtle`), no new UI kit.
- [OK] ADR-053 / ADR-054 — the memory list reads through `ReadOnlyDatabase` (`api/memory.py` diff; test `test_the_memory_list_reads_through_a_read_only_handle`); re-scope dialog names where the memory moves (56-03).
- [OK] ADR-061 / ADR-071 / ADR-087 — stories-in-progress reads explicit board cards (`kb/app_signals.py:73-79`); story links unchanged; system schedules' workflows are on the system list (`test_each_system_schedule_starts_a_system_workflow`).
- [VIOLATION] ADR-091 (draft) — a declared library skill can still be removed: see M1.
- [N/A] ADR-001–005, 007–010, 013–018, 020–025, 030, 035–042, 044–048, 050–052, 056–060, 062–068, 070, 072–086, 088, 090 — files in those areas changed only for the shared controls, tokens, link builders or the html preview; none of those rules' behaviour is touched (read in the diff).
- [OK] L-011 / L-083 — every new or changed fixture under `web/src/test/fixtures` is written by `contract_fixtures.record` from a real response (17/17 mapped: `test_phase56_api.py`, `test_skill_protection.py`, `test_skills_api.py`, `test_schedules_api.py`); shapes compared on every run (`tests/contract_fixtures.py:38-46`).
- [OK] L-013 — `skills` is a mirrored key, not YAML-only; parity lint accepts it (56-04 As built).
- [OK] L-014 — jest-axe on the redesigned views (home, appSections, memory ×6, skills, agents, shell, pickers, select); gaps in m2.
- [OK] L-015 — `Phase56Mockups` is `lazy()` (`app/router.tsx:46-47`) and its own chunk (`web/static/assets/Phase56Mockups-zeWgsp2m.js`); only test files import `dev/mockups/phase56/fixtures`.
- [OK] L-022 — no `from __future__` added to a library `graph.py` (diff is META lines only).
- [OK] L-039 — `/applications` list and single get call the same `application_signals` (`api/applications.py:87,116`; `test_the_list_and_the_single_get_carry_the_same_signals`); `GET /skills/{id}` carries the list's protection fields (`api/skills.py:146`).
- [OK] L-057 — all four internal pins and `registry.json` name `v0.85.0`; the tag does not exist yet (release ordering is 56-10's).
- [OK] L-069 — no `<Button asChild>` in `web/src` (grep: only a comment at `test-design/TestDesignCardActions.tsx:14`).
- [OK] L-081 — a workflow without `skills` reads as unknown and protects every library skill (`dist/system_items.py:150-153`).
- [OK] L-088 — each guard has a must-fail and a must-pass fixture, both run (`src/test/lint-guards.test.ts`, 4/4 passed).
- [OK] L-090 — probes recorded for every resized surface (`scripts/probes/phase56-*.mjs`, `runs-widths.mjs`, `segmented-widths.mjs`); the real-browser check is A12.
- [OK] L-092 — no `tests/__init__.py` added in genesis-workflows (gate 8 unchanged).
- [OK] L-094 — every delete route and UI site listed in point 1; the source-scan test pins the workflow list (`tests/test_phase56_api.py:63-88`). One path missed: M1.
- [OK] L-109 — `system_workflow_ids()` reads its sources (point 1); one skills reader `parse_declared_skills` used by app and lint; tooltip text follows the 409 (`catalog/skills/protection.ts`).
- [OK] L-110 / L-111 / L-112 — this report claims only what it read or ran; §2/§3 are open.
- [OK] L-115 — no SKILL.md written by this phase.
- [OK] L-123 — every `bg-primary/NN` replaced; border/ring opacity classes remain on rewritten lines (n1, accepted by D39).
- [OK] L-125 — no DB copy in this review (the scan opened `memory.db` with `mode=ro&immutable=1`).
- [OK] L-129 — point 7: no memory text added by the phase.
- [OK] L-131 — the memory list's read-only store is opened read-only by mechanism (`ReadOnlyDatabase`).
- [N/A] every other listed lesson (L-001–010, 012, 016–021, 023–038, 040–056, 058–068, 070–080, 082, 084–087, 089, 091, 093, 095–108, 113, 114, 116–122, 124, 126–128, 130) — no change to the behaviour each one guards.
- Gates: [N/A here] all pytest / ruff / web lint, typecheck, test, build / `validate_library` / workflows pytest — §2, run by genesis-dev. Run here: `npx vitest run src/test/lint-guards.test.ts` → 4 passed.

### Point 1 — Delete protection (D5, D27, D33)

Backend, every delete/uninstall route for a system-item type:

| Route | System rule | Evidence |
|---|---|---|
| `DELETE /library/{id}` | `is_system_workflow` → 409 `system_item` | `api/catalog_routes.py:98-105`; test `test_catalog_marks_system_workflows_and_refuses_their_removal` |
| `DELETE /skills/{id}` | `refusal_detail(id, source_of(id))` → 409 | `api/skills.py:198-219`; `dist/system_items.py:114-140`; `tests/test_skill_protection.py` |
| `DELETE /config/mcp-servers/{name}` | curated with no custom entry → 409 | `api/config_routes.py:163-171` |
| `DELETE /config/clis/{name}` | `apwt` or curated-only → 409; `POST`/`PUT` of `apwt` → 409 `name_reserved` | `api/config_routes.py:192-229` |
| `DELETE /custom-agents/{id}` | `source == "library"` → 409 | `api/custom_agents.py:120-129` |

All use `refusal()` (`api/_shared.py:48-51`): `{detail, code}` at the top level, status 409.

Other removal paths:
- CLI: `genesis install` / `genesis list` only (`cli/install.py`); no uninstall command. `Installer.remove` has one caller (`api/catalog_routes.py:104`). `SkillInstaller.remove` (`dist/skill_install.py:71`) has no caller.
- ⌘K palette: search and navigation only (`shared/layout/CommandPalette.tsx`); no delete action (D34).
- Chat control MCP: no removal tool (`mcp/control_server.py:39-89`).
- Bulk: no bulk uninstall/delete in catalog or settings (`ResourceManager.tsx` diff is the tier type and a tint).
- **Missed path:** `POST /skills` with `replace: true` overwrites any existing skill, including a protected library
  skill, as a `local` one (`api/skills.py:186-189` → `skills/store.py:167,185-195`); the next `DELETE` succeeds because
  `protection()` sees `source == "local"` (`dist/system_items.py:119-120`). The UI offers this in two clicks: the
  author dialog sets `replace: isDuplicate` for any installed id (`catalog/skills/SkillAuthorDialog.tsx:50-53,85`). → **M1**.

`system_workflow_ids()` (`dist/system_items.py:47-66`) builds the set from the launchers' own constants
(`DEFAULT_JOBS`, `DEFAULT_MEMORY_JOBS`, `AGENT_PROMPT_WORKFLOW`, `bound_workflow_ids()`, the finalizers' and testexec
modules' `WORKFLOW_ID`s, `BUSINESS_MAP_WORKFLOW`); no copied id list. `lru_cache` is safe: every input is a module
constant. The AST scan (`tests/test_phase56_api.py:63-88`) fails on a new `*WORKFLOW*` constant or `.start("…")` literal
not on the list.

Skills narrowing: `system_skill_requirements` (`dist/system_items.py:143-157`) reads each installed workflow's
`meta["skills"]` via `parse_declared_skills` (`:85-105`); absent or unusable → unknown. `protection()` (`:114-125`)
gives `protected_reason` `declared` when some workflow declares it, else `unknown_workflows` while any unknown
workflow is installed; `unknown_workflows` is filled in both cases. Read per request (`api/skills.py:62-64`), so
install/uninstall changes it at once. Library side: all 19 workflows and `_template` declare `skills`
(genesis-workflows `workflows/*/workflow.yaml`); the 4 with skills match their `kiro_node(skills=…)` (story-implementation
`graph.py:803-807`, action-capture `:1097-1099`, setup-composer `:929-931`, story-verification `:1241-1248`);
`agent-prompt` uses a callable and declares `[]` (`graph.py:186`).

UI, every row of 56-04 §2 plus WorkflowDetail (D34):

| Entity | Hide rule | Evidence |
|---|---|---|
| Workflow card | `!item.system` | `catalog/components/WorkflowCard.tsx:71,89` |
| Workflow detail | `entry.system ? <SystemBadge/> : Remove` | `catalog/WorkflowDetail.tsx:92-93` |
| Skill card | `!item.system`, tooltip from `skillSystemReason` | `catalog/skills/SkillCard.tsx:33,85,99`; `protection.ts` |
| MCP server | Edit/Delete only when `tier === "custom"` | `settings/components/mcp/McpDetail.tsx:31,86,92-101` |
| CLI (incl. `apwt` built-in) | same | `settings/components/cli/CliDetail.tsx:20,36-46` |
| Agent | `source === "library"` → badge, no Delete | `catalog/agents/AgentsTab.tsx:65-66` |

### Point 2 — Agent HTML (D7)

- Preview: `<iframe title srcDoc sandbox="">`, no `allow-*` token (`documents/DocumentPreview.tsx:35-38`); a truncated
  preview renders a notice and a download link, never the frame (`:34,44-57`). Run Detail uses it for Rendered and
  `CodeBlock` for Raw (`run-detail/components/docs/DocumentViewer.tsx:231-236,247`). Chat session outputs reuse it.
- Every route that returns a raw agent-authored file:

| Route | Headers |
|---|---|
| `GET /runs/{id}/artifacts/{name}/download` (FileResponse) | `READ_ONLY_HTML_HEADERS` (`api/run_routes.py:335-341`) |
| `GET /chat/sessions/{id}/outputs/{name}/download` (FileResponse) | same (`api/run_routes.py:396-402`) |
| `GET /runs/{id}/artifacts/{name}`, `/chat/sessions/{id}/outputs/{name}` | JSON body (content as a string), not a document |
| Stage / spec / CR / design artifact, `annotate=0` | `READ_ONLY_HTML_HEADERS` (`api/features.py:753,1581`, `api/change_requests.py:107`, `api/workbench.py:369`) |
| Verification report | `READ_ONLY_HTML_HEADERS` (`api/workbench.py:554`) |
| Same routes, `annotate=1` | scripts on purpose for Lavish (ADR-043); `allow-scripts` iframes; unchanged this phase |

`READ_ONLY_HTML_HEADERS` = `X-Content-Type-Options: nosniff` + `Content-Security-Policy: script-src 'none'; object-src
'none'` (`api/_shared.py:30-31`). Remaining `FileResponse`s serve the SPA `index.html` (`api/app.py:458,471`).

### Point 3 — No native controls

- Guards: `web/eslint.config.js:8-30` (select, date/time `Literal` and expression-free `TemplateLiteral`, dialogs as
  globals and as `window`/`globalThis`/`self` properties), applied to `src/**` except `src/shared/ui/**` and
  `src/dev/**` (`:79-87`).
- Fixtures fail and pass as expected: `npx vitest run src/test/lint-guards.test.ts` → 4 passed (select.bad lines 5, 8;
  date-input.bad lines 7–13; dialogs.bad 7 hits; all `.good` clean; both exempt folders clean).
- Text search of `web/src` outside `shared/ui`, `dev` and tests:
  - `<select`: 0 (one comment, `catalog/launch-schema.ts:127`).
  - date/time input types, any quote form: 0.
  - `confirm(` / `alert(` / `prompt(`: 0 browser calls (`resolveApi.confirm` at `run-detail/components/resolve/hooks.ts:122`
    and the local `function confirm()` at `workbench/VerificationDialog.tsx:37` are look-alikes).
  - D31 gap 1, `type={<identifier>}` on `input`/`Input`: 0 (the two dynamic `type=` are `"number" : "text"`,
    `chat/LaunchDialog.tsx:85`, `catalog/LaunchFields.tsx:46`; the rest are `TypeBadge`). No `setAttribute("type")`.
  - D31 gap 2, `createElement("select")`: 0 (the four `createElement` calls make `a` or `style`).
  - `CategoryChips`: gone from `shared/ui/chip.tsx`; only comments and a mockup test mention it.
- Guard gap not listed in D31: n2 (case).

### Point 3b — Post-review fixes

- **56-03 `02eed57c`.** m1: `openChange` resets `picked` on every open and the clock's Alt+ArrowDown now calls it
  (`shared/ui/time-picker.tsx:115-119,154`); the closing path also goes through it (`:124`). Test
  "Alt+ArrowDown opens it fresh…" (`pickers.test.tsx:214-228`) fails on the old code (an hour pick, Esc, Alt+ArrowDown,
  one minute pick: the old count closed the popover). Correct. m2: `TemplateLiteral[expressions.length=0] >
  TemplateElement[value.raw=…]` (`eslint.config.js:19-23`), fixture line 13 bad and `` type={`text`} `` good. Correct.
  m3: re-picking "Model 1" posts nothing (`chat/chat.test.tsx:192-195`). Correct.
- **56-07 `90cfd65d`.** A group panel with a sub-tab row gets `tabIndex={-1}` (`applications/AppSectionNav.tsx:71-72`);
  a one-section group keeps Radix's panel tab stop, which is right because that panel is the section. The keyboard test
  now expects one Tab from the group tab to the selected sub-tab (`appSections.test.tsx:174`). Correct, no regression
  seen: section bodies are still inside the inner `TabsContent`.
- **Skimmed:**
  - 56-02 `193a479a`, `181f52dd`, `ce210ab5`, `474ddf76`: they touch only `web/src/dev/mockups/phase56/**` and
    `scripts/probes/phase56-mockups.mjs`, with mockup tests. No product code.
  - 56-06 `1eaf2886`: the Sparkline gets a 2-point flat line for 0 or 1 bucket (`overview/AtAGlance.tsx:55`), with a NaN
    test. The Update pill toasts when the banner is absent (`shared/layout/NavBrand.tsx:96-105`), with a test. The raw
    `ring-white/20` is gone (`shared/ui/logo.tsx:69`). The card ring uses `has-[:focus-visible]`, which Tailwind 3.4.13
    supports and the committed CSS contains. Fine.
  - 56-04 `1712050c`: the tooltip text now matches `refusal_detail` (`catalog/skills/protection.ts:13`), tested against
    the recorded refusal. Fine.

### Point 4 — Contracts (56-05)

- Fixtures from real responses: see L-011 above (17/17 recorded; `record()` asserts the shape every run).
- `GET /applications` signals in 4 statements whatever the app count (`kb/app_signals.py:34,64-120`; test
  `test_the_signals_take_a_fixed_number_of_queries` counts SELECTs for 1 and 10 apps). List and single get share
  `kb_store.application_signals` (`api/applications.py:87,116`), tested equal (L-039).
- Memory paging: no `offset`/`sort` keeps `page`/`page_size` 50 and the store's order, adding `offset` and `has_more`
  only (`api/memory.py` list route; `test_memory_defaults_keep_the_old_order_and_shape`,
  `test_memory_empty_and_bad_params`); `offset` wins over `page` (tested).
- `/home` with no `days` keeps the old response (`api/home.py:108`; `test_home_without_days_is_byte_for_byte_the_old_response`).

### Point 5 — Web rules

- Opacity modifiers on var colours in lines added since `14721760` (outside `dev/`): no `bg-*/NN` and no `text-*/NN`.
  `border-primary/60`, `border-primary/50`, and `ring-primary/40` ×2 remain on rewritten lines (n1, inside D39's
  accepted backlog). `ring-white/20` and `bg-white/10` occur only in mockups, and white is no var colour.
- `Button asChild`: none.
- jest-axe: present on Home, Application page, Memory (graph, list, inspector, dialogs), Skills, Agents, shell/nav,
  pickers, Select, CLI tab (`testing/setup.test.tsx:325-341`), Run Detail documents. Missing on ForkDialog and the
  catalog launch form after their Select swap (m2).
- `react-day-picker`: `"10.0.2"` exact in `web/package.json:46` and the lock root (`package-lock.json:43`), resolved
  10.0.2 (`:8924-8927`). The lock's host is registry.npmjs.org (D32, a 56-10 check).
- Mockup chunks lazy: see L-015.

### Point 6 — Deep links (D9)

- The 9 old ids (`business-map, overview, object-wiki, features, test-impact, testing, syncs, releases,
  business-artifacts`, from `14721760:web/src/features/applications/ApplicationDetail.tsx:34-37`) are the 9 section ids
  (`appSections.ts:52-60`). An unknown or absent id resolves to Business Map, as before (`appSections.ts:66-70`).
- Link builders: `appSectionPath` (`app-signals.ts:9-14`). Breadcrumbs keep literal `?tab=testing[&view=…]`
  (`shared/layout/breadcrumbs.ts:142-166`), all valid ids. The backend builds no `?tab=` link (grep of `genesis/**/*.py`).
  The `/wiki` redirect and every link are walked in `appSections.test.tsx` (56-07 review).

### Point 7 — Memory privacy (L-129)

Script `/tmp/l129_scan.py` with triage `/tmp/l129_triage.py`. `~/.genesis/memory.db` was opened
`file:…?mode=ro&immutable=1`. No memory text was printed; only counts and paths.

- Sources: 69 memory texts, 69 summaries, 15 community labels, 62 entity names, 34 facts, 26 link reasons. These gave
  30,694 distinct 30-character windows (whitespace collapsed, lower case), plus 44 short needles (whole strings of
  12–29 characters).
- Scanned: the 642 files added or changed in both diffs plus the files under `evidence/` and `reviews/`. Of these, 306
  are text files and 336 are binary or image files (PNG screenshots, fonts), which were skipped.
- Hits: 180 window hits in 7 files (12 merged spans) and 13 short-needle hits in 12 files. **Every span and every needle
  already existed in the two repos' text at the phase base** (`14721760`, `2017afb`). The memory store learned these
  phrases from Genesis's own code and prompts (for example `chat/stage_finalizer.py` and the library prompts). The phase
  did not copy them from memory. **New memory text in the phase's files: 0.**
- Not covered: screenshot pixels (see Not checked).

### Point 8 — ADR drafts vs code

- ADR-091 matches the code in these respects:
  - the MCP/CLI tier rule;
  - the built-in `apwt` and `name_reserved`;
  - the skill rule with `required_by` / `protected_reason` / `unknown_workflows`;
  - the 409 message that names the workflows;
  - the workflow list's sources and its source-scan test;
  - library agents;
  - `{detail, code: "system_item"}`;
  - custom-override delete allowed.

  It does not match in one respect: "cannot be deleted" is false for a declared skill through replace (M1).
- ADR-027 amendment: the controls and the 10.0.2 pin match. The draft says the guard applies "outside `shared/ui`",
  but the code also exempts `src/dev` (`eslint.config.js:81`), and the draft does not state the known gaps (D31) (n3).
- ADR-069 amendment matches:
  - `META.skills` + `workflow.yaml`, `[]` when none;
  - the library CI compares the declaration with the compiled `_genesis_skills` (`validate_library.py` gate 3 and the
    fixtures);
  - the app reads only the declaration;
  - a missing key means unknown and fail-closed;
  - `agent-prompt` declares `[]`;
  - additive, `CORE_MAJOR` 1.

  The sorted rule (D37) is in `check_declared_skills` but not in the draft (n3).

## Findings

| id | severity | file:line | what | suggested fix |
|---|---|---|---|---|
| M1 | major | `genesis/api/skills.py:186-189`; `genesis/skills/store.py:167,185-195`; `web/src/features/catalog/skills/SkillAuthorDialog.tsx:50-53,85` | A protected library skill can be removed. Case: `story-implementation` is installed and declares `appian`, so `DELETE /skills/appian` answers 409. Then `POST /skills` `{skill_md: <name: appian>, replace: true}` writes `appian` as `source: local`, and `DELETE /skills/appian` deletes it. The Catalog "New skill" dialog does the first step for any installed name, with only a "will replace it" note. The replace also silently swaps the content the declaring workflow provisions. This breaks ADR-091 / D5 ("no other removal path"). | In `create_skill`, when `replace` and the id exists, take `refusal_detail(id, service.source_of(id))` inside `library_lock` and return `refusal(SYSTEM_ITEM, detail)` if it is set. Add a test: replace of a declared skill → 409, and the marker stays `library`; replace of a free library skill or a local one still works. In the dialog, show the System reason instead of "will replace it" for a system skill. |
| m1 | minor | `specs/backlog/phase-56-follow-ups.md` (missing) | D31, D39 and D42 send items to `phase-56-follow-ups.md`, but no such file exists under `specs/backlog/`. The accepted guard gaps, the 91 opacity classes, the `SessionList` contrast and the memory-graph items have no home yet. | genesis-docs creates the file at 56-10, with the n1 and n2 sites listed. |
| m2 | minor | `web/src/features/run-detail/run-detail-hitl.test.tsx:239-260`; `web/src/features/catalog/catalog.test.tsx:119+` | The ForkDialog seed-node and the catalog launch form (environment and enum fields) changed from native selects to `Select`, but no jest-axe check runs on either view. The `Select` primitive itself is axe-tested (`shared/ui/select.test.tsx`). | Add `expect(await axe(dialog)).toHaveNoViolations()` to the ForkDialog test and to one Launch form test. |
| n1 | nit | `web/src/features/applications/business-map/nodes.tsx:9,68`; `web/src/features/run-detail/components/NodeIterationsDialog.tsx:108`; `web/src/features/workbench/BoardColumn.tsx:31` | These lines were rewritten for `bg-primary-subtle` but keep `border-primary/60`, `border-primary/50` and `ring-primary/40`, which generate no CSS (L-123): the start/selected node border and the drop-target ring draw the default border or none. D39 accepts this class of problem as backlog. | List these four sites in the follow-ups file (m1), or swap them to `border-primary` / `ring-primary` now. |
| n2 | nit | `web/eslint.config.js:8` | The date/time guard is case-sensitive. `<input type="Date">` renders a native date picker (HTML type values are case-insensitive) and passes the guard. | Add the `i` flag: `"/^(date\|time\|datetime-local\|month\|week)$/i"`, and a fixture line. |
| n3 | nit | `specs/phase-56-ui-modernisation/adr-drafts.md:32,36-49` | The ADR-027 amendment says the guard applies "outside `shared/ui`", but the code also exempts `src/dev`. The known gaps (D31) are not stated. The ADR-069 amendment omits the sorted-list rule (D37). | Fix the wording before 56-10 files the drafts. |

## Not checked

- Screenshot pixels under `evidence/` (336 binary files) for memory text; only text files were scanned (A5 asks for redacted screenshots).
- Runtime behaviour of any route or view; §2 gates and §3 live acceptance belong to genesis-dev.
- Stale-bundle freshness of `web/static` (no build run here, by instruction).
- Both themes and the 1280/1440/1920 geometry (A12, A13).

## 2. Gates (genesis-dev, 2026-11-28, genesis `0ccfac00` clean, genesis-workflows `b4990ba` clean)

| gate | result |
|---|---|
| genesis app `pytest -q` (macOS, dev venv) | **2461 passed, 3 skipped** (852 s) |
| `ruff check` (0.15.20): `genesis`, `genesis_core`, sdk `src tests`, parser `.` | all clean |
| genesis-core / kiro-agent-sdk / genesis-appian-parser pytest | **174** / **302** / **53 passed, 1 skipped** |
| web `npm run lint` | 0 errors, 20 warnings (the baseline) |
| web `npm run typecheck` | clean |
| web `npm test` | **94 files, 1244 passed** |
| fresh build `npx vite build --outDir /tmp/g56-09-build` vs committed `web/static` | `diff -r` **identical**; `git status --short --untracked-files=all` empty afterwards |
| genesis-workflows `ci/validate_library.py` (dev venv = this genesis checkout) | `OK: skills check passes skills-declared and fails skills-mismatch and 7 wrong declarations`, **19 validated** |
| genesis-workflows `ci/validate_skills.py` / `pytest -q workflows --ignore=workflows/_fixtures` | **5** / **678 passed** |

**CI image (L-112)**, `python:3.13` under colima, trees from `git archive` staged in `/tmp/colima/gr-56-09/`
(scripts and full logs in `evidence/56-09/ci-image/`):
- genesis (`run-genesis.sh`, the four package jobs of `.gitlab-ci.yml`): install ok; ruff clean in all four; app
  **2390 passed, 72 skipped, 2 failed** (`test_sail_cli.py::test_extract_sail_binary_for_host`,
  `::test_install_appian_dev_bundle_installs_both`); genesis-core 174; kiro-agent-sdk 302; parser **1 failed**
  (`test_parse.py::test_parse_returns_populated_result`, 179 bundles ≠ 174).
  **All three failures are pre-existing and image-specific:** the 55-12 image run of v0.84.0
  (`/tmp/colima/gr-55-12/out-genesis/`) failed the same three tests with the same assertions, and v0.84.0's tag
  pipeline was green. Phase 56 changes none of the files involved (`git diff --stat 14721760 0ccfac00 --
  packages/genesis-appian-parser tests/test_sail_cli.py` is empty). So the image run is not fully green, but nothing
  in it points at this phase. The tag pipeline at 56-10 is still the first real CI run of the phase.
- genesis-workflows (`run-lib.sh`, against the RC from a `git archive` of `0ccfac00`, library `--no-deps`): gate 9
  passed; validate_library **19** with the skills self-test; validate_skills **5**; pytest **678 passed**.

## 3. Live acceptance

**Set-up** (no fleet change, no credits): `/tmp/gr-56-09/` (mode 700). `state/` = rsync of `~/.genesis` without the
databases; `genesis.db` and `memory.db` by SQLite online backup from a `mode=ro` source (`evidence/56-09/setup_db.py`):
integrity ok, schema 30 / mm 1, counts equal to the source (512 runs, 302,429 events, 40 chat sessions, 5 scheduled
jobs, 1 application, 69 memories). `runs/` = rsync of `~/Genesis/runs`. All five system schedules were already off;
collaboration off on the copy (`collab.json ui_enabled=false`, no `GENESIS_COLLAB_*`). Candidate = the clean dev
checkout `0ccfac00` via `serve.sh` on **:8795** (reports :8895), `GENESIS_API_BASE` = :8795. `/openapi.json` 0.84.0 (no
bump before 56-10). Fleet :8760 / :8761 untouched (still listening at the end), no fleet run was active. The real
`~/.genesis/installed.lock.json` kept its Nov 24 mtime. An older 55-11 candidate (pid 23960, `/tmp/gr-55-11/venv`) still
listens on :8790/:8890 since 2026-11-24; it was left alone.

**The user ran A1–A13 on the candidate and reported on 2026-11-28: "I have completed the live acceptance everything
looks good to me."** That covers the user-confirmation rows A1 (including D38's three probe-driven changes), A4
(including D40: UUID only in the name's tooltip; last-used section shared across applications) and A5 (including D41:
inspector only while a memory is open; the list scrolling sideways at 1280 with it open). genesis-dev's own checks on the
same candidate, before that report:

| # | Result | Evidence |
|---|---|---|
| A1 | PASS (user) | the user's confirmation above |
| A2 | PASS (user); data checked | `/api/home?days=1/7/30/all` → total 0 / 8 / 162 / 512, succeeded 0/5/110/352, failed 0/2/46/138; a hand count of `runs.created_at >= window.since` on the copy gives the same numbers, and each window's buckets sum to its total. The real app's card: 3 open features (kb_feature_stages: Leave Request Management spec draft, New Test Feature no stages, Multi Round Evaluations no test design), 11 stories in progress (board: 13 cards, 2 to-do), regression error at 2026-11-05 (TE-000011), 2,782 objects; the single get equals the list. Screenshot `a12/home-*.jpg`: 7 Days default, no full "Runs over time" chart. The 10-application copy was not built by genesis-dev (the user's pass) |
| A3 | PASS (user); partly checked | `/api/system/shell-status`: `dev_env` MergeAssist Dev `reachable: false`, which is correct, because `merge-assist-dev.appianpreview.com` did not resolve from this machine (`curl: (6)`). The nav shows the warning triangle. Kiro signed in; no update. The reachable and no-dev-env cases are the user's |
| A4 | PASS (user) | the user's confirmation; all 9 `?tab=` ids load with no side-scroll (A12) |
| A5 | PASS (user) | the user's confirmation; list and graph probed at 3 widths in both themes with no overflow (A12; screenshots redacted with a text blur and kept out of the tracker, L-129) |
| A6 | PASS (user) | the user's pass (VoiceOver included in "everything") |
| A7 | PASS (user) | the user's pass |
| A8 | PASS (user) for the rows as written; **M1 reproduced live**; new m3 | API on the copy (`a8-*.json`): before the 56-11 install, `DELETE /skills/gam` and `/skills/genesis-test-authoring` → 409 naming all 19 v0.28.0 workflows (unknown). Workflows: sync-application, story-verification → 409; code-review → 200. MCP: curated appian-dev, genesis-kb → 409; a custom one → 200. CLI: apwt, erd-gen → 409; POST and PUT `apwt` → 409 `name_reserved`; a custom one → 200. Agents: every agent is `custom` (no library agent exists, so the library 409 is covered only by its test); a new one → 204. **56-11's workflows installed from the local checkout** (`genesis install --from …/genesis-workflows`, b4990ba, 19 at x.y.1). Then: appian `declared` by story-implementation → 409 "Used by story-implementation; uninstall it first."; a scratch probe workflow `probe-gam` (hello-appian with `skills: [gam]`, from a scratch library copy) → gam 409 "Used by probe-gam"; after uninstalling probe-gam, gam is free and deletes (200). UI (`a8/result.json`, `a8/*.jpg`): no `Remove` on system workflow cards or detail, present on hello-appian, code-review, probe-gam; no `Remove` on the three protected skills, present on the authored one; System badge tooltips give the 409 sentences (by focus); MCP / CLI detail: no Edit or Delete on curated or built-in; agents show Delete on the custom agent. **M1, live:** `DELETE /skills/genesis-test-authoring` → 409, then `POST /skills {replace: true}` → 200 as `source: local`, then `DELETE` → **200** (`a8-m1.json`). On the user's real home `appian-object-generation` is already `source: local` while story-implementation declares it, so it is deletable today (the same gap, see M1) |
| A9 | PASS | `/settings/cli`: apwt listed once as BUILT-IN; detail "Playwright Appian", System badge, "Bundled with Genesis (version 0.3.1).", runtime Ready with Node, npm, git, Chromium and the vendored version, "Reinstall Chromium", no Edit / Delete (`a8/cli-apwt.jpg`). Testing → Setup screenshot `a8/testing-setup.jpg`. Reinstall itself was the user's |
| A10 | PASS | `implementation-report.html` (r-530ad7520916) lists as `preview_kind: html`. A probe file whose script and `onerror` would change its flag text and the page title, placed in that run's folder and a chat session's outputs on the copy: Run Detail renders it in the frame with the flag still "NOT RUN" (`a10/run-acc-script-probe.html.jpg`); Raw shows the source. Both download routes answer `nosniff` + `script-src 'none'; object-src 'none'`, attachment. The chat-outputs half of the browser check was the user's (the driver was interrupted there) |
| A11 | PASS (user) | the user's pass |
| A12 | PASS | `a12.cjs`: Home, all 9 Application sections, Memory graph and list, Runs, Catalog → Agents, Settings → CLI at 1280 / 1440 / 1920 × light / dark = **90 entries, 0 flagged** (no page side-scroll, no element past the viewport outside a scroller, no console error); screenshots checked by eye for Home, Testing (dark), Memory list (redacted) and Settings → CLI (dark) |
| A13 | PASS (user) | the user's pass |

**New live finding**

| id | severity | where | what | suggested fix |
|---|---|---|---|---|
| m3 | minor | `genesis/dist/system_items.py` `refusal_detail`; `web/src/features/catalog/skills/protection.ts` | A skill declared only by system workflows says "uninstall it first" (appian ← story-implementation; genesis-test-authoring ← action-capture, setup-composer, story-verification), but every one of those workflows answers 409 to an uninstall. On the real library every declared skill is in this case, so the advice is always impossible. | When every declaring workflow is a system workflow, say so ("Genesis needs it for story-implementation") instead of "uninstall it first"; test both forms. |

## Verdict

**NEEDS_CHANGES.** The gates are green apart from the three image-only failures that predate the phase, and the user
accepted A1–A13 live. **M1** (a protected library skill can be replaced as a local skill and then deleted) is a major
finding against ADR-091 / D5, and it was reproduced on the live candidate. It must be fixed with its regression test
before the release. m2 (jest-axe on ForkDialog and the launch form) and m3 (the impossible "uninstall it first") should be
fixed in the same pass; m1 (the follow-ups file) is genesis-docs' at 56-10; n1–n3 are optional. A re-review of the fix
commit is enough: no live row needs to be re-run apart from A8's skill delete.

## L-129

The scan before committing this report covered the report, the 56-09 spec and the 21 text files under
`evidence/56-09/` (`/tmp/l129_5609.py`; `memory.db` opened `mode=ro&immutable=1`; 282 strings, 30,694 30-character
windows). Hits in 3 files, all identifiers that are already in the specs and repos: the app UUID (in two probe scripts),
the feature name "Leave Request Management" and the Dev host name. **No memory text.** Screenshots of the Memory page
were left out of the tracker.

---

# Round 2 — re-review of the 56-12 fix pass (genesis-review, 2026-12-01)

Scope (56-09 §4, D46): confirm the 56-12 diff closes round 1's **M1, m2, m3, n1, n2**; check `adr-drafts.md` against
the code (**n3**, D47 wording); re-run the §2 gates at the fix tip; and the scoped live rows — **A8's skill rows** with
the round-1 M1 sequence now refused at the replace, and the new **A14** (restore library version). Every other row
stands as accepted (D45).

Base: genesis `0ccfac00..19d9ee5f` (3 commits — `55246bdd`, `44292291`, `19d9ee5f`; HEAD = `19d9ee5f`, tree clean).
`git diff --stat 0ccfac00 19d9ee5f` = 103 files, of which the non-`web/static` source is 22 files; the rest is the
rebuilt bundle. genesis-workflows unchanged at `b4990ba`. Read-only on code; I ran the gates and a live candidate on a
throwaway copy.

`genesis-ctx check --since 0ccfac00 --repo genesis`: 103 files → areas api, browser-testing, chat, distribution,
features-stages, release-ci, security, stories-workbench, web-runs (+ always-on). The rules that bear on this diff:

- [OK] ADR-034 / ADR-069 / ADR-091(draft) — the protection rule now keys on the declared id whatever the source, and a
  replace is refused like a delete (`dist/system_items.py:118-150`, `api/skills.py:312-325`); see M1 below. Restore is
  the one write that puts library content back (`api/skills.py:222-270`, D44).
- [OK] ADR-006 — install/uninstall of non-system workflows unchanged; the diff adds only the skills restore path.
- [OK] ADR-019 — no core change in this diff (`skill_install.blob_id` is app-side; `CORE_MAJOR` untouched).
- [OK] ADR-027(amend) — the date/time guard is now case-insensitive (`web/eslint.config.js:7`), with a `type="Date"`
  must-fail fixture; see n2.
- [OK] ADR-028 — the new client call goes through `src/lib/api/skills.ts` (`restoreLibrary`), no literal `/api` in a
  component.
- [OK] L-011 / L-083 — the 6 new and 4 re-recorded skill fixtures are recorded from real responses
  (`GENESIS_WRITE_CONTRACT_FIXTURES=1`; 56-12 As built "Contract"); the `Exact<SkillInfo>`/`SKILL_MANIFEST` lists carry
  the two new keys (`phase56-contract.test.ts`, `phase53-contract.test.ts`).
- [OK] L-014 — jest-axe added on the ForkDialog (`run-detail-hitl.test.tsx:253`) and the filled launch form
  (`catalog.test.tsx:165`); the restore confirm and the system author dialog are axe-checked in `skills.test.tsx`.
  Closes m2.
- [OK] L-039 — `library_differs` + the protection fields are added by the one `_item()` helper on the list, the single
  get, create and restore alike (`api/skills.py:160-166`).
- [OK] L-069 — no `<Button asChild>` introduced.
- [OK] L-088 — the guard fixture gains line 14 (`type="Date"`) and the test asserts 8 hits; `lint-guards.test.ts` 4/4
  passed in my run.
- [OK] L-094 — the fix lists every writer that can change a skill's source, not only the delete route: `create_skill`
  (replace), `install`, `update`, `restore-library`; only `create_skill` writes *local* content and it is now guarded.
- [OK] L-109 — restore reuses `SkillInstaller.update` (the Catalog Update path), not a copy (`api/skills.py:244-249`);
  one declared-skills reader (`parse_declared_skills`) still serves app and lint.
- [OK] L-123 — the four `border-primary/NN` / `ring-primary/NN` sites that generated no CSS are now
  `border-primary` / `ring-primary` (`business-map/nodes.tsx:9,68`, `NodeIterationsDialog.tsx:108`,
  `BoardColumn.tsx:31`), probed before/after (`scripts/probes/phase56-12-n1.mjs`). Closes n1.
- [OK] L-125 — the live copy's two DBs are SQLite online backups, not file copies (below).
- [N/A] every other ADR/lesson line the check lists — the diff does not touch the behaviour each guards (read in the
  diff).

## Round-1 findings — closed?

| id | round-1 | closed by | evidence |
|---|---|---|---|
| **M1** | major: a protected library skill could be `POST /skills {replace:true}`'d into a `local` skill and then deleted | **yes** | `protection()` no longer exempts a non-library source: a declared id is `system` whatever its source, and `unknown` applies to library skills only (`dist/system_items.py:118-128`). `create_skill` takes `refusal_detail` under `library_lock` and returns 409 `system_item` before `service.create` when `replace` hits a protected id (`api/skills.py:313-325`). Regression `test_the_56_09_sequence_409_replace_delete_no_longer_removes_a_protected_skill` replays 409→replace→delete and fails on `0ccfac00` (`assert 200 == 409`). Proven live below. |
| **m3** | minor: a skill declared only by system workflows said "uninstall it first", which is impossible | **yes** | `refusal_detail` splits `required_by` into `required_by_system` (named "a system workflow"/"system workflows", no uninstall advice) and the rest ("uninstall it/them first"); lead is now "can't be deleted or replaced" (`dist/system_items.py:130-150`). `protection.ts skillSystemReason` mirrors it and is checked against the recorded system-only and mixed 409s. Live: `appian` → "Genesis needs this for story-implementation (a system workflow)." |
| **m2** | minor: no jest-axe on ForkDialog and the launch form after the Select swap | **yes** | see L-014 above. |
| **n1** | nit: `border-primary/NN` / `ring-primary/NN` generate no CSS | **yes** | see L-123 above. |
| **n2** | nit: the date/time guard was case-sensitive (`type="Date"` slipped through) | **yes** | see L-088 above. |
| **n3** | nit: `adr-drafts.md` omitted the `src/dev` exemption, the D31 gaps and the D37 sorted rule | **yes** | the ADR-027 amendment now says the guard "exempts `src/shared/ui/**` and `src/dev/**`", "matches input types case-insensitively" and states the D31 gaps; the ADR-069 amendment states "sorted, no duplicates" and that `check_declared_skills` enforces it. See below. |

## `adr-drafts.md` vs the code (n3, D47)

- **ADR-091** matches `dist/system_items.py` + `api/skills.py`: a declared id is a system item whatever its source;
  every library skill while an unknown workflow is installed; "can be neither deleted nor replaced"; overwritten only
  with library content (Restore / Install / Update), local content refused; `{detail, code:"system_item"}`. The
  round-1 mismatch ("cannot be deleted" was false through replace) is gone.
- **D47's two corrections hold in the code:** (1) `unknown` protects **library** skills only
  (`protection():126` — `unknown = … if source == SOURCE_LIBRARY else []`), matching D43's corrected text and the
  draft's "every library skill while any installed workflow has no `skills` key"; (2) a protected skill is overwritten
  only with library content — `create_skill` refuses local content (replace) while `update`/`install`/`restore` carry
  library content; the draft states this.
- **ADR-027 amendment** matches `web/eslint.config.js`: exempts `src/shared/ui/**` and `src/dev/**` (`:80-88`),
  case-insensitive (`:7`, the `/i` flag), D31 gaps stated.
- **ADR-069 amendment** matches: `META.skills` + `workflow.yaml` `skills`, sorted/no-dupes/`[]`, enforced by
  `check_declared_skills`, app reads only the declaration, missing key = unknown, `agent-prompt` `[]`, additive.

## Gates (at `19d9ee5f`, dev venv, macOS)

| gate | result |
|---|---|
| genesis `pytest -q` (testpaths=`tests`, fresh `TMPDIR`) | **2478 passed, 3 skipped** (858 s) |
| `ruff check` genesis + the three packages (0.15.20) | all clean |
| genesis-core / kiro-agent-sdk / genesis-appian-parser pytest | **174** / **302** / **52 passed, 1 skipped** |
| web `npm run lint` | 0 errors, 20 warnings (baseline) |
| web `npm run typecheck` | clean |
| web `npm test` | **94 files, 1256 passed** |
| fresh out-of-tree build (`vite build --outDir /tmp/…`) vs committed `web/static` | `diff -r` **identical**; tree clean afterwards |
| genesis-workflows `ci/validate_library.py` (this genesis checkout, library `b4990ba`) | **LIBRARY VALIDATION PASSED (19)**; skills self-test passes and fails as expected |

All green. The three image-only failures round 1 recorded (`test_sail_cli` ×2, parser bundle count) are outside this
diff; I did not re-run the CI image for the 56-12 diff — see Not checked.

## Live acceptance (A8 skill rows + M1 sequence + A14)

Set-up (L-125, no fleet change, no credits): copy at `/tmp/gr-5609-r2/state` — rsync of `~/.genesis` without the
databases and without `mcp-servers/`, `testing/`, `run/`; `genesis.db` and `memory.db` by SQLite **online backup** from
a `mode=ro` source (`setup_db.py`): integrity ok, schema **30** / mm **1**, counts equal to the source (512 runs,
302,429 events, 40 chat sessions, 5 scheduled jobs, 1 application, 69 memories). Candidate = the clean `19d9ee5f`
checkout on **:8762** (app version 0.84.0 — no bump before 56-10), with an offline `LocalSource` over the
genesis-workflows checkout at `b4990ba`, so skill install/available and the D44 restore run against that exact tree and
never GitLab. Fleet :8760/:8761 untouched (still listening at the end); the candidate port is free again. Evidence:
`evidence/56-09/round2/` (the API log `round2-live.json`, `server.log`, `setup_db.py`, `serve_candidate.py`,
`drive.py`). No screenshots, no memory text (API JSON only, L-129).

| # | row | result | evidence |
|---|---|---|---|
| A8 | **before install** (copy carries v0.28.0 workflows, no `skills` key) | PASS | every library skill is `unknown_workflows`-protected naming all 19 workflows; `DELETE /skills/gam` and `/skills/appian` → 409 "Update these workflows…". `appian-object-generation` is `source: local`, `system: false` (a local, undeclared skill — not protected; not touched) |
| A8 | **install `b4990ba` from the local checkout** | PASS | `genesis install --from <checkout>` rc 0, 19 workflows at x.y.1 |
| A8 | **declared library skill** | PASS | `DELETE /skills/appian` → 409 "…Genesis needs this for story-implementation (a system workflow)." (m3 wording); `genesis-test-authoring` → 409 "…action-capture, setup-composer, story-verification (system workflows)." |
| A8 | **a library skill nobody declares deletes** | PASS | at `b4990ba` no workflow declares `gam`; `DELETE /skills/gam` → 200 `{ok:true}` |
| A8 | **a declared LOCAL copy can't be deleted** (the M1 extension, D43) | PASS | `appian-object-generation` is `source: local`, declared by story-implementation → `system: true`; `DELETE` → 409 `system_item` |
| A8 / M1 | **the round-1 sequence 409 → replace → delete now stops at the replace** | PASS | `DELETE /skills/appian` → 409; `POST /skills {replace:true, name:appian}` → **409 `system_item`** (round 1 returned 200); `GET /skills` shows `appian` unchanged — still `source: library`, `system: true` |
| A14 | **restore library version** (D44, after 56-12) | PASS | the copy's `appian-object-generation` starts identical (`library_differs: false`); after editing one reference file (`references/expression-rules.md`) → `library_differs: true` and the action would show; `POST /skills/appian-object-generation/restore-library` → 200, item becomes `source: library`, `library_differs: false`; `DELETE` and `POST {replace:true}` still → 409; a second restore on the now-identical copy → 409 `same_as_library` |

Every other acceptance row stands as accepted at round 1 (D45).

## Findings (round 2)

None. M1, m2, m3, n1, n2 are closed with evidence and the M1 fix carries a regression test that fails on `0ccfac00`;
n3/D47 wording matches the code; the new restore path (D44) is covered by `test_skill_protection.py` and verified live.

## Not checked (round 2)

- The browser (Playwright) for the 56-12 UI — the SkillCard "Restore library version" button, the author dialog's
  System-skill message with no save, the restore ConfirmDialog. Covered by component tests (`skills.test.tsx`,
  `catalog.test.tsx`, `run-detail-hitl.test.tsx`, green) and the backend proven live; not driven in a real browser this
  round. Round 1's UI rows were accepted by the user (D45).
- Concurrency stress of the `library_differs` fetch (one in-flight fetch, TTL reuse, hung-source behaviour) — covered
  by the `test_skill_protection.py` hang/TTL/stale-refresh tests, not live-stressed.
- The CI image (L-112) for the 56-12 diff — round 1 established the image baseline (three image-only, pre-existing
  failures outside this diff); local gates are green here. The release agent should run the image, or let the 56-10 tag
  pipeline be the first real CI, before the release commit (L-111/L-112).

## Verdict (round 2): SHIP

All round-1 findings are closed and proven (M1 with a regression test, m2, m3, n1, n2); `adr-drafts.md` matches the
code (n3, D47). Every gate is green. The live A8 skill rows, the M1 sequence (now refused at the replace) and A14
(restore) all pass on a fresh copy, with the fleet untouched. No blockers, no majors, no new findings. The phase is
ready for the 56-10 doc write-back and release.
