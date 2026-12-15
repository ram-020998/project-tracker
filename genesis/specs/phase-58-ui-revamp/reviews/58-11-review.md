# Review 58-11 — base 6e32fe82, head 217dbc5f (genesis-review, 2026-12-15)

What this change does: the Boards, Chat and Knowledge panels get their real bodies (board rows with the attention dot
and total; New chat plus sessions in Today / Yesterday / This week / Earlier with a row menu; Documents and Memory
counts), each with its own poll. The Boards, Chat, Documents, Document detail and Memory pages move onto `Page` /
`PageHeader`. The Documents table gains the library column set with "Linked to" app names, and the Memory List view
becomes a card grid with a sort Select. Web only: no backend, no migration.

Commits reviewed (all exist): 01a23a93, 6c3955c6, 57625a65, b973904c, 217dbc5f.

## Gates (run by the reviewer at 217dbc5f)

- `npm run lint`: 0 errors, 20 warnings (the base count).
- `npm run typecheck`: clean.
- `npx vitest run`: 131 files, 1867 tests passed.
- Stale bundle: `npx vite build --outDir /tmp/58-11-static` then `diff -rq /tmp/58-11-static web/static` gave
  IDENTICAL. `git status` stays clean.
- Probe: `cd web && node ../scripts/probes/phase58-11-sections.mjs --out /tmp/genesis-review-58-11-probe` printed
  "no problems". I looked at `documents-1280-indigo-light-panel.png` and `memory-1280-indigo-light-panel.png`; see m2
  and m3.

## Checklist

`genesis-ctx check --since 6e32fe82 --repo genesis` listed 129 files. Only 40 of them are outside `web/static`, all
under `web/src` and `scripts/probes`. The check maps the touched folders to the chat, documents, memory,
stories-workbench, browser-testing, security and release-ci areas, so it lists backend ADRs as well.

- [N/A] ADR-001, 002, 004, 010, 011, 019, 020, 021, 029, 030, 032, 033, 034, 035, 037, 040, 042, 045, 046, 047, 050, 051,
  052, 054, 056–060, 062–065, 068–070, 072–076, 078–089, 091, 092, 094: these govern the engine, agents, ACP, DB,
  workflows, the Hub or the release. The diff changes no backend, workflow, DB, agent or release file (`git diff --stat`
  covers only `web/src`, `scripts/probes` and `web/static`).
- [OK] ADR-003 / 008 / 013 / 026: the app stays a local SPA with no new network surface. The probe serves its stub
  /api in-process on localhost (`phase58-11-sections.mjs` header).
- [OK] ADR-007: no role gating is added.
- [OK] ADR-027 / 055 / ADR-097 draft (tokens, page parts): only token classes are added. A grep of the diff's `+` lines
  for `bg-*/NN`, raw palette colours, hex values and `asChild` finds nothing. The pages use `Page`, `PageHeader`,
  `EmptyState framed`, `DataTable`, `Row`, `PanelLabel` and `RowMenu`.
- [OK] ADR-028 / L-010: no `fetch` or `/api` appears in a component. The new reads go through hooks: `useMemoryTotal`
  calls `memoryApi.list`; `useDocuments`, `useSessions` and `useBoards` gain only a `refetchInterval` argument.
- [OK] ADR-031 (chat read-only): the Chat changes are presentation only. Rename and delete are the existing session
  calls, now behind `RowMenu`. No new chat tool or mutation path. `hooks.ts` says stage chats are excluded by the
  server (`HIDDEN_CHAT_MODES`, `genesis/chat/store.py` `list(exclude_modes=…)`).
- [OK] ADR-041: Documents stays one global list. "Linked to" only displays `linked_apps` through the applications list
  (`DocumentTable.tsx` `LinkedTo`). Nothing writes links.
- [OK] ADR-043: N/A in practice, Lavish is untouched.
- [OK] ADR-049 / D13: the crumb label changes from Workbench to Boards (`breadcrumbs.ts:73,131`); routes are unchanged.
- [OK] ADR-053: the footnote "Personal memories stay on this machine and are never shared (ADR-053)."
  (`MemoryWorkspace.tsx` `PERSONAL_MEMORY_NOTE`), tested in memory.test "58-11: Knowledge › Memory …". No sharing path
  changes.
- [OK] ADR-061 (explicit membership): the panel "+" opens today's `AddApplicationsDialog` (`panels.tsx`
  `BoardsPanelBody`). Nothing derives a board. Remove board is tested with confirm and cancel (workbench.test "Remove
  board asks first …"). The empty-line copy is a separate issue, see m1.
- [OK] ADR-071: the story crumb `?from=board` reads Boards › Board (breadcrumbs.test).
- [OK] ADR-077: N/A to code; I used one-call `genesis-ctx` retrieval only.
- [OK] ADR-090: Run Detail is untouched.
- [OK] ADR-093: no native `<select>`, date/time `<input>` or `window.confirm`. Sort and filters use the shared `Select`;
  the As-of field uses `DatePicker`. The native checkboxes were already there and are not banned. Lint is green.
- [OK] L-001 / 007 / 016 / 017 / 018 / 024 / 041 / 042 / 044–047 / 058 / 073 / 086: N/A, no ACP, transcript, SSE or
  credits code.
- [OK] L-011: no contract types change. Fixtures use the real `ChatSession` / `DocumentRow` / `BoardSummary` shapes.
- [OK] L-014: jest-axe is used through the existing global matcher (chat-panel, workbench, panels and panel-parts
  tests).
- [OK] L-015: no new dependency. `formatDistanceToNowStrict` comes from the installed date-fns.
- [N/A] L-025 / 027 / 030 / 051 / 056 / 057: no release in this sub-spec. The bundle commit 217dbc5f touches
  `web/static` only.
- [N/A] L-034, L-039, L-040, L-043, L-048, L-054, L-055, L-061, L-068, L-072, L-074 (copy only, m1), L-081, L-083,
  L-085, L-087, L-088: none of these areas change.
- [OK] L-069: no `Button asChild` added. `RowMenu` keeps Radix's own `Trigger asChild` on a native button.
- [OK] L-089: the bundle is its own commit after the code. `git show --stat 217dbc5f` shows 89 files, all under
  `web/static/`. My out-of-tree build is identical.
- [OK] L-090: the probe measures 1024 / 1280 / 1440 / 1920, light and dark, panel open and hidden, and Indigo and
  Ember. Widths are pinned by class tests (memory.test "pins the probed card grid …"). The probe passes, but it does
  not catch the truncation in m2 and m3.
- [OK] L-094: I checked every caller of a changed signature. `useBoards()` (ApplicationsPage),
  `useDocuments(appUuid)` (BusinessArtifactsTab, AddDocumentDialog) and `useSessions` keep their defaults. The removed
  `SessionList embedded` prop has no caller left (grep). `Row aside`, `RowMenu focusAfterPick`,
  `DataTable scrollClassName` and `RelativeTime strict` are optional and additive.
- [OK] L-109: the Memory count reads the `total` of the same unfiltered `GET /memory` (memory.test "L-109: the
  Knowledge panel's count …"). The Documents count is the length of the same `qk.documents.list(undefined)` the page
  reads. Source labels come from one `SOURCE_LABEL` for the column and the filter.
- [OK] L-123: the active rows use `bg-primary-subtle` (chat-panel test asserts no `bg-primary/NN`).
- [OK] L-129: stub data only. The probe uses invented names (its header says so). Test fixtures are invented. No
  screenshots are committed.
- [OK] Spec §1–§3 / D10 "every view, filter and action kept, each with a test":
  - Boards: Kanban, Import stories, Remove board, the app link, and first-board-on-`/workbench` (workbench.test).
  - Chat: New chat and the agent picker (chat-agent.test), Rename with Esc `preventDefault` (chat.test and
    shell.test), Delete with confirm (chat.test), day groups across midnight and Monday on a fixed clock
    (session-groups.test), and the poll (chat-panel.test).
  - Documents: search, Source and Status filters, Sync all, row Sync, Remove with confirm, Add document / upload, the
    empty state and no-match (library.test).
  - Memory: Graph / List / Review views, header search per view, As of, Show invalidated, entity filter and clear,
    scope and type filters, six sorts and the order flip, Load more, the bulk bar, Select all, the inspector, and the
    empty states (memory.test).
- [OK] A session started from Home's composer shows in the Chat panel at once: chat-panel.test "a session started
  from Home's composer …" asserts the row `/chat/c-new-1` with `aria-current` within 2 s, well inside the 15 s poll,
  through the create's invalidation.

### The seven listed interpretations

1. The `auto-fill minmax(18rem)` grid instead of `xl:grid-cols-3`: accepted. The probe and the 1280 screenshot show
   3 per row beside the panel. Record it as a decision.
2. No "Add memory" button: accepted; the spec says "today's actions".
3. "None yet" at 0: accepted (panels.test "zero reads None yet …").
4. "This week" counts from Monday 00:00 local: accepted (session-groups.test covers the Monday boundary).
5. The Source filter reads Upload / Google Drive: accepted, but see n1 ("all" is still lower case).
6. The board is full width: accepted.
7. "Linked to" is back as names: accepted. Raw UUIDs never show (library.test asserts `queryByText("app-claims")` is
   null). An unknown UUID shows only in a tooltip.

## Findings

### Blockers
None.

### Majors
None.

### Minors

- m1 **The Boards panel's empty line says finalizing stories starts a board** (`shared/layout/panels.tsx`,
  `BoardsPanelBody`: "Finalize stories in a feature to start a board.").
  - What: the line is shown when there are no boards.
  - Problem: under ADR-061 (and L-074) finalizing stories never creates a board, and `AddApplicationsDialog` offers
    every tracked application whether or not it has finalized stories (its empty text: "Every tracked application
    already has a board."). A user who finalizes stories and comes back still sees no board and the same line. The
    Boards page's own empty state says the opposite: "Add an application to create its Kanban board …". The spec and
    mockup set this copy, so this is a spec text fault the dev followed faithfully.
  - Fix: one string, e.g. "Add an application with + to start its board.", plus the panels.test assertion. Or confirm
    the wording with the spec author.
  - If skipped: the copy describes auto-derived membership, which ADR-061 rejected.

- m2 **Document titles truncate to about 15 characters at 1280 with the panel open** (`DocumentTable.tsx`, library
  branch: Document is the only flexible column, at least 12 rem, title `truncate`).
  - What: the screenshot `documents-1280-indigo-light-panel.png` shows "Case intake BRD …", "Vendor scoring r…",
    "Contract renewa…" and "Procurement pol…".
  - Problem: the title is the row's identity, and two documents with the same prefix (e.g. "Case intake BRD v3" and
    "Case intake BRD v4") are indistinguishable without hovering. Meanwhile "Linked to" stacks chips and makes rows
    taller anyway. The probe passes because a truncated title is not a "clipped cell" by its rule.
  - Fix: let the title wrap to two lines (`line-clamp-2 break-words` instead of `truncate` in `title(d, …)` for the
    library branch); the row is already tall when chips stack. Add a probe check that the Document column shows at
    least about 24 characters, or that titles are not ellipsized at 1280 with the panel open.
  - If skipped: the main column reads poorly at the most common laptop width.

- m3 **The memory card's age uses the long relative form and truncates the type** (`MemoryList.tsx` `MemoryCard`:
  `<RelativeTime value={when} />` without `strict`).
  - What: in `memory-1280-indigo-light-panel.png` the first card reads "Shared · Seman… · about 2 hours ago".
  - Problem: "about 2 hours ago" pushes the type to "Seman…". This is the same problem `strict` was added for in the
    Documents table.
  - Fix: `<RelativeTime value={when} strict />` ("2 hours ago").
  - If skipped: recent memories, the ones most often looked at, lose their type label.

- m4 **The card's overlay button hides the flag and age tooltips** (`MemoryList.tsx` `MemoryCard`: a
  `<button className="absolute inset-0 …">` over the card; only the checkbox is lifted with `relative z-10`).
  - What: the icon-only flags (Pinned, Protected, Verified, User-written), the age's Created / Updated title, the text
    title and the importance title sit under a positioned full-card button.
  - Problem: hovering the pin icon shows no "Pinned" tooltip, so a sighted user cannot tell the four icon badges
    apart. 56-08 made them icon-only on the promise that each is "named … in its tooltip" (the `Flags` docstring).
  - Fix: add `pointer-events-none` to the overlay button. Clicks then land on the card content, and the `article`'s
    `onClick` already opens the inspector. The button stays the keyboard and screen-reader control, and its focus ring
    still draws.
  - If skipped: the flags lose their only visual label.

### Nits

- n1 The Source filter's first option still reads lower-case "all" beside "Upload" / "Google Drive"
  (`LibraryPage.tsx`: `s === "all" ? "all" : …`). The Status options are raw status words, so this may be
  intentional. "All" would match the new casing.
- n2 Chat day groups are computed with `new Date()` at render (`SessionList.tsx`). The 15 s poll does not re-render
  when the data is unchanged (structural sharing), so a panel left open past midnight keeps yesterday's chats under
  "Today" until something else re-renders. A re-render at midnight (or `now` from a minute ticker) would fix it, if
  wanted.
- n3 `library.test` "a row: …" captures `chips` once and then runs `waitFor(() => expect(chips.length).toBe(2))` on
  that fixed array. The `waitFor` can never turn green late, so it only passes because the applications list has
  already loaded. Compute `row.querySelectorAll("[data-app-chip]")` inside the callback.
- n4 A memory card announces its text three times: the `article` `aria-label`, "Open: …" and "Select: …", besides the
  visible paragraph. `aria-pressed` on an "Open" button is also an odd role for "this memory is in the inspector".
  Dropping the `article` `aria-label` would cut one repetition.

## Not checked

- Keyboard focus after "Delete" from the Chat row menu. `focusAfterPick` calls `preventDefault()` on every pick, so
  focus is not returned to the trigger. With the ConfirmDialog opening, where focus lands after Cancel needs a real
  browser; jsdom does not model Radix focus return reliably.
- The live look on the fleet (main and userb) with real stores. Only the stub probe and two screenshots were viewed.
- Dark-theme and Ember screenshots were generated by my probe run but not opened one by one; the probe's geometry
  checks passed for them.

## Verdict: SHIP

There are no blockers or majors, every gate is green and the bundle is fresh. m1–m4 are small, one- or two-line
fixes; I recommend folding them into the next 58-x commit (m2–m4 are visible on the probe's 1280 px screenshots).

---

# Round 2 — delta 217dbc5f..4bc95f83 (genesis-review, 2026-12-15)

Commits reviewed (both exist): 18f6b117 (fixes, 13 files under `web/src` and `scripts/probes`), 4bc95f83 (bundle).
`git show --name-only --format= 4bc95f83 | grep -vc '^web/static/'` gives 0, so the bundle commit is `web/static`
only (88 files, L-089). `genesis-ctx check --since 217dbc5f --repo genesis` maps the delta to the chat, documents,
memory, web-shell and browser-testing areas. It touches no backend, DB, workflow or release file.

## Gates (run by the reviewer at 4bc95f83)

- `npm run lint`: 0 errors, 20 warnings (unchanged).
- `npm run typecheck`: clean.
- `npx vitest run`: 132 files, 1873 tests passed.
- Stale bundle: `npx vite build --outDir /tmp/58-11r2-static` then `diff -rq /tmp/58-11r2-static web/static`
  gave IDENTICAL. `git status --short` is empty.
- Probe: `cd web && node ../scripts/probes/phase58-11-sections.mjs --out /tmp/genesis-review-58-11-r2` printed
  "no problems". I opened `documents-1280-indigo-light-panel.png` and `memory-1280-indigo-light-panel.png`.

## Round-1 findings

- m1 **fixed.** `panels.tsx` `BoardsPanelBody` now reads "Add an application with + to start its board." panels.test
  asserts the new line and the absence of "Finalize stories". The docstring records why the copy differs from the
  mockup. The dev will tell the user about this spec-copy deviation, which is the right owner for it.
- m2 **fixed.** The library title is `line-clamp-2 break-words` with `data-doc-title` (`DocumentTable.tsx`). The
  Document floor is 13 rem, Linked to is 10 rem, and chips are 9 rem. The total stays inside the documented 880 px.
  library.test pins the class and the missing `truncate`. The probe now flags a clamped title of 30 characters or fewer.
  In the round-2 1280 screenshot, every title reads in full or on two lines ("Contract renewal process.pdf",
  "Procurement policy 2026 — approval…").
- m3 **fixed.** The card age is `RelativeTime strict`. memory.test asserts "2 hours ago" and no "about" or "less than".
  The probe gained `typeCut`. In the screenshot the first card reads "Shared · Semantic · 2 hours ago".
- m4 **fixed.** The overlay button is `pointer-events-none`. The `article`'s `onClick` opens the card and skips the
  checkbox (`e.target instanceof HTMLInputElement`). Enter on the button still bubbles a click to the article, and the
  existing "a card opens by keyboard" test still passes. The new memory.test clicks the Pinned flag and gets the
  inspector. The card holds no other interactive element (tags, flags and the importance bar are spans), so moving
  pointer events to the card exposes no new click target.
- n1 **fixed.** Both filters start at "All"; library.test asserts it.
- n2 **fixed.** `SessionList` keeps `now` in state and refreshes it every `GROUP_CLOCK_MS` (60 s); the interval is
  cleared on unmount. chat-panel.test crosses midnight with fake timers and an unchanged list; `afterEach` calls
  `vi.useRealTimers()` (chat-panel.test:55).
- n3 **fixed.** The query now runs inside the `waitFor` callback.
- n4 **fixed.** The article has no `aria-label`. The Open button uses `aria-current` when selected, and memory.test
  asserts it is absent on another card. Tests now find a card by its `<p>` text (`cardOf`).

## The focus fix (round-1 "Not checked")

`ConfirmDialog` records `document.activeElement` (not `<body>`) on the render where `open` turns true. Its
`onCloseAutoFocus` focuses that element and calls `preventDefault()` if the element is still connected. Otherwise
Radix's default runs, which is the old behaviour. Radix's `composeEventHandlers` skips the Dialog's own
trigger-focus handler once the event is prevented. The check covers both caller styles:

- Always mounted and toggled by `open`: the `onCloseAutoFocus` on close does the work.
- Conditionally mounted (`AgentsTab` `{deleting && <ConfirmDialog open …/>}`): the first render sees `open` with
  `wasOpen` false and records the opener. The FocusScope unmount fires the same handler.

I checked every ConfirmDialog caller for a regression: McpTab, CliTab, MemoryInspector ×2, SessionList, AgentsTab,
SkillsTab, useScheduleActions ×2, StoryWorkspacePage, AppSectionViews and AppPanel, plus the dev mockup.

- No caller moves focus itself after a confirm or cancel, so the new return steals nothing. A grep for `.focus(`
  near these callers finds none.
- Where confirming removes the opener (delete a row, Untrack then navigate Home), `isConnected` is false and the old
  default applies.
- Where the opener survives (MemoryInspector re-scope, schedule reset, Re-run design), focus now returns to it. That
  is the intended improvement.
- A confirm opened from a menu item (AppPanel's ⋯ → Untrack) records the menu item. The item unmounts, so that path
  behaves exactly as before (see r2-n2).

The confirm-dialog.test harness covers Cancel and Confirm. The dev reports it fails without the fix; I did not
repeat the stash. chat-panel.test "Delete … then Cancel returns focus to the row's menu button" covers the SessionList
path.

`RowMenu.focusAfterPick` now returns the element to focus, or null to keep Radix's return to the trigger. Its only
caller is SessionList; HomeComposer uses `MenuButton`, which is unchanged. One behaviour change: before, a Rename pick
always prevented Radix's focus return, even when `field.current` was not mounted yet. Now, in that case, Radix
focuses the trigger. The existing rename-focus tests in chat.test and shell.test still pass, so the field is mounted
by then.

## Checklist (delta only)

- [OK] ADR-027 / 055 / L-123: no new colour classes. `pointer-events-none`, `line-clamp-2`, `break-words` and the rem
  widths are layout only.
- [OK] ADR-028 / L-010: no fetch or `/api` added.
- [OK] ADR-031: chat stays presentation-only. Delete still goes through the existing `useDeleteSession` behind the
  confirm.
- [OK] ADR-061 / L-074: m1, see above.
- [OK] ADR-093: no native controls; the shared ConfirmDialog stays the only confirm.
- [OK] L-089: the bundle is its own commit; the out-of-tree build is IDENTICAL.
- [OK] L-090: the probe gained two geometry checks (short clamped titles, a cut type label) and passes at every
  probed width, theme and panel state.
- [OK] L-094: callers of the changed `focusAfterPick` signature (one) and of ConfirmDialog (all, listed above) were
  checked.
- [OK] L-129: stub data only; nothing new committed beyond code and tests.
- [N/A] Every other ADR and lesson from round 1: the delta touches no further area.

## Findings

### Blockers
None.

### Majors
None.

### Minors
None.

### Nits

- r2-n1 `ConfirmDialog` reads and writes refs during render (`returnTo`, `wasOpen`). This works, including under
  StrictMode's double render, because the second pass sees `wasOpen` true. React's guidance still advises against
  render-time ref access, and a stricter react-hooks rule would flag it. Radix's FocusScope dispatches
  `onOpenAutoFocus` before it moves focus into the content, so `document.activeElement` is still the opener inside
  that handler. Recording `returnTo` there would drop `wasOpen` and the render-time read. Optional.
- r2-n2 The shared fix restores focus only when the opener keeps focus until the dialog opens. A confirm opened from a
  Radix menu pick records the unmounting menu item, so it still drops to `<body>`. SessionList works around this by
  deferring the open to the menu's close step; AppPanel's Untrack does not, but navigates away on confirm and only
  Cancel is affected. This is no regression. If more menu → confirm paths appear, move the deferral into `RowMenu`
  (for example an item flag that runs `onSelect` after the close-focus step) rather than repeating it per caller.
- r2-n3 `RowMenu.focusAfterPick` now returns `HTMLElement | null`, while `MenuButton.focusAfterPick` keeps
  `() => void`. One prop name now has two contracts in one file, and the old "As `MenuButton`'s" note was removed.
  Align them when MenuButton next changes.

## Not checked

- Safari: clicking a `<button>` does not focus it there, so `activeElement` at open is `<body>`, `returnTo` is null,
  and Radix's default (body) applies. The fix therefore helps keyboard users in every browser and mouse users in
  Chromium and Firefox. The probe runs Chromium only.
- A real-browser run of the menu → Delete → Cancel focus path. jsdom passes, but Radix focus timing in a browser was
  not driven.
- The dark-theme and Ember screenshots were not opened one by one; the probe's checks passed for them.
- The live fleet (main, userb), as in round 1.

## Verdict: SHIP

m1–m4 and n1–n4 are fixed, each with a test that pins the fix. The ConfirmDialog focus fix is correct for both
always-mounted and conditionally mounted callers, and falls back to the old behaviour whenever the opener is gone.
I found no regression across its callers. Gates are green and the bundle is fresh. r2-n1 to r2-n3 are optional.
