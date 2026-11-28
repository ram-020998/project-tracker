# 56-08 — Memory page: graph, list and inspector

> **Status:** **BUILT, reviewed SHIP** 2026-11-28 (see As built); live acceptance at 56-09. SPEC-DRAFTED 2026-11-25; the 56-02 verdict is folded in (2026-11-26: **graph direction A**, D20). Repo:
> genesis (`web/`). Parent: `specs/phase-56-ui-modernisation.md`. Built by **genesis-dev** after 56-03 and 56-05. The
> approved drawing is the reference: `web/src/dev/mockups/phase56/memory-graph.tsx` (direction A) and
> `memory-list.tsx` at genesis `94ed1174`.

## 1. Graph (`web/src/features/memory/MemoryGraph.tsx`, `graph.ts`)

- **Performance, both directions:**
  - Run the d3-force simulation to a settled layout off the render path: a fixed tick budget, or the KiroCrew approach
    of a time cap (`KiroCrew/website/src/pages/knowledge/KnowledgeGraph.tsx:25-31`). Then render once.
  - Never re-render React per tick. Today a counter re-renders on every tick.
  - Dragging updates only the dragged node and its edges.
  - Keep `d3-force`, `d3-zoom` and `d3-selection`. Add no graph library (D14).
- **Look:**
  - Nodes are rounded chips with a type icon and the `--mem-*` colour, labels with an ellipsis, and a full-label
    tooltip.
  - Edges have arrowheads, and the `rel_type` label shows on hover or focus. Invalidated edges stay dashed.
  - Drop the dotted "starfield" background.
  - Controls use shared primitives: zoom in, zoom out, reset, a focus button, and a legend that doubles as a type
    filter. Today these are inline-styled.
  - Neither theme uses raw colours (ADR-027).
- **Direction A (chosen, D20):** the full graph with level-of-detail. Lay it out once (about 300 synchronous ticks, as
  in the mockup, or a time cap for large graphs) before the first paint. Neighbours are lit on hover. Low-degree
  entities draw as **dots below 130 % zoom**, as the 56-02 300-entity case showed (L-034). Above a node cap (start at
  300 and record the final value), show only the top-degree nodes, with a notice and "Show all". Clicking an entity
  still opens its list (today's behaviour), and "focus selected" centres it. The focus view (direction B) is not
  built.
- **Toolbar:** "Find node…" search, the "As of" `DatePicker` (56-03), and "Show invalidated".
- **Keyboard:** nodes stay focusable buttons (Enter or Space opens the list for the entity, as today), and arrow keys
  move between neighbours.

## 2. List (`MemoryList.tsx`)

- The shared `DataTable` replaces the hand-rolled table. It has sortable Text, Type, Scope, Importance, Created and
  Updated columns, using 56-05 §5's `sort` and `order`.
- "Load more" pages with `offset` or `cursor`, **25 at a time** as drawn, replacing the fixed `page_size` 100, and
  shows the count shown out of the total.
- Scope and type filters are `SegmentedControl`s (D8). Search and the bulk actions (Pin, Verify, Archive) stay, and
  the flags show as badges.
- Set column widths from a real-browser probe (L-090).

## 3. Inspector (`MemoryInspector.tsx`)

Restyle the inspector with `SectionCard` and `DefinitionList` (54-03 shared pieces). It keeps editing text, summary,
importance, type and tags. Delete and re-scope keep the `ConfirmDialog` from 56-03 §4.

## 4. Privacy (L-129, ADR-053)

Tests and mockups use stub memories only. Any screenshot from a real store is redacted before its first commit.
Personal memories never appear in shared evidence.

## 5. Tests and gates

- Vitest + jest-axe:
  - the layout function is pure and settles within the budget
  - no per-tick render (count renders)
  - the legend filter works (with counts)
  - dots below 130 % zoom at 300 entities
  - list sort, paging and filters against the 56-05 fixtures (L-011)
  - the inspector confirms
- `npm run lint && npm run typecheck && npm test`, then `npm run build` and commit `web/static/` as separate steps
  (L-089).
- Real-browser screenshots at 1280 / 1440 / 1920 px, light and dark, with 40 and 300 stub nodes.

## As built

**Status:** built and reviewed, **SHIP** at round 2 (2026-11-28). One ADR-free scope deviation, approved by the user
before the build (Decisions 1). Live acceptance with the real store is left to 56-09.

### Commits (genesis `master`, local, not pushed or tagged; base `c947204d`)

| commit | what |
|---|---|
| `72615792` | the graph, list, inspector, workspace, tokens, the backend `type`/`scope` sorts, tests, `scripts/probes/phase56-memory.mjs` |
| `e30f3149` | web/static rebuilt (70 files) |
| `09698ccd` | review fixes B1, m1, n1 |
| `0ccfac00` | web/static rebuilt for the fixes (69 files) |

Each bundle commit was checked with `git show --stat <sha> -- web/static` in its own call. A fresh build followed, and
`git status --short --untracked-files=all` in a later call was empty (L-089). The reviewer's out-of-tree build of
`0ccfac00` is identical to the committed `web/static`.

### Changed

- **Backend (Decisions 1):** `genesis/memory/store.py` `_MEMORY_SORTS` gains `type` (`m.memory_type`) and `scope`
  (`m.scope`). `genesis/api/memory.py` widens the `sort` `Literal`. Ties still break on `id` in the same direction.
- **`web/src/features/memory/graph.ts`** (pure, d3-force only):
  - `layoutGraph(graph, {maxTicks = 300, timeBudgetMs = 400, now})` settles the simulation once. It stops at 300 ticks,
    at rest (alpha < alphaMin) or past the time cap, and returns positions, the tick count and the bounds. The time
    cap follows KiroCrew's hard cap (`website/src/pages/knowledge/KnowledgeGraph.tsx` `PHYSICS_SETTLE_MS`).
  - The force settings are the mockup's (compact above `BIG_GRAPH` = 120).
  - `capGraph(payload, NODE_CAP = 300, keepId)`: the most-connected entities (ties on id), always keeping the selected
    one (review n1).
  - `isDot` draws an entity as a dot when the graph is big, zoom < `DOT_ZOOM` (1.3), degree ≤ 2, the kind is not
    application, and it is not selected.
  - Helpers: `edgeEnds` (the arrow ends on the chip border), `labelPoint` (a label sits in the gap between the two
    chips), `neighbourInDirection` (arrow keys), `kindCounts`, `kindColor` (`--mem-node-*`), `kindLabel`,
    `chipLabel`/`chipWidth` (ellipsis at 22).
  - Removed: `kindStyle`, `KIND_STYLE`, `nodeRadius` (no other user).
- **`MemoryGraph.tsx`:**
  - The layout runs in a `useMemo`, so the first paint is settled.
  - d3-zoom writes the viewport transform and the zoom % straight to the DOM. React state changes only when the zoom
    crosses 130 %. Reduced motion skips the transitions. The zoom extent is set from the bounds.
  - A drag moves only its node and its edges' lines and label, in the DOM. It ends on pointerup, pointercancel, lost
    capture, or a move with no button down (review m1). A drag is not a click.
  - Chips have a lucide type icon and the `--mem-*` stroke, with a `<title>` tooltip giving the full name. Arrowed
    edges use two markers. Invalidated edges are dashed.
  - `rel_type` labels sit in a layer above the chips. They show on edge hover and for the focused node's edges.
    Hover or focus lights a node's neighbours.
  - The legend is a type filter with counts. Zoom in/out, focus selected (180 %) and reset are shared `Button`s.
  - The status line reads "N entities · M links · zoom X %", plus a note while dots show.
  - The cap notice offers "Show all" and "Show the top 300".
  - Nodes stay focusable buttons. Enter or Space opens the entity's list, and the arrow keys move to the neighbour
    that way. The starfield is gone.
- **`MemoryList.tsx`** on the shared `DataTable`:
  - Six columns, each sorted on the server (desc first, then asc), with `aria-sort`.
  - `useMemoryPages` (hooks.ts) is `useInfiniteQuery` with 25 per page by `offset` and `keepPreviousData`. The footer
    shows "Showing N of total" and Load more.
  - Scope (All / Personal / Shared) and type (All types / Semantic / Episodic / Procedural) are SegmentedControls.
    Search stays.
  - Row checkboxes, select-all-shown and the bulk toolbar (Pin, Verify, Archive, Clear) stay.
  - The flags are icon badges after the text (Pinned, Protected, Verified, User-written; sr-only names and tooltips).
  - The selected row is `bg-primary-subtle`.
  - Widths come from the probe: Type 6.25rem, Scope 6.5, Importance 7.25, Created and Updated 5.875, the checkbox
    2.5rem, and Text takes the rest. The table minimum is `min-w-[45.75rem]`. `useMemoryList` was removed (no other
    user).
- **`MemoryInspector.tsx`:**
  - A `SectionCard` titled "Memory #id" with a Close button.
  - The flag toggles sit in a wrapping row. The fields are Text, Summary, Importance, Type, Tags (shared
    `Field`/`Input`/`Textarea`) and Scope.
  - Save, Invalidate, Forget, and Delete stay. Delete and re-scope keep their `ConfirmDialog`s with the same wording.
  - A "Details" `SectionCard` holds a `DefinitionList` (Origin, Review, Embedding, Edited by, Source session, Created,
    Updated, Invalidated).
  - "Version history" is a `SectionCard`.
- **`MemoryWorkspace.tsx`:** the toolbar uses `SearchInput`, and `bg-surface-1/70 backdrop-blur` is gone (L-123). The
  page is `h-full`; 100vh had pushed the status line under the fold. The inspector's pane appears only while a memory
  is open (Decisions 2).
- **`web/src/shared/layout/SplitPane.tsx`:** `second` may be `null`. Then there is no separator and the first region
  fills the box, with the same element tree (review B1). The Run Detail callers always pass a second region.
- **`web/src/styles/tokens.css`:** removed the unused `--mem-star`, `--mem-label`, `--mem-node-selected-stroke` and
  `--mem-panel-*` (both themes).
- **`web/src/types/memory.ts`:** `MemorySort` gains `type` and `scope`.
- **`scripts/probes/phase56-memory.mjs`** (new, L-090; below).

### Tests

- `features/memory/graph.test.ts` (18):
  - building, the dropped dangling edge, ellipsis and width, tokens and labels, kind counts;
  - the layout: pure and deterministic, within 300 ticks, stops at the time cap on a slow injected clock and at
    `maxTicks`, bounds hold every chip;
  - `capGraph` keeps the most-connected and keeps the selection;
  - `isDot` in each case, `edgeEnds`, `labelPoint`, `neighbourInDirection`, `matchNodes`.
- `features/memory/memory.test.tsx` (29):
  - **Workspace:** jest-axe on the empty state; the inspector opens on a row and its Close frees the width; review;
    As of (DatePicker) and Show invalidated reach `/memory/graph`; a graph click opens the list with `entity_id`, and
    the graph then marks the entity and enables Focus.
  - **List:**
    - 25 at a time, Load more by offset to 60 of 60;
    - every column sorts on the server, desc then asc, at offset 0;
    - scope, type and search filters;
    - the B1 regression: search, type, sort and loaded pages survive opening and closing the inspector, with the same
      row element. It fails on `72615792`.
    - bulk Pin sends the ticked ids, and the flag badges show on the recorded 56-05 fixture (L-011);
    - the width class pins (L-090) and jest-axe.
  - **Inspector:** SectionCard regions, the DefinitionList, Save sends the edits (jest-axe), and the three
    ConfirmDialog tests.
  - **Graph:**
    - chips with tooltips, click and Enter;
    - **layout once**: the first commit already has distinct settled transforms, at most 2 commits, none after 300 ms
      (React Profiler);
    - a **drag** moves only that node and its edge with no commit; cancel and buttonless moves are covered;
    - the **legend filter with counts** (5/12/11/12; hiding applications removes their chips and edges);
    - arrows, dashes, hover and focus labels on top of the chips;
    - arrow keys move to a neighbour;
    - **dots at 300 entities** below 130 %, chips at 156 %, and the selection never a dot;
    - 40 entities never draw dots; the 420 cap with Show all and back;
    - selecting inside the cap keeps the layout;
    - the controls; jest-axe at 40 and at 130 entities (both chips and dots: axe took 17 s on 300).
  - Stub entities only: the 56-02 mockup fixtures and hand-made ones (L-129).
- `test/fixtures/phase56-contract.test.ts`: the `type` and `scope` sorts reach the route.
- Backend `tests/test_phase56_api.py::test_memory_sorts_by_type_and_scope`: order, ties on id, both directions, and two
  offset pages equal to one.
- **Gates at `09698ccd`** (web/): `npm run lint` 0 errors / 20 warnings (the baseline); `npm run typecheck` clean;
  `npm test` **94 files, 1244 passed**. Backend at `72615792` (unchanged since): `pytest -q` **2461 passed, 3
  skipped**; `ruff check genesis tests/test_phase56_api.py` clean.

### Real-browser probe and screenshots (L-090)

`node scripts/probes/phase56-memory.mjs --out <dir>` (cwd `web/`):
- It starts Vite from `web/` and checks that a Tailwind utility resolves.
- Every `/api` call is answered with `page.route`. The data is the 56-02 stub fixtures (`MEM_GRAPH`, `bigGraph(n)`,
  `MEMORIES`), loaded through `vite.ssrLoadModule`. No Genesis server or memory store is touched.
- **Graph:** the canvas size and on-screen scale, the chip label and dot sizes, chip overlaps, nodes outside the
  canvas, the toolbar and legend on one row, the controls and status line inside the canvas, no page scroll either
  way, and contrast (legend counts, status line, chip text, each kind's icon colour on the chip at 3:1).
- **List:** each header's need against its content box, the sort arrow inside its cell, cells spilling, the Text
  span's width, the table and inspector scrolling sideways, segmented controls wrapping.
- **Shots:** 1280, 1440 and 1920 px × light and dark × 40 and 300 entities × graph and list (with the inspector open).
  Extra at 1440: 300 zoomed to 156 %, the 420 cap, edge hover plus a focused node, the As-of popover, Load more with
  two ticks, the delete dialog. Also the list at 1024 px.
- **Final run (fixed source): 32 entries, all clean.**
- Evidence: `specs/phase-56-ui-modernisation/evidence/56-08/` (32 JPEGs, `result.json`, `probe.log`; 3.5 MB, stub data
  only).

Numbers (light; dark has the same geometry):

| | 1280 | 1440 | 1920 |
|---|---|---|---|
| graph canvas (px) | 1032×726 | 1192×726 | 1672×726 |
| 40 entities: chip label at fit | 9.1 px | 9.6 px | 9.6 px |
| 300 entities: label at fit / from 130 % | 7.9 / 10.3 px | 8.0 / 10.4 px | 8.0 / 10.4 px |
| 300 entities: chips / dots at fit | 127 / 173 | 127 / 173 | 127 / 173 |
| list table / pane, inspector open (px) | 732 / 634 (scrolls) | 737 / 737 | 1044 / 1044 |
| Text column, inspector open | 184 px | 189 px | 496 px |

- **Contrast on the chip** (light / dark): chip text 17.88 / 16.14; legend counts and status line 5.87 / 4.99. Icon
  colours: application 3.74 / 12.12, feature 5.70 / 6.46, record type 5.02 / 9.38, concept 4.70 / 6.45, default
  4.76 / 7.12.
- **Edges on the canvas: 1.40 / 1.43** (the `--mem-edge` tokens, unchanged; backlog).
- **Compared with the 56-02 shots** (`memory-graph-a-*`, `memory-graph-a-300-*`, `memory-list-*`): the same chips,
  icons, arrows, legend, controls and dot level of detail. The 300-entity overview has the same density and hub-chip
  overlap as the approved drawing (151 overlapping chip pairs at fit).

What the probe found and the source fixed:
1. An empty inspector pane left the graph 660 px wide at 1280, so labels drew at 5.8 px. The inspector now opens only
   with a memory.
2. With the inspector open, the Text column was squeezed to 30 px at 1280 and 0 px at 1024. The widths were reworked,
   and a table minimum width now keeps Text readable.
3. The page was 100vh tall inside the shell, which hid the status line.
4. The toolbar wrapped onto two rows at 1280 and 1440.
5. Edge labels drew under the chips, and over their own source chip.
6. The inspector's header actions overflowed a narrow pane.
7. Three flags plus a "user" text badge squeezed the text to 78 px.

### L-129

Tests, the probe and the screenshots use stub memories only; the probe 404s every route it does not stub. Before the
first commit, every memory text, summary, relationship fact and entity name in `~/.genesis/memory.db` (234 strings,
opened `mode=ro`) was scanned in 30-character windows against every changed file and the evidence text files. The only
2 hits are lines of `genesis/memory/store.py` that already exist at the base `c947204d`; the 56-08 diff has none. A
second scan after the fixes covered the fix files, `result.json`, `probe.log` and the review report: 0 hits. No
personal memory appears in any evidence.

### Review

`specs/phase-56-ui-modernisation/reviews/56-08-review.md`.
- **Round 1: NEEDS_CHANGES.**
  - **B1:** opening or closing the inspector remounted the list (the tree changed from `div` to `SplitPane`), losing
    search, filters, sort and loaded pages.
  - **m1:** a drag was not ended by pointercancel or a lost capture.
  - **n1:** "Show the top 300" could hide the selection.
  - **n2:** the test count in my brief.
- All fixed in `09698ccd` / `0ccfac00`, with tests.
- **Round 2: SHIP.** One optional nit, n3: SplitPane treats `false` as a second region. No caller passes `false`, so
  it is left as is.

### Decisions / deviations

No ADR deviation (the reviewer agrees).

1. **`GET /memory` sorts by `type` and `scope` too.** This is a backend change in a web sub-spec. The user chose it
   (option a) over leaving Type and Scope unsortable: the server sort keeps one order across "Load more" pages.
2. **The inspector takes a pane only while a memory is open**, with a Close button. The drawing always showed it, with
   the first row selected. The probe showed that an empty pane halves the graph at 1280. SplitPane stays mounted, so
   the list keeps its state and a dragged width survives.
3. **`NODE_CAP` = 300** (the spec's starting value, kept). `BIG_GRAPH` = 120 and `DOT_ZOOM` = 1.3 are the mockup's
   values. The layout's time cap is 400 ms. Measured once in Node (vitest, cold JIT, on this Mac), the layout blocks
   the main thread as follows:

   | entities | ticks | time |
   |---|---|---|
   | 40 | 300 | 33 ms |
   | 300 | 300 | 227 ms |
   | 420 ("Show all") | 300 | 321 ms |
   | 1000 | 133 (cut by the cap) | 402 ms |

   So the cap only shortens "Show all" graphs well above 420 entities, and those settle less fully. Moving the layout
   to a Web Worker would remove the block; that is for the backlog if real stores grow past the cap.
4. **The list table has a minimum width of 45.75rem.** At 1280 with the inspector open, it scrolls sideways inside its
   card (Updated is behind the scroll) instead of squeezing Text. It fits at 1440 and wider, and with the inspector
   closed at every width.
5. **The flags are icon-only badges.** The "user" text badge became a pencil badge named "User-written".
6. **Version history is always open** (a SectionCard; it was a `<details>`).
7. **Edge labels show on edge hover and for the keyboard-focused node's edges.** The edges themselves are not Tab
   stops, so 400 edges add no Tab stops.
8. **The axe test for a big graph uses 130 entities**, which is above `BIG_GRAPH`, so both chips and dots are covered.
   On 300 it took 17 s.
9. **The edge contrast (1.4:1) and the big-graph collision radius** (10 units against ~100-unit hub chips, which is why
   hub chips overlap at fit) are unchanged from the approved drawing. Both are for the backlog
   (`phase-56-follow-ups.md`).

### Lesson candidates

1. **A conditional wrapper remounts its child's whole subtree.** Rendering `{open ? <Split first={x}/> : x}` changes
   the element type at that position, so React destroys `x` and all its local state. That included a list's search,
   filters, sort and loaded pages, and the focused row. Keep the tree shape fixed and let the wrapper take an empty
   slot. A test that sets state and then toggles the wrapper catches it; a test that only opens the wrapper does not
   (56-08 B1).
2. **"Lay out once" is cheap to prove in jsdom with React's `Profiler`.** Count commits and read the DOM in the first
   `onRender`: settled, distinct transforms there plus no commit after a wait prove no render per tick. The same count
   proves that a DOM-only drag or zoom handler renders nothing.
3. **jsdom has no `PointerEvent`.** `fireEvent.pointerDown(el, {clientX})` dispatches a plain `Event` without
   `clientX` or `buttons`. Stub a `MouseEvent` subclass in the test, and set `buttons` on moves (it defaults to 0).
4. **A page inside an app shell must be `h-full`, not `100vh`.** 100vh under a top bar overflowed by the bar's height
   and hid the bottom status line. Only a screenshot showed it.
5. **d3-zoom's default extent reads `viewBox.baseVal`, which jsdom lacks.** Set `zoom.extent` from your own bounds; it
   is the same box, and the tests work.

### Code-map changes

- `web/src/features/memory/graph.ts`: `layoutGraph`, `capGraph(…, keepId)`, `isDot`, `edgeEnds`, `labelPoint`,
  `neighbourInDirection`, `kindCounts`, `kindColor`, `kindLabel`, `chipLabel`, `chipWidth`, and `NODE_CAP` = 300,
  `BIG_GRAPH` = 120, `DOT_ZOOM` = 1.3, `CHIP_H`. Removed `kindStyle`, `KIND_STYLE`, `nodeRadius`.
- `web/src/features/memory/MemoryGraph.tsx`: direction A (settle once, DOM-only zoom and drag, chips, legend filter,
  shared controls, cap notice).
- `MemoryList.tsx` on `DataTable`; `MemoryInspector.tsx` on `SectionCard` + `DefinitionList`; `hooks.ts`
  `useMemoryPages` and `MEMORY_PAGE` = 25 (`useMemoryList` removed).
- `web/src/shared/layout/SplitPane.tsx`: `second` may be `null` (no separator; same tree).
- `web/src/styles/tokens.css`: the `--mem-*` set is now canvas, edge, edge-active, edge-invalid and the node kinds.
- `genesis/memory/store.py` `_MEMORY_SORTS` and `GET /memory` `sort`: + `type`, `scope`.
- `scripts/probes/phase56-memory.mjs`: the Memory page probe.

### Not verified

- The page against a real memory store on a fleet instance, both themes (56-09; L-111).
- Touch and pen dragging on real hardware (m1 is covered in jsdom only).
- CI against this branch (nothing is pushed).

## Context manifest

```toml
areas    = ["memory", "web-shell"]
adrs     = ["ADR-027", "ADR-053", "ADR-054", "ADR-055"]
lessons  = ["L-011", "L-014", "L-034", "L-066", "L-069", "L-089", "L-090", "L-123", "L-129"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/56-02-mockups.md"]
code     = ["genesis/web/src/features/memory/**"]
upstream = ["56-02", "56-03", "56-05", "56-06"]
```
