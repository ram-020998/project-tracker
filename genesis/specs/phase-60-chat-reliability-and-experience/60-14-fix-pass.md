# 60-14 — Fix pass after 60-12: follow, Force stop, CI waits, large diffs, and five small findings

> **Status:** SPEC-DRAFTED 2026-12-28. Repo: genesis (`web/src/features/chat/`, `genesis/chat/`,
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

_(genesis-dev: base `f613051e`, commits, the 13 waits replaced, probe results, CI pipeline id, test counts, review
verdict.)_

## Context manifest

```toml
areas    = ["chat", "web-shell"]
adrs     = ["ADR-031", "ADR-032", "ADR-075", "ADR-093", "ADR-097"]
lessons  = ["L-026", "L-030", "L-089", "L-090", "L-095", "L-104", "L-109", "L-110", "L-112", "L-135"]
code     = ["genesis/web/src/features/chat/**", "genesis/genesis/chat/turns.py", "genesis/genesis/chat/files.py", "genesis/genesis/chat/tool_titles.py", "genesis/genesis/chat/wire.py", "genesis/genesis/api/chat.py", "genesis/tests/test_chat_hub.py", "genesis/tests/test_chat_turns.py", "genesis/tests/chat_fakes.py"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/reviews/60-12-review.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-12-review-and-acceptance.md"]
upstream = ["60-09", "60-10", "60-11"]
```
