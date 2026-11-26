# 56-07 — Application page: grouped navigation

> **Status:** SPEC-DRAFTED 2026-11-25; the 56-02 verdict is folded in (2026-11-26: **direction B**, D19). Repo:
> genesis (`web/`). Parent: `specs/phase-56-ui-modernisation.md`. Built by **genesis-dev** after 56-03 and 56-05. The
> approved drawing is the reference: `web/src/dev/mockups/phase56/app-page.tsx` (direction B) at genesis `94ed1174`.

## 1. Navigation model (D9)

- One config, `web/src/features/applications/appSections.ts`, lists the groups and sections in order:
  - **Understand:** `overview`, `business-map`, `object-wiki`
  - **Build:** `features`, `business-artifacts`
  - **Quality:** `testing`, `test-impact`
  - **Operate:** `syncs`, `releases`
  
  Each section has `{id, label, icon, group, element}`, where `id` = today's `?tab=` value. Adding a tab means adding
  one entry.
- **Links keep working:**
  - `?tab=<id>` still selects the section (`ApplicationDetail.tsx:34-57`).
  - An unknown id falls back to the default.
  - `…/wiki` still redirects.
  - Every sub-route outside the tabs is untouched (`app/router.tsx:~96-110`).
  - A test walks every id and every in-app link that builds `?tab=`. The dev lists those links (L-094).
- The default section stays `business-map` (D19), so opening the page lands on Understand → Business Map.

## 2. Layout (direction B, D19)

- **Header, one row:**
  - The name, release badge and regression badge (`RegressionBadge`, unchanged here).
  - 4 key stats: **Objects**, **Open features**, **Stories in progress** and **Last sync**, read from
    `GET /applications/{uuid}` (the 56-05 §4 fields, L-039).
  - The actions on the right: Refresh, Full sync, Untrack. They stay on the same row at 1280 px; 56-02 found them
    wrapping and fixed it.
- **Group tabs:** Understand · Build · Quality · Operate, each with a count of its sections. Below them is a sub-tab
  row of the selected group's sections.
  - A group with one section hides the sub-tab row.
  - Use Radix Tabs as today, with roving focus inside each row.
  - Selecting a group opens its first section, or the section last used in that group in this session.
  - The active state uses the `--primary-subtle` token from 56-06 §4 (L-123).
  - With 15 sections (stubbed in a test), both rows still fit or scroll sideways without wrapping, like the
    `SegmentedControl` rule in D22.
- **Confirms:** the two raw confirm `Dialog`s at `ApplicationDetail.tsx:143-174` move to the shared `ConfirmDialog`
  (F2), with the same wording.

## 3. Tests and gates

- Vitest + jest-axe: every section reachable by mouse and keyboard; `?tab=` round trip for every id; the `…/wiki`
  redirect; Full sync and Untrack confirms.
- `npm run lint && npm run typecheck && npm test`, then `npm run build` and commit `web/static/` as separate steps
  (L-089).
- Real-browser screenshots at 1280 / 1440 / 1920 px, light and dark, with the longest section labels and with a 15th
  section stubbed in to prove room for growth (L-090).

## As built

_(genesis-dev fills in.)_

## Context manifest

```toml
areas    = ["web-shell", "kb-sync", "features-stages", "stories-workbench", "browser-testing"]
adrs     = ["ADR-027", "ADR-049", "ADR-055", "ADR-071"]
lessons  = ["L-014", "L-069", "L-089", "L-090", "L-094", "L-123"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/56-02-mockups.md"]
code     = ["genesis/web/src/features/applications/ApplicationDetail.tsx", "genesis/web/src/features/applications/appSections.ts", "genesis/web/src/app/router.tsx"]
upstream = ["56-02", "56-03", "56-05", "56-06"]
```
