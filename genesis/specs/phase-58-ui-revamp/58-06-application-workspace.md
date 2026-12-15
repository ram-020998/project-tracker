# 58-06 — Application workspace: the section tree and every application page

> **Status:** BUILT 2026-12-15 (genesis-dev; review SHIP after one round, `reviews/58-06-review.md`). Drafted 2026-12-03. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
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

## 8. As built

**Base (for 58-09's `genesis-ctx check --since`):** genesis `2658ec80` (58-05's last commit; tree clean on master at
start). HEAD `396c8f08`. Other repos untouched.

**Commits (genesis master, local only; nothing pushed or tagged).** One commit per section, gates green after each.
- `68932ea9` §0 D22 health swap · `cd06dab3` §2–§3 panel, tree, `?tab=` resolver (AppSectionNav and TestingTab
  deleted) · `71320ca5` Overview · `8cf023ca` Business Map (+ the backend `uuids=` filter) · `4651184f` Object Wiki ·
  `29bc9f50` Features · `e0337518` Library · `6bb9fcfb` Regression · `51d1bc20` Executions · `c22745cd` Flow map ·
  `6ecfd2fc` Test Impact · `8a90e137` Setup · `4bd4b064` Syncs + Releases · `50cdb9d1` Business Artifacts ·
  `39c86a08` §5 drill-down pages · `749e30b7` §5 follow-up (the tailwind `doc-canvas` colour) · `6a21a091` §6 header
  removed · `af13f2da` web/static · `342fa59b` probe, probe-sized columns, `AppCrumbLabel` · `1f88659a` web/static ·
  `6720889c` review fixes (M1, M2, m1, m4, n2) · `d40bcadb` web/static · `8f280898` review n3 · `396c8f08` web/static.
- **n1 (commit hygiene):** `749e30b7` also carries the deletion of `testing/RegressionBadge.tsx` (staged early with
  `git rm`, swept into the next commit), so that one commit does not typecheck on its own: `ApplicationDetail` still
  imported it until `6a21a091`. History was not rewritten (local only; HEAD green).
- Every bundle commit checked with `git show --stat <sha> -- web/static` after the build settled, and a rebuild left the
  tree clean (L-089). Entry chunk `index-*.js` 2,800,267 B at the base → **2,828,063 B** (+27.8 KB, +1.0 %); the Flow
  map and the suite trend chart stay lazy (L-015).

**Changed.** 103 files (+5614 −2762) outside `web/static`.
- **Backend (deviation 1):** `genesis/kb/_object_reads_mixin.py` `search_objects(…, uuids=)` (a `json_each(?)` filter,
  de-duplicated, capped at `MAX_UUIDS = 500`); `genesis/api/applications.py` `list_objects(…, uuids: str | None)`. No
  new endpoint, no migration.
- **App panel and tree** (`features/applications/`): new `app-tree.ts` (`APP_SECTION_IDS`, `APP_TREE`,
  `APP_SECTION_META`, `DEFAULT_SECTION = "overview"`, `resolveTab`, `normalizedQuery`, `sectionOfPath`,
  `rememberSection` / `openingSection` (sessionStorage `genesis.app-section-by-group`), `sectionCrumbs`,
  `OLD_TESTING_VIEWS`); `AppPanel.tsx` (`AppPanelLead` "← Home", `Switcher`, ⋯ `RowMenu`, `Tree storeKey="app"`,
  `AppCrumbLabel`); `app-tree-badges.tsx` (`appTreeNodes`, `treeBadge`); `AppSectionHeader.tsx`; `appSections.ts`
  (`AppSectionProps {appUuid, detail, app?}`, `SECTION_BODIES`); `app-signals.ts` `healthKind()` beside `appHealth`
  (one rule), `appSectionPath(app, "flow-map")` → the Flow map route; `hooks.ts` `APP_LIST_POLL_MS = 15_000` (Home's
  `HOME_POLL_MS` aliases it), `useObjectsByUuid`.
- **Shell and parts:** `shared/layout/panel-parts.tsx` `Tree` gains `aside` (the Executions live link beside its row);
  `panel-registry.ts` `PanelDef.Lead`; `ContextPanel.tsx` renders it; `AppShell.tsx` mounts `AppCrumbLabel` on the app
  section; `breadcrumbs.ts` (the Quality crumbs on the new ids, the wiki trail Summary › Object Wiki, the design chat
  trail Home › <app> › <story>); `shared/ui/data-table.tsx` `DataTableRow` opens on Space as well as Enter;
  `shared/ui/icons.ts` `ChevronsUpDown`; tokens `--doc-canvas: #ffffff` + tailwind `doc-canvas`.
- **Section pages:** `OverviewSection.tsx` (new); `business-map/BusinessMap.tsx`, `nodes.tsx`; `object-wiki/ObjectWikiTab.tsx`;
  `features/FeaturesTab.tsx`, new `NewFeatureButton.tsx`, `stage-bar.ts`; `testing/LibraryView.tsx`, `RegressionView.tsx`,
  `flow/PacksSection.tsx` (`PassFailBar`), `flow/hooks.ts` (`usePackRuns`), `flow/flow-logic.ts` (`runTotals`),
  `logic.ts` (`nextRegressionRun`), `ExecutionsView.tsx`, `grid.tsx` (`SortTh` on `DataTableHeader`), `SetupView.tsx`,
  `UsersSection.tsx`, `flow/FlowMapPage.tsx`, `paths.ts` (`testingViewPath` builds `?tab=<view>`; `TESTING_VIEWS`
  re-exports `OLD_TESTING_VIEWS`); `test-design/TestImpactTab.tsx`; `AppSectionViews.tsx` (Syncs, Releases);
  `library/BusinessArtifactsTab.tsx`, `documents/DocumentTable.tsx`; `chat/first-message.ts` `aboutCapability`.
- **Drill-down pages:** DataTable in `features/FeaturePage.tsx`, `StoriesTab.tsx`, `test-design/CasesTable.tsx` (a
  retired case on `bg-surface-2`), `TestCasePage.tsx`, `testing/ComposeDialog.tsx`, `ContractForm.tsx`,
  `ExecutionPage.tsx` (the expand control is a chevron button with `aria-expanded`), `flow/BindingsCard.tsx`,
  `flow/PlanPanel.tsx`, `workbench/StoryWorkspacePage.tsx`; h1 → h2 in `StageBuilderPage.tsx` (×3) and
  `TestDesignEntry.tsx`; `StageWorkspaceHeader.tsx` on `PageHeading` over `bg-surface-1`; `bg-doc-canvas` in
  `AnnotatablePreviewDialog.tsx`, `PulledChangeRequests.tsx`, `StageBuilderPage.tsx`; `workbench/StoryDesignChatPage.tsx`
  `Page layout="bleed"` with the trail; `StoryDesignWorkspace.tsx` toolbar `bg-surface-1` (was `/80` + blur).
- **Removed:** `AppSectionNav.tsx`, `testing/TestingTab.tsx` (+ `testingTab.test.tsx`), `object-wiki/ObjectWikiTable.tsx`,
  `testing/RegressionBadge.tsx`; `ApplicationDetail`'s header card, stats, Refresh / Full sync / Untrack and sync bar.
- `test/page-guard/allow-list.ts`: every 58-06 entry removed, each in the commit that migrated its page; the 58-06
  section is empty.
- Probe: new `scripts/probes/phase58-06-workspace.mjs` (`--quick` for two widths, light only).

**Tests and counts.** Web vitest **127 files / 1813 tests**; lint 0 errors, 20 warnings (the base count); `tsc` clean;
`npm run build`. Backend: full pytest **2982 passed, 5 skipped, 1 deselected** (`test_config.py::
test_server_readiness_probe`, an environment probe) after the only backend change; new
`tests/test_applications_api.py::test_objects_by_uuids_returns_exactly_those_past_the_page_cap` (past the 100-row cap,
empty list, missing uuid, de-duplication, type filter); `ruff check genesis` clean.
- New test files: `AppPanel.test.tsx` (36), `overview.test.tsx` (18 cases), `syncs.test.tsx` (11), `business-map/businessMap.test.tsx`,
  `features/featuresTable.test.tsx` (11), `test-design/testImpact.test.tsx` (7), `library/businessArtifacts.test.tsx` (4),
  plus `test/fixtures/app-detail.ts` (`appDetail(uuid, name)`, the recorded detail). Rewritten or extended:
  `appSections.test.tsx` (every old and new `?tab=` form), `applications.test.tsx` (the headerless page),
  `objectWiki.test.tsx`, `library.test.tsx`, `regression.test.tsx`, `executions.test.tsx`, `setup.test.tsx`,
  `FlowMapPage.test.tsx`, `testDesign.test.tsx`, `breadcrumbs.test.tsx`, `page-parts.test.tsx` (Space on a row),
  `phase49.test.tsx` (the header badge block removed: its states are the Overview banner's).
- Regression tests that fail on the old code (checked by reverting the fix): the list polling (M1), the cleared object
  staying listed and re-checkable (M2), Run off with nothing checked and a new selection dropping the result (m1).

**Real-browser probe (L-090).** `node scripts/probes/phase58-06-workspace.mjs` → `/tmp/genesis-probes/phase58-06-workspace/`
(`result.json` + 144 screenshots): Features, Library, Executions, Syncs, the story page, the Business Map (both views,
and its flow canvas as an element shot, since `<main>` scrolls on its own) and the capture review page, at 1024 / 1280 /
1440 / 1920 px, light and dark, panel open and hidden. Exit 0: no sideways page scroll, one h1 per page, the page column
≤ 1160 px (1160 at 1920 with the panel open), and the tree selects the right node (story → Features, capture review →
Library, Business Map → Business Map) wherever the panel is inline. At 1024 the panel is an overlay, so "open" and
"hidden" measure the same column (952 px). Columns sized from each column's widest one-line content (text and inline
boxes under `nowrap`):
- Library: Key 104, Area 120 ("banking-details"), Role 152 ("compliance_officer"), Status 80 ("Retired"), Used by 136
  ("used in 12 places"), Last run 144 ("about 2 hours ago"); Name takes the rest (150 px at 1024, 318 at 1440 with the
  panel, 358 without). A long name wraps at 1024 (5 of 9 rows taller than one line), one at 1440.
- Executions: Started by 160, When 156 ("about 11 hours ago" on one line; it wrapped at 132), Result 192 ("11 passed ·
  2 failed · 1 blocked"); What ran takes the rest.
- Syncs: Started 192 (185 needed), Kind 124; Features: Updated 168 (165 needed). The Feature name truncates with a
  title at 1024 and 1280-with-panel (2 of 8 rows).
- Kept as they were (bodies keep today's layout, §5): the story page's Objects changed table keeps its 600 px floor
  (54-12 probe) and scrolls inside the DataTable's own box at 1024 (581 px) and at 1280 with the panel (587 px); the
  Business Map flow canvas (fitView minZoom 0.4, unchanged) shows 4 of 6 stages at 1024 and pans to the rest (the
  chevron row above lists all six). The probe lists the first in `EXPECTED_BOX_SCROLL`.
- Found and fixed by the probe: a drill-down page opened directly read "Application" in its trail (`AppCrumbLabel`).
  Probe-only artefact: Playwright's init script runs in every frame, so it now skips the sandboxed report iframe.

**Review.** `specs/phase-58-ui-revamp/reviews/58-06-review.md`. Round 1 NEEDS_CHANGES (M1, M2, m1–m4, n1, n2); round 2
**SHIP** (n3 new, fixed in `8f280898`). Fixes:
- **M1** the workspace's health, the tree's live dots and the Overview banner read `GET /applications`, which did not
  poll here, so they never saw a sync or an execution end (the old header followed the polling sync status). Fix:
  `AppCrumbLabel` (mounted on every app page, panel shown or not) calls `useApplications(APP_LIST_POLL_MS)`, and the
  Syncs page re-reads the list on a sync's start/end edge. Residual: an execution's dot clears up to 15 s after it
  ends, as on Home.
- **M2** Test Impact rebuilt the changed-objects list from each re-analysis, so a cleared object vanished. Fix: the
  source's analysis (`analysed {key, changed}`) is kept apart from the latest result, set only from an Analyze or
  arrival request's settled data; re-checking all re-sends the source request. The MSW stub now mirrors
  `changed_from_objects` (exactly the posted objects, "picked").
- **m1** Run is off with nothing checked; a new source, sync, story, objects or depth drops the old result. **m4** a
  test for Space on a row. **n2** one list of the old Testing view ids. **n3** the request key sorts its fields.
- **m2 (open, needs the user's yes):** the Library's Kind sort is gone (see D10 below). **m3:** this As built.

**Before → after: every view, filter and action, with its test.**
- *Old header (ApplicationDetail):* name h1 → the panel switcher (`AppPanel` "shows the app's tile, name and health…")
  and each section's h1 (`applications` "58-06 §6: the app page draws no header of its own…"); release badge →
  Overview's header line linked to Releases (`overview` "58-06 §6: the current release…"); RegressionBadge's link →
  the Overview banner CTA (`overview` "regression failed: … the execution link", "regression error, blocked and
  running…") and the Regression Latest run tile (`regression` "has the page header … the three tiles…"); stats →
  Overview tiles (`overview` "four tiles link to their sections"); Refresh → Syncs "Sync now" (`syncs` "Sync now sends
  mode auto"); Full sync + confirm → Syncs "Full refresh" (`syncs` "Full refresh opens today's confirm…"); Untrack +
  confirm → ⋯ (`AppPanel` "Untrack opens today's ConfirmDialog…"); new Copy app UUID (`AppPanel` "Copy app UUID…");
  sync-in-progress bar → the Overview banner (`overview` "syncing…", "a sync running behind a worse state…";
  `applications` "a running sync shows on the Overview's banner…").
- *AppSectionNav and the Testing tab:* group tabs, sub-tabs and the Library / Regression / Executions / Setup switch +
  Flow map button → the tree (`AppPanel` "lists Summary · Features · Quality · Operate · Business Artifacts…",
  `appSections` "lists the tree in the mockup's order…"); every old `?tab=` / `?tab=testing&view=` link resolves
  (`appSections` FORMS, "an old form is rewritten…", "?tab=flow-map goes to the Flow map route").
- *Overview:* tiles Objects (+ bundled) / Bundles / Orphaned / Dependencies → Open features, Stories in progress,
  Objects (+ "n bundled"), Bundles, each linked; the orphaned figure and the dependency total kept (`overview` "keeps
  today's Top bundles … and the orphaned figure", "most depended on…"); Objects by type → top six + Other; new Most
  depended on, Ask about this app, New feature, health banner (`overview`, every state).
- *Business Map:* header strip (domain, summary, coverage, credits, source sync, generated, Regenerate), stale banner,
  Value stream | Capabilities, the per-stream buttons (now a "Value streams" segmented control), Clear focus, both
  canvases, the stage and capability dialogs with Highlight its stages, absent / generating / failed — all kept
  (`businessMap` tests of the same names); new chevron board, capability cards, the capability box from one `uuids=`
  read, Ask about this capability.
- *Object Wiki:* search, type and change filters, five sorts both ways (now Sort by + a direction button), Clear
  filters, empty and error states kept (`objectWiki` "keeps today's type and change filters", "keeps today's five sorts
  and both directions", "no match → … Clear filters resets"); a row now selects the object and its ledger shows beside
  it; the object page opens from "Open full history" (`objectWiki` "Open full history opens the object's page").
- *Features:* count, create (button now "New feature", same dialog), row → feature page, empty state kept
  (`featuresTable` "New feature: today's dialog…", "a row opens the feature page", "no features: the framed empty
  state…"); cards → a table with the stage bar.
- *Library:* search, area, role and status filters, kind filter (now All · Actions · Data setups chips, `?kind=` kept),
  N of M, sortable Key / Name / Area / Role / Status / Used by / Last run, pager, New action, New data setup (write or
  compose), Record workflow, Captures, RecordingBar (`library` "58-06: All · Actions · Data setups…", "keeps today's
  area, role and status filters and the search", "has the header … with Record workflow, New data setup and New
  action", "the Captures panel is a SectionBox above the grid", "starts a recording…"); **the Kind column and its sort
  are gone** (kind is a line under Name).
- *Regression:* Phase 57 packs (strips, coverage, ride-along, schedule link, Run pack, create / retire / remove flow)
  and the Phase 51 suite (notes, latest, trend, members with search and data-setup filter, Add reference, New
  regression scenario, Run now, reorder) kept (`packs` tests; `regression` "the search and the data-setup filter…",
  "Run now lists the not_run scenarios…", "an empty suite … disables Run now"); new tiles and the Failing box
  (`regression` "Failing (suite run)…", "Failing (pack run)…").
- *Executions:* kind (incl. Regression pack) and status filters, search, N of M, every sort, paging, 200+ cap, row
  → execution page on click, Enter and Space (`executions` tests of the same names).
- *Flow map:* toolbar (trail, Map / List, search, overlays), inspector, keyboard model, Re-index, `?scenario=` kept
  (`FlowMapPage` tests).
- *Test Impact:* Objects / Story / KB sync, pickers, 1–5 hop depth, Analyze, run impacted tests, the full result,
  `?object=` pre-pick kept (`testImpact` "keeps today's sources and the 1–5 hop depth…", `testDesign` source tests);
  new: the latest sync analysed on arrival, checkboxes, the Impact box (`testImpact` M2 / m1 tests).
- *Setup:* site path and browser, test users (grid, search, edit), schedule pointer, runtime + Install Chromium,
  workspace jobs kept as SectionBoxes (`setup` tests); new readiness rows and checklist ("each readiness problem is a
  warning row at the top…").
- *Syncs / Releases:* the run link, Hub version, fallback reason, export warnings, skipped objects (now a row
  expansion), never synced kept; new cadence line (`syncs` tests). Releases: label, tagged time, notes, current
  (`syncs` "one card per release…").
- *Business Artifacts:* Sync all, Add documents, the five columns, row → document, Sync / Unlink / Remove
  (`businessArtifacts` tests).
- *Drill-down pages* select their tree node (`appSections` "the breadcrumbs name the same section as the tree on every
  drill-down page…"; the probe) and keep their bodies; the capture review page keeps its border-dimming rule.

**Decisions and deviations.**
1. *Backend `uuids=` (deviation from a web-only change):* the Business Map's evidence list cannot be joined
   client-side past the objects route's 100-row cap; an optional parameter on the existing route, no new endpoint
   (review: accepted).
2. ⋯ is the shared `RowMenu` (the icon trigger), not `MenuButton` (the labelled variant) as §7 said.
3. Executions live dot is a link beside its tree row (`Tree aside`), never a link inside a link.
4. Library "Last run" reads Passed / Failed / Errored + time: `last_replay` carries only `status`, not the outcome +
   cause words §4 hoped for.
5. `DataTableRow` opens on Space as well as Enter (the old grids did; tested).
6. The release badge's home is Overview's header line ("Current release <link>").
7. Old `?tab=` forms are rewritten once (history replace), keeping every other param; a group crumb opens the section
   last used in that group this session.
8. The Overview banner's failed-sync reason is the sync-status run's `detail` (kb_syncs stores none); every regression
   state's CTA is its execution.
9. Business Map nodes dim by border, not opacity (L-123); the view switch moved to the page header.
10. **D10 deviation, awaiting the user's yes (review m2):** the Library's Kind sort is gone with its column; the kind
    chips still separate actions from setups. If the answer is no, restoring `SortTh col="kind"` is a small follow-up
    with its own test.
11. The story table floor and the flow canvas fit at 1024 were kept as they were (above).

**Lesson candidates.**
- *Moving a live indicator moves its refresh too* (M1, a recurrence of 58-05 review M1): the old header's sync line
  followed a polling read; its new homes read a list that nothing refreshed here. When a status moves to another
  source, check that source's refresh on every page that shows it, and test the end transition.
- *A stub that answers every request the same hides a UI built from the latest response* (M2; L-083/L-011 family):
  make a stub answer from what was posted.
- *TanStack v5 drops a per-call `mutate(…, {onSuccess})` when a later `mutate` supersedes it:* derive from
  `data` + `variables` instead.
- *Stage by file, and look at `git status` before each commit* (L-056 family): `git add web/src` missed
  `web/tailwind.config.ts`, and an early `git rm` rode along in the next unrelated commit.
- *Probe recipe:* Playwright's `addInitScript` runs in every frame, a sandboxed iframe included; guard storage writes
  with `window === window.top`. `<main>` scrolls on its own, so shoot tall boxes as elements.

**Code-map changes.** `features/applications/`: `app-tree.ts` (the one `?tab=` resolver, the tree, section meta and
crumbs), `AppPanel.tsx` (the app panel: Lead, switcher, ⋯, tree; `AppCrumbLabel` keeps the list polling and names the
app in trails), `app-tree-badges.tsx`, `AppSectionHeader.tsx`, `appSections.ts` (`SECTION_BODIES`), `OverviewSection.tsx`;
`features/features/NewFeatureButton.tsx`, `stage-bar.ts`; `scripts/probes/phase58-06-workspace.mjs`. Gone:
`AppSectionNav.tsx`, `testing/TestingTab.tsx`, `object-wiki/ObjectWikiTable.tsx`, `testing/RegressionBadge.tsx`.
Backend: `search_objects(uuids=)` / `GET /applications/{uuid}/objects?uuids=`.

**For 58-07 / 58-08 / 58-11 / 58-09.**
- *58-07 (Runs, Schedules, Catalog):* a section panel body gets `pathname` and derives its ids with `matchPath`;
  `PanelDef.Lead` puts a back link in the header row; `Tree aside` takes a control beside a row. A page that shows a
  live list state needs a polling observer while it is open (M1). `DataTableRow` now opens on Space.
- *58-08 (Settings):* the only 58-06 link into Settings is Setup's "Settings → Environments" for the QA environment;
  keep that route.
- *58-11:* the Phase 56 probe `scripts/probes/phase56-app-page.mjs` reads the removed header (`data-probe=app-header`)
  and no longer runs; the 58-06 probe replaces it.
- *58-09 (live acceptance):* on the fleet, check (1) a real sync ending while Syncs or Overview is open clears the
  banner, the switcher and the tree dot (≤ 15 s; at once from Syncs); (2) the Business Map capability box on a real
  map (evidence lists under 500 uuids); (3) the Regression Failing box for a real pack run's steps; (4) the panel's ⌘\
  and overlay in a real browser; (5) both themes on every section; (6) the user's answer on the Library Kind sort.

## Context manifest

```toml
areas    = ["web-shell", "features-stages", "stories-workbench", "browser-testing", "kb-sync"]
adrs     = ["ADR-027", "ADR-070", "ADR-071", "ADR-079", "ADR-081", "ADR-085", "ADR-093"]
lessons  = ["L-015", "L-034", "L-069", "L-083", "L-089", "L-090", "L-094", "L-109", "L-123"]
code     = ["genesis/web/src/features/applications/**", "genesis/web/src/features/testing/**", "genesis/web/src/features/test-design/**", "genesis/web/src/features/object-wiki/**", "genesis/web/src/features/features/**", "genesis/web/src/features/library/BusinessArtifactsTab.tsx", "genesis/web/src/features/workbench/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-57-test-flow-model.md", "tracker:dev-mockups/b-rail-and-panel.html"]
upstream = ["58-02", "58-03", "58-04", "58-05"]
```
