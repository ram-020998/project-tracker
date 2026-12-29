# 60-14 — Fix pass after 60-12: follow, Force stop, CI waits, large diffs, and five small findings

> **Status:** BUILT 2026-12-29 (genesis `cbdb5848`, `0c58c775`; re-review pending). SPEC-DRAFTED 2026-12-28. Repo: genesis (`web/src/features/chat/`, `genesis/chat/`,
> `packages/kiro-agent-sdk/src/`, `tests/test_chat_*.py`, `scripts/probes/phase60-09-*.mjs`, `phase60-10-*.mjs`).
> Parent: `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** from the candidate head
> `f613051e`. Source: `reviews/60-12-review.md` (NEEDS_CHANGES: B1–B4, m1, m2, n1–n3). Scope and fix designs: D17
> (accepted by the user 2026-12-28).
> Then a **scoped re-review** by genesis-review (§3) and one CI run of the fixed candidate (L-112).

## 1. Blockers

### B1 — The thread stops following after a send (regression from 60-10)

- **Cause (60-12 bisect):** `WorkingStrip` mounts above the composer when a turn starts and takes ~43 px from the
  scroller (`[data-chat-scroll]`, 682 → 639 px). The distance to the end passes `END_THRESHOLD_PX` (48 px), the view
  loses its at-end state, and `followOnAppend` stops. 60-09's probe passes at `661c5feb` and fails at `a887aa3d` and
  `f613051e` (worst 543 px).
- **Fix (both):**
  1. Keep the at-end state through a resize of the scroll element: a `ResizeObserver` on `[data-chat-scroll]` that,
     if the view was at the end before the resize, scrolls back to the end after it (no animation; reduced motion
     unaffected). It covers the strip, a growing composer, the side panel and a window resize.
  2. Always scroll to the end on the person's own send (send, queue dispatch, continue, edit and resend), whatever the
     scroll position.
- **Tests:** a jsdom unit for the "was at end → resize → still at end" rule; add to `scripts/probes/phase60-09-transcript.mjs`
  (and `phase60-10-rendering.mjs`) a check that a turn starting with the working strip stays within the threshold
  from send to end, on the Chat page, a stage chat and Resolve at 1024 / 1280 / 1440 px. Re-run both probes in full
  and attach the result (L-090). Mutation: removing the observer fails the probe check.

### B2 — Force stop unreachable when Kiro never answers a cancel, and the frozen process is kept

- **Cause:** Stop sends `session/cancel`; after `CANCEL_ACK_WAIT_S` (10 s) the turn ends `stopped`,
  `cancel_ack: "unconfirmed"`, at the same moment the web would show Force stop (`StopControl.tsx` `FORCE_AFTER_MS`
  10 s). Only Force stop or a fatal error drops the client (`turns.py:487`), so the next send runs on the frozen
  engine.
- **Fix (D17 (1)):**
  1. **Any turn end with `cancel_ack: "unconfirmed"`** (a Stop or a limit) drops the session's client exactly as Force
     stop does: kill its kiro-cli process tree by the recorded pid (L-104), so the next send starts a new process
     with `session/load` (the existing resume path).
  2. `FORCE_AFTER_MS` 10 s → **5 s**: a person can force earlier; at 10 s Genesis does it anyway.
  3. The unconfirmed card text changes (it no longer needs "wait until this chat is idle"): "Kiro did not confirm
     the stop, so Genesis restarted it. The reply so far is kept. A tool that was already running may still complete
     its work." Continue is enabled at once. Update 60-10's card and `endAnnouncement` together (one text, L-109).
- **Tests:** a fake client whose `cancel()` never answers: after Stop the turn ends `stopped` / `unconfirmed`, the
  client is closed (process reaped), and the next send starts a new client that loads the session; the same for a
  limit end; Force stop appears at 5 s in the web (fake timers). Mutation: skipping the drop fails the test. Live:
  60-12 A5/A18/A20's frozen-kiro-cli case in the re-review.

### B3 — CI red: tests wait a fixed number of event-loop turns

- **Cause:** `tests/test_chat_hub.py:68` `until(turns=5000)` and `tests/test_chat_turns.py` `for _ in range(100)`
  wait `asyncio.sleep(0)` turns; since 60-08 the runner awaits `asyncio.to_thread(self.files.begin)` before
  prompting, which costs wall-clock time on the slower Linux runner (pipeline #7983397: 2 failed). Eleven more waits in
  `tests/test_chat_*.py` have the same shape.
- **Fix:** one helper (in `tests/chat_fakes.py` or a conftest) that waits for a condition by a **deadline** (e.g. 5 s)
  with short `asyncio.sleep(0.01)` steps; replace all 13 loop-turn waits with it (list each in the As built). Fake
  clocks stay where a test measures a limit (L-135).
- **Tests:** the suite passes with an artificial delay injected into `files.begin` (a test-only patch, then removed),
  which reproduces the CI timing locally.
- **CI:** one CI run of the fixed candidate before the release commit (L-112); record the pipeline id.

### B4 — A real stage document is never diffed line by line

- **Cause:** `render/FileDiff.tsx` compares only when before + after ≤ 400,000 characters (`DIFF_MAX_CHARS`); real
  stage documents are 280–360 KB of HTML (the live Technical Design edit was 243,721 + 235,245 characters of visible
  text).
- **Fix (D17 (2)): diff on the server.** `GET …/changes/{id}` returns `hunks` (stdlib `difflib.SequenceMatcher` on
  lines, run in a thread off the event loop, L-026) whenever the texts are over the web's limit; the web renders the
  hunks with the existing row view and `ROWS_MAX`, and keeps its own jsdiff path for small changes. Server bounds:
  each side ≤ 5 MB of visible text and a 2 s compute budget; past either, `too_large` with its reason (today's
  wording). Contract change in 60-04 first: `ChangeDiff` gains `hunks: [{old_start, old_lines, new_start, new_lines,
  lines: [{op: "equal"|"add"|"del", text}]}] | null` (equal runs trimmed to 3 lines of context); web types,
  fixtures and `contract.json` with it.
- **Tests:** a 250K + 250K text pair with three edits shows exactly those changed rows (backend and web); the budget
  cut returns `too_large`; an HTML pair diffs as visible text without `data-cid` (ADR-075).

## 2. Minors and nits (D17 (3))

- **m1 — model in the footer.** The turn's usage and `turn.ended.model` carry the model the prompt ran with (the
  session's model, else the client's current model as the engine reported it), not only a fallback's; the footer then
  reads "duration · model · credits" (D4 item 7). Test with a normal turn's stored usage.
- **m2 — app names in tool titles.** In `tool_titles.py`, an app UUID passed as `app_name` / `app_uuid` / `appUuid`
  is shown by its `kb_applications` name when the KB confirms it (L-095), else as given; one case per argument name.
- **n1 — short turn limits in the UI.** Add 5 min and 15 min to `compose/limits.ts` `LIMIT_PRESETS` (both the
  Settings select and the chat's ⋯ menu; the server minimum stays 300 s).
- **n2 — model error fix.** The `model_unavailable` card's action opens the chat's own model selector (focus it),
  not Settings → Kiro; sign-in errors keep Settings → Kiro.
- **n3 — working strip counts.** "Not done" counts only pending and running calls; failed and denied calls show as
  "N failed" in the strip's danger tone.

## 3. Re-review (genesis-review, scoped)

On a fresh acceptance instance per 60-12 §2.0 (a copy of **main**'s or userb's state this time: demo-v1 is already
at v34, 60-12 review §2.0), at the 60-14 head:

1. `genesis-ctx check --since f613051e --repo genesis`; gates on a clean tree; the one CI run (B3).
2. B1: 60-09 and 60-10 probes in full, including the new follow-after-send check on all three surfaces.
3. B2: freeze kiro-cli (SIGSTOP) mid-turn, press Stop: Force stop offered at 5 s; at 10 s the turn ends unconfirmed,
   the frozen tree is gone, and the next message answers.
4. B4: a real Technical Design edit diffs line by line.
5. m1, m2, n1–n3 on real turns.
6. Rows 60-12 left Not run or partial, where reachable: A12's Genesis-authored first turn and Confirm (a fresh
   escalation), A7's "no change" and `too_large` chips, the forced fork/load fallback (A10a), the Resolve 1024
   Force-stop textarea (A20). Safari stays Not run (the user chose not to run it). Use Haiku for every turn that does
   not test a model (60-12 used ≈ 263 credits).
7. Teardown per 60-12 §2.0 (6); the 60-12 evidence in `/tmp/genesis-review/60-12/` is deleted after this re-review.

Report: `reviews/60-14-review.md`, SHIP or NEEDS_CHANGES.

## 4. Gates

Backend `pytest -q -p no:warnings` + `ruff check genesis`; SDK `pytest -q` + `ruff check src tests` if it changed;
web lint, typecheck, test; `npm run build`, then commit `web/static` separately and check it with `git show --stat`
after the build settles (L-089, L-030).

## As built

genesis-dev, 2026-12-29. **Base `f613051e`** (genesis master, clean). Commits (genesis master, local, not pushed or
tagged): **`cbdb5848`** (all source, tests, fixtures, probes) and **`0c58c775`** (web/static rebuilt, 87 files; checked
with `git show --stat 0c58c775 -- web/static` after the build had exited, then a second `npm run build` left
`git status --short --untracked-files=all` empty). project-tracker: this As built and the 60-04 contract row (below).
`~/.genesis-accept/60` was already gone when this session started (`du` found no such folder); nothing to delete.

### Changed

| Item | Where | What |
|---|---|---|
| B1 | `web/src/features/chat/live/follow.ts` (new), `live/Transcript.tsx` | `followThroughResize`: one `ResizeObserver` on `[data-chat-scroll]` **and on its rows' box**; the at-end state is read from the reader's own scrolls (a resize fires none); when either size changes and the reader was at the end, `v.scrollToEnd()` (no animation). `pin()` goes to the end whatever the position: on a new outbox item (this tab's send) and on `turn.started` of kind `queue`, `continue`, `edit`, `regenerate`. |
| B2 | `genesis/chat/turns.py` `_drive` | Any stored end with `cancel_ack: "unconfirmed"` (a Stop or a limit) calls `live._drop_client()` like Force stop (the SDK's `close()`: `session/close`, then SIGTERM → SIGKILL of the recorded process groups, L-104), before `turn.ended` is announced; the next send starts a new client with `session/load`. |
| B2 | `compose/StopControl.tsx`, `render/endText.ts`, `render/TurnEndCard.tsx`, `live/announce.ts` | `FORCE_AFTER_MS` 5 s. `NOT_ACKED` = "Kiro did not confirm the stop, so Genesis restarted it. The reply so far is kept."; `NOT_ACKED_STOPPED` adds `STILL_RUNNING`. The card's "Kiro is still busy… / idle now" line is gone (Continue is enabled once `turn.ended` sets the view idle, which now follows the drop). `endAnnouncement` says the same words for an unconfirmed stop and limit (L-109). |
| B3 | `tests/chat_fakes.py` | `until(pred, timeout=5.0, step=0.01)` (async) and `wait_until` (its thread twin for TestClient tests), both by deadline. |
| B4 | `genesis/chat/wire.py` | `DiffOp` (in `VALUE_SETS`), `DiffLine`, `DiffHunk`, `ChangeDiff.hunks` (null with `too_large`); `DIFF_SERVER_FROM_CHARS` 400,000, `DIFF_SIDE_MAX_CHARS` 5,000,000, `DIFF_BUDGET_S` 2.0, `DIFF_CONTEXT_LINES` 3. |
| B4 | `genesis/chat/files.py`, `genesis/api/chat.py` | `line_hunks` (`difflib.SequenceMatcher(autojunk=False)` on lines split as the web splits them, `get_grouped_opcodes(3)`) and `with_server_diff`, which the change route awaits after `read_change`: only an update over 400,000 characters together gets hunks; it runs on a daemon thread with a 2 s deadline (`memory.brief._off_loop`, reused: an abandoned compare holds no exit, L-026 Phase 55); a side over 5 MB or the budget gives `too_large`. |
| B4 | `web/src/types/chat.ts`, `render/diff.ts`, `render/FileDiff.tsx`, fixtures | `ChangeDiff.hunks`, `DiffHunk`, `DiffLine`, `DiffOp`; `DIFF_MAX_CHARS` moved to `diff.ts`; `hunkRows` draws the hunks with the same rows, folding the lines between them; jsdiff stays for a change within the limit. `contract.json` gains `DiffOp` and `limits.diff_server_from_chars`; `change-diff.json` gains `hunks: null`; new `change-diff-hunks.json`. |
| m1 | `genesis/chat/turns.py` `_usage` | The stored usage and `turn.ended.model`: a fallback's model, else the client's `model` option (the session's model), else `client.current_model_id`; computed once in `_store`, before a drop. |
| m2 | `genesis/chat/tool_titles.py`, `turns.py` | `kb_app_resolver(db)` (`kb_applications.app_uuid` → `name`); `title_for(…, resolve_app=)` applies it to the app-scope argument; one resolver per turn. |
| n1 | `compose/limits.ts` | `LIMIT_PRESETS` starts 300, 900 (Settings select and the chat's ⋯ picker both read it). |
| n2 | `compose/store.ts`, `Composer.tsx`, `render/TurnEndCard.tsx`, `render/model.ts` | A composer that shows a model picker registers it per session; on `model_unavailable` the card offers **Choose another model**, which focuses that picker; without a picker (Resolve) it keeps Settings → Kiro; sign-in and kiro-cli codes keep Settings → Kiro. |
| n3 | `render/WorkingStrip.tsx` | "(N not done)" counts pending and running; failed and denied read "· N failed" in `text-danger`. |
| probes | `scripts/probes/phase60-09-transcript.mjs`, `phase60-10-rendering.mjs` | 60-09 section `send` (Chat page) and 60-10 section `follow` (Chat page, the Spec stage chat of the features fixture, Resolve), each at 1024 / 1280 / 1440: a message sent from the composer while at the end, a 50-chunk turn with the working strip, the distance sampled every 50 ms from the send to 1.2 s after `turn.ended`: the strip mounted and shrank the scroller, worst ≤ 48 px, at the end with no pill. Both now default to running the new section. |

### The loop-turn waits replaced (B3)

1. `test_chat_hub.py` local `until(pred, turns=5000)` (its ~30 callers) → `chat_fakes.until`.
2. `test_chat_turns.py::test_the_snapshot_partial_follows_the_live_frames` `for _ in range(100)` → `until`.
3. `::test_a_runner_cancelled_by_shutdown_…` `while "tc1" not in r.tools: sleep(0)` → `until`.
4. `::test_stop_records_whether_the_engine_answered_the_cancel` `while not r.segments[0]` → `until`.
5. `::test_force_stop_ends_the_process_and_the_next_send_resumes_it` `while not r.segments[0]` → `until`.
6. `::test_a_queued_message_sends_after_a_normal_end_only` `range(200)` for the dispatch → `until`.
7. the same test, `range(50)` before asserting the queue waits → `asyncio.sleep(0.1)` (an absence: a deadline cannot prove it, and a wrong dispatch claims the item at once).
8. the same test, `range(200)` for idle after "fourth" → `until`.
9. `::test_a_shutdown_during_compact_…` `while not r.segments[0]` → `until`.
10. `::test_a_failed_manual_compact_…` `range(50)` absence → `asyncio.sleep(0.1)`.
11. `test_chat_subagents.py::test_a_sub_agent_cut_by_stop_…` `range(20)` → `until(subagent.started)`.
12. `test_chat_manager.py::test_idle_reap_closes_the_client_and_keeps_the_record` two `sleep(0)` → `until`.
13. `test_chat_turn_routes.py::test_continue_answers_a_receipt_after_a_stop_…` 200 GETs → `wait_until`.
14. `::test_a_queued_message_on_an_idle_session_after_a_normal_end_sends_at_once` 200 GETs → `wait_until`.
15. `::test_cancel_with_force_ends_the_process_over_http` 500 × 20 ms → `wait_until`.
16. `test_chat_api.py::test_cancel_keeps_the_session_and_marks_the_turn_stopped` 100 × 20 ms → `wait_until`.
17. `test_chat_tool_titles.py::test_live_snapshot_and_stored_titles_…` 200 × 10 ms → `until`.

Left as they are (not condition waits): the fake socket's `close()` two `sleep(0)`, the hub's injected `fake_sleep`,
the publish-flood loops (`test_chat_hub.py` ×2, `test_chat_ws.py` ×1), and `test_chat_ws.py` `_until`, which was already
a 10 s deadline. Fake clocks are unchanged (L-135).

**Proof:** a test-only pytest plugin outside the repo (`/tmp/genesis-60-14/delay_plugin.py`, `-p delay_plugin`, deleted
after) added 0.25 s to every `TurnFiles.begin`. At the base: `tests/test_chat_*.py` **2 failed, 573 passed**, exactly
pipeline #7983397's two (`test_resolves_first_turn_is_ordinary_session_frames`,
`test_the_snapshot_partial_follows_the_live_frames`). With the waits replaced: **575 passed**; on the final tree
`tests/test_chat_*.py` + `test_phase53_api_contract.py` **598 passed**.

### Tests

- B2: `test_an_end_kiro_never_confirms_drops_the_client_and_the_next_send_loads_the_session[stop|limit]` (fake
  `cancel()` that never gets an answer: `FakeV3Client.cancel_answers = False`, `unanswered_cancel_turn`); the
  parametrized `test_stop_records_whether_the_engine_answered_the_cancel` now asserts a confirmed Stop keeps the client
  and an unconfirmed one closes it; web: Force stop at 5 s (fake timers, 4.5 s none, 5.1 s offered), the unconfirmed card
  and announcement words, Continue enabled.
- B4: `test_a_250k_pair_with_three_edits_gets_server_hunks_of_exactly_those_rows` (3,200 lines, 262K a side: exactly the
  four changed rows, first hunk 998/7/998/7 with 3 + 3 context), `test_a_small_change_and_a_create_get_no_server_hunks`,
  `test_past_the_budget_or_the_side_limit_the_change_is_too_large`, `test_the_web_fixtures_hunks_are_what_line_hunks_computes`
  (parity, L-083), `test_the_change_route_diffs_a_large_html_edit_on_the_server_as_visible_text` (a real turn through
  `GET …/changes/{id}`: no markup, no `data-cid`, ADR-075); web: the same three edits drawn from hunks (two removed,
  two added, folds 997 / 993 / 794 / 396, 18 context rows, "+2 −2"); the too-large wording.
- B1: `live/follow.test.ts` (three cases: shrink while at the end, scrolled up then own send, rows growing).
- m1: `test_a_normal_turn_stores_and_announces_the_sessions_model`; `test_usage_carries_model_and_fallback_from` now
  expects the engine's current model on a normal turn. m2: `test_an_app_uuid_in_the_scope_argument_reads_by_its_kb_name`
  (one case per argument name; an unknown UUID and a plain name as given) and the one-title test through a real turn
  with a tracked app UUID. n1: presets (incl. the first equal to `limits.turn_limit_min_s`), the ⋯ picker and the
  Settings select pick 5 and 15 min. n2: card unit (with and without a picker, sign-in keeps Settings) and a thread test
  where the click focuses the Model trigger. n3: 6 calls → "(3 not done)" and "2 failed" in `text-danger`.
- Mutation-checked (each new test failed with its fix removed, then passed): the drop (3 tests), the model fill (2),
  `resolve_app` in `title_for` (3) and in the turn (1), the route's `with_server_diff` (1), the budget (1), the web hunk
  path (1), the 5 s delay, the unconfirmed announcement, the presets (3), the model picker (2), the strip counts (after
  making the counts differ: the first form passed by coincidence), the follower's `toEnd` (3). Removing the observers
  fails the probes: 60-09 `follow` worst 543 px with the pill (60-12's number) and `send@1440` 64 px; 60-10 `follow`
  chat-1024, stage-1440, resolve-1440 (57–64 px).
- `test_phase53_api_contract.py`: `session-steered.json` and `session-stopped.json` regenerated
  (`GENESIS_WRITE_CONTRACT_FIXTURES=1`); the only shape change is `usage.model` (m1).

### Gates and probes (final tree, macOS)

- Backend `pytest -q -p no:warnings`: **3533 passed, 5 skipped** (23 min 26 s); `ruff check genesis` clean. SDK
  unchanged (no SDK gate).
- Web `npm run lint` 0 errors (the 20 old warnings), `npm run typecheck` clean, `npm test` **149 files, 2240 passed**;
  `npm run build` as above.
- Probes (L-090), outputs under `/tmp/genesis-probes/60-14/` (synthetic PRB/GSS content only, L-129):
  `phase60-09-transcript.mjs` in full (follow, send, minimap, 30-min soak) **38 checks, all passed** (`p09-full`;
  follow worst 0 px; send worst 8 / 0 / 24 px at 1024 / 1280 / 1440; soak 267 turns, heap 23.1 → 27.6 MB, still at the
  end); `phase60-10-rendering.mjs` in full **327 checks, all passed** (`p10-full`; the 27 new follow checks: worst
  0–24 px on every surface and width).
- **CI:** not run here (the re-review does the one CI run, L-112). No pipeline id yet.

### Review

_(pending: genesis-review, scoped re-review per §3.)_

### Decisions and deviations

1. **B1 also watches the rows' box.** The scroller observer alone left the view a steady 40 px short of the end
   while the reply streamed (the sent row replacing its outbox row moves the virtualizer's anchor, and the growth keeps
   that offset; samples 40 px with spikes to 64). Watching the rows' height with the same at-end rule took the worst to
   0–24 px. No ADR involved.
2. **Which `turn.started` kinds pin.** "The person's own send" is this tab's outbox send plus server turns of kind
   `queue`, `continue`, `edit` and `regenerate`. A `send` that another tab started does not move a reader who scrolled
   up (pinning every `send` broke 60-09's "scrolled up: new output does not move the reader"); Resolve's `genesis` turn
   does not pin.
3. **B2 timing.** The drop runs before `turn.ended`, as Force stop's does, so the end card arrives once the frozen
   tree is gone: up to the SDK's `session/close` timeout (3 s) plus its SIGTERM grace (5 s) after the 10 s cancel grace
   for a SIGSTOPped kiro-cli (SIGTERM stays pending on a stopped process; SIGKILL ends it). Announcing first would let a
   send arrive while the lock is still held (409 `turn_running`). The SDK is unchanged. The re-review's §3.3 should read
   "at 10 s plus up to ~8 s".
4. **B4 `too_large` wording.** A change cut by the 5 MB or 2 s bound carries no text, like every `too_large`; the web's
   text gains "or is too long to compare" (and the wire docstring the same reason). The 5 MB bound is unreachable today
   (a copy is at most 2 MiB, `COPY_FILE_MAX`); it guards the route if that changes.
5. **B4 server threshold = the web's limit, one number:** `wire.DIFF_SERVER_FROM_CHARS` in `contract.json`, pinned equal
   to the web's `DIFF_MAX_CHARS` by the contract test (L-109). `old_start` / `new_start` are the 1-based first line of
   the hunk on each side even when that side has none (simpler for the web's folds than unified diff's convention).
6. **m1 order:** a fallback's model, then the client's `model` option, then `current_model_id`. **n2 on Resolve:**
   Resolve's composer shows no model picker, so its card keeps Settings → Kiro.
7. **B3 absences** (items 7 and 10) use a 0.1 s wall-clock pause, not the deadline helper.
8. 60-04 contract amended first (its `GET …/changes/{change_id}` row: `hunks`, the threshold, the bounds).

### Lesson candidates

- A follow rule on a virtualized list must hold through both kinds of change: the viewport's size and the content's
  height above the last row (an anchoring offset of 40 px stayed within the 48 px threshold yet hid the reply's end).
  Sample the distance continuously in a probe; a single end-of-turn sample hides a constant offset.
- A mutation check can pass for the wrong reason when two counts coincide (n3's first test: 2 not done and 2 failed).
  Make the values a mutation would swap differ.
- (Extends L-135/L-112) A test that waits for a turn's output must wait by time, not loop turns: an `await
  asyncio.to_thread(...)` before the prompt costs wall-clock time. Reproduce CI timing locally with an injected delay in
  that thread hop.

### Code-map changes

- `genesis/chat/files.py`: `diff_lines`, `line_hunks`, `with_server_diff` (B4). `genesis/chat/wire.py`: `DiffOp`,
  `DiffLine`, `DiffHunk`, `ChangeDiff.hunks`, the `DIFF_*` constants. `genesis/chat/tool_titles.py`:
  `kb_app_resolver`, `title_for(resolve_app=)`. `genesis/chat/turns.py`: `TurnRunner._usage`; the unconfirmed drop.
- `web/src/features/chat/live/follow.ts` (new): `followThroughResize`, `distanceFromEnd`. `render/diff.ts`:
  `DIFF_MAX_CHARS`, `hunkRows`. `compose/store.ts`: `registerModelPicker`, `useModelPicker`, `requestModelPicker`.
- `tests/chat_fakes.py`: `until`, `wait_until`, `unanswered_cancel_turn`, `FakeV3Client.cancel_answers`.

## Context manifest

```toml
areas    = ["chat", "web-shell"]
adrs     = ["ADR-031", "ADR-032", "ADR-075", "ADR-093", "ADR-097"]
lessons  = ["L-026", "L-030", "L-089", "L-090", "L-095", "L-104", "L-109", "L-110", "L-112", "L-135"]
code     = ["genesis/web/src/features/chat/**", "genesis/genesis/chat/turns.py", "genesis/genesis/chat/files.py", "genesis/genesis/chat/tool_titles.py", "genesis/genesis/chat/wire.py", "genesis/genesis/api/chat.py", "genesis/tests/test_chat_hub.py", "genesis/tests/test_chat_turns.py", "genesis/tests/chat_fakes.py"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/reviews/60-12-review.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-12-review-and-acceptance.md"]
upstream = ["60-09", "60-10", "60-11"]
```
