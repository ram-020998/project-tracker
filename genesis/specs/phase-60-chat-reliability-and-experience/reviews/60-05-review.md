# Review 60-05 — base 6dc29729 (genesis-review, 2026-12-27)

Commits reviewed: genesis `b812b68c` (feat: all source and tests) and `5e49682b` (web/static rebuild only), on
master, HEAD = `5e49682b`. Diff read: `git diff 6dc29729..5e49682b -- . ':!web/static'` (47 files, +3145 / −469).

What this change does: a chat turn becomes a server task (`genesis/chat/turns.py` `TurnRunner`) that holds the
session's turn lock, publishes 60-04 §3.3 frames through `ChatSession.publish` and the 53-09 events to the old SSE
adapter, and stores its reply (segments joined by a paragraph break, the 60-04 §4.3 `meta`) and its `chat_turns`
marker in one transaction before it announces `turn.ended`. It adds limits (silence 600 s, chat tool stall 720 s,
failed compaction 60 s, the per-session/global backstop), the SDK's stop-reason mapping and `answered` cancel
acknowledgement, Stop / Force stop, restart recovery to an `interrupted` reply, the server-side queue, Continue,
`/config/chat`, and migration m0034.

## Gates (run by the reviewer)

| Gate | Result |
|---|---|
| SDK `cd packages/kiro-agent-sdk && ../../.venv/bin/python -m pytest -q` | **364 passed** in 47 s |
| SDK `ruff check src tests` | All checks passed |
| App `.venv/bin/python -m pytest -q -p no:warnings` (full suite) | **3191 passed, 5 skipped** in 23 min (exit 0) |
| App chat subset (turns, turn routes, m0034, manager, v3 engine, wire, import boundary, 53 contract) | **212 passed** in 35 s |
| `ruff check genesis` | All checks passed (the 66 errors of `ruff check genesis tests` are old test-fixture F811s in files this diff does not touch; the new test files are clean) |
| Web `npm run lint` | 0 errors, 20 old warnings |
| Web `npm run typecheck` | clean |
| Web `npx vitest run` | **138 files / 2093 passed** |
| Stale bundle: `npx vite build --outDir /tmp/60-05-static` then `diff -r /tmp/60-05-static web/static` | identical (exit 0) |

Reviewer probes (scratch tests in `/tmp/60-05-probe/`, run with the repo's venv and `tests/chat_fakes.py`, deleted
afterwards; no repo file touched): a Stop / Force stop inside the post-turn hook (M1) and a shutdown during `/compact`
(m1). Their output is quoted in the findings, and each finding names the test to add.

## Checklist

ADRs (`genesis-ctx check --since 6dc29729 --repo genesis`; the check also listed the untracked `.scratch-60-05/`):

- [N/A] ADR-001 LangGraph owns control flow — chat is not a workflow; the runner orchestrates nothing for the agent.
- [OK] ADR-002 / ADR-004 / ADR-020 narrow Kiro turns, per-node MCP, no global mcp.json — `manager.py` `_build_options`
  still builds the per-session MCP set; the only new launch input is `env=chat_kiro_env()`, and the SDK still sets
  `KIRO_HOME` from `kiro_home` (`client.py:63`, `launch.build_env`).
- [N/A] ADR-005, ADR-013, ADR-036, ADR-038, ADR-040, ADR-041, ADR-047, ADR-048, ADR-049, ADR-050, ADR-059, ADR-060,
  ADR-061, ADR-062, ADR-063, ADR-065, ADR-068, ADR-070, ADR-071, ADR-072, ADR-073, ADR-074, ADR-075, ADR-076, ADR-078,
  ADR-081, ADR-082, ADR-084, ADR-085, ADR-087, ADR-088, ADR-090, ADR-091, ADR-093–ADR-099 — no code in their areas
  changed (registries, KB, features, stories, Hub, tests, schedules, memory, run graph, system items, web controls,
  themes, nav, QA host). The one web change is a condition in `steering.ts:46` and a docstring in `ChatThread.tsx`.
- [OK] ADR-010 / ADR-022 small state, bulk elsewhere — segments and queue rows are chat data in `genesis.db`, not run
  state; tool output is kept only as a ≤ 2,048-char preview (`turns.py` `preview`).
- [N/A] ADR-011 reliability trio — no workflow agent node changed.
- [OK] ADR-012 the app never imports workflow Python — no new import; `tests/test_sdk_import_boundary.py` passes.
- [OK] ADR-019 / ADR-080 additive within CORE_MAJOR, one repo — SDK changes are additive: new optional
  `KiroAgentOptions.cancel_grace`, keyword-only `prompt(..., turn_timeout=None)`, `ResultMessage` fields with
  defaults, new `ERROR_CODES` (`test_public_surface.py` updated). No package lists another as a dependency.
- [N/A] ADR-021 workflow auto-approve/gates — not a workflow.
- [OK] ADR-023 / ADR-024 / ADR-030 FastAPI embedding, async, SQLite — new stores are plain repositories on `Database`.
- [OK] ADR-026 local single-user, no auth — no new listener; all new routes are under the existing router.
- [OK] ADR-027 / ADR-055 web stack and tokens — no new UI.
- [OK] ADR-028 / L-010 all endpoints under `/api` — the nine built routes keep their 60-04 paths on `api`.
- [OK] ADR-029 / ADR-031 / ADR-034 / ADR-045 read-only chat, fail-closed trust — no tool or trust change; the copilot
  confirm card now times out at `permission_wait_for(...)` and returns None (deny) (`manager.py` `_on_permission`),
  tested by `test_the_copilot_permission_wait_is_read_per_call_from_the_settings`.
- [OK] ADR-032 / L-016 real credits — `turn.ended.credits` and the stored `usage` come from `ResultMessage.usage`; a
  Force stop keeps the usage metered so far (`turns.py` `_kill` waits on the pump); provenance is checked against
  `wire.VALUE_SETS["Provenance"]`.
- [OK] ADR-033 copilot never auto-approves — an unanswered card is denied; no new tools.
- [N/A] ADR-035, ADR-042, ADR-043, ADR-046, ADR-051, ADR-053, ADR-054, ADR-069 — untouched areas (run inputs, spec
  authoring, Lavish, shipping, the workflow AgentProvider, memory, workflow skills).
- [OK] ADR-037 no SAIL source stored — nothing new stores code.
- [OK] ADR-077 never `--trust-all-tools` — unchanged.
- [OK] ADR-083 / ADR-086 v3 under a Genesis-owned KIRO_HOME — unchanged; env filtering keeps `KIRO_HOME` set by the SDK.
- [OK] ADR-089 — not touched (the Resolve turn now starts a runner, `start_genesis_turn`, and still only proposes).

Lessons:

- [OK] L-001 ACP env list — no MCP env change.
- [N/A] L-002, L-012, L-023, L-028, L-029, L-031, L-039, L-048, L-049, L-053, L-054, L-064, L-068, L-069, L-070, L-073,
  L-081, L-086, L-087, L-088, L-098, L-099, L-100, L-101, L-104 (no reaping change), L-105, L-119, L-129, L-130, L-131,
  L-132, L-133, L-134, L-139 — areas not touched.
- [OK] L-003 / L-018 SSE — the `/messages` adapter still ends at `agent.result`; `legacy_events` stops at it and its
  `finally` removes the listener (`test_a_turn_outlives_a_closed_viewer` asserts `runner.listeners == []`).
- [OK] L-004 SQLite — m0034 adds tables in `genesis.db`; `chat.json` holds two settings, as `copilot.json` does.
- [OK] L-007 / L-047 transcript folding, export — the stored `events` are the same folded `agent.*` list.
- [OK] L-017 / L-113 / L-114 / L-116 / L-117 chat trust — unchanged.
- [OK] L-019 / L-140 atomic serialized settings writes — `ChatSettings.update` uses the copilot `_path_lock` and an
  atomic `os.replace`; no CLI writes `chat.json`, so the in-process lock suffices.
- [OK] L-021 no huge tool output in context — preview only.
- [OK] L-024 / L-041 / L-042 / L-115 skills, sandbox — unchanged.
- [OK] L-025 / L-027 pinned ruff — unchanged.
- [OK] L-026 no blocking write that deadlocks a checkpointer — chat stores are sync like the rest of `genesis/chat`;
  no LangGraph checkpointer in this path.
- [OK] L-030 / L-089 bundle commit — `git show --stat 5e49682b -- web/static` is the rebuild; a fresh build is identical.
- [OK] L-044 / L-045 / L-046 ACP surface, slash commands — `/clear`, `/compact` still map to methods, never prompts.
- [OK] L-051 / L-056 / L-057 / L-112 release hygiene — no release here; note the untracked `.scratch-60-05/` (n4).
- [OK] L-058 / L-061 bridges loud — the queue dispatch and the Genesis turn log at ERROR on failure.
- [OK] L-091 write lock first — `ChatTurnStore.finish`, `ChatQueueStore.add/edit/delete/reorder/claim_next` open with
  `BEGIN IMMEDIATE` before reading (`store.py`; `Database.tx` opens no implicit transaction first).
- [OK] L-092 test names — new modules are `test_chat_turns.py`, `test_chat_turn_routes.py`, `test_chat_migration_m0034.py`.
- [VIOLATION] L-093 store before announce, and the announced end must describe the stored one — the order is right,
  but `_announce` recomputes the end from fields a late Stop can change after the store (M1).
- [OK] L-094 every consumer — `chat_turn_timeout` has no code reader left (only `docs/architecture/...` rows, for
  genesis-docs); `turn_status` readers go through `wire.read_meta` and `steering.ts` reads both forms; all ends call
  `notify_turn_end` once from `_announce`.
- [OK] L-096 route order — the built routes register before the stubs; the queue routes differ by method.
- [VIOLATION] L-097 a startup recovery that writes a terminal state must hold the run-owner lock — the recovery uses
  pid liveness instead of `RunManager.holds_run_owner_lock()`, which every other app-side recovery uses (m2).
- [OK] L-102 / L-103 / L-125 migration — no rebuild; segments, queue, turns cascade by FK (`foreign_keys=ON` per
  connection, `test_m0034_cascades`); the author's online-backup copy run and `test_m0034_on_an_online_backup_copy_...`.
- [OK] L-107 terminal state on every error path — `run()`'s shielded `finally` stores and announces when `_drive`
  raised, and releases the lock in a nested `finally`. Exception: the cancelled command turn (m1).
- [OK] L-108 compare-and-set terminal write — `finish` claims `state='running'` with a CAS; of runner and recovery
  only one writes (`test_restart_recovery_...` runs recovery twice).
- [OK] L-109 one reader — stored meta is built through `wire.MessageMeta` and read through `wire.read_meta`.
- [OK] L-111 live acceptance — not asked for this sub-spec (socket is 60-06); 60-12 still owns it.
- [OK] L-118 shielded finalisation tested with a cancelled anyio task group —
  `test_a_runner_cancelled_by_shutdown_stores_an_interrupted_reply_through_the_shield` and
  `test_a_closed_viewer_does_not_stop_the_turn_and_a_stop_keeps_its_metered_usage` (real client).
- [OK] L-122 no generic frames — `publish` drops (and logs) a frame that does not validate.
- [OK] L-124 level-triggered decisions from the durable row — the queue dispatch rule reads the stored outcome
  (`latest_outcome`), not memory.
- [OK] L-128 path ids checked — `bad_queue_id` runs `wire.check_id` before any lookup; session 404 first.
- [OK] L-135 no real clock waits — fake manager clock and SDK fake clock; loops use `asyncio.sleep(0)`.
- [OK] L-136 release-time fixes reviewed — the import-boundary fix (`CHAT_COMPACTION_FAILED_S` + parity test) is in
  `b812b68c` and reviewed here.
- [OK] L-137 / L-138 web refresh/render — no new web state.

Gates: all listed gates run above — green.

## Decisions (judged)

1. `chat.json` beside `copilot.json` — **accept**. It keeps `/config/copilot`'s body unchanged and uses the same lock
   and atomic write. It deviates from spec §2 3 ("the same persisted config store as `/config/copilot`"): record it as
   a deviation in As built.
2. An engine `cancelled` nobody asked for → `outcome: "error"`, `code: "stop_cancelled"` — **accept**; it follows §3
   ("any non-`end_turn` reason … `stop_<reason>`, never ok") and is tested (`test_a_turn_outlives_a_closed_viewer`).
3. `/clear` and `/compact` as runner turns; a manual compact's `{success:false}` publishes `compaction: "failed"` —
   **accept**, but two edges are wrong (m1) and the failure frame has no test (m3).
4. A queued message on an idle session after a normal end (or none) sends at once — **accept**; it is what a person
   expects, and it is tested (`test_a_queued_message_on_an_idle_session_after_a_normal_end_sends_at_once`).
5. Shutdown and delete cancel the runner first, stored `interrupted` — **accept**; tested through the shield.
   `aclose_all` waits up to 25 s per running session in sequence (n2).
6. `ToolLine.title` = the SDK title until 60-08 — **accept**.
7. Remove the watchdog variables rather than set them false — **accept** (the spec's wording); pinned by two tests.
8. `turn.ended` only when the reply row was stored — **accept**, since `message_seq` is required by the 60-04 model and
   a failed store is a DB failure that the session read would show too. For 60-06: the socket hub must not wait for
   `turn.ended` alone; when a runner's `done` fires without one, push a fresh snapshot (or the web re-reads).
9. Queue `sending` rows released at manager start — **accept**, with m2 (do it under the run-owner lock).

## Findings

### Blockers
none

### Majors

- M1 **A Stop or Force stop after the reply is stored changes what `turn.ended` says, and Force stop then kills the
  client of a finished turn** (`genesis/chat/turns.py:360` `request_stop`, `:373` `force_stop`, `:611`/`:617`
  `_announce` → `_end_fields()`). What: `_drive` stores the reply in its `finally`, then awaits
  `live._run_post_turn_hook()` and only then calls `_announce()`, which recomputes `_end_fields()`. During that await
  the runner is still `running`, so `POST …/cancel` reaches `request_stop` / `force_stop`, which set `stop_requested`
  / `force`. Problem: in a `feature_spec` chat (post-turn hook `spec_clauses`, run with `asyncio.to_thread`), a person
  who presses Stop as the answer finishes gets a stored row `outcome: "end_turn"` but `turn.ended outcome: "stopped"`,
  a legacy `agent.result ok:false code:"cancelled"` and a `notify_turn_end(..., "stopped")`; a reload then shows a
  normal turn. With `force: true`, `_kill` closes kiro-cli after the turn ended normally, and since `_drive`'s
  `finally` (the only `_drop_client` call) has already run, the closed client stays attached, so the next send goes to
  a dead process and fails once. Reviewer probe (hook replaced by an awaitable window, the real runner):
  `STOP {'cancel_answer': 'soft_pending', 'stored': 'end_turn', 'announced': 'stopped', ...}` and
  `FORCE {'cancel_answer': 'killing', 'stored': 'end_turn', 'announced': 'stopped', 'client_closed': True,
  'closed_client_still_attached': True}`. Fix: in `_store` keep `self._end = f` and have `_announce` use
  `self._end` when it is set (one computation of the end, L-109); make `request_stop` and `force_stop` return
  `self.stop_state` unchanged once `self.outcome is not None` (the end is stored; nothing to stop). Add the probe as a
  regression test (monkeypatch `ChatSession._run_post_turn_hook` with an awaitable gate, Stop and Force stop inside it,
  assert stored outcome == announced outcome == `end_turn` and the client not closed). If skipped: the live frame and
  the stored row disagree in spec chats (the 60-09 web will show a stopped card that a reload turns normal), and a
  late Force stop breaks the next turn.

### Minors

- m1 **Command turns end wrongly when cancelled or stopped** (`genesis/chat/turns.py:514` `_command_turn`, `:181`
  `run`). What: a shutdown or delete during `/compact` (14.7 s measured, 53-02 W8) raises `CancelledError` out of
  `live._compact()`; `interrupted` is set only in `_drive`'s prompt path, so `run()`'s `finally` stores the default
  end. Probe: `COMPACT-CANCELLED {'role': 'assistant', 'content': '', 'outcome': 'end_turn', 'command': None,
  'marker': 'end_turn'}` — an empty assistant row with no `command` key, which `latest_turn_meta` then reads as the
  latest real turn (so a D15 Stop note owed by an earlier stopped turn is lost). Separately, a Stop during `/compact`
  sends no cancel (`_pump` is None) but sets `stop_requested`, so a compact that succeeded is stored and announced
  `stopped` with `cancel_ack: "unconfirmed"`. Fix: in `run()`, `except asyncio.CancelledError: self.interrupted = True;
  raise` (covers every await, not only the prompt loop), keep the command meta on the runner (`self._extra_meta`) so a
  fallback `_store()` writes `{command, ok: False}`, and make `request_stop` return `"idle"` for a command turn
  (`self.command is not None`). Test both.

- m2 **Restart recovery decides "orphaned" by pid liveness, not by the run-owner lock** (`genesis/chat/manager.py:1313`,
  `:772`–`:773`). What: a `running` marker is skipped when its pid is alive. Problem: after a crash or reboot the dead
  server's pid can belong to an unrelated process (pids wrap at 99,998 on macOS); the marker is then skipped at this
  start and recovered at some later start, where its `interrupted` row is appended after every newer message of that
  chat (out of order). L-097 prescribes the lock, and the codebase has it for app-side recoveries:
  `RunManager.holds_run_owner_lock()` (`genesis/runs/manager.py:793`, used by `testexec/finalizer.py:164`,
  `capture_finalizer.py:169`, `api/app.py:341`/`:428`), and `app.py:102` builds `ChatManager` after the RunManager.
  Fix: pass an `owner_lock` callable to `ChatManager` (as `app.py:341` does); when it returns True, every `running`
  marker whose `gen` is not ours is orphaned (no pid test); when False, skip the sweep with a WARNING. Do
  `queue.release_all_sending()` under the same condition (a live peer may be mid-dispatch). Keep the pid column for
  diagnostics.

- m3 **The manual `/compact` failure path has no test** (`genesis/chat/turns.py:520`–`:525`). Decision 3's
  `session.status compaction: "failed"` frame and the `command_failed` error end are new behaviour the spec calls out
  (§2 1: `{success:false}` is the manual failure, no status frame comes). Fix: a test with a fake `compact()`
  returning `{"success": False}` asserting the reply text, `meta {command: "/compact", ok: false, outcome: "error"}`,
  one `session.status` frame with `compaction == "failed"`, and that the queue does not dispatch after it.

### Nits

- n1 **Idle reaping after a long turn** (`genesis/chat/manager.py:1387`): `last_used` is set only at turn start
  (`:1116`), so a turn longer than `chat_idle_minutes` (30; now possible with the 4 h backstop) has its client reaped
  at the next reaper tick after it ends, and the next send pays a `session/load`. Set `live.last_used` in
  `TurnRunner.run()`'s `finally`.
- n2 **Shutdown waits per session in sequence** (`manager.py` `aclose_all`): `cancel_runner` waits up to 25 s each;
  `asyncio.gather` over the running sessions bounds shutdown at 25 s total.
- n3 **`POST …/cancel {force: true}` is tested only at manager level** (`tests/test_chat_turns.py:329`); one HTTP test
  of the body form (and of the empty-body old web form, already in `test_phase53_api_contract.py:267`) pins the route.
- n4 **Untracked `.scratch-60-05/`** in the genesis root (`debug_turn.py`, `full.txt`, `m0034_on_copy.py`, `out.txt`;
  not git-ignored): delete it before the release commit so a broad `git add` cannot ship it (L-056).
- n5 **Docs still name `GENESIS_CHAT_TURN_TIMEOUT`** (`docs/architecture/modules/configuration-and-secrets.md:811`,
  `chat-and-skills.md:218`, `:985`): for genesis-docs at write-back.

## Not checked

- Live behaviour on a real kiro-cli 2.37.1 turn (limits, Force stop of the real process group, `turn_end` /
  `summarization_failed` shapes beyond the 60-02 fixtures): not asked; 60-12 owns live acceptance (L-111).
- The Appian Dev MCP's longest legal call against the 720 s tool stall (60-02 "For 60-05" 2): unmeasured, open for 60-12 A0.
- m0034 on a real store copy: the author's run only (I did not open any fleet store, as instructed).
- Two genesis servers on one home exercising the recovery skip live: by code and the author's unit test only.

## Verdict: NEEDS_CHANGES

Fix M1 (one end computation reused by `_announce`; Stop / Force stop are no-ops once the end is stored) with its
regression test. m1–m3 should land in the same follow-up commit (each is a few lines); the nits are optional.

---

# Round 2 — `e7172ad8` (genesis-review, 2026-12-27)

Commit reviewed: genesis `e7172ad8` (review round 1 fixes) on master, HEAD = `e7172ad8`, not pushed. Diff read:
`git diff 5e49682b..e7172ad8` (5 files, +206 / −18: `api/app.py`, `chat/manager.py`, `chat/turns.py`, two test
files; no web file, so the round-1 web gates and the stale-bundle check stand). Then a short pass over the whole
change, `git diff 6dc29729..e7172ad8 -- . ':!web/static'` (48 files, +3335 / −471), and `genesis-ctx check --since
6dc29729 --repo genesis` (same rule list as round 1).

## Gates (run by the reviewer at e7172ad8)

| Gate | Result |
|---|---|
| SDK `../../.venv/bin/python -m pytest -q` | **364 passed** in 33 s |
| SDK `ruff check src tests` | All checks passed |
| App full suite `.venv/bin/python -m pytest -q -p no:warnings -o faulthandler_timeout=300` | **3196 passed, 1 failed, 5 skipped** in 22 min 41 s. The failure was `test_run_liveness.py::test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay`, with another pytest running on the machine (`ps` showed it). Rerun alone, `tests/test_run_liveness.py` gave **37 passed**. This matches the dev's 3197 passed. |
| Chat subset (turns, turn routes, m0034, manager, test-design stage, 53 contract, import boundary) | **148 passed** in 51 s |
| `ruff check genesis` + the three 60-05 test files | All checks passed |
| Web | unchanged since `5e49682b` (`git diff --stat 5e49682b..e7172ad8` lists no `web/` file); the round-1 results stand |

Reviewer probes: `/tmp/60-05-r2/test_probe_r2.py`, run with the repo's venv and `tests/chat_fakes.py`. No repo file
was touched; delete the probe after use. Results:
- `APP-STARTUP interrupted`: the real `create_app` plus a `TestClient` lifespan recovers a planted `running` marker of
  another generation whose pid is alive, and the marker is still `running` right after construction. The m2 wiring
  works.
- `CRASH-COMPACT last meta: {'turn_id': …, 'outcome': 'interrupted', 'segments': [], 'tools': []} latest real turn:
  interrupted`: see R2-m1.

## Round-1 findings, re-checked

- **M1 — fixed.** `_store` keeps the computed end (`turns.py:584` `self._end = f`), and `_announce` sends it
  (`:631`). `request_stop` (`:371`) and `force_stop` (`:387`) return `stop_state` unchanged once `outcome is not None`
  or for a command. The one other route into the post-store window was a shutdown during the post-turn hook. That
  path now raises `CancelledError` in `run()`, which sets `interrupted`, but `_announce` sends the stored `end_turn`, so
  the store and the announce still agree. Regression test: `test_a_stop_after_the_reply_is_stored_changes_nothing[False|True]`
  (`tests/test_chat_turns.py:512`). It asserts the stored outcome equals the announced outcome (`end_turn`), the old
  result is `ok` with no `code`, no `cancel` was sent, and the client stays attached and open. Without the
  `outcome is not None` guard, the `"cancel" not in client.calls` check fails for Stop and `not client.closed` fails for
  Force stop, so the test pins the fix.
- **m1 — fixed for shutdown and delete** (crash path: R2-m1). `run()` now has `except CancelledError: interrupted =
  True; raise` (`turns.py:189`). `_command_turn` sets `_extra_meta = {command, ok: False}` before its await (`:525`),
  and the fallback `_store()` reads that value (`:587`). A Stop during a command is a no-op. Test:
  `test_a_shutdown_during_compact_stores_a_command_row_and_keeps_the_stop_note` (`:538`). It asserts the row has
  `{command: "/compact", ok: False, outcome: "interrupted"}`, that `stop_requested` stays False, and that the next
  prompt carries `STOPPED_TURN_NOTE`. `_compact` catches only `Exception` (`manager.py:702`), so a cancel reaches
  `run()`. `client.compact` is bounded by `COMPACT_TIMEOUT_S` (`session.py:532`), so a Force stop is not needed there.
- **m2 — fixed.** `app.py:102` passes `holds_run_owner_lock`. `app.py:385` calls `recover_interrupted` off the loop
  after `fail_orphaned_runs`, which takes the lock. With the lock, a pid is not trusted (`manager.py:1335`).
  `release_all_sending` now runs inside the guarded method (`:1353`). Without the lock, the method logs a WARNING and
  returns. `holds_run_owner_lock` takes the lock, so the call is a no-op after the sweep; if the sweep raised first,
  this call takes the lock itself. Test: `test_recovery_runs_only_under_the_run_owner_lock` (`:599`), which uses a live
  (reused) pid with the lock held, and a peer whose claimed queue row is left in `sending`. The app-level call has no
  test (R2-m2).
  - Accepted limit, not a finding: the lock model is the same one `fail_orphaned_runs` uses. Suppose a second server B
    started while A held the lock, and A then restarts and wins the lock. A then interrupts B's live chat turns, just as
    it fails B's runs. B's later `finish` loses the compare-and-set and writes nothing, so its reply is lost rather than
    duplicated. This is L-097 as prescribed. Record it in As built.
- **m3 — fixed.** `test_a_failed_manual_compact_is_an_error_end_with_a_failed_compaction_status` (`:569`) checks the
  reply text, `{command, ok: false, outcome: "error"}`, `error.code == "command_failed"`, exactly one
  `session.status` frame with `failed`, `agent.result ok: false`, and that a queued message waits. The queue rule now
  uses `last_end` (`manager.py:272`, `:1268`); `_after_turn` uses the runner's own outcome.
- **n1 fixed** (`turns.py:209`). **n2 fixed** (`manager.py:1401`): `gather` is safe because `cancel_runner` suppresses
  every exception (`manager.py:711`). **n3 fixed** (`tests/test_chat_turn_routes.py:179`): over HTTP it checks
  `killing`, a stored `stopped` / `unconfirmed`, and a closed client. **n4** (`.scratch-60-05/` is still untracked)
  and **n5** remain with the dev and genesis-docs.

## Whole change, briefly

Nothing new beyond R2-m1 and the nits below. The checklist answers of round 1 stand. L-093 and L-097, the two
VIOLATION lines, are now **OK**, with the evidence under M1 and m2 above.

## Round-2 findings

### Blockers
none

### Majors
none

### Minors

- R2-m1 **A crash during `/compact` is recovered as a real interrupted turn** (`genesis/chat/manager.py:1339`
  `recover_interrupted`; marker written at `:1150` with `kind="send"` for a command). What: m1 covers a cancel (a
  shutdown or a delete), but a kill -9, power loss or crash during the roughly 15 s compact leaves a `running` marker.
  Recovery then writes `{turn_id, outcome: "interrupted", segments: [], tools: []}` with no `command` key. Problem:
  `latest_turn_meta` reads that row as the latest real turn (probe: `latest real turn: interrupted`). The D15 Stop
  note owed by an earlier stopped turn is lost, which is the m1 case again, and `POST …/continue` is offered for a
  compact, so it sends `CONTINUE_PROMPT` to the agent. Fix: in `recover_interrupted`, read the session's newest `user`
  row. No steers are accepted during a command, so that row is the turn's prompt. If its content is a
  `GENESIS_COMMANDS` name, add `command=<name>, ok=False` to the recovered `MessageMeta`. Extend
  `test_recovery_runs_only_under_the_run_owner_lock` (or add a test) with a `/compact` marker, and assert the command
  meta and that the next prompt still carries `STOPPED_TURN_NOTE`.
- R2-m2 **Nothing tests that the app runs chat recovery at startup** (`genesis/api/app.py:102`, `:385`). What: before
  round 2, recovery ran in `ChatManager.__init__`, the path the tests construct. Now production recovers only through
  the startup hook. Problem: if someone drops the `recover_interrupted` call or the `owner_lock=` argument, every test
  stays green. Markers stay `running` (or fall back to the pid rule), and no `interrupted` reply is written after a
  restart. This is the L-085 shape: a hook nothing calls, invisible until live. Fix: add the reviewer probe
  `test_app_startup_recovers` as a test (for example in `tests/test_chat_turn_routes.py`). Plant a running marker of
  another generation with a live pid, `create_app(settings=…)`, assert the marker is `running` after construction, run
  `with TestClient(app): pass`, then assert `interrupted`. It fails if either the hook call or the lock argument is
  removed.

### Nits

- R2-n1 **After a failed or interrupted `/compact`, Continue cannot release a queued message**
  (`manager.py:1268` `last_end` vs `:1240` Continue's `latest_turn_meta`). The queue waits because the last end is
  `error` / `interrupted`. Continue refuses with `NothingToContinue` because the last real turn ended normally. Only a
  manual send moves the queue on, after that send ends normally. This is acceptable, since m3 asked for the queue to
  wait. For 60-09: in that state the web should show "send to resume" and not offer Continue. One line in As built.
- n4 and n5 from round 1 are still open as described.

## Not checked (round 2)

- Live kiro-cli behaviour, the Dev MCP's longest call against the 720 s stall, and m0034 on a real store copy: as in
  round 1 (60-12 owns live acceptance, L-111).
- Two real servers on one home racing for the run-owner lock: checked by code reading and the probe only.

## Verdict (round 2): SHIP

M1 and m1–m3 are fixed as claimed, each with a regression test that would fail on the round-1 code. Every gate is
green: the one full-suite failure is the known concurrent-load `test_run_liveness` flake, which passes alone. There
are no blockers or majors. R2-m1 (one `if` in recovery plus a test) and R2-m2 (one wiring test) should land before
the release commit. Record the L-097 peer limit and R2-n1 in As built, and delete `.scratch-60-05/` (n4).

---

# Round 3 — `d22671c7` (R2-m1, R2-m2), reviewed against `e7172ad8`

L-136: the post-review fix commit, reviewed on its own. Diff `e7172ad8..d22671c7`: `genesis/chat/manager.py`,
`genesis/chat/store.py`, `tests/test_chat_turns.py`, `tests/test_chat_turn_routes.py`. No SDK or web file.
`genesis-ctx check --since e7172ad8`: areas chat, release-ci, security. The round-1/2 checklist answers stand; this
commit touches only restart recovery and its tests, so ADR-031/033/086 and the lessons other than L-085, L-091, L-093,
L-097 and L-136 are unaffected (N/A for this diff).

## Gates (run by the reviewer at `d22671c7`)

- `.venv/bin/ruff check genesis tests/test_chat_turns.py tests/test_chat_turn_routes.py`: **All checks passed**.
- `pytest tests/test_chat_turns.py tests/test_chat_turn_routes.py tests/test_chat_store.py tests/test_chat_manager.py`:
  **98 passed** (16 s).
- No full suite: the dev's full run (`/tmp/genesis-60-05-full-r3.log`) was in progress, and a second one makes
  `test_run_liveness` flaky. The dev reports the 292-test chat subset green.
- Mutations, run in a `git archive HEAD` copy under `/tmp` with `PYTHONPATH` shadowing the editable install (the repo
  was not touched; the copy is deleted):
  | Mutation | Result |
  |---|---|
  | `manager.py:1346` command condition → `False` | `test_a_compact_cut_by_a_crash_…` **fails** (`KeyError: 'command'`) |
  | `manager.py:1343` `row["kind"] == "send"` guard → `True` | `test_recovery_reads_a_queued_compact_text_as_a_real_turn` **fails** |
  | `api/app.py:385` startup `recover_interrupted` call removed | `test_the_app_recovers_interrupted_chat_turns_at_startup_…` **fails** |
  | `api/app.py:102` `owner_lock=` argument dropped | same test **fails** (`'running' == 'interrupted'`: the pid rule skips the live pid) |

## R2-m1 — fixed

- `ChatMessageStore.latest_prompt` (`store.py:270-282`) returns the newest `user` row whose `meta.kind` is not
  `steer`, the same marker `steer()` writes (`manager.py:656`).
- The read is correct for the recovered turn. `start_turn` appends the user row (`manager.py:1146`) before it writes
  the marker (`:1149`), so a marker never exists without its prompt row. Nothing else appends a non-steer user row to
  the session while a turn holds `live._lock`. For a command, the stored content is the command name itself
  (`command or text`, `:1146`), so `prompt.content.strip()` compares like with like.
- The `kind == "send"` guard (`:1343`) mirrors `start_turn`'s rule (`:1134`): a queued `/compact` text is a prompt.
  `continue`, `queue` and `genesis` markers never consult the row.
- The recovered meta `{command, ok: False, outcome: "interrupted"}` matches what a cut live command stores
  (`turns.py:525`). `latest_turn_meta` (`manager.py:252-255`) skips it. A cut `/clear` with `ok: False` does not end
  the scan, which is right because the new Kiro session is not known to exist.
- The test covers the meta, Continue continuing the earlier stopped turn ("(it was stopped)"), and the next prompt
  starting with `STOPPED_TURN_NOTE`. The second test covers the queued-text case. Both fail on their mutation.

## R2-m2 — fixed

`test_the_app_recovers_interrupted_chat_turns_at_startup_under_the_run_owner_lock` (`tests/test_chat_turn_routes.py:210`)
plants a `running` marker of another generation with a live pid (`os.getpid()`) and one segment. It asserts `running`
after `create_app`, then `interrupted` plus the stored reply ("Half done.", `outcome: interrupted`) inside
`TestClient(app)`. The live pid makes the test tell the lock path from the pid fallback, so dropping `owner_lock=`
fails it, as does dropping the startup call. L-085 is closed for this hook.

## Round-3 findings

### Blockers
none

### Majors
none

### Minors
none

### Nits

- n4 (round 1) is still open: `.scratch-60-05/` is untracked in the genesis repo (`git status`: `?? .scratch-60-05/`)
  and `genesis-ctx check` lists its six files. Delete it before the release commit, and do not `git add` it (L-056).
- R2-n1 and n5 stay as described in round 2 (As built and 60-09 notes, no code change).

## Not checked (round 3)

- The full app suite at `d22671c7` (the dev's run was in progress; see Gates).
- Live behaviour: unchanged from rounds 1 and 2 (60-12 owns live acceptance, L-111).

## Verdict (round 3): SHIP

R2-m1 and R2-m2 are fixed as claimed. Each new test fails on its mutation, and ruff and the targeted tests are green.
Before the release commit: confirm the dev's full-suite log is green (a lone `test_run_liveness` failure under load is
the known flake; rerun it alone) and delete `.scratch-60-05/`.
