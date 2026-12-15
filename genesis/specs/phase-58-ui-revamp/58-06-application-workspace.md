# 58-06 — Application workspace: the section tree and every application page

> **Status:** SPEC-DRAFTED 2026-12-03. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
> **genesis-dev** after 58-05. Visual reference: the mockup's `AppPanel`, `Tree`, `treeBadge`, `appSignal`,
> `PageHead` and the section pages (`OverviewPage` … `BusinessArtifactsPage`).
> **Phase 57's As built is folded in (2026-12-14, D2):** Phase 57 added no application section; it grew the four
> Testing views, added the Flow map and capture review routes, the Captures panel, packs of flows, the outcome + cause
> result model and the header `RegressionBadge` (57-17 D58). The rows and paragraphs below that say "Phase 57" carry
> it. If a later Phase 57 patch changes these pages, fold it here again before building.

## 0. Carry-overs (from 58-05)

1. **D22 — health order:** in `appHealth` (`web/src/features/applications/app-signals.ts`) check `sync_running`
   ("Syncing…", info) before `last_sync == null` ("Never synced", warning); the order is sync failed → regression
   failed / error → regression blocked → syncing → never synced → regression running → healthy. Add the test row "a
   just-added app (no completed sync, sync running) reads Syncing… and is not under Needs attention"; Home, the switcher
   and the app tree follow it through the one helper.

## 1. Scope

The application's context panel (switcher, ⋯ menu, tree), one page per section, the drill-down pages under an
application, and the removal of today's `ApplicationDetail` header and `AppSectionNav` tabs. Data comes from today's
endpoints plus 58-02's fields; nothing the API lacks is shown (D1).

## 2. The app panel (`features/applications/AppPanel.tsx`)

- Top row: "← Home" (to `/applications`) and "Hide panel" (⌘\).
- Switcher: `AppTile` 34, name, health (the 58-05 §1 helper); opens a popover "Switch application" listing every tracked
  app with its tile, a health icon when not Healthy, and a tick on the current one; picking one keeps the current
  section (`?tab=` preserved).
- **⋯ menu (D12):** Copy app UUID (toast), Untrack application (today's `ConfirmDialog` and behaviour, then to Home).
- The section tree (58-04's `Tree`, persisted under `genesis.app-tree`).

## 3. Tree, ids and URLs (D13)

| Group | Section | `?tab=` | Body today | Badge (only when it says something, from real data) |
|---|---|---|---|---|
| Summary | Overview | `overview` (**default** when `?tab` is absent, as the mockup) | `OverviewSection` | — |
| Summary | Business Map | `business-map` | `business-map/BusinessMap.tsx` | — |
| Summary | Object Wiki | `object-wiki` | `object-wiki/ObjectWikiTab.tsx` | — |
| — | Features | `features` | `features/FeaturesTab.tsx` | `open_features` count when > 0 |
| Quality | Library | `library` | `testing/LibraryView` + Phase 57's `CapturesPanel` | — |
| Quality | Regression | `regression` | `testing/RegressionView` with Phase 57's `flow/PacksSection` leading and the Phase 51 suite beside it | `quality.failing_count` (danger pill) when the regression signal is `failed`; a danger icon on `error` |
| Quality | Executions | `executions` | `testing/ExecutionsView` (kinds incl. Regression pack) | a live dot when `quality.active_execution` |
| Quality | Flow map | `flow-map` → the existing route `…/testing/flow-map` | `testing/flow/FlowMapPage` | — |
| Quality | Test Impact | `test-impact` | `test-design/TestImpactTab.tsx` | — |
| Quality | Setup | `setup` | `testing/SetupView` | a warning icon when the regression signal is `blocked` or setup `readiness[]` is non-empty |
| Operate | Syncs | `syncs` | `SyncsSection` | danger icon on a failed last sync; live dot while `sync_running`; warning icon when never synced |
| Operate | Releases | `releases` | `ReleasesSection` | — |
| — | Business Artifacts | `business-artifacts` | `library/BusinessArtifactsTab.tsx` | — |

- Old forms still resolve: `?tab=testing` → `library`; `?tab=testing&view=<library|regression|executions|setup>` →
  that section; `?tab=flow-map` → the Flow map route; every other current id unchanged. One resolver in
  `appSections.ts` (L-109), tested for every old and new form. `appSectionPath()` builds only new forms.
- **Badge data (58-02 As built):** `quality.failing_count` belongs to the regression signal's execution
  (`regression.key`); show it only when non-null. The Executions live dot links `executionPath(appUuid,
  quality.active_execution.key)`; `GET …/testing/summary` `active` is now the same object (any kind, running first).
- The last section per group is still remembered (`genesis.app-section-by-group`).

## 4. Section pages (D10: the mockup's layout where the data exists; every current view, filter and action kept)

Every page uses 58-03's parts: `PageHeader` with crumbs `<app> › <group>`, `SectionBox`, `DataTable`, `EmptyState`,
`ResultLabel`, `Badge`.

- **Overview.** Actions: "Ask about this app" (the D14 Chat entry with the app prefix) and "New feature" (today's create
  flow). The health banner (`appSignal` from the 58-05 helper: tone, sentence from real fields — e.g. "The last sync
  failed <relative time>." with the failure reason when the sync record has one; CTA to the section). Four stat tiles:
  Open features → Features, Stories in progress → Features, Objects → Object Wiki, Bundles → Business Map. "Objects by
  type" bars (`overview.object_counts`, top six + "Other"). "Most depended on" (`overview.dependency_summary.
  most_depended_on`, top five, "<n> objects use it", each links `…/wiki/<uuid>`; header action "Object Wiki"). Kept
  from today: the orphaned figure (the mockup's footnote, "<n> orphaned objects sit in no bundle"), the dependency
  total (in the "Most depended on" header) and "Top bundles" as a third box. The sync-running banner of today's header
  becomes the health banner's info state, with the run link.
- **Business Map.** Value-stream chevron header per stage (the current stage filled), capability cards with "<n>
  objects" (`evidence.object_uuids` length), and the selected capability's box: counts and two example names for
  Interfaces, Expression rules, Records and processes, resolved through one `GET /applications/{uuid}/objects` call
  (client join; no new endpoint). Kept: status (absent / generating / ready / stale / failed) with Generate /
  Regenerate, the stale banner, the Value stream | Capabilities switch, one tab per value stream, the stage detail
  dialog, the domain badge and coverage ratio. "Ask about this capability" uses the D14 entry with the capability name.
- **Object Wiki.** Master-detail: a 320 px list (search, plus today's type and change filters and sort, in the list
  box's header) and the selected object's ledger (newest first, `created_at` · change kind · story link, the business
  description; the mockup's dot timeline). "Open full history" → today's `ObjectWikiPage`. The append-only note stays
  ("Entries are never edited or removed.", ADR-070).
- **Features.** A table: Feature (name; "<stage> in progress" or "Done" under it; today's description as the row's
  second line when there is no stage line), Stages (six segments from 58-02 §5: done = success, current = `progress-
  live` primary, not started = surface-3; `aria-label` "<n> of 6 stages done"), Stories (`story_count`), Updated.
  **As built (58-02):** `FeatureSummary.stages` is always five `{kind, status, run_status}` in the order spec,
  ux_design, technical_design, breakdown, test_design; `status` ∈ `draft | in-progress | in-review | completed |
  under-change | not-started`. The six segments are the five stages with "Stories" inserted after Breakdown (done when
  `stories_finalized_at` is set, else not started). Segment rule: `completed` → done; `not-started` → not started;
  any other status → in progress (`under-change` in the warning tone, the others primary `progress-live`); a
  `run_status` of `failed` marks that segment danger. The line under the name names the first segment that is not done
  and not not-started ("<stage> in progress", "<stage> under change"), else the first not-started one ("Next: <stage>"),
  else "Done". Stubs use `progress()` from `@/test/fixtures/progress`.
  Action "New feature". Row → the feature page. Empty state as the mockup.
- **Library.** The mockup table over Phase 51/57's one combined grid of actions and data setups: Key (mono), Name +
  kind, Area, Role, Status badge, Used by (`where_used_count`, labelled "used in <n> places" because the count spans
  actions, setups, cases and scenarios), Last run (`last_replay`, with Phase 57's outcome + cause words via
  `LastResult`; "Not run" when none). Header: All · Actions · Data setups (= today's `?kind=` filter) + search; today's
  area, role and status filters stay beside them. Actions: New action, New data setup and **Record workflow** (Phase
  57's `RecordDialog`, including "Also make a data setup", the D52 "This flow continues another role's data" checkbox
  and the 409 version refusals). Above the grid, Phase 57's **Captures panel** keeps its content (captures waiting
  for review with proposals, flags and Review; status cards for recording / analysing / failed / gate with View run
  and Discard; "Recent captures"; a composed setup's missing-step Record button), restyled into a `SectionBox`. The
  floating `RecordingBar` stays (58-04 §1). Row → the library item page.
- **Regression.** Three tiles: latest run (the regression signal: result, `regressionLabel` wording, when, linked to
  the execution), suite pass rate (the Phase 51 suite `trend[]` when it exists, "Suite pass rate · <n> runs" with a
  sparkline; packs have no trend, so no pack rate), next run (the pack's or suite's schedule summary + "Set on the
  Schedules page"). **Packs** (Phase 57's `PacksSection`) lead the page: each pack is the mockup's row (name `RP-n`,
  flow count, "<n> requests per run", the last run's result and its pass/fail bar from `GET …/testing/runs?kind=pack`
  `summary.totals` — one call for all packs, run button) and expands into Phase 57's content (the first pack open):
  each flow's `RouteStrip` with its `RF-n` key and valid/broken badge, role path, per-step outcomes, ride-along cases,
  reorder and remove, the two coverage meters with "Coverage is information, not a failure", broken/stale reasons,
  Adopt links, Rename, Retire, schedule link or New schedule. **Failing** box from the execution behind the regression
  signal: for a suite run its failed scenarios (key, name, first failing step's error, "Open report" via `report_url`
  on the report origin, ADR-085); for a pack run its not-passed flows and steps from `GET …/testing/runs/{key}/steps`
  ("First not passed"). The Phase 51 suite part keeps its member grid, change notes, the lazy trend chart (L-015), Run
  now, add reference, new scenario and reorder, in a `SectionBox` beside or below the packs. Flows are still added only
  from the Flow map (Add to regression).
- **Executions.** The mockup table: Execution (key, mono), What ran, Started by (`trigger.source`, plus the username),
  When, Took (from timestamps), Result (Phase 57's outcome + cause words; a live dot while queued or running). Kept:
  kind (incl. Regression pack) and status filters, search, row → the execution page, report links.
- **Flow map.** Today's lazy page, inside the shell, panel hidden on open (D11). Its canvas breadcrumb (application ›
  group › screen › state) is the page's only trail (58-04 §6); its toolbar (search, Map/List, minimap, overlay
  select, Re-index on 409 `index_stale` / 503 `index_unavailable`), docked 360 px inspector (Record from here, Add to
  regression, Merge with…, Split, Deprecate) and keyboard model are kept and restyled with the page parts and tokens.
- **Test Impact.** Two columns: the changed objects (default source: the latest sync, the mockup's "Changed in the last
  sync"; checkboxes with today's control) and the Impact box (cases hit directly, within <n> hops, the first cases,
  "Run the <n> cases" → today's run action). Kept: the Objects / Story / KB sync source switch and the 1–5 hop depth.
- **Setup.** The mockup's checklist rows from real fields only: QA environment (configured label/URL, or "not set" with
  a CTA to Settings → Environments; no reachability claim), QA site (`site_url`), Test users (count and usernames;
  "Manage"), Regression schedule (summary; "Edit on Schedules"), Testing runtime (`GET /testing/runtime`: apwt version,
  Chromium, problems), Test workspace (exists/installed, `head` short sha). Each `readiness[]` problem is a warning row
  at the top. Kept: every edit form today's Setup has.
- **Syncs.** Actions Sync now (primary) and Full refresh (D12, today's two actions). The note "Runs <cadence> as a system
  schedule" from the KB-sync system schedule, else omitted. Table: Started, Kind, Objects changed (total with "+a ~m −r"
  in its tooltip), Took, Result (live dot while running). Kept: Hub version, the run link, the fallback reason, export
  warnings and skipped objects (a row expansion).
- **Releases.** One card per release: `version_label` (mono), tagged (relative `tagged_at`), notes when present. No
  status or counts (no data, D1); empty state "No releases recorded".
- **Business Artifacts.** D9: today's `DocumentTable`, restyled through `DataTable`; same columns and actions.

## 5. Drill-down pages (D11, D10)

Feature, stage, story (and design chat), test case (with Phase 57's `CaseFlowSection`: binding, target screen,
effect, route values, fixtures, the Regression switch), scenario (with Phase 57's `PlanPanel`), library item, case
script, execution (Phase 57's route strip, "First not passed", the Unverified / stale tile), **capture review**
(`…/testing/captures/:captureId`, Phase 57: status card, lazy capture graph, step list, proposal cards with flags and
resolutions, Apply / Accept all / Discard), Flow map, and an object's wiki page keep the app panel with their section
selected (Features; the matching Quality child — capture review → Library; Object Wiki). Their bodies keep today's
layout; their chrome moves to the page parts (`PageHeader` with the full crumb trail, `SectionBox`, `DataTable`,
`EmptyState`) so they match the sections. Canvas pages (Flow map, stage workspaces, story design chat) open with the
panel hidden. The capture review page keeps its own dimming rule (a lighter border on unselected cards, not an
opacity dim, 57-20 deviation 16) so contrast holds.

## 6. Removed

`ApplicationDetail`'s header (name, release badge, Phase 57's `RegressionBadge` (57-17 D58), four stats, Refresh /
Full sync / Untrack, the sync banner) and `AppSectionNav`'s group tabs and sub-tabs. List every consumer before
removing (L-094); each control has its D12 home. The `RegressionBadge`'s link to the regression execution moves to the
Overview health banner's CTA and the Regression tile; its label stays `regressionLabel`.

## 7. Tests and gates

**Folded from 58-03's As built (APIs in 58-03 §6):**
- Overview tiles are `StatTile {label, value, to}`; boxes are `SectionBox`; tables are `DataTable` + `DataTableRow
  {onOpen}`; markers are `HealthIcon` / `ResultLabel`; tone words on a tint use `text-<tone>-on-subtle`.
- Page-level empty states (a section with nothing yet: no features, no releases, never synced, no regression pack)
  pass `framed`; an empty state inside a box stays frameless (review m6).
- `Page` is 1160 px wide now (review m5): check the widest views here at 1160 px with the panel open — the story page
  grid, the Library and Executions tables, the Business Map canvas, the capture review page.
- **Clear every 58-06 allow-list entry** (`web/src/test/page-guard/allow-list.ts`) in the commit that migrates it:
  `ApplicationDetail` h1; `AnnotatablePreviewDialog`, `PulledChangeRequests`, `StageBuilderPage` colour (the white
  iframe canvas — move it to a token); `StageBuilderPage` h1 ×3, `StageWorkspaceHeader` h1, `TestDesignEntry` h1;
  tables in FeaturePage, StoriesTab, DocumentTable, ObjectWikiTable, CasesTable, TestCasePage, TestImpactTab,
  ComposeDialog, ContractForm, ExecutionPage ×2, ExecutionsView, LibraryView, RegressionView, BindingsCard, PlanPanel,
  UsersSection, StoryWorkspacePage; `StoryDesignChatPage` page (`layout="bleed"`).

**Folded from 58-04's As built (§9 "For 58-05 …"):**
- **The app panel** is the `app` entry in `shared/layout/panel-registry.ts`; replace its minimal body ("All
  applications" + the tracked apps) with §2's switcher, ⋯ menu and tree, built only from `PanelLabel`, `Row` and
  `Tree` (`panel-parts.tsx`). The body receives `pathname` (it sits outside the routed page): derive the app UUID and
  section with `matchPath`, not `useParams`.
- **Tree:** `Tree {label, nodes, activeId, badge, storeKey, onPick}`; use one shared `storeKey="app"` (localStorage
  `genesis.tree.app`), so a group closed in one application stays closed in the others (the mockup's single
  `b-app-tree` key); replaces §2's `genesis.app-tree`.
- **Canvas pages already declared** (`handle: CANVAS`): the Flow map, every stage workspace
  (`…/features/:featureId/:stage`) and the story design chat; add the handle to any other canvas page here.
- **Crumbs:** `PageHeader` shows the route trail by default; the Quality crumbs today use `appSectionPath(app,
  "testing", { view })` — switch them to the new per-child `?tab=` ids (§3) in `shared/layout/breadcrumbs.ts`; a
  feature trail already reads "<app> › Features › <feature>". The group crumb ("Summary", "Quality", "Operate") is a
  `ROUTES` entry with `to` pointing at the group's first section. A hand-made header renders `<PageCrumbs
  crumbs={usePageCrumbs()} />`.
- Hand-made overlays use `useEscape(open, close)`; a fixed bottom bar calls `useBottomBar(showing)` (the bell sits above
  it; Phase 57's `RecordingBar` already does).

**Folded from 58-05's As built (§7 "For 58-06 …"):**
- **Health:** `appHealth(app)` → `{tone, label, rank}` and `sortApps(apps, pinned)` from
  `@/features/applications/app-signals`, drawn as `<HealthIcon tone={h.tone} />` + `h.label`. `ApplicationDetail.
  application` has no typed `last_sync`: pass the list item to the switcher and the tree (or add the field to the
  type), never a second rule.
- **Switcher:** list apps with `sortApps(apps, usePins((s) => s.pinned))` (`@/stores/pins`), so pinned apps come
  first, as on Home; `SelectOption.icon` takes an `AppTile` if the switcher is built on the shared `Select`.
- **"Ask about this app" / "Ask about this capability":** `const ask = useAskInChat()` from
  `@/features/chat/first-message`; `ask({ text: aboutApp(text, app) })` (Overview) and, for a capability, the same
  with its own first line ("About the capability <name> of <app> (uuid <uuid>):"). One reader (`readFirstMessage`).
- **⋯ menu:** build it with the shared `MenuButton` (labelled action menu) added in 58-05.

- Vitest + jest-axe: the resolver for every old and new `?tab=` form; the switcher keeps the section; ⋯ menu (copy,
  untrack confirm); every badge from fixture states (L-083); each section page's empty, loading, error and populated
  states; every kept filter and action is still reachable (a list in As built, one test per item); drill-down pages
  select the right tree node.
- `npm run lint && npm run typecheck && npm test`, `npm run build`, commit `web/static/` (L-089).
- Real-browser probe of the Features, Library, Executions and Syncs tables at 1024 / 1280 / 1440 / 1920 px, light and
  dark, with the panel open and hidden; columns sized from the probe (L-090).

## Context manifest

```toml
areas    = ["web-shell", "features-stages", "stories-workbench", "browser-testing", "kb-sync"]
adrs     = ["ADR-027", "ADR-070", "ADR-071", "ADR-079", "ADR-081", "ADR-085", "ADR-093"]
lessons  = ["L-015", "L-034", "L-069", "L-083", "L-089", "L-090", "L-094", "L-109", "L-123"]
code     = ["genesis/web/src/features/applications/**", "genesis/web/src/features/testing/**", "genesis/web/src/features/test-design/**", "genesis/web/src/features/object-wiki/**", "genesis/web/src/features/features/**", "genesis/web/src/features/library/BusinessArtifactsTab.tsx", "genesis/web/src/features/workbench/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-57-test-flow-model.md", "tracker:dev-mockups/b-rail-and-panel.html"]
upstream = ["58-02", "58-03", "58-04", "58-05"]
```
