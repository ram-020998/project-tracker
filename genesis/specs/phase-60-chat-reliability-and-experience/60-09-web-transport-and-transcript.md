# 60-09 — Web: the chat socket client and the transcript engine

> **Status:** BUILT 2026-12-28 (genesis `22aa31c7`, `080a99a3`, `65b53e52`, `661c5feb`, local; base `e6923f6d`;
> review SHIP at round 2). SPEC-DRAFTED 2026-12-26. Repo: genesis (`web/src/features/chat/live/` new, `web/src/features/chat/`,
> `web/src/lib/api/chat.ts`, the Resolve tab, the stage chat hosts). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-08 and **after the user
> approved the 60-03 mockup** (S7, D6). Implements 60-04 §5 and D4 items 14 and 18; removes the SSE paths (60-06 §5).
> **Read first: 60-04's As built "For 60-09".** Use `chatWireApi` and `chatWireApi.socketUrl()`; parse every frame
> with `parseChatFrame` (a `null` result = drop it and re-read the session); `SOCKET_FRAME_TYPES` (`hello`, `pong`,
> `error`, `watch_ack`, `status`) carry no `seq` and skip the floor check; use `CHAT_SOCKET_CLOSE.slow_consumer` (4408)
> and `CHAT_SOCKET_LIMITS.max_watched`. Move the old callers off `chatApi.sendMessage` / `cancel` / `getSession` /
> `streamNotifications` and delete those methods with the SSE routes. Never build a tool title or re-derive
> "stopped" or the session actions: the server sends them.
> **Read first: 60-05's As built "For 60-09".** Remove the legacy listeners, `legacy_events` and `TurnRunner._legacy`
> with the SSE routes; the web reads `meta.outcome`, never `turn_status` (60-05 already taught `steering.ts` to read
> it). After a failed or interrupted `/compact` with a waiting queue, the queue cards say "Send a message to resume"
> and no Continue is offered (60-05 decision 14).
> **Read first: 60-08's As built "For 60-09"** (genesis `1cd7e70e`..`e6923f6d`): no frame announces hidden rows or a
> version change, so re-read `GET /chat/sessions/{id}` after every rewind, edit, regenerate, version switch or fork
> (other tabs catch up on their next re-read); a regenerate's `turn.ended.message_seq` is the **same** reply row (now
> showing the new version): replace it, never append; apply `session.changed` `title` / `pinned` when not null (it
> follows `turn.ended` on a new chat's first turn); when the SSE paths go, remove the old-web branch of
> `ChatTurnNotifier` (notices then depend on the socket watch alone).
> **Read first: 60-06's As built "For 60-09"** (genesis `61aeb333`..`fdb91cc7`):
> - After each `watch_ack`, read `GET …/notifications?unconsumed=true` and key each card by its `id` (a row can arrive
>   both as a frame and in the list). **m5:** in the same commit, give that route a contract shape: read each payload
>   through `wire.RunNotificationPayload` in `list_notifications` (an old `context_refs: []` reads `{}`), add the route
>   and its row shape to 60-04 §2 first, and add `chatWireApi.notifications`.
> - **n2:** a snapshot can show the stored reply with `turn: null` while `status` still says running; a later
>   `turn.ended` (seq > floor) must still be applied (end the running state) although no partial is shown.
> - A 4408 tab that never read the close is cut after 5 s and sees **1006: treat 1006 like 4408** (reconnect,
>   re-read).
> - **n1:** a session whose newest 100 rows exceed 16 MiB would be closed 4408 on its own `watch_ack` and loop. Real
>   maximum today is 632 KB; guard it anyway: if a session's ack is refused twice in a row, re-watch it with a smaller
>   page (`limit=20`) and page older history over HTTP (record the choice in the As built).
> - In **one commit**: delete `POST …/messages/stream`, `legacy_events`, `TurnRunner._legacy`, the notification SSE and
>   their web callers, and revert `getSession`'s `?limit=500` stopgap.

## 0. Before changing anything (L-094)

List every consumer of `ChatThread`, `LiveAssistant`, `AssistantBlock`, `UserBubble`, `SystemNudge`, `Composer`,
`useChatTurn`, `useSession`, `useResolveStream`, `readSse` and `chatApi.sendMessage` / `streamNotifications`, backend
and web (Chat page, `StageArtifactWorkspace`, `StoryDesignWorkspace`, `ResolveTab`, Home's first-message entry,
copilot launch/permission cards, CR banners, `SessionOutputs`), and record in the As built where each behaviour lives
afterwards.

## 1. One socket per tab (`live/socket.ts`)

- Opens `ws(s)://<origin>/api/chat/ws` (the URL built centrally beside the HTTP client, ADR-028). On `hello`, sends
  `watch` with every session any mounted chat view shows (a registry of mounted views; Chat page + a stage chat open
  in two panes is two sessions).
- Reconnect: 1 s doubling to 10 s, jitter ≤ half, reset after 30 s healthy (60-04 §5.4); a "Reconnecting…" line in the
  thread while down (no modal).
- Silence watchdog: no frame for 20 s while the tab is visible (status frames come every 5 s) → replace the socket;
  each consecutive silent replacement doubles the window to a 300 s cap (KiroCrew `socketSilenceWatchdog.ts`).

## 2. Session state (`live/store.ts`, zustand, already a dependency)

- Per session: `{gen, floor, messages, turn (partial), queue, actions, stopState}`. `watch_ack` replaces it from the
  snapshot; a live frame applies only if `gen` matches and `seq > floor` (60-04 §5.2); `seq > floor + 1` inserts a
  visible gap marker ("Some output was missed; reloading…") and re-reads `GET /chat/sessions/{id}`.
- Re-read triggers (60-04 §5.3): reconnect; tab visible after ≥ 5 s hidden or a bfcache `pageshow`; rows and tail
  length unchanged for 100 s while `status` says running; `status` idle while the view shows a running turn (a lost
  `turn.ended`).
- `turn.ended` replaces the partial with the stored row (`message_seq`) without a flash: the stored row is fetched
  first, then swapped (no empty frame, L-138).
- Chunk batching: text deltas are buffered and flushed once per animation frame; a buffer over 50 000 characters
  flushes at once (hidden tabs have no rAF; KiroCrew `streamBuffers.ts`). No per-chunk full re-render of the list.

## 3. Sending (replaces `useChatTurn`)

`send`, `continue`, `queue`, `steer`, `cancel` call 60-04 §2 routes; output comes only from the socket. A send whose
receipt does not arrive in 10 s shows "Not confirmed yet" and re-reads instead of resending (KiroCrew
`sendTurn.ts` "response-late"). Every HTTP error is shown in the thread or the composer, never swallowed (60-01 §2:
the 409/400 today vanish).

## 4. The transcript list (D4 item 14, D7 (2))

- `@tanstack/react-virtual` with `anchorTo: 'end'`, `followOnAppend`, stable keys (`getItemKey` = message seq /
  `turn:<turn_id>`), `measureElement` for heights; older history paged with `before` when the top is reached, the
  reading position kept (TanStack chat mode, 60-01 §6).
- Follow: pinned only while the reader is at the end (`scrollEndThreshold` ≈ 48 px); scrolling up stops following;
  a **jump-to-latest** pill from `isAtEnd()` shows the count of new items; the growing last item stays pinned.
  Fixes today's scroll bug (`Conversation.tsx:59-61`, the `onScroll` on a non-scrolling element).
- **Turn minimap:** a thin rail at the thread's right edge, one mark per user message (capped at 60, evenly sampled
  beyond), hover shows the first line, click jumps; Alt+↑/↓ steps turns (D10 (9)); hidden below 1100 px.
- One list component for all three surfaces; surface differences come from `session.actions` and a host `chrome`
  prop (as `chrome="spec"` today).

## 5. Smoothed streaming (D4 item 17, D7 (1))

A `useSmoothStream` hook: a constant-latency jitter buffer (target lag 0.4 s, 50–600 chars/s, at most ~30 renders/s;
KiroCrew `hooks/useSmoothStream.ts` values), for the answer and the thinking tail; off (immediate) under
`prefers-reduced-motion`. It never delays the stored row's swap.

## 6. Screen reader (D4 item 18)

One persistent `sr-only` `aria-live="polite" aria-atomic="true"` region per thread, outside the virtualized list. It
announces a settled reply's first sentence and the card a turn ended in (limit, error, interrupted), the user's own
message on send, and a pending copilot permission; never per chunk; silent on first load, session switch and
reconnect re-reads (KiroCrew `useTranscriptAnnouncement.ts` rules).

## 7. Removing the SSE paths (60-06 §5)

In one commit with the web switch: delete `POST …/messages/stream` and `GET …/notifications/stream` (backend + web
callers, `readSse`'s chat use, `useResolveStream`). Resolve's first turn renders from the socket like any turn
(`turn.started kind: "genesis"`). Run Detail's SSE is untouched.

## 8. Tests and gates

- Vitest with a fake socket: the hold → `watch_ack` → live merge (no dup, no loss); a gap → marker + re-read; a `gen`
  change; reconnect with backoff (fake timers); silence watchdog; visibility re-read; a lost `turn.ended` recovered
  by `status`; the stored-row swap with no empty frame (MutationObserver, L-138); a 409 and a 400 shown.
- **Unmount mid-turn and come back** (the 60-01 §2 bug): the partial reappears from the snapshot and continues.
- **Real-browser probes** (`scripts/probes/phase60-09-*.mjs`, L-090): follow vs scrolled-up on a 2 000-message
  session; the jump pill; the minimap at 1280 and 1440 px; a 30-minute fake stream for memory growth (heap before/after).
- jest-axe on the thread and minimap.
- Gates: web lint, typecheck, test; `npm run build`, commit `web/static/` separately and check it with `git show --stat`
  after the build settles (L-089, L-030).

## As built

**BUILT 2026-12-28, review SHIP at round 2** (`reviews/60-09-review.md`). No live acceptance here (60-12 owns it,
L-111): the fleet was not touched and nothing ran against a real kiro-cli.

- **Base:** genesis `e6923f6d` (master, v0.86.1 + 60-02/60-04..60-08, local).
- **Commits (genesis master, local, not pushed):** `22aa31c7` (all source, tests, fixtures, the probe; the SSE removal
  and the web switch in this one commit, as §7 asks); `080a99a3` (`web/static` rebuild only; `git show --stat` 90
  files); `65b53e52` (review round 1: M1, m1–m5, n1, n3–n6); `661c5feb` (`web/static` rebuild only, 88 files). After
  each bundle commit a second build left `git status --short --untracked-files=all` empty; the reviewer's out-of-tree
  build matched `web/static` both rounds.
- **Dependency (D7 (2), ADR-027):** `@tanstack/react-virtual` **3.15.4**, pinned exactly (it pins
  `@tanstack/virtual-core` 3.22.2). Installed from registry.npmjs.org because the configured Artifactory host did not
  resolve; the lockfile already mixes both hosts.

### §0 Consumers and where each behaviour lives now (L-094)

| Old piece | Consumers (before) | Now |
|---|---|---|
| `ChatThread` | Chat page, `StageArtifactWorkspace`, `StoryDesignWorkspace` (mocked in `testDesign`/`phase49` tests) | Same component and props, rewritten on the live store (`live/hooks.ts` `useLiveTurn`) and the one list (`live/Transcript.tsx`) |
| `UserBubble`, `SystemNudge`, `AssistantBlock`, `LiveAssistant` | `ChatThread`, `ResolveTab` | Moved unchanged to `features/chat/messages.tsx` (with `CrDivider`, `McpNoticeCard`); the rows of all three surfaces come from `live/rows.tsx` `useThreadRows`; the live partial renders through `LiveAssistant` (`live/parts.tsx` `LiveTurnBlock`) |
| `Composer` | `ChatThread`, `ResolveTab`, the Phase 55 dev mockup | Unchanged (60-11's); `streaming` = `useLiveTurn().busy` (a turn running on the server, or a message on its way) |
| `useChatTurn` | `ChatThread`, `ResolveTab` | `useLiveTurn` (send via `chatLive().send` → `chatWireApi.send`; steer via `chatApi.steer` with 53-10's rules; Stop via `chatWireApi.stop`); output only from the socket |
| `useSession` | `ChatThread`, `ResolveTab` (twice), `StageArtifactWorkspace`, `StoryDesignWorkspace` | `useChatLive(sessionId)` (the store's `SessionView`) |
| `useSessionNotifications` | `ChatThread` (copilot cards) | The store: `run.notification` frames plus `GET …/notifications?unconsumed=true` after every `watch_ack`, keyed by `id` (`SessionView.notifications`) |
| `useResolveStream` | `ResolveTab` | `useResolveFrames` (`resolve.proposal` → summary cache, `resolve.note` → re-reads, `turn.ended` → summary); the Genesis first turn renders as any turn's partial |
| `readSse` | `chatApi` (chat), `runsApi.live` (Run Detail) | `lib/api/sse.ts`, Run Detail only (tests moved to `sse.test.ts`) |
| `chatApi.sendMessage` / `streamNotifications` / `getSession` (`?limit=500`) / `cancel` / `notifications` | the hooks above, `phase60-contract.test.ts` | Deleted; `chatWireApi.send` / `stop` / `snapshot` / `notifications` (new) |
| `qk.chat.session(id)` invalidations | `useSetModel`, `useClearSession`, `useRenameSession`, `useSetMode`, the CR flow (`features/hooks.ts`), Resolve's `useInvalidateRun` | `chatLive().reread(id)` (the session read no longer lives in TanStack Query) |
| Home's first-message entry | `ChatPage` `registerSend` | Unchanged path; the send goes through the store |
| Copilot permission / gate / terminal cards | `ChatThread` from live events / the SSE | Permission cards from `permission.*` frames (rows); gate and terminal cards from `SessionView.notifications` (tail rows) |
| CR banner "Analyzing…" | `onStreamingChange` | Same prop, fed with `busy` |
| `SessionOutputs` | `ChatThread` | A tail row of the transcript, unchanged |
| Backend: `POST …/messages/stream`, `GET …/notifications/stream`, `legacy_events`, `TurnRunner._legacy` / `listeners`, `ChatManager.stream_turn` / `_note_subs` / `subscribe_notifications`, the Genesis turn's relay, `ChatTurnNotifier`'s old-web branch | the old web, ~90 test call sites | Deleted; stored reply rows keep folded `events` with a turn-local `seq` (`TurnRunner._fold`); tests read frames (`tests/chat_fakes.py` `run_turn`, `send_and_wait`) |

### Changed

- **Web, new `web/src/features/chat/live/`:** `socket.ts` (`ChatSocket`, `browserSocketEnv`), `reduce.ts` (the pure
  `SessionView` state: `fromSnapshot`, `applySessionFrame`, `applyStatus`, `prependOlder`, `noteOf`), `store.ts`
  (`createChatLive`, the tab's `chatLive()`; re-reads, batching, sending, errors, notifications, the release grace),
  `hooks.ts` (`useChatLive`, `useLiveExtras`, `useChatEvents`, `useLiveTurn`), `Transcript.tsx` (the list, pill,
  minimap, live region), `rows.tsx` (`useThreadRows`), `parts.tsx`, `labels.ts`, `smooth.ts` (`useSmoothStream`,
  `nextShown`), `announce.ts`.
- **Web, changed:** `ChatThread.tsx` (rewritten), `messages.tsx` (new, moved pieces), `hooks.ts` (turn hooks removed),
  `steering.ts` (`unreadSteers` gone; `textsAfterTurn` reads `user.steer` frames), `ResolveTab.tsx` +
  `resolve/hooks.ts`, `StageArtifactWorkspace.tsx`, `StoryDesignWorkspace.tsx`, `features/hooks.ts`, `lib/api/chat.ts`,
  `lib/api/sse.ts` (new), `lib/api/runs.ts`, `types/chat.ts` (`WatchFrame.limits`, `RunNotificationRow`;
  `ChatSessionDetail` removed), `types/resolve.ts` (`GenesisTurnEvent`, `ResolveStreamEvent` removed).
- **Backend (done by a sub-agent from my brief, reviewed by me):** `api/chat.py` (both SSE routes and `SendMessage`
  gone; `list_notifications` → `list[wire.RunNotificationRow]`, an invalid row logged and left out), `chat/turns.py`,
  `chat/manager.py`, `chat/notices.py`, `chat/hub.py` (per-watch `limit`, kept on the hub's own resync), `chat/wire.py`
  (`RunNotificationRow`, `WatchFrame.limits` with `bad_frame` on a bad value or an unwatched id), docstrings in
  `api/resolve_routes.py`, `chat/supervisor.py`, `chat/tool_titles.py`.
- **Contract changes made in 60-04 first:** §2.1 the `GET …/notifications` row; §2.1 the send row (SSE form removed);
  §3.2 `watch.limits`; §3.3 the `watch_ack` row; new §4.9 `RunNotificationRow`. Fixtures `client/watch.json`
  (`limits: null`), `client/watch__limits.json`, `shapes/notification-rows.json` (a real-shaped non-empty
  `context_refs`, L-083); `contract.json` regenerated (byte-identical).

### Tests

- **Web new:** `live/live.test.ts` (24, fake socket + fake clock: hold → `watch_ack` → merge with duplicates 13–14
  dropped and 15–16 applied; notifications by id; gap marker + re-read; `gen` change; replay of frames that came during
  a re-read; a lost `turn.ended` recovered by `status`; 100 s no progress, once per window; visibility ≥ 5 s and a
  bfcache restore; the swap with no state that lacks both the partial and the row; n2; a regenerate's same row; a
  `null` frame re-reads; `session.changed`; batching one change per animation frame and the 50,000-character flush;
  backoff 1/2/4/8/10/10 s and the 30 s healthy reset; jitter ≤ half; the small ack after 4408 then 1006; the silence
  watchdog 20 s → 40 s and its reset; no silence while hidden; unmount mid-turn and come back; 409 and 400 shown with
  their codes; the late receipt; the bubble until the stored row). `live/thread.test.tsx` (8, rendered: the swap under a
  MutationObserver (L-138); unmount mid-turn and come back in the real component; a 409 and a 400 in the thread with
  Dismiss; minimap marks + jest-axe on the thread and on the minimap; one polite live region outside the rows that
  says the settled reply only; `nextShown`, `sampleMarks`, the announcements). `lib/api/sse.test.ts` (3).
- **Web moved to the socket:** `steer.test.tsx` (13; the recorded 53-07 steered turn's chunks replayed as frames),
  `chat.test.tsx`, `skills-chat.test.tsx`, `first-message.test.tsx`, `chat-agent.test.tsx`, `chat-panel.test.tsx`,
  `copilot.test.tsx`, `resolve.test.tsx`, `ChangeRequestFlow.test.tsx`, `testDesign.test.tsx`,
  `phase53-contract.test.ts`, `phase60-contract.test.ts` (the row shape, the watch keys, the old methods gone,
  `chatWireApi.notifications`). `test-setup.ts` gives every test a fake-socket tab whose fake server answers each
  newly watched session from that test's own `GET /api/chat/sessions/{id}` handler (so a stub serves the real snapshot
  shape), and gives `[data-chat-scroll]` a viewport (jsdom has no layout; geometry is the probe's).
- **Mutations, each failing its test and reverted:** `turn.ended` dropping the partial at once (the swap tests, unit and
  MutationObserver); no replay buffer (the replay test); no ack-refusal rule (the small-ack test). Backend (the
  sub-agent): `_fold` without `seq`; `list_notifications` without the row model; the hub ignoring `limits`.
- **Backend moved/new** (sub-agent report): every `stream_turn` / `listener=` site in 18 test files moved to frames;
  new `test_the_53_09_sse_routes_are_gone`, `test_only_a_socket_watcher_counts_as_watching` (replaces 60-08 n6's),
  `test_a_bad_watch_limit_is_refused`, `test_the_notifications_read_is_the_contract_shape`, three hub `limits` tests,
  a folded-`seq` assertion in `test_turn_streams_and_persists`. Deleted or replaced: `test_send_message_streams_and_persists`
  (→ `test_send_message_persists`), the SSE loop in `test_send_message_validation`, `test_no_notice_while_the_old_web_streams_the_turn`,
  and the `record(...)` of the 53-09 / 55 SSE fixtures in `test_phase53_api_contract.py` / `test_phase55_api.py` (no
  producer; assertions moved to frames). Stubs fixed: two copilot permission options lacked `name`.
- **Gates:** web `npm run lint` 0 errors (20 old warnings), `npm run typecheck` clean, `npm test` **141 files, 2133
  passed** at `65b53e52` (2128 at `22aa31c7`); `npm run build` then `web/static` committed alone (above). Backend
  `ruff check genesis` clean; full
  `pytest -q -p no:warnings` (the sub-agent, same tree but one comment line): **3516 passed, 1 failed, 5 skipped**
  (24 min 27 s; the failure was `test_run_liveness.py::test_live_reconnect_that_missed_nothing_gets_no_resync`, the
  known load flake; the file alone then passed 37/37). My own chat subset after the commit's last backend edit
  (`test_chat_{wire,hub,api,actions,turns,ws}.py`): 255 passed; the reviewer's round 1 chat and notification subset: 599
  passed. Round 1 changed no backend file.
- **Round 1 tests:** `live.test.ts` +5 (M1 settling with a store subscription, m1 a replayed frame heard once, n1
  Reconnecting kept over an HTTP re-read, m2 the silence streak through a replacement's hello, m3 no socket after the
  views left), `thread.test.tsx` +1 (M1 under a MutationObserver) and the section-wide live-region count (m4), the
  error lines read by `[data-thread-error]` and said in the polite region. Mutations, each failing its test: no
  `settling` (both M1 tests), replay effects always run (m1); the reviewer also mutated m2 both ways, n1, and m3 (both
  guards must go for the test to fail: belt and braces).

### Real-browser probes (L-090)

`scripts/probes/phase60-09-transcript.mjs`: Vite from `web/` with `/api` and the socket (`ws: true`) proxied to an
in-process mock (HTTP + `ws`) serving a synthetic 2,000-message session and pushing 60-04 frames; Chromium via the
playwright-appian checkout. Run 1 (`--only follow,minimap`, `/tmp/genesis-probes/phase60-09-r1`): **all checks passed**.
- Opens at the end (distance 0 px); 19 rows in the DOM for 2,000 messages.
- Follow while streaming 60 chunks: worst distance from the end 31 px (≤ 48), 0 px after the end; no pill.
- Scrolled up 1,500 px, then 40 chunks and a stored row: a reference row stayed at 101 px → 101 px; the pill read
  "Jump to latest · 2 new"; clicking it returned to the end (0 px) and hid it. Screenshot checked.
- Top reached: one `before=` page read; the reference row stayed at 118 px → 118 px.
- Minimap: hidden at 1024 px; at 1280 and 1440 px 50 marks (a 200-message session), a 12 px rail at the right edge
  clear of the 768 px column, Alt+↑ twice 45 → 43, Alt+↓ 43 → 44, a mark click jumped 7,4xx px up; no sideways scroll.
- **After review m5, runs r3/r4** (`/tmp/genesis-probes/phase60-09-r4`, all checks passed): 28 marks of 24 × 24 px on a
  685 px rail, 0 Tab stops, the rail ending at 701 px above the corner bell (713 px); Alt+↑ 26 → 25, Alt+↓ 25 → 26 (the
  current mark is the shown one nearest the turn on screen); follow and paging numbers as run 1. Screenshots checked
  (r1 pill, r3 minimap: run 3 showed the rail under the bell, fixed in r4).
- **Soak** (`/tmp/genesis-probes/phase60-09-soak`, 30 min, on the round-0 build `080a99a3`): 269 turns of ~3.5 KB
  streamed in 40 ms chunks, each ended with a stored row; JS heap after a forced GC **21.2 → 23.8 MB** (+0.1 MB per 25
  turns, steady: the stored rows), DOM nodes 580 → 500, 10 rows rendered, still following at the end. One Vite
  `ws proxy socket error: EPIPE` early in the run (the page's socket closed once and reconnected; probably the CPU load
  of a full vitest run at that minute), recovered. **Re-run on `661c5feb`** (`/tmp/genesis-probes/phase60-09-soak2`,
  10 min, review n9): 90 turns, heap **21.1 → 23.2 MB** (22.7 after the first 25 turns of warm-up, then +0.3 and +0.2
  MB per 25 turns), DOM nodes 586 → 496, still following, no socket error.

### Decisions / deviations

No ADR deviation.
1. **60-06 n1, the choice:** a session whose `watch_ack` was still due when the socket closed 4408 or 1006 twice in a
   row is re-watched with `limits: {id: 20}` (a 60-04 §3.2 change, made there first); older rows come over HTTP with
   `before`. The count resets on its next ack; the limit stays while the session is shown.
2. **The release grace lives in the store** (1.5 s): a remount within it keeps the watch and the state; after it the view
   and the watch go, and a remount starts from a fresh `watch_ack` (the partial from the snapshot). The socket itself
   releases at once and closes 1.5 s after its last session.
3. **Re-reads ask `limit=100`;** rows older than the snapshot's page that this view paged in are kept while
   `has_older` is true (a rewind hides only later rows). A `watch_ack` that arrives during an HTTP re-read wins, and the
   re-read's answer is dropped and asked again once.
4. **Resolve's Genesis turn uses the one hook:** a steer refused with 409 during it now waits for the turn's end like on
   the Chat page ("sent after the turn"); 55-09 M1 handed it back to the composer only because `useChatTurn` did not know
   that turn. The test says so.
5. **`useSmoothStream` jumps** a backlog over 2,000 characters to 0.4 s behind the end (a tab back from hidden would
   otherwise trail for minutes at 600 chars/s). Not in §5; recorded here.
6. **Alt+↑/↓** works while focus is in the transcript (the section and its focusable scroll region), not in the
   composer: on macOS Option+↑ moves the caret in a textarea. 60-11 may widen it.
7. **More than 16 sessions** shown: the first 16 are watched and a console warning says so.
8. **The live partial** renders as today: thinking first, then the segments joined by a paragraph break; tools hidden
   (`showTools={false}`). Interleaving and tool lines are 60-10's.
9. **`session.actions`:** 60-09 adds no action UI, so nothing gates on it yet (the commit message says "gated on
   session.actions": it means only that nothing re-derives actions, stopped or titles). 60-11 gates on it.
10. **Recorded 53-07/55 SSE fixtures** (`chat/turn-steered.json`, `turn-cancelled.json`, `turn-start-error.json`,
    `resolve/stream-*.json`) have no producer now; kept as recorded engine data (`steer.test.tsx` replays the steered
    turn's chunks as frames; the 53/55 contract tests still read them). The sub-agent's backend tests stopped
    re-recording them.
11. **Architecture docs** still describe the SSE paths (`docs/architecture/modules/api.md:638`,
    `chat-and-skills.md:900`, `web-app.md:158,520,741,901-905`): for genesis-docs.
12. **Review round 1 choices:** an ended turn whose row is not read yet when the next turn starts is kept as
    `SessionView.settling` (one turn; review n7: two turns ending inside one round trip would still blink the first,
    left for 60-11's queue work). The silence streak resets only after a socket delivered for a whole window since it
    opened (KiroCrew's rule). The thread's gap/Reconnecting lines, the MCP notice and the HTTP error lines are not live
    regions; an HTTP error is said in the polite region ("Error: …"), beyond §6's list. The minimap shows at most
    min(60, rail height / 24 px) marks, so a short window shows fewer than 60 (WCAG 2.5.8 target size), and the marks
    are not Tab stops (Alt+↑/↓, named in the nav's label).

### Review

- **Round 1 (`22aa31c7` + `080a99a3`): NEEDS_CHANGES** — M1 the previous reply blanked when the next turn started before
  the re-read landed (L-138); m1 replayed frames fired their events twice; m2 the silence watchdog never doubled (a
  replacement's hello reset it); m3 a socket opened with nothing watched after a reconnect wait; m4 extra live regions
  (`role="status"` lines); m5 minimap targets 4 × 12 px and Tab stops; n1–n6. All fixed in `65b53e52` except n2.
- **Round 2 (`65b53e52` + `661c5feb`): SHIP**, no blocker. Open, by agreement: **m6** Resolve's `ResultCard`
  (`role="status"`) and a failed proposal's error (`role="alert"`), both pre-existing, now sit in the virtualized
  transcript and can be announced again when scrolled back into view; **n2** `chatLive().ackNotification` has no caller;
  **n7** `settling` holds one turn; **n8** the error announcement's seen set starts empty on every mount (an undismissed
  error is said again on return; an identical repeated text is not said twice); **n9** the 30-minute soak ran on the
  round-0 build (closed: a 10-minute re-run on `661c5feb`, under Real-browser probes); hand-off: `cards.tsx:43,115,155` still use opacity modifiers on
  token colours (L-123).

### Lesson candidates

- (a) A shared fake server in the test setup serves each newly watched session from the test's own HTTP handler, so
  old component tests keep testing the UI while the stub must return the real snapshot shape; a per-test fake that acks
  a session only once missed the hub's re-ack after an unwatch (found by the unmount test) (L-011 / L-083 corollary).
- (b) A frame that asks for a re-read must itself be kept for the replay, with every later frame of its batch: a read
  issued after the batch otherwise loses the frames that came between (found by the replay test).
- (c) jsdom's 0 px scroll element makes a virtualizer render nothing; give the one scroll element a viewport in the test
  setup and leave geometry to a real-browser probe (L-090 corollary).

### Code-map changes

- `web/src/features/chat/live/` (new): `socket.ts`, `reduce.ts`, `store.ts`, `hooks.ts`, `Transcript.tsx`, `rows.tsx`,
  `parts.tsx`, `labels.ts`, `smooth.ts`, `announce.ts`; `features/chat/messages.tsx` (new); `lib/api/sse.ts` (new);
  `src/test/chat-live.ts` (new harness); `scripts/probes/phase60-09-transcript.mjs` (new).
- Removed: `chatApi.sendMessage/streamNotifications/getSession/cancel/notifications`, `useChatTurn`, `useSession`,
  `useSessionNotifications`, `useResolveStream`; backend `legacy_events`, `stream_turn`, the two SSE routes.
- `genesis/chat/wire.py` `RunNotificationRow`, `WatchFrame.limits`; `genesis/chat/hub.py` per-watch limit.

### For 60-10 (message rendering)

- Render from `SessionView` (`live/reduce.ts`): `turn` and `settling` (`segments`, `thoughts`, `tools`, `files`,
  `subagents`, `plan`, `ended`), `subagentCards` (latest frame per child), `messages[].meta`. Replace `LiveTurnBlock`
  (`live/parts.tsx`) and the message pieces in `messages.tsx`; keep the row keys (`m:<seq>`, `turn:<turn_id>`) so the
  swap stays one change.
- Smooth with `useSmoothStream(text, live)`; `live` is `!turn.ended`.
- The announcer reads `endAnnouncement` (`live/announce.ts`); the limit / error / interrupted cards should keep their
  text in line with it. No row may be a live region of its own (review m4; the thread test counts them); fix review
  m6 (Resolve's `ResultCard` and the failed-proposal alert) with the Resolve restyle, saying them once through the
  polite region.
- `cards.tsx` still uses `border-warning/40`, `border-danger/40`, `border-warning/50` (no CSS, L-123).

### For 60-11 (composer and actions)

- Actions: `chatLive().send/stop(sid, force)/reread/showError`; call `reread(sid)` after every rewind, edit,
  regenerate, version switch or fork (60-08). Add continue / queue / force-stop buttons on `chatWireApi` the same way,
  showing errors with `showError`.
- `useLiveTurn` returns `busy`, `running`, `stopping` (the server's `stop_state`), `steers`, `unread`, `draft`. The
  queue is `SessionView.queue` (from `queue.changed` and the snapshot).
- After a failed or interrupted `/compact` with a waiting queue, show "Send a message to resume", no Continue (60-05
  decision 14).
- Gate every action on `session.actions`.
- The queue UI must keep a queued message's text on screen until its row is read (no web code renders `view.queue`
  yet); make `settling` a list keyed by `turn_id` if queued turns can end inside one round trip (review n7).
- Wire `chatLive().ackNotification` to the gate / terminal cards (review n2: today nothing acks, so
  `?unconsumed=true` keeps returning every row).
- Review n8: seed the announcer's seen errors with the keys present at mount.

### For 60-12 (acceptance)

- Live: a stage-chat turn past 5 min with a reload mid-turn; two tabs on one session; a laptop sleep (the visibility and
  silence re-reads); Force stop; the 4408 path is not reachable on real data (632 KB maximum).
- Re-run the probe at 1024/1280/1440 in both themes once 60-10/60-11 restyle the rows.

## Context manifest

```toml
areas    = ["chat", "web-shell", "web-runs"]
adrs     = ["ADR-027", "ADR-028", "ADR-093", "ADR-097"]
lessons  = ["L-003", "L-007", "L-015", "L-030", "L-089", "L-090", "L-094", "L-137", "L-138"]
code     = ["genesis/web/src/features/chat/**", "genesis/web/src/lib/api/chat.ts", "genesis/web/src/features/run-detail/components/resolve/**", "genesis/web/src/features/features/StageArtifactWorkspace.tsx", "genesis/web/src/features/workbench/StoryDesignWorkspace.tsx", "genesis/genesis/api/chat.py"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-03-chat-mockup.md"]
upstream = ["60-03", "60-04", "60-06", "60-08"]
```
