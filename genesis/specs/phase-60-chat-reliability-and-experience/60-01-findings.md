# 60-01 — Findings: chat turns that stop mid-work, and a chat experience with KiroCrew's functions

> **Status:** DONE (spec) — Q&A with the user 2026-12-26; decisions D1–D18 in §7, research in §6. D14 recorded
> 2026-12-27 from 60-02's As built; D15 decided 2026-12-27; D16 and D17 2026-12-28; D18 2026-12-29.
> Parent: `specs/phase-60-chat-reliability-and-experience.md`. ADR drafts: `adr-drafts.md`. Phase 59 (test-suite
> speed) is proposed separately, so this phase takes 60.

---

## 1. The ask (user, 2026-12-26)

1. **Fix:** in every chat surface (the Chat page, the chat in each feature stage, the Resolve chat on a run's
   escalation) the agent's output stops mid-turn; the user has to ask "what happened?" to get the rest.
2. **Enhance:** give Genesis chat the functions of KiroCrew's chat screen: thinking in a small collapsible block, each
   tool call on its own line with a status icon (KiroCrew: a dot in a circle when done) and the file or document it
   touched, quoting a response, sub-agent cards with a details side panel, the animations. Take the functions, not
   the look: the screen stays native to Genesis and follows its design system.

## 2. Evidence: why turns stop (read-only forensics, 2026-12-26)

Method: Python `sqlite3` read-only connection + `Connection.backup()` into `/tmp` copies of each instance's
`genesis.db`; Kiro's own session records under each instance's `kiro-home/chat/sessions/**/messages.jsonl`; the
instance logs. Instances: main (:8760, `~/.genesis`), userb (:8761), demo-v1 (:8762,
`~/.genesis-fleet/instances/demo-v1/state` — running, although `context/state/current.md` says demo is gone).

| Instance | Assistant turns | Turns ≥ 290 s | Kiro `stopReason` of those | Stored `meta.turn_status` |
|---|---|---|---|---|
| demo-v1 | 58 | **6** (299.995–300.008 s) | `cancelled` (6 of 6) | none |
| main | 61 | 0 (max 261 s) | — | 1 (a user Stop, 2026-12-14) |
| userb | 0 | — | — | — |

- All six cut turns are stage chats: 3 `technical_design` (session `c-e6c94c4a`, 2026-12-18), 3 `feature_breakdown`
  (`c-83bcb98c`, 2026-12-20). They are the heaviest turns: 33–95 tool calls each, batch edits or research over a whole
  document. Each ends mid tool call (stored tool updates `failed`: "cancelled before it ran" / "This operation was
  aborted") or while still reasoning; one stored reply is empty (all its 16.6K chars were `Reasoning`).
- `run_resolve` turns: max 91 s (demo-v1), 49 s (main). `read_only` chat: max 32 s / 62 s. No cut-off found there.
- Kiro's record holds exactly the text Genesis stored (answer + thought chars match per turn), and ends each of the six
  with `stopReason: "cancelled"` within 0.1 s of Genesis's stored time. The agent did not stop on its own and no output
  was lost in transport or storage: **Genesis cancelled the turn**.
- The 300 s cancel writes no log line (Genesis or Kiro). Kiro logged 1–2 more tool calls per cut turn than Genesis
  stored (count only; cause not traced).

**Mechanism** (code, genesis v0.86.1):
- `chat_turn_timeout` = 300 s (`genesis/runtime/settings.py:63`, env `GENESIS_CHAT_TURN_TIMEOUT` `:292`), passed as
  the SDK `turn_timeout` (`genesis/chat/manager.py:344`): a wall-clock ceiling on the whole prompt, tools included
  (`packages/kiro-agent-sdk/src/.../timeouts.py:75`, `TurnWatch`). On expiry the SDK sends `session/cancel` and returns
  an error result `timeout_ceiling` (`session.py:427-429`). Other SDK ends: `timeout_silent` (600 s without a frame),
  `timeout_tool_stall` (300 s without a tool update) (`timeouts.py:20-21`), `process_died`.
- The partial answer is stored as a normal reply: `meta` only for a user Stop / `code == "cancelled"`
  (`manager.py:584`), by decision (53-07 As built, deviation 6, "timeouts are not a Stop"). No error text, stop reason
  or timeout marker is stored.
- The web never shows a failed turn: `buildTranscript` ignores `error` events (`web/src/features/run-detail/
  conversation.ts:14-22,206`); the `ResultChip` ("Turn failed") is hidden by `hideResultChip`
  (`features/chat/ChatThread.tsx:102,121`); nothing renders `agent.result.ok === false`. A 409 (turn already running)
  or 400 (prompt too long) on send becomes a synthetic `error` that is never shown (`features/chat/hooks.ts:196`).
- The Kiro session keeps its context, so "what happened?" lets the agent read its history and carry on: the symptom.

**Further defects of the same family** (code review, not seen in the data):
- **Live view lost on unmount, no replay.** `useChatTurn` keeps the live events in component state; leaving the page,
  switching session (`ChatPage.tsx:67` keys the thread) or closing the Resolve tab drops them, while the turn runs on.
  The assistant row is written only at turn end (`manager.py:565-590`), and `/messages` has no replay; a re-send gets
  the swallowed 409. Resolve's notification stream has no reconnect and a silent `catch {}` (`lib/api/chat.ts:97-99`).
- **A closed stream cancels the turn.** Reload, tab close, sleep or a network drop closes the SSE; the shielded
  `finally` cancels the Kiro turn and stores it as Stopped (53-07 deviation 4). No resume.
- **Tool phases render blank.** Chat passes `showTools={false}` (`ChatThread.tsx:102,121`; 53-10 "chat already hides
  tools"); v3 turns often call tools before any text, so the thread shows nothing (not even "Thinking…",
  `ChatThread.tsx:331`) for the whole tool phase.
- **Non-`end_turn` stop reasons read as success** (`stopReason` `max_tokens`/`refusal` → `ok:true`, `session.py:419`;
  `turn_end` frames dropped, `_STATUS_KINDS` `session.py:53`). Not seen in recorded fixtures.
- **No follow while text grows.** `Conversation.tsx:59-61` scrolls only when the item count changes; its `onScroll` is
  on a non-scrolling inner div, so "Jump to latest" never appears.
- Smaller: plans (`PlanUpdate`) never mapped (`chat/events.py:23-47`); non-text chunk blocks dropped
  (`updates.py:43-57`); a bad SSE JSON frame skipped silently (`lib/api/chat.ts:157`); mid-turn compaction not shown;
  per-chunk full re-render + markdown re-parse (`hooks.ts:188-190`); after reload text/tool interleaving is flattened
  and text before and after a tool call runs together (`conversation.ts:16-22`, `manager.py:586`).
- Tests: no test of a mid-turn timeout, an unmount mid-stream, a 409 on send, a stream ending without `agent.result`,
  or of the UI showing an error; fixtures are short turns ending `end_turn`/`cancelled`/`error`.

## 3. Genesis chat today (genesis v0.86.1, read-only survey 2026-12-26)

- **One implementation, three hosts.** Chat page `features/chat/ChatPage.tsx` → `ChatThread`; stage chats
  `features/features/StageArtifactWorkspace.tsx:234` (`chrome="spec"`; Spec, UX, Technical Design, Feature Breakdown,
  Test Design) and `features/workbench/StoryDesignWorkspace.tsx:76`; Resolve `features/run-detail/components/resolve/
  ResolveTab.tsx` reuses `AssistantBlock`, `LiveAssistant`, `UserBubble`, `SystemNudge`, `Composer`, `useChatTurn`,
  `useSession` and builds its own list (`:311-355`), plus `useResolveStream` for the Genesis-authored first turn over
  `GET /chat/sessions/{sid}/notifications/stream`.
- **Path.** `POST /api/chat/sessions/{id}/messages` (SSE, `api/chat.py:337-358`, sse-starlette default 15 s ping) →
  `ChatSession.stream_turn` (`chat/manager.py:484`, `_pump` task + queue) → kiro-agent-sdk `Session.prompt` → ACP
  `session/update` → `translate()` (`updates.py:147`) → wire events `agent.message`, `agent.thought`,
  `agent.tool_call`, `agent.tool_update`, `agent.result`, `error`, `user.steer`, `session.notice`, `session.status`
  (+ `permission.*` copilot, `resolve.*` Resolve) → `readSse` (`lib/api/chat.ts:133-172`, CRLF/LF, L-018) →
  `liveEventsToRunEvents` → `buildTranscript` → `groupTurns` → `TurnView`/`AssistantAnswer`. Stored in
  `chat_messages(seq, session_id, role, content, events, usage, ts, meta_json)`; user row at turn start, assistant row
  once at turn end.
- **Renders:** thinking (`ThinkingTimeline.tsx`, opens while live, collapses at end); markdown (`MarkdownView`);
  per-message copy; credits (`CreditBadge`, `AnsweredBy`); context % meter; Stop + steer ("sent during the turn",
  "Stopped"); model picker, Clear, Compact, Export `.md`, image attach; slash palette; session list (Chat page only);
  `mcp_failed` notice (not stored); Resolve proposal cards. **Not rendered:** tool calls (hidden), file names in the
  thread (only `SessionOutputs` below it), sub-agents, plans, errors/stop reasons. Motion: cursor pulse, loading dots,
  thinking pulse ring, `anim-fade-up` on the empty state.

## 4. KiroCrew's chat (reference; github.com/kirodotdev/KiroCrew @ `369b695dd5`, read-only survey 2026-12-26)

Paths: `W/` = `website/src/`, `B/` = `src/kiro_crew/dashboard/`. Stack: React 18 + Redux Toolkit + TanStack Query,
Radix, Tailwind 4, lucide-react, framer-motion, react-markdown (+gfm, math, katex, DOMPurify, mermaid), highlight.js in
a worker, `@pierre/diffs`, xterm. Backend: aiohttp gateway, kiro-cli over ACP (`B/chat_runner.py`, `B/chat_turn/*`).

### 4.1 Keeping output (the parts that bear on §2)
- **Progress checks first, a high wall-clock backstop second.**
  - Progress checks (`src/kiro_crew/acp/client_timeouts.py`): `_STALE_TURN_TIMEOUT` 90 s of no data once streaming
    began; `_TOOL_STALL_TIMEOUT` 720 s (600 s longest legal silent native tool wait + 120 s) after a tool dispatch with
    no frame of any kind (progress frames reset it); `_COMPACTION_FAILED_TURN_BUDGET` 60 s of silence after a failed
    compaction; `_CANCEL_GRACE_SECS` 10 s.
  - Backstop: `agent.chat_turn_timeout_secs`, default **14 400 s (4 h)** (`config/sections_agent.py:1156-1170`,
    `constants.py:312` `CHAT_TURN_TIMEOUT`), clamped to 300 s–86 400 s and never disableable
    (`config/sections_limits.py:61-62`); described as "a runaway backstop", sized to the longest turn their budgets
    produce (a 90-min test command + fix + re-run, or a 2 h sub-agent wave). Settings → Chat → Advanced "Turn Time
    Limit", plus a per-session override from the session menu (`website/src/components/SessionTurnLimitMenu.tsx`,
    presets 30 min–24 h, `turn_dispatch.resolve_turn_limit`). Enforced by the dispatch (`dashboard/turn_dispatch.py`
    `_bounded_turn`); the ACP transport wait is sized 60 s above it so the dispatch fires first and the user gets the
    card, not a raw transport timeout (`client_timeouts.py` `_PROMPT_TIMEOUT_MARGIN_SECS`, `turn_limit.py`). Time spent
    waiting for a background-turn slot does not count (`hold_turn_limit`).
  - On expiry: an error row of kind `turn_timeout` with "⏱ This turn hit the N-minute/hour limit and was stopped. Work
    already written to disk is still there — nothing was rolled back. Send a message to continue from where it
    stopped." plus how to raise the limit (`turn_dispatch.py:435-510`); if Kiro did not acknowledge the cancel, the
    card warns not to resume until the session is idle. `ErrorCard.tsx:173-179,1286-1314` renders it with a "Change
    turn time limit" button (this session's picker + a link to the global setting). A log line names the ceiling hit.
  - Sub-agents have no wall-clock deadline by default (`DEFAULT_SUBAGENT_TIMEOUT_SECS = 0`).
  - (The first read-only survey said KiroCrew had no ceiling; corrected 2026-12-26 from the code above.)
- **The turn is a server task independent of any client** (`B/chat_api/chat_send.py` `slot.task`); a closed tab or
  dropped socket does not cancel it.
- **Live frames are best effort; every loss path ends in a snapshot re-read.** `GET /api/chat/slots/{slot}` returns
  the in-flight reply as a trailing `streaming` row carrying the same `seq`/`gen` as live chunks; the client keeps a
  replay floor (`chatSlice.ts`), drops duplicates, inserts a visible `[N chunk(s) missed]` on a gap. Triggers:
  reconnect (`hooks/websocket/reconnectCatchUp.ts`), tab return (`paneResync.ts`), a socket silent 20 s
  (`utils/socketSilenceWatchdog.ts`, 5 s status frame), rows not moving for 100 s while running
  (`rowDeliveryWatchdog.ts`), an idle slot with no `_done` (`idleRowRefresh.ts`), reload (`store/chat/slotSwitch.ts`).
  Frames are held behind the connect snapshot (`B/ws_snapshot_hold.py`).
- **Partial output is persisted** at each segment cut; a turn marker (`B/chat_turn/turn_marker.py`) written before
  dispatch turns a process death into an interruption row with Resume. Reasoning is neither persisted nor refetchable.
- **Abnormal ends are rows, not silence:** `ErrorCard`, `RecoveryCard` (synthetic continuation prompts for stale, tool
  stall, connection, empty response, compaction), `StopEventCard`, `LimitContinueRow`, `CompactionCard`; failure is
  told from a routine finish by a structural error row (`hooks/turnError.ts`); interrupted sessions are labelled in the
  sidebar.
- Transport: one WebSocket `GET /api/ws` (+ an SSE variant of send with 30 s keepalive and a 120 s write deadline);
  send POST timeouts 10 s / 40 s with an indeterminate "response-late" outcome (`chat-core/transport/sendTurn.ts`).

### 4.2 Rendering
- **Thinking** `pages/chat/ThinkingBlock.tsx`: collapsed by default; while streaming the collapsed row shows a one-line
  live tail (≈200 chars, left fade); body with an accent rail, max 360 px, auto-follow, copy; tense-aware label.
- **Tool calls** `ToolCallLine.tsx`: running `LoaderCircle` spin → done `CircleDot` → rejected `CircleSlash` /
  denied `CircleAlert` / awaiting approval `Lock`; the title is built from the arguments (`W/utils/toolCallTitle.ts`
  with a Python mirror and a shared fixture: `Read file 'x'`, `Search for 'foo' in src`); hover tip with the full
  command; elapsed clock for shell; image thumbnails; `CollapsibleToolGroup.tsx` folds a run into "N tool calls" /
  "Worked through N steps"; `ToolDetails.tsx` Input/Output and Formatted/Raw.
- **Files:** per-turn file-change chips and diffs (`FileChangeChips.tsx`, `DiffBlock.tsx`, `DiffPanel.tsx`), side
  panel Changes/Files tabs.
- **Sub-agents:** `SubagentRunCard.tsx` inline card (state glyph, counts) → side panel `ActivityViewer.tsx` per agent:
  status, model, input, thinking, streaming output, approve/reject, cancel, credits, last tool; `SubagentToolCalls.tsx`;
  `SubagentProgressBar.tsx` chip above the composer.
- **Plans:** `TaskProgressBar.tsx` live checklist. **Approvals:** permission rows + `ToolApprovalCard`.
  **Questions:** `ElicitationCard`. **Compaction:** `CompactionCard`.
- **Markdown:** tables with copy as Markdown/CSV and widen; KaTeX and mermaid lazy; file-path chips; incomplete
  trailing table withheld while streaming; code blocks with worker highlight, sticky header, wrap, copy.
- **Per-turn footer:** duration, model, credits.

### 4.3 Interactions
- **Quote:** whole message, or select text → Quote (blockquote into the composer, `meta.quote` → `QuoteCard` with
  author, time, excerpt, click to jump) or Ask (opens a Side Chat) (`chat-core/composer/messageQuote.ts`,
  `selectionActions.ts`).
- Copy as Markdown / rich text / link; regenerate with versions; edit and resend; rewind; fork / merge back;
  continue / limit-continue.
- **While running:** steer, or queue for the next turn (cards: cancel, edit, reorder); steer retract; staged Stop →
  Force stop → reset.
- **Composer:** attach by picker, drag-drop, paste; `@` file mentions; `/` menu; `!` terminal command; model, agent and
  effort pickers; context bar; ↑ prompt history.
- **Long chats:** custom virtualizer (`hooks/virtualizer/useVirtualChat.ts`), follow controller that never yanks a
  reader who scrolled up (`FollowController.ts`), jump pill, turn minimap, "where you left off".
- **Sessions:** search (global and in-chat), rename + auto-title, pins, folders, close with undo, export/import.
- Notifications: turn-done chimes, OS toasts, unread marks. Keyboard shortcut registry. Voice dictation, TTS, terminal,
  git panel, crew windows, remote gateways.

### 4.4 Motion and accessibility
- `hooks/useSmoothStream.ts`: constant-latency jitter buffer (lag 0.4 s, 50–600 chars/s, ≈30 renders/s);
  `components/markdown/streamingEffects.ts`: trailing-word glow, per-character fade on the live tail, blinking caret
  (`styles/chat-transcript.css` `.streaming-glow`, `.streaming-caret`, `.ft-word`, `.ft-block-reveal`); thinking icon
  pulse; tool spinner; framer-motion spring on disclosures; side-panel slide (0.4 s); `typing-dots`; approval glow;
  stream flush held during UI animations (`lib/streamHold.ts`).
- Reduced motion: `MotionConfig reducedMotion="user"` and `prefers-reduced-motion` blocks (caret static, glow and
  reveal off).
- One persistent `sr-only` `aria-live="polite"` region (`pages/chat/TranscriptLiveRegion.tsx`) announcing only a
  settled reply or the error a turn ended in (`hooks/useTranscriptAnnouncement.ts`), never per chunk.

## 5. Gap and fit

Functions KiroCrew has that Genesis lacks: §4.1 (all), tool lines + groups + details, file chips/diffs, sub-agent
card + panel, plans, error/recovery/stop/compaction cards, quote/Ask, copy variants, regenerate, edit-resend, rewind,
fork, continue, queue, staged stop, drag-drop/paste/`@` mentions, effort/agent pickers, virtualization + follow +
jump + minimap, session search/rename/pins/export, notifications, smooth streaming + tail effects, the live region.

Out by rule or fit (D1): terminal and `!` commands, the file editor and git panel (ADR-031: chat is read-only);
voice dictation/TTS, crew windows, remote gateways (no Genesis counterpart).

Constraints any build must honour: ADR-031/033/034 (read-only chat, sandbox writes only), ADR-045 (mirror the Kiro
CLI/ACP surface), ADR-086 (v3 under Genesis's KIRO_HOME), ADR-027 (stack; a new dep such as framer-motion is a
decision), ADR-093/097 (shared controls, tokens, page parts), ADR-032 (real credits), L-015 (heavy libs lazy), L-018,
L-118 (SSE cancellation), L-093 (store before announce).

## 6. Research (2026-12-26)

- **WebSockets get no CORS.** Browsers send no preflight and enforce no cross-origin policy on a WebSocket handshake;
  they do send an `Origin` header, and a server that does not check it can be driven from any page the user opens
  (cross-site WebSocket hijacking) ([websocket.org: CORS](https://websocket.org/guides/troubleshooting/cors/);
  [OWASP cheat sheet explained](https://hetmehta.com/posts/websocket-security-guide/)). Starlette/FastAPI do not check
  `Origin` on `websocket` routes by themselves, so Genesis must (D3 (6)).
- **Uvicorn's WebSocket support needs a library.** Plain `uvicorn` (Genesis pins `uvicorn>=0.30`, `pyproject.toml:54`)
  serves WebSockets only when `websockets` or `wsproto` is installed; the dev venv has `websockets` transitively,
  `wsproto` not (checked 2026-12-26). D3 (7) declares it directly.
- **CSS springs without a library.** `linear()` takes a list of stops sampled from a spring curve, which gives spring
  motion in pure CSS ([Chrome: physics-based easing](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/physics-based-easing);
  [Josh Comeau: springs in native CSS](https://joshwcomeau.com/animation/linear-timing-function/)). Basis of D7 (1).
- **TanStack Virtual has a chat mode.** `anchorTo: 'end'` keeps prepended history stable and the bottom pinned while
  the last item grows; `followOnAppend` follows only when the reader is at the end (`scrollEndThreshold`);
  `isAtEnd()` drives a "jump to latest" control; keys must be stable ids (`getItemKey`), heights measured with
  `measureElement` ([TanStack Virtual: Chat](https://tanstack.com/virtual/latest/docs/chat)). Basis of D7 (2) and
  D4 item 14. Content was rephrased for compliance with licensing restrictions.
- **`permission_timeout` rides on the chat ceiling.** `genesis/chat/manager.py:351` sets the copilot permission wait
  from `chat_turn_timeout` (300 s). Removing the ceiling (D2) must give it its own value (umbrella §10).

## 7. Decisions

| # | Decision | Reason |
|---|---|---|
| D1 | **Scope:** one phase with two goals. (1) Fix the cut-offs in all three surfaces (Chat page, stage chats, Resolve): a turn is never cancelled while the agent is still working, every abnormal end is shown and can be continued, and a reload or page switch never loses the live reply. (2) Rebuild the chat display and interactions to KiroCrew's functions in Genesis's own look. KiroCrew's list (§4) is a menu, not a copy-everything list: the items in §5 "out by rule or fit" are left out; the rest is ranked with the user. | User, 2026-12-26: confirmed the restatement and the menu approach ("yes"). |
| D2 | **Turn limits follow KiroCrew (§4.1).** (1) The 300 s chat ceiling goes. (2) *(Amended by D13: the silence check stays 600 s.)* Progress checks end a stuck turn: no frame for 90 s once the agent has started answering; a running tool with no frame of any kind for 720 s (any tool progress frame resets it); 60 s of silence after a failed compaction. They replace the SDK's chat values (600 s silent, 300 s tool stall); the build checks each against kiro-cli 2.37.1's real frames, especially a long Appian MCP call that sends no progress (L-117). (3) A wall-clock backstop, default **4 h**, clamped 5 min–24 h, never disableable: a global setting in Settings, plus a per-session override; the SDK's transport wait sits above it so the backstop always fires first. (4) Any limit that ends a turn leaves a stored, visible card naming the limit ("This turn hit the 4-hour limit and was stopped. Work already written is still there; nothing was rolled back."), with Continue and "Change turn time limit"; if Kiro did not acknowledge the cancel, the card says to wait until the session is idle. (5) A log line records every limit hit. Chat only: workflow agent nodes keep their own timeouts. This reverses 53-07 deviation 6 ("timeouts are not a Stop") for chat. | User, 2026-12-26: "kirocrew" (chose KiroCrew's design and its 4 h default over a 30 min default). |
| D3 | **Chat turns outlive their viewers, delivered over one WebSocket (KiroCrew's model, §4.1).** (1) A chat turn is a server task independent of any browser: closing the tab, reloading, sleeping or a dropped connection never cancels it (reverses 53-07 deviation 4; only Stop and the D2 limits end a turn). (2) Chat's live delivery moves from the per-send SSE stream to one WebSocket under `/api` (ADR-028), for all three surfaces, including Resolve's Genesis-authored first turn (today `GET /chat/sessions/{sid}/notifications/stream`); sending becomes a POST that returns a receipt. Run Detail and every other live view keep SSE. (3) Every chunk carries a per-session `seq` and a server-generation id; the session read returns the in-flight partial reply with the same `seq`, the client keeps a replay floor (duplicates dropped, a gap shown as a visible marker), and frames are held behind the connect snapshot so nothing falls between the read and the first live frame. (4) Every loss path ends in a session re-read: reconnect, tab return, a silent socket (a server status frame every few seconds + a client silence watchdog), a running turn whose rows stopped moving, a session reported idle with no turn-end frame. Client reconnect with capped, jittered backoff. (5) The reply is persisted as it streams (at segment cuts), and a turn marker written before dispatch turns an app restart mid-turn into a stored "interrupted" card with Resume. (6) Because Genesis ships no auth (ADR-026) and browsers apply no CORS to WebSockets, the upgrade **must** refuse a foreign `Origin` and a non-loopback `Host` (cross-site WebSocket hijacking), with a negative test. (7) The WebSocket library is declared directly in `pyproject.toml` (`websockets` is in the venv today only transitively; plain `uvicorn` does not pull it in). An ADR draft is likely (chat transport + turn independence); decided with the user later. | User, 2026-12-26: chose (b) the WebSocket over (a) keeping SSE with a join-from-event-N stream. |
| D4 | **The In list (KiroCrew's functions, Genesis's look).** Display: (1) tool-call lines (running spinner → done dot-in-circle; failed/denied icons), a title built from the arguments naming the file, document or Appian object, runs folded into "N tool calls", an Input/Output view; (2) thinking collapsed with a one-line live tail; (3) abnormal-end cards: error, turn limit, stopped, interrupted, compaction (D2, D3); (4) *(amended by D15: from kiro-cli's `todo_list` tool)* a live plan checklist (the SDK's `PlanUpdate`, dropped today); (5) per-turn file chips, with a before/after diff for a stage chat's document edits; (6) sub-agent card + side panel (input, thinking, output, tool calls, credits) — subject to Genesis chat agents being allowed Kiro's sub-agent tool (a later decision); (7) per-reply footer: duration, model, credits; (8) markdown: tables with copy as Markdown/CSV, highlighted code with copy, an incomplete trailing table held back while streaming. Interactions: (9) quote a whole reply or a selection into the composer, shown as a quote card that jumps to the source; (10) copy as Markdown or rich text; (11) regenerate with versions, edit and resend, rewind, fork — rewind and fork subject to a probe of kiro-cli 2.37.1's v3 engine; (12) steer or queue while a turn runs (queue cards: edit, reorder, cancel), staged Stop → Force stop; (13) composer drag-drop and paste attachments, `@` mentions of session files, ↑ prompt recall; (14) virtualized transcript, follow-the-bottom that never pulls back a reader who scrolled up, jump-to-latest pill, turn minimap; (15) session search, rename + auto-title, pins; (16) a notification when a turn finishes or fails while the user is elsewhere. Motion and accessibility: (17) smoothed streaming, fade + caret on the live tail, spring disclosures, panel slide, all honouring reduced motion; (18) one polite live region announcing only settled replies and errors. **Out:** terminal and `!` commands, file editor, git panel (ADR-031); voice and speech, crew windows, remote gateways, MCP app frames, the live browser card, Side Chat (no Genesis counterpart). | User, 2026-12-26: accepted the proposed list ("yes"). |
| D5 | **Sub-agents are enabled in chat, fail closed, behind a probe.** (1) Chat agents (every mode) get Kiro's sub-agent tool (`use_subagent`; v3 `invoke_sub_agent`). (2) A sub-agent may run only as a Genesis-projected agent whose trust equals its parent chat's or is narrower; every other target is denied (KiroCrew's model: `src/kiro_crew/acp/kas_subagent_targets.py`, `kas_subagent_rules.py`). (3) A probe on kiro-cli 2.37.1 comes first and must show: the restriction holds, with a negative control that must be refused (L-117); the child's progress reaches Genesis over ACP (enough for D4 item 6's panel: input, thinking, output, tool calls, credits); the D2 progress checks treat a running sub-agent correctly (a sub-agent call can be silent for long; KiroCrew classes it separately, `src/kiro_crew/acp/tool_silence.py`). (4) If the probe fails, D4 item 6 and this decision move to the backlog and chat trust stays as it is. (5) Needs ADR-031 and ADR-086 amendments. | User, 2026-12-26: chose (a) over (b) not now. |
| D6 | **Mockup first.** A clickable HTML mockup of the new chat in the Genesis kit (`dev-mockups/`, beside Phase 58's `b-rail-and-panel.html`; colours from the shipped `web/src/styles/tokens.css`, light + dark + at least two colour themes) is built and approved by the user before any chat web work; the web sub-specs then follow it exactly, and their review checks against it. It shows a stage chat and the Chat page; a turn with thinking, tool lines, a plan, file chips, a sub-agent card with its side panel open; a quote, the queue, the turn-limit and interrupted cards; the motion. The look must differ visibly from KiroCrew's while keeping its functions (D1). Backend work (D2, D3, D5's probe) does not wait for the approval. | User, 2026-12-26: chose (a) over (b) describing the look in words and judging it after the build. |
| D7 | **Web dependencies.** (1) Motion: no new library. CSS transitions + the existing `tailwindcss-animate`, spring-like easing through CSS `linear()`; the smoothed streaming speed is a small Genesis hook (KiroCrew's `useSmoothStream` model). (2) Virtualization: `@tanstack/react-virtual` (variable row heights). (3) Code highlighting: `highlight.js` core + a few languages (SAIL as a custom or nearest grammar, JSON, XML, SQL, Python, TypeScript, bash, HTML), lazily loaded (L-015). (4) Diffs: `diff` (jsdiff) to compute, rendered with Genesis components; a stage document diffs its visible text, not raw HTML. Versions pinned exactly at build time. | User, 2026-12-26: accepted all four (ADR-027 makes each new dependency a decision). |
| D8 | **No rewind in document-writing stage chats.** Rewind (D4 item 11) is not offered in the stage chats, which all write documents in their working folder (`feature_spec`, `ux_design`, `technical_design`, `feature_breakdown`, `story_design`, `test_design`: `fs_write` + `cwd_sandbox`, `chat/mode_profile.py:313-338`); it stays on the Chat page. Files are never restored by any chat action (no file-restore mechanism is built; the D4 item 5 per-turn copies serve the diff only). Whether edit-and-resend and regenerate, which rerun a turn the same way, are also withheld there: D9. | User, 2026-12-26: "lets disable rewind for stage chats that write documents" (rejected both restoring files and KiroCrew's leave-files-as-they-are rewind for those chats). |
| D9 | **Stage chats get no turn-rerunning actions.** Edit-and-resend and regenerate are withheld in the six stage chats too (same reason as D8: a rerun edits a document that still holds the first run's edits); fork is Chat-page only (stage chats have no session list). Stage chats keep quote, copy, steer, queue, Stop and Continue; a change is asked for in a new message. The Chat page has all four (rewind, edit-and-resend, regenerate with versions, fork). Resolve keeps what the Chat page has unless the user says otherwise (assumption stated to the user with D8; replaced by D10 (2)). | User, 2026-12-26: chose (a) over (b) keeping them with a warning. |
| D10 | **Defaults, accepted as one set.** (1) Turn limit: a global "Chat turn limit" in Settings → General → Kiro (default 4 h, D2); a session's own limit from the chat's ⋯ menu (Chat page and stage chats) and from the limit card's "Change turn time limit". (2) Resolve gets no rewind, edit-and-resend, regenerate or fork, like stage chats (a rerun could leave stale fix proposals; one session per run). (3) Session search, rename + auto-title and pins: Chat page only. (4) `@` mentions list the files in the session's working folder (a stage's documents; the Chat page's outputs and attachments). (5) Queued messages are stored server-side (survive a reload); the next sends automatically after a normal turn end; after a limit, error or interrupted card the queue waits for Continue or a send. (6) A turn that finishes or fails in a chat the user is not viewing adds a Genesis notification (new source `chat` beside schedules) and a toast; no OS notifications, no sounds. (7) Tool titles come from the call's arguments (file name, Appian object name); an object UUID is shown by name only when the local KB confirms it (L-095), else as given. (8) *(Amended by D14: no per-sub-agent figure exists.)* Each sub-agent shows its own metered credits, summed into the parent turn; real data with provenance (ADR-032). (9) Keyboard: Esc closes the side panel, Alt+↑/↓ steps turns, ↑ in an empty composer recalls the last prompt; no rebindable registry. (10) One migration m0034 (turn status + stop reason, reply segments, quotes, reply versions, session titles + pins, the queue, the per-session limit); per-turn file copies on disk in the session folder, not the DB (ADR-010), deleted with the session; the six old cut replies are not back-filled. (11) jest-axe on every new interactive part; acceptance includes a real-browser probe at 1024/1280/1440 px in light and dark (L-090) and a live stage-chat turn past 5 min on the fleet with a reload mid-turn. | User, 2026-12-26: accepted all eleven. |
| D11 | **Two new ADRs, drafted in `adr-drafts.md`, accepted at release.** **ADR-100** (amends ADR-028), chat turn delivery: a chat turn is a server task no viewer can cancel; its live output goes over one WebSocket under `/api` that refuses a foreign `Origin` and a non-loopback `Host`; every loss path recovers by re-reading the session including the partial reply; a turn ends only by Stop, its own end, a progress check or the 4 h backstop, and a limit hit leaves a stored, visible card (D2, D3). **ADR-101** (amends ADR-031, ADR-086), sub-agents in chat: a chat agent may start Kiro sub-agents only as Genesis-projected agents with trust equal to or narrower than the parent chat's, fail closed; it takes effect only if the D5 probe passes, else the draft is dropped. Every other decision stays a findings decision. | User, 2026-12-26: accepted the two-ADR plan. |
| D12 | **One release at the end.** No early patch: the 300 s ceiling stays until Phase 60 ships as one genesis release (the next minor after v0.86.1; v0.87.0 unless Phase 59 releases first), with migration m0034 and `web/static` committed. genesis-workflows, playwright-appian and the Hub site are untouched. | User, 2026-12-26: chose (b) over (a) a v0.86.2 patch (4 h backstop + the hidden failure chip shown) ahead of the phase. |
| D13 | **Amends D2 (2): the silence check uses Genesis's measured value, not KiroCrew's 90 s.** The silence check stays at the SDK's 600 s (`packages/kiro-agent-sdk/src/kiro_agent_sdk/timeouts.py:20`, sized from Phase 53 W14: the longest silence inside a healthy turn was 287 s, a large single-document write in `technical-design-analysis` `assemble`; `specs/phase-53-kiro-sdk-v3/53-02-spike-v3-wire.md` "Timings"), because a stage chat composing a long `fs_write` sends no frame meanwhile. Only if 60-02 §1.3 shows kiro-cli 2.37.1 ending a turn without the `session/prompt` result is a short check added for exactly that state (text stopped, no tool open, no result). The 720 s tool stall and the 60 s failed-compaction check stay as in D2. ADR-100's draft follows this. | User, 2026-12-26: chose (a) over (b) keeping 90 s. |
| D14 | **Amends D10 (8): no per-sub-agent credits.** 60-02 §2.5 showed the engine meters parent and child in one `turn_completion`; there is no per-child usage frame. A sub-agent's record and panel show no credit figure (`provenance: "unavailable"`); the parent turn's total, which includes the child once, is shown as for any turn. The approved mockup's footer line "incl. 2.0 from sub-agents" (60-03 rev 1) is not built. | Forced by ADR-032 (credits are metered, never estimated) and the 60-02 evidence; recorded 2026-12-27 and reported to the user with the fold-in. |
| D15 | **Amends D4 item 4: the plan checklist mirrors kiro-cli's `todo_list` tool, behind a probe** (KiroCrew's model: its checklist mirrors that tool, `src/kiro_crew/dashboard/chat_todo.py`). 60-02 §4.1 showed kiro-cli 2.37.1 never sends ACP plan frames. (1) 60-08 §2a first runs a short probe on 2.37.1 (60-02's rules, a negative control): the tool exists for a projected agent, its argument and result shapes, and that it writes nothing outside the session's working folder and the Genesis-owned `KIRO_HOME`. (2) If it passes, every chat mode's projection adds `todo_list`, and its calls become `agent.plan` frames (60-04 §3.3); ACP `plan` frames, if a later kiro-cli sends them, map to the same frame. (3) If it fails, the checklist moves to the backlog and 60-10 does not build it. | User, 2026-12-27: chose (a) over (b) building on plan frames that never arrive and (c) the backlog now. |
| D16 | **Live acceptance runs on a separate acceptance instance, not the fleet.** The candidate is installed non-editable into its own venv (uvicorn ≥ 0.52.1, `websockets`) from a detached worktree, with a copy of demo-v1's state (SQLite stores by online backup only, L-125), served on 127.0.0.1:8770 (a second one from userb's state on :8771 for A17); torn down and deleted after the verdict. main, userb, demo-v1 and the dev `.venv` are not touched until the release (60-12 §2.0). | User, 2026-12-28: chose (a) over (b) upgrading the shared venv and restarting demo-v1. The fleet runs from the dev `.venv` (uvicorn 0.51.0), so a restart would load unreleased code and run m0034 on a real store. Same day, on the user's request, the leftover servers on :8790 (`/tmp/gr-55-11`, Phase 55 review) and :8792 (dev venv, unknown) were stopped by SIGTERM; neither had child processes. |
| D17 | **60-14 fix pass after 60-12 (NEEDS_CHANGES: B1–B4, m1, m2, n1–n3), with these designs.** (1) **B2:** any turn end with `cancel_ack: "unconfirmed"` (a Stop or a limit) drops the session's client like Force stop (kiro-cli tree killed by its recorded pid, L-104; the next send reloads the session); Force stop is offered at 5 s instead of 10 s; the unconfirmed card reads "Kiro did not confirm the stop, so Genesis restarted it. The reply so far is kept." and Continue works at once (amends the "wait until this chat is idle" wording of D2 (4) and 60-10 §2.3). (2) **B4:** large diffs are computed on the server with stdlib `difflib` in a thread, returned as `hunks` with 3 lines of context (a 60-04 `ChangeDiff` addition), bounded by 5 MB per side and a 2 s budget (past either `too_large`); small changes keep the web's jsdiff path. (3) **Minors:** the model on every footer, app names in tool titles (KB-confirmed), 5 and 15 min limit presets, the `model_unavailable` card opens the chat's model selector, the working strip shows failed calls as "N failed". B1 takes both of the reviewer's fixes (keep at-end through a scroller resize; always scroll to the end on your own send); B3 replaces fixed loop-turn waits with a deadline helper. A scoped re-review follows (60-14 §3) on a copy of main's or userb's state. The agent picker the user first reported missing was not a defect: demo-v1 has no custom agents, so New chat hides it by design (54-08 D6); main shows it. | User, 2026-12-28: accepted the three fix designs ("yes"); rejected for B2 keeping the turn in soft_pending until an ack, and for B4 a browser Web Worker. |
| D18 | **Release with 60-14's m-1 open.** The Phase 60 release (60-13) goes ahead at the 60-14 head (`0c58c775`, re-review SHIP, CI #7992883 green). m-1 (the session reads as idle for up to ~8 s while Genesis kills a frozen engine) goes to `specs/backlog/phase-60-follow-ups.md` §2 for a v0.87.x patch and is named as a known issue in the release notes; n-1..n-3 and the "Kiro's history lacks the kept partial" observation go to §3–§4. | User, 2026-12-29: chose (b) releasing now over (a) a 60-15 fix pass first. |

## Context manifest

```toml
areas    = ["chat", "sdk-acp", "web-shell"]
adrs     = ["ADR-027", "ADR-031", "ADR-032", "ADR-033", "ADR-034", "ADR-045", "ADR-086", "ADR-089", "ADR-093", "ADR-097"]
lessons  = ["L-007", "L-015", "L-018", "L-093", "L-114", "L-118"]
code     = ["genesis/genesis/chat/**", "genesis/genesis/api/chat.py", "genesis/genesis/api/resolve_routes.py", "genesis/packages/kiro-agent-sdk/src/**", "genesis/web/src/features/chat/**", "genesis/web/src/features/run-detail/components/resolve/**", "genesis/web/src/lib/api/chat.ts"]
docs     = ["tracker:specs/phase-53-kiro-sdk-v3/53-07-chat-backend.md", "tracker:specs/phase-53-kiro-sdk-v3/53-10-web-experience.md"]
```
