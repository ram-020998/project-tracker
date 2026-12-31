# 61-03 — Mockup: the Data model tab (Genesis kit, user-approved)

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: project-tracker (`genesis/dev-mockups/`). Parent:
> `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** beside the backend work (S1b, D11).
> **Gate:** the user approves a revision of the mockup before 61-08 or 61-09 starts; the approved revision number is
> recorded in the As built and in the umbrella status. Shapes come from 61-02 §2.1.

## 1. Files

- `dev-mockups/e-data-model.html` — one clickable page, added to `dev-mockups/index.html`.
- Uses the shared kit (`dev-mockups/shared/{tokens.css,kit.js,tw-config.js}`), **refreshed from the shipped tokens**
  (`genesis/web/src/styles/tokens.css`, `styles/themes.ts`, v0.87.0) if they moved since 60-03; a refresh must not change
  how `b-rail-and-panel.html` or `d-chat.html` render beyond the token values.
- The canvas may use React Flow + ELK from a CDN (the same libraries and versions as the app: `@xyflow/react` 12.3.5,
  `elkjs` 0.9.3) so the motion and zoom feel are the real ones; or a faithful SVG stand-in if that proves too slow to
  build — say which in the As built.
- A "Mockup" panel (not part of the design, as in `b-rail-and-panel.html`): theme Light/Dark, colour theme (Indigo,
  Ocean, Ember at least), reduced motion on/off, data size (GSS ~90 tables / large ~300 tables), state picker.

## 2. What it must show (D7, D9, D10, D14 (10)–(13), D16)

Inside the Phase 58 shell (rail + context panel with the application's section tree, "Data model" under Summary),
with dummy but realistic Appian content (GSS-like names: `AS_GSS_RATING`, `AS_GSS_EVALUATION`, `AS_GAM_R_COUNTRY`,
synced and classic record names, CDT names; no real user text, L-129):

1. **The grouped overview** at three zoom levels: names + column count only; keys; all columns. Groups as tinted,
   labelled containers; relationship lines solid (record) and dashed (inferred) with crow's-foot or 1/N end marks;
   badges CDT / Record / Synced on each box.
2. **Group by** switch: Connection, Name prefix, Business entity (with its "stale" note and the "Other" group).
3. **Display** switch: All columns / Keys only / Names only; minimap; fit-to-group; zoom controls.
4. **Left list:** search over tables, columns and types; filters by group and by representation; a pick flies the
   canvas to the table.
5. **Hover:** a table's neighbours and the joining columns highlighted, everything else faded.
6. **Detail panel** (right) for a selected table: columns with keys and types; "Represented by" with links to the
   Object wiki; related tables; a small diagram of the neighbours.
7. **Focus** (one table + 1 or 2 hops) and **Find path** (two tables → the path highlighted, with a list of hops).
8. **"Other data types"** list (CDTs with no table; non-table record sources).
9. **States:** not built ("Build data model" button + one line on what it does: a full refresh from Appian); building
   (sync running); failed at sync N with the reason; "built at sync N; the KB has changed since" note (D16); an app with
   one table; an app with no tables.
10. **The copilot drawer closed** (only its rail button visible), so 61-04's drawer can be tried over this page.

## 3. Quality bar

- Readable at the large size without overlap of labels; no animated dashed edges (61-01 §4, Liam ERD).
- Contrast AA in every theme × mode pair the kit offers; focus rings visible; the list and panel usable by keyboard
  alone (D14 (12)).
- Widths 1280, 1440, 1920 and a narrow 1024 (panel collapses, the list becomes a drawer).

## 4. Done when

The user has approved a revision; the As built records the revision, the screenshots' location (if any), and every
design detail 61-08 / 61-09 must copy (sizes, zoom thresholds, colours by token name, the group palette).

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-097"]
lessons  = ["L-034", "L-090", "L-123", "L-129"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-01-findings.md", "tracker:specs/phase-61-data-model-and-app-copilot/61-02-api-and-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-03-chat-mockup.md"]
upstream = ["61-02"]
```
