# 58-13 — The Hub site gets the Phase 58 design

> **Status:** BUILT 2026-12-16 (built in a genesis-dev session with the three skills below; review SHIP after two
> rounds, `reviews/58-13-review.md`). Drafted 2026-12-14 (added after the build: the Hub site was missed from the original plan, D28).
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

## 9. As built

**Base:** genesis-hub-site `d936a76` (main, untagged; tree clean apart from the untracked-change `.DS_Store`, never
committed). Design source genesis `54b187fc` (read only; genesis, genesis-workflows and playwright-appian untouched).
Nothing pushed, tagged or uploaded to Appian (D28).

**Commits (genesis-hub-site main, local only).**
- `b942ff1` — the port: rail, context panel, palette, Appearance, themes, page parts, every page; `app.js` split into
  deferred scripts; the rebuilt ZIP and unpacked build; `tools/smoke.cjs` rewritten; fixtures extended.
- `12c47dd` — docs: `genesis-sync-log.md` entry (baseline `54b187fc`, the A–F table, ported / skipped), `component-map.md`
  rewritten, `architecture.md` §2/§5, `porting-genesis-ui.md` §4.2–§4.6, `verification.md`, `backend-cookbook.md`,
  `README.md` (file names).
- `81ac79b` — review round 1 fixes (M1, M2, m1, m2, m3, n1, n2, n3), the rebuilt ZIP, `build/smoke/` untracked.
- `3a62837` — docs: the ZIP sha256 after round 1; `build/smoke/` is regenerated output.
- `1cbb3dd` — review round 2 nits n4, n5 (with the smoke line `review n5`), the rebuilt ZIP.
- `ab8c036` — docs: the final ZIP sha256.
- After each bundle commit a rebuild left `git status --short --untracked-files=all` showing only ` M .DS_Store`
  (L-089, checked in a later message than the build).

**Files.**
- `site/index.html` — the shell markup (`nav#rail`, `aside#panel`, `#panel-scrim`, `main#main`, no sidebar or top
  bar); `theme.js` first in `<head>` without `defer`, then the CSS, then seven deferred scripts; `<meta theme-color>`.
- `site/assets/js/theme.js` (new, 107 lines) — themes.ts + stores/theme.ts + the pre-paint script as one external,
  hashed file (`window.GH_THEME`).
- `site/assets/js/core.js` (new) — configuration, DOM helpers, formatting, vocabulary, the page parts, the API client,
  routing helpers, the app sections (`APP_SECTIONS`, `resolveTab`, `sectionPath`, `sectionCrumbs`), the Esc stack, the
  preview dialog. `shell.js` (new) — rail, panel (Boards, app switcher + ⋯ + tree), palette, Appearance, popups,
  hotkeys. `pages-home.js`, `pages-app.js`, `pages-board.js`, `main.js` (new). `app.js` deleted (1 112 lines → seven
  files, 1 933 lines in all, the largest `shell.js` at 528).
- `site/assets/css/tokens.css` — Genesis `54b187fc` copied verbatim (the porting script), site-only block kept with
  `--dur-slow`, `--rail-w`, `--panel-w` (`--nav-width`, `--topbar-height` removed). `app.css` rewritten (~730 lines).
- `site/assets/js/icons.js` — 52 icons (10 new: panel-left, chevrons-up-down, chevron-down, ellipsis, check,
  arrow-right, palette, monitor, corner-down-left, plus) through `tools/extract_icons.mjs`.
- `tools/smoke.cjs` rewritten; `tools/make_fixtures.py` (+6 applications, +2 wiki pages, a per-id wiki-page fixture);
  `.gitignore` (`build/smoke/`); `build/genesis-hub-next-site.zip` + `build/genesis-hub-next/`.
- Not changed: `sail/**`, every `gh_mui_*` web API, every `GH_MUI_*` rule, `api-contract.md` (`git diff d936a76.. --
  sail api-contract.md` is empty).

**Gates (one step per message, at `ab8c036`).** `node --check` on every `site/assets/js/*.js` and `tools/smoke.cjs`:
clean. `build_site.py build --src site --url-stub genesis-hub-next`: **0 errors, 0 warnings**; 17 files, 94,553 bytes,
sha256 **`654568920f38a9a5340e374dfaa6e915dc6cdd1f4e6bd9ff252bf6398c9a7caf`** (the ZIP to upload). `python3 tools/make_fixtures.py`: 10
fixtures. `node tools/smoke.cjs ../playwright-appian/node_modules`: **ALL OK**, 110 lines — 13 routes × light/dark
(texts, one h1, the rail item lit, the panel, no sideways scroll, no old top bar/sidebar), the preview dialog, 7 themes
× 2 modes × (Home, Overview) with the contrast pairs, 4 widths × 2 modes × 4 pages, the overlay (two lines), the shell
(nine lines), the pages (two lines) and the review steps (ten lines).

**Smoke screenshots:** `genesis-hub-site/build/smoke/` (git-ignored, regenerated each run): `<route>-<light|dark>.png`,
`theme-<palette>-<mode>-<home|app-overview>.png`, `w<1024|1280|1440|1920>-<page>-<mode>.png`, `overlay-1024-open.png`,
`palette-1440-light.png`, `appearance-1440-light.png`, `appearance-1440-ember-dark.png`, `preview-light.png`; the
measured pairs in `contrast.json` and `contrast-worst.json`.

**Contrast (measured by the smoke on the rendered page, Chromium; worst over Home and the Overview page).** Text
≥ 4.5:1, icons ≥ 3:1 in every theme × mode. The probe kit puts real classes in real containers (a section box on
surface-1, a toolbar on surface-2, the canvas); the hero text is measured on its painted gradient pixels (text hidden,
the lowest-contrast pixel under each line box, reduced motion). The rail, active-row and button values equal 58-03's
table to the second decimal.

| Theme · mode | White on brand | Rail label | White on rail active | Rail icon | Active row | Hero h1 / line / pill / chip | Worst badge | Worst AppTile | Worst fg-subtle | Icons (hide, empty) |
|---|---|---|---|---|---|---|---|---|---|---|
| Indigo light / dark | 6.29 / 6.69 | 7.16 / 7.50 | 10.18 / 11.43 | 7.94 / 8.36 | 5.41 / 4.79 | 6.20 / 5.21 / 6.95 / 6.95 | 4.76 / 4.89 | 5.22 / 5.41 | 5.18 / 4.61 | 5.87 / 7.05 · 4.99 / 7.38 |
| Appian | 8.21 / 6.69 | 7.31 / 7.57 | 12.33 / 13.52 | 8.14 / 8.46 | 6.85 / 4.79 | 8.20 / 6.72 / 8.99 / 9.02 | 4.76 / 4.89 | 5.22 / 5.41 | 5.18 / 4.61 | same |
| Ocean | 5.36 / 7.39 | 6.87 / 7.35 | 8.88 / 10.15 | 7.60 / 8.17 | 4.67 / 5.18 | 5.42 / **4.55** / 6.11 / 6.12 | 4.76 / 4.89 | 5.22 / 5.41 | 5.18 / 4.61 | same |
| Forest | 5.48 / 7.25 | 7.00 / 7.42 | 9.17 / 10.43 | 7.76 / 8.26 | 4.76 / 5.11 | 5.48 / 4.65 / 6.22 / 6.22 | 4.76 / 4.89 | 5.22 / 5.41 | 5.18 / 4.61 | same |
| Plum | 5.70 / 6.89 | 7.29 / 7.56 | 9.84 / 11.07 | 8.10 / 8.44 | 4.91 / 4.91 | 5.82 / 4.85 / 6.58 / 6.58 | 4.76 / 4.89 | 5.22 / 5.41 | 5.18 / 4.61 | same |
| Ember | 5.55 / 6.93 | 7.35 / 7.59 | 9.83 / 11.04 | 8.18 / 8.48 | 4.79 / 4.96 | 5.72 / 4.77 / 6.46 / 6.46 | 4.76 / 4.89 | 5.22 / 5.41 | 5.18 / 4.61 | same |
| Graphite | 5.51 / 7.17 | 7.36 / 7.60 | 9.80 / 10.99 | 8.18 / 8.48 | 4.78 / 5.06 | 5.57 / 4.69 / 6.27 / 6.29 | 4.76 / 4.89 | 5.22 / 5.41 | 5.18 / 4.61 | same |

(The hero is the same in both modes. Worst text overall 4.55, the Ocean hero line, the same family Genesis's 58-05
probe found worst; worst icon 4.99.)

**A–F classification (summary; the full table is in `docs/genesis-sync-log.md`).** `git log f94c365a..54b187fc` over
the mirrored paths: 40 commits. **A** tokens/theme (58-03, 58-04 tokens, 58-05 hero tokens, `--doc-canvas`): re-copied,
`theme.js`. **B** primitives/shell (58-03 parts, 58-04 shell, 58-06 app panel, 58-11 Boards panel, 58-08 Appearance):
`core.js`, `shell.js`. **C** same-data screens (Home, Overview layout, Object Wiki master-detail, Features table, the
drill-down chrome, the board page): ported. **D** more data (58-02's fields, the health rule D22, the health banner,
objects by type, most depended on): not ported, no Hub data (out of scope by D28, nothing escalated). **E** none.
**F** Genesis-only (Business Map, Quality, Operate, Business Artifacts, Runs, Catalog, Chat, Knowledge, Settings, the
composer, needs-you, pins, Sync, Ask, the bell, the Phase 57 commits): not ported.

**Before → after: every view, filter and action (D10).**

| Page | Before (`d936a76` `app.js`) | After | Smoke line |
|---|---|---|---|
| Shell | Sidebar: Home, Workbench, a row per board with story count, Team | Rail: Home, Boards, Team; Boards panel: All boards + a row per board with its story count | routes (lit item, panel); overlay pick |
| Shell | Sidebar footer: Read-only, Hub contract version, user | Avatar menu header: name, email, "Read-only · Hub contract <version>" | review m3 account menu |
| Shell | Top bar breadcrumbs (Home icon + trail) | PageHeader crumbs on every page below a section (the G mark and the rail are Home) | routes |
| Shell | Top bar light/dark toggle | Appearance popover (Light · Dark · System, seven colour themes) + the palette's "Switch to … theme" | shell appearance; review m3 palette |
| Shell | Avatar menu: Open Appian, Appian Designer (admins), Sign out | the same three (+ the palette's Open Appian) | review m3 account menu |
| Shell | ≤ 900 px drawer | < 1100 px overlay (scrim, Esc, focus in and back, a pick closes it) | overlay 1024 ×2 |
| Shell | — | Search palette (⌘K, Ctrl-K, "/"), one Esc stack, ⌘\ | shell palette, one Esc, ⌘\ |
| Home | Greeting, KPI line, every app card, At a glance (stories done % + bar, features, wiki objects), recent activity | Hero (greeting with the session name, date, the KPI line, two chips), StatTiles (applications, features, stories done % + bar, wiki objects), cards 2/3 per row (six, then Show all; a name filter), recent activity in a SectionBox | routes home; widths; review m2/m3 |
| Home card | Name link, KB version + size, features, stories in progress, lane bar, last activity, stories · done · wiki objects, copy UUID | the same fields (+ done) and a Board link | routes home |
| Application | Understand / Build tabs + Overview / Object Wiki sub-tabs on `?tab=` | the panel's tree Summary (Overview, Object Wiki) · Features on the same `?tab=` ids (old URLs resolve) | pages tree+wiki |
| Application | Header: name, UUID + copy, Open board | Overview header: `<app> › Summary` crumbs, UUID + copy, Open board; the switcher (name) and ⋯ Copy app UUID in the panel | routes; review m3 switcher + copy |
| Overview | Four metrics, delivery progress, recent wiki changes, KB snapshots | four StatTiles (three link to their section), the same three sections as SectionBoxes | routes app-overview |
| Object Wiki | Search, type buttons with counts, table (object, type, summary, changes, updated), paging, link to the page | master-detail: search, type select with counts, list (name, type · last change, count), the ledger (summary, entries, "Open full history"), paging, Clear filters | pages tree+wiki; review M2, m3 wiki |
| Features | Cards: name, description, per-stage status, story count, done %, lane bar, updated | a table: name (link), stage line, description, stage bar (the Hub's four stages), stories, done bar + %, updated; a row opens the feature (click, Enter, Space). Per-stage status and the lane bar stay on the feature page | routes app-features; pages |
| Feature | Overview / Artifacts / Stories tabs on `?tab=`, preview dialog, Open in new tab, CR preview | unchanged in behaviour, on the page parts (Epics and Stories as tables; Stories rows open the story) | routes feature*; preview |
| Story | Description, AC, questions, objects changed, details, labels, developer note | unchanged, on SectionBoxes; crumbs `<app> › Features › <feature>` | routes story |
| Wiki page | Summary, Both / Business / Technical, timeline, copy object UUID, story links | unchanged; crumbs `<app> › Summary › Object Wiki` | routes wiki-page |
| Boards | `/workbench`: a card per board (stories, in progress, lane bar, legend) | kept as the Boards overview, under a PageHeader | routes workbench |
| Board | Feature select, type segments, search, URL sync, 8 lanes, "Showing n of m", Open application | unchanged, under a PageHeader on `layout: "bleed"` to the window bottom | pages board filters; widths; review m1 |
| Team | Teams and members | unchanged, on SectionBoxes | routes team |

**Review.** `reviews/58-13-review.md`. Round 1 NEEDS_CHANGES: **M1** a panel redraw (a tree group toggle, a late app
list) moved focus to "Hide panel" → controls carry a `data-focus-key` and `renderPanel` refocuses the same one;
**M2** an Object Wiki pick rebuilt the list and dropped focus → the buttons are marked in place (and a page turn keeps
focus on the pager, Clear filters on the search); **m1** the segmented control rebuilt its buttons → marked in place;
**m2** Show all removed itself → focus moves to the first new card; **m3** smoke gaps → nine new lines (the tree toggle
+ persistence with focus, the switcher keeping the section, Copy app UUID through the clipboard, the account menu,
the wiki type filter / paging / Clear filters checked on the requests sent, per-id wiki fixtures, the palette's theme
action, Home's cap / Show all / filter, the segmented focus, not-found); **m4** this As built; **n1** the message
page's title twice → once; **n2** `appianMark`, `GH.shell.sectionOf`, `GH_THEME.resolve` removed; **n3** the smoke
rewrote tracked screenshots → `build/smoke/` is git-ignored and untracked. The reviewer's focus probe on the round-1
code is the negative control for M1, M2 and m1 (each assertion the new lines make failed there). Round 2 **SHIP** (head `3a62837`): every round-1 finding fixed and pinned; the reviewer's probe now shows the fixed
behaviour, and a second probe proved the late-app-list redraw keeps focus. Its optional nits were also fixed: **n4**
two docs named removed code; **n5** a failed wiki page turn left the pager focus pending, so the next search pulled
focus to Next (`1cbb3dd`; the new smoke line `review n5` fails with the fix taken out of the build: focus on "Next");
**n6** three hero-chip cells and the shell line count in this As built (corrected here).

**Decisions and deviations (no ADR deviation).**
1. **`/workbench` keeps today's boards overview** instead of Genesis's "open the first board": it is the one view of
   every board's lane mix (D10); the panel lists the boards too.
2. **Appearance is a popover from the rail's theme button** (Genesis has it in Settings → Appearance and a sun/moon on
   the rail; the Hub has no Settings): the same two choosers and scoped previews. The quick flip is its mode row and the
   palette action.
3. **The pre-paint is `theme.js` itself**, loaded first without `defer` (CSP: no inline script), so the pre-paint and
   the store are one reader (L-109). Its `THEME_COLOR` keeps the two `--bg` hex values for `<meta theme-color>`, as
   Genesis's `themes.ts` (the token layer). `app.css` keeps Genesis's own literal values in `.hero-dots` (a mask) and
   `.progress-live` (white stripes); every other colour is a token.
4. **Hub-specific content where Genesis shows data the Hub lacks:** the hero pill reads "Genesis Hub · <date>" (no
   environment); the line and chips are `gh_mui_home` figures (stories in progress = the sum of `laneCounts`); the card
   sub-line is the KB snapshot (no health or release); the switcher's second line is "n features · m stories" (no
   health); the Features tree badge is `featureCount`. The Boards panel has no "+" (read-only), so its empty line is the
   Hub's ("Boards appear once stories are published for an application.", not D26's).
5. **Object Wiki type filter is a native `<select>`** (ADR-093 governs Genesis's `shared/ui`; the Hub has none): the
   endpoint serves search, type and paging only, so Genesis's change filter and sorts are not offered.
6. **The greeting uses the full session name** (Genesis uses the full collaboration name; the old Hub used the first
   word). Nothing stored = System (the old Hub defaulted to light).
7. **Native `<dialog>`s paint their own scrim** (`.overlay-dlg`), because `::backdrop` does not reliably inherit the
   tokens; a click on the scrim closes them.
8. **At narrow widths the application panel opens only with ⌘\** (Home's rail item has no panel), as in Genesis; the
   Overview tiles and crumbs link the sections too.
9. `api-contract.md` §3 still describes the old sidebar and top bar; it is out of scope here (D28) and left unchanged.

**Hub data not available.** None needed for the ported screens. Not shown for lack of Hub data (D28 out of scope, not
escalated): application health, sync and regression state, release, KB object counts, objects by type, dependencies,
bundles, needs-you, board attention, pins.

**Not verified.** The site in Appian (no site testing; D28 says the user uploads the ZIP later): the real CSP, storage
availability inside Appian, the real `gh_mui_*` answers (L-078), the preview iframe in Appian. Browsers other than
Chromium; screen readers beyond DOM attributes and focus checks; a side-by-side visual comparison with a running
Genesis (the screenshots were read against the Genesis source and the mockup).

**Lesson candidates.**
- In a DOM-builder UI, a redraw that rebuilds a region drops or moves the user's focus; key the focusable controls
  (`data-focus-key`) and refocus the same one after the redraw, or mark state in place. A smoke that only clicks cannot
  see it: assert `document.activeElement` after each keyboard action.
- A click that redraws its own popup detaches the clicked element before the document's outside-click handler runs;
  decide "inside" from `event.composedPath()`, not `contains(target)`.
- Under a fixed CSP, a modal `<dialog>`'s `::backdrop` may not inherit custom properties: let the dialog cover the
  viewport and paint the scrim token itself.
- Measuring contrast in the page from computed colours needs a parser for `color(srgb …)` (what Chromium returns for
  `color-mix`) and the composited background chain; reproduce a known table first (here 58-03's) before trusting it.

**Code-map changes (for genesis-docs).** The `hub-site` area: `genesis-hub-site/site/assets/js/` is now `theme.js`
(pre-paint + appearance store), `core.js` (`window.GH`: helpers, page parts, API, routing, Esc stack), `shell.js`
(rail, context panel, palette, Appearance), `pages-home.js`, `pages-app.js`, `pages-board.js`, `main.js` (routes,
render); `app.js` is gone. `tools/smoke.cjs` (routes, themes + contrast, widths, overlay, shell, pages); `build/smoke/`
is git-ignored. Sync-log baseline: genesis `54b187fc`.

## Context manifest

```toml
areas    = ["hub-site"]
adrs     = ["ADR-055", "ADR-064", "ADR-092"]
lessons  = ["L-078", "L-089", "L-090", "L-109"]
code     = ["genesis-hub-site/site/**", "genesis-hub-site/tools/**", "genesis-hub-site/docs/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md", "tracker:dev-mockups/b-rail-and-panel.html", "genesis-hub-site/docs/porting-genesis-ui.md", "genesis-hub-site/docs/component-map.md", "genesis-hub-site/docs/genesis-sync-log.md"]
upstream = ["58-03", "58-04", "58-05", "58-06", "58-11"]
```
