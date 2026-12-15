# 58-11 — Section pages: Boards, Chat and Knowledge (Documents, Memory)

> **Status:** SPEC-DRAFTED 2026-12-03. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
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

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-041", "ADR-053", "ADR-093"]
lessons  = ["L-069", "L-089", "L-090", "L-094", "L-109", "L-123", "L-129"]
code     = ["genesis/web/src/features/workbench/WorkbenchPage.tsx", "genesis/web/src/features/chat/ChatPage.tsx", "genesis/web/src/features/chat/SessionList.tsx", "genesis/web/src/features/library/LibraryPage.tsx", "genesis/web/src/features/library/DocumentTable.tsx", "genesis/web/src/features/memory/MemoryWorkspace.tsx"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:dev-mockups/b-rail-and-panel.html"]
upstream = ["58-02", "58-03", "58-04", "58-07"]
```
