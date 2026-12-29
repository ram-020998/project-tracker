# 60-04 — HTTP + WebSocket API contract (the API sub-spec)

> **Status:** BUILT 2026-12-27 (genesis `e0a98d60`, `ff90e02d`, `6dc29729`, local; base `49f34d3e`; review SHIP at
> round 3). SPEC-DRAFTED 2026-12-26. Repo: genesis (`genesis/chat/wire.py` new, `genesis/api/chat.py`,
> `web/src/types/chat.ts`, `web/src/lib/api/chat.ts`, `web/src/test/fixtures/chat/`). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-02 (S2).
> **This file is the one home of every chat shape** (L-109): 60-05..60-11 implement it and cite its sections; a shape
> change during the build is made here first.
> What this sub-spec builds: the wire models and frame list (`genesis/chat/wire.py`), the web types, golden fixtures,
> and the parity tests. Handlers are built by 60-05 (turn), 60-06 (socket, snapshot), 60-07 (sub-agents), 60-08
> (actions). Each new route exists from this sub-spec as a typed stub returning 501 so the web types compile.

## 1. Conventions

- Every route under `/api` (ADR-028); the web client prepends `/api` centrally (L-010).
- Errors: `{detail: str, code: str}` with the HTTP status in §6. Unknown session → 404 `session_not_found`.
- Ids: `session_id` (existing `c-…`, or `resolve-<run_id>`), `turn_id` (`t-<12 hex>`), `queue_id` (`q-<12 hex>`),
  `change_id` (`f-<12 hex>`), `child_id` (sub-agent, `s-<12 hex>`); `tool_call_id` is the engine's, accepted when it
  is one plain segment (`[A-Za-z0-9_][A-Za-z0-9_.:-]{0,199}`). Every id joined to a path is checked as one plain
  segment of an existing record (L-128); a malformed id is `400 bad_id` (`wire.ID_PATTERNS`, `wire.check_id`).
- `gen`: a random id minted when the server process starts. `seq`: a per-session integer, monotonic within a `gen`,
  carried by every live frame of that session and by the partial reply in the snapshot (D3 (3)).
- **Keys (60-04 build):** every response body and frame carries **every key** of its shape; a field written `x?` here
  is sent as `null` when absent, never omitted (one serializer, `wire.dump`). The exception is the stored-row parts of
  a message (`meta`, `usage`, `events`): rows of every age are read as stored, so their keys are optional, an old
  key passes through, and they are sent with exactly the keys they were stored with. Every model refuses an unknown
  key, so a drift fails validation (both sides parse the same fixtures, §8).

## 2. HTTP routes

### 2.1 Changed

| Route | Change |
|---|---|
| `GET /chat/sessions` | (Added 2026-12-30 by 60-11.) The Chat panel's list: each row is a session with `pinned` (60-08, pinned first) and the row marks the server decides (60-11 §6, L-109): `running` (a turn holds the session now, `ChatManager.is_busy`), `outcome` (the latest turn's, read by `manager.latest_outcome` over the session's newest 20 visible rows; `null` before any turn) and `unread` (an unread `source: "chat"` notice names the session, `ChatTurnNotifier.unread_sessions`). Web type `ChatSessionListItem`; fixture `chat/session-list.json` (recorded by `tests/test_chat_actions.py`). |
| `GET /chat/sessions/{id}` | Adds `gen`, `seq` (the session's last live seq), `turn` (§4.2, `null` when idle), `queue` (§4.4), `has_older`; `session` adds `pinned` and `actions` (below); messages carry `meta` (§4.3). New query `limit` (default 100, max 500) and `before` (a message `seq`) to page older history (D4 item 14). |
| `POST /chat/sessions/{id}/messages` | **No longer a stream.** Body `{text, images?, quote?}` (`quote` §4.5). Returns `202 {turn_id, user_seq}`; the turn's output arrives on the socket (§3). Busy → `409 turn_running`. Too long → `400 prompt_too_long`. The SSE form was only the 60-06 → 60-09 adapter; 60-09 removed it (§2.3). |
| `POST /chat/sessions/{id}/cancel` | Body `{force?: bool}`. `force:false` = Stop (`session/cancel`); `force:true` = Force stop (ends the session's kiro-cli process; the next send starts it again with `session/load`). Returns `{ok, stop_state: "soft_pending"\|"killing"\|"idle"}`. |
| `PATCH /chat/sessions/{id}` | Body adds `pinned?: bool` beside `title`. Pins: Chat-page modes only (D10 (3)); else `409 not_in_mode`. (60-08 build: a `title` is gated the same way by `actions.title`; the answer stays `{ok: true}`; a change publishes `session.changed`.) |
| `GET /chat/sessions/{id}/notifications` | `?unconsumed=true` answers `RunNotificationRow[]` (§4.9) = `{id, session_id, run_id, kind, dedup_key, payload, created_at, consumed_at}`, oldest first (the stored `chat_notifications` columns; `consumed_at` null while unconsumed). Every `payload` is read through `wire.RunNotificationPayload` (a row stored before 60-04 with `context_refs: []` reads `{}`); a row that fails the model is logged at ERROR and left out, never a 500. The web reads it after each `watch_ack` (§5 step 1) and keys a card by `id`. (Added 2026-12-28 by 60-09.) |
| `GET /notifications` | A new `source: "chat"` (D10 (6)); `link` opens the session at the turn. (60-08 build: `kind` is `turn_done` (ended `end_turn` or `stopped`) or `turn_failed` (`limit`, `error`); `link` is the session's page: `/chat/<id>`, a stage chat's stage page, Resolve's `/runs/<run_id>/resolve`; web type `Notification` in `web/src/types/notifications.ts`.) |

### 2.2 New

| Route | Body → response | Built by |
|---|---|---|
| `POST /chat/sessions/{id}/continue` | `{}` → `202 {turn_id, user_seq}`; starts a turn with the Genesis continue prompt (§4.6), stored as a user row `meta.kind="continue"`; also answers an interrupted card ("Resume") | 60-05 |
| `POST /chat/sessions/{id}/queue` | `{text, images?, quote?}` → `{queue: QueueItem[]}` (60-05 build: at most `wire.IMAGES_MAX` = 4 images, each `data` at most `wire.IMAGE_DATA_MAX_CHARS` = 7,000,000 base64 characters, else FastAPI's 422; a queued message stores them) | 60-05 |
| `PATCH /chat/sessions/{id}/queue/{queue_id}` | `{text}` → `{queue}`; `409 queue_item_sending` once it started | 60-05 |
| `PUT /chat/sessions/{id}/queue/order` | `{ids: [...]}` (the full set) → `{queue}`; `400 queue_order_mismatch` | 60-05 |
| `DELETE /chat/sessions/{id}/queue/{queue_id}` | → `{queue}` | 60-05 |
| `GET /chat/sessions/{id}/turn-limit` | → `{secs \| null, scope: "session"\|"global", global_secs, min: 300, max: 86400}` | 60-05 |
| `PUT /chat/sessions/{id}/turn-limit` | `{secs: int \| null}` (null = follow global) → same; out of range → `400 limit_out_of_range` | 60-05 |
| `GET /config/chat` / `PUT /config/chat` | `{turn_limit_secs, permission_wait_secs}` (defaults 14400, 600; umbrella §10) | 60-05 |
| `GET /chat/sessions/{id}/tools/{tool_call_id}` | → `{input, output, output_truncated, output_ref?}` (a large payload by reference, L-021; 60-08 build: `output` capped at 1 MiB, `output_ref` is always `null`, the full payload stays in the session folder) | 60-08 |
| `GET /chat/sessions/{id}/changes/{change_id}` | → `{path, kind: "text"\|"html", before, after, too_large}` (HTML as visible text, D7 (4); `before` is `null` for a create; added 2026-12-28 by 60-08: `too_large` true for a file that is not text, over 2 MiB, past the turn's 20 MiB copy budget, or gone when the turn ended, and then `before` and `after` are both `null`; a file written back to its first content is an `update` with `before == after`; added 2026-12-29 by 60-14 B4: `hunks: [{old_start, old_lines, new_start, new_lines, lines: [{op: "equal"\|"add"\|"del", text}]}] \| null`, the server's line diff (stdlib `difflib` on lines, in a thread, 3 lines of context) whenever `before` + `after` are over the web's compare limit (`limits.diff_server_from_chars` = 400,000 characters), `null` otherwise and for a create; past 5 MB of visible text on a side or the 2 s compute budget the change is `too_large`) | 60-08 |
| `GET /chat/sessions/{id}/files` | → `[{path, size, mtime}]` of the working folder (`@` mentions, D10 (4); `mtime` ISO 8601 UTC) | 60-08 |
| `POST /chat/sessions/{id}/messages/{seq}/regenerate` | `{}` → `202 {turn_id}`; adds a version to the reply at `seq` | 60-08 |
| `POST /chat/sessions/{id}/messages/{seq}/version` | `{index}` → `{message}` (switch the shown version) | 60-08 |
| `POST /chat/sessions/{id}/messages/{seq}/edit` | `{text}` → `202 {turn_id, user_seq}` (edit and resend) | 60-08 |
| `POST /chat/sessions/{id}/rewind` | `{to_seq}` (a user message: it and every later row are hidden; its text and quote return to the composer, 60-08 §6) → `{ok, hidden: int, text, quote?}` | 60-08 |
| `POST /chat/sessions/{id}/fork` | `{at_seq}` → `{session_id}` | 60-08 |
| `POST /chat/sessions/{id}/title/generate` | `{}` → `{title}` | 60-08 |
| `GET /chat/search` | `?q=&limit=` (default 20, max 100) → `[{session_id, seq, title, snippet, ts}]` (Chat-page modes only) | 60-08 |
| `GET /chat/sessions/{id}/subagents/{child_id}` | → `SubagentRecord` (§4.7) | 60-07 |

Rerun routes (regenerate, version, edit, rewind, fork) return **`409 not_in_mode`** in the six stage modes and
`run_resolve` (D8, D9, D10 (2)); one list in code decides it (`genesis/chat/mode_profile.py`), and `GET /chat/sessions/{id}`
returns `session.actions: {rewind, edit, regenerate, fork, pin, search, title}` booleans (`title` added 2026-12-28 by
60-08: rename, auto-title and `title/generate` are Chat-page only, D10 (3)) from that list so the web never
re-derives it (L-109).

### 2.3 Removed (by 60-09, with their web callers)

`POST /chat/sessions/{id}/messages` as SSE; `GET /chat/sessions/{sid}/notifications/stream` (its `run.notification`
and Resolve first-turn frames move to the socket).

## 3. The WebSocket: `GET /api/chat/ws`

### 3.1 Handshake (D3 (6))

- Refuse the upgrade (HTTP 403 before accept) unless **`Origin`** is one of the app's own origins for the bound port
  (`http://127.0.0.1:<port>`, `http://localhost:<port>`, `http://[::1]:<port>`) or the Vite dev origin when
  `GENESIS_DEV_WEB_ORIGIN` is set (60-06 §3), and **`Host`** is a loopback host with the bound port. A missing `Origin`
  is refused.
- One socket per browser tab; any number of tabs.

### 3.2 Client → server frames (JSON text, ≤ 64 KiB; larger → close 1009)

| Frame | Meaning |
|---|---|
| `{type:"watch", sessions:[id,…], limits: {id: n} \| null}` | The full set of sessions this tab shows (≤ 16; more → `error {code:"too_many_watched"}`). Replaces the previous set. `limits` (optional, `null` = none) maps a watched id to the page size of its `watch_ack` snapshot, an integer 1–100 (default 100 = the §2.1 default); an id in `limits` that is not in `sessions`, or a value out of range, is `bad_frame`. A later `watch` that changes the limit of an already watched session does not send a new `watch_ack`; the hub's own resync (a fresh `watch_ack` after a runner ends without `turn.ended`) uses the limit the session was watched with. (Added 2026-12-28 by 60-09, 60-06 review n1: a session whose newest 100 rows exceed the 16 MiB send buffer would be closed 4408 on its own `watch_ack`; the web re-watches it with a smaller page.) |
| `{type:"ping"}` | Optional; answered `{type:"pong"}`. |

Every other action is an HTTP call (§2). The socket carries no mutation.

Socket `error` codes (added 2026-12-27 for 60-06, which updates `wire.py`'s value set, `contract.json` and the web
types with them): `too_many_watched` (over `MAX_WATCHED`), `bad_frame` (text that is not JSON or fails the client
frame model; 60-06 build: also a binary frame), `unknown_frame` (a `type` not in `CHAT_CLIENT_FRAME_TYPES`),
`session_not_found` (a watched id with no session; the frame also carries `session_id`). A socket `error` never
closes the socket; > 64 KiB still closes 1009.

### 3.3 Server → client frames

Every frame: `{type, gen, …}`; session frames add `session_id` and `seq`. The socket frames `hello`, `pong`, `error`,
`watch_ack` and `status` are not session frames: they carry no `seq` (`watch_ack` names its `session_id`, and its
snapshot carries the floor). A socket `error` is `{type: "error", gen, code, detail, session_id}` with `code` from
§3.2's list and `session_id` `null` unless the code is `session_not_found`. A frame
marked "as today" keeps today's fields (53-09, 55-07), with every key present (§1).

| Frame | Fields | When |
|---|---|---|
| `hello` | `gen`, `server_version`, `status_interval_s: 5` | On accept |
| `watch_ack` | `session_id`, `snapshot` (the §2.1 `GET /chat/sessions/{id}` body with `limit=100`, or the watch's `limits` value for that session) | Once per newly watched session; that session's live frames are **held** until this frame is sent and released right behind it (D3 (3)) |
| `status` | `sessions: [{id, running, turn_id, stop_state}]` for watched sessions | Every 5 s (the silence watchdog's heartbeat) |
| `turn.started` | `turn_id`, `user_seq`, `kind: "send"\|"continue"\|"queue"\|"regenerate"\|"edit"\|"genesis"`, `limit_s`, `limit_scope` | Turn dispatch |
| `agent.message` | `text` (a delta), `segment` | Text chunk |
| `agent.thought` | `text` (a delta) | Reasoning chunk |
| `agent.tool_call` | `tool_call_id`, `tool` (`@server/tool` or built-in id), `title` (§4.8), `target?: {kind: "file"\|"object"\|"document", label, ref?}`, `status: "pending"\|"running"`, `segment` | Tool start |
| `agent.tool_update` | `tool_call_id`, `status: "running"\|"done"\|"failed"\|"denied"\|"cancelled"`, `preview?` (≤ 2,048 characters, a cut one ending in `…`), `has_output` | Tool progress / end |
| `agent.plan` | `entries: [{id, text, status: "pending"\|"in_progress"\|"done"}]` (the whole plan each time) | From kiro-cli's `todo_list` tool calls (D15, 60-08 §2a), or an ACP plan frame if a later kiro-cli sends one |
| `agent.segment` | `segment` (new index), `reason: "tool"\|"steer"\|"engine_turn"` | A segment cut (persisted, D3 (5)) |
| `file.changed` | `change_id`, `path`, `op: "create"\|"update"`, `kind` | A turn wrote a file (60-08) |
| `subagent.started` / `subagent.update` / `subagent.ended` | `child_id`, `parent_tool_call_id`, `agent`, `status: "running"\|"done"\|"failed"\|"denied"\|"cancelled"`, `counts: {tool_calls}`, `last_tool` (a `ToolLine` or `null`; the card's running line), `started_at`, `ended_at` (`null` while running) | Sub-agent life (60-07); full record via §2.2 |
| `user.steer` | as today (53-09) | Steer delivered |
| `queue.changed` | `queue` | Any queue change |
| `permission.request` / `permission.resolved` | as today | Copilot asks |
| `resolve.proposal` / `resolve.note` | as today | Resolve |
| `run.notification` | as today | Copilot-supervised runs |
| `session.notice` | as today (`mcp_failed` …) | Session notices |
| `session.status` | `compaction?: "started"\|"completed"\|"failed"`, `context_pct?` | Engine status |
| `session.changed` | `title?`, `pinned?` | Rename, pin, auto-title |
| `turn.ended` | `turn_id`, `outcome` (§4.1), `stop_reason`, `limit?`, `error?`, `code?`, `cancel_ack: "confirmed"\|"unconfirmed"\|null`, `credits`, `provenance`, `context_pct`, `duration_ms`, `model`, `fallback_from?`, `unread_steers?`, `message_seq` (the stored reply row) | Turn end — **stored before it is sent** (L-093) |

The frame list is one tuple in `genesis/chat/wire.py` (`CHAT_FRAME_TYPES`); a frame type not in it is a test failure,
never stored or sent as something generic (L-005, L-122).

### 3.4 Backpressure and closes

- Per socket send buffer: over **4 MiB** and not shrinking for **5 s**, or over **16 MiB** at once → close **4408**
  `slow_consumer` (KiroCrew `B/websocket_hub.py` values). The client reconnects and re-reads (§5).
  (60-06 build: the send buffer is the hub's queue plus the frames held behind a snapshot plus the connection's
  transport write buffer; a tab that has not read the close within 5 s is aborted, so it may see **1006**, not 4408.)
- Server shutdown → close **1012**; a refused origin never reaches accept (403).
- A watched session whose snapshot the server cannot build → close **1011** `internal_error` (logged at ERROR; the
  client reconnects with its backoff, §5). Added 2026-12-27 by 60-06.

## 4. Shapes

### 4.1 `outcome`

`end_turn` (normal) · `stopped` (Stop or Force stop) · `limit` (a progress check or the backstop) · `error` (engine
or process error) · `interrupted` (the app restarted mid-turn; written at start-up from the turn marker, 60-05).

### 4.2 `turn` (in the session read)

`{turn_id, kind, started_at, limit_s, limit_scope, stop_state, partial: {segments: [{index, text}], thoughts: str,
tools: ToolLine[], plan?, files: FileChange[], subagents: [child_id…], seq}}` — the in-flight reply with the same `seq`
as the live frames. `subagents` lists this turn's sub-agents in start order (added 2026-12-28 by 60-07: after a reload
mid-turn the view reads each card with `GET …/subagents/{child_id}`; an ended one sends no more frames).

### 4.3 Message `meta` (stored on the row)

`{turn_id, outcome, stop_reason, limit?: {kind: "silence"\|"tool_stall"\|"compaction_failed"\|"backstop", value_s,
scope}, error?: {code, detail}, cancel_ack?, segments: [{index, text}], tools: ToolLine[], plan?, files:
FileChange[], subagents?: [child_id…], quote?, versions?: {index, count}, kind?: "continue"\|"steer"\|"edit"\|"genesis"}`.
`limit.scope` is `"session"` or `"global"` for the backstop and `null` for the fixed progress checks (60-04 build).
The 53-07 `meta.turn_status = "cancelled"` is read as `outcome: "stopped"` for old rows (`wire.MessageMeta`'s own
validator, the one reader: every way into the model drops the private keys and maps it).
An assistant row with no outcome (no `meta`, or a `meta` without one; every row before 60-05) is read as
`outcome: "end_turn"` (60-06 §4; added 2026-12-27 by 60-06 review m3): the only key added to a stored part. A message
row is read by one function, `genesis/chat/manager.py` `_wire_message` (the session read and `watch_ack`; 60-08's
`{message}` answers go through it too).
Added 2026-12-28 by 60-08: `hidden_by?` (the rewind id `r-<12 hex>` that hid the row: a hidden row is kept but never
sent, exported, searched or read by memory distillation) and `rerun?: {via: "fork"|"preamble"|"new", error?}` on the
first reply after a rerun re-primed the Kiro session (`fork` = `session/fork` + `session/load` activated; `new` =
nothing kept, a fresh session; `preamble` = the fork or load failed, so a fresh session got the kept rows as a
preamble, with the failure in `error`). A regenerated reply keeps its `seq`; `versions.index` is the shown version.

### 4.4 `QueueItem`

`{queue_id, text, images: int, quote?, position, created_at}`.

### 4.5 `quote`

`{message_seq, segment?, start?, end?, excerpt (≤ 500 chars), author: "user"\|"agent", ts}`; sent with a message, it is
also written into the prompt as a Markdown blockquote with an attribution line (KiroCrew `messageQuote.ts`).

### 4.6 The continue prompt

One constant in `genesis/chat/manager.py`: "Your last turn stopped before it finished (<reason>). Continue from where
you stopped; do not redo finished steps." `<reason>` comes from the stored `meta.limit` / `outcome`.

### 4.7 `SubagentRecord`

`{child_id, parent_tool_call_id, agent, status, input, thoughts, text, output, tools: ToolLine[], credits: null,
provenance: "unavailable", started_at, ended_at}` (as much as 60-02 §2.3 shows arrives; missing parts are `null`, never
invented). The engine meters parent and child in one `turn_completion` (60-02 §2.5), so a sub-agent never has its own
credit figure (D14, ADR-032); the parent turn's total includes it. Added 2026-12-28 by 60-07:
`parent_tool_call_id` (the parent's `invoke_sub_agent` tool line the card sits on, as in the frames; a stored reply's
`meta.subagents` names only ids), and `text` (the child's own streamed text, kept out of the parent's reply; `output`
is its final `Subagent Response`, or the engine's refusal reason for a `denied` one).

### 4.8 `ToolLine`, tool titles and `FileChange`

`ToolLine = {tool_call_id, tool, title, target?, status, has_output, segment}`. `title` is built **once, server-side**
(`genesis/chat/tool_titles.py`, 60-08) from the arguments table in 60-02 §4.2; the web renders it and never builds a
title (L-109). `FileChange = {change_id, path, op, kind}`. Added 2026-12-29 by 60-10: `segment` (the reply segment the
call comes before, the live `agent.tool_call` frame's own `segment`; null on a sub-agent's own lines and on a line
stored before 60-10), so the live frames, the snapshot's partial and a stored `meta.tools` place a line between the
same two texts.

### 4.9 `RunNotificationRow`

`{id: int, session_id, run_id, kind: "gate"\|"final", dedup_key, payload: RunNotificationPayload, created_at, consumed_at: string\|null}`
(added 2026-12-28 by 60-09). `payload` is `{workflow_id, node, gate_kind, prompt, options, context_refs, status}`
(every key present, absent ones null; `context_refs` a name → path map). The `run.notification` frame carries the same
`id`, `kind` and `payload`. Fixture: `web/src/test/fixtures/chat/shapes/notification-rows.json`.

## 5. Client recovery contract (implemented by 60-09)

1. On `hello`, send `watch` for the shown sessions; on each `watch_ack`, replace that session's state with the
   snapshot and set the floor to `snapshot.seq` (and `snapshot.gen`). Then read the session's unconsumed run
   notifications with `GET /chat/sessions/{id}/notifications?unconsumed=true` (they are not replayed as frames: a
   replay would reach every other tab watching the session again; live ones arrive as `run.notification` frames, and
   a card is keyed by its `id`). Added 2026-12-27 by 60-06 (review M1).
2. Apply a live frame only if `gen` matches and `seq > floor`; a frame with `seq > floor + 1` inserts a visible gap
   marker and triggers a re-read (`GET /chat/sessions/{id}`); a `gen` change replaces the floor after a re-read.
3. Re-read on: reconnect; tab visible again after ≥ 5 s hidden; no frame for 20 s while visible (status frames come
   every 5 s); a running turn whose rows and tail length have not moved for 100 s; a `status` saying idle while the
   view still shows a running turn.
4. Reconnect with backoff 1 s doubling to 10 s, jitter up to half the delay, reset after 30 s healthy.

## 6. Status and code table

| Status | Codes |
|---|---|
| 400 | `prompt_too_long`, `empty_message`, `limit_out_of_range`, `queue_order_mismatch`, `bad_id` |
| 404 | `session_not_found`, `message_not_found`, `queue_item_not_found`, `change_not_found`, `tool_call_not_found`, `subagent_not_found` |
| 409 | `turn_running`, `not_running`, `not_in_mode`, `queue_item_sending`, `nothing_to_continue` |
| ~~501~~ | ~~`not_built`~~ (stubs only; removed 2026-12-28 by 60-08 with the last stub, from `wire.py`, the web types and the fixtures) |

## 7. Web types and client

- `web/src/types/chat.ts`: every shape above, frame types as a discriminated union keyed by `type`.
- `web/src/lib/api/chat.ts`: one method per route; no component builds a URL (ADR-028).
- Golden fixtures `web/src/test/fixtures/chat/`: one per frame type and per `outcome`, a snapshot with a partial reply,
  a queue, a turn-limit card row, an interrupted row, a sub-agent record. Synthetic text only (L-129).

## 8. Tests and gates

- Backend: Pydantic models in `wire.py` validate every fixture; `CHAT_FRAME_TYPES` equals the web union's members
  (both directions, L-122); every route in §2 exists (stubs 501) with its error codes (L-011).
- Web: `test/fixtures/phase60-contract.test.ts` parses every fixture through the types' runtime guards.
- Gates: `cd genesis && .venv/bin/python -m pytest -q -p no:warnings`, `ruff check genesis`; `cd genesis/web && npm run
  lint && npm run typecheck && npm test`.

## As built

**BUILT 2026-12-27, review SHIP at round 3** (`reviews/60-04-review.md`). Handlers are not built here (by
instruction): every §2.2 route answers `501 not_built`, the §2.1 routes still answer as before Phase 60, and the
WebSocket route is not registered (60-06).

- **Base:** genesis `49f34d3e` (master, v0.86.1 + the 60-02 commits).
- **Commits (genesis master, local, not pushed):** `e0a98d60` (the contract, stubs, web types, client, fixtures,
  tests); `ff90e02d` (review round 1: M1, M2, m1, n2, n3); `6dc29729` (review round 2: R2-M1, n4). `4138c7f7` and
  `0f60ded1` between them are another session's test-isolation commits (`tests/conftest.py`,
  `tests/test_config.py`), not 60-04.
- **Changed:**
  - `genesis/chat/wire.py` (new): Pydantic models of every §2–§4 body and §3 frame; `SERVER_FRAME_MODELS` →
    `CHAT_FRAME_TYPES` (derived, so the list cannot drift from the models), `SOCKET_FRAME_TYPES`,
    `CHAT_CLIENT_FRAME_TYPES`; `VALUE_SETS` (every Literal by name); `CHAT_ERROR_STATUS` (§6); `ID_PATTERNS` +
    `check_id` (L-128); `CLOSE_CODES` and the limits; `parse_frame`, `parse_client_frame`, `dump` (the one
    serializer), `error_body`, `read_meta`. `MessageMeta`'s own before-validator is the one reader of a stored
    `meta` (drops `agent_text`, maps 53-07 `turn_status` → `outcome: "stopped"`); `_Stored` parts are written
    back with the keys they were read with.
  - `genesis/api/chat.py`: `_register_phase60_stubs` (the 20 §2.2 routes, typed by `response_model` and `wire`
    bodies; `404 session_not_found`, then `400 bad_id`, then `501 not_built`); `_chat_error`.
  - `genesis/chat/supervisor.py`: `_compose` writes `context_refs` as `{}` when a gate has no artifacts (it wrote
    `[]` via `{} or []`; R2-M1).
  - `web/src/types/chat.ts`: the Phase 60 section (every shape, `CHAT_VALUE_SETS` with the unions derived from it,
    `CHAT_FRAME_TYPES`, `CHAT_FRAME_KEYS`, `parseChatFrame`, `hasExactKeys`, `CHAT_ERROR_CODES`,
    `CHAT_SOCKET_CLOSE`, `CHAT_SOCKET_LIMITS`, `CHAT_MODES`); `ChatMessageMeta` gains the §4.3 keys; the old
    `RunNotification.payload.context_refs` is now `Record<string, string>`.
  - `web/src/lib/api/chat.ts`: `chatWireApi`, one method per §2.2 route plus the Phase 60 forms of the §2.1
    routes (`snapshot`, `send`, `stop`, `patchSession`) and `socketUrl()`; `web/src/lib/api/client.ts`:
    `socketUrl(path, loc)` beside `API_BASE` (ADR-028); exported from `lib/api/index.ts`.
  - Fixtures `web/src/test/fixtures/chat/frames/` (one per frame type, `turn.ended__<outcome>` per outcome),
    `client/` (`watch`, `ping`), `shapes/` (two snapshots: a partial reply + queue, and the card rows: limit,
    interrupted, an old stopped row, a CR divider, a quoted user row, a continue row; queue; sub-agent record; every
    §2.2 response and request body; two error bodies), and `contract.json` (written from `wire` by
    `GENESIS_WRITE_CONTRACT_FIXTURES=1`: frame lists, outcomes, value sets, error codes, modes, routes, close codes,
    limits). Synthetic text only (`PRB_*`, `prb-probe`; L-129).
  - `web/static/`: unchanged (the new client code is tree-shaken until a component imports it; a fresh build left
    `git status -- web/static` empty).
- **Contract changes made here first (§1, §2.1, §2.2, §3.3, §4.3):** every key always present (optional = `null`,
  one serializer), except the stored-row parts of a message; id formats (`q-/f-/s-<12 hex>`, `tool_call_id` one plain
  segment, `bad_id`); `session.pinned` + `session.actions` in the session read; search `limit` default 20, max 100;
  `ChangeDiff.before` null for a create; `SessionFile.mtime` ISO 8601 UTC; socket frames carry no `seq`, the socket
  `error` frame shape; sub-agent frames carry `counts {tool_calls}`, `last_tool`, `started_at`, `ended_at` (the
  mockup's card line); `preview` ≤ 2,048 characters (60-08 line 54 now cites it); `limit.scope` null for the fixed
  progress checks; the meta reader is `MessageMeta`'s validator. The as-today `run.notification` payload's
  `context_refs` is a name → path dict (what the gate sends), and a stored pre-60-04 `[]` reads as `{}`.
- **Tests:** `tests/test_chat_wire.py` 128 (every fixture `dump(parse(f)) == f`; one fixture per frame type and
  outcome; the frame list is the union; unknown type / extra / missing key refused; value limits; one reader of
  `meta`; no inline Literal in any model; contract.json; §6 table; id checks; 20 routes 501 / 404 / 400 and
  registered; bad bodies 422; §2.1 routes unchanged; the composed gate payload parses). `web/src/test/fixtures/
  phase60-contract.test.ts` 86 (lists vs contract.json both ways, `expectTypeOf` union = list, every frame through
  `parseChatFrame` + nested key tables, guard negatives, every shape file, every route through its `chatWireApi`
  method at `/api…` with the body sent, a 501 keeps its code, `socketUrl`). A mutation (an extra key in
  `frames/agent.thought.json`) failed both sides; the R2-M1 test fails on the old `or []` line.
  Gates at `6dc29729`: backend `pytest -q -p no:warnings` **3175 passed, 5 skipped** (a first run had 5 failures in
  `test_run_liveness.py` while another session ran its suite at the same time; 37 passed alone and the full rerun
  was clean); `ruff check genesis` clean; web `npm run lint` 0 errors (20 old warnings), `typecheck` clean,
  `npm test` 138 files, **2092 passed**. The old web chat's tests all pass.
- **Review:** round 1 NEEDS_CHANGES (M1 `context_refs` typed as a list; M2 `read_meta` not enforced; m1 value sets
  not compared; n1–n3); round 2 NEEDS_CHANGES (R2-M1 the producer still wrote `[]`; n4); round 3 **SHIP**, no
  findings. No live acceptance needed (no handler, socket or UI).
- **Decisions / deviations:** no ADR deviation. (1) The new client methods live in `chatWireApi` beside `chatApi`,
  so the old chat keeps its `sendMessage`/`cancel`/`getSession` until 60-09 moves the callers and removes them.
  (2) FastAPI's 422 stays the answer to a malformed body (§6 lists no 422). (3) Stubs do not gate by mode
  (`not_in_mode`); that list is 60-08's. (4) `GET /notifications` `source: "chat"` (§2.1) is not touched: the
  notifications types are 60-08's. (5) `supervisor.py` changed one line (R2-M1) because it is the producer of an
  as-today frame.
- **Lesson candidates:** (a) A fixture holding a fallback value (`[]`, `{}`) hides the real shape: a contract
  fixture of a passthrough field needs a non-empty, real-shaped value, and the producer needs its own test through
  the contract model (extends L-011 / L-083; M1, R2-M1). (b) "One reader" must be the model's own validator, not a
  helper callers must remember: a nested model is validated straight from raw data (extends L-109 / L-131; M2).
  (c) A parity check must cover every value set, not only the kind list: generate them from the Literals and fail
  on an inline one (extends L-122; m1).
- **Code-map changes:** `genesis/chat/wire.py` (new: the Phase 60 chat contract); `genesis/api/chat.py`
  (`_register_phase60_stubs`); `web/src/types/chat.ts` (Phase 60 section, `parseChatFrame`);
  `web/src/lib/api/chat.ts` (`chatWireApi`), `web/src/lib/api/client.ts` (`socketUrl`);
  `web/src/test/fixtures/chat/{frames,client,shapes}/`, `chat/contract.json`, `phase60-contract.test.ts`;
  `tests/test_chat_wire.py`.

### For 60-05 (turn engine)

- Build frames and rows through `wire` and send them with `wire.dump` only; store `turn.ended` before sending it
  (L-093). Answer errors with `wire.error_body(code, detail)` and `CHAT_ERROR_STATUS` (the stubs' `_chat_error`).
- Mint ids in the `ID_PATTERNS` forms (`t-/q-<12 hex>`) and check path ids with `check_id` before any lookup.
- Replace the stubs for continue, queue (4 routes), turn-limit (2) and `/config/chat` (2); keep their path,
  `response_model` and body models. In `tests/test_chat_wire.py`, take a built route out of the 501 / 404 / 400
  stub tests and give it its own handler tests, but keep the §2.2 route list (`contract.json` `routes`, which the
  web's route table is compared with) unchanged.
- `TurnState.limit_s` is validated 300–86,400; the stored `meta` uses the `MessageMeta` keys (`outcome`, `limit`,
  `segments`, `tools`, `files`, …); a row written by 60-05 needs no `turn_status`.
- Map the engine's `stop_reason` as given (`str | None`); `outcome` is Genesis's.

### For 60-06 (socket hub, snapshot)

- Build `GET /chat/sessions/{id}` as `wire.SessionSnapshot` (with `session.pinned` and `session.actions`) and keep
  the SSE adapter; the old body has only `session`, `messages`, `usage_total` (pinned by
  `test_the_changed_routes_keep_their_current_behaviour`, which must change with it).
- Count watched sessions in the hub: `WatchFrame` parses any number, and over `MAX_WATCHED` the answer is the socket
  `error {code: "too_many_watched"}`. A malformed or unknown client frame has no code in §3.2 yet; add one to §3.2
  first if the hub needs it.
- `run.notification` and the Resolve frames are session frames with `seq`; replayed stored notification payloads go
  through `RunNotificationPayload` (a stored `[]` becomes `{}`).
- Declare `websockets` in `pyproject.toml` (D3 (7)); the Vite dev proxy needs `ws: true` for `/api` (and
  `GENESIS_DEV_WEB_ORIGIN`, §3.1).
- New existing-route 404s could carry `code: "session_not_found"`; today's routes send `{detail}` only.

### For 60-07 (sub-agents)

- `child_id` is Genesis's `s-<12 hex>`; the engine's `agentSubtaskId` maps to it. `SubagentRecord.credits` is
  always `null` / `"unavailable"` (D14); `counts.tool_calls` and `last_tool` feed the card.
- (60-07 build) `SubagentRecord` gained `parent_tool_call_id` and `text`, `PartialReply` gained `subagents` (§4.2,
  §4.7; web types, fixtures and `contract.json` in the same commit).

### For 60-08 (actions)

- Replace the stubs for tools, changes, files, regenerate, version, edit, rewind, fork, title and search; gate the
  rerun routes with `not_in_mode` from the one list in `chat/mode_profile.py`, which also fills
  `SessionActions`. `ToolLine.title` and `ToolTarget` come from `tool_titles.py`; `preview` ≤
  `TOOL_PREVIEW_MAX` characters including the "…".
- `VersionResult.message` is a `wire.ChatMessage` (its `meta` gets the one reader automatically).
- `GET /notifications` `source: "chat"` is still to add, with its web type.
- (60-08 build) `SessionActions.title`, `ChangeDiff.too_large` (`before` / `after` null with it), `MessageMeta.hidden_by`
  and `MessageMeta.rerun` (§2.1, §2.2, §4.3; web types, fixtures and `contract.json` in the same commit).

### For 60-09 (web transport)

- Use `chatWireApi` (and `chatWireApi.socketUrl()`), `parseChatFrame` (drop a `null` and re-read), `SOCKET_FRAME_TYPES`
  (no floor check), `CHAT_SOCKET_CLOSE.slow_consumer` (4408) and `CHAT_SOCKET_LIMITS.max_watched`.
- Move the old callers off `chatApi.sendMessage` / `cancel` / `getSession` / `streamNotifications` and delete them
  with the SSE route; the golden fixtures and `phase60-contract.test.ts` stay the parity check.
- Never build a tool title or re-derive "stopped" or the session actions: the server sends them.

## Context manifest

```toml
areas    = ["api", "chat"]
adrs     = ["ADR-026", "ADR-028", "ADR-031", "ADR-032", "ADR-033"]
lessons  = ["L-005", "L-010", "L-011", "L-021", "L-093", "L-109", "L-122", "L-128", "L-129"]
code     = ["genesis/genesis/chat/wire.py", "genesis/genesis/api/chat.py", "genesis/web/src/types/chat.ts", "genesis/web/src/lib/api/chat.ts", "genesis/web/src/test/fixtures/chat/**"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-01-findings.md", "tracker:specs/phase-53-kiro-sdk-v3/53-09-api.md"]
upstream = ["60-02"]
```
