# Review 60-09 — base e6923f6d (genesis-review, 2026-12-28)

Reviewed `git diff e6923f6d..080a99a3` in genesis (master, local): `22aa31c7` (source, tests, the SSE removal and the web
switch) and `080a99a3` (`web/static` only). Both shas exist.

What this change does: the web chat moves from the 53-09 SSE send and notification stream to one WebSocket per tab
(`live/socket.ts`) feeding a zustand store of one `SessionView` per shown session (`live/reduce.ts`, `live/store.ts`),
with the 60-04 §5 floor/gap/gen rules, the §5.3 re-reads, rAF chunk batching and HTTP sends whose output comes only from
the socket. The Chat page, the stage chats and Resolve render through one virtualized list (`live/Transcript.tsx`, with
the jump pill, the turn minimap and one polite live region). The backend drops both SSE routes, `legacy_events`,
`TurnRunner._legacy`, `stream_turn` and the notification fan-out; the stored folded `events` keep a turn-local `seq`
(`TurnRunner._fold`), `GET …/notifications` answers `RunNotificationRow[]`, and `watch` gains `limits`.

## Gates run by me

- `cd web && npm run lint` → 0 errors, 20 warnings (all in files this diff does not touch, except
  `StoryDesignWorkspace.tsx:51` "unused eslint-disable", which the base file has too). `npm run typecheck` → clean.
  `npx vitest run` → **141 files, 2128 passed** (76.6 s).
- Stale bundle: `npx vite build --outDir /tmp/6009-static` then `diff -r /tmp/6009-static web/static` → identical.
  `git show --name-only 080a99a3` → 90 files, all under `web/static/`; `22aa31c7` touches no `web/static` file (L-089).
- `.venv/bin/ruff check genesis tests/chat_fakes.py` → clean.
- Backend: every changed test file plus `test_chat_ws`, `test_chat_reruns`, `test_chat_subagents`, `test_chat_files`,
  `test_chat_store`, `test_notifications*` → **599 passed** (4 min 18 s). I did not re-run the full 25-minute suite
  (the author's run: 3516 passed, 1 known `test_run_liveness` load flake).
- Probe: I could not start Vite from this session (the shell refuses a server command without a process tool), so I
  read run 1's `result.json` in `/tmp/genesis-probes/phase60-09-r1/` (all checks passed) and did not re-run it.

## Checklist

ADRs
- [OK] ADR-001/012 — no control flow moved to an agent; the app still never imports workflow Python. No graph code changed.
- [OK] ADR-027 — `@tanstack/react-virtual` pinned exactly `"3.15.4"` (`web/package.json:32`; lockfile pins
  `virtual-core` `3.22.2`); zustand and TanStack Query reused; no other new dependency.
- [OK] ADR-028 — the socket URL comes from `chatWireApi.socketUrl()` (`live/socket.ts:352`); no `/api` literal or
  `fetch(` in `features/chat/**` or `resolve/**` (grep).
- [OK] ADR-031/033 — chat gains no mutation; Resolve still only proposes, actions go through `useResolveAction` after a
  confirm (`ResolveTab.tsx` unchanged there); no copilot gate is auto-answered (gate cards still send text,
  `ChatThread.tsx:165`).
- [OK] ADR-032 — the live partial shows `turn.ended`'s metered `credits`/`provenance` (`live/parts.tsx:19-22`); nothing estimates.
- [OK] ADR-034/045/086 — untouched paths (sandbox, slash commands, engine start).
- [OK] ADR-089 — Resolve's Genesis turn now steers/stops through the one hook; actions stay human-confirmed (decision 4).
- [OK] ADR-090 — Run Detail's SSE is untouched; `readSse` moved to `lib/api/sse.ts` with its tests (`sse.test.ts`, 3).
- [OK] ADR-093 — no native `<select>`, date/time `<input>` or `window.confirm/alert/prompt` in the new files (grep);
  the "Load older" and minimap controls are plain `<button>`s, as the base composer already uses.
- [OK] ADR-097 — token classes only in the new files (`text-fg-subtle`, `bg-surface-*`, `border-danger`,
  `bg-danger-subtle`, `bg-border-strong`, `shadow-e2`, `ring-focus`); no raw palette colour. See n5 for a moved class.
- [N/A] ADR-002, 004, 005, 008, 009, 010, 011, 018, 019, 020, 021, 022, 023, 024, 025, 026, 029, 030, 035, 037, 041,
  042, 043, 044, 046, 047, 049, 050, 051, 053, 054, 055, 056, 057, 058, 059, 060, 061, 062, 063, 064, 065, 066, 067,
  068, 069, 070, 071, 072, 073, 074, 075, 076, 077, 078, 079, 080, 081, 082, 083, 084, 085, 087, 088, 091, 092, 094,
  095, 096, 098, 099 — listed by the area mapping of the touched test files; this diff changes no code in their scope
  (no graph, registry, KB, stage, story, test-exec, hub-site, schedule, memory or nav code).

Lessons
- [OK] L-003/L-118 — no SSE bus is opened by chat any more; the hub's close handling is unchanged.
- [OK] L-005/L-122 — frames are parsed with `parseChatFrame`; a `null` re-reads (`socket.ts:219-224`, test "an
  unparseable frame re-reads the session it names").
- [OK] L-007 — the live partial and stored rows reuse `LiveAssistant`/`AssistantBlock` (`messages.tsx`); no new renderer dep.
- [OK] L-010/L-011/L-083 — `RunNotificationRow` in 60-04 §4.9, `wire.RunNotificationRow`, the web type and a
  real-shaped fixture (`shapes/notification-rows.json`, non-empty `context_refs`); `phase60-contract.test.ts` checks
  the row and that the old methods are gone. The test harness serves each watch from the test's own HTTP handler, so a
  stub must return the real snapshot shape.
- [OK] L-015 — react-virtual is ~15 KB; no heavy lib added to the main chunk.
- [OK] L-018 — `readSse` keeps CRLF + LF handling, with a CRLF test split across chunks.
- [OK] L-021 — tool payloads stay by reference; the web shows none (`showTools={false}`).
- [OK] L-030/L-089 — bundle commit separate, fresh (diff above).
- [OK] L-058/L-097 — the level-triggered catch-up the notification SSE did on connect (`supervisor.reconcile` +
  `check_sla`) runs on every new socket watch (`api/app.py:130-138`, `hub.py:287-291`).
- [OK] L-090 — geometry claims come from the real-browser probe (run 1); jsdom gets only a viewport for the one scroll element.
- [OK] L-093 — `turn.ended` is still published after the store (`turns.py` `_announce` unchanged in order).
- [OK] L-094 — the As built's §0 table lists every consumer; my grep of `messages/stream`, `notifications/stream`,
  `legacy_events`, `stream_turn`, `_note_subs`, `subscribe_notifications`, `streamNotifications`, `sendMessage(`,
  `useChatTurn`, `useResolveStream` finds only docstrings, the "gone" tests (`test_chat_api.py:68-69`,
  `phase60-contract.test.ts:511`) and one spike script (n4).
- [OK] L-109 — nothing re-derives a tool title or the session's actions; "Stopped" comes from `meta.outcome` /
  `turn.ended.outcome` (`rows.tsx:65,81`). One residual read of `turn_status` (n3, pre-existing).
- [OK] L-129 — fixtures, harness and probe use synthetic "PRB"/"probe" text only (`notification-rows.json`,
  `test/chat-live.ts:4`, probe header).
- [VIOLATION] L-138 — the stored-row swap has no empty frame on the plain path (tests at `live.test.ts:149` and the
  MutationObserver one in `thread.test.tsx`), but not when the next turn starts before the re-read lands: M1.
- [OK] L-123 for new code; a moved class still has the problem (n5).
- [OK] L-137 — the Chat panel list is re-read on `turn.ended` / `session.changed` (`ChatThread.tsx:71-74`).
- [N/A] L-001, 004, 006, 008, 009, 013, 016, 017, 019, 020, 022–027, 031, 033, 034, 039, 041–048, 050, 051, 056, 057,
  059–069, 071–076, 081, 082, 084–088, 091, 092, 095, 096, 098–101, 103–108, 110–117, 119–121, 124–128, 130–136, 139 —
  no code in their area changed (L-110/L-111/L-112/L-136 apply at release and acceptance, which 60-12 owns).

Gates (from the check)
- [OK] `pytest` (subset above, 599 passed) · [OK] `ruff check genesis` · [OK] web lint + typecheck + test ·
  [OK] `npm run build` + `web/static` committed (fresh).
- [N/A] playwright-appian, genesis-workflows and kiro-agent-sdk gates: no file in those trees changed.

## The points you asked me to check

- **Floor / gap / gen and the replay buffer:** correct for state. A frame applies only at `floor + 1` with the same
  `gen` (`reduce.ts:203-208`); a gap marks and re-reads; frames that arrive during a read are applied and also kept, then
  replayed above the snapshot's `seq` with the same `gen` (`store.ts:151-160, 202-207`); a `watch_ack` during an HTTP read
  bumps the epoch and that read's answer is dropped (`store.ts:272-275`). No lost or duplicated rows that I could
  construct. Replayed frames do fire their events a second time (m1).
- **`turn.ended` swap / n2 / regenerate:** the partial stays, marked ended, until the re-read swaps the row in one change;
  n2 ends `running` with no partial; a regenerate's re-read replaces row `seq` 2 in place (tests at `live.test.ts:149,
  168, 179`). The gap is the next turn starting first (M1).
- **§5.3 re-read triggers:** reconnect (the new `watch_ack`), visible after ≥ 5 s or a bfcache `pageshow`
  (`store.ts:307-312`), 100 s without progress while running, once per window (`reduce.ts:349-351`), `status` idle while
  a turn shows (`reduce.ts:348`), plus gap, `gen`, an unparseable frame, every `turn.ended`, a foreign `turn.started`
  and a late receipt. All tested.
- **Ack refused twice → `limits {id: 20}`; hub side:** `socket.ts:241-248`; the hub keeps a watch's limit through its
  own resync (`hub.py:300-308`), `WatchFrame` refuses an unwatched id or an out-of-range value as `bad_frame`
  (`wire.py:557-566`); tested both sides (`live.test.ts:278`, three hub tests).
- **1006 = 4408:** yes (`socket.ts:242`).
- **Backoff / jitter / 30 s reset:** 1, 2, 4, 8, 10, 10 s; jitter `random() * base/2`; reset 30 s after `hello`
  (`socket.ts:225-233, 258-264`), tested.
- **Silence watchdog to 300 s:** the window doubles, but any frame (the replacement's own `hello`) resets it, so it does
  not double in the case it is for (m2).
- **Chunk batching / 50,000 flush:** one change per animation frame; another frame type flushes in order; over 50,000
  waiting characters flushes at once (`store.ts:179-193`), tested.
- **HTTP errors and "Not confirmed yet":** 409/400 kept with their code and shown with Dismiss (`rows.tsx:119-134`); the
  text returns to the composer; a receipt late by 10 s marks the bubble and re-reads, never resends (`store.ts:394-397`).
  Tested.
- **Notifications after each `watch_ack`, keyed by id:** `store.ts:279`, `reduce.ts:187-194`; tested.
- **SSE removal:** complete in backend and web (L-094 above); the folded `events` keep a turn-local, increasing `seq`
  (`turns.py` `_fold`; `test_chat_manager.py:89`).
- **Virtualizer:** `anchorTo: "end"`, `followOnAppend`, `scrollEndThreshold` 48, `getItemKey` from the row key,
  `measureElement`, `before` paging near the top (`Transcript.tsx:101-110, 127-130`; `store.ts:366-379`). Probe run 1:
  follow worst 31 px, reading position kept on stream and on prepend, pill "Jump to latest · 2 new".
- **Minimap:** ≤ 60 marks, evenly sampled (`labels.ts:13-18`), hidden below 1100 px (`min-[1100px]:flex`), Alt+↑/↓ while
  focus is in the transcript. Target size: m6.
- **One polite live region:** `Transcript.tsx:195`, outside the rows; but the gap and "Reconnecting…" rows are
  `role="status"` regions too (m4).
- **`useSmoothStream`:** lag 0.4 s, 50–600 chars/s, ≤ 30 renders/s, off under reduced motion and when not live, so the
  swap is never delayed (`smooth.ts`); the > 2,000-character jump is recorded as decision 5.
- **jest-axe:** thread and minimap (`thread.test.tsx`), plus the existing chat, chat-agent and resolve tests.

## Findings

### Majors

- **M1 — The previous reply disappears when the next turn starts before the re-read lands (L-138)**
  (`web/src/features/chat/live/reduce.ts:217-229`, `web/src/features/chat/live/rows.tsx:103`).
  What: `turn.ended` keeps the ended partial and asks for a re-read; `turn.started` then replaces `n.turn` with the new
  turn unconditionally, and the rows render only `view.turn`. Problem: after a normal end the server sends the next
  queued message at once (`genesis/chat/manager.py:1358` `_after_turn`, 60-05 §6), and `useLiveTurn` sends the "sent
  after the turn" steers on the same `turn.ended` (`live/hooks.ts:135`). When that turn's `turn.started` arrives before
  the `GET` answer (both are a local round trip), the view holds neither the old partial nor its stored row until the
  snapshot comes: the previous reply vanishes for one or more frames and then reappears (the flash L-138 forbids). The
  user row of the queued turn is missing too until the same read. No test covers `turn.ended` → `turn.started` → snapshot.
  Fix: in `turn.started`, when `v.turn?.ended` is set and `v.messages` lacks `v.turn.ended.message_seq`, keep the ended
  partial in a `settling: LiveTurn | null` field of `SessionView`; render it before the outbox with its own
  `turn:<turn_id>` key; `fromSnapshot` drops it (the snapshot holds the row). Add a unit test with the store subscription
  check used at `live.test.ts:149-166` (no state lacks both the old partial and row 2), and the MutationObserver variant.
  If skipped: every queued message and every "sent after the turn" resend can blink the previous answer out, the exact
  case the queue (60-05/60-11) makes common.

### Minors

- **m1 — Replayed frames fire their events twice** (`web/src/features/chat/live/store.ts:151-160` and `:202-212`).
  What: a frame applied while a read is in flight is dispatched to the `on()` listeners and kept in the buffer; after
  the snapshot it is applied again and `run()` dispatches it again. Problem: a `permission.request`, `turn.started`,
  `resolve.note`, `session.changed` or `turn.ended` whose `seq` is above the snapshot's (it was published between the
  server building the snapshot and the client receiving it, a common window while chunks flow) reaches every listener
  twice. Today the effects are idempotent or cheap (double query invalidation, an extra Resolve re-read, the announcer
  setting the same text), but the replayed `turn.ended` also clears `useLiveTurn`'s `steersRef` (`live/hooks.ts:131-132`)
  a second time, and 60-10/60-11 will add listeners here. Fix: buffer `{frame, dispatched: accepted}` and drop the
  `event` effects of already-dispatched frames in `applySnapshot`; a test: a `permission.request` during an in-flight
  read, `seq` above the snapshot, reaches a listener once.
- **m2 — The silence watchdog never doubles when the replacement socket says `hello`**
  (`web/src/features/chat/live/socket.ts:209`; the test `live.test.ts:292-309` asserts the reset).
  What: any frame resets `silenceWindow` to 20 s. Problem: the doubling exists for a server that accepts, says `hello`,
  acks and then sends nothing (its status loop stuck): each replacement's `hello` resets the window, so the tab replaces
  its socket every 20 s for ever, each time re-receiving up to 16 `watch_ack` snapshots of 100 rows. KiroCrew's rule,
  which §1 cites, resets the streak only when a socket has been live since it opened for a whole window
  (`KiroCrew/website/src/utils/socketSilenceWatchdog.ts` `check()`). Fix: on a frame re-arm with the current window;
  reset `silenceWindow` to 20 s only when the socket has been open and delivering for a full window (for example in a
  timer armed at `hello`, like `healthyTimer`); change the test so `open()` (hello) after a silent replacement keeps 40 s.
- **m3 — A socket opens with no session when the views leave during a reconnect wait**
  (`web/src/features/chat/live/socket.ts:151-162, 181`). What: with `watched` at 0 and `ws` null (a reconnect
  pending), `changed()` neither cancels the reconnect nor arms the close timer; `connect()` does not check `watched`.
  Case: the server restarts while the Chat page is open, the person goes to Runs within the 1–1.5 s backoff; after the
  1.5 s grace the reconnect opens a socket that watches nothing and stays open (and re-opens after each silence) until a
  chat view mounts and unmounts again. Fix: in `changed()`, when `watched.size === 0` clear `reconnectTimer` and set
  `idle`; or at the top of `connect()` return to `idle` when nothing is watched.
- **m4 — More than one live region: the gap and "Reconnecting…" rows are `role="status"`**
  (`web/src/features/chat/live/parts.tsx:31`, used at `rows.tsx:117-118`). Problem: `role="status"` is an implicit
  polite live region, so a screen reader announces "Reconnecting…" on every socket drop and "Some output was missed;
  reloading…" on every gap, against §6 ("one persistent … region", "silent on … reconnect re-reads"). The test counts
  only `[aria-live="polite"]` (`thread.test.tsx:158`), so it does not see them. Fix: drop `role="status"` from
  `StatusLine` (the line stays visible), and make the test count `[aria-live], [role="status"], [role="log"]` inside the
  section (the pre-existing `McpNoticeCard` `role="status"` at `messages.tsx:35` then needs the same change or an
  explicit exception).
- **m5 — Minimap marks are 4 × 12 px targets about 14.7 px apart, and each is a tab stop**
  (`web/src/features/chat/live/Transcript.tsx:176-183`; probe run 1: 50 marks on a 733 px rail). Problem: below WCAG
  2.2 SC 2.5.8 (24 px target, or 24 px spacing), and up to 60 extra Tab stops between the transcript and the composer
  (Alt+↑/↓ already gives keyboard access). jest-axe cannot see it (no layout). Fix: give each mark a full-width hit
  area of `flex-1` with the 4 px bar drawn inside it, and `tabIndex={-1}` on the marks (keyboard users step with
  Alt+↑/↓, which the section's label can say); re-check the geometry in the probe.

### Nits

- **n1 — "Reconnecting…" is cleared by any HTTP re-read** (`reduce.ts:121-141`: `fromSnapshot` spreads `emptyView()`, so
  `down` becomes false; the field's docstring at `reduce.ts:77` says "until this session's next `watch_ack`"). A
  visibility or late-receipt re-read while the socket is still down hides the line. Fix: `down: prev?.down ?? false` in
  `fromSnapshot` and clear it in the `watch_ack` branch (`store.ts:266-279`).
- **n2 — `chatLive().ackNotification` has no caller** (`store.ts:424-431`); no card is ever acked (the base's
  `useSessionNotifications().ack` had no caller either, so `?unconsumed=true` keeps returning every row). Delete it, or
  have 60-11 wire it to the gate/terminal cards.
- **n3 — `stoppedUserSeqs` still reads `meta.turn_status`** (`steering.ts:46`, pre-existing): the server's
  `MessageMeta` already maps it to `outcome` (60-04 §4.3), so the branch is dead and contradicts "the web reads
  `meta.outcome`, never `turn_status`" (60-05 For 60-09).
- **n4 — A spike still calls the removed `ChatManager.stream_turn`** (`scripts/spikes/53-07/live_chat.py:75`). Point it
  at `tests/chat_fakes.py`'s frame reader or mark it historical.
- **n5 — A class that generates no CSS was moved into the shared `messages.tsx`** (`messages.tsx:35, 58`
  `border-warning/40`; L-123: an opacity modifier on a `var()` token yields nothing, so the MCP notice and the
  "answered by" pill have no border colour). Pre-existing in `ChatThread.tsx` at the base; use `border-warning` (60-10
  restyles these, so it may go there).
- **n6 — Some chat mutations still drop their error** (`features/chat/hooks.ts`: `useSetModel`, `useRenameSession`,
  `useReloadSkills` have no `onError`), while `useClearSession`, `useCompactSession`, `useSetMode` and
  `useResolvePermission` now call `showError`. Outside §3's list; add the same one line.

## Not checked

- The probe: not re-run by me (the session cannot start Vite); I relied on run 1's `result.json`. The 30-minute soak
  (heap before/after) was still running in your session.
- Live behaviour against a real kiro-cli and the fleet (60-12 owns it, L-111): a reload mid-turn, two tabs, laptop
  sleep, Force stop, a real queued message (M1's race in practice), both themes.
- The full backend suite (I ran the 599 tests of the changed and chat files).

## Verdict: NEEDS_CHANGES

Fix M1 with its regression test. m1–m5 should be fixed in the same round (each is a few lines plus a test); the nits
can go to 60-10/60-11.

---

# Round 2 — base 080a99a3 (genesis-review, 2026-12-28)

Reviewed `git diff 080a99a3..661c5feb` in genesis (master, local, HEAD `661c5feb`): `65b53e52` (18 source/test/script
files, +232 −47, no `web/static`, no backend file) and `661c5feb` (`web/static` only; `git show --name-only` lists no
other path).

## Gates run by me

- `cd web && npm run lint` → 0 errors, 20 warnings (the same old ones). `npm run typecheck` → clean.
  `npx vitest run` → **141 files, 2133 passed** (53.5 s).
- Stale bundle: `npx vite build --outDir /tmp/6009r2-static`, then `diff -r /tmp/6009r2-static web/static` → identical (L-089).
- **My own mutation checks.** I ran these on a copy of `web/` in `/tmp/6009r2` (script `/tmp/6009r2/mutate.sh`,
  `mutate2.sh`) and made no repo edit. With the copy unmutated, `live.test.ts` + `thread.test.tsx` → 37 passed.
  | Mutation | Result |
  |---|---|
  | M1: drop `n.settling = prev` (`reduce.ts:227`) | both "review M1" tests fail (`live.test.ts:168`, `thread.test.tsx:93`) |
  | m1: replay always pushes effects (`store.ts:211`) | "review m1" fails (`live.test.ts:192`) |
  | m2: any frame resets the window (the old code) | the silence test fails (`live.test.ts:344`) |
  | m2: the window never resets | the silence test fails (it also proves the reset, not only the doubling) |
  | n1: `down: false` in `fromSnapshot` | "review n1" fails (`live.test.ts:207`) |
  | m3: `connect()` guard off, `changed()` branch kept | 28/28 pass |
  | m3: `changed()` branch off, `connect()` guard kept | 28/28 pass |
  | m3: both off | "opens no socket …" fails (`live.test.ts:368`) |
  The m3 guards are redundant: either one makes the test pass. That is fine as a belt and braces.
- Probe: the shell refuses the probe command (it contains `--port`, which reads as a server start), and the default
  port is the forbidden 5179, so I did not re-run it. I read your `result.json` files instead, see m5 and n9.

## Round 1 findings

- **M1 — fixed.** `turn.started` keeps the ended turn in `settling` when its `message_seq` is not in `messages`
  (`reduce.ts:225-227`). `rows.tsx:83-84` renders it before the outbox with key `turn:<turn_id>`, the key that turn's
  live row had, so React keeps the same DOM node and nothing remounts. `fromSnapshot` spreads `emptyView()`
  (`settling: null`, `reduce.ts:94`), so the stored row and the dropped partial swap in one change. I traced the case
  where an older read is already in flight: the first snapshot clears `settling`, then replaying `turn.ended` and
  `turn.started` (both above the snapshot's `seq`) sets it again. The reply stays shown until the second read. Both
  tests fail under the mutation, the unit test through the store subscription and the component test through the
  MutationObserver (L-138). One residual edge case is n7. The other half of my round-1 note, the queued turn's user row
  missing until the read, does not show today: no web code renders `view.queue` (grep), so nothing appears and then
  vanishes. 60-11, which builds the queue UI, must keep the queued text on screen until its row is read.
- **m1 — fixed.** The buffer stores `{frame, dispatched: out.accepted}` (`store.ts:157`). `applySnapshot` still
  applies the replayed frame's state but runs its effects only when the frame was not dispatched yet (`store.ts:206-211`).
  A frame refused for a gap (`accepted` false) still dispatches on replay, which is correct. Mutation-checked.
- **m2 — fixed.** `openedAt` is set when the socket is created (`socket.ts:199`). A frame resets the window only after
  `now − openedAt ≥ silenceWindow` (`socket.ts:225`), which is KiroCrew's `socketSilenceWatchdog.ts` rule. The test
  covers both directions: a replacement that says hello and then nothing waits 40 s, then 80 s, and a socket that stays
  live for 85 s resets the window to 20 s. The harness clock `now.t + Date.now()` (`test/chat-live.ts:83,94`) is
  needed because the rule now compares times. Under fake timers it moves with the timers, and only differences matter.
- **m3 — fixed** (`socket.ts:173-180` and `:192-195`). Only the `changed()` branch drops the visibility subscription,
  and in practice it always runs first.
- **m4 — fixed for Chat and the stage chats.** These carry `data-*` markers and no role: `StatusLine`
  (`parts.tsx:33`), the error row (`rows.tsx:127`) and `McpNoticeCard` (`messages.tsx:35`). An HTTP error is said in
  the one polite region (`Transcript.tsx:73-80`, `announce.ts` `errorAnnouncement`, asserted in `thread.test.tsx`
  "a 409 … and a 400 …"). The section-wide count (`thread.test.tsx:192-194`) is taken on a thread that shows no gap,
  down or error line, so the role removal is what proves m4, not the count. Resolve still has live regions inside its
  transcript: m6.
- **m5 — fixed.** Each mark is a `w-6 flex-1` button with the 4 px bar drawn inside (`Transcript.tsx:191-203`). The
  number of marks is `max(2, min(60, floor((H − 80) / 24)))` (`:150`), where 80 px is the rail's `top-4` + `bottom-16`.
  The marks have `tabIndex={-1}` (`:196`), and the nav's name tells the keyboard user about Alt+Up/Down. `activeShown`
  (`:156`) marks the shown mark nearest the turn on screen as current. Probe r4 (`result.json`): at 1280 and 1440 px
  there are 28 marks on a 685 px rail, min height 24, width 24, 0 Tab stops; the rail ends at 701 and the bell starts
  at 713; Alt+↑/↓ and a mark click work, the minimap is hidden at 1024, and there is no sideways scroll. The `max(2, …)`
  floor gives marks under 24 px only when the scroll area is shorter than 128 px, which is not a real layout.
- **n1 — fixed** (`reduce.ts:146`, `store.ts:204,282`; mutation-checked). **n3 — fixed** (`steering.ts:46`). The server
  maps `turn_status` to `outcome` in `wire.py:276-281`. The one fixture that keeps `turn_status`
  (`snapshot-cards.json:62-63`) carries `outcome: "stopped"` too, which is the server's shape. **n4 — fixed**
  (`scripts/spikes/53-07/live_chat.py:3-4`). **n5 — fixed** for the two classes moved into `messages.tsx` (`:35, :58`).
  **n6 — fixed** (`hooks.ts:28, 90, 151`). **n2 — open by agreement** for 60-11.

## Round 2 findings

### Minors

- **m6 — Resolve's transcript still holds live regions, and virtualization now re-mounts them**
  (`web/src/features/run-detail/components/resolve/ResolveTab.tsx:267` `ResultCard` `role="status"`, passed in as the
  `result` tail row at `:516-517`; `:188` the proposal card's failed error `role="alert"`, rendered through `after()`
  rows). Both roles predate 60-09 (base `e6923f6d` lines 265 and 188). What is new: they now sit inside the virtualized
  `Transcript`, which unmounts a row when it scrolls out of view and mounts it again on return. Most screen readers
  announce a `role="alert"` when it is inserted, so scrolling back past a failed proposal says its error again.
  `role="status"` on insertion is announced by some screen readers and not others. This goes against §6's "one
  persistent region" in the one surface the m4 test does not render. The ResultCard's text is worth announcing once
  (the result of an action the person confirmed), so dropping the role without a replacement would lose that.
  Smallest fix: drop both roles, say the result ("Accepted · the run continues") and a proposal failure once through
  the transcript's polite region (the same pattern as `errorAnnouncement`), and add the section-count assertion to a
  Resolve test. Not blocking. The case is rare (a failed proposal, a screen reader user scrolling back), so it can go
  to 60-10 or 60-11 with the Resolve restyle.

### Nits

- **n7 — `settling` holds one turn** (`reduce.ts:227`). Suppose two turns end and a third starts before any snapshot
  lands, for example a queued turn that fails at once. The second ended turn then replaces the first in `settling`,
  and the first reply vanishes until the read. This needs a whole turn to end within one local round trip, so it is
  rare. A list keyed by `turn_id`, pruned by `fromSnapshot`, would close it. Leave it for 60-11's queue work.
- **n8 — The error announcement starts with an empty "seen" set on every mount** (`Transcript.tsx:48, 73-80`).
  Navigating back to a session whose store still holds an undismissed error announces it again. The same applies when
  `sessionId` changes on a mounted transcript, where the new session's old errors are said. Two identical error texts
  in a row are not re-announced, because `setText` gets the same string. Seed the seen set with the keys present at
  mount, and add a counter or a zero-width toggle when the text repeats.
- **n9 — The 30-minute soak ran on the round-1 build, not on `65b53e52`.** The soak's `result.json` was written at
  13:08 and its end state shows the old minimap (12 px wide, 60 marks, rail bottom 749). `65b53e52` was committed at
  13:32. Probe r4 (13:30) does exercise the new minimap. The round-2 change on the streaming path is small: one
  `LiveTurn` kept until the next snapshot, and effects skipped on replay. I see no new retention, and the soak's heap
  slope (+0.1 MB per 25 turns, DOM flat at 500) fits the stored rows growing. Say in the As built that the soak covers
  080a99a3, or re-run it once before 60-12.
- **Hand-off, not a finding of this diff:** `features/chat/cards.tsx:43, 115, 155` still use `border-warning/40`,
  `border-danger/40` and `border-warning/50` (since 27-08). These have the same L-123 problem n5 fixed; 60-10 restyles
  these cards.

## Checklist delta (round 2)

- [OK] L-138 — the M1 race now draws no frame without the previous reply. Unit and MutationObserver tests both fail
  under the mutation.
- [OK] L-123 for the moved classes (n5). [OK] L-109 (n3: the web reads only `outcome`). [OK] L-083 (the tests use the
  server's meta shape). [OK] L-089 (bundle commit alone and fresh). [OK] L-129 (new test text is "PRB" only).
- [OK] ADR-093 and ADR-097 — the minimap buttons stay plain `<button>`s and use token classes only (`bg-border-strong`,
  `bg-primary`).
- [VIOLATION → minor] §6's one-region rule in Resolve (m6). Everything else in the round-1 checklist is unchanged: the
  diff touches no other area, and there is no backend change.

## Not checked (round 2)

- I did not run the probe myself (see Gates). I relied on `phase60-09-r4/result.json` and `phase60-09-soak/result.json` (n9).
- No backend gate: the diff changes no backend file.
- Live behaviour on the fleet, a real kiro-cli and a real screen reader (VoiceOver/NVDA for m4, m6 and n8): 60-12 owns
  these (L-111).

## Verdict (round 2): SHIP

M1 and m1–m5 are fixed. Each fix has a regression test, and I confirmed each test fails under the mutation that
undoes its fix. The remaining items are minor or nits: m6 (Resolve, a pre-existing role made worse by
virtualization), n7–n9, n2 and the `cards.tsx` classes. They should go to 60-10/60-11 and to the As built's hand-off
list; none blocks 60-09.
