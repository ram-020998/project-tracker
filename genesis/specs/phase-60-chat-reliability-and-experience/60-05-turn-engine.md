# 60-05 — Turn engine: server-task turns, limits, abnormal ends, persistence, queue and m0034

> **Status:** SPEC-DRAFTED 2026-12-26. Repo: genesis (`genesis/chat/manager.py`, `genesis/chat/store.py`,
> `genesis/chat/turns.py` new, `genesis/runtime/settings.py`, `packages/kiro-agent-sdk/src/kiro_agent_sdk/`,
> `genesis/db/migrations/m0034_chat_turns.py` new, `genesis/api/chat.py`). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-04 (S3). Implements 60-04
> §2.2 (continue, queue, turn limit, `/config/chat`), §4.1–§4.4, §4.6. Fold 60-02's As built in before building.
> **Read first: 60-04's As built "For 60-05"** (genesis `e0a98d60`..`6dc29729`): build every frame and row through
> `genesis/chat/wire.py` and send only through `wire.dump`; mint `t-`/`q-<12 hex>` ids and `check_id` path ids;
> answer errors with `wire.error_body` + `CHAT_ERROR_STATUS`; replace the stubs for continue, queue (4), turn-limit (2)
> and `/config/chat` (2) keeping their path, `response_model` and body models; move each built route out of
> `tests/test_chat_wire.py`'s 501 / 404 / 400 stub tests into its own handler tests while the §2.2 route list in
> `contract.json` stays unchanged; rows written here use the `MessageMeta` keys and no `turn_status`.

## 1. A turn is a server task (D3 (1))

- New `genesis/chat/turns.py`: a `TurnRunner` per running turn, created by the chat manager and owned by it (not by
  an HTTP request). It drives `client.prompt()` (today's `_pump`, `manager.py:539`), assigns the session `seq`
  (60-04 §1), appends to the in-flight reply (`partial`, 60-04 §4.2) and publishes each frame to a per-session
  fan-out that 60-06's socket hub subscribes to. Nothing a viewer does (disconnect, reload, unmount) cancels it.
- `send`, `continue`, `queue` dispatch, `regenerate` and `edit` (60-08) and Resolve's Genesis turn
  (`start_genesis_turn`, `manager.py:1168`) all start a `TurnRunner`; one per session at a time (today's turn lock).
- The 53-07 "closed stream = Stop" path (`_finish_abandoned`, deviation 4) is removed. Stop is only
  `POST …/cancel` (and Force stop, §5).
- Shielded finalisation stays (L-118): the runner's end (store, then announce) runs in a shielded block and is tested
  with a cancelled task group.

## 2. Limits (D2, D13, D10 (1))

1. **SDK** (`timeouts.py`, `client.py`, `session.py`): keep `SILENT_TIMEOUT_S = 600` (D13; 60-02 §1.1 measured a
   124 s maximum over 10 heavy stage turns, always the silence before a large `fs_write`'s `tool_call`);
   `TOOL_STALL_TIMEOUT_S` 300 → **720** for chat (the SDK default stays 300 for workflow nodes; chat passes 720
   explicitly, D2 "chat only"). An MCP call sends `pending` → `in_progress` and nothing until `completed` (the engine
   passes no `progressToken`, 60-02 §1.2), so the tool-stall clock covers the whole MCP call; the Appian Dev MCP value
   is unmeasured (60-12 §2 A0). Add the **failed-compaction check**: after `session_info_update`
   `summarization_failed`, 60 s with no stdout frame ends the turn with `timeout_compaction_failed` (KiroCrew
   `_COMPACTION_FAILED_TURN_BUDGET`); a manual `_kiro/session/compact` answering `{success: false}` is the manual
   failure (no status frame comes). **No "ended without a result" check** (60-02 §1.3: across 127 prompts the answer
   always followed `turn_end` within 17 ms). A running sub-agent is an ordinary running turn for the checks: its
   child's frames reach the parent live (60-02 §2.4); the engine's own child deadline is 1 h.
   **Engine idle watchdog:** kiro-cli has a model-stream idle watchdog behind `KIRO_FEATURE_STREAM_IDLE_WATCHDOG_ENABLED`
   (`KIRO_STREAM_IDLE_TIMEOUT_MS` 300 s; 60-02 "For 60-05" 1). Genesis removes `KIRO_FEATURE_STREAM_IDLE_WATCHDOG_ENABLED`
   and `KIRO_STREAM_IDLE_*` from the chat kiro-cli's environment so the engine never ends a healthy silent stream before
   Genesis's 600 s check; a test pins it.
1a. **Frames the SDK drops today** (`updates.translate` → state, pinned by `test_60_02_fixture_folds_as_recorded`):
   parse `user_message_id_assigned {userMessageId}` (stored on the user row, §8, for 60-08's fork), `turn_start` /
   `turn_end {stopReason, stopDetails?}`, `summarization_started` / `summarization_completed {conversationSummary,
   truncated}` / `summarization_failed {reason}` (→ `session.status` compaction frames, 60-04 §3.3), and
   `pending_interaction` / `interaction_resolved` (kept as state). Replay the 60-02 fixtures for each.
2. **Backstop:** `turn_timeout` = the session's limit if set, else the global `chat.turn_limit_secs` (default 14 400,
   clamped 300–86 400, never 0). The SDK's transport wait already outlives the ceiling by `TRANSPORT_MARGIN_S`
   (`timeouts.py:29`); raise the margin to 60 s so the backstop always fires before a raw transport timeout.
3. **Settings:** `chat_turn_timeout` and `GENESIS_CHAT_TURN_TIMEOUT` go (`runtime/settings.py:63,292`); a set
   variable logs one warning at start and is ignored (umbrella §10 (1)). `chat.turn_limit_secs` and
   `chat.permission_wait_secs` live in the same persisted config store as `/config/copilot` (`chat.copilot`), read
   per turn (a change applies to the next turn). `permission_wait_secs` default 600, clamped to ≤ the turn limit − 60
   (umbrella §10 (2)); `manager.py:351` reads it instead of `chat_turn_timeout`.
4. **Per session:** `chat_sessions.turn_limit_secs` (m0034, null = global); `GET/PUT …/turn-limit` (60-04 §2.2).
5. **Log line:** every limit end logs `chat turn <turn_id> session <id> hit <kind> after <s> s (limit <v> s, scope
   <global|session>)` at WARNING.

## 3. Ends, stop reasons and the stored record (D2 (4), 60-04 §4.1, §4.3)

- Map every end to one `outcome`: `end_turn`; `stopped` (Stop / Force stop); `limit` (`timeout_silent`,
  `timeout_tool_stall`, `timeout_compaction_failed`, `timeout_ceiling`, the D13 check) with `meta.limit {kind,
  value_s, scope}`; `error` (`process_died`, RPC error, `model_unavailable`, …) with `meta.error {code, detail}`.
- **Stop reasons:** prompt answers on 2.37.1 carry only `end_turn` / `cancelled`; `turn_end` carries `stopReason`
  (`end_turn` / `cancelled` / `error`) and optional `stopDetails` (60-02 §1.6). Read both. Map every value of the ACP
  enum defensively, including the unseen `max_tokens`, `max_turn_requests` and `refusal`: any non-`end_turn` reason
  becomes `outcome: "error"` with `code: "stop_<reason>"` and a plain detail (from `stopDetails` when given), never
  `ok:true` (`session.py:419` today).
- **Cancel acknowledgement:** the engine answers `cancelled` within ~20 ms and accepts the next prompt at once, but an
  MCP call that already started **runs to its end** (60-02 §1.5: its marker was written 17 s after the cancel). Wait up
  to 10 s for the `cancelled` answer; `meta.cancel_ack = "confirmed"` or `"unconfirmed"`. Both card variants say that a
  tool that was running may still complete its work (60-10 §2.3).
- **Store before announce (L-093):** the reply row (content = all segments joined with a paragraph break, so text
  before and after a tool no longer runs together; `meta` as 60-04 §4.3) is committed, then `turn.ended` is
  published with its `message_seq`.
- A limit or error end also queues a `chat` notification for 60-08 (D10 (6)) through one call (`notify_turn_end`),
  so no end path can skip it (L-094).

## 4. Persistence as it streams (D3 (5))

- **Segments:** a segment is cut at a tool call, a steer, or an engine turn break (`ENGINE_TURN_BREAK`,
  `manager.py:625`); at each cut the finished segment is written to `chat_turn_segments` (m0034) and
  `agent.segment` is published. The reply row at turn end is built from the stored segments (one reader for live,
  snapshot and stored, L-109).
- **Turn marker:** `chat_turns` (m0034) gets a row `{turn_id, session_id, kind, started_at, state: "running"}` before
  dispatch; the end sets `state` and `ended_at` in the same transaction as the reply row.
- **Restart recovery:** at server start, before the chat manager accepts work, every `chat_turns` row still
  `running` becomes an **interrupted** reply: the stored segments + `meta.outcome = "interrupted"`, written once.
  It runs under the run-owner lock rule of L-097 (a peer server's live turn is not touched: turns carry the owning
  process's `gen` and pid; a row whose pid is alive and whose `gen` is not ours is skipped).
- Thoughts and tool lines: as today (folded events on the row, umbrella §10 (3)); in-flight ones live in `partial`.

## 5. Stop and Force stop (D4 item 12)

- Stop = `session/cancel` (today). `stop_state` moves `idle → soft_pending`; if no `cancelled` result in 10 s the web
  offers Force stop.
- Force stop = end the session's kiro-cli process (the SDK client's process; L-104: by its own recorded pid), store
  the reply as `stopped` with `cancel_ack: "unconfirmed"`, `stop_state → killing → idle`; the next send starts a new
  process with `session/load` (today's resume path).

## 6. Queue (D4 item 12, D10 (5))

- `chat_queue` (m0034): `{queue_id, session_id, text, images_json, quote_json, position, created_at, state:
  "waiting"|"sending"}`; routes 60-04 §2.2; `queue.changed` on every change.
- When a turn ends with `end_turn`, the runner takes the first `waiting` item (marks it `sending` in the same
  transaction, L-091: `BEGIN IMMEDIATE` then read) and starts a turn `kind: "queue"`. After `stopped`, `limit`,
  `error` or `interrupted` the queue waits; Continue or a normal send resumes the rule.
- Images in a queued item are stored like today's prompt images (bounded as `chat/images` does); deleted with the item.

## 7. Continue / Resume (D2 (4), 60-04 §4.6)

`POST …/continue` sends the continue prompt with the stored reason, as a user row `meta.kind = "continue"` (the web
shows it as a small "Continued" divider, not a bubble). Allowed after any non-`end_turn` outcome; else `409
nothing_to_continue`.

## 8. Migration m0034 (D10 (10))

Forward-only, additive (`genesis/db/migrations/m0034_chat_turns.py`, skill genesis-db-migration):

- `chat_sessions` + `turn_limit_secs INTEGER NULL`, `pinned INTEGER NOT NULL DEFAULT 0`, `title_source TEXT NOT NULL
  DEFAULT 'user'` (`user`|`auto`).
- `chat_messages` + `kiro_message_id TEXT NULL` (the engine's `userMessageId` for a user row, §2 1a; 60-08 forks at
  it). Old rows stay null; a rerun at a row without it uses 60-08's preamble fallback.
- `chat_turns(turn_id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, state TEXT NOT NULL, gen TEXT NOT NULL, pid INTEGER, started_at TEXT NOT NULL, ended_at TEXT,
  message_seq INTEGER)`, index `(session_id, started_at)`.
- `chat_turn_segments(turn_id TEXT NOT NULL REFERENCES chat_turns(turn_id) ON DELETE CASCADE, idx INTEGER NOT NULL,
  text TEXT NOT NULL, PRIMARY KEY(turn_id, idx))`.
- `chat_queue(…)` as §6, FK to `chat_sessions` ON DELETE CASCADE.
- `chat_message_versions(message_seq INTEGER NOT NULL REFERENCES chat_messages(seq) ON DELETE CASCADE, idx INTEGER
  NOT NULL, content TEXT NOT NULL, events TEXT NOT NULL, usage TEXT, meta_json TEXT, created_at TEXT NOT NULL,
  PRIMARY KEY(message_seq, idx))` (used by 60-08's regenerate).
- No table rebuild (L-102 not needed); existing rows untouched; the six old cut replies are not back-filled.
- Tested on an online-backup copy of a real store (L-125) and from an empty store.

## 9. Tests and gates

- Manager tests on `tests/chat_fakes.py` with real SDK message classes: a turn that outlives a closed viewer; a
  backstop hit (fake clock) stored as `limit` before `turn.ended`; tool stall at 720 s; failed compaction; a
  `max_tokens` result; cancel ack confirmed/unconfirmed; Force stop; restart recovery (a `running` marker → one
  interrupted row; a live peer's marker untouched); segments joined with a break; queue auto-send after `end_turn`
  only; the per-session limit overriding the global one; the env variable warning.
- SDK: replay the 60-02 fixtures for compaction-failed and stop reasons.
- Every test that waits on a clock uses the fake clock, not a sleep (L-135).
- Gates: chat-area gates (pytest, ruff for genesis and kiro-agent-sdk).

## As built

_(genesis-dev: base commit, the SDK changes, migration test on a store copy, test counts, review verdict, notes for
60-06/60-08.)_

## Context manifest

```toml
areas    = ["chat", "sdk-acp", "db"]
adrs     = ["ADR-031", "ADR-032", "ADR-033", "ADR-045", "ADR-086"]
lessons  = ["L-091", "L-093", "L-094", "L-097", "L-102", "L-104", "L-109", "L-118", "L-125", "L-135"]
code     = ["genesis/genesis/chat/manager.py", "genesis/genesis/chat/turns.py", "genesis/genesis/chat/store.py", "genesis/genesis/chat/events.py", "genesis/genesis/runtime/settings.py", "genesis/packages/kiro-agent-sdk/src/**", "genesis/genesis/db/migrations/m0034_chat_turns.py", "genesis/genesis/api/chat.py"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-01-findings.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-53-kiro-sdk-v3/53-07-chat-backend.md"]
upstream = ["60-02", "60-04"]
```
