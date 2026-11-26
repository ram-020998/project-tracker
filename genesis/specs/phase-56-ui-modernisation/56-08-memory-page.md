# 56-08 — Memory page: graph, list and inspector

> **Status:** SPEC-DRAFTED 2026-11-25; the 56-02 verdict is folded in (2026-11-26: **graph direction A**, D20). Repo:
> genesis (`web/`). Parent: `specs/phase-56-ui-modernisation.md`. Built by **genesis-dev** after 56-03 and 56-05. The
> approved drawing is the reference: `web/src/dev/mockups/phase56/memory-graph.tsx` (direction A) and
> `memory-list.tsx` at genesis `94ed1174`.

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
- **Direction A (chosen, D20):** the full graph with level-of-detail. Lay it out once (about 300 synchronous ticks, as
  in the mockup, or a time cap for large graphs) before the first paint. Neighbours are lit on hover. Low-degree
  entities draw as **dots below 130 % zoom**, as the 56-02 300-entity case showed (L-034). Above a node cap (start at
  300 and record the final value), show only the top-degree nodes, with a notice and "Show all". Clicking an entity
  still opens its list (today's behaviour), and "focus selected" centres it. The focus view (direction B) is not
  built.
- **Toolbar:** "Find node…" search, the "As of" `DatePicker` (56-03), and "Show invalidated".
- **Keyboard:** nodes stay focusable buttons (Enter or Space opens the list for the entity, as today), and arrow keys
  move between neighbours.

## 2. List (`MemoryList.tsx`)

- The shared `DataTable` replaces the hand-rolled table. It has sortable Text, Type, Scope, Importance, Created and
  Updated columns, using 56-05 §5's `sort` and `order`.
- "Load more" pages with `offset` or `cursor`, **25 at a time** as drawn, replacing the fixed `page_size` 100, and
  shows the count shown out of the total.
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
  - the legend filter works (with counts)
  - dots below 130 % zoom at 300 entities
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
upstream = ["56-02", "56-03", "56-05", "56-06"]
```
