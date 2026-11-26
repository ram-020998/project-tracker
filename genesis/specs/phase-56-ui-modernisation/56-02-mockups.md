# 56-02 — Mockups: the redesigns and new controls, approved before the build

> **Status:** DONE 2026-11-26; **the user's verdict is complete and recorded in As built** (Home A, Application page B,
> Memory graph A; indigo stays; the full chart goes; F9 confirmed). SPEC-DRAFTED 2026-11-25. Repo: genesis (`web/src/dev/`, `web/src/shared/ui/`). Parent:
> `specs/phase-56-ui-modernisation.md`. Built by **genesis-dev**. **Gate (D1, F5):** the user reviews `/dev/phase-56`
> in the browser. 56-06, 56-07 and 56-08 do not start until the user approves. Each change the user asks for is
> recorded as a decision in `56-01-findings.md` §5 and folded into the downstream sub-spec by the spec agent before that
> sub-spec starts. The user also confirms F9 (the ADR drafts) here.

## 1. What to build

One route, `/dev/phase-56`, lazy-loaded like `/dev/phase-55` (`web/src/app/router.tsx:~37-42`, `:~118-124`; L-015).
It is a page of sections with a jump list, a theme button that sets the app theme (so portalled popovers follow) and a
**primary-colour toggle** (D15). The toggle sets `--brand`/`--primary`, the `-subtle` variants and `--grad-brand*` on a
wrapper, switching between today's indigo (`#4f46e5`) and Appian blue (about `#2322F0`, sampled from the user's logo;
the dev picks the `-subtle` and dark-theme values and records them). Use **stub data only** (no API calls) with real
value shapes (L-083): real application names from a fixture, `GNS_` story keys, run statuses from `statusMeta`, and
credits with provenance. Build only from shared primitives and tokens (ADR-027, ADR-055). Use no raw palette colours,
no `bg-primary/10` style modifiers (L-123) and no `Button asChild` (L-069). Code goes in `web/src/dev/mockups/phase56/`,
following `phase55/` (`Phase56Mockups.tsx`, `frame.tsx`, `fixtures.ts`, a file per surface, a test).

The one shared piece built for real here is **`AppianMark`** (`web/src/shared/ui/appian-mark.tsx`, exported from the
barrel; D2). It is the white "a" from `/Users/ramaswamy.u/Documents/logo/unnamed.png` (512×512) traced into one SVG
`<path>` with `fill="currentColor"`. It takes `size`, `className` and `title` props and is `aria-hidden` unless titled.
The PNG is not committed. The dev compares the trace with the PNG at 512 px and attaches both images to As built.

## 2. Surfaces

1. **Home, direction A (D10, D11, D12):**
   - A short hero strip: time-of-day greeting, "Add application", and a large faint `AppianMark` tilted about −12°.
     It is clipped at the strip's edge and tinted with a token at low strength, readable in both themes.
   - The application cards fill a wide left column (about 3 per row at 1440 px), with a grid/list switch. The list
     view shows all 10 apps in one screen.
   - A narrow right rail, "At a glance": 4 KPI tiles (Total runs, Success rate, Avg duration, Credits used, with
     provenance), a runs sparkline and the date range `SegmentedControl`.
   - The full "Runs over time" chart sits lower on the page.
   - Show 1, 4 and 10 apps, plus the empty state.
2. **Home, direction B:**
   - A hero with the greeting and `AppianMark` on the left and the 4 KPIs as compact chips on the right, with the range
     control.
   - The application cards full width below.
   - The full chart lower on the page.
   - The same app counts as A.
3. **Application card (D12):**
   - Name, release badge, regression badge, last sync status and time, open features, stories in progress, last
     activity, with the UUID in a tooltip.
   - The KB counts on a secondary line.
   - Hover and focus states, and a card for an app whose sync failed.
4. **Navigation brand areas (D13), expanded and collapsed:**
   - Top: the refreshed Genesis mark and wordmark with a small "for Appian" line, and a health dot with the dev
     environment's name and reachability, in three states: reachable, unreachable, no dev environment.
   - Bottom: a quiet footer with the version, an "Update available" pill and Kiro sign-in status (signed in / signed
     out). It collapses to one icon.
5. **Application page, direction A (D9):** a grouped left rail inside the page.
   - Understand: Overview, Business Map, Object Wiki
   - Build: Features, Business Artifacts
   - Quality: Testing, Test Impact
   - Operate: Syncs, Releases
   
   The header shows the name, badges and actions (Refresh, Full sync, Untrack). Show the rail with a long list (a 15th
   tab) and at 1280 px.
6. **Application page, direction B (D9):** a compact header (name, badges, 3–4 key stats, actions) over 4 group tabs.
   Each group tab opens a second row of sub-tabs. Show a group with one sub-tab and one with three.
7. **Memory graph, direction A (D14):** a refined full graph.
   - Nodes are rounded chips with a type icon and colour. Edges have arrows, with the `rel_type` label on hover.
   - The legend filters by type.
   - Focus, zoom and reset controls are built from shared primitives.
   - The "As of" date uses the `DatePicker`. A "Show invalidated" switch.
   - About 40 nodes in the fixture, plus a 300-node case to judge clutter.
8. **Memory graph, direction B:** the focus view. The selected entity sits in the centre, with 1-hop and 2-hop rings
   and a side list of entities to jump between. The same fixture as A.
9. **Memory list and inspector:**
   - The list uses `DataTable` with sortable Text, Type, Scope, Importance, Created and Updated columns, a scope and a
     type `SegmentedControl`, search, bulk actions and "Load more".
   - The inspector uses a `ConfirmDialog` for delete and re-scope.
10. **DatePicker and TimePicker (D4):**
    - Closed, open and keyboard-focused states, with today and the selected day marked.
    - Disabled past dates, as in a schedule's end date.
    - The `TimePicker`'s typed HH:MM with its hour and minute list.
    - Shown in the Schedules wizard's one-time row and in the Memory toolbar.
11. **Filter style (D8):** the Feature Activity filter as a `SegmentedControl` with 6 options, at 1280 px, to see
    whether it wraps or scrolls.

## 3. Review with the user

The dev opens each section at 1280 / 1440 / 1920 px, light and dark, in both primary colours, in a real browser
(L-090). The probe script is `scripts/probes/phase56-mockups.mjs`, modelled on `phase54-mockups.mjs`. The dev attaches
the screenshots to As built. The user then reviews live and records, per surface:
- for Home, the Application page and the Memory graph, which direction (A or B)
- the primary colour (D15)
- whether the full chart stays (D11)
- changes to make
- F9

The spec agent records each answer as a decision in 56-01 §5 and folds it into 56-06/56-07/56-08.

## 4. Gates

`cd genesis/web && npm run lint && npm run typecheck && npm test`: a smoke render of the route, a jest-axe check of each
section (L-014), and an `AppianMark` render test. Then `npm run build` and commit `web/static/` as separate steps,
checking the bundle commit in its own call afterwards (L-089).

## As built

**Status:** built and reviewed (SHIP at re-run 1), 2026-11-26. **The user's verdict is complete** (2026-11-26, below):
every surface, D15 (indigo stays), D11 (the full chart goes) and F9 (confirmed). The mockup shows the verdict. The spec
agent records it in 56-01 §5 and folds it into 56-03, 56-06, 56-07 and 56-08 before they start; the D1/F5 gate is
passed.

### Commits (genesis, local, not pushed or tagged; base `14721760`)

| commit | what |
|---|---|
| `19aa9fb1` | the mockups, `AppianMark`, icons, the route, tests, both probes |
| `4ee98c6d` | web/static rebuilt (73 files; the new lazy chunk `Phase56Mockups-*.js` + `.css`) |
| `62d29429` | review round 1 fixes (M1, M2, m1–m6, n1, n2, n5) |
| `d31bd505` | web/static rebuilt after round 1 (70 files) |
| `193a479a` | the user's change: 3 applications per row; the card reworked for narrow columns; two new probe checks; the filter section corrected |
| `278ea1f2` | web/static rebuilt for that change (70 files) |
| `181f52dd` | the user's change: four nav footer looks with an effect; a footer geometry check and footer contrast in the probe |
| `df7937a2` | web/static rebuilt for that change (72 files) |
| `ce210ab5` | the user's verdict applied: Home A hero, the mark-panel footer collapsed to the info icon, the TimePicker's clock inside the field |
| `4c84a84f` | web/static rebuilt for the verdict (70 files) |
| `474ddf76` | D11: the full "Runs over time" chart removed from Home |
| `94ed1174` | web/static rebuilt for that (69 files) |

Each bundle commit was checked in its own call with `git show --stat <sha> -- web/static`, then a rebuild and, in a
later call, `git status --short --untracked-files=all` empty (L-089). The reviewer's out-of-tree build is identical.

### Changed

- `web/src/app/router.tsx`: lazy `/dev/phase-56` (its own chunk, L-015).
- `web/src/shared/ui/appian-mark.tsx` (new, barrel-exported from `index.ts`) and `appian-mark.test.tsx`.
- `web/src/shared/ui/icons.ts`: Archive, ArrowUpDown, CalendarDays, Crosshair, LayoutGrid, Lightbulb, List, LogIn,
  Maximize2, Pin, Shapes, Table2, ZoomIn, ZoomOut (lucide-react 0.451.0).
- `web/src/dev/mockups/phase56/` (new): `Phase56Mockups.tsx` (jump list, theme button, the D15 toggle), `frame.tsx`
  (reuses phase54 `MockSection`/`MockFrame`/`DialogFrame`), `options.ts`, `fixtures.ts`, `brand.css`, `home.tsx`
  (Home A/B, the card), `nav.tsx`, `app-page.tsx`, `memory-graph.tsx`, `memory-list.tsx`, `pickers.tsx`,
  `filter.tsx`, `phase56.test.tsx`.
- `scripts/probes/phase56-mockups.mjs` (new; the L-090 probe), `scripts/probes/phase56-appian-trace.py` (new; the
  D2 trace).
- No new dependency. No API, DB or token change: the toggle and `--primary-subtle` live in the mockup's own CSS.

### What each surface shows

1. **Home A:** a short hero strip (greeting, "N applications · M need attention", Add application, the faint
   −12° `AppianMark` clipped at the strip's edge, `text-primary` at 9 % / 16 % opacity on `grad-brand-soft`); cards
   in the left column with a grid/list switch; an "At a glance" rail (range, 4 KPI tiles, a 14-day sparkline); the
   full "Runs over time" chart below. 1 / 4 / 10 apps and empty. **3 cards per row at every width** (the user's change;
   about 200 px wide at a 1280 px window).
2. **Home B:** a hero with the greeting and the "a" on the left and the 4 KPIs as 2×2 chips with the range on the
   right; cards full width, **3 per row**; the chart below. The same counts.
   In both, the range filters only the sparkline and chart: `GET /home` returns all-time KPIs and 14 trend days.
3. **Card:** the name is the card's link and has the header row to itself (two lines, then clipped); release and the
   newest regression's status on a wrapping row; open features, stories in progress; "Last activity <time>"; the last
   sync status and time (wrapping); the KB counts on a wrapping secondary line with the UUID copy button (UUID in its
   tooltip) beside it. It draws **only the 56-05 §4 fields** (`regression {status, at}` with
   passed / failed / error / blocked / running, `last_activity_at`). Frames: at rest, hover, keyboard focus, last
   sync failed, the real app (regression error), regression blocked, syncing, quiet, never synced.
4. **Nav brand areas:** the Genesis "G" on the token gradient (so it follows the colour; the shipped `GenesisLogo`
   hard-codes indigo), "Genesis for [a] Appian", the dev environment line linking to Settings → Environments
   (reachable: green dot + name; unreachable: triangle + name in danger; none: "+ Set up a dev environment"; the
   collapsed badge has the same shapes). Footer: version, "Update · v0.85.0" pill, "Kiro · <email>" or "Kiro signed
   out · Sign in"; collapsed to one button whose tooltip and name carry the same facts, with a dot when something
   needs you. Every state is drawn at once, expanded and collapsed. **The footer has four looks to pick from** (the
   user's request, below): **Appian icon** (default; the white "a" on `grad-brand` in a rounded tile, like the logo,
   with a slow diagonal sheen; the collapsed button is the tile), **Appian mark panel** (a `--primary-subtle` panel
   with a `grad-brand` top line and a faint tilted "a" floating at its right edge, beside the text), **Glow** (soft
   primary and secondary light drifting above the footer, into the empty nav, with a thin gradient line on the
   footer's edge) and **Quiet** (no effect). A "Footer look" picker drives the sidebar, and a frame shows all four side
   by side.
5. **Application page A:** a grouped rail (Understand · Build · Quality · Operate) inside the page, the header with
   name, badges, Refresh, Full sync, Untrack. 9 tabs (today's `?tab=` ids, tested) and 15 (six "future" tabs).
   Opens on Business Map.
6. **Application page B:** a one-row header (name, badges, Objects, Open features, Stories in progress, Last sync,
   actions) over 4 group tabs (with counts) and a sub-tab row; Understand opens on Business Map; a group with one
   sub-tab (Operate holding only Syncs, a plausible shape) shows no sub-tab row; the 15-tab case.
7. **Memory graph A:** d3-force run to rest once (300 ticks, synchronous) before the first paint; chips with a type
   icon and the `--mem-*` colour; arrowed edges, `rel_type` label on hover; legend = type filter with counts;
   zoom in/out, focus selected, reset (shared `Button`s), drag to pan; As of (the DatePicker look), Show invalidated
   (dashed). 40 entities and a seeded 300-entity graph, where low-degree entities are dots below 130 % zoom (L-034).
8. **Memory graph B:** the focus view (centre, 1-hop ring, 2-hop ring with each node near its parent, at most 28),
   Back, and a searchable side list sorted by link count.
9. **Memory list and inspector:** the shared `DataTable` with sortable Text, Type, Scope, Importance, Created,
   Updated (`aria-sort`), scope and type `SegmentedControl`s, search, row checkboxes and a bulk bar, Load more by 25;
   the inspector's Delete… and Make shared/personal… open today's `ConfirmDialog` with today's `window.confirm`
   wording. The editing fields and Protect / Verify / Invalidate / Forget are unchanged and not drawn (the note says
   so).
10. **DatePicker / TimePicker:** a typed `YYYY-MM-DD` field with a calendar popover (today ringed with
    `aria-current="date"`, the selection filled and `aria-pressed`, past days disabled for an end date, a roving tab
    stop moved by the arrow keys, Today); closed / empty / invalid / open / keyboard-focus frames; the TimePicker is
    today's `TimeInput` plus hour and 5-minute lists (opening on the value). Shown in the Schedules one-time row
    (Frequency) and end date (Policy, Advanced), and in the Memory toolbar. Drawn by hand with date-fns for the look
    only; 56-03 builds them on react-day-picker 10.0.2 (F1).
11. **Filter style:** today's `CategoryChips` beside the `SegmentedControl` with the 6 options (All stages + the
    `STAGE_DEFS` names). At the Activity card's width for a 1280 px window (952 px) it fits on one line. At 560 px
    **today's shared control squeezes its segments and wraps their labels** ("All / stages", "Technical / Design"); a
    second frame shows the proposal for 56-03, the control kept on one line (`w-max`) inside a sideways scroller.
    (The first version of this As built said it scrolls and never wraps; that was wrong, and the probe missed it,
    see Screenshots.)

### Primary colour (D15): the values chosen

Toggle = a class on `<html>` (`p56-brand-indigo` / `p56-brand-appian`, removed on unmount), not only a wrapper (see
Decisions 1). Measured in Chromium by the probe (`evidence/56-02/colours.json`):

| | indigo light | Appian light | indigo dark | Appian dark |
|---|---|---|---|---|
| `--brand` | `#4f46e5` | **`#2322f0`** (every blue pixel of the PNG) | `#4f46e5` | `#2322f0` |
| `--primary` | brand | brand | 62 % brand + white (`#928cef`) | **50 % brand + white (`#9190f8`)** |
| `--primary-subtle` (proposed) | 10 % primary | 10 % primary | 18 % primary | 18 % primary |
| primary on `--bg` | 5.81 | 7.59 | 6.69 | 7.01 |
| primary on surface-2 | 5.55 | 7.25 | 5.82 | 6.09 |
| `--primary-fg` on primary | 6.29 | 8.21 | 6.69 | 7.01 |
| primary on `--primary-subtle` | 5.41 | 6.85 | 4.79 | 4.97 |
| primary on `grad-brand-soft` | 5.09 | 6.36 | **4.45** (today's gap) | 4.60 |
| white on `grad-brand` middle | 6.29 | 8.21 | **2.90** | **2.77** |
| `--primary-fg` on `grad-brand` start | 9.64 | 11.81 | 4.29 | 4.46 |

- Appian dark mixes 50 % because today's 62 % rule gives `#7776f6`, 3.74:1 on `grad-brand-soft`.
- In dark mode a white glyph on `grad-brand` is under the 3:1 icon minimum for both brands (pre-existing). The
  mockup's grad-brand glyphs therefore use `text-primary-fg`. The light end stop is not measured (review n6:
  about 2.7 indigo / 3.3 Appian for a white glyph's corner, as shipped today).
- `--grad-brand*` are unchanged rules; they follow `--primary`.

### AppianMark (D2)

`APPIAN_MARK_PATH` is one closed outline of 82 points (960 chars), `viewBox="0 0 226.5 349.3"`, `fill="currentColor"`;
`size` = glyph height; `aria-hidden` unless `title`. The counter opens into the diagonal cut, so there is no hole.
Traced by `python scripts/probes/phase56-appian-trace.py <png>` (marching squares at coverage 0.5, RDP 0.35 px):
**IoU 0.99173** against the PNG's white mask, mean coverage difference 0.00087; a fresh trace reproduces the
committed path byte for byte. The PNG is not committed.

Side by side at 512 px (the PNG, the path white on `#2322F0`, the path's outline in red over the PNG):

![AppianMark vs the PNG](evidence/56-02/appian-mark-compare.png)

Pixel diff (white = both, red = PNG only, green = trace only): `evidence/56-02/mask-diff.png`; numbers:
`evidence/56-02/appian-trace.json`.

### Tests

- `src/dev/mockups/phase56/phase56.test.tsx` (16) and `src/shared/ui/appian-mark.test.tsx` (3):
  - the route smoke render through `createMemoryRouter(router.routes)` (h1, a jump list of 11, all 11 headings);
  - the colour toggle's class on `<html>` and its removal on unmount;
  - jest-axe on every `[data-mock-frame]`, then the whole render with `landmark-unique` off (54-03 decision 2), per
    section and after each interaction; on the open DatePicker popover (`aria-labelledby`, L-014) and the open delete
    dialog;
  - content: the real `GET /home` values; 10 / 4 / 1 / empty and the list view; the real app's regression value and
    that every card item has exactly the TrackedApplication keys plus the four 56-05 fields; every nav state; the 9
    `?tab=` ids, the Business Map default in A and B, no sub-tab row for a one-tab group; settled finite chip
    positions, the legend filter, invalidated edges, the hover label, zoom and focus; dots at 300 entities; the focus
    view's re-centre and Back; the memory fixture shapes; sort, Load more, the scope filter, the bulk bar, both
    dialogs; today, selection and disabled days on a calendar of today's month; the arrow keys; the time lists; the
    6 filter options;
  - `AppianMark`: one closed `M…Z` path, `currentColor`, the viewBox, decorative by default, size = height with the
    aspect kept, a labelled image with a title, jest-axe.
- Gates at `62d29429` (web/): `npm run lint` 0 errors / 20 warnings (the baseline; none in new files);
  `npm run typecheck` clean; `npm test` **88 files, 1070 passed** (1051 at v0.84.0). `ruff check` on the trace
  script: clean.
- Known limit (review n3): the picker tests compute "today" beside the render, so a run across midnight could fail.

### Screenshots (real browser, L-090)

`node scripts/probes/phase56-mockups.mjs --out <dir> --logo <png>` starts Vite from `web/` (cwd `web/`), checks that
the frames' `border-dashed` resolves, clicks the colour toggle and checks the `<html>` class, then shoots every section
at 1280 / 1440 / 1920 px × light / dark × indigo / Appian blue; the variants and portals at 1440 in all four theme ×
colour pairs. Run at `d31bd505`'s source: 205 entries, all clean (no
page sideways scroll, no overflow, no wrapped badge or button, every portal in the viewport). The run at `278ea1f2`'s source (after the
user's 3-per-row change) is the one in the folder: **205 entries, all clean**, and every grid with 3 or more apps has 3
cards in its first row at 1280, 1440 and 1920. That change added two probe checks: anything that spills out of an
application card (unless clipped inside it), and wrapped labels in segmented tabs, which the first check skipped because
flex items read `display: block`. The second check found the narrow Activity filter wrapping (surface 11). Earlier
runs found, and the source fixed: list-view regression
badges wrapping; Home A at 2 cards per row at 1440; the Home B KPIs falling under the greeting; the Update pill
wrapping; the dev environment name cut off by "unreachable"; the end-date calendar not showing the disabled past; the
inline calendar overflowing a 1280 px column; the hour list not opening on its value; Application page B's actions on a
second row; day offsets passed in ms ("985 years ago").

Folder `specs/phase-56-ui-modernisation/evidence/56-02/` (24 MB, JPEG q70, plus `result.json`, `colours.json`,
`probe.log`, `appian-mark-compare.png`, `appian-trace.json`, `mask-diff.png`). The folder now holds the run at
`94ed1174`'s source: **217 entries, all clean**, Home A's hero 188 px high with its "a" whole inside it in all 28 shots. Names are
`<name>-<width>-<theme>-<colour>.jpg`:

| surface | names |
|---|---|
| 1 Home A | `home-a` (10 apps, grid); at 1440: `home-a-1app`, `-4apps`, `-empty`, `-list` |
| 2 Home B | `home-b`; at 1440: `home-b-1app`, `-4apps`, `-empty`, `-list` |
| 3 Card | `app-card`; at 1440: `portal-uuid-tooltip` |
| 4 Nav | `nav-brand` (reachable, update, signed in, the Appian icon footer, all four looks side by side, every state); at 1440: `nav-brand-unreachable-signed-out`, `nav-brand-no-dev-env`, `nav-brand-footer-icon`, `nav-brand-footer-glow`, `nav-brand-footer-quiet` (`nav-brand` itself now shows the chosen mark panel) |
| 5 App page A | `app-page-a` (15 tabs); at 1440: `app-page-a-9tabs` |
| 6 App page B | `app-page-b` (three, one and four sub-tabs) |
| 7 Graph A | `memory-graph-a` (40); at 1440: `memory-graph-a-300`, `memory-graph-a-edge-hover`, `portal-asof-datepicker` |
| 8 Graph B | `memory-graph-b` (40); at 1440: `memory-graph-b-300` |
| 9 List | `memory-list`; at 1440: `portal-memory-delete` |
| 10 Pickers | `pickers`; at 1440: `portal-datepicker`, `portal-timepicker` |
| 11 Filter | `filter-style` |

L-129: before the first commit, every memory text, summary and relationship fact in `~/.genesis/memory.db` (172) was
scanned against the phase56 files and `appian-mark.tsx` in 30-character windows; the only hits are the AS GSS app UUID
and name (KB values, not memory text). The reviewer's own scan (234 strings, incl. entity names and the probes) agrees.
The screenshots render fixture data only.

### Review

`specs/phase-56-ui-modernisation/reviews/56-02-review.md`.
- **Round 1: NEEDS_CHANGES.** M1: the real app's card showed an invented failed regression (TE-000012 is an adhoc
  pass; the newest regression TE-000011 errored) and an activity that never happened. M2: the card's shape went beyond
  the 56-05 §4 contract. m1 undrawn inspector fields unstated; m2 memory fixture shapes ≠ store; m3 Overview vs the
  Business Map default; m4 tints unmeasured, white-on-gradient under 3:1 in dark; m5 range vs all-time KPIs; m6
  collapsed health by colour only; n1–n5.
- Fixed in `62d29429` / `d31bd505`.
- **Re-run 1: SHIP.** New optional n6 (the light end stop unmeasured) left as noted above.
- The user's changes (`193a479a`/`278ea1f2`, `181f52dd`/`df7937a2`, `ce210ab5`/`4c84a84f`) came after the SHIP and
  have not been reviewed: they touch only the mockup card and grid, the filter section, the nav footer, the Home A
  hero, the TimePicker look, the Home chart and the probe. Gates at `474ddf76`: lint 0 errors / 20 warnings,
  typecheck clean, `npm test` 88 files / 1070 passed.

### Decisions / deviations

No ADR deviation (the reviewer agrees). Choices the spec did not fix; each is the user's to confirm at the review:
1. **The colour toggle sets a class on `<html>`, not only a wrapper** (the spec says "on a wrapper"). `--primary` and
   `--grad-brand*` are computed on `<html>` from `--brand`, so a `--brand` on a wrapper changes nothing, and portals
   sit outside it. The wrapper carries `data-brand`. If Appian blue wins, 56-06 changes `tokens.css` itself (D15).
2. **Appian blue dark = 50 % brand + white** (`#9190f8`), not today's 62 % rule, for contrast on `grad-brand-soft`.
3. **A proposed `--primary-subtle` token** (10 % / 18 %), used for the active nav row, the active rail entry, the
   release badge, the selected memory row and the Update pill. Today `Badge tone="primary"` (`bg-primary/15`) and the
   Sidebar's active row (`bg-primary/10`) generate no CSS (L-123); 56-06 could adopt the token to fix both.
4. **Glyphs on `grad-brand` use `text-primary-fg`** in the mockup: white is under 3:1 in dark mode for both brands.
   This changes the dark look of the nav mark and the app tile (a dark glyph); the shipped app uses white.
5. **The refreshed Genesis mark is the "G" on the token gradient** so it follows the colour toggle; `GenesisLogo`
   and the favicon (`index.html`) hard-code the indigo gradient, which 56-06 would change if blue wins.
6. **The pickers are drawn by hand** (date-fns) for the look; no dependency added; 56-03 builds them for real.
7. **The card shows only 56-05 §4's fields**; "Regression passed / error / blocked" are shown, which today's
   `RegressionBadge` hides. The 15-tab variant uses six hypothetical tabs; App page B's one-sub-tab example is a
   plausible shape, not a decision.
8. **Fixtures:** AS GSS Full Application is the one real tracked app (`GET /api/applications`, `kb_features`,
   `kb_stories`, TE-000011, the newest story update, read 2026-11-26); Case Management, Vendor Onboarding and Grants
   Portal are the Phase 54 fixture apps; six more are invented in the same UUID shape. `HOME_METRICS`/`HOME_TREND` are
   `GET /api/home` as read 2026-11-26. "MergeAssist Dev" is the `is_dev` entry of environments.json. The Kiro email is
   a placeholder at example.com. Memory texts, summaries and facts are invented in the store's shapes.

### For the spec agent (findings for downstream sub-specs)

- 56-05: "5 open features" and "11 stories in progress" here are raw counts (5 features; design + design-review +
  code-review). 56-05's definitions may give other numbers (the reviewer: 10 or 12 stories by the on-board rule).
- 56-06: `--primary-subtle` (Decisions 3), the glyph colour on `grad-brand` in dark (Decisions 4), `GenesisLogo` and
  the favicon (Decisions 5), and the indigo dark 4.45:1 on `grad-brand-soft` if indigo stays.
- 56-08: the 300-entity case suggests the dot level of detail; the focus view caps the 2-hop ring at 28.

### Lesson candidates

1. A CSS custom property derived with `var()` is computed on the element that declares it: overriding the root knob
   (`--brand`) on a wrapper changes none of the tokens derived on `:root`. To preview a re-theme, override on `<html>`
   (which also reaches portals).
2. L-083 again: a "real" fixture value must be copied with its meaning, not only its key. TE-000012 was the newest
   execution but an adhoc pass; the card needed the newest **regression** (filter by kind). And a mockup's data shape
   must be the shape the planned API returns, or the approved drawing cannot be built.
3. L-123 extension: measure glyphs on gradients, not only text on surfaces. A white icon on `grad-brand` in dark mode
   is 2.8–2.9:1 in both brands (the gradient's middle is the lightened primary).
4. A logo can be traced reproducibly without a tracing tool: marching squares on the anti-aliased edge plus RDP at
   0.35 px gave IoU 0.992 with 82 points, checked by rasterizing the path back.

### Code-map changes

- `web/src/shared/ui/appian-mark.tsx`: `AppianMark({size, className, title})`, the Appian "a" as one `currentColor`
  path (D2), and `APPIAN_MARK_PATH` / `APPIAN_MARK_VIEWBOX`.
- `web/src/shared/ui/icons.ts`: the 14 icons above.
- `web/src/dev/mockups/phase56/` + the lazy `/dev/phase-56` route: the Phase 56 mockups.
- `scripts/probes/phase56-mockups.mjs` (screenshots, geometry, colour contrast, the mark comparison) and
  `scripts/probes/phase56-appian-trace.py` (the trace).

### Changes made at the user's request

1. 2026-11-26: "In the application grid view, just have 3 applications in a row." Both Home directions now use a fixed
   3-column grid at every width (`grid-cols-3`; a class test pins it, the probe measures it). At a 1280 px window Home
   A's cards are about 200 px wide, so the card was reworked to hold there (above). For the spec agent: record this as a
   decision in 56-01 §5 and fold it into 56-06.

2. 2026-11-26: "Add some effect to the bottom part of the left navigation pane. Use the Appian icon gradient or add
   something different there." Four looks, picked in the mockup (surface 4): Appian icon (the default), Appian mark
   panel, Glow, Quiet. No text sits on an effect: the mark stays in the panel's right gutter (`pr-16`) and the glow
   ends at the footer's top edge; the probe checks that geometry on every shot and measures the footer text on its
   own backdrop (`colours.json`): muted text on the mark panel 6.87 / 6.66 light, 6.08 / 6.02 dark (indigo / Appian);
   on the plain footer 7.98 / 7.99; on the icon card 7.05 / 7.38. The sheen is white at 38 % over the gradient
   (`brand.css`, like the shipped `bg-white/10` on gradients) and stops under reduced motion. The tile's "a" uses
   `text-primary-fg` (Decisions 4). For the spec agent: record the user's pick as a decision and fold it into 56-06.

### The user's verdict per surface (2026-11-26)

| # | surface | verdict | changes asked for | applied in the mockup (`ce210ab5`) |
|---|---|---|---|---|
| 1–2 | Home | **Direction A** | (a) a slightly taller hero banner; (b) move the Appian "a" to the start and keep the whole icon visible behind the text | the strip is `min-h-[188px]` with `py-8` (it was about 130 px); the "a" (140 px, −12°) sits at the start (`left-5`, centred), whole inside the strip, behind the greeting; the probe checks its rotated box lies inside the strip in every shot |
| 3 | Application card | **Approved** as drawn | none | — |
| 4 | Navigation brand areas | **The Appian mark panel** footer | collapsed, show only the info icon, not the Appian icon | the mark panel is the default look; collapsed, its button shows only the info icon (tested: one svg, not the "a") |
| 5–6 | Application page | **Direction B** (compact header + group tabs + sub-tabs) | none | — |
| 7–8 | Memory graph | **Direction A** (the refined full graph) | none | — |
| 9 | Memory list and inspector | **Approved** | none | — |
| 10 | DatePicker / TimePicker | **Approved**, one change | the TimePicker's clock icon goes inside the field, as on the DatePicker | the clock is inside the field's border at its right edge (tested) |
| 11 | Filter style | **Approved** | none | — |

Earlier requests in the same review, already in the mockup: 3 applications per row in the grid (Changes made at the
user's request, 1) and an effect on the nav footer (2, which this verdict settles as the mark panel).

**The three open points, answered 2026-11-26:**
- **D15, the primary colour: indigo stays** (`#4f46e5`). No token change in 56-06; the Appian-blue values above stay
  as a record only. The known indigo gap remains: dark `text-primary` on `grad-brand-soft` 4.45:1 (under 4.5), and a
  white glyph on `grad-brand` in dark 2.90:1 (under 3:1), which the mockup avoids with `text-primary-fg`.
- **D11, the full "Runs over time" chart: removed from Home** (in both directions, `474ddf76`). Home A keeps the runs
  sparkline in the "At a glance" rail, and the range control now filters only the sparkline (the KPIs are all-time).
  A test pins the chart's absence.
- **F9: confirmed.** ADR-091 (system items cannot be deleted; the backend refuses with 409; one list in code) and the
  ADR-027 amendment (Genesis-owned controls only, lint-guarded) are filed at the release (56-10), from `adr-drafts.md`.

**For the spec agent (to fold in before each sub-spec starts):**
- 56-06: Home direction A, with the taller hero and the whole "a" at its start; 3 applications per row; the card as
  drawn (only 56-05 §4's fields); no full "Runs over time" chart (the sparkline stays in the rail, and whatever renders
  only on Home for the chart, `TrendSection` in `OverviewSection`, leaves Home); the nav top as drawn; the nav footer
  as the Appian mark panel, collapsed to the info icon. Indigo stays: no brand-token change. The proposed
  `--primary-subtle` (Decisions 3) is still worth adopting to fix the `bg-primary/NN` uses.
- 56-07: direction B (one-row header with 4 stats; group tabs with counts; a sub-tab row, hidden for a one-tab group;
  Business Map stays the default).
- 56-08: direction A (settle-once layout, chips, arrows, hover labels, legend filter, the dot level of detail for large
  graphs); the list and inspector as drawn.
- 56-03: the TimePicker with its clock inside the field; and the SegmentedControl should keep one line and scroll in a
  narrow container (surface 11).

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-049", "ADR-055"]
lessons  = ["L-014", "L-015", "L-069", "L-083", "L-089", "L-090", "L-123", "L-129"]
docs     = ["tracker:specs/phase-56-ui-modernisation.md", "tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-54-schedules-and-fixes/54-03-mockups.md"]
code     = ["genesis/web/src/dev/mockups/**", "genesis/web/src/app/router.tsx", "genesis/web/src/shared/ui/**", "genesis/web/src/styles/**"]
```
