# 61-09 — Web: exploring the data model

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`web/src/features/applications/data-model/`). Parent:
> `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-08 (S6). Implements the rest of D9,
> D14 (12) and the D8 (5) / D16 states. Copy every detail from the approved 61-03 revision.

## 1. The left list

- A virtualized list (`@tanstack/react-virtual`, already a dependency) of tables, grouped as the current `dm_group`;
  each row: name, badges, column count.
- Search over table names, column names and column types (token match, case-insensitive, no new dependency); matches
  on a column show the column under the table row.
- Filters: group (multi) and representation (CDT / Record / Synced).
- Picking a row sets `dm_table` and flies the canvas to the table (an animated `setCenter`, instant under reduced
  motion).
- On a narrow width (1024) the list becomes a drawer, as the mockup.

## 2. Hover and selection

- Hovering a table (canvas or list) highlights it, its neighbours and the joining columns, and fades the rest.
  Implemented with a hovered-id store read through data attributes and CSS, so a hover does not re-render every node
  (61-08's memoized nodes stay memoized).
- Clicking selects (`dm_table`); Esc clears.

## 3. The detail panel (right)

For the selected table: columns (name, type, PK / unique marks, which representation supplied them); "Represented by"
with each object's badge and a link to its Object wiki page (`/applications/:appUuid/wiki/:objectUuid`); related tables
(direction, cardinality, join columns; a click selects that table); a small, static diagram of the table and its
neighbours (dagre, no worker needed at this size). The panel is resizable and closable, as the mockup.

## 4. Focus and find path

- **Focus:** from the panel or a node's menu, show only the table plus 1 or 2 hops (a switch); a chip "Focus:
  <table> · 2 hops · Clear" above the canvas. URL `dm_focus=<id>&dm_hops=1|2`.
- **Find path:** pick two tables (from the panel, "Find path to…", with the list's search); a pure BFS over the
  relationships returns up to 3 shortest paths of at most 6 hops; the canvas highlights the first, the panel lists every
  path with its hops and join columns. No path → a plain sentence saying so.

## 5. The designed states (61-02 §2.1)

- `not_built` and `partial`: the "Build data model" state with one line on what it does (a full refresh from Appian;
  `partial` adds "the data model needs one full refresh"), and the button → `POST /applications/{app}/sync` with
  `{"mode": "full"}` (existing client). A `409` (a sync already running) and a `400` (no dev environment) show their
  messages.
- Building (`status.sync_running`): a progress line; the view refreshes when the sync ends.
- `failed`: "Couldn't build the data model at sync N" with `status.error` and the button.
- `kb_changed_since` (D16): a note "Built at sync N; the KB has changed since" with the button.
- One table; no tables (a ready model with `tables: []`): their own empty states.
- Business entity grouping: the "stale" note; "available: false" hides the option with a tooltip.
- **"Other data types":** a collapsible list under the left list (name, kind, reason in plain words).

## 6. Keyboard and accessibility (D14 (12))

The whole model is usable without the canvas: Tab into the list, arrows to move, Enter to select, the panel reachable
and readable, related tables and paths navigable. The canvas has an accessible name and a "Skip to table list" link.
jest-axe on the list, panel and each state.

## 7. Tests and gates

- Vitest: search matching; filters; the BFS (paths, the 6-hop cap, no path); focus set (1 and 2 hops); each state's
  rendering and the Build button's three outcomes; keyboard order; jest-axe.
- Re-run 61-08 §4's real-browser probe with hover and the panel open (L-143); record the numbers.
- Gates: web gates; build and commit `web/static/` (L-089, L-030).

## 8. Done when

Every item of 61-03 §2 except the copilot drawer works on the GSS data and the synthetic model, every state renders,
and the probe still passes.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-028", "ADR-047", "ADR-093", "ADR-097"]
lessons  = ["L-034", "L-069", "L-089", "L-090", "L-123", "L-137", "L-138", "L-143", "L-144"]
code     = ["genesis/web/src/features/applications/data-model/**"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-03-mockup-data-model.md"]
upstream = ["61-08"]
```
