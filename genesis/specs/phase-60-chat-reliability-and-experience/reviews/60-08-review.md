# Review 60-08 — base 64706c97, commit 1cd7e70e (genesis-review, 2026-12-28)

What this change does: it replaces 60-04's last 501 stubs with the Chat-page actions. Tool lines get program-built
titles and targets. Each tool call's payload is stored by reference, and a turn's file changes are tracked through
content-addressed copies. Quotes are written into the prompt. Rewind, edit, regenerate, version switch and fork run
on `session/fork` + a new-process `session/load`, with a preamble fallback. The change also adds auto-titles, pins,
search, `@` files and a bell notice when a turn ends in a chat nobody watches. Hidden rows are filtered by one
predicate (`store.visible`). The §2a `todo_list` probe FAILED, and that is written into the umbrella, 60-10 and the
new backlog file.

Commit resolved: `git rev-parse --short 1cd7e70e` = `1cd7e70e` = HEAD of genesis master, tree clean.

## Gates I ran (targeted, as asked)

- `.venv/bin/python -m pytest -q -p no:warnings tests/test_chat_actions.py tests/test_chat_files.py tests/test_chat_reruns.py tests/test_chat_tool_titles.py tests/test_chat_wire.py tests/test_chat_turns.py` → **335 passed** (42.8 s).
- SDK `packages/kiro-agent-sdk`: `pytest -q` → **454 passed**; `ruff check src tests` → clean.
- `.venv/bin/ruff check genesis` plus the four new test files → clean.
- web: `tsc --noEmit` exit 0; `vitest run src/test/fixtures/phase60-contract.test.ts` → 88 passed.
- Stale bundle: `vite build --outDir /tmp/6008-static` then `diff -r /tmp/6008-static web/static` → identical.
- Not re-run by me: the full app suite (3498 passed / 5 skipped per the author), genesis-core, web lint and the full vitest
  run. The author's results are taken as reported.

## Checklist

ADRs
- [OK] ADR-001: LangGraph owns control flow. Nothing here orchestrates. The reruns are program code (`reruns.py`), and the agent only answers turns.
- [OK] ADR-002: agent steps stay narrow Kiro turns over ACP through `kiro-agent-sdk`. The fork and load go through `KiroACPClient.fork_session` / `load` (`client.py:297`).
- [OK] ADR-004: MCP servers are still per session. `fork_session` passes the client's own `mcp_servers` (`client.py:314`), and the next start re-sends them.
- [N/A] ADR-005: no registry change.
- [OK] ADR-010: bulk stays out of rows and frames. Tool payloads go to `<session>/tools/<id>.json` and file copies to `blobs/` (`files.py:1-25`). Frames carry only `preview` and `has_output` (`turns.py:651`).
- [N/A] ADR-011: no workflow agent node.
- [N/A] ADR-012: no worker change.
- [N/A] ADR-019: no core-major change.
- [OK] ADR-020: the global Kiro config is untouched. The probe used a scratch Genesis-owned `KIRO_HOME` (`scripts/spikes/60-08/README.md`).
- [N/A] ADR-021: no workflow gates.
- [OK] ADR-023: these are FastAPI routes in the app, with no LangGraph Server.
- [OK] ADR-026: no bind or auth change.
- [N/A] ADR-027: types and fixtures only on the web side, no UI.
- [OK] ADR-028: every route is under `/api` (`api/chat.py` `_register_phase60_action_routes`), and the client comment is updated (`web/src/lib/api/chat.ts:38`).
- [OK] ADR-029: the trust set is unchanged. The §2a FAIL means no projection change.
- [OK] ADR-030: SQLite only. The new queries are plain SQL on the repositories (`store.py:396-495`).
- [OK] ADR-031: chat stays read-only. The new actions are program-side. No tool is added. The fork process gets the same projection.
- [OK] ADR-032: credits stay metered. `session_usage_total` counts each version once and keeps hidden rows (`store.py:332-357`; test `test_regenerate_keeps_both_versions_and_a_switch_re_primes` asserts 3× the metered value). See m1 for the fork copy.
- [N/A] ADR-033: no copilot tool change.
- [OK] ADR-034: agent writes stay in the sandbox. Genesis's own copies live in `chat_sessions_dir`, outside the agent's writable root (`files.py:5-7`).
- [N/A] ADR-035: no run input files.
- [OK] ADR-037: the KB stores no source. Tool payloads, which may hold SAIL from Dev MCP reads, are chat-session files deleted with the session, not KB rows. `kb_resolver` only reads names (`tool_titles.py:296`).
- [N/A] ADR-041, ADR-042, ADR-043: not touched.
- [OK] ADR-045: the reruns use advertised ACP methods (`session/fork`, `session/load`), and `_kiro/checkpoint/revertMultiple` is never called (grep: no occurrence outside docstrings).
- [N/A] ADR-046, ADR-047, ADR-049, ADR-050, ADR-051: not touched.
- [OK] ADR-053: hidden rows are never distilled (`memory/chat_read.py:56` filters on `visible()`; asserted in `test_rewind_hides_rows_and_the_next_turn_loads_the_fork_cut_before_them`). See m4 for forked copies.
- [N/A] ADR-054, ADR-055, ADR-059, ADR-060, ADR-061, ADR-062, ADR-063, ADR-065: not touched.
- [N/A] ADR-068: no design-object write.
- [N/A] ADR-069: no workflow skills.
- [N/A] ADR-071, ADR-073, ADR-074: not touched.
- [OK] ADR-075: the HTML diff is visible text only. `_Visible.handle_starttag` ignores attributes (`files.py:309`). Test `test_a_turn_that_writes_two_files_records_two_changes_and_an_html_diff_without_data_cid`.
- [OK] ADR-076: a locked spec cannot change through a rerun. Every rerun route is `409 not_in_mode` in the six stage modes (`mode_profile.py:432`; `test_every_rerun_pin_title_route_is_not_in_mode_outside_the_chat_page`), and no route restores a file (D8).
- [OK] ADR-077: the review ran without `--trust-all-tools`. The context was pulled by genesis-ctx.
- [OK] ADR-080: one repo, no new internal dependency entries.
- [N/A] ADR-081 to ADR-085: not touched.
- [OK] ADR-086: kiro-cli is started as before. A fork is never prompted in the process that made it. `fork_kiro` always closes that client (`reruns.py:139`), and the next `_ensure_started` → `_resume` → `client.load` re-sends the agent and verifies activation for the fork (SDK `load`). Tests `test_a_fork_the_engine_left_on_vibe_is_never_prompted` and SDK `test_the_fork_is_activated_by_session_load_in_a_new_client`.
- [N/A] ADR-087 to ADR-099: not touched.

Lessons
- [OK] L-001: MCP env lists pass through unchanged (`fork_session` reuses `options.mcp_servers`).
- [N/A] L-002, L-003, L-004, L-007: not touched. The legacy fold only gets the new title (`turns.py:635`).
- [N/A] L-010: no client prefix change.
- [OK] L-016: same as ADR-032.
- [OK] L-017: trust is unchanged and stays fail-closed.
- [N/A] L-018, L-019: not touched.
- [OK] L-021: tool output goes to the session folder by reference. `GET …/tools/{id}` is capped at 1 MiB with `output_truncated` (`files.py:107-125`; `test_tool_payloads_are_stored_by_reference_and_capped`).
- [N/A] L-024: no skill loading change.
- [OK] L-025, L-027: ruff is pinned as before. Both ruff runs are clean.
- [N/A] L-030: web types changed, so the frontend job runs.
- [N/A] L-031, L-039, L-041: not touched (L-039: `ChatStore.get` and `list` compute `message_count` with the same `visible('m')`, `store.py:182,201`).
- [OK] L-042: an `@` file is a relative path the agent reads itself (`files.py:395-421`). No content is inlined.
- [OK] L-044: I checked the engine's fork against the installed 2.37.1 bundle. `unstable_forkSession` → `mbo()` throws `MESSAGE_NOT_FOUND` for an id the parent session lacks and copies the parent's messages with their ids. So a fork of a fork at an original id works, and an unknown id fails closed to the preamble.
- [OK] L-045: same as ADR-045.
- [N/A] L-046, L-047, L-048, L-051, L-056, L-057: not touched (export reads `msgs.list`, so hidden rows are excluded).
- [N/A] L-058, L-061: no run→artifact bridge.
- [N/A] L-064, L-068, L-069: not touched.
- [N/A] L-073: no stage HTML resolution. The diff reads the sandbox files.
- [N/A] L-081: `title_source` defaults to `user` (m0034). An old "New chat" session is never auto-titled afterwards. That is acceptable and needs no change.
- [OK] L-086: attributes are ignored, so `data-cid` values never show.
- [N/A] L-087, L-088, L-089: process lessons, not code.
- [OK] L-091: read-validate-write transactions take the lock first: `hide_from`, `archive_version`, `show_version` and `finish_version` start with `BEGIN IMMEDIATE`, and `finish_version` is a CAS on `state=running` (`store.py:398,470,485,818`).
- [N/A] L-092: the new test modules have unique names and no `__init__.py`.
- [OK] L-093: the regenerate version is stored (`finish_version`) before `_announce` (`turns.py:853` then `_announce`). The notice fires from `notify_turn_end` after the store.
- [OK] L-094: every `chat_messages` reader was listed (grep `chat_messages|msgs\.(get|list)|\.page\(`). `list`, `page`, `count`, `latest_prompt`, `ChatStore.get/list`, `search`, `search_titles` and `memory/chat_read.messages` filter on `visible()`. The by-seq readers (`_quote_refusal`, `_target`, `switch_version`) check `hidden_by` themselves. `notices.on_turn_end` reads the new reply, which cannot be hidden. `resolve.py:331,580` are Resolve-only, and Resolve cannot rerun. A test walks every mode (`test_every_mode_of_the_store_is_classified_and_has_a_profile`).
- [OK] L-095: a UUID becomes a name only when a current `kb_objects` row (in a tracked app, `valid_to_sync IS NULL`) confirms it. Otherwise the title shows the value and the target has `ref: null` (`tool_titles.py:268-273, 279-315`; `test_a_uuid_is_shown_by_name_only_when_the_kb_confirms_it`).
- [OK] L-096: the new routes are literal-suffixed (`/tools/{id}`, `/changes/{id}`, `/files`, `/rewind`, `/fork`) and do not shadow each other. `/chat/search` is not under `/sessions/`.
- [N/A] L-098 to L-101, L-104, L-105: not touched.
- [OK] L-107: `_end_files` runs in the shielded store path before `_store` (`turns.py:494`). A begin failure sets `files=None` and the turn goes on (`turns.py:331-339`).
- [OK] L-109: one title function feeds the live frame, the snapshot's partial, the stored row, the sub-agent record and the legacy event (`turns.py:633-635`; `test_live_snapshot_and_stored_titles_are_one_title_never_the_frames`). One action list feeds `session.actions` and the route gates (`mode_profile.allows`). Exception: m5 (a duplicated change reader).
- [OK] L-111: the review does not replace live acceptance (see Not checked).
- [N/A] L-112: no release yet.
- [OK] L-113: activation is judged per session. `Session._foreign` drops another session's frames (`session.py:113-122`; SDK `test_without_the_session_filter_the_forks_frames_would_move_this_session`). A fork is only prompted after a new-process load.
- [OK] L-114: identity comes from the SDK's `ToolCall.name` and `raw_input`, never the frame title (`turns.py:117-120`). Engine steps write no payload (`files.py:50, 98`; asserted `manager.tool_io(rec.id, "tool_load_1") is None`).
- [N/A] L-115, L-116: not touched.
- [OK] L-117: the 60-08 probe used the real projection, one case per session and a negative control (`todo-control`), plus a doctored-recording self-test (README table).
- [N/A] L-118 to L-120, L-125: not touched.
- [OK] L-128: ids are checked as one segment before any join: `tool_path` (`check_id`), `stored_change` (`check_id`), `session_dir` for both session folders. A file path must resolve inside the working folder (`_resolve_inside`). `list_files` drops symlinks out of the folder (`test_a_path_outside_the_working_folder_is_refused`, `test_the_at_file_list_is_relative_without_dotfiles_and_inside_the_folder`).
- [N/A] L-129: the fixtures and evidence are synthetic `PRB` prompts with no memories.
- [OK] L-130: changes are keyed on sha256 of the content up to 64 MiB, and past that on size, mtime, ctime and inode (`files.py:139-170`). `os.utime` same-size test: `test_a_write_the_frames_did_not_show_and_a_same_size_same_mtime_rewrite_are_caught`.
- [N/A] L-131 to L-136: not touched.

Gates
- [OK] app pytest: 335 targeted tests passed (my run). The full 3498 / 5 skipped is the author's run.
- [OK] `ruff check genesis`: clean (my run).
- [OK] SDK pytest 454 passed and `ruff check src tests` clean (my run).
- [OK] web: `tsc` clean and the contract vitest passed (my run). Lint and the full vitest are the author's runs.
- [OK] `npm run build`: a fresh build to /tmp is identical to `web/static` (my run).
- [OK] no 501 is left: `grep not_built|501 genesis/api genesis/chat` finds only docstrings. `CHAT_ERROR_STATUS` has no `not_built` (`wire.py:73-81`), and the web test asserts no 501 code is left. See n1 for one stale docstring.

## Findings

### Blockers
none

### Majors
none

### Minors

- m1 **The fork copies the original's metered usage onto its rows** (`store.py:403-414` `copy_rows`, called at
  `reruns.py:272`). What: each copied row keeps `usage`, so `session_usage_total(fork)` and the fork's export total
  include credits spent in the original chat. Problem: fork a chat that cost 0.8 credits, and the new chat reads 0.8
  before it has run a turn. Two chats then show 1.6 for 0.8 metered. ADR-032's figure stays "metered" but is charged to
  the wrong session. Fix: copy rows with `usage=None` (a one-word change in `copy_rows`) and add an assert to
  `test_fork_copies_the_rows_and_leaves_the_original_untouched`. If skipped: every fork inflates per-chat cost.

- m2 **A regenerate overwrites the prompt's engine message id, so switching back to version 0 loses the fork path
  later** (`turns.py:755` `set_kiro_message_id(self.user_seq, …)` with `user_seq` = the regenerated prompt;
  `store.py:478-495` `show_version` does not restore it). Case: U1 A1 U2 A2. Regenerate A2: U2's id becomes F1's new id.
  Switch to v0: the chat's Kiro session is K0. Send U3, then regenerate or rewind A3. `plan_prime` forks K0 at U2's F1
  id, the engine answers `MESSAGE_NOT_FOUND` (checked in the 2.37.1 bundle, `mbo()`), and the turn falls back to a
  preamble. This fails closed, but the user pays a preamble turn and loses the exact Kiro state. Fix: store the
  prompt's `kiro_message_id` in each version's `meta_json` wrapper beside `kiro_session_id` (`_insert_version`), and
  restore it in `show_version`. Add one test for switch-then-rewind.

- m3 **The bell names a new chat "New chat"** (`turns.py:282` `_announce` → `notify_turn_end` runs before `turns.py:293`
  `_after_turn` → `_auto_title`). Case: a new chat, the person leaves the page, and the first reply ends. The bell says
  "New chat: the agent replied" while the list shows the auto title. Fix: run `self._auto_title(session_id)` at the
  start of `notify_turn_end` (or in `ChatTurnNotifier.on_turn_end` before it reads `rec.title`), and keep the
  `_after_turn` call as a no-op second pass.

- m4 **A fork's copied rows are distilled into memory a second time** (`memory/chat_read.py:27` `sessions_since`
  returns the fork as a new session; `copy_rows` gives its rows no mark). Case: fork a 30-message chat, and the next
  memory job reads those 30 messages again as a new conversation, which can add duplicate memories (ADR-053; I found
  no dedupe step in `genesis/memory/`). Fix: `copy_rows` sets `meta.copied_from = <old seq>`, and
  `ChatReadAccessor.messages` adds `json_extract(meta_json,'$.copied_from') IS NULL`, next to `visible()`. Test it in
  the fork test.

- m5 **Two readers of one change** (`manager.py:1360-1370` `ChatManager.change` is never called; `api/chat.py`
  `get_change` re-implements it). Problem: L-109 says one reader. A fix to one copy will miss the other. Fix: delete
  `ChatManager.change`, or have the route call it through `asyncio.to_thread` for the file part. Delete the unused one.

- m6 **A live `file.changed` can name a change that never resolves** (`turns.py:684-690` publishes on `done`;
  `files.py:263-266` `end()` pops a change whose file was removed or written back to its first content). Case: the
  agent edits `a.md`, then restores it in the same turn. The live frame announced `f-…`, the reply's `meta.files`
  omits it, and `GET …/changes/f-…` is `404 change_not_found`. Fix: keep the record and store it with
  `too_large: false, before == after` (an empty diff). If 60-09/60-10 rely on the frame's id, also state in 60-04 §3.3
  that `meta.files` replaces the live list at the end.

- m7 **A fork at a user message leaves that message in the transcript but outside the agent's context**
  (`reruns.py:268-269`: `k` = the last prompt whose reply is in the copied rows). Case: "Fork from here" on U3 (60-11
  allows any message). The fork shows U1 A1 U2 A2 U3, but the Kiro fork ends at A2. The next send's agent has never
  seen U3, though the transcript shows it unanswered. Neither the spec ("fork at the last kept user message", which
  would bring A3 into Kiro) nor this build is consistent. Fix (smallest): copy the rows only up to `k`'s reply when
  `at_seq` is a prompt with no kept reply, or refuse such an `at_seq` with `message_not_found`. Record the choice in
  the As built and in 60-11 §61.

### Nits

- n1 `genesis/chat/wire.py:20` still says "the new routes are 501 stubs in `genesis/api/chat.py`". Update the module
  docstring.
- n2 `meta.rerun.via = "new"` is recorded while a preamble is sent when the kept rows hold no replied prompt but do
  hold rows. Example: a fork at the first message (`reruns.py:276` sets `via: "new"`, and the next `_ensure_started`
  builds a preamble from the copied U1, `manager.py:454-457`). Record `via: "preamble"` when `rows before` is not
  empty.
- n3 The quote wording "Quoting you|me, <time>:" (agent → "you", person → "me") is right. The prompt is the person
  speaking to the agent, and the spec's literal "<you|the agent>" would tell the agent that the person's own words are
  "you". Fix the §5 wording in the spec and list it among the As built decisions.
- n4 Deviations to list in the As built: content-addressed `blobs/` + `before.json` in place of `turns/<id>/before|after/`
  copy folders (I agree: same lifetime, dedupe, the diff source is still the copies); `output_ref` always null (60-04
  already says so); images are not re-sent on edit or regenerate (they are not stored; §6 says "with its quote and
  images"); steer rows between a regenerated prompt and its reply stay visible, although the new version never saw them;
  rewind notes live in memory only.
- n5 `@appian-dev/getApplication` is titled "Get application" without its `appUuid` (`tool_titles.py:39`: no named
  argument, and `appUuid` is not in `_FALLBACK_NAMES`). Showing the scope in the fallback would name the app.
- n6 `ChatTurnNotifier.watched`'s old-web branch (`runner.listeners`, `_note_subs`, `notices.py:79-83`) has no test
  through the real `ChatManager`. The stub test covers only the socket count. It goes away in 60-09, so a one-line
  test there is enough.

## Answers to the brief's specific checks

- **Locks:** `reruns.exclusive` and `start_turn` both test `locked()` and then `await acquire()` on a free
  `asyncio.Lock`, which takes it without suspending, so nothing can race the check. `prepare()` runs synchronously under
  the lock before any row is stored, and an exception releases it (`started=False` finally). The fork for edit and
  regenerate runs inside the turn task, which already holds the lock (`turns.py:415`). Idle reap skips a locked
  session. OK.
- **Crash safety:** `plan_prime` clears `kiro_session_id` before any await, in the same synchronous step as
  `hide_from` / `archive_version`. A stop at any later point resumes fresh, with only the visible rows as preamble. A
  regenerate's marker carries `message_seq`, so restart recovery stores an interrupted version, not a second reply
  (`manager.py:1515`; `test_a_regenerate_cut_by_a_restart_is_an_interrupted_version_not_a_second_reply`). OK.
- **Per-session activation:** OK (ADR-086 line). The same-process PASS in the probe is recorded but not used.
- **Hidden-row readers:** OK (L-094 line), plus m4 for fork copies.
- **Notification watcher:** correct for the socket and the old SSE streams. m3 covers the title order, and n6 the
  missing old-web test.
- **Path checks:** OK (L-128 line).
- **501:** none left.

## Not checked

- The full app suite, genesis-core, web lint and the full vitest run: I took the author's results, as the brief asked,
  to avoid a parallel full run.
- No live acceptance against kiro-cli 2.37.1: rewind, regenerate twice, fork, version switch, the notice and the bell
  on a fleet instance (L-111). The engine's `MESSAGE_NOT_FOUND` behaviour for an id the session lacks was read from the
  installed bundle, not probed.
- With the old web (before 60-09): whether its send stream detaches when the person leaves the chat page. If it stays
  attached, no notice is raised.
- The spike's credit figure (~0.25) and the evidence scrub were not re-run.

## Verdict: SHIP

No blockers and no majors; every gate I ran is green. The minors (m1–m7) should be fixed in a follow-up commit
before 60-09 builds on these shapes, m1, m2 and m6 above all, or filed in `specs/backlog/phase-60-follow-ups.md`. List
the n3/n4 decisions in the As built.

---

# Round 2 — fix commit 7f726c8f on 1cd7e70e (genesis-review, 2026-12-28)

What this change does: it fixes round 1's m1–m7 and n1, n2, n5, n6 in 13 files (157+/60−), backend only. Forks no
longer copy usage and mark their copies `copied_from`, which memory skips. Each reply version keeps its prompt's engine
message id, and showing a version restores it. The auto-title runs before the turn-end listeners. There is now one
change reader. A file written back or removed inside a turn keeps its change. A fork at a prompt is refused.

## Gates I ran (targeted, as asked)

- `git rev-parse --short HEAD` = `7f726c8f`, clean tree. `git diff --stat 1cd7e70e 7f726c8f` touches nothing under
  `web/` or `packages/`, so the web gates, the stale-bundle guard and the SDK suite do not apply.
- `.venv/bin/ruff check genesis`: All checks passed.
- `pytest tests/test_chat_actions.py tests/test_chat_reruns.py tests/test_chat_files.py tests/test_chat_tool_titles.py
  tests/test_chat_wire.py tests/test_chat_turns.py`: **338 passed**, which matches the author.
- `pytest tests/test_memory_jobs.py tests/test_memory_store.py` plus the notification tests: 25 passed.
- A probe outside the repo (`/tmp/r2probe/test_probe_6008.py`, reusing `test_chat_reruns`' fixture and helpers) for
  R2-m1 below. Its output was `copied: [user PRB one, assistant A:PRB one, user PRB two, user PRB steer]`,
  `forked at: {'from': 'kiro-1', 'message_id': 'umid-1'}`, `note: {'via': 'fork'}`.
- I did not re-run the author's 929-test subset or the mutations; I took them as stated.

## Checklist (lines this diff reaches; the rest as in round 1)

- [OK] ADR-032 — credits are metered, never estimated: `copy_rows` now writes `usage=None` (`store.py:425`, the
  `_insert_message(..., None, meta)` call), so a fork's total starts at 0. Asserted in
  `test_fork_copies_the_rows_and_leaves_the_original_untouched` (`c.usage is None`).
- [OK] ADR-053 — distillation reads each message once: `ChatReadAccessor.messages` adds `original()` beside `visible()`
  (`memory/chat_read.py:57`), and the fork test asserts that only the fork's own turn is read. Personal scope is
  unchanged.
- [OK] ADR-031/033/034/086 — the diff adds no tool, trust change, write path or engine start. `fork_kiro` and
  `apply_prime` are unchanged.
- [OK] ADR-028 / L-010 — no route was added. `GET …/changes/{id}` stays under `/api` (`api/chat.py:609`).
- [OK] ADR-030 — SQLite only. `original()` uses `json_extract` on `meta_json`, like `visible()`.
- [OK] L-109 — one reader: `ChatManager.change` is gone. The route calls `change_record` and then `files.read_change`
  (`api/chat.py:615-620`). `grep -rn "\.change(" genesis tests` finds no caller left, and the tests now go through
  the same two calls (`test_chat_files.py` `_diff`).
- [OK] L-093 — store before announce: `notify_turn_end` (`turns.py:918`) still runs after `_store` and after the
  `turn.ended` publish (`turns.py:908`). The new `session.changed` from the auto-title follows `turn.ended`.
- [OK] L-091 — `show_version`'s new prompt-id write is inside the existing `BEGIN IMMEDIATE` transaction
  (`store.py:510-512`). `_insert_version`'s read of the prompt id runs on the same open write transaction in both
  `archive_version` and `finish_version`.
- [OK] L-094 — callers of every changed signature: `archive_version` (1 caller, `reruns.py:232`), `finish_version`
  (`turns.py:856` passes `prompt_seq`; `manager.py:1510` recovery leaves it out, see the m2 answer below),
  `_insert_version` (3 internal), `copy_rows` (1, `reruns.py:278`), `plan_prime` (rewind, edit, regenerate),
  `ChatManager.change` (no caller left). `PRIVATE_META_KEYS` is applied in one place
  (`wire.py:279`, `MessageMeta._read_stored`), which every session read and frame uses (`_wire_message`).
- [OK] L-128 — `change_record` still validates the id through `stored_change` → `wire.check_id`
  (`files.py:401-403`). The route also checks it first (`bad("change_id", …)`).
- [OK] L-129 — the new tests use synthetic `PRB …` text only.
- [OK] Gates — ruff and the targeted pytest are green (above). The web, build and SDK gates are N/A: no file under
  `web/` or `packages/` changed.
- [N/A] Every other ADR and lesson line from `genesis-ctx check --since 1cd7e70e` (ADR-001/002/004/005/010/011/012/
  019/020/021/023/026/027/029/035/037/041–043/045–047/049–051/054/055/059–063/065/068/069/071/073–099; L-001/003/004/
  007/016–019/024/025/027/030/031/039/041/042/044–048/051/056–058/061/068/069/073/081/086–089/092/096/098–101/104/105/
  107/111–120/125/130–136): the diff does not touch run graphs, workflows, MCP injection, the web, the release, the
  Hub, test execution or the SDK. The round 1 answers stand.

## Answers to the brief's specific checks

- **m1: OK.** See ADR-032 above.
- **m2: OK.** Case U1 A1 U2 A2, then regenerate A2. `archive_version(A2, K0, U2.seq)` stores v0 with U2's id from
  K0. The turn's `user_message_id_assigned` sets U2's new id (`turns.py:755`) before `finish_version(prompt_seq=U2)`
  reads it, so v1 holds the new id. `show_version(0)` writes the K0 id back. This is proven by
  `test_a_version_switch_restores_the_prompts_engine_id_for_a_later_fork`, which goes on to the rewind and asserts the
  fork at `umid-2` from `k0`.
  **The recovery path** (`manager.py:1510`, `kiro_session_id=None`, no `prompt_seq`) stores a version with no prompt
  id. Showing it later sets the chat's Kiro session to None (`reruns.py:251-253`, because `kid` is None) and leaves the
  prompt's id alone. The next turn starts fresh with a preamble, so no fork is ever planned from that version's ids.
  Passing `prompt_seq` there would gain nothing. Switching from it back to v0 still restores K0 and its id. OK.
  **Two edge cases fail closed as before:** a version whose prompt never got an id event stores the old id, and a
  NULL `prompt_message_id` makes the next fork report "no engine message id". Neither is a regression.
- **m3: OK.** `_auto_title` runs at the top of `notify_turn_end` (`manager.py:1601`), after `turn.ended` is
  published (`turns.py:908`, `_frame` → `live.publish`, synchronous) and before the listeners. Order on the socket:
  `turn.ended`, then `session.changed`. `_after_turn` is now only the queue dispatch, and its one caller
  (`turns.py:293`) is unchanged. `_announce` is reached on every end path (the `finally` at `turns.py:279-281`), so
  title coverage is unchanged. The bell test asserts `"PRB one: the agent replied"`.
- **m4: OK, including a fork of a fork.** `meta.setdefault("copied_from", r.seq)` (`store.py:424`) keeps the first
  mark, and the copy's `meta` is read raw from the store (`msgs.list`, not through `MessageMeta`), so the second fork
  keeps it. A row that a fork itself produced has no mark and gets one when it is forked again. A regenerate inside a
  fork writes the new turn's `meta` (`finish_version`, `store.py:859`), so the new reply counts as original, which is
  right. No test covers fork-of-fork (n-R2-4).
- **m5: OK** (L-109 above). One side effect: the stored record's small JSON is now read on the event loop
  (`manager.py:1360-1367`); before, the route read it in a thread. It is one small file, so this is fine.
- **m6: the case round 1 named is fixed and tested; the new "removed" branch is not** (R2-m2). On no-op changes:
  yes, a successful write that ends at the file's first content is now in `meta.files` with `op: "update"` and an empty
  diff. `written` runs only on a write tool's `done` (`turns.py:381`), so a failed write does not add one. I accept
  it: the live frame already showed the file, and an empty diff is the truth. 60-10 should show it as "no change",
  not as an empty diff box.
- **m7: incomplete** (R2-m1). No current caller forks at a prompt: the only caller is `POST …/fork`
  (`api/chat.py:689`), no backend code calls `fork_session`, the web has no fork call yet (60-11), and the 338 tests
  pass with the guard in place. But the guard tests only the row it is given.
- **n1: OK** (`wire.py:19-20`).
- **n2: OK, with a dead branch.** `plan_prime` returns `keep=True` when notes are kept but no prompt (`reruns.py:110`),
  and `apply_prime` then records `preamble`. This matches the preamble `_ensure_started` sends, since `fresh` is only
  set for `/clear` (`manager.py:695`). See n-R2-1 and n-R2-2. No test covers it.
- **n5: OK, as a scope.** See n-R2-3.
- **n6: OK.** `test_no_notice_while_the_old_web_streams_the_turn` goes through the real `ChatManager` and the old
  stream route.

## Findings

### Blockers
none

### Majors
none

### Minors

- R2-m1 **A fork at a steer or note row inside an unanswered exchange keeps the hole m7 closed for prompts**
  (`reruns.py:271-275`). What: the guard refuses `at_seq` only when that row `is_prompt`. Problem: a steer row has
  `meta.kind = "steer"` and is stored mid-turn, before the reply (`manager.py:667`), so the rows are U1 A1 U2 S2 A2.
  "Fork from here" on S2 is allowed (60-11 §61 offers Fork on any message). The probe above shows the fork copying
  `U1 A1 U2 S2` and forking Kiro at `umid-1` (U1) with `via: "fork"`. The next agent has never seen U2 or S2, but the
  transcript shows them with no reply. This is the same defect as m7. A note posted during a running turn
  (`enqueue_agent_note`, a system row) gives the same case. Fix: refuse when the copied rows hold a prompt with no reply
  after it, and drop the `is_prompt(at)` test:
  `if any(is_prompt(p) and p.seq not in replied for p in rows): raise MessageNotFound(...)` (after computing
  `replied`). Extend the m7 assert in `test_fork_copies_the_rows_and_leaves_the_original_untouched` with a steer row.
  If skipped: forking from a steer silently loses that exchange from the agent's context.

- R2-m2 **A file removed inside the turn reads as `too_large`, the contract does not say so, and the branch has no
  test** (`files.py:287-291`). What: when the file is gone at the end, the change is kept with `after=None,
  too_large=True`. Problem: the comment says "created and removed again", but the branch also handles a file that
  existed before, was written, and was then deleted (`op: "update"`). That reply's `meta.files` then lists an update
  of a file that no longer exists. Its diff answers `too_large: true`, while the `ChangeDiff` docstring
  (`wire.py:483-484`) and 60-04 §2 row `GET …/changes/{change_id}` (line 54) define `too_large` as "not text, over
  2 MiB, or past the turn's 20 MiB copy budget". 60-10 will then show "too large to show" for a deleted file.
  Fix (smallest): add "or gone when the turn ended" to the `ChangeDiff` docstring and to the 60-04 line 54 note, fix
  the comment to "removed before the turn ended", and add one `test_chat_files.py` case (write `b.md`, delete it, assert
  the live id resolves with `too_large`). A `removed` op or flag would be clearer, but it changes the contract (60-04)
  and can wait for 60-10. If skipped: the wire doc is wrong for this case, and the branch can break without any test
  failing.

### Nits

- n-R2-1 `reruns.py:283`: `"new" if not rows else "preamble"` is dead code. `rows` always holds `at` (checked at
  `reruns.py:269`), so it is always `"preamble"`. Write `{"via": "preamble", "error": None}`.
- n-R2-2 `reruns.py:148`: the n2 path (`keep=True`, `error=None`, no fork source) logs a WARNING "rerun without a fork
  (None)" for a normal case. Log only when `prime.error` is set.
- n-R2-3 `tool_titles.py:295-296`: the scope is an `appUuid`, so the title reads "Get application 1f0c…" (a raw
  UUID), and a list tool with no query reads "List constants 1f0c…", as if a constant had that name. Use `f"{phrase}
  in {scope}"` for the list tools, and resolve the UUID through the KB resolver when one is given, as object UUIDs are.
- n-R2-4 No test forks a fork (m4's `setdefault`) and none covers n2's `via`. One assert each in the fork test would do.
- n-R2-5 A regenerate inside a fork stores a new (original) reply to a copied prompt that memory skips, so
  distillation reads the answer without its question. This is acceptable for now. Note it in the As built if memory
  quality matters there.

## Not checked

- The author's 929-test subset and the three mutations: I did not re-run them.
- Live acceptance on kiro-cli 2.37.1 (L-111): a version switch, then a rewind, forking the restored id on a real
  engine; the bell title on a fleet instance.
- Whether 60-09/60-10 read the live `file.changed` list or `meta.files` at the turn end (they are not built).

## Verdict: SHIP

No blockers and no majors. Ruff and the targeted tests are green at 7f726c8f. m1–m5 and the n-items are fixed
correctly, each with a test that fails without the fix (the author's mutations, and my reading of the asserts). m6
and m7 are fixed for the cases round 1 named, but each misses one path: R2-m1 (a fork at a steer or note row) and
R2-m2 (a file removed inside the turn reads as `too_large`, with no test). Fix both before 60-11 adds "Fork from here"
and 60-10 renders diffs, or file them in `specs/backlog/phase-60-follow-ups.md`. The nits are optional.

---

# Round 3: fix commit e6923f6d on 7f726c8f (genesis-review, 2026-12-28)

What this change does: it fixes round 2's R2-m1, R2-m2 and n-R2-1 to n-R2-4 in 7 files (69+/11−). `fork_session` now
refuses a fork when any copied prompt has no copied reply. The "removed inside the turn" branch is documented as
`too_large` in the comment, `wire.ChangeDiff`, `web/src/types/chat.ts` and 60-04 §2.2, and it has a test. The fork's
default note is a constant `preamble`. `apply_prime` warns only on a real error. A List or Search tool with only an app
scope reads "… in <app>". New tests cover a fork of a fork and a rewind that keeps only notes. n-R2-5 is left for the
As built, as round 2 allowed.

## Gates I ran (targeted, as asked)

- `git diff --stat 7f726c8f e6923f6d`: `genesis/chat/{files,reruns,tool_titles,wire}.py`, `tests/test_chat_{files,
  reruns}.py`, `web/src/types/chat.ts` (one comment line, so `web/static` is unaffected and the stale-bundle guard
  does not apply).
- `.venv/bin/python -m pytest -q tests/test_chat_reruns.py tests/test_chat_files.py tests/test_chat_tool_titles.py`:
  **179 passed**. I took the author's six-file run (340 passed), ruff, tsc, lint, the phase60-contract vitest and the
  `is_prompt(at)` mutation as stated.
- A read-only probe of `title_for` at e6923f6d: `listApplicationObjects{appUuid}` → "List application objects in
  1f0c-a", `listConstants{appUuid}` → "List constants in 1f0c-a", `getApplication{appUuid}` → "Get application 1f0c-a".
- project-tracker (uncommitted): 60-04 line 54 now says `too_large` is true for a file that is "not text, over 2 MiB,
  past the turn's 20 MiB copy budget, or gone when the turn ended", with `before` and `after` both null.

## Checklist (lines this diff reaches; the rest as in rounds 1 and 2)

- [OK] L-109 (one contract home): the `too_large` meaning now reads the same in all four places: `files.py:288-290`,
  `wire.py:483-484`, `web/src/types/chat.ts:592` and 60-04 line 54. `read_change` already returns
  `before=None, after=None` for a stored `too_large` (`files.py:381-382`), so the new test's
  `d.before is None` holds for the `update` case too.
- [OK] L-094 (every consumer): `fork_session` has one caller (`POST …/fork`). The new guard reads only `rows`, which
  `msgs.list` builds without hidden rows (`store.py:370-378`), so a rewound exchange cannot make a visible prompt look
  answered. `title_for`'s scope branch feeds every tool-title consumer through one function, as before.
- [OK] ADR-032 / ADR-053 / ADR-031/033/034/086: no change to usage, memory, trust, tools or engine start.
- [OK] L-129: the new tests use synthetic `PRB …` text only.
- [OK] Tests for the fixed bugs: R2-m1 by the steer assert in `test_fork_copies_the_rows_and_leaves_the_original_
  untouched` (`test_chat_reruns.py:305-311`), which the author's mutation proves fails on the old guard (a steer is not
  `is_prompt`, `reruns.py:80-84`, so the old check let it through). R2-m2 by
  `test_a_file_removed_inside_the_turn_keeps_its_change_as_too_large` (`test_chat_files.py:64-88`), covering both a
  created and an existing file.
- [N/A] Every other ADR and lesson line from rounds 1 and 2: this diff does not reach them.

## Answers to the brief's specific checks

- **R2-m1: OK, correct and complete.** `reruns.py:272-276` computes `replied` (a prompt with any assistant row after
  it), then refuses if any copied prompt is outside it. Cases:
  - U1 A1 U2 S2, fork at S2: U2 has no reply, so the fork is refused. This is the round 2 hole.
  - U1 A1 U2 N (a note posted mid-turn), fork at N: refused the same way.
  - U1 A1 N, fork at N: allowed. It copies the note and forks Kiro at U1, which is correct.
  - A fork at a prompt (m7): still refused, since that prompt is the unreplied one.
  - An earlier failed turn: `_store` writes a reply row for every outcome, failed and stopped included
    (`turns.py:818-860`). So a failed turn's prompt counts as replied, and the guard does not block forks of chats
    with a failed turn in their history. Only a row whose reply could not be stored (the `log.error` path) stays
    unforkable past that point, which fails closed.
  - `exclusive()` refuses while a turn runs (`reruns.py:166-170`), so the guard never sees a live, in-progress
    exchange.
  No regression: every row set the old guard allowed with all prompts answered is still allowed, and the choice of `k`
  is unchanged.
- **R2-m2: OK.** The comment (`files.py:288-289`) now names both paths. The docstring, the web comment and 60-04
  match. The test asserts the live ops (`create`, `update`), that `meta.files` holds the same ids as the live frames,
  and that each diff reads `too_large` with both sides null.
- **n-R2-1: OK** (`reruns.py:285`). See n-R3-1 for the line left after it.
- **n-R2-2: OK** (`reruns.py:148-149`). It is not tested (no `caplog` assert), which is acceptable for a log line.
- **n-R2-3: partly done.** The "in <app>" form is right for the List and Search tools (probe above). Round 2's second
  half, resolving the UUID through the KB resolver, was not done: `getApplication` still reads "Get application
  1f0c…". No test pins the new form (n-R3-2).
- **n-R2-4: partly done.** Fork-of-fork is tested: `copied_from` keeps the first marks (`test_chat_reruns.py:313-314`).
  n2's `via` is tested by the new `test_rewind_with_only_notes_kept_primes_a_fresh_session_with_them`
  (`test_chat_reruns.py:149-160`), which checks the note reaches the fresh session's first prompt and that the reply
  says `via: preamble` with no error. The fork's "nothing to fork at" note is not really pinned (n-R3-3).
- **n-R2-5:** left for the As built, as agreed.

## Findings

### Blockers
none

### Majors
none

### Minors
none

### Nits

- n-R3-1 `reruns.py:287`: `note = {"via": "preamble", "error": None}` inside `if k is not None:` now repeats the
  default set two lines up (`reruns.py:285`). Delete it.
- n-R3-2 `tests/test_chat_tool_titles.py:45-46` asserts only `title.endswith(f" {scope}")`, which both the old and the
  new forms satisfy. Putting the bare `f"{phrase} {scope}"` back fails no test. One assert would pin it:
  `title_for("@appian-dev/listConstants", {"appUuid": "PRB-1"})[0] == "List constants in PRB-1"`. Also, the
  `@genesis-kb/get_hub_objects` and `get_shared_objects` tools (`tool_titles.py:121,126`) are list-like but their
  phrases start with "Get", so they read "Get hub objects <app>". Leave it, or add "in" for them too. The KB lookup of
  `getApplication`'s UUID can wait for 60-09.
- n-R3-3 `test_chat_reruns.py:315-316`: `assert note["via"] in ("fork", "preamble")` accepts both outcomes, so it
  proves nothing. The test comment claims it covers "copied rows with nothing to fork at read preamble", but the fork at
  `rows[1]` has a replied prompt (`k` is U1), so that case is not reached. Assert the exact value for this fork, and add
  a fork at a note that comes before any prompt if you want the `k is None` path covered.
- n-R3-4 `reruns.py:276`: the refusal says "has no reply yet". The case that gets here at rest is a reply that failed to
  store, not one still coming. "has no reply: fork from a reply" is more accurate. Wording only.

## Not checked

- The author's six-file run, ruff, the web gates and the mutation: I did not re-run them; I took them as stated. My own
  run covered three of the six files.
- The project-tracker edits are uncommitted; I read the working tree.
- Live acceptance on kiro-cli 2.37.1 (L-111): "Fork from here" on a steer once 60-11 adds it; a deleted file's diff
  in 60-10.

## Verdict: SHIP

No blockers, majors or minors. R2-m1 is fixed at the right level: the guard now checks every copied exchange instead of
the row picked, it covers the steer and note cases, and the test fails on the old code. R2-m2's contract text agrees in
all four places and the branch is tested for a created and an existing file. The targeted tests are green at e6923f6d.
The nits are optional: n-R3-2 and n-R3-3 are weak test asserts on nit-level fixes, and n-R3-1 and n-R3-4 are tidy-ups.
