# 61-19 — Page descriptions: the application sections

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`web/src/features/applications/**` and the section bodies of
> `appSections.ts`). Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-18 and
> 61-09 (S16). Implements D4 for the Applications list and every section of an application. Same builder rules as
> 61-18 §1.

## 1. Pages (remove each from `PAGE_DESCRIPTION_PENDING`)

Every description carries `ids.app_uuid` and the app's name in `title`; the registry id is
`application.<section>` (one entry per `?tab=` section, 61-16 §1).

| Section | Describes |
|---|---|
| Applications list (`ApplicationsPage`) | filters, visible apps (uuid, name, last sync status, open features) |
| Overview | counts shown (objects, bundles, features, stories in progress), last sync, regression status |
| Business Map | the view (capability / value stream), the selected capability or entity, map status (ready / stale) |
| Object Wiki | filters, visible objects (uuid, name, type), the selected one |
| **Data model** | `dm_group`, `dm_view`, `dm_lines`, `dm_table` (with the table's name), focus and hops, picked tables (`dm_pick`, count + first names), a find-path pair, `status.state`, `kb_changed_since`, visible groups with counts; never column lists beyond the selected table's key columns; never `other_types` (D19) |
| Features | filters, visible features (id, name, stage states) |
| Library | the tab (actions / setups / case scripts), filters, visible items (key, name) |
| Regression | packs and the suite shown (key, name, last status) |
| Executions | filters, visible executions (key, status, started) |
| Flow map (section) | the selected screen / state, counts |
| Test Impact | the picked objects (uuid, name), hop count, number of cases reached |
| Setup | readiness items and their state; test users by name only, never a password (ADR-082) |
| Syncs | visible syncs (id, kind, status, time), a running sync |
| Releases | visible releases |
| Business Artifacts | visible linked documents (id, title) |

The Data model builder lives in `features/applications/data-model/` and reads the URL state 61-08, 61-09 and 61-26
defined; its `pageLine()` must read like the mockup's "On: AS GSS Full Application · Data model · 92 tables ·
AS_GSS_RATING selected" (and "· group by: Connection" when nothing is selected). Fill each section's registry
`suggestions` (61-16 §1) as 61-18 does.

## 2. Tests and gates

One builder test per section (including the Data model's states and a selected table); the forbidden-keys test from
61-18; the coverage test with the shrunk pending list. Gates: web gates; build + `web/static/` (L-089).

## 3. Done when

The Applications list and all fourteen sections describe themselves and are off the pending list.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-082"]
lessons  = ["L-089", "L-094", "L-129", "L-138"]
code     = ["genesis/web/src/features/applications/**"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-18-page-descriptions-shell-pages.md"]
upstream = ["61-18", "61-26"]
```
