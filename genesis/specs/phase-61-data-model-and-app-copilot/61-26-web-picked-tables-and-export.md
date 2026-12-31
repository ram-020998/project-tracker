# 61-26 — Web: picked tables as a view, and Export PDF

> **Status:** SPEC-DRAFTED 2026-12-31 (added at the 61-03 fold-in, D20). Repo: genesis
> (`web/src/features/applications/data-model/`). Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by
> **genesis-dev** after 61-09 (S6b). Implements D20. Copy 61-03's As built (note 6, "Export" row, the `dm-export.cjs`
> probe and its two print fixes) and the approved `dev-mockups/e-data-model.html` (rev 2).

## 1. Picked tables

- Each list row (61-09) gains a tick box (Space toggles it from the keyboard); the list shows how many are ticked.
- **Show only these** turns the ticked tables into the view, laid out on their own like a focus, with a banner
  ("<N> picked tables · Edit · Show all"). Edit returns to the list with the ticks kept; Show all restores the grouped
  model. Client state only (URL `dm_pick=<id,id,…>` so a reload keeps it); no saved views (D9).

## 2. Export PDF

- The toolbar's **Export PDF** opens a small popover: **What's on screen** or **The whole view** (refits the current
  view to the page's shape, then restores it), **Landscape** or **Portrait** (A4: 1047×690 / 718×1019 px usable).
- It exports the **current view, whatever it is** — the grouped model, a focus, the picked tables or a found path — with
  the current Group by and Display.
- Mechanism: the browser's print to PDF ("Save as PDF") with a print stylesheet that keeps only the canvas and a title
  line — the application, what the view shows, the display, the date and a one-line key; the canvas is scaled with CSS
  `zoom` to fit. **No new dependency.** The stylesheet must **collapse the hidden app's height** (or the page splits in
  two) and **keep the SVG marker defs visible** (or the end marks disappear) — the two faults the mockup's probe found.
- No rail, drawer, toolbar, minimap, legend or copilot launcher in the PDF.

## 3. Tests and gates

- Vitest: tick and Space; Show only these / Edit / Show all; `dm_pick` parsing; the popover's choices; the print-title
  text per view kind.
- A real-browser export probe (port of `dm-export.cjs`, through Chromium's print path): four exports — the overview on
  screen landscape, the whole view portrait, a focus, four picked tables — **each PDF exactly one page**, with the title
  line, the view's description and the end marks, and no app chrome. Re-run 61-08 §4's probe with a picked view (L-143).
- jest-axe on the popover and the banner. Gates: web gates; build + `web/static/` (L-089).

## 4. Done when

Picked tables form a view that survives a reload, and every view exports to a one-page PDF that passes the probe.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-093", "ADR-097"]
lessons  = ["L-089", "L-090", "L-123", "L-138", "L-143"]
code     = ["genesis/web/src/features/applications/data-model/**"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-03-mockup-data-model.md", "tracker:specs/phase-61-data-model-and-app-copilot/61-09-web-data-model-exploration.md"]
upstream = ["61-09"]
```
