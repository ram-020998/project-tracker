# 56-02 — Mockups: the redesigns and new controls, approved before the build

> **Status:** SPEC-DRAFTED 2026-11-25. Repo: genesis (`web/src/dev/`, `web/src/shared/ui/`). Parent:
> `specs/phase-56-ui-modernisation.md`. Built by **genesis-dev**. **Gate (D1, F5):** the user reviews `/dev/phase-56`
> in the browser. 56-06, 56-07 and 56-08 do not start until the user approves. Each change the user asks for is
> recorded as a decision in `56-01-findings.md` §5 and folded into the downstream sub-spec by the spec agent before that
> sub-spec starts. The user also confirms F9 (the ADR drafts) here.

## 1. What to build

One route, `/dev/phase-56`, lazy-loaded like `/dev/phase-55` (`web/src/app/router.tsx:~37-42`, `:~118-124`; L-015).
It is a page of sections with a jump list, a theme button that sets the app theme (so portalled popovers follow) and a
**primary-colour toggle** (D15). The toggle sets `--brand`/`--primary`, the `-subtle` variants and `--grad-brand*` on a
wrapper, switching between today's indigo (`#4f46e5`) and Appian blue (about `#2322F0`, sampled from the user's logo;
the dev picks the `-subtle` and dark-theme values and records them). Use **stub data only** (no API calls) with real
value shapes (L-083): real application names from a fixture, `GNS_` story keys, run statuses from `statusMeta`, and
credits with provenance. Build only from shared primitives and tokens (ADR-027, ADR-055). Use no raw palette colours,
no `bg-primary/10` style modifiers (L-123) and no `Button asChild` (L-069). Code goes in `web/src/dev/mockups/phase56/`,
following `phase55/` (`Phase56Mockups.tsx`, `frame.tsx`, `fixtures.ts`, a file per surface, a test).

The one shared piece built for real here is **`AppianMark`** (`web/src/shared/ui/appian-mark.tsx`, exported from the
barrel; D2). It is the white "a" from `/Users/ramaswamy.u/Documents/logo/unnamed.png` (512×512) traced into one SVG
`<path>` with `fill="currentColor"`. It takes `size`, `className` and `title` props and is `aria-hidden` unless titled.
The PNG is not committed. The dev compares the trace with the PNG at 512 px and attaches both images to As built.

## 2. Surfaces

1. **Home, direction A (D10, D11, D12):**
   - A short hero strip: time-of-day greeting, "Add application", and a large faint `AppianMark` tilted about −12°.
     It is clipped at the strip's edge and tinted with a token at low strength, readable in both themes.
   - The application cards fill a wide left column (about 3 per row at 1440 px), with a grid/list switch. The list
     view shows all 10 apps in one screen.
   - A narrow right rail, "At a glance": 4 KPI tiles (Total runs, Success rate, Avg duration, Credits used, with
     provenance), a runs sparkline and the date range `SegmentedControl`.
   - The full "Runs over time" chart sits lower on the page.
   - Show 1, 4 and 10 apps, plus the empty state.
2. **Home, direction B:**
   - A hero with the greeting and `AppianMark` on the left and the 4 KPIs as compact chips on the right, with the range
     control.
   - The application cards full width below.
   - The full chart lower on the page.
   - The same app counts as A.
3. **Application card (D12):**
   - Name, release badge, regression badge, last sync status and time, open features, stories in progress, last
     activity, with the UUID in a tooltip.
   - The KB counts on a secondary line.
   - Hover and focus states, and a card for an app whose sync failed.
4. **Navigation brand areas (D13), expanded and collapsed:**
   - Top: the refreshed Genesis mark and wordmark with a small "for Appian" line, and a health dot with the dev
     environment's name and reachability, in three states: reachable, unreachable, no dev environment.
   - Bottom: a quiet footer with the version, an "Update available" pill and Kiro sign-in status (signed in / signed
     out). It collapses to one icon.
5. **Application page, direction A (D9):** a grouped left rail inside the page.
   - Understand: Overview, Business Map, Object Wiki
   - Build: Features, Business Artifacts
   - Quality: Testing, Test Impact
   - Operate: Syncs, Releases
   
   The header shows the name, badges and actions (Refresh, Full sync, Untrack). Show the rail with a long list (a 15th
   tab) and at 1280 px.
6. **Application page, direction B (D9):** a compact header (name, badges, 3–4 key stats, actions) over 4 group tabs.
   Each group tab opens a second row of sub-tabs. Show a group with one sub-tab and one with three.
7. **Memory graph, direction A (D14):** a refined full graph.
   - Nodes are rounded chips with a type icon and colour. Edges have arrows, with the `rel_type` label on hover.
   - The legend filters by type.
   - Focus, zoom and reset controls are built from shared primitives.
   - The "As of" date uses the `DatePicker`. A "Show invalidated" switch.
   - About 40 nodes in the fixture, plus a 300-node case to judge clutter.
8. **Memory graph, direction B:** the focus view. The selected entity sits in the centre, with 1-hop and 2-hop rings
   and a side list of entities to jump between. The same fixture as A.
9. **Memory list and inspector:**
   - The list uses `DataTable` with sortable Text, Type, Scope, Importance, Created and Updated columns, a scope and a
     type `SegmentedControl`, search, bulk actions and "Load more".
   - The inspector uses a `ConfirmDialog` for delete and re-scope.
10. **DatePicker and TimePicker (D4):**
    - Closed, open and keyboard-focused states, with today and the selected day marked.
    - Disabled past dates, as in a schedule's end date.
    - The `TimePicker`'s typed HH:MM with its hour and minute list.
    - Shown in the Schedules wizard's one-time row and in the Memory toolbar.
11. **Filter style (D8):** the Feature Activity filter as a `SegmentedControl` with 6 options, at 1280 px, to see
    whether it wraps or scrolls.

## 3. Review with the user

The dev opens each section at 1280 / 1440 / 1920 px, light and dark, in both primary colours, in a real browser
(L-090). The probe script is `scripts/probes/phase56-mockups.mjs`, modelled on `phase54-mockups.mjs`. The dev attaches
the screenshots to As built. The user then reviews live and records, per surface:
- for Home, the Application page and the Memory graph, which direction (A or B)
- the primary colour (D15)
- whether the full chart stays (D11)
- changes to make
- F9

The spec agent records each answer as a decision in 56-01 §5 and folds it into 56-06/56-07/56-08.

## 4. Gates

`cd genesis/web && npm run lint && npm run typecheck && npm test`: a smoke render of the route, a jest-axe check of each
section (L-014), and an `AppianMark` render test. Then `npm run build` and commit `web/static/` as separate steps,
checking the bundle commit in its own call afterwards (L-089).

## As built

_(genesis-dev fills in: commits, changed files, screenshots, the colour values chosen, the user's verdict per surface.)_

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-049", "ADR-055"]
lessons  = ["L-014", "L-015", "L-069", "L-083", "L-089", "L-090", "L-123", "L-129"]
docs     = ["tracker:specs/phase-56-ui-modernisation.md", "tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-54-schedules-and-fixes/54-03-mockups.md"]
code     = ["genesis/web/src/dev/mockups/**", "genesis/web/src/app/router.tsx", "genesis/web/src/shared/ui/**", "genesis/web/src/styles/**"]
```
