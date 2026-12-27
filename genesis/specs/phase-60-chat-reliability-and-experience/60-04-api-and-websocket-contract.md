# 60-04 — HTTP + WebSocket API contract (the API sub-spec)

> **Status:** SPEC-DRAFTED 2026-12-26. Repo: genesis (`genesis/chat/wire.py` new, `genesis/api/chat.py`,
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
- Ids: `session_id` (existing `c-…`), `turn_id` (`t-<12 hex>`), `queue_id` (`q-…`), `change_id` (`f-…`),
  `child_id` (sub-agent, `s-…`). Every id joined to a path is checked as one plain segment of an existing record
  (L-128).
- `gen`: a random id minted when the server process starts. `seq`: a per-session integer, monotonic within a `gen`,
  carried by every live frame of that session and by the partial reply in the snapshot (D3 (3)).

## 2. HTTP routes

### 2.1 Changed

| Route | Change |
|---|---|
| `GET /chat/sessions/{id}` | Adds `gen`, `seq` (the session's last live seq), `turn` (§4.2, `null` when idle), `queue` (§4.4), `has_older`; messages carry `meta` (§4.3). New query `limit` (default 100, max 500) and `before` (a message `seq`) to page older history (D4 item 14). |
| `POST /chat/sessions/{id}/messages` | **No longer a stream.** Body `{text, images?, quote?}` (`quote` §4.5). Returns `202 {turn_id, user_seq}`; the turn's output arrives on the socket (§3). Busy → `409 turn_running`. Too long → `400 prompt_too_long`. The SSE form stays only as the 60-06 → 60-09 adapter and is removed by 60-09. |
| `POST /chat/sessions/{id}/cancel` | Body `{force?: bool}`. `force:false` = Stop (`session/cancel`); `force:true` = Force stop (ends the session's kiro-cli process; the next send starts it again with `session/load`). Returns `{ok, stop_state: "soft_pending"\|"killing"\|"idle"}`. |
| `PATCH /chat/sessions/{id}` | Body adds `pinned?: bool` beside `title`. Pins: Chat-page modes only (D10 (3)); else `409 not_in_mode`. |
| `GET /notifications` | A new `source: "chat"` (D10 (6)); `link` opens the session at the turn. |

### 2.2 New

| Route | Body → response | Built by |
|---|---|---|
| `POST /chat/sessions/{id}/continue` | `{}` → `202 {turn_id, user_seq}`; starts a turn with the Genesis continue prompt (§4.6), stored as a user row `meta.kind="continue"`; also answers an interrupted card ("Resume") | 60-05 |
| `POST /chat/sessions/{id}/queue` | `{text, images?, quote?}` → `{queue: QueueItem[]}` | 60-05 |
| `PATCH /chat/sessions/{id}/queue/{queue_id}` | `{text}` → `{queue}`; `409 queue_item_sending` once it started | 60-05 |
| `PUT /chat/sessions/{id}/queue/order` | `{ids: [...]}` (the full set) → `{queue}`; `400 queue_order_mismatch` | 60-05 |
| `DELETE /chat/sessions/{id}/queue/{queue_id}` | → `{queue}` | 60-05 |
| `GET /chat/sessions/{id}/turn-limit` | → `{secs \| null, scope: "session"\|"global", global_secs, min: 300, max: 86400}` | 60-05 |
| `PUT /chat/sessions/{id}/turn-limit` | `{secs: int \| null}` (null = follow global) → same; out of range → `400 limit_out_of_range` | 60-05 |
| `GET /config/chat` / `PUT /config/chat` | `{turn_limit_secs, permission_wait_secs}` (defaults 14400, 600; umbrella §10) | 60-05 |
| `GET /chat/sessions/{id}/tools/{tool_call_id}` | → `{input, output, output_truncated, output_ref?}` (a large payload by reference, L-021) | 60-08 |
| `GET /chat/sessions/{id}/changes/{change_id}` | → `{path, kind: "text"\|"html", before, after}` (HTML as visible text, D7 (4)) | 60-08 |
| `GET /chat/sessions/{id}/files` | → `[{path, size, mtime}]` of the working folder (`@` mentions, D10 (4)) | 60-08 |
| `POST /chat/sessions/{id}/messages/{seq}/regenerate` | `{}` → `202 {turn_id}`; adds a version to the reply at `seq` | 60-08 |
| `POST /chat/sessions/{id}/messages/{seq}/version` | `{index}` → `{message}` (switch the shown version) | 60-08 |
| `POST /chat/sessions/{id}/messages/{seq}/edit` | `{text}` → `202 {turn_id, user_seq}` (edit and resend) | 60-08 |
| `POST /chat/sessions/{id}/rewind` | `{to_seq}` (a user message: it and every later row are hidden; its text and quote return to the composer, 60-08 §6) → `{ok, hidden: int, text, quote?}` | 60-08 |
| `POST /chat/sessions/{id}/fork` | `{at_seq}` → `{session_id}` | 60-08 |
| `POST /chat/sessions/{id}/title/generate` | `{}` → `{title}` | 60-08 |
| `GET /chat/search` | `?q=&limit=` → `[{session_id, seq, title, snippet, ts}]` (Chat-page modes only) | 60-08 |
| `GET /chat/sessions/{id}/subagents/{child_id}` | → `SubagentRecord` (§4.7) | 60-07 |

Rerun routes (regenerate, version, edit, rewind, fork) return **`409 not_in_mode`** in the six stage modes and
`run_resolve` (D8, D9, D10 (2)); one list in code decides it (`genesis/chat/mode_profile.py`), and `GET /chat/sessions/{id}`
returns `session.actions: {rewind, edit, regenerate, fork, pin, search}` booleans from that list so the web never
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
| `{type:"watch", sessions:[id,…]}` | The full set of sessions this tab shows (≤ 16; more → `error {code:"too_many_watched"}`). Replaces the previous set. |
| `{type:"ping"}` | Optional; answered `{type:"pong"}`. |

Every other action is an HTTP call (§2). The socket carries no mutation.

### 3.3 Server → client frames

Every frame: `{type, gen, …}`; session frames add `session_id` and `seq`.

| Frame | Fields | When |
|---|---|---|
| `hello` | `gen`, `server_version`, `status_interval_s: 5` | On accept |
| `watch_ack` | `session_id`, `snapshot` (the §2.1 `GET /chat/sessions/{id}` body with `limit=100`) | Once per newly watched session; that session's live frames are **held** until this frame is sent and released right behind it (D3 (3)) |
| `status` | `sessions: [{id, running, turn_id, stop_state}]` for watched sessions | Every 5 s (the silence watchdog's heartbeat) |
| `turn.started` | `turn_id`, `user_seq`, `kind: "send"\|"continue"\|"queue"\|"regenerate"\|"edit"\|"genesis"`, `limit_s`, `limit_scope` | Turn dispatch |
| `agent.message` | `text` (a delta), `segment` | Text chunk |
| `agent.thought` | `text` (a delta) | Reasoning chunk |
| `agent.tool_call` | `tool_call_id`, `tool` (`@server/tool` or built-in id), `title` (§4.8), `target?: {kind: "file"\|"object"\|"document", label, ref?}`, `status: "pending"\|"running"`, `segment` | Tool start |
| `agent.tool_update` | `tool_call_id`, `status: "running"\|"done"\|"failed"\|"denied"\|"cancelled"`, `preview?` (≤ 2 KiB), `has_output` | Tool progress / end |
| `agent.plan` | `entries: [{id, text, status: "pending"\|"in_progress"\|"done"}]` (the whole plan each time) | From kiro-cli's `todo_list` tool calls (D15, 60-08 §2a), or an ACP plan frame if a later kiro-cli sends one |
| `agent.segment` | `segment` (new index), `reason: "tool"\|"steer"\|"engine_turn"` | A segment cut (persisted, D3 (5)) |
| `file.changed` | `change_id`, `path`, `op: "create"\|"update"`, `kind` | A turn wrote a file (60-08) |
| `subagent.started` / `subagent.update` / `subagent.ended` | `child_id`, `parent_tool_call_id`, `agent`, `status`, counts | Sub-agent life (60-07); full record via §2.2 |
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
- Server shutdown → close **1012**; a refused origin never reaches accept (403).

## 4. Shapes

### 4.1 `outcome`

`end_turn` (normal) · `stopped` (Stop or Force stop) · `limit` (a progress check or the backstop) · `error` (engine
or process error) · `interrupted` (the app restarted mid-turn; written at start-up from the turn marker, 60-05).

### 4.2 `turn` (in the session read)

`{turn_id, kind, started_at, limit_s, limit_scope, stop_state, partial: {segments: [{index, text}], thoughts: str,
tools: ToolLine[], plan?, files: FileChange[], seq}}` — the in-flight reply with the same `seq` as the live frames.

### 4.3 Message `meta` (stored on the row)

`{turn_id, outcome, stop_reason, limit?: {kind: "silence"\|"tool_stall"\|"compaction_failed"\|"backstop", value_s,
scope}, error?: {code, detail}, cancel_ack?, segments: [{index, text}], tools: ToolLine[], plan?, files:
FileChange[], subagents?: [child_id…], quote?, versions?: {index, count}, kind?: "continue"\|"steer"\|"edit"\|"genesis"}`.
The 53-07 `meta.turn_status = "cancelled"` is read as `outcome: "stopped"` for old rows.

### 4.4 `QueueItem`

`{queue_id, text, images: int, quote?, position, created_at}`.

### 4.5 `quote`

`{message_seq, segment?, start?, end?, excerpt (≤ 500 chars), author: "user"\|"agent", ts}`; sent with a message, it is
also written into the prompt as a Markdown blockquote with an attribution line (KiroCrew `messageQuote.ts`).

### 4.6 The continue prompt

One constant in `genesis/chat/manager.py`: "Your last turn stopped before it finished (<reason>). Continue from where
you stopped; do not redo finished steps." `<reason>` comes from the stored `meta.limit` / `outcome`.

### 4.7 `SubagentRecord`

`{child_id, agent, status, input, thoughts, output, tools: ToolLine[], credits: null, provenance: "unavailable",
started_at, ended_at}` (as much as 60-02 §2.3 shows arrives; missing parts are `null`, never invented). The engine
meters parent and child in one `turn_completion` (60-02 §2.5), so a sub-agent never has its own credit figure (D14,
ADR-032); the parent turn's total includes it.

### 4.8 `ToolLine`, tool titles and `FileChange`

`ToolLine = {tool_call_id, tool, title, target?, status, has_output}`. `title` is built **once, server-side**
(`genesis/chat/tool_titles.py`, 60-08) from the arguments table in 60-02 §4.2; the web renders it and never builds a
title (L-109). `FileChange = {change_id, path, op, kind}`.

## 5. Client recovery contract (implemented by 60-09)

1. On `hello`, send `watch` for the shown sessions; on each `watch_ack`, replace that session's state with the
   snapshot and set the floor to `snapshot.seq` (and `snapshot.gen`).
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
| 501 | `not_built` (stubs only, gone by 60-08's end) |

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

_(genesis-dev: base commit, files, any contract change made during the build (made here first), test counts, review
verdict.)_

## Context manifest

```toml
areas    = ["api", "chat"]
adrs     = ["ADR-026", "ADR-028", "ADR-031", "ADR-032", "ADR-033"]
lessons  = ["L-005", "L-010", "L-011", "L-021", "L-093", "L-109", "L-122", "L-128", "L-129"]
code     = ["genesis/genesis/chat/wire.py", "genesis/genesis/api/chat.py", "genesis/web/src/types/chat.ts", "genesis/web/src/lib/api/chat.ts", "genesis/web/src/test/fixtures/chat/**"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-01-findings.md", "tracker:specs/phase-53-kiro-sdk-v3/53-09-api.md"]
upstream = ["60-02"]
```
