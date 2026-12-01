# 56-01 — Findings: UI modernisation and consistency fixes

> **Status:** SPEC-DRAFTED 2026-11-25 — Q&A complete: decisions D1–D15 (§5), defaults F1–F9 (§4, all confirmed);
> D16–D25 from the 56-02 mockup review (2026-11-26); D26–D28 after 56-05; D29–D32 after 56-03; D33 during 56-04; D34–D36 after 56-04; D37 after 56-11; D38–D39 after 56-06; D40 after 56-07; D41–D42 after 56-08; D43–D46 after 56-09 round 1; D47 after 56-12 (2026-11-28). Parent: `specs/phase-56-ui-modernisation.md`.
>
> What was researched and decided before the spec set is written: the request as the user stated it, the code as it is
> today, the external research, the proposed design, the open questions, and every decision.

---

## 1. The request (as stated by the user, 2026-11-25)

Phase 56 adds no feature. It modernises the look of the app and fixes small UI and behaviour issues across it.
Mockups come first; the user approves them before any implementation.

**Redesigns (mockups first)**

1. **Home page.** Applications become the centre of the page (up to 10 applications). KPIs move to a quieter place so
   the page looks clean. The hero banner is redesigned to look more modern, and so are the two smaller brand areas:
   the one in the left navigation and the small section at the bottom of the navigation. The page should read as an
   Appian tool, for example a faint, tilted Appian logo as a backdrop (the user supplies the logo file).
2. **Application page.** The tab bar has grown and will keep growing; it needs a navigation pattern that scales and
   looks neat and modern.
3. **Memory page.** The memory graph looks dated: modernise and enhance it, and make browsing memories easier.

**Shared components**

4. **Date and time pickers.** Genesis-owned date and time picker components replace the native browser pickers on the
   Schedules and Memory pages.
5. **Dropdowns.** The remaining native `<select>`s (Runs page, Documents library, chat model picker) move to the
   Genesis custom dropdown.
6. **Confirm dialogs.** Every browser `confirm()` pop-up (seen on delete actions) becomes the Genesis dialog.

**Small fixes**

7. **Catalog → Agents tab** matches the Skills and Workflows tabs: no instruction text; search bar on one row with
   **New agent**; the All / Installed / Available filter (no library agents exist yet, but they will).
8. **Feature → Activity tab** filter pills use the Genesis filter style used on the Runs page.
9. **Delete protection:** hide the delete icon for system-installed workflows, skills, MCPs, CLIs and agents.
10. **Runs grid:** remove the "Current node" column.
11. **Settings → CLI tab:** drop the separate "App and browser testing" card; show Playwright Appian (`apwt`) as a CLI in
    the list with its details in that CLI's detail panel.
12. **HTML document preview** shows raw tags instead of rendering the document: fix it.

## 2. The code today (read 2026-11-25)

Paths: `genesis/` = `/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis/genesis/`; `web/` = `genesis/web/src/`.

### 2.1 Home page and app shell

- `/` redirects to `/applications`; `ApplicationsPage` (`web/features/applications/ApplicationsPage.tsx`) is Home (nav
  label "Home", `web/shared/layout/nav.ts:16`). Order: `WelcomeHero` (`:~118-145`, `grad-brand` banner, two floating
  translucent circles, greeting, app count, white "Add application") → `OverviewSection`
  (`web/features/overview/OverviewPage.tsx:49-80`: `SegmentedControl` range Today/7 Days/30 Days/All, `AutoRefreshChip`
  15 s, `MetricsGrid` `:90-102` = Total Runs, Success Rate, Avg Duration, Credits Used, `TrendSection` `:104-120` "Runs
  over time"; data `useHome()` → `GET /home`, `genesis/api/home.py`) → applications grid (`sm:2 lg:3`; card = gradient
  icon tile, name, mono uuid, release `Badge`, three `Stat`s objects/bundles/orphaned, last sync badge + relative time;
  `useApplications()` → `GET /applications`, `genesis/api/applications.py`) → `AddApplicationDialog`.
- Shell (`web/shared/layout/AppShell.tsx`, `Sidebar.tsx`, `TopBar.tsx`): sidebar `w-[248px]` / `w-16` collapsed (local
  state `AppShell:22`, not persisted). **Top** (`Sidebar.tsx:39-55`): `grad-brand` tile with `GenesisLogo`, "Genesis",
  `HealthDot` + environment — **bug:** `AppShell` never passes `health`/`environment`, so it shows "unknown" / "None".
  Nav "Workspace" (ADR-049 items) + "System" (Settings). **Bottom** (`:69-80`): `grad-brand` card "Genesis v0.84.0",
  "Agentic SDLC orchestrator", hidden when collapsed. `Sidebar.tsx`/`NavRow` still use `bg-primary/10`, which generates
  no CSS (L-123).
- Assets: no `public/`, no image files; `GenesisLogo` is an inline SVG with a hard-coded gradient (`shared/ui/logo.tsx`,
  also the favicon data-URI in `index.html:9-17`). No Appian asset.

### 2.2 Application page

`web/features/applications/ApplicationDetail.tsx`: header (`:79-107`) gradient tile, name, release `Badge`,
`RegressionBadge`, uuid; Refresh, Full sync (confirm `Dialog`), Untrack (`Dialog`, `:143-174`). Tabs by `?tab=`
(`:34-57`, `replace`, default `business-map`), shared Radix `Tabs` with underline style (`shared/ui/tabs.tsx`), 9 tabs
(`:121-140`): Business Map, Overview, Object Wiki, Features, Test Impact, Testing, Syncs, Releases (placeholder),
Business Artifacts. Sub-routes outside the tabs (`app/router.tsx:~96-110`): features, stories, wiki objects, test cases
and scenarios, testing actions/setups/case-scripts/executions; `…/wiki` → `?tab=object-wiki`.

### 2.3 Shared primitives and tokens

- `shared/ui`: `Tabs`, `Card`, `SectionCard`, `StatusHeader`, `MetricCard`, `SegmentedControl`, `chip.tsx`
  (`FilterChip`, `CategoryChips`, `ToolChipRow`, `AutoRefreshChip`), `Popover`, `RowMenu`, `MultiSelect` (search,
  groups, chips), `Select` (Radix DropdownMenu; `value`, `onChange`, `options {value,label}[]`, `ariaLabel`,
  `placeholder`, `size`; no search/groups/disabled), `Dialog`/`Drawer`, `DataTable`, `DefinitionList`, `Timeline`,
  `TimeInput` (HH:MM spinbuttons), `toast`, `logo`. `EmptyState`/`ErrorState`/`LoadingState` in `shared/feedback/`.
  **No** DatePicker, Combobox or AlertDialog. `ConfirmDialog` lives in `features/settings/components/manager/` (used by
  Agents, chat `SessionList`, schedules, CLI tab).
- Tokens (`styles/tokens.css`, `tailwind.config.ts`): `--bg`, `--surface-1/2/3`, `--border(-strong)`, `--fg(-muted,
  -subtle)`, `--primary` (= `--brand` `#4f46e5`), `--secondary`, `--accent`, status colours with `-subtle`, `--focus`,
  `--mem-*`; `--grad-brand(-soft)` from `--primary` via `color-mix` (`:53-54`, dark `:117-118`); radius sm 6 → 2xl 22;
  `shadow-e1/e2/e3`, `--shadow-nav`; Poppins/Inter, JetBrains Mono; `anim-fade-up`, `float-slow`, `hover-lift`;
  `.theme-dark` overrides, Tailwind `darkMode: ["class", ".theme-dark"]`.
- Deps (`web/package.json`): Radix dialog/dropdown-menu/popover/tabs/tooltip/switch/…; `date-fns` 4.1.0; `@xyflow/react`,
  `@dagrejs/dagre`, `elkjs`, `d3-force/drag/selection/zoom` 3. Not present: `react-day-picker`, `cmdk`,
  `@radix-ui/react-select`.
- Mockups: `/dev/phase-54`, `/dev/phase-55` are lazy routes (`app/router.tsx:~37-42`, `:~118-124`); code in
  `web/dev/mockups/phase5x/` (`PhaseNNMockups.tsx`, `frame.tsx`, `fixtures.ts`, per-screen files, a test).

### 2.4 Native controls and browser dialogs

- Native date inputs (3): `memory/MemoryWorkspace.tsx:65` ("As of", ISO date → `at` of `/memory/graph`),
  `schedules/ScheduleWizardPage.tsx:465` (once date), `:531` (end date). Times: `TimeInput` at `:417,457,458,466`.
- Native `<select>` (7): listed in D3. The Runs page filter is already the custom `Select` (`runs/RunsPage.tsx:89`)
  but passes `aria-label` where the prop is `ariaLabel` (also `features/StoriesTab.tsx:155,158`).
- Browser dialogs: `window.confirm` only at `memory/MemoryInspector.tsx:66` (re-scope) and `:70` (delete); no `alert`
  or `prompt` anywhere.

### 2.5 Memory page

`memory/MemoryWorkspace.tsx`: `SplitPane` (main 64 % + `MemoryInspector`), views Graph | List | Review. Graph
(`MemoryGraph.tsx`, `graph.ts`): d3-force (link 95/0.4, charge −320, collide), d3-zoom 0.3–3, SVG via React re-rendered
on every tick, all nodes drawn (no cap), shape/colour by kind from `--mem-*`, radius by degree, labels cut at 22 chars,
dotted "starfield" background, no edge labels or arrows, inline-styled zoom buttons and legend. List (`MemoryList.tsx`):
hand-rolled table, search, scope `SegmentedControl`, type toggle buttons, bulk Pin/Verify/Archive, `page_size` 100, no
dates, no sort. Inspector edits text/summary/importance/type/tags. API (`lib/api/memory.ts`, `genesis/api/memory.py`):
`GET /memory`, `/memory/{id}`, `/memory/review`, `/memory/graph`, `/memory/entities`, `POST /memory`, patch, flag,
remove, bulk.

### 2.6 Small-fix surfaces

- **Catalog** (`web/features/catalog/`): `CatalogPage.tsx:34-60`; Workflows (`WorkflowsTab.tsx:59-80`) and Skills
  (`skills/SkillsTab.tsx:54-66`) have one filter row (SearchInput + All/Installed/Available `SegmentedControl` [+ New
  skill]); Agents (`agents/AgentsTab.tsx:243-258`) has a description + New agent row, a search row only when agents
  exist, no status filter. Agents come from `/custom-agents*` (`genesis/api/custom_agents.py:73-125`,
  `genesis/agents/store.py`, table `custom_agents` from m0030); no `source` field; no library agents.
- **Delete paths:** workflow `DELETE /library/{id}` (`api/catalog_routes.py:94` → `dist/install.py:92`, never
  refuses; `/catalog` items carry no system flag, `:38-45`); skill `DELETE /skills/{id}` (`api/skills.py:187`,
  `source: library|local`); MCP `DELETE /config/mcp-servers/{name}` and CLI `DELETE /config/clis/{name}`
  (`api/config_routes.py:133,182`; curated-only name → 200 no-op; the UI hides Delete via `tier`,
  `McpDetail.tsx:91`, `CliDetail.tsx:32`); agent `DELETE /custom-agents/{id}`. Schedules already refuse system rows
  (`ScheduleForbidden`).
- **Runs grid** (`runs/components/RunsTable.tsx:37-43`): Status, Workflow, Run, **Current node** (`:40`, cell `:68`,
  raw `cursor`), Started, Duration, Actions.
- **Feature Activity** (`features/ActivityFeed.tsx:53`): `CategoryChips` (separate bordered buttons, active `bg-fg
  text-bg`, `chip.tsx:49-54`) vs Runs' `SegmentedControl`.
- **Settings → CLI** (`settings/components/cli/CliTab.tsx`): list from `useCliResources()` (`settings/hooks.ts:364-390`)
  via `ResourceManager`; detail `CliDetail.tsx`; `<TestingRuntimeCard />` at `:46` (title "Appian browser testing",
  body `testing/setup/RuntimeStatus.tsx:23-76`, data `GET /config/testing/runtime`, `api/testing.py:115`,
  `testexec/runtime.py`, `testexec/vendor.py`). `genesis-workflows/cli-registry.json` has `erd-gen`, `gws`, `sail` only.
- **HTML preview:** `api/_shared.py:12-37` has no `html` in `_PREVIEW_KIND` → `"text"`, media type
  `application/octet-stream`; `GET /runs/{id}/artifacts/{name:path}` (`api/run_routes.py:340-355`) returns JSON with
  `preview_kind`, 256 KB preview cap; `documents/DocumentPreview.tsx:13-27` handles markdown/mermaid/json/csv/text →
  default `CodeBlock`. Same component in `chat/SessionOutputs.tsx:23`.

## 3. Research

- **Date picker:** shadcn's Date Picker composes a Button, a Popover and a `react-day-picker` Calendar
  ([shadcn Date Picker](https://ui.shadcn.com/docs/components/radix/date-picker)). `react-day-picker` latest is 10.0.2,
  MIT, dependencies `date-fns ^4.1.0` and `@date-fns/tz` ([npm registry](https://registry.npmjs.org/react-day-picker/latest)).
  KiroCrew uses native date/time inputs (`KiroCrew/website/src/components/JobForm.tsx:921-925`), so it is no model here.
- **Many tabs:** past about 7–8 tabs, consider a sidebar or vertical navigation
  ([uxpatterns.dev](https://uxpatterns.dev/patterns/navigation/tabs)); mature products pair a top bar for global context
  with a sidebar for sections ([saasui.design](https://www.saasui.design/blog/saas-navigation-ux-patterns)). KiroCrew's
  Settings uses a grouped left rail (`KiroCrew/website/src/pages/SettingsPage.tsx:99-133`).
- **Home / dashboard:** 2026 guidance favours dashboards that surface what changed and what needs action over a wall of
  equal cards ([uxmagic.ai](https://uxmagic.ai/blog/dashboard-ui-trends-2026)); bento layouts work when items differ in
  importance and the most important gets the largest tile
  ([saasframe.io](https://www.saasframe.io/blog/designing-bento-grids-that-actually-work-a-2026-practical-guide)).
  KiroCrew has no home dashboard; its only brand art is three faint `color-mix` radial gradients
  (`KiroCrew/website/src/index.css:159-168`).
- **Memory graph:** WebGL libraries (Sigma, reagraph) target large graphs
  ([reagraph](https://reagraph.dev/)); KiroCrew's memory graph uses Sigma with a one-shot, time-capped d3-force layout
  and a legend that filters (`KiroCrew/website/src/pages/overview/MemoryGraphTab.tsx`, `pages/knowledge/KnowledgeGraph.tsx:25-60`).
- **Confirm:** KiroCrew replaced native `confirm()` with an awaited `useConfirm()` (`KiroCrew/website/src/components/ConfirmDialog.tsx:1-40`).

*(Content from web sources was rephrased for compliance with licensing restrictions.)*

## 4. Defaults (confirmed by the user, 2026-11-25)

| # | Default |
|---|---|
| F1 | `DatePicker` is built on `react-day-picker` **10.0.2** (pinned exactly), MIT, with the existing Radix Popover; its deps `date-fns ^4.1.0` (already 4.1.0) and `@date-fns/tz`. Reason: its keyboard grid and screen-reader support would otherwise be rebuilt by hand. |
| F2 | `ConfirmDialog` moves to `shared/ui` (all imports updated); the two `window.confirm` calls go. An ESLint guard (`no-restricted-syntax` / `no-restricted-globals`) bans `confirm`/`alert`/`prompt`, a raw `<select>`, and `<input type="date|time|datetime-local|month|week">` outside `shared/ui`. |
| F3 | Catalog → Agents: one row = SearchInput + All/Installed/Available + New agent; the description goes; the row always shows. Installed = the user's agents (+ installed library agents later); Available = library agents not installed, empty state "No library agents yet". |
| F4 | Runs grid: "Current node" column removed; the remaining widths set from a real-browser probe at several widths (L-090). |
| F5 | Mockup gate (56-02): lazy `/dev/phase-56`, stub data with real value shapes (L-083), the D15 colour toggle, light + dark at 1280/1440/1920. 56-06..56-08 start only after the user approves; each requested change becomes a decision here and is folded into those sub-specs first. 56-03/56-04/56-05 do not depend on the mockups and may be built during the review. |
| F6 | No DB migration: the D12 counts are computed on read; the D5 agent `source` is `custom` for every stored row. |
| F7 | One release: genesis **v0.85.0**; genesis-workflows and playwright-appian unchanged (the system-workflow list is in genesis). **Amended by D33:** genesis-workflows **v0.29.0** follows, adding the `skills` key; playwright-appian is still unchanged. |
| F8 | Sub-specs: 56-01 findings · 56-02 mockups · 56-03 shared controls · 56-04 small fixes · 56-05 HTTP API · 56-06 home + navigation · 56-07 application page · 56-08 memory · 56-09 review & acceptance · 56-10 release & onboarding. |
| F9 | Two ADR texts in `adr-drafts.md`, filed at the release: **ADR-091** (system items cannot be deleted; backend refuses 409; one list in code) and an **ADR-027 amendment** (Genesis-owned controls only: no native select, date/time input or browser dialog; lint-guarded). Confirmed at the 56-02 review (D24). |

## 5. Decisions

| # | Decision | Reason |
|---|---|---|
| D1 | The §1 restatement is the scope. Shape: three build sub-phases — **A** mockups (home, nav brand areas, application page, memory, date/time picker) ending at the user's approval; **B** shared components and small fixes (items 4–12); **C** the three redesigns built from the approved mockups — plus the mandatory findings, API, review & acceptance and release sub-specs. | User confirmed the restatement and the A/B/C split, 2026-11-25. |
| D2 | The Appian mark comes from the user's file `/Users/ramaswamy.u/Documents/logo/unnamed.png`: a 512×512 PNG showing the white Appian "a" on a solid blue square. The dev traces the white "a" into an inline SVG component (`AppianMark`, filled with `currentColor`) in `web/src/shared/ui/`. That way the backdrop can be tinted with a token and kept faint in both themes. The PNG itself is not shipped. | User supplied the file, 2026-11-25. An inline SVG scales cleanly and follows the theme, which a PNG cannot do. The repo has no image assets today; `GenesisLogo` is already an inline SVG (`shared/ui/logo.tsx`). |
| D3 | The Runs page workflow filter (custom `Select`, `shared/ui/select.tsx`) is the target look. Replace all 7 native `<select>`s with it: chat model picker (`chat/Composer.tsx:209`), chat launch dialog (`chat/LaunchDialog.tsx:75`), Documents library Source/Status (`library/LibraryPage.tsx:142`), Catalog Role filter (`catalog/WorkflowsTab.tsx:69`), launch form environment (`catalog/LaunchForm.tsx:108`) and enum fields (`catalog/LaunchFields.tsx:36`), Fork seed node (`run-detail/components/hitl/ForkDialog.tsx:73`). Also fix the `aria-label` vs `ariaLabel` prop mismatch (`runs/RunsPage.tsx:89`, `features/StoriesTab.tsx:155,158`), and add a lint guard that bans a raw `<select>` outside `shared/ui`. | The user saw that the chat model picker looks different from the Runs dropdown. That matches the code: the model picker is native and Runs is custom. Replacing every native `<select>` with the guard stops a recurrence (L-094: reach every site, not just the ones that were noticed). |
| D4 | Build two shared controls that look and behave alike. **`DatePicker`** is a field you can type into, with a calendar that opens in a popover. **`TimePicker`** keeps today's typed HH:MM entry (24-hour, arrow-key stepping, as in `TimeInput`) and adds a popover listing hours and minutes. Use them for the three native date inputs: Memory "As of" (`memory/MemoryWorkspace.tsx:65`), and Schedules one-time "Date" (`schedules/ScheduleWizardPage.tsx:465`) and "End date" (`:531`). Use `TimePicker` for every `TimeInput` use (`ScheduleWizardPage.tsx:417,457,458,466`). `TimeInput` is then removed or kept only as the picker's internal field. | User chose option (b), 2026-11-25: dates and times should feel like one family. |
| D5 | **System items cannot be deleted.** The UI hides Delete for them and the backend refuses with **409**. "System" means: MCP servers and CLIs with `tier == "curated"`; skills with `source == "library"`; workflows on a single backend list of the ones Genesis itself launches (the system-schedule targets `sync-application`, `sync-documents`, `memory-consolidation`, `memory-maintenance`; `agent-prompt`; every workflow a feature stage or Workbench lane launches). Workflows get a new derived `system` boolean on the catalog/installed responses. Agents get a new `source` field (`custom` today, `library` later), and `library` agents are protected. All other library workflows stay uninstallable (ADR-006 selective install). | User approved the proposed rule, 2026-11-25. Today no backend refusal exists: `Installer.remove` (`dist/install.py:92`), `DELETE /skills/{id}` (`api/skills.py:187`), and `DELETE /config/mcp-servers/{name}` / `/config/clis/{name}` are no-ops or succeed. Only the UI checks `tier` (`McpDetail.tsx:91`, `CliDetail.tsx:32`). One list in code, read by every consumer (L-109). Every delete path is covered (L-094). |
| D6 | **Playwright Appian (`apwt`) appears as a built-in CLI** in Settings → CLI. The backend adds a synthesized `apwt` entry to the CLI list (tier `built-in`, system under D5: no Edit and no Delete). The library `cli-registry.json` is unchanged, so genesis-workflows gets no change. Its detail panel shows what the `TestingRuntimeCard` shows today (`settings/components/cli/TestingRuntimeCard.tsx` → `testing/setup/RuntimeStatus.tsx:23-76`): Ready / Needs attention, Node, npm, git, Chromium (installed + revision), the vendored `apwt` version, the problem list, and Install/Reinstall Chromium. The data source is `GET /config/testing/runtime` (`api/testing.py:115`). The separate card at `CliTab.tsx:46` is removed. Testing → Setup keeps its `RuntimeStatus` unchanged. | User approved, 2026-11-25. `apwt` is vendored in genesis (`testexec/vendor.py`, `VENDORED_APWT_VERSION`), not a registry CLI, so faking a registry entry would break the curated/custom tier rule (ADR-029, L-012). |
| D7 | **HTML documents render as HTML.** The backend preview typing (`api/_shared.py:12-37`, `_PREVIEW_KIND` / `_media_type`) gains `.html`/`.htm` → `preview_kind: "html"`, `media_type: text/html`. `DocumentPreview` (`documents/DocumentPreview.tsx:13-27`) renders `html` in a sandboxed iframe (`srcDoc`, `sandbox=""`, no scripts), the same pattern as `workbench/StoryWorkspacePage.tsx:524` and `features/FeaturePage.tsx:366`. The Raw/Rendered toggle (`run-detail/components/docs/DocumentViewer.tsx:203`) keeps showing source. This fixes Run Detail → Documents and the chat session outputs (`chat/SessionOutputs.tsx:23`, the same component). A truncated preview (the 256 KB preview cap, `api/run_routes.py:340-355`) shows a "truncated, open the full file" notice rather than broken HTML. | User confirmed the diagnosis and the fix, 2026-11-25. An `.html` file fell through to `"text"` and rendered in `CodeBlock`. |
| D8 | **One filter style: `SegmentedControl`** (`shared/ui/segmented.tsx`, the Runs page status filter, `runs/RunsPage.tsx:83-92`). Every `CategoryChips` use (`shared/ui/chip.tsx:32-60`) moves to it, starting with Feature → Activity (`features/ActivityFeed.tsx:53`). `CategoryChips` is then deleted from `shared/ui`. The dev lists every page touched in As built. Acceptance checks each one, including a narrow width where many options must wrap or scroll (L-090). | User chose option (b), 2026-11-25. Deleting the component stops the old style coming back (L-094). |
| D9 | **Application page: mock up two directions, and the user picks one** at the 56-A review. **A:** a grouped left rail inside the page. **B:** a compact header (name, key stats, actions) over 4 group tabs, each with a second row of sub-tabs. The groups are the same in both: **Understand** (Overview, Business Map, Object Wiki); **Build** (Features, Business Artifacts); **Quality** (Testing, Test Impact); **Operate** (Syncs, Releases). A new tab joins a group. Every existing `?tab=<id>` link keeps resolving (`applications/ApplicationDetail.tsx:34-57`), and so does the `…/wiki` redirect. | User approved both directions and the grouping, 2026-11-25. The page has 9 tabs in one underlined `TabsList` today (`ApplicationDetail.tsx:121-140`). Guidance says to move past top tabs above about 7–8 ([uxpatterns.dev, Tabs](https://uxpatterns.dev/patterns/navigation/tabs)). The KiroCrew reference uses a grouped left rail (`KiroCrew/website/src/pages/SettingsPage.tsx:99-133`). |
| D10 | **Home page: mock up two directions, and the user picks one** at the 56-A review. In both, applications are the main content, sized for up to 10 (about 3 per row, plus a compact list view). **A:** a short hero strip (greeting, "Add application", the faint tilted Appian "a" behind it), the application cards in a wide left column, and a narrow right "At a glance" rail with the 4 KPI tiles, a runs sparkline and the date range. **B:** a hero with the greeting and Appian "a" on the left and the 4 KPIs as compact chips on the right, and the application cards full width below. The KPIs are the same 4 as today: Total runs, Success rate, Avg duration, Credits used (`overview/OverviewPage.tsx:90-102`, `GET /home`). | User approved both directions, 2026-11-25. Today the order is hero → KPIs + trend → applications at the bottom (`applications/ApplicationsPage.tsx`). |
| D11 | *(Superseded by D17: the chart left Home at the 56-02 review.)* **The "Runs over time" chart stays on Home**, lower on the page below the applications, in both directions. If it looks wrong in the mockups, the user may drop it at the 56-A review, keeping only the sparkline. | User's choice, 2026-11-25. |
| D12 | **Application cards show work signals.** They keep the name, release badge and last sync status, and add open features, stories in progress, the regression status badge (`RegressionBadge`, as on the Application page) and last activity. The UUID moves to a tooltip, and the KB counts (objects, bundles, orphaned) shrink to a secondary line or move to the application page. `GET /applications` returns the new counts, computed in one query, not one call per card. Every list item gets the same derived fields the single get promises (L-039). | User approved, 2026-11-25. Today's card shows only KB counts (`applications/ApplicationsPage.tsx`). |
| D13 | **Left navigation brand areas.** **Top:** a refreshed Genesis mark and wordmark with a small "for Appian" line. The health dot is wired to real data: the dev-tagged environment's name and reachability, linking to Settings → Environments. **Bottom:** the gradient card (`Sidebar.tsx:69-80`) becomes a quiet footer with the version, an "Update available" pill when there is one, and the Kiro sign-in status. It collapses to one icon with the nav. The dev reuses existing endpoints for environment health, update status and Kiro auth, and adds no new endpoint unless 56-01 §2 finds none exists. | User approved, 2026-11-25. Bug found: `AppShell` never passes `health`/`environment` to `Sidebar`, so the dot always shows "unknown" / "None" (`Sidebar.tsx:39-55`). |
| D14 | **Memory page: mock up two graph directions, and the user picks one** at the 56-A review. **A, refined full graph:** the layout settles once, then the graph renders; no React re-render per tick (`memory/MemoryGraph.tsx`). Nodes are rounded chips with a type icon and colour. Edges have arrows and hover labels (`rel_type`). The legend doubles as a type filter. Focus and zoom controls are built from shared primitives. **B, focus view:** the selected entity in the centre, its 1–2-hop neighbours in rings, and a side list to jump between entities. Both keep d3 (`d3-force`/`d3-zoom`, already deps) and add no graph library. **List and inspector, the same in both:** the shared `DataTable` with sorting and Created/Updated columns; "Load more" in place of the fixed `page_size` 100 (`memory/MemoryList.tsx`); the type filter as a `SegmentedControl` (D8); the "As of" date as the `DatePicker` (D4); delete and re-scope via the Genesis confirm dialog in place of `window.confirm` (`memory/MemoryInspector.tsx:66,70`). | User approved, 2026-11-25. KiroCrew draws its memory graph in WebGL with Sigma (`KiroCrew/website/src/pages/overview/MemoryGraphTab.tsx`) and settles a d3-force layout once, with a time cap. Our store is likely in the hundreds of nodes, where SVG is enough, so we take KiroCrew's settle-once idea but not its library. |
| D15 | *(Resolved by D23: indigo stays.)* **Brand colour is decided by looking.** The 56-A mockup page has a primary-colour toggle that switches between today's indigo (`--brand` `#4f46e5`, `styles/tokens.css`) and an Appian-blue primary (sampled from the user's logo, about `#2322F0`). The user picks at the 56-A review. If Appian blue wins, 56-C changes the tokens only (`--brand`/`--primary`, the `-subtle` variants and both `--grad-brand*`), not component classes. It also checks WCAG AA contrast for text and focus rings in both themes. | User chose option (c), 2026-11-25. A token swap is cheap to mock, and ADR-055 says to evolve the tokens, not adopt a new kit. |
| D16 | **Home = direction A** (56-02 verdict). The hero strip is taller (about 188 px, `min-h-[188px]`, `py-8`), with the whole `AppianMark` (140 px, −12°) at its start, behind the greeting and fully inside the strip. The grid shows **3 applications per row at every width**. The card is as drawn: only 56-05 §4's fields, the name with its own header row, and regression shown for passed, failed, error, blocked and running (today's `RegressionBadge` hides some of these). The list view and the "At a glance" rail stay as drawn. | User's verdict, 2026-11-26 (`56-02` As built, verdict table rows 1–3 and change 1). |
| D17 | **D11 is revised: the full "Runs over time" chart leaves Home** in both directions. The runs sparkline stays in the rail. (See D25 for the range control.) | User's answer, 2026-11-26. Mockup `474ddf76`. |
| D18 | **Navigation as drawn.** Top: the Genesis "G" on the token gradient, "Genesis for [a] Appian", and the dev-environment line in three states, linking to Settings → Environments. The collapsed badge uses the same shapes, not colour alone. Footer: the **Appian mark panel** look (a `--primary-subtle` panel, a `grad-brand` top line, a faint tilted "a" in its right gutter, no text over the effect), with the version, the "Update" pill and the Kiro line. **Collapsed, it shows only the info icon** (not the "a"), and the icon's tooltip and name carry the same facts, with a dot when something needs the user. | User's verdict, 2026-11-26 (row 4 and change 2). |
| D19 | **Application page = direction B.** A one-row header (name, badges, Objects, Open features, Stories in progress, Last sync, actions) sits over the 4 group tabs, which show counts, and a sub-tab row. The sub-tab row is hidden for a one-tab group. Business Map stays the default. | User's verdict, 2026-11-26 (rows 5–6). |
| D20 | **Memory graph = direction A.** d3-force runs to rest once (about 300 synchronous ticks) before the first paint. Nodes are chips with a type icon and the `--mem-*` colour; edges have arrows, with `rel_type` on hover. The legend is a type filter with counts, plus zoom, focus and reset controls. Large graphs use level-of-detail: low-degree entities draw as dots below 130 % zoom (L-034). The list (Load more by 25) and the inspector are as drawn. | User's verdict, 2026-11-26 (rows 7–9). |
| D21 | **Pickers approved; the `TimePicker`'s clock icon sits inside the field**, at its right edge, as on the `DatePicker`. | User's verdict, 2026-11-26 (row 10). |
| D22 | **Filter style approved.** In a narrow container, `SegmentedControl` stays on one line (`w-max`) inside a sideways scroller and never wraps its labels. Today's control squeezes and wraps them at 560 px. | User's verdict, 2026-11-26 (row 11); the probe found the wrap. |
| D23 | **D15 resolved: indigo stays** (`#4f46e5`), so there is no brand-token change. The Appian-blue values in 56-02 As built are a record only. Glyphs on `grad-brand` use `text-primary-fg` as drawn, which closes the dark-mode 2.9:1 white-glyph gap. 56-06 adds the proposed `--primary-subtle` token (10 % light / 18 % dark) and uses it to replace the `bg-primary/NN` classes that generate no CSS (L-123): the Sidebar's active row, `NavRow`, `Badge tone="primary"`. One known gap remains: dark `text-primary` on `grad-brand-soft` is 4.45:1, under 4.5. 56-06 avoids that pairing for text, or lists it for the backlog. | User's answer, 2026-11-26. 56-02 As built, Decisions 3–4 and the colour table. |
| D24 | **F9 confirmed:** ADR-091 and the ADR-027 amendment are filed at 56-10 from `adr-drafts.md`. | User's answer, 2026-11-26. |
| D25 | **The Home range is real.** `GET /home` takes `days` = `1`, `7`, `30` or `all`, and the 4 KPIs and the sparkline both follow it; the KPI labels name the window ("in the last 7 days"). The UI keeps Today / 7 Days / 30 Days / All with today's default (7 Days). Sparkline buckets: hourly for `1`, daily for `7` and `30`, weekly for `all`. With no `days`, `GET /home` keeps today's response (all-time KPIs, 14-day trend) for old callers. The `active` count stays live, not windowed. Credits keep provenance (ADR-032). | User chose option (a), 2026-11-26. Today `build_home` (`genesis/api/home.py`) returns all-time KPIs and a fixed 14-day trend, so the 30 Days and All options had no honest data, and a range beside unchanging KPIs would mislead. |
| D26 | **The system-workflow list covers every workflow Genesis launches** (a build ruling in 56-05): beyond the four sources in 56-05 §1, it also includes `test-execution`, `setup-composer`, `action-capture` and `generate-business-map`. A source-scan test fails if a platform launch is missing from `system_workflow_ids()` (`genesis/dist/system_items.py`). | 56-05 As built, accepted by the reviewer and the user, 2026-11-26. This is D5's meaning ("every workflow Genesis itself launches"), not an ADR deviation. |
| D27 | **D5 is narrowed for skills:** a library skill is protected only **while an installed workflow declares it** (`kiro_node(skills=[...])`, ADR-069). Skill items carry `system: bool` and `required_by: [workflow ids]`, and `DELETE /skills/{id}` answers 409 `system_item` with a message naming those workflows. Every other library skill and every authored skill stays deletable. The rule is computed from the installed workflows' declarations, not a list (L-109). Built in 56-04 §0, since 56-05 is already built. | User chose option (b), 2026-11-26. 56-05 as built protects every library skill, which leaves no way to remove a skill installed by mistake. Custom agents that use a removed skill are already handled (the Phase 54 editor shows the blocking field). |
| D28 | **Navigation footer data comes from a new `GET /system/shell-status`** (cached 60 s). It returns `{dev_env, update, kiro: {signed_in, email}}`; `kiro.email` was added for 56-06's "Kiro · <account>" line. | 56-05 As built: no existing route says whether the dev environment answers (56-05 §6 allowed a new route in that case). |
| D29 | **A searchable `Select` is a popover with a listbox, not a dropdown menu** (a 56-03 build ruling). Only the chat model picker uses it, when there are more than 10 models. axe rejects a filter box inside a `menu`. Every other `Select` keeps the Radix DropdownMenu and its look. | 56-03 As built, agreed by the reviewer. This narrows 56-03 §3's "keep the Radix DropdownMenu base" to the plain `Select`. |
| D30 | **The testing feature's own `ConfirmDialog` copy is replaced by the shared one**, so its Cancel button is now outlined instead of plain (one dialog, L-109). | 56-03 As built. |
| D31 | **Known guard gaps are accepted:** the date guard cannot see `type={T}` when `T` is a constant, and the select guard cannot see `React.createElement("select")`. Both need type-aware linting. They are listed for the backlog (`phase-56-follow-ups.md`), and 56-09 §1.3's text search covers them for this phase. | 56-03 As built and review. |
| D32 | **The web lockfile's registry hosts are checked before the release.** 56-03 installed `react-day-picker` from npmjs.org because the configured Artifactory registry was unreachable, and the lockfile already mixed both hosts. 56-10 checks every `resolved` host in `web/package-lock.json` against what CI uses, and gets a clean `npm ci` in the CI image before the release commit (L-112). | 56-03 As built ("not verified: CI against the lockfile"). |
| D33 | **Workflows declare their skills in `META` and `workflow.yaml` (`skills: [ids]`), and D27 reads that declaration.** Option (b) of the 56-04 question. ADR-012 keeps the app from importing `graph.py`, and no static declaration existed, so there was nothing the app could read (56-04 build question).<br>- `skills` lists the workflow-level union of every agent node's `kiro_node(skills=[...])` literal. `workflow.yaml` mirrors `META` (the existing parity lint). A library CI lint compiles each graph and fails if the declared list differs from the compiled agent nodes' skills, reusing the 55-10 pattern for `required_mcp`. genesis-core marks `kiro_node`'s skills on the node, additively (`CORE_MAJOR` stays 1).<br>- **Every library workflow carries the key**, with `skills: []` when it has no agent skills. A workflow whose per-run skills come from the user (`agent-prompt`) also declares `[]`, because user-picked skills are outside D27.<br>- **Fail-closed:** an installed workflow with no `skills` key (any version from before the library release) counts as "unknown", and while one is installed every library skill stays protected, which is 56-05's current behaviour. The 409 message says so and names the workflow to update.<br>- **This replaces F7's "genesis-workflows unchanged":** a genesis-workflows release (v0.29.0) follows genesis v0.85.0 (sub-spec 56-11). | User chose option (b) over the static-read option (a), 2026-11-26: the declaration becomes part of the workflow contract that the app already reads, with no code parsing. Every workflow needs the key so that a missing key can safely mean "unknown" (L-081: old installs keep the safe behaviour). |
| D34 | **The workflow detail page's own Remove button is covered like the card** (a 56-04 build ruling: the §2 table missed it; L-094). The ⌘K palette has no removal action. | 56-04 As built. |
| D35 | **Runs grid at 1280 px:** the Scheduled badge sits on its own line and long schedule names are cut with an ellipsis, with the full name on hover, so the table never scrolls sideways. The probed widths are in 56-04 As built (Workflow takes the rest: 271 / 431 / 639 px at 1280 / 1440 / 1920). | 56-04 As built (L-090 probe). |
| D36 | **`GET /skills/{id}` must carry the same protection fields as the list** (`system`, `required_by`, `protected_reason`, `unknown_workflows`; L-039). It is a carry-over from 56-04's review nit, fixed as 56-06 §0 before the release. Nothing reads it today, but a single get that promises less than the list is the L-039 trap. | 56-04 review nit, raised to must-fix by the spec agent (L-039). |
| D37 | **56-11 build rulings:**<br>- `_template` declares `skills: []`, so a workflow copied from it passes CI (it isn't a catalog entry, so it isn't bumped).<br>- The library schema (`schemas/workflow.schema.json`) and steering 07 describe the key.<br>- The **sorted-list rule moves into genesis's `check_declared_skills`** (56-06 §0), so that `genesis test-workflow` enforces it too: one home for the rule (L-109). Library CI keeps calling the check, and its own sort check becomes redundant; it goes to the backlog, not a release-time code change. | 56-11 As built and its review nit. |
| D38 | **56-06 changes from the approved drawing, made because the real-browser probe found a problem** (L-090). The user confirms them at 56-09 A1.<br>- The hero's "a" is 12 % opacity in dark mode, not 16 %: grey text over it measured 4.4:1, and is now 4.69:1.<br>- "N need attention" is normal text with a red warning triangle, not red text: red on the dark tint measured 3.85:1.<br>- The auto-refresh chip sits at the bottom of the rail, because beside the heading it squeezed "At a glance" onto two lines. | 56-06 As built. |
| D39 | **Out of this phase, for the backlog** (`phase-56-follow-ups.md`):<br>- 91 other opacity classes on token colours (mostly `border-danger/40`-style alert borders) that draw nothing (L-123). Phase 56 fixed only the 17 `bg-primary/NN` sites. Two progress fills had been invisible since they were written: Composer's context bar and Application detail's sync bar.<br>- `chat/SessionList.tsx:49`, body text at 4.45:1 in dark mode.<br>- genesis-workflows `ci/validate_library.py:103-105`, the now-redundant sort check, removed at the library's next change. | 56-06 As built and review. A sweep of 91 sites on pages the user did not name is outside §9 Scope. |
| D40 | **56-07 build rulings** (accepted by the reviewer; the user checks them at 56-09 A4):<br>- Badges sit under the name, as in the drawing. With badges beside the name at 1280 px, the name shrank to 0 px.<br>- Sub-tabs are Radix Tabs styled like the drawing's segmented control, for arrow-key focus within each row.<br>- Each sub-tab has its section icon.<br>- A one-section group shows no count.<br>- A group reopens on the section last used in it this session, remembered **across all applications** (not per application).<br>- The UUID is only in the name's tooltip, so it is no longer visible or copyable on the page.<br>- Every `?tab=` link except the breadcrumbs goes through the typed `appSectionPath`. The breadcrumbs keep literal URLs, and a test runs them through the page.<br>- The fix for an extra Tab stop between the rows was not re-reviewed (56-09 §1). | 56-07 As built. |
| D41 | **56-08 build rulings** (the user checks the visible ones at 56-09 A5):<br>- Type and Scope sort on the server: the user chose option (a) during the build, a small backend change to `GET /memory` with no ADR involved.<br>- The inspector takes space only while a memory is open and has a Close button. The drawing showed it always open, but with an empty inspector at 1280 px the graph was about 660 px wide and its labels drew at 5.8 px.<br>- At 1280 px with the inspector open, the list scrolls sideways inside its card, so Updated is behind the scroll. The table keeps Text at ≥ 184 px, and everything fits at 1440 px and wider.<br>- The layout runs once on the main thread before first paint: about 227 ms at 300 entities and 321 ms at 420 ("Show all"). A 400 ms cap only cuts layouts above about 1,000 entities. The node cap is 300, and it always keeps the selected entity.<br>- Flags are icon-only badges, named for screen readers. Version history is always open. Edge labels show on edge hover and for the focused node's edges.<br>- The list keeps its search, filters, sort and loaded pages when the inspector opens or closes (the round-1 blocker; `SplitPane` takes an empty second pane). | 56-08 As built and review (SHIP at round 2). |
| D42 | **To the backlog** (`phase-56-follow-ups.md`):<br>- Memory edge colours are 1.4:1 against the canvas (`--mem-*` tokens that predate Phase 56).<br>- Hub chips overlap in large graphs.<br>- Moving the layout to a worker would remove the first-paint pause. | 56-08 As built. |
| D43 | **Protection keys on the declared skill id, whatever its source** (amends D27). A skill whose id an installed workflow declares, or any **library** skill while an unknown workflow is installed (D33's rule; corrected by D47), cannot be **deleted or replaced**. `DELETE /skills/{id}` and `POST /skills {replace: true}` both answer 409 `system_item`. Library and local skills are treated alike. A local skill that no workflow declares stays fully the user's. **The 409 message for a skill used only by system workflows** names them as system workflows ("Genesis needs this for story-implementation, a system workflow") instead of "uninstall it first" (56-09 m3). | User chose option (b), 2026-11-26. 56-09 M1: `replace: true` stored a protected library skill as local, and the next delete succeeded (genesis-test-authoring 409 → replace 200 → delete 200 on the copy). The user's real home already has `appian-object-generation` as a local skill that `story-implementation` declares. |
| D44 | **"Restore library version"** for a protected skill. It is offered when the library has a version of that id and it differs from the installed copy (by content), and it overwrites the local copy with the library version after a `ConfirmDialog`. It is allowed while the skill is protected, because the skill never goes missing. Uploading local content over a protected skill stays refused (D43). The dev reports whether the user's `appian-object-generation` differs from the library version. | User chose option (b), 2026-11-26. Under D43 the user can no longer delete a protected local copy to get the library one back. |
| D45 | **The user's acceptance covers every "user confirms" item:** A1 (including the three D38 changes), A4 (D40: the UUID only in the tooltip; a group's last-used section shared across applications) and A5 (D41: the inspector only while a memory is open; the list scrolling sideways at 1280 px). | User confirmed, 2026-11-28, after 56-09 round 1. |
| D46 | **56-09's round-1 findings are fixed in their own sub-spec, 56-12**, before 56-09's re-review: M1 (D43), m3 (D43's wording), m2, n1, n2, and the new restore action (D44). n3 is fixed by the spec agent in `adr-drafts.md`, and m1 by genesis-docs at 56-10 (create `phase-56-follow-ups.md`). The re-review covers the 56-12 diff and re-runs A8's skill rows plus a new A14 (restore). | The 54-12 pattern: one fix pass, then a scoped re-review. |
| D47 | **56-12 rulings and corrections:**<br>- **D43's text is corrected** to say *library* skills are protected while an unknown workflow is installed. That was D33's approved rule, and it is what the spec, ADR-091 and the code do. D43's "any skill" was a drafting slip by the spec agent: it would have locked every skill the user wrote (56-12 review m1).<br>- **ADR-091's wording:** a protected skill may be overwritten only with library content, by Restore library version, Install or Update. Uploading local content over it is refused (56-12 review m2; no code change).<br>- The library fetch behind `library_differs` runs one at a time and is cached for 60 s, so a hung GitLab no longer stalls every skills request (56-12 round-1 M1).<br>- **To the backlog:** a timeout on GitLab requests, since while one hangs for good, Restore stays hidden until the next install, update or restart (m4). The test cache should check for `typescript/package.json`, not the folder. The opacity-class count in D39 is now 76. | 56-12 As built and review (SHIP at round 2). |

## Context manifest

```toml
areas   = ["web-shell"]
adrs    = ["ADR-006", "ADR-027", "ADR-055"]
lessons = ["L-039", "L-069", "L-090", "L-094", "L-109", "L-123"]
docs    = ["tracker:specs/phase-56-ui-modernisation.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
```
