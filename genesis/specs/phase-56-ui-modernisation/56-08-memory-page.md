# 56-08 — Memory page: graph, list and inspector

> **Status:** SPEC-DRAFTED 2026-11-25. Repo: genesis (`web/`). Parent: `specs/phase-56-ui-modernisation.md`. Built by
> **genesis-dev** only after the user approves 56-02 (F5). **Before the build, the spec agent folds in the 56-02
> verdict:** graph direction A (refined full graph) or B (focus view) (D14), plus any changes.

## 1. Graph (`web/src/features/memory/MemoryGraph.tsx`, `graph.ts`)

- **Performance, both directions:**
  - Run the d3-force simulation to a settled layout off the render path: a fixed tick budget, or the KiroCrew approach
    of a time cap (`KiroCrew/website/src/pages/knowledge/KnowledgeGraph.tsx:25-31`). Then render once.
  - Never re-render React per tick. Today a counter re-renders on every tick.
  - Dragging updates only the dragged node and its edges.
  - Keep `d3-force`, `d3-zoom` and `d3-selection`. Add no graph library (D14).
- **Look:**
  - Nodes are rounded chips with a type icon and the `--mem-*` colour, labels with an ellipsis, and a full-label
    tooltip.
  - Edges have arrowheads, and the `rel_type` label shows on hover or focus. Invalidated edges stay dashed.
  - Drop the dotted "starfield" background.
  - Controls use shared primitives: zoom in, zoom out, reset, a focus button, and a legend that doubles as a type
    filter. Today these are inline-styled.
  - Neither theme uses raw colours (ADR-027).
- **Direction A:** the full graph with level-of-detail. Labels hide below a zoom threshold, and neighbours are lit on
  hover (L-034). Above a node cap (start at 300, record the final value), only the top-degree nodes show, with a notice
  and "Show all".
- **Direction B:** the focus view. The selected entity is centred, with 1- and 2-hop rings and a depth switch. A side
  list of entities (searchable) moves the focus. The data is `GET /memory/graph?entity_ref=…&depth=…`, which exists.
- **Toolbar:** "Find node…" search, the "As of" `DatePicker` (56-03), and "Show invalidated".
- **Keyboard:** nodes stay focusable buttons (Enter or Space opens the list for the entity, as today), and arrow keys
  move between neighbours.

## 2. List (`MemoryList.tsx`)

- The shared `DataTable` replaces the hand-rolled table. It has sortable Text, Type, Scope, Importance, Created and
  Updated columns, using 56-05 §5's `sort` and `order`.
- "Load more" pages with `offset` or `cursor`, replacing the fixed `page_size` 100, and shows the count shown out of
  the total.
- Scope and type filters are `SegmentedControl`s (D8). Search and the bulk actions (Pin, Verify, Archive) stay, and
  the flags show as badges.
- Set column widths from a real-browser probe (L-090).

## 3. Inspector (`MemoryInspector.tsx`)

Restyle the inspector with `SectionCard` and `DefinitionList` (54-03 shared pieces). It keeps editing text, summary,
importance, type and tags. Delete and re-scope keep the `ConfirmDialog` from 56-03 §4.

## 4. Privacy (L-129, ADR-053)

Tests and mockups use stub memories only. Any screenshot from a real store is redacted before its first commit.
Personal memories never appear in shared evidence.

## 5. Tests and gates

- Vitest + jest-axe:
  - the layout function is pure and settles within the budget
  - no per-tick render (count renders)
  - the legend filter works
  - focus view depth
  - list sort, paging and filters against the 56-05 fixtures (L-011)
  - the inspector confirms
- `npm run lint && npm run typecheck && npm test`, then `npm run build` and commit `web/static/` as separate steps
  (L-089).
- Real-browser screenshots at 1280 / 1440 / 1920 px, light and dark, with 40 and 300 stub nodes.

## As built

_(genesis-dev fills in.)_

## Context manifest

```toml
areas    = ["memory", "web-shell"]
adrs     = ["ADR-027", "ADR-053", "ADR-054", "ADR-055"]
lessons  = ["L-011", "L-014", "L-034", "L-066", "L-069", "L-089", "L-090", "L-123", "L-129"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/56-02-mockups.md"]
code     = ["genesis/web/src/features/memory/**"]
upstream = ["56-02", "56-03", "56-05"]
```
