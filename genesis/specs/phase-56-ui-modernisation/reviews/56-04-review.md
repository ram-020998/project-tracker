# Review 56-04 — base 6c1715d7 (genesis-review, 2026-11-26)

Commits reviewed: `86230dec` (source, tests, probe) and `03e9e8d6` (web/static rebuild), genesis `master`, not pushed
or tagged. genesis-workflows unchanged (56-11).

What this change does: a library skill becomes a system item only while an installed workflow declares it in
`META`/`workflow.yaml` `skills`, or while an installed workflow has no declaration (fail closed). `kiro_node` records
`_genesis_skills`, and `check_declared_skills` compares the declaration with the compiled graph for 56-11's CI. In the
web app, Delete is hidden on every system item, which gets a System badge, and a stale 409 shows a toast and refreshes
the list. The Agents tab gets one filter row. Runs loses the Current node column and is sized from a probe. `apwt` is
one Built-in CLI whose detail reuses `RuntimeStatus`. HTML previews render in an `<iframe sandbox="">`.

## Gates (run by the reviewer)

| Gate | Result |
|---|---|
| `genesis: .venv/bin/python -m pytest -q -p no:warnings` | **2458 passed, 3 skipped** (839 s) |
| `genesis: .venv/bin/ruff check genesis` | All checks passed (the changed test files also pass `ruff check`; `ruff check tests` has 28 errors, all in files this diff does not touch) |
| `genesis-core: pytest` / `ruff check genesis_core` | **174 passed** / clean |
| `web: npm run lint` | 0 errors, 20 warnings (baseline) |
| `web: npm run typecheck` | clean |
| `web: npx vitest run` | **92 files, 1134 passed** |
| Stale bundle: `npx vite build --outDir /tmp/56-04-static` then `diff -rq /tmp/56-04-static web/static` | **IDENTICAL**. `86230dec` touches no `web/static` file. The bundle is only in `03e9e8d6` (L-089). |
| `genesis-workflows: ci/validate_library.py` (shared parity lint) | LIBRARY VALIDATION PASSED (19 workflows). Today's library has no `skills` key and still passes, as designed. |
| `genesis-workflows: pytest workflows` | 678 passed |
| playwright-appian gates, kiro-agent-sdk pytest | N/A: neither package is touched by this diff (the check lists them through area mapping only) |

## Checklist

### ADRs
- [OK] ADR-006: a workflow stays a self-contained folder. `skills` is one more mirrored `workflow.yaml`/`META` key (`lint/contract.py` `check_skills_key`), and user-installable workflows stay uninstallable unless they are on the system list.
- [OK] ADR-012: the app reads only `workflow.yaml` through `Loader.installed()` → `meta_of` (`dist/loader.py:68-105`). `system_skill_requirements` never imports or parses `graph.py` (`dist/system_items.py:142-156`). `check_declared_skills` takes a compiled graph and runs only in lint/CI.
- [OK] ADR-019: the change is additive. `_genesis_skills` is a new attribute and `skills` is optional for the loader. `CORE_MAJOR` is untouched.
- [OK] ADR-027 / ADR-055: `SystemBadge` composes the existing `Badge` and `Tooltip` (`shared/ui/system-badge.tsx`). The UI uses `SegmentedControl`, `SearchInput` and the existing tokens (`bg-surface-1`, `bg-warning-subtle`), with no new dependency.
- [OK] ADR-028 / L-010: the new download links come from `runsApi.artifactDownloadHref` and `chatApi.outputDownloadHref`. No component hard-codes `/api`. `systemItemRefusalOf` lives in `lib/api/catalog.ts`.
- [OK] ADR-029 / ADR-005: the curated MCP/CLI tier stays read-only. `McpDetail` and `CliDetail` show Edit/Delete only for `tier === "custom"`, and the built-in `apwt` has neither.
- [OK] ADR-034: skills stay a first-class Catalog entity. The narrowed rule makes more library skills deletable again (`test_delete_library_skill_with_no_installed_workflow_deletes_as_before_56_05`).
- [OK] ADR-069 (and the amendment draft): `kiro_node` records `_genesis_skills`: the tuple, `()` without skills, `None` for a callable (`nodes/agent.py:600-603`; test `test_kiro_node_records_its_static_skills_for_the_declared_skills_lint`). The text matches `adr-drafts.md` §"ADR-069 amendment" lines 41-48. Per-run skills fall outside the declaration.
- [OK] ADR-091 draft (skill clause, `adr-drafts.md:10-20`): the built behaviour matches the draft. The skill is protected while a workflow declares it or while any installed workflow is unknown, and authored skills always delete (`test_a_workflow_without_the_key_protects_every_library_skill_but_not_an_authored_one`).
- [OK] ADR-085 / D7 sandbox: `<iframe sandbox="">` with no `allow-*` (`DocumentPreview.tsx:35-38`; test "renders html in a scriptless sandbox").
- [N/A] ADR-001–005 (except as above), 007–011, 013–018, 020–026, 030–033, 035–054, 056–068, 070–084, 086–090: this diff touches no control flow, agent turn, MCP injection, state, worker, HITL, credits, chat trust, KB, documents store, stages, stories, Hub, test execution, schedules, memory or the run graph. The Runs table change is presentation only.

### Lessons
- [OK] L-002: `kiro_node` still builds the same options. Only a `setattr` was added after the existing `_genesis_mcp` one.
- [OK] L-011: the web types (`types/skill.ts`) mirror the four new fields. The fixtures `skills/skills.json`, `skills-protected.json` and `skill-system-item.json` are recorded by the backend tests (`record(...)` in `test_skill_protection.py`, `test_skills_api.py`). The contract tests are in `phase53-contract.test.ts` and `phase56-contract.test.ts` ("skills carry system, required_by, …", "a refused skill delete keeps its 409 …").
- [OK] L-012: the CLI merge by name keeps the card tier (`settings/hooks.ts` `useCliResources`: `tier: c.tier ?? "curated"`). The test "is one Built-in entry …" (`testing/setup.test.tsx`) proves `apwt` appears once.
- [OK] L-013: `skills` is a mirrored key, not yaml-only. The parity lint refuses a key present only in META (`test_parity_lint_accepts_the_skills_key_and_refuses_a_meta_only_or_malformed_one`).
- [OK] L-014: jest-axe runs on every changed view (agents, catalog, skills, documents, settings tests). The iframe case runs axe with `iframes: false` and checks the frame title explicitly.
- [OK] L-039: `POST /skills` returns the same protection fields as the list (`skills.py:195`; asserted in the authored-skill test). See n1 for `GET /skills/{id}`.
- [OK] L-055: a truncated HTML preview shows a notice instead of rendering half a document. The full file loads only through Load full or the download.
- [OK] L-069: no `<Button asChild>` was added (grep of the diff).
- [OK] L-081: the rule fails closed for older consumers. Installed v0.28.0 workflows have no key, so every library skill stays protected on a real install, which is 56-05's behaviour.
- [OK] L-083: the fixtures use real shapes, with library workflow ids and real schedule names in the probe (`scripts/probes/runs-widths.mjs:30-40`).
- [OK] L-088: the declared-skills check has both positive and negative cases (`test_declared_skills_lint_passes_…` and `…_fails_a_missing_an_extra_or_no_declaration`).
- [OK] L-089: the source commit and the bundle commit are separate. `git show --stat 86230dec -- web/static` is empty, and the bundle equals a fresh build.
- [OK] L-090: the widths come from a real-browser probe at 1280, 1440 and 1920 in both themes. In `/tmp/genesis-probes/runs-widths-final/result.json`, every entry has `tailwind_ok: true` and no page or table horizontal scroll, and every column has `max_cell_lines` 1 with no spill. At 1280 px, Workflow is 271 px and the two long Scheduled badges truncate (screenshot checked). See m1 on recording the numbers.
- [OK] L-094: the entry points are listed and covered. WorkflowCard, WorkflowDetail (missed by the spec table and covered here), SkillCard, McpDetail, CliDetail and AgentCard all hide Delete. Every delete hook handles a stale 409 (`catalog/hooks.ts`, `skills/hooks.ts`, `settings/hooks.ts`, `AgentsTab`). Workflow install/remove also invalidates the skills list. A grep finds no other caller of `skillsApi.remove`, `catalogApi.remove` or `customAgentsApi.remove`. `RunRecord.cursor` stays in the type.
- [OK] L-109: one reader. `parse_declared_skills` is used by both `system_skill_requirements` and `check_skills_key` (`test_the_parser_is_the_one_the_lint_uses`). `CliDetail` reuses `RuntimeStatus` instead of copying it. See n2 for one remaining copy of wording.
- [OK] L-115: skill ids are checked against the skills `NAME_RE`.
- [OK] L-123: the diff adds no opacity modifier on a token. It uses `bg-warning-subtle` and `bg-surface-1`. The pre-existing `bg-primary/15` in `ResourceManager.tsx:120` is not in this diff.
- [OK] L-110 / L-111: the gates were rerun here at the stated commits. Live acceptance is not done (56-09); see Not checked.
- [N/A] L-001, 003–009, 015–038, 040–054, 056–068, 070–080, 082, 084–087, 091–108, 112–131: this diff touches none of these areas (ACP, SSE, events, LangGraph runtime, MCP/KB/parser, release/pins, finalizers, Hub, DB/migrations, processes, Playwright reports, gates, memory). L-056, L-057 and L-112 apply at release (56-12), not to this local commit.

## Findings

### Blockers
None.

### Majors
None.

### Minors
- m1 **The probe numbers and the entry-point list exist only in /tmp** (`specs/…/56-04-small-fixes.md` §As built, which is still `_(genesis-dev fills in.)_`). What: §3 asks the dev to "record the numbers" and §2 asks for the other delete entry points "in As built". Today the widths are only in `/tmp/genesis-probes/runs-widths-final/result.json`, and the WorkflowDetail and ⌘K findings are only in the brief. Problem: `/tmp` is cleared on reboot, and 56-09 and the docs agent need the numbers. Fix: in As built, record the per-width column widths (for example Status 169, Workflow 271/431/639, Run 108 px, …; the badges truncate at 1280), the probe command, and the entry-point list (WorkflowDetail added; ⌘K has no removal action). If skipped: the L-090 evidence is lost.

### Nits
- n1 **`GET /skills/{id}` has no protection fields** (`api/skills.py:137-146`). The list and `POST /skills` carry `system`, `required_by`, `protected_reason` and `unknown_workflows`, but the detail's `manifest` does not. No UI reads `skillsApi.detail` today, so nothing breaks. Fix, when a detail view first uses it: merge `_requirements().protection(...)` into `manifest`.
- n2 **The tooltip and the 409 message are two copies of the same wording** (`catalog/skills/protection.ts` vs `dist/system_items.py` `refusal_detail`). The two copies already differ ("Update legacy so Genesis can tell which skills it uses." vs "Update these workflows so Genesis can tell which skills they use: legacy."). The comment says the words follow the 409, so a later edit to one will drift from the other. Optional fix: have the list item carry the server's sentence (`protected_detail`) and render it.
- n3 `tests/test_lint.py:158-160`: the diff leaves one blank line between `test_the_scaffolded_workflow_…` and `def _mcp_graph` (PEP 8 wants two). Ruff does not select E302, so no gate fails.

## Not checked
- The live look in a real browser beyond the probe screenshots: the System badge and tooltip, the Agents filter row, the `apwt` detail with a real `GET /config/testing/runtime` and Install/Reinstall Chromium, and the html frame filling the Run Detail panel (`fill`) with the document scrolling inside, in both themes. jsdom computes no layout. This is 56-09's job.
- The narrowed rule on a real install. With v0.28.0 installed, every library skill stays protected (unknown workflows). The declared path needs 56-11's library release.
- `check_declared_skills` over the real library's compiled graphs, including nodes wrapped by `attach_healing`. It uses the same `_fn_of`/`_genesis_kind` path as the 55-10 `required_mcp` lint, but only 56-11's CI will run it on the 19 workflows.
- A stale 409 from a real second tab (covered by MSW tests only).
- The sandbox behaviour in a real browser (scripts blocked, no same-origin access). The attribute is asserted, but a real frame was not loaded.

## Verdict: SHIP

There are no blockers or majors, and every gate is green when rerun (pytest 2458/3 skipped, genesis-core 174, ruff clean,
vitest 1134, typecheck clean, lint baseline, the bundle identical to a fresh build, and validate_library passing). Fix
m1 when writing As built. Live acceptance stays open for 56-09.
