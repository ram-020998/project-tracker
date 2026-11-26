# 56-07 — Application page: grouped navigation

> **Status:** SPEC-DRAFTED 2026-11-25. Repo: genesis (`web/`). Parent: `specs/phase-56-ui-modernisation.md`. Built by
> **genesis-dev** only after the user approves 56-02 (F5). **Before the build, the spec agent folds in the 56-02
> verdict:** direction A (grouped left rail) or B (header with group tabs and sub-tabs) (D9), plus any changes. Until
> then, §2 describes both.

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
- The default section stays `business-map` unless the 56-02 verdict changes it.

## 2. Layout

- **Direction A:** a slim rail inside the page, left of the content, with group headers and an icon and label per
  section. The active section uses `*-subtle` tokens (L-123). The rail collapses to icons below about 1280 px of
  content width, scrolls on its own, and is a `nav` landmark with `aria-current`.
- **Direction B:** a compact header (name, release, regression badge, 3–4 key stats from the D12 fields, actions) over a
  group tab row and a sub-tab row. Use Radix Tabs, as today, with roving focus inside each row. A group with one
  section hides the sub-row.
- **Header, both directions:** the name, badges and actions stay (Refresh, Full sync, Untrack). The two raw confirm
  `Dialog`s at `:143-174` move to the shared `ConfirmDialog` (F2), with the same wording.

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
upstream = ["56-02", "56-03", "56-05"]
```
