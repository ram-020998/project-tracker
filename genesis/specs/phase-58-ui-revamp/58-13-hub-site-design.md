# 58-13 — The Hub site gets the Phase 58 design

> **Status:** SPEC-DRAFTED 2026-12-14 (added after the build: the Hub site was missed from the original plan, D28).
> Repo: **genesis-hub-site** (branch `main`, untagged, ADR-092). Parent: `specs/phase-58-ui-revamp.md`. Built by
> **genesis-appian-dev** with the skills `genesis-appian-dev`, `genesis-appian-js-site` and
> `genesis-appian-development`. **No acceptance and no release sub-spec for this one (D28):** the builder's own gates,
> probe and review are the check; the user uploads the ZIP to Appian by hand later. Independent of 58-09 / 58-10 (a
> different repo; genesis is not touched).
> Design source: Genesis as built at `54b187fc` (58-02..58-08, 58-11) and the mockup
> `dev-mockups/b-rail-and-panel.html`. Port Genesis, not the mockup: Genesis already holds the contrast fixes, the
> real-data choices and D22–D26.

## 1. Why

The Hub site (`genesis-hub-site`, the read-only view of the shared Hub for people without Genesis) mirrors Genesis's
look from v0.85.0: a 248 px sidebar, a top bar, Indigo light/dark. After Phase 58 the two products no longer look like
one family. The site should get the rail, the context panel, the colour themes and the page parts, showing only the
data the Hub already serves.

## 2. Today (survey 2026-12-14; detail in the repo's `docs/`)

- Plain JavaScript (CSP forbids `innerHTML`): one IIFE `site/assets/js/app.js` (1 112 lines, an `h()` DOM builder),
  `site/assets/js/icons.js` (42 Lucide icons via `tools/extract_icons.mjs`), hand-written CSS
  `site/assets/css/tokens.css` (Genesis v0.85.0 tokens + a site-only block from line 140) and `app.css`; Poppins
  bundled; History-API routing on real paths with `?tab=`.
- Pages: Home (`gh_mui_home`), Application (`?tab=overview|object-wiki|features`), Feature
  (`?tab=overview|artifacts|stories`, the artifact preview dialog), Story, Object Wiki page, Workbench + read-only board,
  Team.
- Shell: `.sidebar` (brand, Workspace: Home, Workbench + one row per application; Team; footer with "Read-only",
  contract version, user) and a top bar (breadcrumbs, light/dark toggle, avatar menu); a ≤ 900 px drawer.
- Theme: `theme-light|theme-dark` on `<html>`, `localStorage["genesis-hub.theme"]` (try/catch).
- Gates: `node --check`, `build_site.py` (CSP + API rules, hashed assets, the ZIP), `tools/make_fixtures.py`,
  `tools/smoke.cjs` (12 routes, light + 3 dark, expected texts, screenshots).
- Porting procedure: `docs/porting-genesis-ui.md` (classes A tokens · B primitives · C same-data screens · D more data
  · E new screens · F Genesis-only); `docs/component-map.md` maps Genesis files to Hub helpers; the sync log's
  baseline is `f94c365a` (v0.85.0).

## 3. Scope (D28)

**In:** the shell, the colour themes and the Appearance popover, the search palette, the page parts, and every
existing page restyled or re-laid out from Genesis's Phase 58 version where the Hub has the data.
**Out:** any change to `sail/`, the `gh_mui_*` web APIs, `GH_MUI_*` rules or `api-contract.md` (ADR-092, ADR-064: a
new data need stops the work and is reported — it needs a Genesis spec); Phase 58 features with no Hub data (needs you,
the notification bell, the Chat composer and Ask actions, run metrics, pins, Sync, Settings pages, Runs, Schedules,
Catalog, Knowledge, Quality and Operate sections); deploying to Appian.

## 4. Port procedure

Follow `docs/porting-genesis-ui.md` from the sync log's baseline `f94c365a` to genesis **`54b187fc`**: list `git log
f94c365a..54b187fc` over the mirrored Genesis paths, classify each change A–F, run the data check, and record the
classification table in the new sync-log entry. The main Genesis sources:

| Hub target | Genesis source (at `54b187fc`) |
|---|---|
| `tokens.css` (class A, re-copied by the script that keeps the site-only block) | `web/src/styles/tokens.css` |
| a plain-JS theme list + store (`themes.js` or inside the shell script) | `web/src/styles/themes.ts`, `web/src/stores/theme.ts`, `web/index.html` (pre-paint script) |
| utilities in `app.css` (`anim-in`, `anim-drawer`, `live-dot`, `progress-live`, `hero-bg`, `hero-dots`, `float-light`, rail, tile and `-on-subtle` classes) | `web/src/styles/index.css`, `web/tailwind.config.ts` |
| rail, context panel, panel rows and tree, palette, Esc stack, hotkeys | `web/src/shared/layout/{Rail,ContextPanel,panel-parts,panel-state,CommandPalette,escape-stack,shell-hotkeys,account,nav}.tsx/ts` |
| page parts | `web/src/shared/layout/{Page,PageHeader}.tsx`, `web/src/shared/ui/{section-box,data-table,segmented,badge,button,switch,stat-tile,health-icon,kbd,app-tile,app-tile-hue,theme-scope}.tsx/ts`, `web/src/shared/feedback/states.tsx` |
| Home | `web/src/features/applications/ApplicationsPage.tsx` and its hero/card parts (58-05) |
| Application tree and pages | `web/src/features/applications/{AppPanel,app-tree,OverviewSection}.tsx/ts`, `object-wiki/**`, `features/**` (58-06) |
| Boards panel and board page | `web/src/shared/layout/panels.tsx` (boards), `web/src/features/workbench/**` (58-11) |

Every component becomes `h()` helpers and CSS classes; every colour is a token class; no inline style (CSP).

## 5. The shell (D28 (2)–(4))

- **Rail (72 px, `--rail-bg`):** the Genesis "G" mark (links Home); Search; Home (`/applications`), Boards
  (`/workbench`), Team (`/team`); at the bottom the theme button (§6) and the avatar (initials from the session user's
  name; its menu: Open Appian, Appian Designer for admins, Sign out). A small "Read-only · Hub contract <version>"
  line moves to the avatar menu's header (today's sidebar footer), so the read-only nature stays visible.
  Active state for nested routes (`/applications/**` → Home, `/workbench/**` → Boards). Icon + 10.5 px label, as
  Genesis.
- **Context panel (248 px):** Boards — one row per application board (tile, name, story count as today's sidebar
  rows); an open application — "← Home", the switcher (applications from the data already loaded; health is not in
  the Hub, so no health line), and the tree **Summary** (Overview, Object Wiki) · **Features**, mapped to today's
  `?tab=` ids (old URLs keep working). Feature, Story and Object Wiki pages keep the app panel with Features or Object
  Wiki selected. Home and Team have no panel. ⌘\ hides/shows (persisted in the Hub's own key); below 1100 px the panel
  overlays the content with a scrim, Esc and focus return (replaces today's ≤ 900 px drawer); one Esc stack.
- **No top bar:** breadcrumbs move into the page header (Genesis's `PageHeader` crumbs).
- **Search palette:** the rail item, ⌘K/Ctrl-K or "/" (not in a field); a `<dialog>` built with `h()`, the Genesis
  drop-in look; groups Pages (Home, Boards, Team), Applications (from loaded data, names as the Hub shows them), Actions
  (Switch theme, Open Appian); arrow keys, Enter, Esc. No server search.

## 6. Themes and the Appearance popover (D28 (5), (7))

- Port Genesis's seven themes (with the 58-03 values: Appian dark mix 52 %, Ember `#ba3e0c`, Graphite `#245fe2`, the
  `-on-subtle` badge text tokens) and Light · Dark · System (System follows `prefers-color-scheme` live). Apply mode
  class and `data-palette` before first paint from a hashed external script loaded first in `<head>` (no inline script,
  CSP).
- Storage: the Hub's own keys (e.g. `genesis-hub.theme` for the mode, `genesis-hub.palette`); an existing
  `genesis-hub.theme` of `light`/`dark` keeps working; nothing stored → System; keep the try/catch guard (storage
  availability inside Appian is unproven).
- The rail's theme button opens an **Appearance popover**: Light · Dark · System and the seven colour swatches, each
  preview drawn inside its own scoped element (`data-palette` + mode class on the element, as Genesis's `ThemeScope`),
  so it uses the real tokens — no colour literals. A quick light/dark flip stays available (the popover's mode row).
- Contrast: every theme × mode ≥ 4.5:1 for text pairs (white on brand, rail labels, active rows, badge tones, hero
  text) and 3:1 for icons — measured by the smoke probe on the rendered page.

## 7. Pages (D28 (6), D10)

- **Home:** the hero from Genesis 58-05 (`.hero-bg`, dots, the session user's greeting by time of day, today's date;
  the status line and chips only from `gh_mui_home` figures; no composer, no needs-you strip) and the application
  cards in Genesis's card style with the Hub's fields (no pin, no Sync, no Ask; Board opens `/workbench/<app>`); 2 per
  row below 1280 px, 3 from 1280 px (D24). Today's KPI cards and the recent-activity list stay (D10), restyled as
  StatTiles and a SectionBox.
- **Application:** Overview (today's delivery progress, lane mix and KB snapshot history in SectionBoxes/StatTiles),
  Object Wiki (Genesis 58-06's master-detail with today's search, type filter and paging), Features (Genesis's
  features table; the stage bar only from the stages the Hub returns — today four: spec, ux_design, technical_design,
  breakdown — so it has as many segments as the Hub has data, no "Stories" or "Test design" segment invented).
- **Feature, Story, Object Wiki page:** today's content on the page parts (PageHeader with the full trail,
  SectionBox, DataTable, Badge, EmptyState framed for page-level empties); the artifact preview dialog unchanged in
  behaviour.
- **Workbench / board:** the board under a PageHeader, full height; today's filters (feature, type, search) and lanes
  kept; read-only (no drag).
- **Team:** today's content on the page parts (no panel).
- Every view, filter and action each page has today stays reachable; list them before → after in the As built.

## 8. Code layout and gates (D28 (8)–(9))

- Split `app.js` when it passes ~2 000 lines into several `<script defer>` files (e.g. `shell.js`, `parts.js`,
  `pages-*.js`, `theme.js` loaded first); `build_site.py` hashes each. Add any new Lucide icon through
  `tools/extract_icons.mjs` from genesis's lucide-react.
- Gates, one step per message (L-089): `node --check` on every JS file; `python3
  ~/.kiro/genesis/skills/genesis-appian-js-site/scripts/build_site.py build --src site --url-stub genesis-hub-next`
  with 0 errors and every warning read; `python3 tools/make_fixtures.py`; `node tools/smoke.cjs
  ../playwright-appian/node_modules`.
- Update `tools/smoke.cjs`: its theme init for the new storage keys, its expected texts for changed headings, every
  route in light and dark, every colour theme on Home and one application page, the contrast pairs of §6, the panel
  overlay below 1100 px, and widths 1024 / 1280 / 1440 / 1920 (L-090).
- Commit the rebuilt `build/genesis-hub-next-site.zip`; append `docs/genesis-sync-log.md` (baseline `54b187fc`, the A–F
  table, what was ported and not, the ZIP sha256); update `docs/component-map.md` and `docs/architecture.md` for the
  new shell. Commits local on `main`; never push (D28).
- A review by the builder's reviewer (genesis-review on the diff) before marking BUILT is enough; no 58-09 row and no
  58-10 step.

## Context manifest

```toml
areas    = ["hub-site"]
adrs     = ["ADR-055", "ADR-064", "ADR-092"]
lessons  = ["L-078", "L-089", "L-090", "L-109"]
code     = ["genesis-hub-site/site/**", "genesis-hub-site/tools/**", "genesis-hub-site/docs/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md", "tracker:dev-mockups/b-rail-and-panel.html", "genesis-hub-site/docs/porting-genesis-ui.md", "genesis-hub-site/docs/component-map.md", "genesis-hub-site/docs/genesis-sync-log.md"]
upstream = ["58-03", "58-04", "58-05", "58-06", "58-11"]
```
