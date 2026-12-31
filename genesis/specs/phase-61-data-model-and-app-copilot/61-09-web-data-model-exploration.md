# 61-09 — Web: the Tables and view drawer — list, hover, details, focus, find path, states

> **Status:** SPEC-DRAFTED 2026-12-31; **folded 2026-12-31** with 61-03's approved revision 2 (D17–D20, D22). Repo:
> genesis (`web/src/features/applications/data-model/`). Parent: `specs/phase-61-data-model-and-app-copilot.md`.
> Built by **genesis-dev** after 61-25 (S6). Implements the rest of D9 (as amended by D18, D19), D14 (12) and the D8 (5)
> / D16 states. **Copy 61-03's As built** ("What it shows" items 2–9, the Drawer row, the keyboard path) and open
> `dev-mockups/e-data-model.html` (rev 2). Ticking tables and Export PDF are 61-26's.

## 1. The drawer (D17)

- **Tables and view**: one right drawer, 380 px (or the canvas width − 24), over the canvas, never pushing it,
  `border-l`, `shadow-e3`, sliding in with `--spring-panel` (instant under reduced motion). Opened from the toolbar or
  with **"/"** (search focused). **Esc closes the newest panel** (a dialog, then the details, then the drawer); focus
  returns to what opened it.
- Contents, top to bottom: **Group by** (Connection · Name prefix · Business entity — disabled with the reason on
  hover when there is no business map; the "stale" note shows over the canvas), **Display** (All columns · Keys only ·
  Names only), **Lines between groups** (On hover · Always → `dm_lines`, drawn by 61-25), **search**, the **group
  filter**, then **the list**. Shared controls only (ADR-093).
- A table's **details** and a **found path** open in the same drawer, with "← All tables" back to the list.

## 2. The list

- Virtualized (`@tanstack/react-virtual`), grouped as the current `dm_group`, each group header with a "Fit" action;
  each row: the name and its column count. **No representation badge or filter** (D18).
- Search over table names, column names, field names, column types **and object names** (token match,
  case-insensitive); column hits are listed under their table.
- Picking a row sets `dm_table` and flies the canvas to the table **clear of the drawer** (offset 388 px; a pick flies to
  at least 1.0; instant under reduced motion).

## 3. Hover and selection

- Hovering a table (canvas or list) highlights it, its neighbours and the joining columns, and fades the rest (boxes
  0.16, lines 0.10); hovering a line shows its relationship, join columns and cardinality. Done with a hovered-id store
  and data attributes + CSS, so 61-08's memoized boxes do not re-render; the 60 ms wait and no-hover-while-moving rules
  from 61-08 hold.
- Clicking selects (`dm_table`) and opens the details; Esc clears.

## 4. Details (61-03 "What it shows" 6)

Group, data source, column count; **Focus · 1 hop / 2 hops**; **Find path from here**; **Center**; the neighbour
diagram (the table on top, up to 10 neighbours on one trunk, click to open one); **Represented by** with each object,
its kind and an Object Wiki link (`/applications/:appUuid/wiki/:objectUuid`) — the only place representations show
(D18); columns (key, name, type, null; the field names per representation on request); related tables (direction,
cardinality, join columns; a click opens that table).

## 5. Focus and find path

- **Focus:** the table + 1 or 2 hops, laid out on its own, at least at the Keys level, opening at ≥ 0.6 on its root;
  a banner chip "Focus: <table> · 2 hops · Clear". URL `dm_focus=<id>&dm_hops=1|2`.
- **Find path:** a dialog (it traps Tab) with two searchable pickers (from the toolbar, or "Find path from here" with
  the first filled); a pure BFS returns up to 3 shortest paths of at most 6 hops; the first is highlighted and fitted
  whole (never below 0.15), and the drawer lists each hop's relationship and join columns. No path → one plain sentence.

## 6. The states (61-02 §2.1; 61-03 "What it shows" 9)

- `not_built` / `partial`: Build data model with the one line on the full refresh (`partial` adds "the data model needs
  one full refresh"); the button → `POST /applications/{app}/sync` `{"mode": "full"}` (existing client); a `409` (a
  sync already running) and a `400` (no dev environment) show their messages; refusal bodies are `{detail, code}`.
- Building (`status.sync_running`): a progress line; the view refreshes when the sync ends.
- `failed`: "Couldn't build the data model at sync N" with `status.error` (the KB sync itself succeeded), and the button.
- `kb_changed_since` (D16): 61-08's header pill plus the button.
- One table; no tables: their own empty states. **No "Other data types" anywhere** (D19), including the No-tables state.

## 7. Keyboard and accessibility (D14 (12); 61-03 "Keyboard only")

The mockup's path must pass at 1024, 1440 and 1920: "/" opens the drawer with the search focused → ↓ into the list
(visible ring) → Enter opens a table, focus to "All tables", the canvas flies it clear → Tab to Close and Focus · 1 hop
→ Enter shows the focus → Tab to Find path from here → type, Enter picks, Enter finds → focus into the path panel → Esc
clears it (focus to the search) → Esc closes the drawer, focus back on Tables and view. The canvas has an accessible
name and a "Skip to table list" link. jest-axe on the drawer, list, details, the dialog and each state. (Space to tick a
row is 61-26's.)

## 8. Tests and gates

- Vitest: search (including object names and column hits); the group filter; fly-to offsets; the BFS (paths, the 6-hop
  cap, no path); focus sets (1 and 2 hops); Esc order; each state and the Build button's three outcomes; jest-axe.
- A real-browser run of §7 at the three widths, and 61-08 §4's probe with hover and the drawer open (L-143); record
  the numbers. Contrast in all 7 colour themes × Light / Dark for the drawer's text and marks (the mockup's minimums are
  the bar).
- Gates: web gates; build + `web/static/` (L-089, L-030).

## 9. Done when

Every item of 61-03's "What it shows" 2–9 works on the GSS data and the synthetic model (ticking and export aside),
every state renders, the keyboard path passes, and the probe still meets its target.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-028", "ADR-047", "ADR-093", "ADR-097"]
lessons  = ["L-034", "L-069", "L-089", "L-090", "L-123", "L-137", "L-138", "L-143", "L-144"]
code     = ["genesis/web/src/features/applications/data-model/**"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-03-mockup-data-model.md"]
upstream = ["61-08", "61-25"]
```
