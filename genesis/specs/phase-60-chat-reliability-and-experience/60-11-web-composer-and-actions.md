# 60-11 — Web: composer, message actions, sessions, the turn-limit setting and notifications

> **Status:** **BUILT 2026-12-30** (genesis `5016df06`..`f613051e`, local; base `a887aa3d`; review SHIP at round 2,
> confirmed at round 3; As built below). SPEC-DRAFTED 2026-12-26. Repo: genesis (`web/src/features/chat/`, `web/src/features/settings/`,
> `web/src/features/notifications/`, the stage chat and Resolve hosts). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-10 (S9). Visual reference: the
> approved 60-03 mockup, revision 1 (2026-12-27): the Steer | Queue SegmentedControl by the send button (send icon
> `corner-down-right` / `list-plus`), the quote card above the bubble (`text-quote`), and its other choices in 60-03's
> As built. Implements D4 items 9–13, 15, 16 and D10 (1)–(6), (9).
> **Read first: 60-08's As built "For 60-11"** (genesis `1cd7e70e`..`e6923f6d`):
> - Gate every action on `session.actions` (now with `title`); show `409 not_in_mode` and `409 turn_running` plainly.
> - Rewind returns `{text, quote}` for the composer; Edit's body is `{text}` (the quote comes from the original row;
>   images are not re-sent, so the editor says so); a version switch answers `{message}`.
> - **Fork is offered on replies only** (a fork at your own message, or inside an unanswered exchange, answers `404
>   message_not_found`); this replaces "Fork from here on any message" in §6.
> - Search answers `[{session_id, seq, title, snippet, ts}]` (a title hit points at the session's newest visible
>   seq); a quote of a message outside the session answers 404 and an excerpt over 500 characters 422 (cap it in the
>   composer); `@` files from `GET …/files`; pins by `PATCH {pinned}` with a list-item type added to
>   `web/src/types/chat.ts`.
> - The bell gets a tile for `source: "chat"` (`turn_done`, `turn_failed`); today they fall through `kindOf`'s default.
> - The quote prompt line reads "Quoting you, <time>:" for the agent's words and "Quoting me, <time>:" for the
>   person's (60-08 §5 as built); the quote card on screen still shows the author by name.
> **Read first: 60-09's As built "For 60-11"** (genesis `22aa31c7`..`661c5feb`):
> - Actions go through `chatLive()`: `send`, `stop(sid, force)`, `reread`, `showError`. Call `reread(sid)` after every
>   rewind, edit, regenerate, version switch or fork. Add continue, queue and Force stop on `chatWireApi` the same way,
>   showing errors with `showError`.
> - `useLiveTurn` gives `busy`, `running`, `stopping` (the server's `stop_state`), `steers`, `unread`, `draft`; the
>   queue is `SessionView.queue` (from `queue.changed` and the snapshot; nothing renders it yet).
> - A queued message's text stays on screen until its user row is read; make `settling` a list keyed by `turn_id` so
>   two turns ending within one round trip don't blink the first (review n7).
> - Wire `chatLive().ackNotification` to the gate and terminal cards (review n2: nothing acks today, so
>   `?unconsumed=true` returns every row each time).
> - Review n8: seed the announcer's seen errors with the keys present at mount, so an undismissed error is not
>   announced again on return.
> - Alt+↑/↓ steps turns only while focus is in the transcript (60-09: Option+↑ moves the caret in a text box on macOS);
>   ↑ recall in the composer is unaffected.
> **Read first: 60-10's As built "For 60-11"** (genesis through `a887aa3d`): pass `onChangeLimit` into `EndActions` (the
> limit card shows "Change turn time limit" only when it is given); add the §2 copy menu to `TurnFooter` (it has none
> yet); `Composer.tsx` is untouched and the `WorkingStrip` already sits above it in `ChatThread` and `ResolveTab`; any
> composer-side Continue goes through `render/continue.ts` (`useContinuing`), the same guard the end cards use.

## 1. Quote (D4 item 9, 60-04 §4.5)

- A **Quote** action on every message (whole message) and a small selection toolbar (Quote, Copy) when text inside
  a reply or user message is selected. Quote adds one staged quote chip above the composer (one per session; a new
  quote replaces it; ✕ removes it), sent as `quote` with the next send, queue item or edit.
- The sent user bubble shows a **quote card** (who, when, the excerpt); clicking it scrolls to the source and
  highlights it briefly (reduced motion: no animation). A source that is hidden by a rewind shows "no longer in this
  chat".

## 2. Copy (D4 item 10)

A copy menu in the reply footer: Copy as Markdown (the stored text), Copy as rich text (HTML + plain text on the
clipboard), Copy link to this message (`?m=<seq>` opens and highlights it). Code blocks and tables keep their own copy
(60-10). A refused clipboard write shows an inline error, not a silent no-op.

## 3. While a turn runs (D4 item 12, D10 (5))

- The composer stays usable during a turn. Its send button is a split button: **Steer** (today's steer, default) or
  **Queue for next turn**; the choice is remembered per session (localStorage).
- **Queue cards** above the composer: text preview, edit in place, drag to reorder (`@dnd-kit`, already a
  dependency), remove; they reflect `queue.changed`. After a limit, error or interrupted card they show "Waiting —
  press Continue or send to resume" (60-05 §6).
- **Stop → Force stop:** Stop calls `cancel`; while `stop_state` is `soft_pending` for 10 s the button becomes
  **Force stop** (with a short ConfirmDialog: "Force stop ends this chat's Kiro process. The reply so far is kept.",
  ADR-093); `killing` shows a disabled spinner.

## 4. Composer additions (D4 item 13, D10 (4), (9))

- **Attachments:** drag-and-drop and paste of images on the composer (today's image rules and limits,
  `features/chat/images.ts`), with a drop overlay; non-image files are refused with a message (chat accepts images
  only today).
- **`@` mentions:** typing `@` opens a list from `GET …/files` filtered as you type; picking inserts `@<path>`.
- **↑ recall:** ↑ in an empty composer recalls the last prompt sent in this session (then earlier ones); ↓ goes back.

## 5. Turn limit (D2, D10 (1))

- **Settings → General → Kiro:** "Chat turn limit" (`Select`: 30 min, 1 h, 2 h, 4 h (default), 8 h, 12 h, 24 h) and
  "Copilot permission wait" (read-only text of the derived value), via `GET/PUT /config/chat`.
- **The chat's ⋯ menu** (Chat page header and stage chat toolbar; not Resolve, which follows the global limit):
  "Turn time limit ▸" with "Follow Settings (4 h)" and the same presets, via `…/turn-limit`.
- The limit card's **Change turn time limit** opens the same choices in a popover, with a link to Settings.

## 6. Reruns and sessions (D4 items 11, 15; D8, D9, D10 (2), (3))

Shown only when `session.actions` allows them (never derived in the web, 60-04 §2.2):

- **Edit** on a user message (Chat page): inline editor, Save and resend / Cancel; a ConfirmDialog says later messages
  will be hidden.
- **Regenerate** on the last reply; **version arrows** ("2 / 3") on a reply with versions.
- **Rewind to here** on a user message (ConfirmDialog with the count hidden); the message's text and quote return to
  the composer (60-08 §6).
- **Fork from here** on a reply (60-08: not on your own messages) → opens the new session.
- **Session list** (Chat page): search box (debounced `GET /chat/search`, hits open the session at the message),
  pin/unpin, rename inline (double-click or ✎; today's PATCH), auto-titles shown like any title, and the approved
  mockup's row marks: running, unread, stopped at its limit.

## 7. Notifications (D4 item 16, D10 (6))

The bell lists `source: "chat"` entries with their link (60-08 §9), and the rail's Chat item shows a dot while one is
unread (approved mockup); when one arrives while the user is on another page
or the tab is hidden and becomes visible, a toast (`sonner`, already a dependency) says "Chat finished: <title>" or
"Chat stopped: <reason>" with Open. No OS notifications, no sounds.

## 8. Per surface (D8–D10)

- **Chat page:** everything above.
- **Stage chats:** quote, copy, steer, queue, Stop/Force stop, Continue, attachments, `@`, ↑, the turn-limit menu;
  no edit, regenerate, rewind, fork, pins or search; the stage page's own actions (Preview, Save milestone, Export,
  CR banner) unchanged.
- **Resolve:** as stage chats, without the turn-limit menu; proposal cards and Confirm/Dismiss unchanged.

## 9. Tests and gates

- Quote from a selection and from a whole message; the quote card jump; a hidden source.
- Queue: add, edit, reorder, remove; the waiting state after a limit card; Steer vs Queue memory per session.
- Stop → Force stop after 10 s (fake timers) with the ConfirmDialog.
- Drag-drop and paste of an image; a non-image refused; `@` list filtering; ↑/↓ recall.
- The turn-limit setting and the per-session menu round-trip; the card's popover.
- Every rerun control absent in a stage chat and in Resolve (driven by `session.actions` fixtures).
- Notifications: a toast only when the user is elsewhere; the bell link per mode.
- jest-axe on every new control; the ADR-093 ESLint guard and the ADR-097 page guard stay green.
- **Real-browser probes** (L-090): the composer with chips, queue cards and the split button at 1024 / 1280 / 1440 px,
  light and dark; drag-drop in Chrome, Firefox and Safari.
- Gates: web lint, typecheck, test, build; commit `web/static/` (L-089, L-030).

## As built

**BUILT 2026-12-30, review SHIP at round 2, confirmed at round 3** (`reviews/60-11-review.md`). No live acceptance here
(60-12 owns it, L-111): main and userb were not touched and nothing ran against a real kiro-cli. Every screen below
comes from the jsdom tests or the probe's mock server.

- **Base:** genesis `a887aa3d` (master, v0.86.1 + 60-02/60-04..60-10, local).
- **Commits (genesis master, local, not pushed or tagged):**
  - `5016df06`: all source, tests, the fixture, the probe and the backend list marks.
  - `4dcb16b3`: `web/static` only, 92 files. A rebuild afterwards left the tree clean.
  - `b8a6854a`: the review round 1 fixes (M1, M2, m1–m5, n1–n3), source and tests only.
  - `605f8ddb`: `web/static` only, 86 files. `git show --name-only --format= 605f8ddb | grep -vc ^web/static/` is 0, and
    a rebuild in a later call left `git status --short --untracked-files=all` empty. The reviewer's out-of-tree build
    matched `web/static`.
  - `f613051e`: the round 2 follow-ups (r2-m1 two tests, r2-n1, r2-n2): backend and tests only, no web source, so no
    bundle rebuild. Reviewed in round 3.
- **No new dependency.** `@dnd-kit` and `sonner` were already installed.
- **Contract change (60-04 §2.1, amended first):** the `GET /chat/sessions` row gains `running`, `outcome` and
  `unread`, read by the server (decision 1). `GET /notifications` gains `?source=` (review M2), additive.

### Changed

New folder `web/src/features/chat/compose/`:

| File | What |
|---|---|
| `store.ts` | The composer's per-session state (zustand): the one staged quote, text handed back by a rewind, a jump request, and the Steer \| Queue choice (localStorage per session; `useSendMode` switches session during render, L-138). |
| `quote.ts` | A whole message or a selection becomes the staged quote; the excerpt cap of 500 counts code points (review m3); selections are matched to their message by `data-quote-seq` in the DOM, never by searching texts. |
| `QuoteCard.tsx` | The quote card above a sent bubble and the staged chip above the composer; a click jumps to the source and flashes it (no animation under reduced motion); a hidden source reads "no longer in this chat". |
| `jump.ts` | Jump to a message (reads older pages until it shows, at most `MAX_PAGES`); `useMessageParam` for `?m=<seq>`; `messageLink(seq, base)` (review m2). |
| `SelectionToolbar.tsx` | Quote and Copy above a selection inside one message of the thread. |
| `MessageActions.tsx` | Under a user message Quote, Copy, Edit, Rewind; in the reply footer the Copy menu (Markdown, rich text, link), Quote, Regenerate on the last reply, the version arrows and Fork. Reruns only where `session.actions` allows them (L-109), disabled while a turn runs. |
| `reruns.ts` | Edit and resend, regenerate, version switch, rewind, fork: one `chatWireApi` call each, then `chatLive().reread`; a refusal shown as the server words it. |
| `UserMessage.tsx` | A stored user message: its quote card, the bubble, the actions; Edit swaps in the inline editor ("images are not re-sent"). |
| `QueueCards.tsx`, `queue.ts` | The queue cards from `SessionView.queue`: text, images and quote marks, edit in place (a `Textarea`, review M1), drag to reorder by the grip (`@dnd-kit`, pointer and keyboard sensors; `orderAfterDrag`), remove; the waiting words after a limit, error or interrupted card, or after a failed `/compact` / `/clear` (send only). |
| `StopControl.tsx` | Stop → "Stopping…" → Force stop after 10 s of `soft_pending`, through a `ConfirmDialog` (ADR-093); `killing` a disabled spinner. The stop state is the server's. |
| `input.ts` | Pure rules: images only (today's `images.ts` limits), the `@` token at the caret, ↑/↓ recall. |
| `limits.ts`, `TurnLimit.tsx` | The one list of presets; the global limit (`/config/chat`) and a chat's own (`…/turn-limit`); the picker popover ("Follow Settings (4 h)" + presets + a link to Settings). |
| `ChatMenu.tsx` | The chat's ⋯ menu (Chat page header, stage chat toolbars; not Resolve): Pin/Unpin where `session.actions.pin` allows, "Turn time limit…". |
| Tests | `actions.test.tsx`, `composer.test.tsx`, `input.test.ts`, `limits.test.tsx`, `sessions.test.tsx`. |

Changed in the web:
- `Composer.tsx`: the staged quote chip, image chips, drop overlay and paste, the `@` list, ↑/↓ recall, the split
  send button (Steer \| Queue `SegmentedControl` with `corner-down-right` / `list-plus`), the queue cards and
  `StopControl` while a turn runs. The textarea's right padding follows the button group: `pr-24` idle, `pr-36`
  running without the split, `pr-[16.5rem]` with the split, `pr-[21.5rem]` while stopping (sized from the probe's
  numbers). The dead `bg-surface-1/80` is dropped (n1, L-123).
- `ChatThread.tsx`: the Chat page header (`PageHeading`, the pin mark, `ChatMenu`), the reruns and queue wiring, the
  gate card acked only after its answer is sent (m1) and the terminal card's Dismiss (both ack, 60-09 n2), the session
  list re-read on `turn.started` / `turn.ended` / `session.changed` (m4), the chat notices re-read once the view loads
  (n2).
- `SessionList.tsx`: search (titles at once, `GET /chat/search` after 250 ms, hits only for the current text, n3),
  pins first, inline rename by double-click or ✎, the server's row marks (running, unread, stopped at its limit).
  `session-groups.ts` is generic over the row type, so it groups list items.
- `live/reduce.ts`, `live/store.ts`, `live/hooks.ts`: `settling` is a list keyed by `turn_id` (60-09 n7); a queued
  text stays on screen until its user row is read (`SessionView.dispatched`); queue, continue and force-stop calls on
  `chatWireApi` with `showError`; the announcer seeds its seen errors at mount (60-09 n8).
- `live/rows.tsx`, `live/Transcript.tsx`: `UserMessage`, the selection toolbar, jump and flash, and the
  `MessageLinkContext` provider (`linkBase`, review m2).
- `render/Reply.tsx`, `TurnFooter.tsx` (the Copy menu and actions as children; the credit figure unchanged),
  `TurnEndCard.tsx` (`EndActions.canChangeLimit` opens the picker, decision 2), `model.ts`, `copy.ts` (rich-text copy,
  a refused clipboard shows an error), `context.ts` (`MessageLinkContext`).
- `messages.tsx` (the bubble takes a quote card above, actions below, an editor in place, the quote-source
  attributes), `cards.tsx` (`TerminalCard` Dismiss), `hooks.ts` (`usePinSession`, `useChatSearch`), `lib/api/chat.ts`,
  `lib/api/notifications.ts` (`source`), `lib/query/keys.ts`, `types/chat.ts` (`ChatSessionListItem`),
  `shared/ui/icons.ts` (AtSign, CornerDownRight, ImagePlus, Link, ListPlus, PinOff, TextQuote), `styles/index.css`
  (`chat-flash`, a static ring under reduced motion).
- `notifications/chat-notices.ts` (unread chat notices, `source=chat`, its own 15 s poll), `ChatNoticeToasts.tsx` (a
  `sonner` toast only when the person is elsewhere or the tab comes back), `NotificationBell.tsx` (the chat tiles and
  links).
- `shared/layout/Rail.tsx` (the Chat dot), `AppShell.tsx` (mounts the toasts).
- `settings/components/ChatTurnSettings.tsx` (new: "Chat turn limit" `Select` and the derived "Copilot permission
  wait"), `KiroSection.tsx`.
- `run-detail/components/resolve/ResolveTab.tsx`: the composer's queue and staged Stop, no turn-limit menu, the
  Resolve link base.
- `features/StageArtifactWorkspace.tsx`, `workbench/StoryDesignWorkspace.tsx`: the ⋯ menu in the stage toolbars.
- `src/test/chat-server.ts` (new): one fake chat server for the thread tests (snapshot, send, queue, cancel, reruns,
  limits, files). Fixture `src/test/fixtures/chat/session-list.json`, recorded by the backend test.

Backend:
- `genesis/api/chat.py`: the list rows' `running`, `outcome` (`latest_outcome` skips `/compact` rows; an old row reads
  `end_turn`) and `unread`.
- `genesis/chat/notices.py`: `unread_sessions` (parses `chat:<sid>:<turn>` refs).
- `genesis/runtime/notifications.py`: `NotificationStore.list(source=)`, a bound SQL parameter (M2, L-139).
- `genesis/api/notifications.py`: `?source=`; empty means no filter (r2-n2).

Probe: `scripts/probes/phase60-11-composer.mjs` (new).

### Tests

- **Web:** `compose/actions.test.tsx` (quote from a selection and a whole message, the quote card jump, a hidden
  source, the Copy menu and a refused clipboard, `?m=`, every rerun with its re-read, 409s as they come, no rerun in a
  stage chat or Resolve by `session.actions` fixtures, gate and terminal acks, n8; round 1 m1 the refused gate answer;
  round 2 m4 `turn.started` re-reads the list). `compose/composer.test.tsx` (queue add, edit, reorder, remove, waiting
  words, Steer vs Queue per session, Stop → Force stop after 10 s with fake timers and the ConfirmDialog, drop and paste
  of an image, a non-image refused, `@` filtering, ↑/↓ recall; round 1 M1 a two-line queued edit keeps `\n`).
  `compose/input.test.ts` (round 1 m3: an emoji at the cut). `compose/limits.test.tsx` (Settings and the per-chat menu
  round trip, the card's popover). `compose/sessions.test.tsx` (the recorded row has exactly the type's keys, marks,
  pins, rename, search; round 2 n3 no stale hits in the pause). `notifications/chat-notices.test.tsx` (a toast only
  when elsewhere, the bell link per mode, the rail dot; round 1 M2 past 50 newer notices of other sources, with an MSW
  handler that filters as the server does). `run-detail/resolve.test.tsx` (round 1 m2 the Resolve link).
  `live/live.test.ts`, `live/thread.test.tsx`, `chat.test.tsx`, `shared/layout/shell.test.tsx` updated. jest-axe on
  every new control. The ADR-093 ESLint guard and the ADR-097 page guard stay green with no new allow-list entry.
- **Backend:** `tests/test_chat_actions.py::test_the_list_marks_a_running_turn_a_limit_end_and_an_unread_notice`
  (records `session-list.json`); `tests/test_notifications.py::test_a_source_filter_reads_one_sources_notices_past_a_page_of_newer_ones`
  and `::test_the_route_takes_the_source_filter` (with the empty-source case).
- **Mutations, each failing its test and reverted:** settling holding one turn; no dispatched texts; n8 not seeded;
  Force stop after 1 s; the gate card not acking; the backend list's `outcome` set to None; the queue edit back to an
  `Input` (M1); round 2: `turn.started` dropped from the list re-read (m4), the `term === q` guard dropped (n3), the
  empty `?source=` kept as a filter (r2-n2).
- **Gates:**
  - Web at `605f8ddb`: `npm run lint` 0 errors (20 old warnings), `npm run typecheck` clean, `npx vitest run`
    **148 files, 2230 passed** (2226 at `5016df06`). At `f613051e`: the same lint and typecheck, **2232 passed**.
  - `npm run build`, then `web/static` committed alone (above).
  - Backend `ruff check genesis` clean. Full `pytest -q -p no:warnings` at `605f8ddb`: **3520 passed, 1 failed, 5
    skipped** (23 min 30 s). The failure was `test_run_liveness.py::test_live_reconnect_that_missed_nothing_gets_no_resync`,
    the load flake named in 60-09's As built; the probe ran during the first part of the run. That file alone: one run
    36 passed and 1 failed (a sibling, `…missed_a_hint_gets_one_resync_and_no_replay`), the next 37 passed; the
    reviewer's run 37 passed. 60-11 changes no Run Detail `/live` code. At `f613051e`: `test_notifications`,
    `test_chat_actions`, `test_schedules_api` 64 passed (the delta is one route line and one assertion). At
    `5016df06`: 3519 passed, 5 skipped.

### Real-browser probes (L-090)

`scripts/probes/phase60-11-composer.mjs`: Vite from `web/`, `/api` and the socket proxied to an in-process mock with
synthetic PRB/GSS content and the 55-09 escalation fixtures (L-129). Run **r6** (`/tmp/genesis-probes/phase60-11-r6`,
on the `b8a6854a` source): **161 checks, 160 passed.**
- Chat page at 1024 / 1280 / 1440 × light / dark: the header and ⋯ menu, the quote chip, an image chip, the queue
  cards, the split button, Stopping… and Force stop. Nothing spills out of the composer, the text stays clear of the
  button group, Steer and Queue stay on one line, no sideways page scroll, contrast of the new texts.
- Resolve (review m5) at 1024 / 1280 / 1440 × light / dark, beside the 280 px facts column: no Chat header or ⋯ menu;
  at 1280 the text's right edge is 723 px against the group's left 735 px (split) and 643 against 666 (Force stop).
- Drag-drop of an image (overlay, chip, a PDF refused) and the queue drag by its grip (PUTs the new order) pass in
  **Chromium and Firefox**.
- **WebKit / Safari was not tested.** The one failing check is "webkit: launches": Playwright 1.59.1 wants
  `webkit-2272`, which is not installed on this machine.
- **Stage chats were not measured** (the stage half of review m5): left to 60-12.

I looked at the screenshots, not only the checks. Resolve at 1024 with Force stop shows about two lines and scrolls a
three-line draft inside the textarea (normal textarea behaviour; 60-12 compares it with the mockup). Earlier runs: r4
(125 checks, 124 passed: WebKit) on `5016df06`, r5 (Resolve only, 36 passed). A curated set (synthetic content only) is
in `evidence/60-11/` with `result.json`: `composer-idle-1024-light`, `composer-idle-1440-dark`,
`composer-running-1280-light`, `composer-running-1280-light-force`, `composer-running-1440-dark`,
`composer-running-1024-dark-stopping`, `composer-running-1024-dark-force`, `composer-resolve-1024-light-force`,
`composer-resolve-1024-dark`, `composer-resolve-1440-dark-force`, `drag-chromium`, `drag-firefox`.

### Review

- **Round 1 (`5016df06` + `4dcb16b3`): NEEDS_CHANGES.** M1 the queue edit was an `<input>`, which drops a multi-line
  message's line breaks; M2 the rail dot and the toasts read the chat notices from the first 50 unread notices of
  every source (L-139); m1 a gate card was acked before its answer was known to be sent; m2 Copy link on Resolve built
  the URL from the current path; m3 the excerpt cap could split an emoji; m4 the running mark lagged up to 15 s; m5 the
  composer was measured only on the Chat page; n1–n3. All fixed in `b8a6854a` (+ `605f8ddb`), except the stage-chat
  half of m5 (60-12).
- **Round 2 (`b8a6854a` + `605f8ddb`): SHIP.** Optional: r2-m1 m4 and n3 had no test; r2-n1 `Optional` on the route;
  r2-n2 an empty `?source=` returned `[]`. All fixed in `f613051e`.
- **Round 3 (`f613051e`): SHIP**, no findings. The reviewer accepted asserting the `qk.chat.sessions` invalidation for
  m4 rather than a GET (the list's refetch is TanStack's, and the fake chat server has no list route).

### Decisions / deviations

No ADR deviation (ADR-027/093/097: shared controls, tokens and page parts only; no `<Button asChild>`, L-069; no new
allow-list entry). The reviewer accepted all ten:
1. **`GET /chat/sessions` rows carry `running`, `outcome` and `unread`** from the server (60-04 §2.1 amended), so the
   list's marks are never derived in the web (L-109).
2. **`EndActions.onChangeLimit` became `canChangeLimit`**: 60-10's callback had no caller; the card opens the shared
   picker itself.
3. **A Chat page header** (`PageHeading`, the pin mark, the ⋯ `ChatMenu`), shown only with `chrome="full"`. It is the
   page's only `h1`.
4. **Toast words:** "Chat finished" or "Chat stopped: <body>", with the server's title under it (not rebuilt).
5. **Ack policy:** a gate card acks once its answer is sent; a terminal card gets a Dismiss that acks. Acking never
   answers the run's gate (ADR-033).
6. **409s are shown as the server words them** (`describeError`).
7. **During a turn, attachments go only with Queue:** a steer stays text only (53-02 W7).
8. **The queue view follows the frames;** a reorder shows at once and a refusal re-reads.
9. **Reorder is by drag only** (pointer and keyboard sensors; `orderAfterDrag` unit-tested).
10. **A whole-message quote keeps the stored Markdown** (the excerpt is what the server's prompt line quotes).

Also: the textarea's right padding steps with the button group (`pr-24`, `pr-36`, `16.5rem`, `21.5rem`), sized from the
probe's numbers, not by eye (L-090). Round 2: the m4 test asserts the invalidation, not a GET (accepted in round 3).

### Lesson candidates

- (a) An `<input>` silently drops a multi-line value's line breaks (HTML value sanitization), so editing text that may
  hold line breaks needs a `Textarea`, pinned by a test that edits a two-line value and checks the `\n` in the body
  (review M1).
- (b) Radix gives a closed menu's focus back to its button in a later task, so a popover opened from a menu item's
  `onSelect` reads that restore as a focus outside and closes at once: open it from the menu's `focusAfterPick`
  (`RowMenu`), which runs after the restore (`ChatMenu.tsx`).
- (c) A client filter over a paged list of every source repeats L-139: the newest 50 of everything can hold none of
  the one source you want. Filter in SQL, and make the test's mock filter as the server does, so the stub cannot hide
  the page size (review M2).

### Code-map changes

- `web/src/features/chat/compose/` (new): the files in the table above.
- `web/src/features/settings/components/ChatTurnSettings.tsx` (new); `web/src/features/notifications/chat-notices.ts`,
  `ChatNoticeToasts.tsx` (new); `web/src/test/chat-server.ts` (new); fixture `src/test/fixtures/chat/session-list.json`.
- `render/context.ts` `MessageLinkContext`; `live/Transcript.tsx` takes `linkBase`; `TurnEndCard` `canChangeLimit`;
  `SessionView.settling` is a list, `SessionView.dispatched` new.
- `genesis/api/chat.py` list marks; `genesis/chat/notices.py` `unread_sessions`; `NotificationStore.list(source=)` and
  `GET /notifications?source=`.
- `scripts/probes/phase60-11-composer.mjs` (new).

### For 60-12 (acceptance)

The review's "For 60-12" lists (rounds 1 and 2), and:
- Safari / WebKit: drag-drop and the queue drag (WebKit not installed here); keyboard drag of a queue card in a real
  browser.
- A stage chat's running composer (split button, Stopping…, Force stop, queue cards) at 1024 px, light and dark.
- Resolve at 1024 with Force stop: the two-line textarea against the mockup.
- Copy as rich text pasted into a real editor; a refused clipboard on a non-localhost `http://` origin.
- A real `soft_pending` over 10 s, then Force stop: the partial reply kept, the session continues.
- The rail dot and a toast when a turn ends while elsewhere or with the tab hidden; the bell links (Chat page, stage
  page, Resolve).
- Edit, Rewind, Regenerate and a version switch against real Kiro; a multi-line queued message edited and sent.
- The `test_run_liveness.py` `/live` reconnect tests flake under load (seen here and in 60-09): worth a backlog item.

### For genesis-docs

- The architecture docs (`docs/architecture/modules/web-app.md`, `chat-and-skills.md`, `api.md`) do not describe
  `compose/`, the list marks or `GET /notifications?source=`.
## Context manifest

```toml
areas    = ["chat", "web-shell", "config-secrets"]
adrs     = ["ADR-027", "ADR-031", "ADR-033", "ADR-045", "ADR-093", "ADR-097"]
lessons  = ["L-030", "L-069", "L-089", "L-090", "L-094", "L-109", "L-137"]
code     = ["genesis/web/src/features/chat/**", "genesis/web/src/features/settings/**", "genesis/web/src/features/notifications/**", "genesis/web/src/features/run-detail/components/resolve/**", "genesis/web/src/features/features/StageArtifactWorkspace.tsx"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-03-chat-mockup.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md"]
upstream = ["60-03", "60-04", "60-05", "60-08", "60-09", "60-10"]
```
