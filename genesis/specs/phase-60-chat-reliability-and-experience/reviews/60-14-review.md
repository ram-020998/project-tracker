# Review 60-14 — base f613051e, candidate 0c58c775 (genesis-review, 2026-12-29)

What this change does: 60-14 fixes the 60-12 findings. The transcript keeps following through a resize of its scroller and
goes to the end on your own send (B1). A Stop or limit that Kiro never confirms now kills the frozen kiro-cli tree, and
Force stop is offered at 5 s (B2). Chat tests wait by a deadline instead of by loop turns (B3). A change over 400,000
characters is diffed on the server with `difflib` and drawn from its hunks (B4). It also fixes five small items: the
model in the footer (m1), app names in tool titles (m2), 5 and 15 min limit presets (n1), the model-error action (n2),
and failed calls in the working strip (n3). This is the scoped re-review of 60-14 §3: code, gates, the one CI run, and
live checks on a fresh acceptance instance.

**Verdict: SHIP.** There are no blockers and no majors. Every gate is green, and CI pipeline **#7992883** is green on
`0c58c775`. All four blockers and all five small items hold live. One minor finding remains: for up to ~8 s, while
Genesis kills a frozen engine, other views already show the chat as idle (m-1). That is also my judgement on 60-14
decision 3 (below). There are three nits.

- Candidate: genesis `0c58c775` (master, local, 2 commits on `f613051e`: `cbdb5848` source and tests, `0c58c775`
  `web/static`; tree clean). Origin's `release/v0.87.0-candidate` points at `0c58c775` (`git ls-remote`).
- SDK unchanged (`git diff f613051e --stat -- packages/` is empty), so there was no SDK gate.

## Checklist (`genesis-ctx check --since f613051e --repo genesis`, 128 files, 41 outside `web/static`)

### ADRs
- [N/A] ADR-001: no graph or node changed.
- [OK] ADR-002: turns still go over ACP through the unchanged SDK. The B2 drop uses the SDK's own `close()` (`manager.py:484` `_drop_client`).
- [OK] ADR-004: MCP is still injected per session. The m2 and n3 turns ran genesis-kb and Dev MCP tools in a new session.
- [N/A] ADR-005: no registry change.
- [OK] ADR-010: hunks are computed per request and returned, never stored (`files.py` `with_server_diff`; `api/chat.py:578-582`).
- [N/A] ADR-011: no agent node.
- [N/A] ADR-012: no worker change.
- [OK] ADR-019: genesis-core untouched.
- [OK] ADR-020: no global Kiro config is touched; the acceptance instance ran under its own state copy's `kiro-home`.
- [N/A] ADR-021: no gate change.
- [OK] ADR-023: the diff route stays on the same FastAPI app.
- [OK] ADR-026: no new bind. The acceptance instance was loopback only (127.0.0.1:8770 / :8870).
- [OK] ADR-027: no new dependency (`git diff f613051e -- web/package.json web/package-lock.json` is empty). The failed count uses the `text-danger` token.
- [OK] ADR-028: the route is unchanged under `/api` (`GET …/changes/{id}`); the web reads it through `chatWireApi.change`.
- [N/A] ADR-029: trust is unchanged.
- [OK] ADR-030: SQLite. 60-14 adds no migration (`git diff f613051e -- genesis/db` is empty).
- [OK] ADR-031: still read-only. Live: every file edit (B4, A7) landed in the session's own folder.
- [OK] ADR-032: credits are still metered. The model rides on the usage (m1). Killed turns show `n/a credits · unavailable` (shot `b2-reload-send.png`).
- [N/A] ADR-033: copilot unchanged.
- [OK] ADR-034: writes stay in the sandbox (above).
- [N/A] ADR-035: no run input files.
- [OK] ADR-037: `kb_app_resolver` reads only `kb_applications.name` (`tool_titles.py:339-364`); no SAIL is stored.
- [N/A] ADR-041: documents untouched.
- [OK] ADR-042: the stage HTML stays authoritative; the diff shows visible text only.
- [N/A] ADR-043: Lavish untouched.
- [OK] ADR-045: model selection is unchanged. n2 only focuses the existing picker.
- [OK] ADR-046: the acceptance venv was a non-editable `install-packages.sh` (`direct_url` `file://…/src`, no `editable`), and CI `clean-install` passed.
- [N/A] ADR-047: schedules untouched.
- [OK] ADR-049: URLs unchanged (`/chat/:id`, `…/features/:id/design`, `/runs/:id/resolve` all used live).
- [N/A] ADR-050, ADR-051: untouched.
- [OK] ADR-053: memory untouched.
- [OK] ADR-055: tokens only.
- [N/A] ADR-059, ADR-060, ADR-061, ADR-062, ADR-063: untouched.
- [OK] ADR-065: collaboration was off on the copy (`/collab/status` `enabled:false`; the env master was unset).
- [N/A] ADR-068, ADR-069, ADR-071: untouched.
- [OK] ADR-073: chat still has no package tool.
- [N/A] ADR-074: no sync.
- [OK] ADR-075: the server hunks carry no markup and no `data-cid`. Live: change `f-7b201e551763` gave `markup in hunks False`, and the UI rows' `markup: false`. Unit test: `test_the_change_route_diffs_a_large_html_edit_on_the_server_as_visible_text`.
- [N/A] ADR-076: CR flow untouched.
- [OK] ADR-077: this review used the `genesis-ctx` pack and `lesson` texts.
- [N/A] ADR-078: untouched.
- [OK] ADR-080: one repo; the version stays 0.86.1 until 60-13.
- [N/A] ADR-081, ADR-082, ADR-083, ADR-084: untouched.
- [OK] ADR-085: the reports origin ran on :8870.
- [OK] ADR-086: after every drop, the next send started a new kiro-cli process (7 new processes in `b2-auto.json`) that loaded the session. It knew the earlier topic ("Topic: rivers…"), and no turn hit `agent_not_active`.
- [N/A] ADR-087, ADR-088: untouched.
- [OK] ADR-089: Resolve only proposed; I confirmed "Stop the run" in its dialog, and program code applied it (A12).
- [N/A] ADR-090, ADR-091, ADR-092: untouched.
- [OK] ADR-093: shared `Button` and `Select` only. The guards are unchanged (`git diff f613051e -- web/eslint.config.js` is empty), and lint shows 0 errors.
- [N/A] ADR-094, ADR-095, ADR-096: untouched.
- [OK] ADR-097: the page guard is green (vitest); A20 ran in light and dark.
- [OK] ADR-098: the rail is unchanged.
- [N/A] ADR-099: off on the copy.

### Lessons
- [N/A] L-001, L-003: no MCP env and no run SSE change.
- [OK] L-004: SQLite and on-disk copies only.
- [OK] L-007: the transcript fold is unchanged; only the follow rule changed.
- [OK] L-010: `/api` only.
- [OK] L-016: credits are real (ADR-032 above).
- [N/A] L-017, L-018, L-019, L-024: untouched.
- [OK] L-025, L-027: ruff 0.15.20, clean locally and in CI.
- [OK] L-030: the candidate changes `web/**`, and the CI `frontend` job ran and passed, including the stale-bundle guard.
- [N/A] L-031, L-039: untouched.
- [OK] L-041: the stage chat still authored with cwd = sandbox (B4 edit, A7 writes).
- [N/A] L-042, L-044, L-046, L-047: untouched.
- [OK] L-045: the human confirm backstop is kept (Force stop ConfirmDialog; Resolve confirm dialog).
- [OK] L-048: the installed wheel served the SPA.
- [N/A] L-051: shipping unchanged.
- [OK] L-056: `cbdb5848` holds every source and test file, and `0c58c775` holds only `web/static`. `git show --stat 0c58c775 -- web/static` shows 87 files.
- [N/A] L-057: release-time.
- [N/A] L-058: no bridge change.
- [OK] L-061: main had no running, paused or pending run and no child process before the copy (`pgrep -P 99764` empty). The acceptance instance was restarted only with no chat turn running.
- [N/A] L-068: untouched.
- [OK] L-069: no `asChild` in the diff (grep count 0).
- [N/A] L-073, L-086, L-087, L-088: untouched.
- [OK] L-081: the Settings select keeps the "(set elsewhere)" path for a value that is not a preset (`ChatTurnSettings.tsx` unchanged logic). The new presets only add options.
- [OK] L-089: I built the bundle out of tree (`npx --no-install vite build --outDir /tmp/…`), then ran `diff -r` against `web/static`: identical (exit 0). The dev tree stayed clean.
- [OK] L-090: both probes ran in full at `0c58c775`, and I took real-browser live samples on three surfaces at three widths (rows below).
- [N/A] L-091: no new check-then-write.
- [OK] L-092: `tests/chat_fakes.py` holds no `test*` symbol.
- [OK] L-093: still store first. `_store()` runs, then the drop, then `_announce()` (`turns.py:488-499`). Live: the stored row existed at 10.2 s, and `turn.ended` came at 18.3 s.
- [OK] L-094: an unconfirmed end drops the client on every surface that uses the runner. Live: Chat page (Stop and limit), Resolve (A20), Force stop. The web's two readers (card, announcement) share `NOT_ACKED`.
- [N/A] L-096: no new route.
- [OK] L-098: CI `clean-install` passed; the acceptance venv had uvicorn 0.58.0 and websockets 17.4.
- [N/A] L-099: no version-keyed change.
- [OK] L-100: only `glab ci list`, `glab ci trace` and the pipeline/jobs API; no variables call.
- [OK] L-101: `npx --no-install vite`; drivers ran with `node`.
- [N/A] L-103, L-105: untouched.
- [OK] L-104: the drop reaps by the SDK's recorded groups. Proved from outside with `ps`: every frozen pid, including the frozen MCP grandchildren, was `gone` by the end card (`b2-auto.json` `tree_gone_at_s` 18.29; `b2-force-1024.json` `tree_at_card` all `gone`).
- [OK] L-107: every frozen case reached a terminal state (stopped ×4, limit ×1).
- [OK] L-109: one text for the card and the live region (live: the card and `aria-live` strings are identical, `b2-auto.json`). The web compare limit and the server threshold are one number, pinned through `contract.json` (`phase60-contract.test.ts`).
- [OK] L-110: each row below says what ran; rows not run say Not run.
- [OK] L-111: this is the live pass; the open rows are listed.
- [OK] L-112: one CI run of the fixed candidate before the release commit: **#7992883**, green.
- [OK] L-113: the session after each drop activated normally (the next turns answered; no `agent_not_active`).
- [N/A] L-114, L-115, L-116: untouched.
- [OK] L-117: the B2 test has its negative control. A confirmed Stop keeps the client: the parametrized `test_stop_records_whether_the_engine_answered_the_cancel`.
- [OK] L-118: the drop runs inside the existing shielded `finally` (`turns.py:476-497`).
- [N/A] L-119: no npm fetch.
- [OK] L-125: `genesis.db` and `memory.db` were copied by online backup from `mode=ro` sources: `integrity_check` ok, 0 foreign-key rows, counts equal (519 runs, 311,666 run events, 46 sessions, 170 messages, 3,380 KB objects).
- [OK] L-128: the change id still goes through `wire.check_id` before any path.
- [OK] L-129: the new fixture `change-diff-hunks.json` is synthetic (`PRB_rule*`), and no personal path or secret is in the non-bundle diff. Evidence stays in `/tmp` (below).
- [N/A] L-130: untouched.
- [OK] L-131: the "2 s budget" bounds the wait, not the compare (an abandoned daemon thread runs on). That is acceptable at today's sizes: a 1.27M + 1.27M character full rewrite took 1.64 s on an idle machine, under the budget (`budget.txt`).
- [N/A] L-132: untouched.
- [OK] L-133: I checked whether the web's 3 s refetch of an open diff during a live turn stacks threads. Eight polls at 3 s on the 2.5M pair gave a peak of 1 compare thread and 88 ms worst event-loop lag (`budget.txt`). One copy is capped at 2 MiB (`COPY_FILE_MAX`).
- [N/A] L-134: untouched.
- [OK] L-135: every condition wait in `tests/test_chat_*.py` is now by deadline (`chat_fakes.until` / `wait_until`). The leftover `sleep(0)`s are the fake socket's close, the hub's injected `fake_sleep` and the flood loops, each followed by a deadline (`asyncio.wait_for(task, 5)`). CI Linux passed.
- [N/A] L-136: no release-time fix.

### Gates (clean tree at `0c58c775`, macOS)
- [OK] `cd genesis && .venv/bin/python -m pytest -q -p no:warnings`: **3533 passed, 5 skipped** in 24 min 49 s (`gate-pytest.txt`).
- [OK] `cd genesis && .venv/bin/ruff check genesis`: all checks passed (ruff 0.15.20).
- [N/A] `kiro-agent-sdk` pytest: the SDK is unchanged.
- [OK] `cd genesis/web && npm run lint && npm run typecheck && npm test`: lint 0 errors (the 20 old warnings), typecheck clean, vitest **149 files, 2240 passed** (`gate-web.txt`).
- [OK] Stale bundle: fresh out-of-tree build, identical to `web/static` (L-089 above).
- [N/A] playwright-appian gates and genesis-workflows gates: those repos are unchanged (the area check lists them only through `scripts/probes/*.mjs`).
- [OK] **CI pipeline #7992883** (`release/v0.87.0-candidate` at `0c58c775`, success, 44 min):
  - `genesis` (92270214): success. 3383 passed, 155 skipped, 42 min 30 s; ruff "All checks passed!".
  - `frontend` (92270218): success, 16 min 53 s.
  - `clean-install` (92270219): success, 2 min 4 s.
  - `genesis-core` (92270215): success, 2 min 14 s.
  - `kiro-agent-sdk` (92270216): success, 2 min 9 s.
  - `genesis-appian-parser` (92270217): success, 3 min 1 s.

## Findings

### Blockers
None.

### Majors
None.

### Minors

- **m-1: during the drop after an unconfirmed end, other views already show the chat as idle.**
  (`genesis/chat/manager.py:1328-1334` `turn_state`; `turns.py:488-499`.)
  - **What the code does:**
    - `_drive` stores the end first, then awaits `live._drop_client()`, then announces.
    - `turn_state` returns None as soon as the runner's `outcome` is set.
    - So the session read reports no running turn, and shows the stored end card, while the lock is still held and the
      frozen tree is still alive.
    - On a SIGSTOPped kiro-cli that window lasts about 8 s: the SDK's `session/close` timeout, then SIGTERM, then
      SIGKILL (decision 3).
  - **Case (live, `b2reload.mjs`, `b2win.mjs`):** Stop on a frozen engine, then a reload 11–15 s after Stop:
    - the page shows the card "Kiro did not confirm the stop, so Genesis restarted it…", no Stop button, and an idle
      composer;
    - the frozen tree is still alive (`["gone","T","T","T","T","T","T"]`);
    - a send from that page answers **409 `turn_running`**, and the thread shows a red banner "a turn is already in
      progress for this session (turn_running)" (`shots/b2-reload-send.png`);
    - the same 409 hit an API send 0.5 s after the limit turn's stored end (`b2lim.log`).
  - **The first tab during the window:** it still shows an active **Force stop** from 5 s until the card at 18.3 s.
    Pressing it in that window asks for confirmation and then does nothing: `force_stop` returns early because the
    outcome is set (`b2-window.json`).
  - **Fix (smallest):**
    - Report the turn as running until `turn.ended` is sent: `turn_state` returns the runner's state while
      `not r._announced`.
    - Set `stop_state = "killing"` before the drop, with a `status` frame, so every view shows the existing disabled
      spinner instead of a dead Force stop or an idle composer.
    - Test: a fake client whose `close()` takes time. During the drop the session read has a turn in `killing`, and
      it has none after `turn.ended`.
  - **If skipped:** rare (only when Kiro is frozen) and bounded (~8 s). A person who reloads or opens a second tab in
    that window gets a 409 banner, and the card claims a restart that has not finished.

### Nits
- **n-1: the jump-to-latest pill flashes at the start and end of a turn.** On every live surface, the pill is drawn for one to four 50 ms samples when the working strip mounts or unmounts, while the distance stays 0. In one of three stage-chat runs at 1440 px, one 50 ms sample at the turn's end read 158 px from the end, and the next sample read 0 (`follow-stage-1440.json`). The view always ends at the end with no pill, so the follow rule holds. The fix, optional, is to compute the pill from `follow.ts`'s at-end state instead of `v.isAtEnd()` during a resize.
- **n-2: the probes' "the working strip mounted and shrank the scroller" check also passes when the scroller grows.** It checks only `heights.length > 1`. In 60-10's stage and Resolve cases the heights grew (616 → 659, 505 → 548), so those cases never exercise the shrink that caused B1. Live, the stage chat and Resolve did shrink (624 → 581, 520 → 477) and stayed at the end, so B1 is proven there. Fix: assert that a sample with the strip is shorter than the first sample without it (`phase60-10-rendering.mjs:401`, `phase60-09-transcript.mjs` `send`).
- **n-3: the footer shows the model's id, not its name.** It reads "claude-haiku-5.5", while the composer's picker and the stage page say "Claude Haiku 5.5" (`shots/m1-footer-haiku.png`). This is optional polish; D4 item 7 only asks for the model.

### Judgement on 60-14 decision 3 (the ~8 s after the 10 s grace)
- **The wait is acceptable.** It is bounded: measured 8.1 s on Stop (card at 18.3 s) and 8.3 s after a Force stop at
  6 s (card at 14.4 s). It happens only when Kiro is frozen, and killing the tree before the next prompt is what makes
  the next send work.
- **What the person sees during the wait is the finding (m-1).** "Stopping…" is not shown: from 5 s the button is
  Force stop, and it stays live and does nothing after 10 s. Any view built from a read already says idle and refuses
  a send.

### Observation (not a finding; backlog candidate)
After a drop, Kiro's own history does not hold the partial reply that Genesis kept. After a stopped list of 60 facts, the
next question "what is the topic of your list?" got the whole list again (4,725 characters, `b2-auto.json`). On the limit
case, the next answer said "My previous reply did not include the 60-fact list". The card's "The reply so far is kept" is
true for the transcript. A Continue after a drop may redo work. Telling Kiro what was kept belongs to a later spec.

## Live acceptance (60-14 §3)

### The environment (60-12 §2.0, fresh)
- **Worktree:** `/tmp/genesis-accept/60-14r/src`, `git worktree add --detach` at `0c58c775`, tree clean.
- **Venv:** `/tmp/genesis-accept/60-14r/venv` (Python 3.13.3), non-editable `scripts/install-packages.sh`. genesis,
  genesis-core, kiro-agent-sdk and the parser are 0.86.1 from `file:///private/tmp/genesis-accept/60-14r/src…`.
  **uvicorn 0.58.0**, **websockets 17.4**, fastapi 0.170.2, starlette 1.11.2. The embedding model was already present
  in the copy (5 files).
- **State: a copy of main's** `~/.genesis`.
  - main had no active run and no child process first.
  - Everything was copied by `rsync`, except the stores, logs and pid files (`secrets.json` kept 0600 and was never
    printed).
  - `genesis.db` and `memory.db` were copied by online backup (L-125 above).
- **Served:** `GENESIS_INSTANCE_NAME=accept-60-14 genesis serve --host 127.0.0.1 --port 8770 --reports-port 8870`.
  Collaboration env vars were unset.
- **m0034 on the copy: v33 → v34** (`schema_migrations` 34 `chat_turns`, applied 2026-12-29T11:39:01Z).
  `integrity_check` ok, 0 foreign-key rows; counts unchanged (519 runs, 311,666 events, 46 sessions, 170 messages);
  the nine `chat_*` tables present, `chat_turns` and `chat_queue` empty (`m0034.txt`).
- **Deviations, all on the copy only:**
  1. After the m1 "no model" turn, I restarted the instance once (SIGTERM, no turn running) with
     `GENESIS_CHAT_MODEL=claude-haiku-5.5`, so Resolve's first turn and every other turn ran on Haiku.
  2. The copy's stored absolute paths into `~/.genesis/` were repointed at the copy's own state folder (49 values in 10
     columns: stage, spec, story and document paths). That way no program write on the copy could reach main's files
     (the 60-12 copied-path observation).
  3. To force A10a, one PRB session's `kiro_session_id` was set to a missing id.
  4. Two `agent-prompt` runs (Haiku, they write only their own run folder) made fresh escalations for A12 and A20.
- **Fleet:** main (:8760), userb (:8761), demo-v1 (:8762) and the dev `.venv` were not restarted or modified. main's
  stores were read only through `mode=ro`.
- **Credits:** about **0.8 metered credits**: 30 chat turns, 0.71 (Haiku 0.64, the one Sonnet "no model" turn 0.07),
  plus the two runs, 0.05. The five frozen turns that were killed have no metered figure (`unavailable`).

### Rows
| # | Result | Evidence (under `/tmp/genesis-review/60-14/`) |
|---|---|---|
| B1 probes | **PASS** | At `0c58c775` (`probes-head.txt`). `phase60-09-transcript.mjs` in full (follow, send, minimap, 30-min soak): **38/38**. Follow worst 0 px. Send worst 32 / 0 / 8 px at 1024 / 1280 / 1440. Soak 267 turns, heap 23 → 27.6 MB, still at the end (`p09-full/`). `phase60-10-rendering.mjs` in full: **327/327**, including the 27 follow checks on chat, stage and Resolve at three widths, worst 0–40 px (`p10-full/`) |
| B1 live, Chat page | **PASS** | Real Haiku turns, sampled every 50 ms from the send to 1.2 s after the end. Scroller 682 → 639 px with the strip. Worst 12 / 16 / 16 px at 1024 / 1280 / 1440, at the end with no pill after. A repeat at 1440: 12 px (`follow-chat-*.json`). Pill flash: n-1 |
| B1 live, stage chat | **PASS** | Technical Design stage chat, scroller 624 → 581 px. 1280 (the 56 s B4 edit turn): worst 0. 1024: worst 0. 1440: three runs at 158*/0/0 px, where * is one 50 ms sample at the turn end, then 0 (n-1). Every run ended at the end with no pill (`follow-stage-*.json`) |
| B1 live, Resolve | **PASS** | Scroller 520 → 477 px. Worst 28 / 28 px at 1024 / 1440, no pill at all (`follow-resolve-*.json`) |
| B2 Stop, frozen kiro-cli | **PASS** (m-1) | The whole kiro-cli tree was SIGSTOPped mid-turn (7 pids including the MCP servers), then Stop. Per-250 ms samples (`b2-auto.json`): "Stopping…" until 4.9 s, **Force stop at 5.36 s**. The stored end came at 10.2 s (`stopped`, `unconfirmed`, 219 chars kept). Tree gone and the end card at 18.29 s: "Kiro did not confirm the stop, so Genesis restarted it. The reply so far is kept. A tool that was already running may still complete its work.", the live region in the same words. Next message: `end_turn` in 26 s on a new process with the session loaded (shots `b2-auto-*`) |
| B2 Force stop at 5 s | **PASS** | At 1024: offered 5.36 s, ConfirmDialog, confirmed 6.05 s, card 14.39 s. All 7 pids `gone`, 292 chars kept, next message answered with the earlier topic (`b2-force-1024.json`, shots `b2-force-*`) |
| B2 limit, frozen (60-12 A19 "limit with an unconfirmed stop") | **PASS** (m-1) | Session limit 300 s, tree frozen at 20 s. Stored `limit` / `backstop` / `value_s` 300 / `unconfirmed` at ~310 s (log "hit backstop after 315 s"), 1,204 chars kept, tree killed. The card shows the limit text plus "Kiro did not confirm the stop, so Genesis restarted it. The reply so far is kept.", with Continue enabled and "Change turn time limit". The next message answered in 10 s (`b2lim.json`, `shots/b2-limit-*`). A send 0.5 s after the stored end got 409 (m-1) |
| B2 decision 3 window | **minor m-1** | `b2-window.json`, `b2-reload.json`, `shots/b2-reload-send.png`; see the judgement above |
| B4 real TD edit | **PASS** | Technical Design stage chat (Haiku, 56 s, 4 tool calls): three edits to `technical-design.html`. Change `f-7b201e551763`: **193,195 + 207,068 = 400,263** characters of visible text, so over the limit. The route answered in 0.04 s with **2 hunks**: 1/6 → 1/7 (−1 +2, 5 context lines) and 916/3 → 917/427 (+424, 3 context lines), no markup. The UI's Changes view at 1440, 1024 and 1280-dark: +426 −1, rows del 1 / add 426 / ctx 8, fold "909 unchanged lines", no "too long to compare", no markup (`b4-td.json`, `shots/b4-td-diff-*`) |
| m1 | **PASS** | No session model (engine's current model): usage `model: "claude-sonnet-5.5"`, footer "2s · claude-sonnet-5.5 · 0.07 credits · metered". Session model Haiku: "2s · claude-haiku-5.5 · 0.01 credits · metered". Every later footer showed the model (`m1.json`, `shots/m1-footer-*`; n-3) |
| m2 | **PASS** | All on real turns (`m2n3.json`, `n3b.json`): "Get app overview AS GSS Full Application" and "Search objects “Task” in AS GSS Full Application" (`app_name` = the app UUID); "List documents in AS GSS Full Application" (`app_uuid`); "List constants in AS GSS Full Application" (Dev MCP, `appUuid`). An unknown UUID shows as given: "Get app overview _a-0000ffff-…_1" |
| n1 | **PASS** | The chat's ⋯ → "Turn time limit…" lists "Follow Settings (4 h), 5 min, 15 min, 30 min, …". Picking 5 min gives session `secs: 300`. Settings → Kiro "Chat turn limit": 15 min → `/config/chat` 900, shown "15 min" after a reload, restored to 14400 (`n1n2.json`, shots `n1-*`) |
| n2 | **PASS** | Unknown model `claude-does-not-exist-9`: an error card with `model_unavailable` and **Choose another model**, no Settings link. The click focuses the composer's Model trigger (`BUTTON`, `aria-label` Model, inside `[data-model-picker]`) (`n1n2.json`, shots `n2-*`). The Resolve variant (no picker → Settings) was not produced live; it is unit-tested only |
| n3 | **PASS** | Stage chat turn with three failed reads. The strip read "3 tool calls · 3 failed · Thinking", then "5 tool calls (1 not done) · 3 failed · Search objects “Review” in …". The failed count is `text-danger`, computed rgb(185, 28, 28) (`n3c.json`, `shots/n3c-strip-failed.png`) |
| A12 Genesis-authored first turn + Confirm | **PASS** | Fresh escalation `r-5472d83e8ba9` (agent-prompt with no output, 3 attempts, `awaiting_input:gate`). Open Resolve → a system `resolve.seed` row and the Genesis-authored first reply, streamed over the socket (`watch_ack`, then agent thought / message / tool frames, then `turn.ended`). Asked for a stop proposal → Confirm → "Stop the run?" dialog with its reason → run `failed` "stopped at the gate: PRB acceptance". The proposal `confirmed`, the open retry proposal `stale` (`a12.json`, shots `a12-*`) |
| A7 "no change" | **PASS** | A stage chat wrote `PRB-same.txt`, then wrote it back with the same line. The update's diff: "+0 −0 … No change: the file was written back to the content it had before this turn." (`a7.json`, `shots/a7-nochange-*`) |
| A7 `too_large` | **Not reachable** | No real chat turn can make one: a chat cannot write a file over 2 MiB or a binary, cannot delete a file, and the 2 s compare budget needs a full rewrite of about 2M characters a side (1.27M a side took 1.64 s). Covered by `test_past_the_budget_or_the_side_limit_the_change_is_too_large` only |
| A10a forced fork/load fallback | **PASS** | A PRB session pointed at a missing Kiro session, then Regenerate of reply 347. The reply records `rerun: {via: "preamble", error: "session/fork failed: … (-32603 Internal error)"}`, and the log line "the kept rows go as a preamble". The next question got the earlier code word "HAZEL-52" from the preamble (`a10a.json`) |
| A20 Resolve 1024 Force-stop textarea | **PASS** | Fresh escalation `r-445f30006e2a`, Resolve at 1024 with the tree frozen and Force stop offered, light and dark. Textarea 2 rows (58 px, `padding-right` 344 px); Steer 456–503, Queue 507–563, Send 569–609, **Force stop 613–724**, all inside the textarea's 84–732. No sideways scroll. Force stop ended it (`stopped`, `unconfirmed`, tree gone), and the next message answered "AFTER" (`a20r-light.json`, `a20r-dark.json`, shots `a20-resolve-1024-*`) |
| Safari / WebKit | **Not run** | The user's choice |

## Not checked
- Safari / WebKit (the user's choice).
- n2 on Resolve (no picker → Settings → Kiro) live: unit-tested only.
- A7 `too_large` and the B4 budget/5 MB cut on a real turn: not reachable (above); tests only.
- A VoiceOver pass of the new unconfirmed wording. The live region text was read from the DOM, not heard.
- The B3 delay-injection proof was not re-run. The green Linux CI run is the evidence that matters.
- What Kiro is told after a drop (the observation above): out of scope.

## Evidence
`/tmp/genesis-review/60-14/` holds the drivers (`*.mjs`, `*.py`, `*.sh`), their logs and JSON, `shots/`, both probe
outputs (`p09-full/`, `p10-full/`), the gate outputs, `state-copy.json`, `m0034.txt` and `budget.txt`. **Not committed and
not to be committed** (L-129): the B4, B1-stage, n3 and A12 screenshots show real stage-document and run text from main's
copied state. Delete it after the verdict: `rm -rf /tmp/genesis-review/60-14`.

## Teardown (2026-12-29 ~18:20 IST)
- **Stopped:** accept-60-14 (pid 80720), by SIGTERM, with no chat turn running. Its 11 idle kiro-cli clients exited, and
  ports 8770 and 8870 are free. No process with `genesis-accept` or `60-14r` in its command line is left.
- **Worktree removed:** `git worktree remove /tmp/genesis-accept/60-14r/src`. `git worktree list` shows only the dev
  checkout, and its tree is clean.
- **Deleted:** `/tmp/genesis-accept/60-14r` (venv, the state copy with real conversations, artifacts) and the empty
  `/tmp/genesis-accept`.
- **Deleted:** `/tmp/genesis-review/60-12/` (45 MB, 60-14 §3 (7)).
- **Left:** the remote branch `release/v0.87.0-candidate` (the user's, for 60-13), the run records `r-5472d83e8ba9` /
  `r-445f30006e2a` (they existed only in the deleted copy), and this review's evidence folder (above).
