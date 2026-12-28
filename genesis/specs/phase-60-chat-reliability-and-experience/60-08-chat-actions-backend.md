# 60-08 — Chat actions backend: tool titles, file changes, quotes, reruns, sessions, notifications

> **Status:** SPEC-DRAFTED 2026-12-26. Repo: genesis (`genesis/chat/tool_titles.py` new, `genesis/chat/files.py` new,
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
Markdown blockquote with "Quoting <you|the agent>, <time>:" above the user's text. `excerpt` is capped at 500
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

_(genesis-dev: base commit, the title table as built, the rerun mechanism used, test counts, review verdict, notes for
60-10/60-11.)_

## Context manifest

```toml
areas    = ["chat", "api"]
adrs     = ["ADR-010", "ADR-031", "ADR-034", "ADR-037", "ADR-045", "ADR-053", "ADR-075", "ADR-076"]
lessons  = ["L-021", "L-042", "L-073", "L-094", "L-095", "L-109", "L-114", "L-128", "L-130"]
code     = ["genesis/genesis/chat/tool_titles.py", "genesis/genesis/chat/files.py", "genesis/genesis/chat/reruns.py", "genesis/genesis/chat/events.py", "genesis/genesis/chat/manager.py", "genesis/genesis/chat/store.py", "genesis/genesis/chat/mode_profile.py", "genesis/genesis/api/chat.py", "genesis/scripts/spikes/60-08/**"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-02-probes.md"]
upstream = ["60-02", "60-04", "60-05", "60-06"]
```
