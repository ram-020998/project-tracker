# 60-05 — Turn engine: server-task turns, limits, abnormal ends, persistence, queue and m0034

> **Status:** BUILT 2026-12-27 (genesis `b812b68c`, `5e49682b`, `e7172ad8`, `d22671c7`, local; base `6dc29729`;
> review SHIP at round 3). SPEC-DRAFTED 2026-12-26. Repo: genesis (`genesis/chat/manager.py`, `genesis/chat/store.py`,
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

**BUILT 2026-12-27, review SHIP at round 3** (`reviews/60-05-review.md`). No live acceptance in this sub-spec (the
socket is 60-06's; 60-12 owns live acceptance, L-111).

- **Base:** genesis `6dc29729` (master, v0.86.1 + 60-02 + 60-04, local).
- **Commits (genesis master, local, not pushed):** `b812b68c` (all source and tests); `5e49682b` (`web/static`
  rebuild only; a fresh build afterwards left it clean); `e7172ad8` (review round 1: M1, m1, m2, m3, n1, n2, n3);
  `d22671c7` (review round 2: R2-m1, R2-m2).
- **Changed:**
  - **SDK** (`packages/kiro-agent-sdk`): `TRANSPORT_MARGIN_S` 30 → 60; the SDK default tool stall stays 300 s (chat
    passes 720). A failed-compaction check in `TurnWatch` (`COMPACTION_FAILED_TIMEOUT_S` 60): `summarization_failed`
    arms it when the frame arrives (read loop), `summarization_started` / `completed` disarm it, and it is suspended
    while a tool runs or a permission request waits. New `SessionStatus` kinds, recorded in the read loop and yielded
    in a turn: `user_message_id_assigned`, `turn_start`, `turn_end` (`stopReason`, `stopDetails`), `summarization_*`,
    `pending_interaction`, `interaction_resolved`. `_result` reads `turn_end`'s reason when the answer says
    `end_turn`; every other reason maps to a new code (`stop_max_tokens`, `stop_max_turn_requests`, `stop_refusal`,
    `stop_error`, `stop_unknown`, plus `timeout_compaction_failed`), all in `ERROR_CODES`, never a success
    (`errors.stop_reason_error`). `ResultMessage` gains `stop_details`, `answered` (False when the cancel grace ran out
    with no answer) and `user_message_id`. `KiroAgentOptions.cancel_grace`; `client.prompt(…, turn_timeout=None)` and
    `cancel()` use it. `test_public_surface.py` updated.
  - **`genesis/chat/turns.py` (new) `TurnRunner`:** a turn is a server task that holds the session lock (released in
    `run()`'s shielded `finally`). Frames go out through `ChatSession.publish` (`wire` model, `wire.dump`, the
    session `seq`, the manager's `gen`); the 53-09 events go to listeners (the SSE adapter, Resolve's stream).
    Segments are cut at a tool call, a delivered steer or an engine turn break and stored at each cut. The end is
    computed once in `_store` (reply row + marker in one transaction) and `_announce` sends exactly that end. Outcomes
    `end_turn` / `stopped` / `limit` / `error` / `interrupted`; a WARNING line per limit hit. Constants
    `CHAT_TOOL_STALL_S` 720, `CHAT_SILENT_S` 600, `CHAT_COMPACTION_FAILED_S` 60 (a parity test pins it to the SDK
    constant; Genesis imports only the SDK's public names), `CANCEL_ACK_WAIT_S` 10, `FORCE_STOP_WAIT_S` 15.
  - **`genesis/chat/manager.py`:** `start_turn` (lock, user row, marker, runner); `stream_turn` only watches;
    `start_genesis_turn` starts a runner and awaits it. `cancel(force)` returns the stop state; `continue_turn` with
    `CONTINUE_PROMPT` / `continue_reason`. Queue: `queue_add`, `queue_edit`, `queue_reorder`, `queue_delete`,
    `_dispatch_queue` (next item only after an `end_turn`). `turn_limit`, `get_turn_limit`, `set_turn_limit`.
    `recover_interrupted` (startup, see decision 13; a cut command is stored as its command row). `subscribe_frames`,
    `_fanout`, `notify_turn_end`, `add_turn_end_listener`. `chat_kiro_env` drops the engine's stream-idle watchdog
    variables. `_on_permission` waits `permission_wait_for(setting, turn limit)` itself (an unanswered card is denied).
    `aclose_all` (all sessions at once) and `delete_session` cancel the runner first. The closed-stream Stop
    (`_finish_abandoned`) is gone. Helpers `latest_turn_meta`, `latest_outcome`, `last_end`.
  - **`genesis/chat/store.py`:** `ChatTurnStore` (`finish` is a compare-and-set on `state = 'running'` in one
    `BEGIN IMMEDIATE` transaction with the reply row); `ChatQueueStore` (every check-then-write starts with
    `BEGIN IMMEDIATE`, L-091); `ChatStore.set_turn_limit`; `ChatMessageStore.set_kiro_message_id`, `get`,
    `latest_prompt`; the m0034 fields on `ChatSessionRecord` / `ChatMessageRecord`.
  - **`genesis/config/chat_settings.py` (new):** `{turn_limit_secs, permission_wait_secs}` in `<state>/chat.json`
    (atomic write under the copilot `_path_lock`; a hand-edited file is read clamped).
  - **`genesis/runtime/settings.py`:** `chat_turn_timeout` removed; `warn_retired_env` warns once per process if
    `GENESIS_CHAT_TURN_TIMEOUT` is set.
  - **m0034** (`genesis/db/migrations/m0034_chat_turns.py`): exactly as §8; `current_version` → 34.
  - **`genesis/api/chat.py`:** `_register_phase60_turn_routes` builds the 9 routes (continue, queue ×4, turn-limit ×2,
    `/config/chat` ×2) with the stubs' paths, `response_model`s and body models; the queue routes are `async` (they
    publish frames). `POST …/cancel` takes an optional `{force}` and answers `{ok, stop_state}`. `POST …/messages`
    starts the turn at the POST and streams the legacy events. `genesis/api/app.py`: `owner_lock=` and the startup
    recovery call.
  - **`genesis/chat/wire.py`:** `IMAGES_MAX` 4, `IMAGE_DATA_MAX_CHARS` 7,000,000 (a larger body is 422).
  - **Web:** `steering.ts` `stoppedUserSeqs` also reads `meta.outcome === "stopped"`; the Phase 53 fixtures `cancel`,
    `session-steered`, `session-stopped` regenerated; `phase53-contract.test.ts` updated; `web/static` rebuilt.
- **Tests:** new `tests/test_chat_turns.py` (31), `tests/test_chat_turn_routes.py` (9), `tests/test_chat_migration_m0034.py`
  (3), `packages/kiro-agent-sdk/tests/test_v3_turn_ends.py` (20). Changed: `test_chat_manager.py` (stored meta; "a turn
  outlives a closed viewer" replaces the closed-stream Stop), `test_chat_v3_engine.py` (L-118 on the real client: a
  closed viewer stops nothing, the Stop keeps the metered 0.0505 credits), `test_chat_store.py`, `test_chat_wire.py`
  (a `BUILT` set: the built routes leave the 501 / 404 / 400 stub tests and stay in `contract.json`'s route list),
  `test_phase53_api_contract.py`, `chat_fakes.py` (`turn_timeouts`, `close()` ends the turn), the local fake clients'
  `prompt(…, turn_timeout=None)` and stored-meta asserts (`test_change_requests`, `test_chat_api`, `test_copilot_e2e`,
  `test_copilot_mode`, `test_skills_api`), and the DB-version assertions 33 → 34 in 11 test files. Every clock wait is
  a fake clock (L-135).
  Mutations: removing `outcome is not None` from `request_stop` fails the M1 test; the R2-m1 command condition, the
  `kind == "send"` guard, the startup call and the `owner_lock=` argument each fail their test.
  **Gates at `d22671c7`:** SDK `pytest -q` **364 passed**, `ruff check src tests` clean; app `pytest -q -p no:warnings`
  **3199 passed, 1 failed, 5 skipped** (22 min 43 s; the failure was
  `test_run_liveness.py::test_live_reconnect_that_missed_nothing_gets_no_resync`, `['resync'] == ['run.final']`,
  while the reviewer's targeted pytest ran at the same time: the known load flake of the run SSE, no chat path;
  `tests/test_run_liveness.py` alone **37 passed**); `ruff check genesis` clean (the 66 errors of `ruff check genesis tests` are old F811 fixture
  re-imports in files this change does not touch; the 60-05 test files are clean); chat subset 292 passed. At
  `e7172ad8` the full app suite gave 3197 passed, 5 skipped (22 min 42 s). Web (unchanged since `5e49682b`): lint 0
  errors (20 old warnings), typecheck clean, vitest 138 files / 2093 passed, a fresh build left `web/static` clean.
- **m0034 on a real store copy (L-125):** an online backup (`.backup`) of the main store `~/.genesis/genesis.db`
  (source opened read-only): v33 → v34, `integrity_check` ok, 0 `foreign_key_check` rows; 46 sessions, 170 messages,
  519 runs and 311,666 run_events unchanged. The copy was deleted. Fleet stores were not touched.
- **Review:** round 1 NEEDS_CHANGES (M1 a late Stop after the store changed the announced end and a late Force stop
  killed a finished turn's client; m1 a cut command turn stored as a real turn; m2 recovery by pid liveness, not the
  run-owner lock; m3 no test of the manual compact failure; n1–n5). Round 2 **SHIP** (R2-m1 a crash during
  `/compact` recovered as a real turn; R2-m2 no test of the startup wiring; R2-n1). Round 3 **SHIP**, no findings
  (L-136: the post-SHIP fixes reviewed). n4 done (`.scratch-60-05/` deleted); n5 is for genesis-docs.
- **Decisions / deviations:** no ADR deviation.
  1. The two settings live in `<state>/chat.json` beside `copilot.json`, not inside `copilot.json` (a deviation from
     §2 3, accepted at review): `/config/copilot`'s body stays unchanged; same lock and atomic write.
  2. An engine `cancelled` nobody asked for is `outcome: "error"`, `code: "stop_cancelled"` (§3: never ok).
  3. `/clear` and `/compact` run as runner turns (`turn.started` … `turn.ended`); a manual compact's `{success:
     false}` sends `session.status compaction: "failed"` and ends `error` / `command_failed`. A cut or crashed command
     is stored `{command, ok: false, outcome: "interrupted"}`, never read as the latest real turn.
  4. A queued message on an idle session whose last end was normal (or that has no turn) sends at once.
  5. Shutdown and delete cancel the runner first; its reply is stored `interrupted` (shielded).
  6. `ToolLine.title` is the SDK's own title until 60-08's `tool_titles.py`.
  7. The engine watchdog variables are removed from chat's kiro-cli environment, not set to false.
  8. `turn.ended` is sent only for a stored reply (`message_seq` is required); a failed store logs at ERROR.
  9. Claimed (`sending`) queue rows are released at startup, under the same lock as recovery.
  10. The continue prompt is sent as `Genesis: …` and stored as a user row `meta.kind = "continue"`; no Stop note.
  11. The queue image bound (`IMAGES_MAX`, `IMAGE_DATA_MAX_CHARS`) was added to 60-04 §2.2 first.
  12. The old web's "Stopped" label reads `meta.outcome` too (one web line; `web/static` rebuilt).
  13. Recovery runs in the app's startup hook after `fail_orphaned_runs`, under the run-owner lock (L-097): with the
      lock, every running marker of another generation is orphaned (no pid test); without it, the sweep and the queue
      release are skipped with a WARNING. A manager built alone (no `owner_lock`) recovers in `__init__` by the pid
      rule. **Accepted limit (as for `fail_orphaned_runs`):** if a second server B started while A held the lock and A
      then restarts and wins it, A interrupts B's live chat turns; B's later `finish` loses the compare-and-set and
      writes nothing, so that reply is lost, never duplicated.
  14. After a failed or interrupted `/compact` the queue waits (the last end is not normal) while Continue refuses
      (the last real turn ended normally), so only a send moves the queue on (R2-n1; see 60-09 below).
- **Lesson candidates:** (a) The announced end must be the stored end: compute it once at the store and send that
  value; any action after the store (a late Stop, a post-turn hook) must not change what is announced (L-093 / L-109
  corollary; M1). (b) Taking a lock at construction time changes the lock timing of unrelated startup sweeps: moving
  recovery into `ChatManager.__init__` with the run-owner lock broke the Test Design top-up reconcile, so a lock-holding
  recovery belongs in the startup hook, with a test that the app calls it (L-094 / L-085; m2, R2-m2). (c) A recovery
  that writes a reply must know what kind of turn it recovers: a cut command stored as a real turn lost the D15 note
  (m1, R2-m1).
- **Code-map changes:** `genesis/chat/turns.py` (new: `TurnRunner`, `legacy_events`, the chat limit constants);
  `genesis/config/chat_settings.py` (new: `/config/chat`, `chat.json`); `genesis/db/migrations/m0034_chat_turns.py`
  (new; DB v34); `genesis/chat/store.py` (`ChatTurnStore`, `ChatQueueStore`, `latest_prompt`); `genesis/chat/manager.py`
  (`start_turn`, `continue_turn`, the queue, turn limits, `recover_interrupted`, `subscribe_frames`,
  `add_turn_end_listener`, `chat_kiro_env`); `genesis/api/chat.py` (`_register_phase60_turn_routes`);
  `genesis/api/app.py` (startup recovery); `packages/kiro-agent-sdk/tests/test_v3_turn_ends.py` (new).

### For 60-06 (socket hub, snapshot)

- Subscribe through `ChatManager.subscribe_frames(session_id)` (frames in `wire.dump` form, with `seq`) and read the
  in-flight reply with `ChatManager.turn_state(session_id)` (`wire.TurnState`, `partial.seq` = the last frame's seq).
- When a runner's `done` fires with no `turn.ended` (a failed store, decision 8), push a fresh snapshot.
- The snapshot's `gen` / `seq` are the manager's `gen` and `ChatSession.seq`.
- `POST /messages` returns 202 by calling `start_turn` (it already starts the turn at the POST; drop the SSE body).

### For 60-07 (sub-agents)

- Sub-agent frames arrive through the same runner (`_absorb`); add them there and publish through `ChatSession.publish`.

### For 60-08 (actions)

- Register the `chat` notification with `ChatManager.add_turn_end_listener` (`fn(session_id, turn_id, outcome,
  turn_ended_frame)`; every end calls it once).
- Build tool titles in place of `ToolLine.title` in `TurnRunner._tool_call`.
- Fork at `chat_messages.kiro_message_id` (stored from `user_message_id_assigned`); create `chat_message_versions` rows
  for regenerate (the table exists).

### For 60-09 (web transport)

- Remove the legacy listeners, `legacy_events` and `TurnRunner._legacy` with the SSE route; the web must read
  `meta.outcome` (never `turn_status`).
- After a failed or interrupted `/compact` with a waiting queue, offer "send to resume", not Continue (decision 14).

### For genesis-docs

- `docs/architecture/modules/configuration-and-secrets.md:811` and `chat-and-skills.md:218`, `:985` still name
  `GENESIS_CHAT_TURN_TIMEOUT` (review n5).

## Context manifest

```toml
areas    = ["chat", "sdk-acp", "db"]
adrs     = ["ADR-031", "ADR-032", "ADR-033", "ADR-045", "ADR-086"]
lessons  = ["L-091", "L-093", "L-094", "L-097", "L-102", "L-104", "L-109", "L-118", "L-125", "L-135"]
code     = ["genesis/genesis/chat/manager.py", "genesis/genesis/chat/turns.py", "genesis/genesis/chat/store.py", "genesis/genesis/chat/events.py", "genesis/genesis/runtime/settings.py", "genesis/packages/kiro-agent-sdk/src/**", "genesis/genesis/db/migrations/m0034_chat_turns.py", "genesis/genesis/api/chat.py"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-01-findings.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-53-kiro-sdk-v3/53-07-chat-backend.md"]
upstream = ["60-02", "60-04"]
```
