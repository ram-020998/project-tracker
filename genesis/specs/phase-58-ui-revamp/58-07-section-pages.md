# 58-07 — Section pages: Runs, Schedules and Catalog

> **Status:** SPEC-DRAFTED 2026-12-03. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
> **genesis-dev** after 58-06. Visual reference: the mockup's `Panel` bodies (Runs, Catalog) and `SchedulesPage`. The
> mockup leaves the main area of Runs and Catalog in "its current design": their inner filters and tabs move into the
> context panel (58-04 §3) and their chrome moves to the shared page parts (D10); layouts are otherwise kept. Boards,
> Chat and Knowledge are 58-11.

## 1. Runs (`features/runs/**`, `features/run-detail/**`)

- **Panel.** "Views", each row with its count from `runsApi.runCounts()` (key `qk.runCounts`; each value is the `total`
  of `GET /runs?status=<key>`, so a row sets exactly that filter — 58-02 As built): Needs you
  (`awaiting_input:gate`), Running (`running`, live dot), Active (`active` — today's "Active" filter: pending,
  running, paused or at a gate), Paused (`awaiting_input:paused`), Failed (`failed`), Done (`done`), Cancelled
  (`cancelled`), All runs (`all`, no filter). Every current status filter stays (D10); Running and Paused are new rows
  the counts now support. "By workflow": one row per installed workflow (today's workflow `Select` values); picking one sets the
  `workflow` filter. The active rows reflect the URL's query (`?status=`, `?workflow=`), so links and back/forward work;
  the page's own status `SegmentedControl` and workflow `Select` are removed (their state lives in the panel). The
  counts do not reconcile orphaned runs (only `GET /runs` does, on its page), so refetch `qk.runCounts` after each
  runs-list fetch.
- **Metrics strip (D5).** At the top of the Runs page: the "At a glance" figures from `GET /home?days=` — total runs
  (+ "<n> active now"), success rate, average duration, credits used with its provenance badge (ADR-032), the runs
  sparkline, the Today / 7 Days / 30 Days / All range (default 7 Days) and the auto-refresh chip. Move
  `features/overview/AtAGlance.tsx` here rather than copying it; Home no longer imports it (58-05).
- Table: `DataTable` restyle; search, pagination, Cancel/Pause, "New run" kept, under a `PageHeader`.
- **Run Detail** keeps its layout and the Runs panel (D11); its header becomes `PageHeader` (crumbs "Runs ›
  <workflow> · <run id>").

## 2. Schedules (`features/schedules/**`)

- `PageHeader` (title, the mockup's description, "New schedule"). No context panel (58-04 §3).
- Three summary cards from the schedules list (derived in the browser, 58-01 §4): **Next up** (the soonest
  `next_runs[0]` of an enabled schedule: name + relative time), **Failing** (count with `state == failing`, "last run
  failed"), **Paused** (count paused, the first name). A card with nothing shows "None".
- Table (`DataTable`): Schedule (name, System badge, target line), When (`Cadence`), Next run, Last result
  (`LastResult` with `HealthIcon`), On (`Switch`), row menu. Kept: search, the five filters All · System · Yours (today's
  "Mine", relabelled as the mockup) · Paused · Failing, the failing-row tint, "N failures in a row". System jobs stay
  editable, not deletable (ADR-087, ADR-091).
- The wizard and schedule detail are full pages with no panel, under `PageHeader`. Phase 57's "Regression pack"
  target is kept as built (the `PackPicker` of radio cards, one schedule per pack, "Already scheduled: …", the
  `?type=regression_pack&app=&pack=` prefill, the detail's Pack row and TE- result links).

## 3. Catalog (`features/catalog/**`)

- **Panel.** Workflows ("<n> installed"), Skills ("<n> installed"), Agents ("<n>") (D12), linked to `/catalog`,
  `/catalog/skills`, `/catalog/agents`. No "updates available" or library-source line (no data, D1). The page's tab row
  is removed; each tab's content is kept under a `PageHeader`, delete protection unchanged (ADR-091).
- `WorkflowDetail` and `LaunchForm` keep the Catalog panel with Workflows selected.

## 4. Tests and gates

**Folded from 58-03's As built:** the metrics strip's figures are `StatTile`s; Run Detail renders `<Page
layout="bleed">`; `Page` is 1160 px wide now (review m5): check the Runs and Schedules tables and the three-column
schedule wizard at 1160 px; page-level empty states pass `EmptyState framed`; clear the 58-07 allow-list entries
(`RunDetailPage` page, `ScheduleDetailPage` tables ×2) in the migrating commit.

**Folded from 58-06's As built (§8 "For 58-07 …"):** a panel body derives its ids from `pathname` with `matchPath`;
`PanelDef.Lead` puts a back link in the panel's header row (not needed for Runs: Run Detail's trail starts at
"Runs"); `Tree aside` takes a control beside a row; `DataTableRow` now opens on Space as well as Enter. **A page that
shows a live list state needs a polling observer while it is open** (58-06 M1): the Runs panel counts and the Runs
table refresh together (`qk.runCounts` after each runs-list fetch), the Schedules cards refetch with the list, and a
run started from a panel row shows up within one poll — test the end transition (a run finishing while the page is
open).

**Folded from 58-04's As built (§9 "For 58-05 …"):**
- Replace the `runs` and `catalog` bodies in `shared/layout/panel-registry.ts` (today: "All runs" only; Workflows ·
  Skills · Agents) with §1's and §3's, from `PanelLabel` / `Row`; bodies get `pathname` (derive route params with `matchPath`, since
  `useParams` is empty outside the routed page; `useSearchParams` still works there for `?status=` / `?workflow=`).
  Remove the Catalog page's own tab bar now (the minimal body duplicated it until here).
- **Run Detail has no breadcrumb yet** (its header is hand-made, with "Back to runs"): convert it to `PageHeader` (or
  render `<PageCrumbs crumbs={usePageCrumbs()} />`) with the trail "Runs › <workflow> · <run id>" via `useSetCrumb`,
  and drop "Back to runs".
- Schedules has no panel (`PANELS` has no `schedules` entry); keep it that way.

**Folded from 58-05's As built:** the run counts are `useRunCounts(interval)` in `features/runs/hooks.ts`
(`qk.runCounts`, already used by Home's hero); `AtAGlance` is unchanged and no longer on Home — move it onto the Runs
page with its tests (`features/overview/AtAGlance.test.tsx`).

- Vitest + jest-axe per page: every panel row and its count, URL-driven selection (Runs filters, Catalog tabs), the
  metrics strip's range calls `GET /home?days=` with each value and keeps the provenance badge, the Schedules cards from
  fixtures (none / one / many), every kept filter and action (list them in As built).
- `npm run lint && npm run typecheck && npm test`, `npm run build`, commit `web/static/` (L-089).
- Real-browser probe of the Runs and Schedules tables at 1024 / 1280 / 1440 / 1920 px, light and dark (L-090).

## Context manifest

```toml
areas    = ["web-runs", "web-shell"]
adrs     = ["ADR-032", "ADR-093"]
lessons  = ["L-015", "L-016", "L-069", "L-089", "L-090", "L-094", "L-109", "L-123"]
code     = ["genesis/web/src/features/runs/**", "genesis/web/src/features/run-detail/RunDetailPage.tsx", "genesis/web/src/features/schedules/**", "genesis/web/src/features/catalog/CatalogPage.tsx", "genesis/web/src/features/overview/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:dev-mockups/b-rail-and-panel.html"]
upstream = ["58-02", "58-03", "58-04", "58-06"]
```
