# 61-08 — Web: the Data model canvas

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`web/src/features/applications/` — `app-tree.ts`,
> `appSections.ts`, new `data-model/`). Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev**
> after 61-07 **and the user's approval of 61-03** (S5, D11). Implements D9's canvas half and D14 (13). Copy every
> visual detail from the approved `dev-mockups/e-data-model.html` revision (61-03 As built). 61-09 adds the list,
> hover, panel, focus, find path and the designed states on top of this.

## 1. The tab

- `app-tree.ts`: add `"data-model"` to `APP_SECTION_IDS`, an `APP_SECTION_META` entry (label "Data model", group
  `summary`, a one-line description), and to the Summary children after Object Wiki; check `sectionOfPath` and
  `resolveTab` (`?tab=data-model`); every existing URL still resolves (ADR-098).
- `appSections.ts` `SECTION_BODIES`: `"data-model"` → a **lazy** `DataModelSection` (its own chunk with React Flow and
  the layout worker, L-015).
- The section uses the shared page parts (ADR-097 guard) and Genesis controls only (ADR-093 guard); tokens only, no
  opacity modifiers on `var()` colours (L-123).
- URL state (so a page description and an Open card can name a view): `dm_group` (`connection` | `prefix` |
  `business`), `dm_view` (`all` | `keys` | `names`), `dm_table` (a selected table id, used by 61-09). Rendered from the
  URL during render, not synced in an effect (L-138).

## 2. Data

- `useDataModel(appUuid)` (TanStack Query) over `GET /applications/{app}/data-model` (61-02 client); polls every 5 s
  only while `status.sync_running`; stops on a terminal state (L-137).
- This sub-spec renders `ready`; other states show a plain placeholder line that 61-09 replaces.

## 3. Canvas (`data-model/`)

- **Nodes:** `TableNode` (memoized) and `GroupNode` (a tinted, labelled container per group, colour from
  `Group.color` through the 61-03 palette tokens). Badges CDT / Record / Synced.
- **Levels of detail by zoom (L-034):** three buckets fixed by the mockup (names + column count → keys → all columns).
  The bucket is read once from React Flow's store with a selector that changes only when the bucket changes, so a zoom
  step does not re-render every node. `dm_view` caps the level (Keys only / Names only).
- **Edges:** one custom SVG edge (`RelationEdge`): solid for `record`, dashed for `inferred`, end marks for the
  cardinality; **no animated edges** (61-01 §4); column-level anchoring at the "keys" and "all" levels, table-level at
  "names".
- **Layout:** ELK `layered` with compound nodes (groups as parents), the existing ELK options of
  `features/testing/flow/layout.ts` as a starting point; **run in a Web Worker** (`elkjs`'s worker build, imported with
  Vite's `?worker`) so a 300-table layout never blocks the tab. Node sizes per level from the mockup's metrics. Layout
  cached in memory per `(built_sync_id, dm_group, dm_view)`; switching back is instant.
- **Controls:** Group by and Display switches (shared `SegmentedControl` or `Select`), zoom in/out/fit, fit-to-group
  (from a group's header menu), the React Flow `MiniMap` (group colours). `onlyRenderVisibleElements` on.
- Initial viewport: fit to the whole model at the "names" level; never `fitView` on every data refresh (L-034).

## 4. Performance probe (D14 (13); L-090, L-143)

- A synthetic fixture generator (`data-model/fixtures/synthetic.ts`, test-only): 300 tables in 12 groups, 600
  relationships, 6–40 columns each.
- A real-browser probe script (Playwright through the repo's existing dev tooling; output to the sub-spec's evidence,
  not committed if large): at widths 1280, 1440, 1920 in Light and Dark, script a pan and a zoom through all three
  levels and record frame times. **Pass:** p95 frame time ≤ 33 ms during pan and zoom at 1440, and the layout completes
  in the worker in ≤ 3 s; record all numbers in the As built. Re-run it in 61-09 and 61-23 (L-143).

## 5. Tests and gates

- Vitest: the ELK graph builder (pure: groups → parents, sizes per level, edge endpoints per level); the zoom-bucket
  function; the tab's registration and `?tab=` resolution; URL state parsing; jest-axe on the section shell.
- Gates: web `lint` + `typecheck` + `vitest`; `npm run build`, then commit `web/static/` and check it with
  `git show --stat <sha> -- web/static` after the build settled (L-089, L-030).

## 6. Done when

The GSS data (61-07 fixture) renders grouped with the three levels, both switches, the minimap and fit-to-group; the
synthetic 300 / 600 model passes §4; the As built records the probe numbers.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-028", "ADR-055", "ADR-093", "ADR-097", "ADR-098"]
lessons  = ["L-015", "L-034", "L-067", "L-069", "L-089", "L-090", "L-123", "L-137", "L-138", "L-143"]
code     = ["genesis/web/src/features/applications/app-tree.ts", "genesis/web/src/features/applications/appSections.ts", "genesis/web/src/features/applications/data-model/**", "genesis/web/src/lib/api/data-model.ts", "genesis/web/src/types/data-model.ts"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-03-mockup-data-model.md", "tracker:specs/phase-61-data-model-and-app-copilot/61-02-api-and-contract.md"]
upstream = ["61-03", "61-07"]
```
