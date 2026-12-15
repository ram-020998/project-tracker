# 58-11 — Section pages: Boards, Chat and Knowledge (Documents, Memory)

> **Status:** BUILT 2026-12-15 (genesis-dev; review SHIP after two rounds, `reviews/58-11-review.md`). Drafted
> 2026-12-03. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
> **genesis-dev** after 58-07 (split from it to keep each context pack in budget). Visual reference: the mockup's
> `Panel` bodies (Boards, Chat, Knowledge) and `KnowledgePage`. Main areas keep their layout except where the mockup
> draws one (D10); chrome moves to the shared page parts.

## 1. Boards (`features/workbench/**`)

- **Panel.** "Boards" + an add button (today's `AddApplicationsDialog`); one row per board: `AppTile`, app name, a
  warning dot when `attention > 0` (58-02 §6; As built: `workbenchApi.listBoards()` → `BoardSummary.attention: number`
  = cards with a failed or cancelled design/implementation run, a run at a gate, or a failed verification while in
  Verification; each board-detail card also carries `attention: boolean` by the same rule), the total. Empty: "Finalize stories in a feature to start a board."
  The sidebar's board sub-links are gone (58-04).
- `/workbench` with boards opens the first board (today's behaviour); the Kanban, Import stories, Remove board and the
  application link are kept, under a `PageHeader`. Board membership stays explicit (ADR-061).

## 2. Chat (`features/chat/**`)

- **Panel.** "New chat" (primary, with today's custom-agent picker), then sessions grouped by `updated_at`: Today,
  Yesterday, This week, Earlier (empty groups hidden). Rename and delete kept (row menu). Stage chats stay excluded
  (`HIDDEN_CHAT_MODES`). Today's 256 px `SessionList` rail inside the page is removed; the thread takes the full
  content width.
- The thread and composer keep their layout; the 58-05 "first message" entry lives here (58-05 §3). Chat stays
  read-only (ADR-031).

## 3. Knowledge (`features/library/**`, `features/memory/**`)

- **Panel.** "Knowledge": Documents ("<n> documents" or "None yet") → `/documents`; Memory ("<n> memories") → `/memory`.
- **Documents page** (mockup `KnowledgePage` documents): `PageHeader` (crumb "Knowledge", title "Documents", the
  mockup's description), a search box and "Add document" (today's Upload / Drive menu) as actions. Table columns, the
  union of today's and the mockup's (D10): Document (source icon tile, title, size), Source, Linked to (app chips —
  `linked_apps` UUIDs mapped to names through the applications list; an unknown UUID → a muted "Unknown app" chip),
  Status, Last synced, Updated, and today's row actions. Today's source and status filters and Sync all stay. One
  global store, linked into apps (ADR-041). Document detail keeps its page under the Knowledge panel.
- **Memory page:** `PageHeader` ("Knowledge" › "Memory", the mockup's description, search, today's actions). Graph,
  List and Review views stay (D10), with the scope filter, date picker and the inspector. The List view takes the
  mockup's card grid (scope badge, age, text, tags; 3 per row at xl), keeping today's sort as a `Select` and "Load
  more". The footnote "Personal memories stay on this machine and are never shared (ADR-053)."

## 4. Tests and gates

**Folded from 58-03's As built:** Boards, Chat and Memory render `<Page layout="bleed">` where they are full height;
page-level empty states pass `EmptyState framed`; clear the 58-11 allow-list entries (`WorkbenchPage` h1 + page,
`ChatPage` page, `MemoryWorkspace` h1 + page, `CsvTable` and `SpreadsheetView` tables) in the migrating commit.

**Folded from 58-04's As built (§9 "For 58-05 …"):** the `boards`, `chat` and `knowledge` bodies exist in
`shared/layout/panel-registry.ts` as minimal versions — Boards already lists the board rows with the attention dot,
the total and "+"; Chat embeds today's `SessionList` (`ChatPage` no longer renders it); Knowledge lists Documents and
Memory. Bring each to §1–§3 (Chat: New chat + the day groups; Knowledge: the counts) using only `PanelLabel` / `Row`.
The SessionList rename field already calls `preventDefault()` on Esc (58-04 review fix); keep it.

**Folded from 58-07's As built (§ "For 58-11 …"):** reuse its pattern — panel selection from `useSearchParams` /
`matchPath`; any count the panel shows (Documents, Memory, board totals) gets its own polling observer (58-07
decision 2), not only the page's; derive any card or count from the same predicate as the filter beside it (L-109);
mark measured elements with a `data-*` hook for the probe. The guard allow-list now holds only 58-08's and 58-11's
entries.

**Folded from 58-06's As built:** the Phase 56 probe `scripts/probes/phase56-app-page.mjs` reads the removed app
header (`data-probe=app-header`) and no longer runs: delete it (the 58-06 probe `phase58-06-workspace.mjs` replaces it)
and list any other probe that reads a removed shell or header element. Live list state (the Boards attention dots,
the Chat session list after a new session) needs a polling observer or an invalidation while the page is open
(58-06 M1).

- Vitest + jest-axe per page: every panel row and its count, chat grouping across midnight and week boundaries (a
  fixed clock), document app-name mapping incl. an unknown UUID, the Memory list cards with sort and Load more, every
  kept filter and action (list them in As built).
- Fixtures and screenshots use stub memories and document names; anything from a real store is redacted before
  commit (L-129).
- `npm run lint && npm run typecheck && npm test`, `npm run build`, commit `web/static/` (L-089).
- Real-browser probe of the Documents table and the Memory cards at 1024 / 1280 / 1440 / 1920 px, light and dark
  (L-090).

## 5. As built

**Base (for 58-09's `genesis-ctx check --since`):** genesis `6e32fe82` (58-07's last commit; tree clean on master at
start). HEAD `4bc95f83`. Other repos untouched.

**Commits (genesis master, local only; nothing pushed or tagged; the release is the combined 58-10).**
- `01a23a93` — Boards: the panel body (§1) and the board under `PageHeader` on `Page layout="bleed"`; the crumb label
  Workbench → Boards; lane headings h2; the two WorkbenchPage guard entries cleared.
- `6c3955c6` — Chat: the panel body (New chat, day groups, row menu, own poll) and the thread on `Page layout="bleed"`;
  `Row aside`, `RowMenu focusAfterPick`; the ChatPage guard entry cleared.
- `57625a65` — Knowledge: the panel counts, the Documents page and table, the document page's crumbs, the Memory page
  and card grid, the CSV and spreadsheet grids on `DataTable`; the MemoryWorkspace h1 + page, CsvTable and
  SpreadsheetView guard entries cleared.
- `b973904c` — the real-browser probe `scripts/probes/phase58-11-sections.mjs`, the column and card sizing from it,
  and `scripts/probes/phase56-app-page.mjs` deleted.
- `217dbc5f` — web/static rebuilt (89 files, web/static only).
- `18f6b117` — review fixes m1–m4, n1–n4 and the ConfirmDialog focus return, each with a test.
- `4bc95f83` — web/static rebuilt (88 files, web/static only).
- Each commit was staged by file after reading `git status`. Each bundle commit was checked with
  `git show --stat <sha> -- web/static` once the build had settled, and a rebuild afterwards left
  `git status --short --untracked-files=all` empty (L-089). The reviewer confirmed both bundles with an out-of-tree
  build and `diff -rq`. Entry chunk `index-*.js` 2,833,655 B at the base → **2,838,739 B** (+5.1 KB, +0.2 %).

**Changed.** 42 files (+1982 −808) outside `web/static`. Web only: no backend, no migration, no new dependency.
- Boards: `features/workbench/WorkbenchPage.tsx` (rewritten: `Page layout="bleed"`, crumb "Boards" → `/workbench`,
  the app's name as the h1, the app link and Remove board as header actions, framed `EmptyState`), `hooks.ts`
  (`BOARDS_POLL_MS = 15_000`, `useBoards(refetchInterval)`), `BoardColumn.tsx` (lane heading h3 → h2, axe
  heading-order under the new h1); `shared/layout/panels.tsx` `BoardsPanelBody`; `shared/layout/breadcrumbs.ts` (the
  `/workbench` crumb and the story's `?from=board` trail read "Boards").
- Chat: `features/chat/SessionList.tsx` (rewritten as the panel body; `embedded` prop removed, no caller left),
  new `session-groups.ts` (`SESSION_GROUPS`, `sessionGroup`, `groupSessions`), `hooks.ts`
  (`CHAT_SESSIONS_POLL_MS = 15_000`, `useSessions(refetchInterval)`), `agent.tsx` (the picker trigger h-9 to match),
  `ChatPage.tsx` (`Page layout="bleed"`); `shared/layout/panel-parts.tsx` (`Row aside`); `shared/ui/row-menu.tsx`
  (`RowMenu focusAfterPick: () => HTMLElement | null`).
- Knowledge: `shared/layout/panels.tsx` `KnowledgePanelBody` (+ private `countLine`); `features/library/hooks.ts`
  (`KNOWLEDGE_POLL_MS = 30_000`, `useDocuments(appUuid?, refetchInterval)`), new `source.ts` (`SOURCE_LABEL`),
  `DocumentTable.tsx` (the `library` column set, `LibraryColumns`, `LinkedTo`), `LibraryPage.tsx` (rewritten),
  `DocumentDetailPage.tsx` (crumbs Knowledge › Documents), `SpreadsheetView.tsx` and
  `features/documents/renderers/CsvTable.tsx` (on `DataTable`, plain rows); `features/memory/hooks.ts`
  (`useMemoryTotal`), `MemoryList.tsx` (rewritten: the card grid), `MemoryWorkspace.tsx` (rewritten: `Page`,
  `PageHeader`, the header search, the footnote).
- Shared: `shared/ui/data-table.tsx` (`scrollClassName`), `shared/ui/format.tsx` (`RelativeTime strict`),
  `shared/ui/confirm-dialog.tsx` (gives focus back to its opener), `test/page-guard/allow-list.ts` (the seven 58-11
  entries removed in their migrating commits).
- Probes: new `scripts/probes/phase58-11-sections.mjs`; `phase56-app-page.mjs` deleted.

**Tests and counts.** Web vitest **132 files / 1873 tests** (base 128 / 1829; +4 files, +44 tests); lint 0 errors,
20 warnings (the base count); `tsc` clean; `npm run build`.
- New `features/chat/session-groups.test.ts` (7): the midnight split to the second, the Monday week start, a Monday
  with no This week, a clock ahead, an unparseable time, two other time zones compared as instants, the group order
  and newest-first within a group.
- New `features/chat/chat-panel.test.tsx` (7, fixed clock): New chat first and primary, the groups in order with an
  empty one hidden, the active row (`bg-primary-subtle`, no `bg-primary/NN`), jest-axe; This week on a Thursday; a
  session started from Home's composer shows in the panel at once (the create's invalidation, inside the poll);
  the list's own poll; the groups move at midnight with the list unchanged (review n2); Delete → Cancel returns focus
  to the row's menu button; no sessions.
- New `shared/ui/confirm-dialog.test.tsx` (2): Cancel and Confirm return focus to the opener (fails without the fix,
  checked by stashing it).
- New `features/documents/renderers/CsvTable.test.tsx` (1): DataTable box and scroll box, row count, the numeric
  sort both ways with `aria-sort`, Raw and Table, jest-axe.
- `shared/layout/panels.test.tsx` (+7): Boards rows (link, active, dot only when `attention > 0`, total), the + opens
  the dialog, the empty line (and none while loading), the dots follow the panel's own poll; Knowledge counts,
  Documents active on a document's page, the unfiltered memory request, "None yet" / singular / nothing before the
  count, both counts follow the panel's own poll; jest-axe.
- `features/workbench/workbench.test.tsx` (+3): the PageHeader (one h1, the Boards crumb, the actions, jest-axe),
  `/workbench` opens the first board, Remove board with Cancel and Remove; the framed empty state.
- `features/library/library.test.tsx` (rewritten, 12): the header, the column order, a row's parts (tile, size,
  Source in words, app names, the muted Unknown app chip with the UUID as its tooltip, no raw UUID, the strict date
  form, titles `line-clamp-2`), "<n> applications" before or without the applications list, Sync all and Remove,
  the framed empty state with Add document and the no-match state, upload, row sync, the filters (start at All),
  jest-axe.
- `features/memory/memory.test.tsx` (rewritten list part, 38 in the file): the PageHeader, the description, the
  footnote and the three views; the header search per view; cards open the inspector by click, Enter and a click on a
  flag (the overlay is `pointer-events-none`); the probed grid class and the card's parts (scope badge, strict age,
  text, tags, type, importance); 25 per page and Load more; the six sorts as a Select and the order button; scope and
  type filters and search reach the route at offset 0; the inspector keeps the list's state (B1); the search survives
  a trip to the graph; bulk bar, flags, the recorded 56-05 page; Select all; both empty states; the L-109 parity of the
  panel count with "Showing n of <total>"; the entity filter and Clear entity filter; jest-axe.
- Changed: `chat.test.tsx` (delete and rename through the row menu, Esc `defaultPrevented`), `chat-agent.test.tsx`
  (rows are links), `shell.test.tsx` (Add a board; the m3 rename Esc through the row menu), `panel-parts.test.tsx`
  (`Row aside` beside the link), `breadcrumbs.test.tsx` (Boards), `SpreadsheetView.test.tsx` (DataTable, sticky
  letters and row numbers, plain rows, jest-axe).
- Stub data only (L-129): every memory text, document and app name in tests and the probe is invented (the mockup's
  names); no screenshot is committed.

**Real browser (L-090).** `node scripts/probes/phase58-11-sections.mjs` (vite from `web/`, an in-process mock over
stub lists; no fleet): **no problems**, screenshots in `/tmp/genesis-probes/phase58-11-sections/` (not committed). It
covers the Boards page and panel, the Chat panel's groups and the thread, the Documents table, and the Memory cards
with and without the inspector, at 1024 / 1280 / 1440 / 1920 px, light and dark, Indigo and Ember, panel open and
hidden. It checks that a Tailwind utility resolves (`rounded-xl` = 18 px), and fails on: page sideways scroll; no
inline panel from 1100 px when open, or any panel when hidden; a panel row outside the panel; a clipped cell, a
wrapped visible header, a chip or status badge over two lines, a title of 30 characters or fewer clamped, the
Documents table scrolling at all; a memory card's content outside it, a cut type label, a card under 280 px; the
board's h1, trail or lane count, or the board ending above the window bottom; the chat page narrower than `<main>`;
the chat groups. Sizing from its numbers:
- **Documents** (fixed columns, Document flexible): Source 6.5 rem, Linked to 10 rem (chips 9 rem, one a line),
  Status 8 rem (the "source_missing" badge), Last synced and Updated 6 rem each in the strict form ("14 days ago";
  "about 2 hours ago" needed 8 rem), actions 5.5 rem, Document at least 13 rem, `min-w-[55rem]`. The table box is
  886 px at 1024 (the panel is an overlay there) and 894 px beside the panel at 1280, so it never scrolls and the row
  actions stay in view; titles wrap to two lines.
- **Memory cards**: `repeat(auto-fill, minmax(18rem, 1fr))` — 3 per row beside the panel at 1024 (overlay), 1280 and
  1440, 4 at 1440 without the panel, 5 at 1920; 1 beside the inspector at 1024/1280, 2 at 1440, 3 at 1920. The flags
  moved from the top row to the tag row (beside the scope, type and age they pushed the age out of the card).
- **Boards**: the board area runs from the header to the window bottom at every width.

**Review.** `reviews/58-11-review.md`. Round 1 **SHIP** with m1 (the mockup's Boards empty line describes derived
membership, against ADR-061), m2 (document titles cut at ~15 characters at 1280), m3 (the card's long relative age cut
the type), m4 (the card overlay hid the flags' tooltips), n1–n4, and the focus after Delete → Cancel left unchecked.
All fixed in `18f6b117`, each with a test; the focus fall to `<body>` was a ConfirmDialog fault (a controlled Radix
dialog without a trigger), fixed once in `shared/ui`. Round 2 **SHIP**, with optional r2-n1..n3 (below).

**Before → after: every view, filter and action, with its test (D10).**

| Page | Before | After | Test |
|---|---|---|---|
| Boards panel | Board rows, attention dot, total, + | kept; "Add a board", own 15 s poll, the empty line points at the + | panels.test "Boards panel" ×4 |
| Boards | h1 + app link + Remove board in a hand-made row | the same under `PageHeader` (crumb Boards), `Page layout="bleed"` | workbench.test "58-11: the board sits under a PageHeader" |
| Boards | `/workbench` opens the first board | kept | workbench.test "/workbench with boards opens the first board" |
| Boards | Remove board (confirm) | kept | workbench.test "Remove board asks first" |
| Boards | Kanban: lanes, search, type/epic/label filters, Import stories, card → story page | unchanged | workbench.test "renders 8 lanes", "opens the import dialog", "navigates to the unified Story Workspace" |
| Boards | Empty: "No boards yet" + Add applications | kept, framed `EmptyState` | workbench.test "shows the framed empty state" |
| Chat panel | New chat (+ agent picker) | kept, primary, h-9 | chat-agent.test (picker ×4), chat-panel.test |
| Chat panel | One flat session list | Today · Yesterday · This week · Earlier, empty hidden | session-groups.test, chat-panel.test |
| Chat panel | Rename, Delete (hover icons) | in a row menu; rename Esc `preventDefault`; Delete → Cancel returns focus | chat.test, shell.test "review m3", chat-panel.test |
| Chat panel | List refreshed on create/turn only | + own 15 s poll; a Home composer session shows at once | chat-panel.test |
| Chat | Thread, composer, first-message entry | unchanged; `Page layout="bleed"`, full width | first-message.test (5), chat.test, probe |
| Knowledge panel | Documents, Memory rows | + "<n> documents" / "<n> memories" / "None yet", own 30 s poll | panels.test "Knowledge panel" ×3 |
| Documents | Title "Document Library", search, Sync all, Add document | PageHeader (Knowledge › Documents, the mockup's description) with the same three | library.test "58-11: Knowledge › Documents" |
| Documents | Columns Document · Status · Last synced · Size · Actions | Document (tile, title, size) · Source · Linked to · Status · Last synced · Updated · actions | library.test "the library's columns", "a row: …" |
| Documents | Source / Status filters | kept (labels All · Upload · Google Drive) | library.test "Source and Status are the shared Select" |
| Documents | Row Sync, Remove (confirm), row → document page | kept | library.test "syncs a document", "Sync all and Remove" |
| Documents | Add document: Upload / Google Drive link | kept | library.test "uploads a document" |
| Documents | Empty / no match | framed `EmptyState` (+ Add document when empty) | library.test "an empty library …" |
| Document page | Back, Sync now, views | kept; crumbs Knowledge › Documents; Knowledge panel with Documents active | panels.test "Documents active on a document's page" |
| Memory | h1 + View (Graph/List/Review) in a toolbar | PageHeader (Knowledge › Memory, description); View kept | memory.test "58-11: Knowledge › Memory" |
| Memory | Graph: Find node, As of, Show invalidated, entity → list, Clear entity filter | kept (Find node in the header) | memory.test "As of", "Show invalidated", "clicking a graph entity" |
| Memory | List: a table with six sortable columns | a card grid; sort as a Select + order button | memory.test "pins the probed card grid", "today's six sorts are a Select" |
| Memory | List: search, scope, type, Load more, bulk bar, select all, row → inspector | kept (search in the header) | memory.test "scope and type", "asks for 25", "the bulk bar", "Select all shown" |
| Memory | Review queue, inspector | unchanged | memory.test "shows the review queue", MemoryInspector ×4 |
| Memory | — | the ADR-053 footnote | memory.test "58-11: Knowledge › Memory" |
| CSV / spreadsheet views | raw tables | `DataTable` plain rows; sort, Raw, sheet tabs, paging kept | CsvTable.test, SpreadsheetView.test |

**Decisions and deviations (no ADR deviation).**
1. **The Boards empty line deviates from the spec and mockup copy** (review m1). "Finalize stories in a feature to
   start a board." describes derived membership; under ADR-061 finalizing never creates a board and the + offers any
   tracked application. The line reads "Add an application with + to start its board." **For the user to confirm.**
2. **Memory card grid by the pane, not the viewport** (review interpretation 1): `auto-fill minmax(18rem)` instead of
   the mockup's `xl:grid-cols-3`, because the list is a SplitPane region whose width depends on the panel and the
   inspector; it gives the mockup's 3 per row beside the panel at 1280 and 1440 (numbers above).
3. **No "Add memory"** (the mockup draws one): no memory-create UI exists today and the spec says "today's actions".
4. **Memory reads "None yet" at 0**, as the mockup does (the spec named it for Documents only).
5. **This week = since Monday 00:00 local** (ISO week), after Today and Yesterday; times compared as instants.
6. **The board area is full width** (the 1600 px cap is gone) so the header and the board line up.
7. **"Linked to" is back as names.** Phase 44 (fix 10) removed a column that showed raw UUIDs; the UUID now shows only
   as the Unknown app chip's tooltip. Before the applications list answers (or if it fails) the cell says
   "<n> applications", never "Unknown app".
8. **Counts and polls**: Boards and Chat poll at 15 s like the Runs panel; Knowledge at 30 s (documents and memories
   change slowly). Each count is the same read as its page's unfiltered list (L-109).
9. **The header search follows the view on Memory** (graph nodes, the list's full-text search, none on Review); the
   list's search lives on the page, so it survives a trip to the graph.
10. **Rename and delete moved into a row menu** (spec "row menu"); the ⋯ button shows on hover and keyboard focus.
11. **ConfirmDialog returns focus to its opener** (shared, every caller; the reviewer checked all of them): a
    controlled Radix dialog without a `Dialog.Trigger` dropped focus to `<body>` after Cancel or Confirm.
12. **Lane headings are h2** (were h3 straight under the new h1; axe heading-order).
13. **Breadcrumb label Workbench → Boards** (D13: labels only; routes unchanged).
14. **Source filter labels** Upload / Google Drive (the column's words, one `SOURCE_LABEL`); both filters start at
    "All".

**Probes that read a removed shell or header element (spec §4).** Deleted: `scripts/probes/phase56-app-page.mjs`
(`data-probe=app-header`). Still in the tree and broken, for 58-09 to retire or repoint:
- `phase56-home-nav.mjs` — waits for `aside[aria-label='At a glance'] [data-kpi]` (moved to the Runs page in 58-07)
  and writes `genesis.nav-collapsed` (gone since 58-04).
- `phase56-memory.mjs` — waits for and clicks `table[aria-label=Memories]` rows (the List view is cards since 58-11;
  `phase58-11-sections.mjs` covers the cards).
- `phase56-tints.mjs` — its table lists the removed Sidebar NavRow / Workbench / board sub-tab classes.

**Guard allow-list after 58-11:** only 58-08's two entries (`CopilotSection.tsx` table, `StorageSection.tsx` colour).

**Lesson candidates.**
- *A controlled Radix dialog with no `Dialog.Trigger` drops focus to `<body>` on close*: its default
  `onCloseAutoFocus` focuses the (absent) trigger. Remember the opener at open and restore it; and open a confirm from
  a menu only after the menu has handed focus back to its trigger, or the dialog records the unmounting menu item.
  jsdom showed it, and a stash of the fix made the test fail.
- *A probe that passes is not a screen that reads well* (L-090 Phase 51 corollary, again): the first clean run had
  titles cut at 15 characters and a cut type label; only the screenshots showed it. Turn each such finding into a
  probe rule (short titles clamped, a cut label) so the next run fails on it.
- *Grid columns inside a resizable pane must follow the pane*: a viewport breakpoint (`xl:grid-cols-3`) squeezes the
  cards beside an inspector; `auto-fill minmax()` follows the container.
- *A relative date's long form ("about 2 hours ago") costs a column a third of its width*: use the strict form in
  tight cells.

**Code-map changes (for genesis-docs).** `shared/layout/panels.tsx`: the Boards, Chat (→ `features/chat/SessionList`)
and Knowledge bodies are final; `panel-parts.tsx` `Row aside`. `features/chat/session-groups.ts` (`SESSION_GROUPS`,
`sessionGroup`, `groupSessions`), `CHAT_SESSIONS_POLL_MS`; `features/workbench` `BOARDS_POLL_MS`, WorkbenchPage on
`Page bleed`; `features/library/source.ts` (`SOURCE_LABEL`), `KNOWLEDGE_POLL_MS`, `DocumentTable library`
(`LibraryColumns`, `LinkedTo`); `features/memory` `useMemoryTotal`, `MemoryList` = the card grid, `MemoryWorkspace` on
`Page bleed`; `shared/ui` `DataTable scrollClassName`, `RelativeTime strict`, `RowMenu focusAfterPick` (returns the
element), `ConfirmDialog` focus return; probe `scripts/probes/phase58-11-sections.mjs`; `phase56-app-page.mjs` removed.

**For 58-08 / 58-09.**
- *58-08 (Settings):* the guard allow-list holds only your two entries. `ConfirmDialog` now returns focus to its opener;
  StorageSection's hand-made scrim can move onto it. `RowMenu.focusAfterPick` returns an element while
  `MenuButton.focusAfterPick` returns nothing (review r2-n3): align them if you touch `MenuButton`.
- *58-09 (review and acceptance):* check 58-11 from base `6e32fe82`. On the fleet with real data: the Boards dots
  after a design run fails (≤ 15 s); a Home composer question showing in the Chat panel at once; the Documents
  "Linked to" names for every tracked app and an untracked app's link; the Memory cards with real texts (redact any
  screenshot, L-129); the Delete → Cancel focus in a real browser (and Safari, where a mouse click does not focus a
  button, so focus still falls to `<body>`, review "not checked"); confirm decision 1's copy with the user. Retire or
  repoint the three stale Phase 56 probes listed above. Optional review nits: r2-n1 record the ConfirmDialog opener
  in `onOpenAutoFocus` instead of during render; r2-n2 move the "open the confirm after the menu's close step" pattern
  into `RowMenu` if a second menu → confirm path needs it (AppPanel's Untrack still drops focus on Cancel). Backlog:
  the lane background `bg-surface-2/60` in `BoardColumn.tsx` generates no CSS (L-123; unchanged here, a visible
  change if fixed); the Documents description wraps one word onto a second line at `max-w-2xl` (shared PageHeader).

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-041", "ADR-053", "ADR-093"]
lessons  = ["L-069", "L-089", "L-090", "L-094", "L-109", "L-123", "L-129"]
code     = ["genesis/web/src/features/workbench/WorkbenchPage.tsx", "genesis/web/src/features/chat/ChatPage.tsx", "genesis/web/src/features/chat/SessionList.tsx", "genesis/web/src/features/library/LibraryPage.tsx", "genesis/web/src/features/library/DocumentTable.tsx", "genesis/web/src/features/memory/MemoryWorkspace.tsx"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:dev-mockups/b-rail-and-panel.html"]
upstream = ["58-02", "58-03", "58-04", "58-07"]
```
