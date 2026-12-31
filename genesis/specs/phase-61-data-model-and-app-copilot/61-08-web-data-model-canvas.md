# 61-08 — Web: the Data model canvas

> **Status:** SPEC-DRAFTED 2026-12-31; **folded 2026-12-31** with 61-03's approved revision 2 (D17–D22) and 61-02's As
> built. Repo: genesis (`web/src/features/applications/` — `app-tree.ts`, `appSections.ts`, new `data-model/`; the
> shared page header in `web/src/shared/`). Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by
> **genesis-dev** after 61-07 (S5). Implements the canvas half of D9 and D17, D22 and D14 (13). **The home of every
> measure is 61-03's As built, "Details 61-08 / 61-09 must copy"**; open `dev-mockups/e-data-model.html` (rev 2) beside
> the work. 61-25 adds the routed lines between groups; 61-09 the Tables and view drawer; 61-26 picked tables and
> Export PDF.

## 1. The page

- `app-tree.ts`: add `"data-model"` to `APP_SECTION_IDS`, an `APP_SECTION_META` entry (label "Data model", group
  `summary`) and the **last** Summary child (D22); check `sectionOfPath` and `resolveTab` (`?tab=data-model`); every
  existing URL still resolves (ADR-098).
- `appSections.ts` `SECTION_BODIES`: `"data-model"` → a **lazy** `DataModelSection` (its own chunk with React Flow and
  the layout worker, L-015).
- **A canvas page (D17):** the context panel starts hidden here, as the Flow map does (`panel-state.ts`); ⌘\ or the
  panel button shows it. The canvas fills the page body (the mockup: 87–91 % of the window).
- **Header (D17):** one 52 px line from the **shared page header** with a new option that omits the breadcrumb and the
  description (used by this page only): panel button, "Data model", an (i) whose tooltip (hover and keyboard focus)
  gives "Built from sync N", when, the table and relationship counts and the one-line description; the "the KB has
  changed since" note as an `info-subtle` pill when `kb_changed_since`; Build data model at the right (its states are
  61-09's). The ADR-097 page-parts guard must pass with no new allow-list entry; record the option in the As built for
  61-24's ADR-097 note.
- Shared controls only (ADR-093); tokens only (ADR-097), no opacity modifier on a `var()` colour (L-123).
- **URL state** (rendered from the URL during render, not synced in an effect, L-138): `dm_group` (`connection` default |
  `prefix` | `business`), `dm_view` (`all` default | `keys` | `names`), `dm_table` (61-09), `dm_focus` / `dm_hops`
  (61-09), `dm_lines` (`hover` default | `always`, 61-25).

## 2. Data

- `useDataModel(appUuid)` (TanStack Query) over `dataModelApi.get` (61-02's client, `web/src/lib/api/data-model.ts`);
  polls every 5 s only while `status.sync_running`; stops at a terminal state (L-137). Types from
  `web/src/types/data-model.ts` (`DataModelTable`, `DataModelGroup`, `DataModelGroupings`, …).
- This sub-spec renders `ready`; every other state shows a plain placeholder line that 61-09 replaces.
- `other_types` is not read (D19). No representation badge anywhere on the canvas (D18).

## 3. Canvas (`data-model/`) — copy 61-03's table of details

- **Boxes** (`TableNode`, memoized): 248 px; header 32 px with the name only; rows 22 px; **at most 12 rows, then one
  "+N more columns" row** (D22); key marks (PK `key-round` in `warning-on-subtle`, joining column `link`, unique "U");
  radius 8, `border-strong`, `shadow-e1`, `surface-1`, a 3 px top stripe in the group colour. The column count and data
  source in the header's title.
- **Four zoom levels** (61-03 "Zoom levels"): `< 0.30` colour blocks (no text); `0.30–0.55` names and column counts (the
  name wraps after underscores, grows in 6 steps); `0.55–0.90` keys (other rows as `surface-3` bars); `≥ 0.90` all
  columns. `dm_view` caps the level. Zoom range 0.05–1.6. The level is read once from React Flow's store with a
  selector that changes only when the level or name step changes (L-034), so a zoom does not re-render every box.
- **Groups** (`GroupNode`): containers padded 56 px top / 22 px sides and bottom, radius 14, fill and border as
  `color-mix` of the group colour; the label node above the boxes, counter-scaled so it reads at any zoom, with the
  count; clicking a label fits the group. **Palette:** `--tile-0..7-fg`, `Group.color` mod 8 (D22).
- **Lines inside a group** (`RelationEdge`, custom SVG): `fg-subtle` 1.25 px non-scaling; inferred dashed 6 4; end
  marks as SVG markers (crow's foot on "many", one bar on "one") whose defs live inside the canvas; a routed line leaves
  its "one" table on the east side at the joining column's row and enters the "many" table on the west side. **No
  animated edges.** Hit paths 12 px, **off while the canvas moves and below the Keys level** (the mockup's 16–37 → 100+
  fps fix). Lines between groups are 61-25's.
- **Layout** (61-03 "Layout"), in a **Web Worker** (`elkjs` worker build via Vite `?worker`): per group ELK `layered`,
  RIGHT, ORTHOGONAL, the mockup's spacing values, NETWORK_SIMPLEX placement, COFFMAN_GRAHAM layering with `layerBound`
  4, ports FIXED_POS on the joining rows (FIXED_SIDE for Names only), unlinked tables chained into rows of ⌈√(1.6 n)⌉
  with layout-only edges; then the groups packed with ELK `rectpacking` (spacing 48, aspect 1.7). Do **not** use one
  `INCLUDE_CHILDREN` pass (the mockup measured it: one tall column, 7 s). Cache per `(built_sync_id, dm_group,
  dm_view)`. Initial view fitted (14–24 % for GSS), never `fitView` on a data refresh (L-034).
- **Canvas chrome:** the zoom readout top left ("20 % · Group overview"); the **floating toolbar** top right — Tables
  and view, Find path, Export PDF (their panels are 61-09 and 61-26; here the buttons exist and open a placeholder) —
  which steps left of an open drawer; the legend bottom left (collapsed); zoom controls and a 200×136 minimap bottom
  right, themed as `index.css` does for React Flow.
- **Hover basics:** hovering a table waits 60 ms and never fires while the canvas moves (the mockup's rule); the
  neighbour highlighting itself is 61-09's.

## 4. Performance probe (D14 (13); L-090, L-143)

- A synthetic fixture generator (test-only): 300 tables in 12 groups, 600 relationships, 6–40 columns.
- A real-browser probe (Playwright; scripts in the sub-spec's evidence, output in `/tmp`): widths 1280, 1440, 1920 ×
  Light / Dark; a real wheel zoom through all four levels and a drag pan at the overview and at 160 %. **Pass:** p95
  frame ≤ 33 ms during pan and zoom at 1440, and the worker layout of the large model ≤ 3 s. The mockup reached 100+ fps
  and an ELK time of 0.26–1.04 s (large); record your numbers beside them. Re-run in 61-25, 61-09, 61-26 and 61-23.
- A layout check (port of the mockup's `dm-widths.cjs` line checks) over both sizes × 3 groupings × 3 displays: 0 box
  overlaps, 0 group overlaps, every box in its group, **0 in-group lines through a box, 0 shared segments**.

## 5. Tests and gates

- Vitest: the ELK graph builder (pure: per-group graphs, ports per level, packing input); the zoom-level and name-step
  functions; the 12-row cap; the tab registration, its position and `?tab=` resolution; URL state parsing and defaults;
  the header option (no breadcrumb, no description) and the page-parts guard; jest-axe on the page shell.
- Gates: web `lint` + `typecheck` + `vitest`; `npm run build`, commit `web/static/`, then `git show --stat <sha> --
  web/static` after the build settled (L-089, L-030).

## 6. Done when

The GSS fixture (61-07) and the synthetic model render grouped at the four levels with the toolbar, minimap and
fit-to-group, matching the approved mockup; §4's probe and layout checks pass; the As built records the numbers and the
header option.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-093", "ADR-097"]
lessons  = ["L-015", "L-034", "L-067", "L-069", "L-089", "L-090", "L-123", "L-137", "L-138", "L-143"]
code     = ["genesis/web/src/features/applications/app-tree.ts", "genesis/web/src/features/applications/appSections.ts", "genesis/web/src/features/applications/data-model/**", "genesis/web/src/lib/api/data-model.ts", "genesis/web/src/types/data-model.ts"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-03-mockup-data-model.md", "tracker:specs/phase-61-data-model-and-app-copilot/61-02-api-and-contract.md"]
upstream = ["61-02", "61-03", "61-07"]
```
