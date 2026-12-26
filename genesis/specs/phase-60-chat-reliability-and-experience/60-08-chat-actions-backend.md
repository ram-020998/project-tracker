# 60-08 — Chat actions backend: tool titles, file changes, quotes, reruns, sessions, notifications

> **Status:** SPEC-DRAFTED 2026-12-26. Repo: genesis (`genesis/chat/tool_titles.py` new, `genesis/chat/files.py` new,
> `genesis/chat/reruns.py` new, `genesis/chat/events.py`, `genesis/chat/manager.py`, `genesis/chat/store.py`,
> `genesis/chat/mode_profile.py`, `genesis/api/chat.py`, the notifications store). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-06/60-07 (S6). Implements
> 60-04 §2.2 rows marked 60-08 and `session.actions`. Fold 60-02 §3 and §4 in before building.

## 1. Per-surface actions (D8, D9, D10 (2), (3))

One table in `mode_profile.py`: for each mode, `{rewind, edit, regenerate, fork, pin, search, title}`. Chat-page
modes (`read_only`, `copilot`, custom agents): all true. The six stage modes and `run_resolve`: all false. The
session read returns it as `session.actions`; every rerun/pin/search route checks it and answers `409 not_in_mode`
(60-04 §2.2). A test walks every mode in `chat/store.py` (L-094: a new mode must be classified).

## 2. Tool titles and targets (D4 item 1, D10 (7), 60-04 §4.8)

- `tool_titles.py`: one function `title_for(tool_id, arguments) -> (title, target)` from 60-02 §4.2's table: file
  tools name the file (`Read technical-design.html`, `Edit technical-design.html`), Appian Dev MCP reads name the
  object (`Read code · GSS_Vendor`), memory and KB tools name what they look up, the sub-agent tool names the
  target agent; anything else falls back to a readable form of the tool id. Arguments come from
  `rawInput.arguments` and identity from `_meta` (L-114).
- An Appian object UUID in the arguments is shown by its KB name only when a current `kb_objects` row confirms it
  (L-095); otherwise the title shows the value given.
- Called in the event mapping (`chat/events.py`), so live frames, the snapshot's `partial` and stored rows carry the
  same title (L-109). The web never builds a title.

## 3. Tool payloads by reference (L-021, ADR-010)

Each tool call's full input and output is written to the session folder (`<session>/tools/<tool_call_id>.json`);
frames and rows carry only `preview` (≤ 2 KiB) and `has_output`. `GET …/tools/{tool_call_id}` reads it, capped at
1 MiB with `output_truncated`. Deleted with the session.

## 4. File changes per turn (D4 item 5, D8, D10 (10))

- Sessions with a working folder (the `cwd_sandbox` modes, the Chat page's output sandbox): at turn start record a
  manifest of the folder (relative path, size, **sha256 of content**, L-130) and copy every text file ≤ 2 MiB into
  `<session>/turns/<turn_id>/before/`, total ≤ 20 MiB (larger files are listed as "too large to diff").
- A write tool's `done` update (path from 60-02 §4.3) publishes `file.changed` at once; at turn end the manifest is
  compared again and every changed or new file gets a `change_id`, an `after/` copy and a `FileChange` on the reply's
  `meta.files` (missed writes are caught here).
- `GET …/changes/{change_id}`: `kind: "html"` files are returned as visible text (stdlib HTML parser, block elements as
  line breaks, attributes ignored, so program-owned `data-cid` values never show, ADR-075); others as text.
- No route restores a file (D8). The copies serve the diff only and are deleted with the session.

## 5. Quotes (D4 item 9, 60-04 §4.5)

A send, queue item or edit with `quote` stores it on the user row's `meta.quote` and writes it into the prompt as a
Markdown blockquote with "Quoting <you|the agent>, <time>:" above the user's text. `excerpt` is capped at 500
characters; the quoted message must belong to the session (404 otherwise).

## 6. Reruns (Chat page only; D4 item 11, 60-02 §3)

Use the mechanism 60-02 §3 proved (expected: a fresh Kiro session primed with the kept conversation; the old Kiro
session left untouched). If 60-02 found no working mechanism for one of them, that action is marked unavailable in
§1's table and listed in the backlog.

- **Rewind** `{to_seq}` (a user message): rows after it are **hidden, not deleted** (`meta.hidden_by` = the rewind
  id): not shown, not exported, not given to memory distillation (ADR-053), kept so a mistaken rewind can be
  investigated. The next send runs on the re-primed session.
- **Edit and resend** `{seq, text}`: rewind to before that user message, then send the edited text (with its quote
  and images) as a new turn `kind: "edit"`.
- **Regenerate** (the last reply only): store the current reply as a version (`chat_message_versions`, m0034), rewind
  to its user message, resend it as `kind: "regenerate"`; the new reply is shown with version arrows. **Switch
  version** changes the shown version; the next send re-primes the Kiro session from the conversation as shown.
- **Fork** `{at_seq}`: a new session in the same mode with copies of the rows ≤ `at_seq` (hidden rows excluded),
  title "Fork of <title>", its own fresh Kiro session primed from them; the original untouched.

## 7. Titles, pins, search (D4 item 15, D10 (3))

- **Auto-title:** after the first turn of a Chat-page session still titled "New chat", the title becomes the first
  user message trimmed to 60 characters at a word boundary (program only; no model call, no credits);
  `title_source = "auto"`. A user rename sets `title_source = "user"` and auto-title never overwrites it.
  `POST …/title/generate` re-applies the same rule.
- **Pins:** `chat_sessions.pinned` (m0034); the session list sorts pinned first.
- **Search:** case-insensitive match over Chat-page sessions' visible message content and titles, newest first, ≤ 50
  hits, a ± 80-character snippet; hidden rows excluded. SQL `LIKE` with escaping (no FTS table in this phase).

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
- Reruns: rewind hides rows and the negative control from 60-02 §3.4; regenerate keeps both versions; fork leaves the
  original's rows and Kiro session unchanged; every rerun in a stage mode and in `run_resolve` → 409.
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
code     = ["genesis/genesis/chat/tool_titles.py", "genesis/genesis/chat/files.py", "genesis/genesis/chat/reruns.py", "genesis/genesis/chat/events.py", "genesis/genesis/chat/manager.py", "genesis/genesis/chat/store.py", "genesis/genesis/chat/mode_profile.py", "genesis/genesis/api/chat.py"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-02-probes.md"]
upstream = ["60-02", "60-04", "60-05", "60-06"]
```
