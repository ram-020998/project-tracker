# 60-08 — Chat actions backend: tool titles, file changes, quotes, reruns, sessions, notifications

> **Status:** BUILT 2026-12-28 (genesis `1cd7e70e`, `7f726c8f`, `e6923f6d`, local; base `64706c97`; review SHIP at
> round 3). **§2a `todo_list` probe: FAIL** (kiro-cli 2.37.1's v3 engine has no such tool; D4 item 4 is in
> `specs/backlog/phase-60-follow-ups.md` §1; 60-10 §2.4 is not built). SPEC-DRAFTED 2026-12-26. Repo: genesis (`genesis/chat/tool_titles.py` new, `genesis/chat/files.py` new,
> `genesis/chat/reruns.py` new, `genesis/chat/events.py`, `genesis/chat/manager.py`, `genesis/chat/store.py`,
> `genesis/chat/mode_profile.py`, `genesis/api/chat.py`, the notifications store). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-06/60-07 (S6). Implements
> 60-04 §2.2 rows marked 60-08 and `session.actions`. Fold 60-02 §3 and §4 in before building.
> **Read first: 60-04's As built "For 60-08".** Replace the stubs for tools, changes, files, regenerate, version,
> edit, rewind, fork, title and search (keep path, `response_model`, body models); this sub-spec adds the
> `not_in_mode` gate the stubs lack, from the one list in `mode_profile.py`, which also fills `wire.SessionActions`;
> `preview` ≤ `wire.TOOL_PREVIEW_MAX` characters including the "…"; `VersionResult.message` is a `wire.ChatMessage`;
> `GET /notifications` gains `source: "chat"` here, with its web type in `web/src/types` (60-04 did not touch it).
> **Read first: 60-05's As built "For 60-08".** Register the `chat` notification with
> `ChatManager.add_turn_end_listener` (`fn(session_id, turn_id, outcome, turn_ended_frame)`, called once per end; it
> replaces §9's `notify_turn_end` wording); build titles in `TurnRunner._tool_call` in place of today's SDK title
> (60-05 decision 6); fork at `chat_messages.kiro_message_id`; `chat_message_versions` exists (m0034). A failed or
> interrupted `/clear` / `/compact` is stored as a command row `{command, ok: false}` (60-05 decision 3) and is never a
> rerun target.
> **Read first: 60-07's As built "For 60-08"** (genesis `d0d8f3f9`, `64706c97`): tool payloads and file copies go under
> `Settings.chat_sessions_dir / <session_id>` (checked by `subagents.session_dir`; `delete_session` already removes
> the folder); build titles in `TurnRunner._new_line` / `_update_line`, shared with sub-agent records, so both get
> them; `GET …/tools/{tool_call_id}` also serves a sub-agent's own tool calls (they are in its record, not in the
> reply's `meta.tools`): look them up there, 404 otherwise; a child's `todo_list` call goes to its record, never to the
> parent's `agent.plan` (§2a); a rerun's fork + `session/load` already re-sends the target batch.
> **Read first: 60-06's As built "For 60-07 / 60-08".** Publish frames with `ChatManager.publish(session_id, FrameCls,
> …)` (never set a `seq`); build every `{message}` answer (version, edit) through `manager._wire_message`; gate the
> rerun routes with `mode_profile.session_actions` (the same list the session read already sends); a pin or title
> change publishes `session.changed`.

## 1. Per-surface actions (D8, D9, D10 (2), (3))

One table in `mode_profile.py`: for each mode, `{rewind, edit, regenerate, fork, pin, search, title}`. Chat-page
modes (`read_only`, `copilot`, custom agents): all true. The six stage modes and `run_resolve`: all false. The
session read returns it as `session.actions`; every rerun/pin/search route checks it and answers `409 not_in_mode`
(60-04 §2.2). A test walks every mode in `chat/store.py` (L-094: a new mode must be classified).

## 2. Tool titles and targets (D4 item 1, D10 (7), 60-04 §4.8)

- `tool_titles.py`: one function `title_for(tool_id, arguments) -> (title, target)` built from 60-02's As built
  "§4.2 tool-argument table" (full 142-row table: `genesis/scripts/spikes/60-02/evidence/tool-args.{json,md}`): file
  tools name the file (`Read technical-design.html`, `Edit technical-design.html`), Appian Dev MCP and KB tools name the
  object from the argument the table marks (`uuid`, `object_name`, `object_uuid`, …), search tools show the query,
  memory tools the entity, `invoke_sub_agent` the target `name`; anything else falls back to a readable form of the
  tool id. Built-in arguments come from `rawInput` (paths from `rawInput.path` or `locations[0].path`); MCP arguments
  from `rawInput.arguments` with `rawInput.tool_id` = `server::tool`; identity from `_meta` (L-114). **Never use the
  frame's `title`** (the model writes it for shell and sub-agent calls), and tolerate arguments the schema does not
  name (the model sent `name` to `get_object_detail`).
- An Appian object UUID in the arguments is shown by its KB name only when a current `kb_objects` row confirms it
  (L-095); otherwise the title shows the value given.
- Called in the event mapping (`chat/events.py`), so live frames, the snapshot's `partial` and stored rows carry the
  same title (L-109). The web never builds a title.

## 2a. The plan checklist from kiro-cli's `todo_list` tool (D15, D4 item 4)

1. **Probe first** (`scripts/spikes/60-08/`, 60-02's rules: the real projection plus the one added tool, a scratch
   Genesis-owned `KIRO_HOME`, one case per session, synthetic prompts, fixtures recorded with the 53-02 recorder):
   - the tool id kiro-cli 2.37.1's v3 engine uses for the todo list, and whether a projected agent can be given it;
   - its argument and result shapes for create, update and complete, and what the frames carry (`rawInput`,
     `rawOutput`, `_meta`);
   - where it keeps the list: nothing may be written outside the session's working folder and the Genesis-owned
     `KIRO_HOME` (negative control: a projection without the tool must not produce a list);
   - credits spent.
   Record PASS / FAIL in the As built.
2. **On PASS:** every chat mode's projection adds the tool (`mode_profile.py`, walk every mode, L-094); its calls map
   to `agent.plan {entries: [{id, text, status}]}` (60-04 §3.3: the whole list each time) in the event mapping; an
   ACP `plan` / `plan_update` frame, if a later kiro-cli sends one, maps to the same frame. The list's latest state is
   stored on the reply's `meta.plan`. Its tool lines stay visible like any tool call. The web never edits the list (no
   tick route; KiroCrew's person-ticking is out).
3. **On FAIL:** no projection change; D4 item 4 goes to `specs/backlog/phase-60-follow-ups.md`; 60-10 §2.4 is not
   built. Update the umbrella ledger.

## 3. Tool payloads by reference (L-021, ADR-010)

Each tool call's full input and output is written to the session folder (`<session>/tools/<tool_call_id>.json`);
frames and rows carry only `preview` (≤ 2,048 characters, `wire.TOOL_PREVIEW_MAX`, 60-04 §3.3) and `has_output`. `GET …/tools/{tool_call_id}` reads it, capped at
1 MiB with `output_truncated`. Deleted with the session.

## 4. File changes per turn (D4 item 5, D8, D10 (10))

- Sessions with a working folder (the `cwd_sandbox` modes, the Chat page's output sandbox): at turn start record a
  manifest of the folder (relative path, size, **sha256 of content**, L-130) and copy every text file ≤ 2 MiB into
  `<session>/turns/<turn_id>/before/`, total ≤ 20 MiB (larger files are listed as "too large to diff").
- A write tool's `done` update publishes `file.changed` at once (the path and content are in the frames: `rawInput`
  `{path, text}` / `{path, oldStr, newStr}`, and the completed update's `diff` content `{path, oldText, newText}`,
  60-02 §4.3); at turn end the manifest is compared again and every changed or new file gets a `change_id`, an `after/`
  copy and a `FileChange` on the reply's `meta.files` (missed writes are caught here). The per-turn copies stay the
  source of the diff (whether the frames' `oldText`/`newText` hold a whole file past 6,000 characters is unverified).
- `GET …/changes/{change_id}`: `kind: "html"` files are returned as visible text (stdlib HTML parser, block elements as
  line breaks, attributes ignored, so program-owned `data-cid` values never show, ADR-075); others as text.
- No route restores a file (D8). The copies serve the diff only and are deleted with the session.

## 5. Quotes (D4 item 9, 60-04 §4.5)

A send, queue item or edit with `quote` stores it on the user row's `meta.quote` and writes it into the prompt as a
Markdown blockquote with "Quoting <you|the agent>, <time>:" above the user's text (60-08 build: "Quoting you, <time>:"
for the agent's words and "Quoting me, <time>:" for the person's, because the prompt is the person speaking to the
agent; review n3). `excerpt` is capped at 500
characters; the quoted message must belong to the session (404 otherwise).

## 6. Reruns (Chat page only; D4 item 11; mechanism from 60-02 §3)

**Mechanism (60-02 "For 60-08" 1–2): `session/fork` + `session/load`, fail closed.**

1. Every user row stores the engine's `userMessageId` (`chat_messages.kiro_message_id`, 60-05 §8).
2. To keep the conversation up to and including user message *k* and its reply, call `session/fork {sessionId, cwd,
   mcpServers, _meta: {kiro: {messageId: <k's id>}}}` (the cut is **inclusive**). Keeping nothing = `session/new`.
3. The fork falls back to `vibe` (which has every built-in) even though its answer's `currentModeId` names our agent.
   So `session/load` the new session **in a new kiro-cli process** with the agent re-sent in `customAgents`, then
   `set_mode`, and require ADR-086's activation **for that session** (its `config_option_update` with our id and no
   `_kiro/customAgent/not_found`) before any prompt (L-113). Loading in the same process that holds the fork was not
   tested: test it, and use a new process unless it is proven.
4. If the fork or the load fails, fall back to `session/new` + the existing preamble of the kept rows
   (`_build_preamble`), and record the fallback on the turn.
5. **Never use `_kiro/checkpoint/revertMultiple`:** it is unadvertised, rewrites the session in place and restores
   files tools wrote after the message, against D8/D9.

The Genesis session keeps its id; `chat_sessions.kiro_session_id` moves to the fork (the old Kiro session is left
untouched).

- **Rewind to here** on user message *n*: fork at user message *n − 1* (or `session/new` when *n* is the first); rows
  from *n* on are **hidden, not deleted** (`meta.hidden_by` = the rewind id): not shown, not exported, not given to
  memory distillation (ADR-053), kept so a mistaken rewind can be investigated. *n*'s text and quote go back into the
  composer.
- **Edit and resend** `{seq, text}` on user message *n*: rewind to *n*, then send the edited text (with its quote and
  images) as a new turn `kind: "edit"`.
- **Regenerate** (the last reply only, to user message *n*): store the current reply as a version
  (`chat_message_versions`, m0034), fork at *n − 1*, resend *n* as `kind: "regenerate"`; the new reply shows with
  version arrows. **Switch version** changes the shown version; the next send re-primes from the conversation as shown
  (a fork at the shown version's user message when it is the latest kept Kiro state, else the preamble fallback).
- **Fork** `{at_seq}`: a new Genesis session in the same mode with copies of the rows ≤ `at_seq` (hidden rows
  excluded), title "Fork of <title>", its Kiro session = a `session/fork` of the original at the last kept user
  message + load; the original Genesis session and Kiro session untouched (60-02: the loaded original replayed all
  prompts).

## 7. Titles, pins, search (D4 item 15, D10 (3))

- **Auto-title:** after the first turn of a Chat-page session still titled "New chat", the title becomes the first
  user message trimmed to 60 characters at a word boundary (program only; no model call, no credits);
  `title_source = "auto"`. A user rename sets `title_source = "user"` and auto-title never overwrites it.
  `POST …/title/generate` re-applies the same rule.
- **Pins:** `chat_sessions.pinned` (m0034); the session list sorts pinned first.
- **Search:** case-insensitive match over Chat-page sessions' visible message content and titles, newest first,
  `limit` default 20, max 100 (60-04 §2.2 as built), a ± 80-character snippet; hidden rows excluded. SQL `LIKE` with
  escaping (no FTS table in this phase).

## 8. `@` files (D10 (4))

`GET …/files` lists the working folder: relative paths only, no dotfiles, ≤ 500 entries, each path checked to resolve
inside the folder (L-128). A mention is sent as `@<relative path>` in the prompt; the agent reads the file itself
(L-042).

## 9. Chat notifications (D10 (6))

On every turn end (60-05 §3 `notify_turn_end`), if **no socket is watching** that session (the hub knows), add a
notification `{source: "chat", kind: "turn_done"|"turn_failed", title, body, link}`. `link` comes from one function per
mode: Chat page `/chat/<id>`, a stage chat its stage page, Resolve the run's Resolve tab. Reading the session clears its
chat notifications.

## 10. Tests and gates

- Titles: one case per row of 60-02 §4.2 plus an unconfirmed UUID; live, snapshot and stored titles equal.
- File changes: a turn that writes two files (one HTML) → two `FileChange`s and a visible-text diff without
  `data-cid`; a same-size rewrite with the same mtime is still caught (`os.utime`, L-130); a path outside the folder is
  refused.
- Reruns: rewind hides rows and the removed fact is unknown to the agent afterwards (60-02 §3 negative control);
  regenerate keeps both versions; fork leaves the original's rows and Kiro session unchanged; a fork that the engine
  left on `vibe` is never prompted (activation per session, L-113); the preamble fallback when the fork fails; every
  rerun in a stage mode and in `run_resolve` → 409. Replay `session-fork-fallback`, `session-fork-load`,
  `user-message-id`.
- Search excludes stage and Resolve sessions and hidden rows; a `%` or `_` in the query is literal.
- Notifications: none while a socket watches; one per end otherwise; the link per mode.
- Gates: chat-area gates.

## As built

**BUILT 2026-12-28, review SHIP at round 3** (`reviews/60-08-review.md`). No live acceptance here: no UI calls these
routes until 60-09/60-11, and 60-12 owns live acceptance (L-111; its cases are below).

**§2a `todo_list` probe verdict: FAIL.** kiro-cli 2.37.1's v3 engine (the only engine Genesis runs, ADR-086) has no
`todo_list` tool. Evidence (`genesis/scripts/spikes/60-08/`, the 60-02 rules: the real read-only projection plus the one
added tool, a scratch Genesis-owned `KIRO_HOME`, one case per session, synthetic prompts with a per-run marker, frames
recorded and scrubbed with the 53-02 driver):
- `todo-tool`: the session accepted the agent with `todo_list` in its `tools` and activated it, but
  `_kiro/tools/didChange` announced no such tool. The model made no tool call and answered `NO-TODO-TOOL`. No `plan`
  / `plan_update` frame came. The marker was found only in the run's own `KIRO_HOME` session file, never outside it.
- `todo-control` (the negative control: the real projection without the tool): the same frames, no list.
- `self-test`: the detector flags a doctored copy of the recording (one `todo_list` call and one `plan` frame added) and
  not the clean one.
- Engine code: `acp-server.js` holds no `todo_list`. Its only task tools are the spec workflow's `task_list` / `task_get`
  / `task_update` / `task_status`, which work on a workspace `tasks.md`. KiroCrew's checklist mirrors the `todo_list`
  tool of kiro-cli's own (v2, Rust) engine.
- So: no projection change; D4 item 4 is in `specs/backlog/phase-60-follow-ups.md` §1; the umbrella ledger and 60-10
  §2 item 4 say so. `agent.plan` stays in the frame list, but nothing sends it, and `plan` stays null.
- The same spike's `fork-same-process` case **activated** a fork loaded in the process that made it (PASS for
  activation only; the fork was never prompted). The product still loads a fork in a new process, the tested 60-02 path.
- Credits (metered, ADR-032): **0.25 in total**. The kept runs were `todo-control` 0.0556, `todo-tool` 0.0491 and
  `fork-same-process` 0.0454. A first run of both todo cases (0.0521 + 0.0489) was replaced because its fixed marker
  also matched the developer's own agent transcript.

- **Base:** genesis `64706c97` (master, v0.86.1 + 60-02/60-04..60-07, local).
- **Commits (genesis master, local, not pushed):** `1cd7e70e` (all source, tests, spike, web types and fixtures);
  `7f726c8f` (review round 1: m1–m7, n1, n2, n5, n6); `e6923f6d` (review round 2: R2-m1, R2-m2, n-R2-1..4). No
  `web/static` commit: only types, fixtures and a comment changed, and a fresh build left `web/static` unchanged (my
  run and the reviewer's `diff -r`).
- **Contract changes made in 60-04 first** (§2.1, §2.2, §4.3, §6): `SessionActions.title`; `ChangeDiff.too_large`
  (`before` / `after` null with it, including a file gone at the turn's end) with `after` nullable;
  `MessageMeta.hidden_by` and `MessageMeta.rerun {via: fork|preamble|new, error}` (value set `RerunVia`); `not_built`
  removed with the last stub (wire, web types, the `error-not-built` fixture); the PATCH and `GET /notifications` rows;
  `output_ref` always null.

### Changed

- **`genesis/chat/mode_profile.py`:** `SESSION_ACTIONS` adds `title`; `allows(mode, action)` raises `KeyError` for an
  unknown action. All seven actions are allowed for `CONVERSATIONAL_CHAT_MODES` only; an unknown mode is offered none.
- **`genesis/chat/tool_titles.py` (new):** `title_for(tool, arguments, *, raw, root, resolve_object) -> (title,
  target)`. `ARGS` holds 129 tools from the 60-02 table (the probe server's rows left out): per tool, the arguments that
  name the thing, the search text and the app scope. The rest of the rule:
  - built-ins name the file relative to the working folder ("Read technical-design.html", "Edit …", "Write …", "Append
    to …", "List …"), from `rawInput.path`, else `locations[0].path`;
  - `invoke_sub_agent` → "Sub-agent <name>"; engine steps → "Load N tools", "Load skill <name>", "Sub-agent response";
  - MCP tools → a readable form of the tool id plus the named argument ("Get object detail X"), the query ("Search
    objects “x” in GSS"), or the app scope ("List constants in <app>");
  - a tool not in the table falls back to `_FALLBACK_NAMES` (so `name` sent to `get_object_detail` is tolerated);
  - a UUID-like argument is shown by its KB name only when `kb_resolver` (current `kb_objects` row in a tracked app,
    one distinct name; walks `ix_kb_objects_cur`) confirms it (L-095); otherwise the value is shown and the target has
    no `ref`;
  - targets: `file` (built-ins), `object` (KB / Dev MCP objects), `document` (`get_document`).
  Never the frame's `title`.
- **`genesis/chat/turns.py`:** `_new_line` / `_update_line` take the turn's title function, and the parent's lines,
  a sub-agent's lines and the legacy folded event share one title. A per-turn KB resolver.
  - Tool payloads are written at each call (`_remember_call`) and at each update with output or an end (`_payload`).
  - `file.changed` is published at a write tool's `done` (`_after_update`: path from `rawInput`, `locations` or the
    `diff` block; a child's writes too).
  - `_begin_files` / `_end_files` run in a thread (the end runs before `_store`, shielded). `partial.files` and
    `meta.files` carry the changes, and `meta.rerun` records the re-prime.
  - A regenerate turn ends with `turns.finish_version` (`target_seq`, `prompt_seq`).
  - `_drive` applies a rerun's `prime` (or takes a rerun note) before `_ensure_started`, and reads a failed fork load
    as `preamble`.
  - `quote_markdown`: "Quoting you|me, <time>:" (excerpt cut at 500).
- **`genesis/chat/files.py` (new):** tool payloads (`tools/<id>.json`; `read_tool_payload` caps output at 1 MiB;
  engine steps not written, L-114).
  - `scan` keys every file on sha256 up to 64 MiB, and on stat past that (L-130). `TurnFiles` begin / written / end
    keep content-addressed copies in `blobs/<sha256>` (text ≤ 2 MiB, ≤ 20 MiB per turn, before and after each), plus
    `turns/<id>/before.json` and `changes/<id>.json`.
  - A file written back to its first content stays an empty diff; a file gone at the end reads `too_large`.
  - `visible_text` (stdlib HTMLParser: block elements become line breaks; attributes ignored, so no `data-cid` ever
    shows; script/style/head dropped). `read_change` (the live file for a running turn's change; inside the folder
    only).
  - `list_files` (relative, no dot entries, ≤ 500, resolved inside the folder, L-128). `copy_session_dir` (a fork).
- **`genesis/chat/reruns.py` (new):** `require` / `exclusive` (the turn lock, `ChatBusyError` when busy).
  - `plan_prime` clears `kiro_session_id` before any await (crash safety) and picks the fork point. `apply_prime` /
    `fork_kiro` fork in the live client when it holds the session, else in a new client that `session/load`s it, then
    close it either way.
  - `rewind`, `edit_plan`, `regenerate_plan` (archives the reply as version 0 with its Kiro session and its prompt's
    engine id), `switch_version`, `fork_session` (copies the visible rows and the session folder; refused when a copied
    prompt has no copied reply).
  - `auto_title`, `first_prompt`, `snippet`, `search`.
- **`genesis/chat/notices.py` (new):** `ChatTurnNotifier`. It runs only when no socket watches the session (and, until
  60-09, no old SSE stream or notification stream).
  - Kinds: `turn_done` (`end_turn`, `stopped`) or `turn_failed`; one notice per end (`ref = chat:<sid>:<turn>`).
  - `clear` on reading the session. `chat_link` per mode (`/chat/<id>`, the feature stage page by
    `STAGE_ROUTE_KEYS`, a story's design-chat page, `/runs/<run>/resolve`).
- **`genesis/chat/manager.py`:** `start_turn(prepare=…)` (the plan runs under the lock; kinds `edit` / `regenerate`;
  no D15 note for them). The first-send auto-title is gone: `notify_turn_end` auto-titles first (round 1 m3).
  - `create_session` marks a "New chat" `title_source = "auto"`. `rename_session(source)`, `set_pinned` and
    `generate_title` publish `session.changed`.
  - `_rerun_notes`, `_take_rerun_note`. `working_folder`, `tool_io`, `change_record`, `session_files`.
  - `recover_interrupted` stores a cut regenerate as an interrupted version. `ChatSession._resume_error`,
    `_apply_prime`. `delete_session` drops the note.
- **`genesis/chat/store.py`:** `VISIBLE_SQL` / `visible()` (one predicate, used by `list` (`include_hidden`), `page`,
  `count`, `latest_prompt`, `ChatStore.get/list` `message_count`) and `original()`. `like_pattern`.
  - `ChatStore`: `rename(source)`, `set_pinned`, `list` with pinned first (guarded for a pre-m0034 DB), `create` writes
    `title_source`.
  - `ChatMessageStore`: `hide_from`, `copy_rows` (no usage; `copied_from`), `search`, `search_titles`, `versions`,
    `archive_version`, `show_version` (restores the prompt's engine id), and `session_usage_total` (every version
    once, hidden rows counted).
  - `ChatTurnStore`: `start(message_seq=)`, `finish_version`.
- **`genesis/chat/wire.py`:** `SessionActions.title`, `ChangeDiff.too_large`, `RerunInfo` / `RerunVia`,
  `MessageMeta.hidden_by` / `rerun`, `PRIVATE_META_KEYS += copied_from`, `not_built` removed.
- **`genesis/memory/chat_read.py`:** `messages` skips hidden rows and fork copies (ADR-053).
- **`genesis/api/chat.py`:** `_register_phase60_action_routes` replaces `_register_phase60_stubs`. The order is
  `session_not_found` → `bad_id` → `not_in_mode` → `turn_running`.
  - `PATCH /chat/sessions/{id}` takes `wire.PatchSessionBody`, gated by `title` / `pin`.
  - `_quote_refusal` on send and queue. The list route carries `pinned`.
  - The snapshot read clears the session's chat notices (in a thread). `register_chat_routes(notices=)`.
- **`genesis/api/app.py`:** the notifier is built beside the bell store with `watchers=chat_hub.watchers`, and the
  socket watch clears notices.
- **SDK** (`packages/kiro-agent-sdk`): `KiroACPClient.fork_session(message_id)` and `Session.fork`. The new session id
  is never adopted, and only `messageId` is sent (no `customAgents`: the engine ignores them, 60-02, and the 60-08
  probe forked without them).
  - `Session._foreign` ignores a notification for another session id. `_pending_id` covers a `session/load` in flight;
    `new()` clears the id for a Clear (L-113).
  - The fake engine checks a fork's `messageId` and no agents. The public surface pin gains `fork_session`.
- **Web (types and fixtures only):** `web/src/types/chat.ts`: `SessionActions.title`, `ChangeDiff`, `RerunInfo`,
  `ChatMessageMeta.hidden_by` / `rerun`, `RerunVia`, no `not_built`.
  - `web/src/types/notifications.ts`: `NotificationSource`, `ChatNotificationKind`.
  - Fixtures: `shapes/{snapshot-partial,snapshot-cards,change-diff}.json`, `frames/watch_ack.json`, `contract.json`,
    the regenerated Phase 53 `session-stopped` / `session-steered` / `turn-cancelled` (built titles), the new
    `notifications/notification-chat.json` (recorded by `test_chat_actions.py`). `error-not-built.json` was deleted.
  - `phase60-contract.test.ts`: the key tables, a refusal test in place of the 501 test, the chat-notice test.
    `lib/api/chat.ts`: a comment.

### The rerun mechanism as built

`session/fork` at the user message *k* to keep (the cut is inclusive). The fork runs in the process that holds the
session: the live client if it is on that session, else a new client that `session/load`s it. The client is then
closed, and the fork's id is stored as the chat's `kiro_session_id`. The next turn's `_ensure_started` →
`_resume` → `session/load` of the fork runs **in a new kiro-cli process**, with the agent and its sub-agent target
re-sent and activation verified for that session (ADR-086, L-113).

Fallbacks: a failed fork or load starts `session/new` plus the preamble of the visible rows (`meta.rerun.via =
"preamble"`, with the reason). Keeping nothing is `via: "new"`. `_kiro/checkpoint/revertMultiple` is never called.

- **Rewind / edit:** the target row and everything after it are hidden; the cut is at the prompt before the target.
- **Regenerate:** the cut is at the prompt before the reply's prompt. That prompt is sent again and the reply becomes a
  new version of the same row.
- **Version switch:** for the last reply, the chat resumes that version's own Kiro session and the prompt's engine id
  is restored. For any other reply, the chat is re-primed with the preamble.
- **Fork:** a new chat with copies of the visible rows and of the session folder. Its Kiro session is a fork at the
  last copied prompt that has a reply. The original chat and its Kiro session are untouched.

### Tests

New tests:
- `tests/test_chat_tool_titles.py` (147): one case per 60-02 row (142); the table is the rows; tolerated arguments;
  file titles; the KB check (current / superseded / two names / unknown); one title in the live frame, the partial, the
  stored row and the folded event.
- `tests/test_chat_files.py` (12): two files with an HTML diff without `data-cid`; an unshown write; a same-size
  same-mtime rewrite (`os.utime`, L-130); a written-back file; removed files; a path outside the folder; too large or
  binary; `visible_text`; payloads capped and engine steps left out; a sub-agent's own call served; the `@` list
  (dotfiles, a symlink out); routes; the folder removed with the session.
- `tests/test_chat_reruns.py` (20):
  - every mode classified with a profile, and every rerun / pin / title route 409 in each of the seven non-Chat-page
    modes;
  - rewind: rows hidden from the snapshot, the export and memory, and the next turn loads the fork, never the original;
    nothing kept (`new`); only notes kept (`preamble`); a failed fork falls back to the preamble with the kept rows
    only; a fork left on `vibe` is never prompted;
  - refused targets; edit with its quote; regenerate versions, usage and switch; a switch then rewind forks at the
    restored id; a regenerate cut by a restart;
  - fork: the original untouched, no usage on the copies, memory skips them, a fork at a prompt or a steer refused, a
    fork of a fork;
  - **the 60-02 recordings `user-message-id` + `session-fork-fallback` + `session-fork-load` replayed through
    `ChatManager` on the real SDK client over the fake engine.** Two processes; both scripts end with no mismatch; the
    fork is never moved to our mode or prompted in process 1; process 2's first turn knows AMBER-41 and not COBALT-77.
- `tests/test_chat_actions.py` (12): quote stored and in the prompt; a quote from another session 404; a long excerpt
  422; auto-title, rename and `title/generate`; pins sort first and publish `session.changed`; search (Chat page only,
  hidden rows out, `%` and `_` literal, limit 20 / 100, titles); the rerun routes' shapes; `turn_running`; one notice
  per unwatched end with its title and link, cleared on read; none while the old web streams or a socket watches; the
  link per mode.
- SDK `tests/test_v3_fork.py` (5): `fork_session` returns the id and keeps its own session; the negative control with
  `_foreign` off reads the fork's `vibe` as ours; refusals; the fork activated by a load in a new client; a malformed
  answer.

Changed tests:
- `test_chat_wire.py`: `BUILT` is every route, the 404 / 400 tests run over all of them, and
  `test_no_route_is_a_stub_any_more` replaces the 501 test. The error table has no 501. `actions.title`, a pin.
- `test_chat_turns.py` (`session.changed` after `turn.ended`). `test_public_surface.py`. `chat_fakes.py` (`fork_session`,
  `forks`, `fork_error`, `load_error_ids`).

Mutations, each failing its test and reverted:
- content keys back to stat keys;
- `plan_prime` without clearing `kiro_session_id`;
- `list` without `visible()`;
- `show_version` without the id restore;
- `copy_rows` without `copied_from`;
- `notify_turn_end` without the auto-title;
- the fork guard back to `is_prompt(at)`.

**Gates:**
- SDK `pytest -q`: **454 passed** (449 at the base); `ruff check src tests` clean.
- genesis-core: 174 passed.
- App `ruff check genesis`: clean.
- App `pytest -q -p no:warnings`: at `1cd7e70e`, **3498 passed, 5 skipped** (24 min 16 s); at `e6923f6d`,
  **3503 passed, 5 skipped** (24 min 22 s).
- The chat subset at `7f726c8f`: 929 passed, 3 skipped. The six chat files at `e6923f6d`: 340 passed.
- Web: lint 0 errors (20 old warnings); typecheck clean; vitest 138 files passed (phase60-contract 88); a build left
  `web/static` unchanged.

### Review

- **Round 1 (`1cd7e70e`): SHIP**, with minors m1–m7 (all fixed in `7f726c8f`):
  - m1: the fork copied usage;
  - m2: the prompt's engine id was lost on a version switch;
  - m3: the bell named a new chat "New chat";
  - m4: memory read the fork's copies again;
  - m5: two change readers;
  - m6: a live change id could 404;
  - m7: a fork at a prompt.
  - Nits n1–n6: n1, n2, n5 and n6 were fixed; n3 and n4 are below.
- **Round 2 (`7f726c8f`): SHIP**, with minors R2-m1 (a fork at a steer or a note) and R2-m2 (a removed file's meaning
  was undocumented and untested). Both were fixed in `e6923f6d` with nits n-R2-1..4; n-R2-5 is below.
- **Round 3 (`e6923f6d`): SHIP**, no findings above nits. Left open, optional:
  - n-R3-1: a repeated note line in `fork_session`;
  - n-R3-2: no test pins the "in <app>" form, and `get_hub_objects` / `get_shared_objects` read "Get … <app>";
  - n-R3-3: one fork-of-fork assert accepts both `fork` and `preamble`;
  - n-R3-4: the refusal says "no reply yet" where the case is a reply that failed to store.

### Decisions / deviations

No ADR deviation.
1. **Copies are content-addressed** (`blobs/<sha256>` + `turns/<id>/before.json` + `changes/<id>.json`), not
   `turns/<id>/before|after/` folders. A document unchanged over many turns is one copy. The lifetime is the same
   (deleted with the session), and the copies are still the diff's only source (review: agreed).
2. **Quote wording** "Quoting you|me, <time>:" (the agent's words are "you", the person's are "me"); §5 is annotated
   (review n3: agreed).
3. **`output_ref` is always null:** the full payload stays in the session folder, and no route serves more than the
   1 MiB cap.
4. **Images are not re-sent** on edit or regenerate: they are not stored on a row.
5. **Steer rows** between a regenerated prompt and its reply stay visible, although the new version never saw them.
6. **Rerun notes** (`meta.rerun` for the first reply after a rewind, fork or switch) live in memory. After a restart the
   next reply has none, which is safe: `kiro_session_id` was stored or cleared durably first.
7. **A fork closes the original's live client** (the next send reloads it); its copies carry no usage (m1) and are
   marked `copied_from` (m4). A regenerate inside a fork stores a reply to a copied prompt, which memory then reads
   without its question (n-R2-5; acceptable).
8. **A fork is refused** when any copied prompt has no copied reply (m7, R2-m1): fork from a reply.
9. **Auto-title** runs after each turn, in `notify_turn_end` and before the listeners, for a Chat-page session created
   as "New chat" (`title_source = "auto"`; older "New chat" sessions keep `user` and are not titled). The 48-character
   first-send title is gone.
10. **The `not_built` code is removed** with the last stub (60-04 §6 "gone by 60-08's end"). The tests now check that
    every route answers 404 / 400 correctly.
11. **The session list carries `pinned`;** `web/src/types/chat.ts` `ChatSession` does not (the phase54 exact-key test
    pins the create answer). 60-11 adds a list type.
12. **Notifications watch the old web too** until 60-09: a runner listener (the SSE send stream) or a session
    notification stream counts as watching.
13. **The SDK change is small and additive:** `fork_session`, plus `Session._foreign`, which hardens the per-session
    activation claim for any process that ever holds two sessions.

### Lesson candidates

- (a) A probe marker must be minted per run. The first `todo` runs found their fixed marker "outside the run" in the
  developer agent's own transcript, which held the probe source (L-117 corollary).
- (b) A rerun that changes which Kiro session holds the conversation must make the stored pointer safe before its first
  await. Clear `kiro_session_id` together with hiding rows or archiving a version, so a crash resumes a fresh session
  and never the one that still holds what was taken back (L-093 / L-124 corollary).
- (c) An engine id stored on a row is only valid in the Kiro session that issued it. A regenerate re-issues the
  prompt's id, so each version must keep the id it had (review m2; extends 60-02 §3).
- (d) A guard on "the row you clicked" misses rows that belong to the same unfinished exchange. Check the whole range
  you copy (review m7 → R2-m1; L-094 corollary).

### Code-map changes

- `genesis/chat/tool_titles.py` (new): `title_for`, `ARGS`, `kb_resolver`.
- `genesis/chat/files.py` (new): tool payloads, `TurnFiles`, `visible_text`, `read_change`, `list_files`,
  `copy_session_dir`.
- `genesis/chat/reruns.py` (new): `plan_prime`, `apply_prime`, `fork_kiro`, `rewind`, `edit_plan`,
  `regenerate_plan`, `switch_version`, `fork_session`, `auto_title`, `search`.
- `genesis/chat/notices.py` (new): `ChatTurnNotifier`, `chat_link`.
- `genesis/chat/mode_profile.py`: `allows`, the `title` action.
- `genesis/chat/store.py`: `visible`, `original`, `like_pattern`, the hide / copy / search / version methods,
  `finish_version`.
- `genesis/api/chat.py`: `_register_phase60_action_routes`, `_quote_refusal`.
- `packages/kiro-agent-sdk`: `client.py` `fork_session`, `session.py` `fork` / `_foreign`.
- `scripts/spikes/60-08/` (new).
- Tests: `tests/test_chat_{tool_titles,files,reruns,actions}.py`, `packages/kiro-agent-sdk/tests/test_v3_fork.py`.

### For 60-09 (web transport)

- **Re-read after every rerun.** No frame says "rows hidden" or "a version changed". After a rewind, edit, regenerate,
  version switch or fork, re-read `GET /chat/sessions/{id}`; other tabs pick it up on their next re-read.
- **Regenerate** answers `202 {turn_id}` with no `user_seq`. `turn.started.user_seq` is the existing prompt row, and
  `turn.ended.message_seq` is the same reply row (now showing the new version, `meta.versions`): replace that row, do
  not append a new one.
- **`session.changed`** comes after `turn.ended` on a new chat's first turn (the auto-title). Apply `title` / `pinned`
  when they are not null.
- **Notices.** Once the old SSE stream and notification stream are removed, a chat notice depends on the socket watch
  alone (`ChatTurnNotifier.watched`). Remove the old-web branch with them.

### For 60-10 (web message rendering)

- **Titles.** Use `ToolLine.title` and `target` as given; never build a title.
- **File changes.** `file.changed` frames carry one id per path per turn (written again on each write), and `meta.files`
  is the final list.
  - A change can be an empty diff (written back to its first content): show it as "no change".
  - A `too_large` change (not text, over 2 MiB, past the turn's budget, or gone at the end) has no text.
  - `kind: "html"` diffs are already visible text.
- **No plan checklist:** 60-10 §2.4 is not built (§2a FAIL).
- **`meta.rerun`** (via, error) can explain a preamble fallback.

### For 60-11 (web composer and actions)

- **Gating.** Gate on `session.actions` (now with `title`). Every refused action answers `409 not_in_mode`, and a busy
  session `409 turn_running`.
- **Rewind** returns `{text, quote}` for the composer.
- **Edit** body is `{text}` (the quote is taken from the original row; images are not re-sent).
- **Fork** must be offered on replies (a fork at a message you sent, or inside an unanswered exchange, answers `404
  message_not_found`).
- **Version switch** answers `{message}`.
- **Search** answers `[{session_id, seq, title, snippet, ts}]`; title hits use the session's newest visible seq.
- **Quotes** of a message outside the session answer 404; an excerpt over 500 characters answers 422.
- **`@` files:** `GET …/files`.
- **Pins:** `PATCH {pinned}`. The list carries `pinned`; add a list-item type to `web/src/types/chat.ts`.
- **The bell:** add a tile for the chat kinds (`turn_done`, `turn_failed`; `source: "chat"`); today they fall through
  `kindOf`'s default.

### For 60-12 (live acceptance)

On the fleet with kiro-cli 2.37.1, each case with its negative control:
1. Rewind a fact away and ask for it: unknown.
2. Regenerate twice, switch to version 0, then rewind (the fork at the restored id).
3. Fork from a reply, and confirm the original is unchanged.
4. A stage chat: no rerun is offered, and an HTML document's diff shows no `data-cid`.
5. A turn finishing while the chat is not open adds a bell notice with the chat's title.
6. A fork on a fork (the engine keeps the message ids, read in the bundle and not probed).

The Appian Dev MCP titles (UUID → KB name) need the dev environment.

**Final full app run at `e6923f6d`:** `.venv/bin/python -m pytest -q -p no:warnings` → **3503 passed, 5 skipped**
(24 min 22 s, exit 0).

## Context manifest

```toml
areas    = ["chat", "api"]
adrs     = ["ADR-010", "ADR-031", "ADR-034", "ADR-037", "ADR-045", "ADR-053", "ADR-075", "ADR-076"]
lessons  = ["L-021", "L-042", "L-073", "L-094", "L-095", "L-109", "L-114", "L-128", "L-130"]
code     = ["genesis/genesis/chat/tool_titles.py", "genesis/genesis/chat/files.py", "genesis/genesis/chat/reruns.py", "genesis/genesis/chat/events.py", "genesis/genesis/chat/manager.py", "genesis/genesis/chat/store.py", "genesis/genesis/chat/mode_profile.py", "genesis/genesis/api/chat.py", "genesis/scripts/spikes/60-08/**"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-02-probes.md"]
upstream = ["60-02", "60-04", "60-05", "60-06"]
```
