# 60-09 — Web: the chat socket client and the transcript engine

> **Status:** SPEC-DRAFTED 2026-12-26. Repo: genesis (`web/src/features/chat/live/` new, `web/src/features/chat/`,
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

_(genesis-dev: the consumer list (§0) and where each behaviour went, base commit, probe results, test counts, review
verdict, notes for 60-10/60-11.)_

## Context manifest

```toml
areas    = ["chat", "web-shell", "web-runs"]
adrs     = ["ADR-027", "ADR-028", "ADR-093", "ADR-097"]
lessons  = ["L-003", "L-007", "L-015", "L-030", "L-089", "L-090", "L-094", "L-137", "L-138"]
code     = ["genesis/web/src/features/chat/**", "genesis/web/src/lib/api/chat.ts", "genesis/web/src/features/run-detail/components/resolve/**", "genesis/web/src/features/features/StageArtifactWorkspace.tsx", "genesis/web/src/features/workbench/StoryDesignWorkspace.tsx", "genesis/genesis/api/chat.py"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-03-chat-mockup.md"]
upstream = ["60-03", "60-04", "60-06", "60-08"]
```
