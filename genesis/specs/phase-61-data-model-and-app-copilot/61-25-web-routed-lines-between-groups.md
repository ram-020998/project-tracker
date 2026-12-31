# 61-25 — Web: routed lines between groups

> **Status:** SPEC-DRAFTED 2026-12-31 (added at the 61-03 fold-in, D21). Repo: genesis
> (`web/src/features/applications/data-model/`). Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by
> **genesis-dev** after 61-08 (S5b). Implements D21. Read 61-08's As built (the layout, the worker, the line checks)
> and 61-03's As built (Decisions D7, the rejected `INCLUDE_CHILDREN` attempt) first.

## 1. What must hold (D21)

- A line whose two tables are in different groups is drawn only when one of its tables is hovered, when a table is
  selected (`dm_table`), or when `dm_lines=always` ("Lines between groups: Always" in the drawer, 61-09).
- When drawn, it is **routed orthogonally through the gaps between groups and between boxes**: never across a box,
  never across a group's label, and never sharing a segment with an unrelated line; its ends attach to the joining
  columns' rows (or the box side at Names level) with the same end marks as in-group lines.
- It meets that standard **in every layout of both data sizes** (GSS ~90 / synthetic 300; 3 groupings × 3 displays).
- Highlighting and fading follow 61-09's hover rules; a between-group line is 1 px until highlighted.

## 2. How (the build picks; record the comparison)

Compare at least two of these on the real layouts and keep the one that passes §1 with the best time:

1. A second ELK pass that routes only the between-group lines over the packed layout, with every group (and its
   label) as a fixed obstacle and ports fixed on the rows.
2. ELK over all edges once the group positions are fixed (positions locked, routing only).
3. A small orthogonal channel router of our own over the gap grid between the packed groups (the 48 px gaps and the
   in-group gaps), with segment separation by track assignment.

The router runs in the layout worker, after the group layout, cached per `(built_sync_id, dm_group, dm_view)`; for
`hover` mode compute the routes once per layout and draw on demand. **A new dependency** (e.g. a libavoid build) needs
the user's yes before it is added and a line in the release notes. If no option meets §1 for a layout, do not draw a
crossing line: stop and report the case to the user with screenshots (hiding between-group lines is the safe interim).

## 3. Tests and gates

- Extend 61-08's layout check to between-group lines with `always` on: over both sizes × 3 groupings × 3 displays,
  **0 lines through a box or a label, 0 shared segments with an unrelated line**; record route counts and times.
- Re-run 61-08's performance probe with `always` on and with hover (L-143); the p95 target holds.
- Vitest for the router's pure parts (obstacle building, track assignment, ports); jest-axe unchanged.
- Gates: web gates; build + `web/static/` (L-089).

## 4. Done when

Between-group lines are shown per §1 and pass the extended checks in all 18 layouts; the As built records the chosen
method, the rejected ones with numbers, and any dependency the user approved.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-097"]
lessons  = ["L-015", "L-034", "L-067", "L-089", "L-090", "L-143"]
code     = ["genesis/web/src/features/applications/data-model/**"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-03-mockup-data-model.md", "tracker:specs/phase-61-data-model-and-app-copilot/61-08-web-data-model-canvas.md"]
upstream = ["61-08"]
```
