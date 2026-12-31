# 61-03 — Mockup: the Data model tab (Genesis kit, user-approved)

> **Status:** **APPROVED — revision 2, 2026-12-31** (the user: "I am okay with the mockup, i approve it"). 61-08 and
> 61-09 may start from it; read the As built's "Approved revision" and "Decisions" first. Repo: project-tracker
> (`genesis/dev-mockups/`). Parent:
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

> **Status:** revision 1 built 2026-12-31 and reviewed by the user (seven notes); revision 2 built 2026-12-31 from those
> notes and **approved by the user on 2026-12-31** (rev 2 is the reference for 61-08, 61-09 and 61-23's visual checks).
> genesis-dev, project-tracker only; no genesis code changed. No genesis-review: the user reviews in a browser, as
> 60-03 (§4).

### How to open it

Open `/Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/e-data-model.html` in a browser (`file://` works). It
loads React 18.3.1 (production build), Babel, Tailwind, fonts, `@xyflow/react` 12.3.5 (esm.sh) and `elkjs` 0.9.3 (unpkg,
run in a web worker) from CDNs, so it needs internet access; without it the page says so. It is also linked from
`dev-mockups/index.html` ("Phase 61 · E · Data model"). The **Mockup** button (bottom left) opens the controls:

| Control | What it does |
|---|---|
| Theme | Light / Dark. |
| Colours | The seven colour themes (Indigo, Appian, Ocean, Forest, Plum, Ember, Graphite). |
| Motion | On / Reduced (the first visit follows the OS setting; the OS setting also stops all motion). |
| Data | GSS (90 tables, 148 relationships) or Large (300 tables, 604 relationships, synthetic, D14 (13)). |
| State | Ready · KB changed · One table · No tables · Not built · Partial · Building · Failed. "Build data model" on any state runs a 4.5 s simulated full refresh that ends Ready. |
| Business map | Current / Stale / None (None disables "Business entity" in Group by, with the reason on hover). |
| Reset view choices | Forgets Group by, Display, lines between groups, the legend and the export choices. |

On the page: hover a table or a line; click a table for its details; "/" opens Tables and view with the search focused;
Esc closes the newest panel; ⌘\ shows the application's sections; ⌘J (or the rail's Copilot) shows where F's drawer
opens.

### Files

| File | What |
|---|---|
| `dev-mockups/e-data-model.html` | New: the mockup (one page, React 18 + Babel standalone, React Flow + ELK, kit components). |
| `dev-mockups/index.html` | Adds the "Phase 61 · E · Data model" section with a live preview (above 61-04's F section). |
| `dev-mockups/shared/tokens.css` | Kit refresh: the three chat springs (below). |
| `dev-mockups/shared/tw-config.js` | Kit refresh: `ease-spring-*`, `duration-spring-*`. |
| `dev-mockups/shared/kit.js` | Comment only (PALETTES checked against v0.87.0 `THEMES`). |
| `specs/phase-61-…/evidence/61-03/` | The probe scripts (`kit-compare`, `kit-shots`, `kit-pixdiff`, `dm-smoke`, `dm-scenes`, `dm-contrast`, `dm-keys`, `dm-widths`, `dm-perf`, `dm-motion`, `dm-export`) and `contrast.json` + `contrast-table.md`. They write `/tmp/61-03/`; no screenshot or PDF is committed. |

### Kit refresh (diff summary)

- `kit-compare.cjs v0.87.0` against genesis `web/src/styles/{tokens.css,themes.ts,index.css}` and `web/tailwind.config.ts`:
  `tokens.css` and `themes.ts` are unchanged since 60-03's v0.86.1 refresh (162 of the app's 180 properties identical;
  the rest are the Memory graph's `--mem-*`, never copied, no mockup draws that graph); `PALETTES` = `THEMES`. The one
  move since 60-03 is 60-10's three springs: `tailwind.config.ts` gained `ease-spring-{disclose,panel,pop}` and
  `duration-spring-*`, backed by `--spring-*` / `--dur-*` in `index.css`. Both were added to the kit (values copied
  verbatim; they equal d-chat's own). Not copied: `spacing.banner` / `--instance-banner-h` (no mockup shows the
  instance banner).
- **B and D check** (`kit-shots.cjs` + `kit-pixdiff.cjs`, Chromium 1440×900, reduced motion, clock fixed at
  2026-12-31 10:00 so Home's greeting cannot change, D's transcript scroll pinned): 10 scenes of
  `b-rail-and-panel.html` and 5 of `d-chat.html`, before and after: **0 changed pixels in all 15**, against a measured
  noise floor of 0 (two unchanged runs). The first noise run found D's follow-the-bottom scroll landing a few pixels
  differently per run; the script now pins it.

### Revisions

| Rev | Date | What changed |
|---|---|---|
| 1 | 2026-12-31 | First build: all of §2 in the Phase 58 shell with a docked left list (search, Synced/Record/CDT and group filters, an "Other data types" tab), a docked or sheet detail panel, a toolbar row, the breadcrumb page header with a status line; curved lines; the kit refresh and every probe green. The user reviewed it and sent seven notes. |
| 2 | 2026-12-31 | The seven notes (below): the canvas fills the page; one right drawer "Tables and view"; no Synced/Record/CDT filter or badges; no breadcrumb or description, the build facts behind an (i); no "Other data types"; Export PDF of the current view, with ticked tables as a view; lines routed around the boxes. Every probe re-run green. **Approved by the user, 2026-12-31.** |

**Approved revision:** **2**, approved by the user on 2026-12-31 ("I am okay with the mockup, i approve it"), with the
answers to the decisions below. One condition goes with it (the user on D7): lines between groups, when shown, must
be **properly routed** too (see D7).

**The user's notes on rev 1 and what rev 2 does with each:**

1. *The canvas gets too little space; hide the filters in a right drawer.* The page body is the canvas (87 % of the
   window at 1024, 89 % at 1280/1440, 91 % at 1920; rev 1 left 35–45 %). One right drawer, **Tables and view** (380 px,
   over the canvas, never pushing it), holds Group by, Display, Lines between groups, the search, the group filter and
   the list; a table's details and a found path open in the same drawer ("← All tables" goes back). A floating toolbar
   (top right; it steps left of the open drawer) has Tables and view, Find path, Export PDF. Data model became a canvas
   page: the context panel starts hidden (the Flow map's rule, `panel-state.ts`), ⌘\ or the panel button shows it.
2. *No Synced/Record/CDT filter or badges; show what represents a table only in its details.* Removed from the boxes,
   the list, the legend and the filters. The details keep "Represented by" (each object, its kind, an Object Wiki
   link). Search still matches object names.
3. *No breadcrumb (here, and later on other pages).* Removed on this page, with the description; the header is one
   52 px line: panel button, "Data model", (i), the KB-changed note when it applies, Build data model. Other pages are
   not touched (see Decisions).
4. *An (i) for "Built from sync 412 · … · 90 tables · 148 relationships …".* On hover or keyboard focus: built from
   sync N and when, tables and relationships, and the one-line description. "Other data types" is left out (note 5).
5. *No "Other data types".* The tab, its list and the No-tables state's list are gone. The data still carries
   `other_types` (61-02 §2.1) but nothing reads it (see Decisions).
6. *Export a PDF of the current view, including what the user picked in the list.* Each list row has a tick box (Space
   on the keyboard); "Show only these" turns the ticked tables into the view (laid out on their own, like a focus) with
   a banner (Edit, Show all). **Export PDF** prints the current view, whatever it is (the grouped model, a focus, the
   picked tables, a found path, with the current Group by and Display): "What's on screen" or "The whole view" (refits
   it to the page), Landscape or Portrait (A4). It uses the browser's print to PDF ("Save as PDF") with a print
   stylesheet that keeps only the canvas and a title line (application, what the view shows, display, date, and a
   one-line key); no new dependency.
7. *Lines overlap each other and the tables.* Lines are now routed by ELK (orthogonal, `edgeEdge` 9 px) inside each
   group, each one attached to its joining column's row (the "one" end on the east side, the "many" end on the west).
   Measured over 18 layouts (both sizes × 3 groupings × 3 displays): **0 routed lines cross a box and 0 share a segment
   with an unrelated line** (`dm-widths.cjs`). A line **between two groups** cannot be routed without crossing other
   groups, so it is drawn only when one of its tables is hovered or selected, or when "Lines between groups: Always" is
   on (then as a curve over the groups). Tried first and rejected: one ELK pass over every group at once
   (`INCLUDE_CHILDREN`, the Flow map's set-up): every group became one tall column and the between-group lines detoured
   around the whole model (7 s for the large model).

### What it shows (§2 → where)

1. Grouped overview, three zoom levels: opens fitted (14–24 % for GSS); below 30 % boxes are colour blocks and the
   group labels carry the overview; 30–55 % names and column counts (the name wraps after its underscores and grows to
   stay readable); 55–90 % keys (other rows are bars); from 90 % all columns. Groups are tinted, labelled containers
   (click a label: fit to the group); solid record lines, dashed inferred lines, crow's foot on "many", one bar on "one".
2. Group by in the drawer: Connection (default, named after each cluster's most connected table, plus "No
   relationships"), Name prefix (`AS_GSS_TMG_*` …), Business entity (stale note over the canvas; uncited tables in
   "Other"; disabled with a reason when there is no Business map).
3. Display in the drawer: All columns / Keys only / Names only; minimap (pannable, zoomable), zoom controls, fit,
   fit-to-group (a group label, or "Fit" on a list group header).
4. The list in the drawer: search over tables, columns, field names, types and object names (column hits listed under
   the table); a group filter; picking flies the canvas to the table, clear of the drawer.
5. Hover: neighbours and joining columns highlighted, the rest faded; hovering a line shows its relationship, join
   columns and cardinality.
6. Details in the drawer: group, data source, column count; Focus 1 hop / 2 hops; Find path from here; Center; the
   neighbour diagram (the table on top, neighbours on one trunk, up to 10, click to open); Represented by with Object
   Wiki links; columns (key, name, type, null; field names per representation on request); related tables.
7. Focus (the table + 1 or 2 hops, laid out on its own, at least at the Keys level) and Find path (two searchable
   pickers → the shortest chain, highlighted and fitted, with each hop's relationship and join columns).
8. "Other data types": removed in rev 2 (note 5).
9. States: not built (Build data model + the one line on the full refresh), partial, building, failed at sync N with
   the reason (the KB sync itself succeeded), "the KB has changed since" (a one-line note in the header), one table,
   no tables.
10. The copilot launcher: closed, in the rail's pinned group (Copilot, ⌘J); a note says F's drawer opens there.

### Probes and results (Chromium 1.59.1 headless, this Mac; scripts in `evidence/61-03/`)

- **Contrast** (`dm-contrast.cjs`, 7 colour themes × Light/Dark, 12 scenes each, every background composited over its
  ancestors, L-123): **all 59 pairs pass** (text 4.5:1; icons, lines, end marks, the checkbox and the focus ring
  3:1). Lowest values: column types and list meta 4.99 (dark), lines on a group tint 4.95, end marks on a group tint
  3.66 (dark), a highlighted line on a group tint 4.52 (light Ocean), the stale-note icon 3.87 (light), the group label
  5.82 (light). The group border (1.8:1) is decorative: the tint and the label mark the group. Full table:
  `contrast-table.md`. Rev 1 found and fixed: the column type on a highlighted row (3.74 → `fg-muted`), the selected
  list meta (3.74 → `fg-muted`), the end marks, whose `<marker>` defs sat outside the canvas and lost their colour
  variable (they now use `--fg-subtle` directly). Rev 2: the tick box border uses `fg-subtle` (4.99), not
  `border-strong` (1.4:1).
- **Keyboard only** (`dm-keys.cjs` at 1024, 1440, 1920): "/" opens the drawer with the search focused → ↓ into the
  list (visible ring) → Space ticks a table → Enter opens a table, focus moves to "All tables", the canvas flies it
  clear of the drawer → Tab to Close and Focus · 1 hop → Enter shows the focus → Tab to Find path from here → type,
  Enter picks, Enter finds → focus moves into the Path panel → Esc clears it (focus to the search) → Esc closes the
  drawer, focus back on Tables and view. **All pass** at the three widths. The Find path dialog traps Tab.
- **Widths** (`dm-widths.cjs`, 1024/1280/1440/1920 × Light/Dark): no page overflow; the one-line header (52 px); the
  floating toolbar in view; 0 overlapping group labels at the overview (1–3 truncated, full name in the title); the
  drawer in view with nothing spilling, the picked table and the toolbar clear of it; at 100 % no truncated box or
  column name (a long type truncates first, title on the row); at 45 % no level-1 name spills its box. **All pass.**
  Layout: the 18 layouts have 0 box overlaps, 0 group overlaps, every box in its group, 0 routed lines through a box,
  0 shared segments; ELK 25–270 ms (GSS), 260–1,040 ms (large), in the worker.
- **Performance, D14 (13)** (`dm-perf.cjs`, the large model, real wheel and drag, motion on, 1280/1920 × Light/Dark):
  pan at the overview 100–102 fps (p95 ≤ 18.5 ms), wheel zoom through all four levels 110–113 fps, pan at 160 %
  120 fps, hover 117–121 fps, zoom back out 102–108 fps; the worst frame 68 ms (a level change), 0–2 long tasks per
  gesture; first boxes 2.0–2.5 s after load start (ELK 663–786 ms). Two fixes came from the probe (rev 1 measured
  16–37 fps when panning): Chromium hit-tested every line's 12 px hit path on each pointer move (the hit paths are now
  off while moving and below the Keys level), and a hover during a drag restyled the page per box (hover waits 60 ms and
  never fires while the canvas moves). The mockup uses React's production build, as the app ships.
- **Motion** (`dm-motion.cjs`): with Motion on, the drawer slides in and a pick flies the canvas (550 ms); with Motion
  Reduced, or the OS setting, 0 running animations, the pick jumps, no fade transition. **All pass.**
- **Export** (`dm-export.cjs`): the popover drives four exports (overview on screen landscape, whole view portrait, a
  focus, 4 picked tables) printed through Chromium's own print path: **each PDF has exactly one page**, carries the title
  line and the view's description, keeps the end marks, and shows no rail, drawer, toolbar or Mockup. Found and fixed:
  the hidden app still took up page height (landscape went to two pages), and the marker defs were hidden in print.
- **Tokens only** (ADR-097): no hex, `rgb()`, `hsl()` or palette class in the page (searched); the group colours are the
  shipped `--tile-0..7-fg` list.

### Details 61-08 / 61-09 must copy (approved revision 2)

| What | Value |
|---|---|
| Box | 248 px wide; header 32 px (the name only, mono 600 12.5/16 px, `fg`, truncates with the name, column count and data source in the title); rows 22 px (mono 11.5 px name `fg`, type 10.5 px `fg-subtle` right-aligned and truncating first, a 12 px key icon); rows start 3 px under the header; at most 12 rows, then one "+N more columns" row (11 px `fg-subtle`); 6 px under the last row; radius 8 px, `border-strong` border, `shadow-e1`, `surface-1`; a 3 px top stripe in the group colour. |
| Key marks | PK: lucide `key-round` in `warning-on-subtle`; a joining column: lucide `link` in `fg-subtle`; unique: a "U" in `fg-subtle`. |
| Zoom levels | `< 0.30` blocks (box filled with 26 % of the group colour over `surface-1`, no text); `0.30–0.55` names and column counts (name mono 600, `clamp(12.5px, 11.5px / zoom, fit)`, wrapping after underscores, in 6 zoom steps so text re-wraps only at a step); `0.55–0.90` keys (other rows as `surface-3` bars); `≥ 0.90` all columns. Display caps the level (Keys only ≤ keys, Names only ≤ names). Zoom range 0.05–1.6. |
| Readable floors | A focus opens at ≥ 0.6 on its root; a found path is fitted whole, never below 0.15; a pick flies to ≥ 1.0. |
| Groups | Containers padded 56 px top (the label), 22 px sides and bottom; radius 14 px; fill `color-mix(--g 6 %)`, border `color-mix(--g 32 %)`. Label: mono 600 14/20 px in `--g` on `color-mix(surface-1 94 %)` with a `color-mix(--g 38 %)` border, `shadow-e1`; it counter-scales `clamp(1, 0.95 / zoom, 14)` so it reads at any zoom, and is a node above the boxes; the count in 12 px `fg-muted`. |
| Group palette | The shipped app-tile list `--tile-0..7-fg` (8 colours, light and dark values); a group's `color` index (61-02 `Group.color`) mod 8. |
| Lines | `fg-subtle`, 1.25 px, non-scaling (screen px at any zoom); inferred dashed 6 4; between groups 1 px, shown only on hover, on a selected table, or with "Always" — and **routed, not curved** in the app (D7). Highlighted: `primary`, 2.25 px, with `primary` marks. Faded on hover: boxes 0.16, lines 0.10. Hover waits 60 ms, never during a pan. Hit paths 12 px, off while moving and below Keys. |
| End marks | SVG markers 14×16 in user space, `orient="auto-start-reverse"`, stroke 1.5 `fg-subtle`: a crow's foot on "many", one bar 6 px from the box on "one". A routed line starts on its "one" table's east side at the joining column's row and ends on the "many" table's west side. |
| Layout | Per group: ELK `layered`, RIGHT, ORTHOGONAL; `nodeNodeBetweenLayers` 84, `nodeNode` 28, `edgeNode` 16, `edgeEdge` 9 (and the between-layers variants 16/9); NETWORK_SIMPLEX placement; COFFMAN_GRAHAM layering with `layerBound` 4; ports FIXED_POS on the joining rows (FIXED_SIDE for Names only); tables with no line in their group chained into rows of ⌈√(1.6 n)⌉ with layout-only edges. Groups packed with ELK `rectpacking`, spacing 48, aspect 1.7. All in a web worker. |
| Canvas chrome | Zoom readout top left ("20 % · Group overview"); floating toolbar top right (Tables and view, Find path, Export PDF), `surface-1`, `shadow-e2`; legend bottom left (collapsed); zoom controls and a 200×136 minimap bottom right; React Flow's controls and minimap themed as `index.css` does. |
| Drawer | 380 px (or the canvas width − 24), right, over the canvas, `border-l`, `shadow-e3`, slides in with `--spring-panel`; never pushes the canvas; the canvas flies a picked table clear of it (offset 388 px). |
| Page | One-line header, 52 px (no breadcrumb, no description); the (i) tooltip; the KB-changed note as an `info-subtle` pill in the header; Build data model at the right. Canvas page: the context panel starts hidden. The shell's overlay breakpoint stays 1100 px. |
| Export | A4 landscape (1047×690 px usable) or portrait (718×1019); the canvas scaled with CSS `zoom` to fit; "whole view" refits the view into a canvas of the page's shape, then restores it. |

### Decisions and deviations (answered by the user, 2026-12-31)

- **D1, Breadcrumb (ADR-097 (3)).** *User: remove it only from this page for now.* 61-08 builds the Data model header
  from the shared page header with its breadcrumb (and description) left out on this page only; every other page keeps
  its breadcrumb. This is a one-page exception to ADR-097 (3); 61-24's write-back records it (an amendment or a note on
  ADR-097), and the ADR-097 guard test must still pass (the page uses the shared header, not a hand-rolled `<h1>`).
  Removing the breadcrumb elsewhere is not in this phase.
- **D2, "Other data types" (D7, 61-02 §2.1 `other_types`, 61-03 §2 item 8).** *User: stays in the API, not on the
  screen.* 61-02 and 61-07 keep `other_types` unchanged; 61-09 does not show it (no tab, no list, no count in the (i)).
- **D3, Synced/Record/CDT (D7 badges, D9 representation filters).** *Agreed (item 5).* Not on the canvas, not in the
  list, no filter; the details keep "Represented by" with Object Wiki links. Search still matches object names.
- **D4, Export (D14 (14) had deferred it).** *User: yes, we need it.* Export PDF of the current view is in scope for
  Phase 61: "What's on screen" or "The whole view", A4 landscape or portrait, a title line, through the browser's print
  to PDF with a print stylesheet (no new dependency). 61-09 (or the spec agent's split) must add it, with a probe like
  `dm-export.cjs` (one page, end marks kept, no chrome). The umbrella's D14 (14) and §9 "Out: diagram export" need the
  spec agent's update; the umbrella status records the change.
- **D5, ticked tables as a view.** *Agreed.* Client state only; no saved views (D9); no contract change.
- **D6, Data model as a canvas page.** *Agreed.* The context panel starts hidden here; ⌘\ shows it.
- **D7, lines between groups.** *User: on hover, or always on request, is fine, but these routes must be properly laid
  as well.* So the mockup's curves over the groups are **not** the target for 61-08: when a line between two groups is
  shown (hover, a selected table, or "Always"), it must be routed orthogonally through the gaps between groups and
  boxes, never across a box, and kept apart from other lines, to the same standard the in-group lines meet. 61-08
  chooses the means (for example: a second ELK pass that routes the between-group lines over the packed groups as
  fixed obstacles, or ELK with all edges once the group layout is fixed, or a small channel router over the 48 px gaps
  between groups) and proves it with `dm-widths.cjs`'s line checks extended to those lines: 0 lines through a box,
  0 shared segments with an unrelated line, in every layout of both data sizes. A new dependency (e.g. a libavoid
  build) needs the user's yes and a line in the release notes.
- **Smaller choices:** *agreed (item 5):* "Data model" is the last row under Summary; boxes cap at 12 rows plus
  "+N more"; the default Display is All columns; the default Group by is Connection.
- The 61-02 shape was followed key for key (61-02 is not built yet; its As built may change a shape this page reads).

### Lesson candidates

- A lot of a canvas's cost can be the browser's hit testing, not rendering: Chromium tested every line's wide
  transparent hit path on each pointer move (16–37 fps → 100+ fps once off while moving). Profile with the CPU profiler
  and CSS toggles before optimising React.
- Print keeps layout for `visibility: hidden` content and hides `<marker>` defs that sit outside the printed area: a
  print stylesheet must collapse the hidden app's height and keep the defs visible, and a PDF probe (page count, marks)
  catches both.

### Code-map changes

- None (project-tracker mockup only).

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-097"]
lessons  = ["L-034", "L-090", "L-123", "L-129"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-01-findings.md", "tracker:specs/phase-61-data-model-and-app-copilot/61-02-api-and-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-03-chat-mockup.md"]
upstream = ["61-02"]
```
