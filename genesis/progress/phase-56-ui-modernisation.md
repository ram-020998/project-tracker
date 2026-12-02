# Phase 56 — UI modernisation and consistency fixes (progress)

> **Status:** 🚢 SHIPPED 2026-12-01, live acceptance partly open. genesis **v0.85.0** → genesis-workflows **v0.29.0**
> (no migration, DB v30). ADR-091, ADR-093 (amends ADR-027), ADR-094 (amends ADR-069) Accepted. Spec set:
> `specs/phase-56-ui-modernisation.md` + `56-01..56-12`. This doc is the phase history; current state is
> `context/state/current.md`, decisions are `56-01-findings.md` (D1–D47), ADR texts are `reference/decision-log.md`.

## 1. What shipped

The app had grown page by page: Home buried applications under a hero and KPIs, the Application page had nine tabs in
one row, the Memory graph looked dated, native browser controls remained in ten places plus two `window.confirm`
calls, and several small defects lingered. Phase 56 modernised the three big surfaces and settled the control family,
with mockups approved first (D1).

- **Design system (ADR-093, 56-03).** One family of Genesis controls in `web/src/shared/ui`: `Select` (with a
  searchable Popover variant for lists over 10), `DatePicker` (`react-day-picker` 10.0.2, pinned), `TimePicker` (typed
  24-hour field, clock inside it), `ConfirmDialog` (moved to `shared/ui`), `SegmentedControl` (one line, own
  scroller). The seven native `<select>`s, three date inputs and two `window.confirm` calls were replaced; every
  `CategoryChips` use moved to `SegmentedControl` and `CategoryChips` was deleted. An ESLint guard in
  `web/eslint.config.js` bans native form controls and browser dialogs outside `shared/ui` and `/dev`, proven by a
  must-fail and a must-pass fixture per rule. `--primary-subtle` (D23) replaces the `bg-primary/NN` tints that
  generated no CSS (L-123); indigo stays (D15 resolved by D23).
- **Home + navigation (56-06, direction A, D16–D18, D25).** Applications first, three per row at every width (or a
  list, remembered); an "At a glance" rail with window-named KPIs and a runs sparkline on `GET /home?days=1|7|30|all`;
  the full "Runs over time" chart left Home (D17, `OverviewPage`/`TrendSection` removed). Nav top: the brand, "for
  Appian", a dev-environment dot from `GET /system/shell-status`; the footer is the collapsible Appian mark panel.
- **Application page (56-07, direction B, D19, D40).** A one-row header with four stats over group tabs
  (Understand/Build/Quality/Operate) and a sub-tab row (hidden for a one-section group). `appSections.ts` is the one
  list of sections; every `?tab=` link builder goes through the typed `appSectionPath`; old deep links still resolve.
- **Memory page (56-08, graph direction A, D20, D41).** A settle-once d3 layout (chips, arrowed edges, legend filter,
  dot level-of-detail over 120 nodes, cap 300), a `DataTable` list with six server-sorted columns and Load more by 25,
  and an inspector that opens only with a memory. `GET /memory` gained `offset`, `sort` (+ type, scope), `order`.
- **Delete protection (ADR-091, 56-04/56-05, fixed in 56-12).** System items cannot be deleted or replaced, from one
  definition in `genesis/dist/system_items.py`: curated MCP/CLI, the built-in `apwt` CLI (name reserved → 409
  `name_reserved`), a skill an installed workflow declares (D27), platform-launched workflows
  (`system_workflow_ids()`, source-scan test, D26), library agents (`source`). Every delete route answers 409
  `{detail, code: "system_item"}`. A protected skill whose local copy differs from the library has **Restore library
  version** (D44); only library content may overwrite a protected skill (D47). `apwt` moved from a separate testing
  card to a built-in CLI detail (D6).
- **Skill declarations (ADR-094, 56-04 §0 + 56-11, D33).** Every library workflow declares its agent nodes' skills in
  `META.skills` and `workflow.yaml` `skills` (the sorted union, `[]` if none); `genesis.lint.check_declared_skills`
  checks the declaration against the compiled `kiro_node(skills=…)` for both `genesis test-workflow` and library CI;
  the app reads only the declaration (ADR-012). A missing key means "unknown" and protects every library skill
  (fail-closed). genesis-core records `kiro_node` skills on the node (`_genesis_skills`); additive, `CORE_MAJOR` 1.
- **Small fixes (56-04).** The Agents tab got one filter row and the 1/2/3 grid (F3); the Runs "Current node" column
  went (F4, D35); `.html`/`.htm` documents render as `preview_kind: "html"` in a sandboxed iframe (D7).

## 2. Sub-phase build log (all genesis unless noted; commits local before the release)

| Sub | Content | Commits | Review |
|---|---|---|---|
| 56-01 | Findings, decisions D1–D47, defaults F1–F9 | project-tracker | — |
| 56-02 | `/dev/phase-56` mockups + `AppianMark`; user gate (verdict D16–D25) | `14721760..94ed1174` | SHIP (re-run 1) |
| 56-05 | The Phase 56 HTTP API (system/source, 409s, apwt, html, app signals, `days`, memory paging, shell-status) | `bba95926`, `c63a6ae7`, `00147344` | SHIP (round 2; D26, D28) |
| 56-03 | Shared controls + ESLint guards (D29–D32) | `f447c21c..6c1715d7` | SHIP |
| 56-04 | Skill protection narrowed, Agents tab, delete hiding, Runs column, apwt detail, HTML preview (D34–D36) | `6c1715d7..3280a6da` | SHIP |
| 56-11 | genesis-workflows: every workflow declares `skills` + CI check (D37) | gw `2017afb..b4990ba` | SHIP |
| 56-06 | §0 `GET /skills/{id}` protection fields + sort rule; Home direction A + nav + `--primary-subtle` (D38–D39) | `3280a6da..36b95b23` | SHIP |
| 56-07 | Application page grouped navigation (D40) | `36b95b23..c947204d` | SHIP |
| 56-08 | Memory graph, list, inspector (D41–D42) | `c947204d..0ccfac00` | SHIP (round 2) |
| 56-09 | Review + gates + live acceptance | — | round 1 NEEDS_CHANGES (M1) → round 2 SHIP |
| 56-12 | Fix pass: M1 (D43), Restore library version (D44), m2, m3, n1, n2 (D47) | `55246bdd`, `44292291`, `19d9ee5f` | SHIP (round 2) |
| 56-10 | Release + this write-back | release commits below | — |

56-09 round 1 found **M1**: a protected library skill could be replaced via `POST /skills {replace: true}` into a
deletable local skill, then deleted. 56-12 fixed it (D43): the replace of a protected id answers the delete's 409
`system_item` inside the same `library_lock`, protection keys on the declared id whatever the source, and a regression
test replays 409 → replace → delete and fails on `0ccfac00`. The user accepted A1–A13 on 2026-11-28; A8's skill rows
and A14 (Restore library version) were re-run in round 2.

## 3. Release (56-10, genesis-release, 2026-12-01)

Start points: genesis `19d9ee5f` (56-12), genesis-workflows `b4990ba` (56-11). The user confirmed each push, tag and
the deploy one at a time; all CI ran 14:46–16:40 UTC (outside the D27 window).

| Repo | Version | Tag | Tagged commit | Pipelines |
|---|---|---|---|---|
| genesis | 0.85.0 (app + three packages; `CORE_MAJOR` 1, `KB_FORMAT_VERSION` 1; no migration, DB v30; no new Python dep) | `v0.85.0` | `f94c365a` | master #7633727, tag #7634348 (green; `genesis` 2409 + 72 skipped) |
| genesis-workflows | 0.29.0 (56-11; pins + `genesis_core_version` on v0.85.0) | `v0.29.0` | `43c3f12` | master #7635662, tag #7636157 (green; library-validate 19, skills 5, pytest 678) |
| playwright-appian | unchanged at 0.3.1 | — | — | — |

- **Lockfile (D32):** `web/package-lock.json` resolves from `artifacts.eng.appianci.net` (228) and `registry.npmjs.org`
  (565), the same two hosts as v0.84.0; Phase 56 added only `react-day-picker` 10.0.2 and `@date-fns/tz` on npmjs.org.
  No rewrite; a clean `npm ci` reached both hosts in the CI-image run.
- **CI-image runs of the candidate** (`python:3.13`, `node:20`; logs in `evidence/56-10/`): the three known image-only
  failures showed (`test_sail_cli` ×2, the parser bundle count) and did **not** appear in GitLab CI; frontend `npm ci`
  clean, vitest 1256 (94 files), a fresh build identical to the committed bundle.
- **Deploy:** backups under `/tmp/genesis-release-56-10/backup/` (SQLite online backup, L-125); `gsm provision --all
  --no-mcp --no-env --force` then `gsm restart --all` (no install/stop needed — no new dep, asset or migration); the
  19 workflows on each instance at their v0.29.0 patch versions (the Catalog update, L-033). Post-deploy checks (both
  instances): `/openapi.json` 0.85.0, DB v30, 16/19 catalog workflows `system: true`, skill `required_by` reads the
  v0.29.0 declarations, Home/Application/Memory SPA + APIs 200. **API + bundle only — nobody opened the three pages in
  a browser** (the user does that).

## 4. Docs write-back (this doc, 2026-12-01)

- **ADRs filed** (`genesis-ctx add adr`, each Accepted, Phase 56, from `adr-drafts.md`): **ADR-091** (system items
  cannot be deleted or replaced), **ADR-093** (Genesis-owned controls only; amends ADR-027), **ADR-094** (workflows
  declare their skills statically; amends ADR-069). `amended_by` updated on ADR-027 and ADR-069.
- **Lessons filed:** **L-132** (a guard on one write path must cover every write that reaches the protected state — a
  replace that changes an item's source is a removal path too; M1) and **L-133** (a non-blocking cached status route
  must not fetch under its lock and needs one shared in-flight fetch; shield the future — 56-05 M1 + 56-12 M1). Other
  As-built candidates were kept out of the always-loaded digest and recorded here or in the backlog: the colima
  image's three known failures → backlog §6 and the 56-10 notes; the front-end testing gotchas (jsdom has no
  `PointerEvent`, no axe in an iframe, `Profiler` proves "lay out once", a copied flex can squeeze to 0 px, a
  conditional wrapper remounts its subtree) extend L-090 and are captured in the sub-spec As builts; "measure contrast
  over decoration, not only over the surface" extends L-123.
- **Areas (`context/areas.toml`):** `genesis/web/src/dev/**` added to **web-shell** (the mockup playground and
  `AppianMark`), `genesis/genesis/kb/app_signals.py` added to **kb-sync** (the application work signals). The other
  new paths were already covered by wildcard globs (shared/ui by `shared/**`, `dist/system_items.py` by `dist/**`,
  `appSections.ts` by `applications/**`, the probes by `scripts/probes/**`).
- **Code map:** a Phase 56 block in `bible/03-codebase-map.md` + a `tags/codemap.toml` entry.
- **State, changelog, tracker §6, README row 56 → SHIPPED** updated.
- **L0 budget:** the three ADRs and two lessons pushed the always-loaded layer over 24,000; absorbed by trimming
  `context/state/current.md` and tightening the five new one-liners. L0 ~23,997/24,000, lint green. **Proposed for the
  next write-back:** a durable digest compression (collapse the superseded ADR-044/ADR-062 one-liners into their
  successors, or group the lesson digest by area) — the layer has no headroom left and each phase adds ADRs/lessons.

## 5. Architecture docs

Updated in `genesis/docs/architecture/` (committed locally in the genesis repo): every `v0.84.0` header → `v0.85.0`
(and the current-version body references; version-floor statements like "needs genesis 0.84.0 or later" left as-is);
the web design system (controls, the ESLint guards, `--primary-subtle`), Home and nav, the grouped Application page
and the Memory page in `modules/web-app.md` §5.18 + §5.11; every API change in `modules/api.md` §5.11; delete
protection (ADR-091) in `modules/distribution.md`, `modules/configuration-and-secrets.md` (the apwt built-in CLI) and
`modules/chat-and-skills.md` (skill protection + Restore library version); skill declarations (ADR-094) in
`modules/workflow-library.md` and `modules/core-engine.md` (`kiro_node` records `_genesis_skills`); the Memory store
sort in `modules/memory.md`; and the three ADRs in `10-architecture-decisions.md` (ADR-027/069 "Amended by" updated).
**Describes**/**Last reviewed** moved to v0.85.0 / 2026-12-01 on every document.

## 6. Open / not run

- **Phase 56 live acceptance partly open** (see backlog §5): the 56-12 controls in a browser; the three redesigned
  pages on the deployed fleet; A1–A14 on the released fleet (passed on a store copy).
- Phase 51 (51-12), 53 (53-11 §5), 54 (54-10) and 55 (55-11 §3) acceptance remain open from their phases.
- Build follow-ups: `specs/backlog/phase-56-follow-ups.md` (D31 guard gaps, D39/D47 opacity classes + the sort check,
  D42 memory polish, the `library_differs` GitLab timeout, the `real_node_modules` hollow-cache check).
