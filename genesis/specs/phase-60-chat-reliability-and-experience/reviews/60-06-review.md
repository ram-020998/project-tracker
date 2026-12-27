# Review 60-06 — base d22671c7 (genesis-review, 2026-12-27)

Commits reviewed: genesis `61aeb333` (all source and tests) and `2d618e7b` (web/static rebuild only), on master,
HEAD = `2d618e7b`, local only. Diff read: `git diff d22671c7..HEAD -- . ':!web/static'` (33 files, +2033 / −113),
plus the call sites of every changed function (`subscribe_frames`, `turn_state`, `ChatSession.seq/publish`,
`notify_session`, the session read, `POST …/messages`).

What this change does: it adds the chat WebSocket `GET /api/chat/ws` (`genesis/api/chat_ws.py`). The route checks
Origin and Host before accept and hands the socket to one `ChatHub` (`genesis/chat/hub.py`). The hub holds a watch's
frames behind its snapshot, sends `watch_ack`, releases frames above the floor, sends status every 5 s, and closes
4408 for backpressure, counting the asyncio transport's write buffer. The session read becomes `wire.SessionSnapshot`
with paging, built by one reader (`ChatManager.snapshot`). `POST …/messages` becomes the 202 receipt and the old SSE
moves to `…/messages/stream`. Run notifications and Resolve frames become session frames. The session seq moves to the
manager. Every chat-router 404 gets `code: "session_not_found"`.

## Gates (run by the reviewer)

| Gate | Result |
|---|---|
| App `.venv/bin/python -m pytest -q -p no:warnings` (full suite, HEAD) | **3264 passed, 5 skipped** in 24 min (exit 0) |
| `tests/test_chat_ws.py` on **uvicorn 0.58.0 + starlette 1.11.2** (the versions a fresh install resolves today; wheels overlaid with `PYTHONPATH`, fastapi kept at 0.139) | **47 passed**: `find_transport` reaches the transport and the real never-reading tab is closed 4408 on the newer stack too |
| `ruff check genesis` and the new test/probe files | All checks passed |
| Web `npm run lint` | 0 errors, 20 old warnings |
| Web `npm run typecheck` | clean |
| Web `npx vitest run` | **138 files / 2094 passed** |
| Stale bundle: `npx vite build --outDir /tmp/60-06-static` then `diff -r /tmp/60-06-static web/static` | identical |
| `tests/test_resolve.py` with `log_cli_level=ERROR` (do the real Resolve proposal/note shapes validate as frames?) | 33 passed, no "did not validate" line |

Reviewer probe (scratch test in `/tmp/60-06-probe/`, using the repo venv and `tests/chat_fakes.py`, deleted afterwards;
no repo file touched): two tabs watch one session that has one unconsumed run notification (M1).

## Checklist

ADRs and lessons from `genesis-ctx check --since d22671c7 --repo genesis`:

- [OK] ADR-026 (local, no auth; non-loopback bind opt-in) — the socket adds no auth. `refusal()` (`chat_ws.py`) refuses
  a non-loopback `Host`, also on a server bound with `--i-understand-no-auth`. Tests:
  `test_the_bypass_corpus_is_refused` (16 cases) and `test_the_apps_own_origins_are_accepted` (5 cases), run through
  the test client and a real uvicorn.
- [OK] ADR-028 / L-010 (everything under `/api`) — `register_chat_ws(api, …)` mounts `/chat/ws` on the `/api` router.
  The tests connect to `/api/chat/ws`. The web side only changes the old SSE path through `chatApi`.
- [OK] ADR-031 / ADR-033 / ADR-034 / ADR-045 (read-only chat, no mutation on the socket) — the only client frames are
  `watch` and `ping` (`hub._handle`). No trust, tool or mode change.
- [OK] ADR-090 (Run Detail from the snapshot; SSE unchanged elsewhere) — no run route or `/live` change.
- [OK] ADR-002 / ADR-004 / ADR-020 / ADR-086 — no change to how kiro-cli starts or which MCP servers it gets.
- [OK] ADR-012 — the app imports no workflow Python; the hub lives in the app process.
- [OK] ADR-019 / ADR-080 — no package API change; `websockets` is a third-party dependency of the app only.
- [OK] ADR-023 / ADR-024 / ADR-030 — FastAPI, async, SQLite. `ChatMessageStore.page` is one query of `limit + 1` rows.
- [OK] ADR-032 / L-016 (real credits) — `usage` is passed through `wire.MessageUsage` as stored. `test_a_turn_outlives…`
  asserts `provenance == "metered"`.
- [OK] ADR-027 / ADR-055 / ADR-093 / ADR-097 — no new UI. The web change is a route path and types.
- [OK] ADR-077 — the context was retrieved through `genesis-ctx`.
- [N/A] ADR-001, 005, 008–011, 021, 025, 029, 035, 037, 041–043, 046, 047, 049–053, 056–063, 065, 066, 068, 069,
  071, 073–076, 078, 079, 081–085, 087–089, 091, 094–096, 098, 099 — no code in their areas changed (workflows,
  gates, registries, KB, features, stories, Hub, tests, schedules, memory, nav, QA host).
- [OK] L-018 (sse-starlette CRLF) — the SSE adapter keeps the same `EventSourceResponse` body. The old web's tests pass
  against `…/messages/stream`.
- [OK] L-088 (bypass and positive corpus) — both corpora are in `test_chat_ws.py`, run against `refusal()`, the app
  through the test client (403 and exactly one WARNING line), and a real server (raw upgrade: 403/400 versus 101).
- [OK] L-097 (startup sweep needs the owner lock) — the hub has no recovery. `recover_interrupted` is unchanged.
- [OK] L-098 (pip cannot see a missing import) — `websockets>=15.0.1` is declared (`pyproject.toml`). The clean-install
  job runs `scripts/probes/chat_ws_smoke.py`, and its `changes:` list gains `chat_ws.py` and `hub.py`.
- [OK] L-109 (one home, one reader) — `GET` and `watch_ack` both use `ChatManager.snapshot`. `session.actions` comes
  from `mode_profile.session_actions`. The socket error codes live in `wire.SocketErrorCode` and are mirrored in
  `CHAT_VALUE_SETS` and `contract.json`. See m3 for one transform the contract does not record.
- [OK] L-118 (shield the cleanup) — `serve`'s `finally` runs under `anyio.CancelScope(shield=True)`.
  `test_socket_cleanup_under_a_cancelled_task_group_is_shielded_and_never_touches_the_turn` passes; the author's
  mutation (shield removed) fails it.
- [OK] L-135 (explicit timeouts on waiting tests) — the hub tests use a fake clock and bounded loop-turn waits. The
  real-server tests use `_until(..., secs)` and `.result(60)`.
- [OK] L-005 / L-122 (canonical kinds) — the notification frames go through `ChatManager.publish` →
  `frame_or_none`, so a frame that does not validate is logged and never sent as something generic.
- [OK] L-011 / L-083 (contract mirrored, real shapes) — the TS `SocketErrorFrame`, `CHAT_FRAME_KEYS.error`,
  `CHAT_SOCKET_CLOSE` and the new `frames/error__session_not_found.json` fixture are parsed by both sides. The Phase 53
  session fixtures were regenerated from the real route, and `phase53-contract.test.ts` checks both the snapshot keys
  and the old keys.
- [OK] L-026 (blocking DB on the loop) — the snapshot's reads run on the loop on purpose, so that `seq`, `partial` and
  the rows are one view. These are small reads: on the real stores the newest 100 rows of any session are at most
  632 KB. This is not a checkpointer path.
- [OK] L-091 / L-108 (atomic writes, CAS terminal) — no new terminal write. `turn_state()` now hides a runner whose end
  is stored (`r.outcome is not None`).
- [OK] L-093 (store before announce) — unchanged. The hub's resync covers the end with no `turn.ended`
  (`test_a_runner_that_ends_with_no_turn_ended_pushes_a_fresh_snapshot`).
- [OK] L-094 (every producer and consumer) — every caller of `notify_session` (supervisor `_deliver` and
  `_deliver_text`, Resolve `_emit` and `_deliver_note`, `start_genesis_turn`) now reaches the socket through it. Every
  caller of `subscribe_frames` and `turn_state` was read. There is one gap: `run_routes.py`'s chat 404s (m1).
- [OK] L-096 (route order) — `POST …/messages/stream` (two segments after `messages`) does not collide with
  `…/messages/{seq}/regenerate|version|edit`.
- [OK] L-112 / L-099 — the newer-stack overlay above shows the transport path survives the versions CI will resolve.
- [OK] L-128 (ids as paths) — no id is joined to a path. Watched ids go only to `sessions.get`.
- [OK] L-139 (paged reader) — `test_the_session_read_pages_older_history` uses 120 rows, more than one page.
- [N/A] Every other lesson listed by the check (L-001…L-138 not named above) — its area was not touched (KB, parser,
  workflows, run graph, Hub, memory, apwt, release, web layout).
- [OK] Gates — the backend pytest and ruff, the web lint, typecheck and vitest, and the stale bundle are all green (table above).

## Findings

### Must fix (M)

- **M1 — Replaying unconsumed notifications on every watch publishes them to every tab watching the session**
  (`genesis/api/app.py` `_watch_catch_up`; `genesis/chat/manager.py` `replay_notifications`).
  - What: the code runs `on_watch` after each new watch, and `replay_notifications` then calls `ChatManager.publish` for
    every unconsumed row. That makes each replayed row a new session frame (new `seq`) fanned out to all watchers.
  - Problem: the reviewer probe opened tab A on a session with one unconsumed gate notification, then opened tab B.
    Tab A received `run.notification id=1` twice, at seq 1 and seq 2. Each reconnect of any tab adds another copy to
    every other tab. Both copies sit above the floor, so the 60-04 §5 rules make the client apply both. The brief says
    the old SSE did the same per connect, but it did not. The old `notifications_stream` yielded its replay only into
    its own response, and only live `notify_session` events reached other subscribers (`api/chat.py` lines 220–228).
    The contract does not say that a repeat of an `id` is expected.
  - Fix (smallest, deletes code): stop replaying through frames. Keep `reconcile` and `check_sla` in `on_watch`; their
    new rows are real live notifications for every watcher. Delete `replay_notifications`. Have 60-09 read the existing
    one reader, `GET /chat/sessions/{id}/notifications?unconsumed=true` (`api/chat.py` ~line 197), after each
    `watch_ack`. Record that in 60-04 §5 and 60-09.
  - Alternative: keep the replay, but write in 60-04 §3.3 that `run.notification` is idempotent by `id` (a repeat
    replaces the card, never adds one) and that the replay reaches every watcher. Then pin that with a two-tab hub test.
  - If skipped: 60-09 ships duplicate run cards in every other open tab each time a tab connects.

### Minor (m)

- **m1 — The three chat routes in `run_routes.py` still answer 404 without the code** (`genesis/api/run_routes.py:375-377`,
  `_require_session` for `GET /chat/sessions/{id}/outputs`, `…/outputs/{name}`, `…/outputs/{name}/download`).
  - What: these routes raise `HTTPException(404, …)`, so the body is `{detail}` only.
  - Problem: `GET /api/chat/sessions/nope/outputs` answers `{"detail": "chat session 'nope' not found"}` with no `code`,
    while the brief and the module docstring say "every chat-route 404". The 60-06 header asks for "the existing chat
    routes' 404 bodies".
  - Fix: make `_require_session` raise `genesis.api.chat.ChatSessionNotFound`; the app handler is already installed.
    Add one assert to an outputs test.

- **m2 — `uvicorn>=0.30` lets an install keep a uvicorn with no WebSocket write flow control** (`pyproject.toml`; the
  hub and route docstrings).
  - What: the dev venv and the fleet run uvicorn **0.51.0**. Its `websockets_sansio_impl` has no `pause_writing`, which
    is the 2.5 GB measurement. uvicorn **0.52.1** added write flow control to that implementation (#3048, see the
    [0.52.1 release PR](https://github.com/Kludex/uvicorn/pull/3056/changes)), and 0.58.0 has `pause_writing` /
    `resume_writing` (checked in the wheel). pip does not upgrade a dependency that is already satisfied, so an updated
    install keeps 0.51.
  - Problem: the docstrings state as a fact that "uvicorn's default WebSocket protocol applies no flow control". That is
    true only below 0.52.1, so the next reader will believe `find_transport` is the only bound.
  - Fix: raise the bound to `uvicorn>=0.52.1` (comment: write flow control in websockets-sansio). Word the docstrings as
    "below 0.52.1…". Keep `find_transport` as the second bound; see question 1.

- **m3 — The `end_turn` synthesis for an assistant row with no outcome is not in the contract** (`manager.py`
  `_wire_message`; 60-04 §1 and §4.3).
  - What: an assistant row with no `meta`, or with a `meta` that has no outcome, is sent as `{…stored, "outcome":
    "end_turn"}`. 60-06 §4 asks for this.
  - Problem: 60-04 §1 says that stored-row parts are "sent with exactly the keys they were stored with", and §4.3 lists
    only the `turn_status` mapping. The two sub-specs disagree, and the contract is the one home of every shape.
  - Fix: add one line to 60-04 §4.3: "an assistant row with no outcome reads `outcome: "end_turn"` (60-06); `_wire_message`
    is the one reader of a message row." Tell 60-08 that its `{message}` answers (version, edit) go through
    `_wire_message`. See question 3.

- **m4 — The old web chat now sees only the newest 100 rows of a session** (`GET /chat/sessions/{id}` default `limit`;
  `web/src/lib/api/chat.ts:112 getSession`).
  - What: the old client has no paging, and `ResolveTab` finds the seed by scanning `messages` for `resolve.seed`.
  - Problem: in a session with more than 100 rows, the old chat silently drops older history, and a Resolve session
    whose seed is older than 100 rows loses its seed line. That breaks umbrella §6 ("every commit keeps the old chat
    working") for long sessions. On the real stores the largest session has 26 rows (main) or 23 (demo-v1), so this is
    latent today.
  - Fix: either have the old `getSession` ask `?limit=500` until 60-09, or record it as an accepted build-window limit
    in 60-06's As built.

### Notes (n)

- **n1 — A snapshot above 16 MiB can never be watched.** The `watch_ack` is queued like any frame, so a session whose
  newest 100 rows exceed 16 MiB is closed 4408 on its own ack, and the client goes into a reconnect loop. The real
  maximum is 632 KB per 100 rows, so this is a backlog item for 60-09: page the ack smaller, or exempt the ack from the
  hard cap.
- **n2 — For 60-09: a gap between the stored reply and `turn.ended`.** Between `_store` and the runner's `done`, a
  snapshot shows the stored reply with `turn: null`, while `status` still says `running` with that `turn_id`. The
  `turn.ended` frame then arrives with `seq > floor`, so the client must apply a `turn.ended` for a turn its view no
  longer shows as partial.
- **n3 — `ChatManager._seqs` is never pruned on session delete.** It holds one int per session per process. This is
  harmless; drop the entry in `delete_session` if convenient.
- **n4 — No test asserts that a Resolve `resolve.proposal` reaches the socket.** Only `resolve.note` and
  `run.notification` are asserted. The reviewer's `log_cli` run of `test_resolve.py` shows the real proposals validate
  today. One assert in the hub test would catch a future shape drift, which would otherwise be logged and dropped.
- **n5 — The 60-06 As built section is still the placeholder.** It should record the allowed-origin set, the measured
  numbers, the test counts and the notes for 60-09.

## Answers to the brief's questions

1. **`find_transport` versus alternatives.**
   - Keep it. It is a private path, but it is pinned by a real-server test that CI runs against the newest resolution
     every pipeline. I ran that test on uvicorn 0.58 / starlette 1.11.2 and it passed. KiroCrew reads the transport the
     same private way (`src/kiro_crew/dashboard/websocket_hub.py` `_write_buffer_size`, `ws._req.transport`). It is
     also the only thing that frees a dead tab's buffer quickly (`abort`).
   - Do not force `ws="websockets"`. uvicorn 0.50 deprecated the legacy implementation.
   - `ws="wsproto"` has flow control but adds a dependency.
   - Instead, raise the uvicorn floor to 0.52.1 (m2). Then the sansio protocol's own flow control makes the hub queue
     grow, which the hub counts with no private path, and `find_transport` becomes the second bound. If a future uvicorn
     breaks the private path, CI's `assert sock.transport is not None` fails, and production still has the queue bound.
2. **Replaying notifications on every watch.** No, as built; see M1. The old SSE replayed per connection, not per
   session. Read the unconsumed list over HTTP after `watch_ack`, or make the frame idempotent by `id` in the contract.
3. **The `end_turn` synthesis versus 60-04 §1.** The synthesis is right: the 60-09 web reads `meta.outcome` only
   (60-05 "For 60-09"), so a default belongs on the server, in one place, and not in the client. It is a read-time
   mapping of the same kind as `turn_status → stopped`. The contract must say so (m3).

## Live acceptance

No fleet check is needed for 60-06. No UI uses the socket until 60-09. The real-server tests (raw upgrades, the
`websockets` client, a never-reading TCP tab) and the clean-install smoke cover what a fleet check would show at this
stage. 60-12 owns live acceptance.

One caution: the fleet's `genesis_bin` is this checkout's editable venv (`~/.genesis-fleet/config.json`), and main and
userb have been running since 2026-12-17. A restart before the release would load unreleased 60-05/60-06 code and run
m0034 on the real `~/.genesis/genesis.db`. Do not restart the fleet from this checkout until the release, or back up
first (L-125).

## Not checked

- The 2.5 GB / 30 s measurement on uvicorn 0.51 was not re-run. I confirmed only the mechanism: 0.51's sansio protocol
  has no `pause_writing`, and the real-tab test passes on 0.51 and on 0.58.
- The CI clean-install job itself has not run (local commits only). The smoke script was read; its run is the author's.
- The Vite dev proxy with `GENESIS_DEV_WEB_ORIGIN` in a real browser (the unit test covers the origin rule only).
- Behaviour under the fastapi 0.169 resolution: it needs `opentelemetry` at import, which the overlay did not have.
  A fresh install resolves its own dependencies, so the author's clean install covers this.

## Verdict: NEEDS_CHANGES

Fix M1: drop the per-watch frame replay and move the catch-up read to HTTP, or make `run.notification` idempotent by
`id` in 60-04 §3.3 and add a two-tab test. Fix m1–m3 in the same pass (m1 is one line plus an assert, m2 a bound and
two docstrings, m3 one contract line), and decide m4. Every gate is green, and the hub, the route and the snapshot are
otherwise solid and well tested.

---

# Round 2 — base 2d618e7b (genesis-review, 2026-12-27)

Commits reviewed: genesis `57d60c8c` (fixes) and `fdb91cc7` (web/static rebuild only), master, HEAD = `fdb91cc7`,
local only, tree clean. Diff read: `git diff 2d618e7b..HEAD -- . ':!web/static'` (11 files), plus the uncommitted
project-tracker edits to 60-04 (§3.2, §3.4, §4.3, §5 step 1) and 60-06 (As built placeholder). `genesis-ctx check
--since 2d618e7b --repo genesis` routes the same areas as round 1 (api, chat, runs-worker, web); no new rule applies.

## Gates (run by the reviewer at fdb91cc7)

| Gate | Result |
|---|---|
| App `.venv/bin/python -m pytest -q -p no:warnings -p no:cacheprovider` (full suite) | **3265 passed, 5 skipped** in 22 min 50 s (exit 0) |
| `tests/test_chat_ws.py test_chat_hub.py test_chat_api.py test_resolve.py` (venv uvicorn 0.51.0) | 113 passed |
| `tests/test_chat_ws.py` with **uvicorn 0.52.1** overlaid (`PYTHONPATH`, the new floor) | 48 passed, incl. the real never-reading tab closed 4408 and aborted |
| Mutation: the round-1 replay put back into the hub's `on_watch` from a `/tmp` pytest plugin (no repo file touched) | `test_the_apps_watch_catch_up_republishes_no_stored_notification` fails `assert 1 == 0`, as the author said |
| `ruff check genesis` + the three changed test files | All checks passed |
| Web `npm run lint` / `typecheck` / `npx vitest run` | 0 errors (20 old warnings) / clean / **138 files, 2095 passed** |
| Stale bundle: `npx vite build --outDir /tmp/…` then `diff -r … web/static` | identical |

Scratch files lived in `/tmp/60-06-r2/` and were deleted; `git status` is clean.

## Round 1 findings

- [OK] **M1** — `replay_notifications` is gone (`manager.py`, −11 lines; `grep` finds no caller left). `app.py`
  `_watch_catch_up` runs only `supervisor.reconcile` + `check_sla`, so a row they create is one live frame for every
  watcher, which is correct. The hub test
  `test_run_and_resolve_notifications_are_session_frames_and_a_new_tab_repeats_none` opens two tabs on a session with
  a stored row: neither gets a frame for it, and each live `run.notification`, `resolve.proposal`, `resolve.note`
  reaches both tabs once at seq 1, 2, 3. That hub test passes its own `on_watch`, so it alone would not catch the app
  re-adding the replay; `test_chat_ws.py`'s test drives the app's real `on_watch` and does (mutation above).
  60-04 §5 step 1 now tells 60-09 to read `GET …/notifications?unconsumed=true` after each `watch_ack` and to key a
  card by `id`. Keying by `id` also covers the overlap: a row created between `watch_ack` and the HTTP read, or by the
  watch's own reconcile, arrives both as a frame and in the list. See m5 for the shape of that read.
- [OK] **m1** — `run_routes.py:378` raises `ChatSessionNotFound`. `test_session_outputs_traversal_and_404` asserts the
  exact `{detail, code: "session_not_found"}` body on outputs, `outputs/{name}`, download, the session read,
  `export.md`, `reload` (POST) and `notifications`. The import `from .chat import ChatSessionNotFound` creates no
  cycle (the suite imports the app).
- [OK] **m2** — `pyproject.toml` declares `uvicorn>=0.52.1` with the reason; no other file pins uvicorn. The hub,
  `find_transport` and both test docstrings now say the transport count is the second bound and scope the 2.5 GB
  measurement to 0.51. The real-tab test passes on 0.51.0 and 0.52.1 (and on 0.58.0 in round 1).
- [OK] **m3** — 60-04 §4.3 records the `end_turn` read of an outcome-less assistant row, names `_wire_message` as the
  one reader, and points 60-08's `{message}` answers at it.
- [OK] **m4** — `chatApi.getSession` asks `?limit=500`; the new `phase60-contract.test.ts` case pins it to
  `contract.limits.snapshot_limit_max` (500), so the two cannot drift. A session over 500 rows still loses its oldest
  rows in the old chat; the real stores' maximum is 26, so that is an accepted build-window limit until 60-09.
- [OK] **n3** — `delete_session` pops `_seqs`. **n4** — covered by the two-tab test (`frames[1].proposal.gate_seq`).
- [Open, as agreed] **n1, n2** — to the As built "for 60-09". **n5** — the As built is still `_(in progress — see
  below)_` in the working tree; it must land before 60-06 counts as built (see n6, m5).

## New findings

### Minor (m)

- **m5 — The read 60-04 §5 now sends 60-09 to has no contract shape and skips the payload's one reader**
  (`genesis/api/chat.py:197-200` `list_notifications`; 60-04 §2 and §7).
  - What: the route returns `chat.notes.list(...)` rows as stored: `{id, session_id, run_id, kind, dedup_key,
    payload, created_at, consumed_at}`, with no `type` and the payload exactly as stored. The deleted replay was the
    place that read a payload through `wire.RunNotificationPayload`, which turns a pre-60-04 `context_refs: []` into
    `{}`. 60-04 §2's route table does not list this route, and `chatWireApi` has no method for it (60-04 §7 "one method
    per route"). Only the old `chatApi.notifications` types it, as `RunNotification`, a frame type with `type`.
  - Problem: 60-09 is told to merge these rows with `run.notification` frames by `id`, but the two shapes differ
    (`sla`, `type`, the extra row keys), and an old row can still carry `context_refs: []` where the 60-04 type says
    a dict. This is the shape gap my round-1 fix suggestion created; I did not check the route's body then. Nothing
    regresses today: the old web read the same raw rows through the SSE replay. I could not count old `[]` rows: the
    review shell cannot open `~/.genesis/genesis.db`.
  - Fix (smallest): in `list_notifications`, read each row's payload through `wire.RunNotificationPayload` (the one
    reader, L-109), and add the route with its row shape to 60-04 §2 and a `chatWireApi.notifications` method in
    60-09. If 60-06 does not change the route, write exactly this in its As built "for 60-09" so 60-09 does it.

### Notes (n)

- **n6 — The dev venv still runs uvicorn 0.51.0, below the new floor.** `pip check` is clean only because the
  editable install's metadata predates the bound. The fleet runs this venv (round 1 caution). The release
  (60-13) must reinstall (`scripts/install-packages.sh`), check `uvicorn.__version__ >= 0.52.1` on main and userb, and
  record it. Until then the local gates run on 0.51, which the real-tab test also covers.
- **n7 — Stale "replay" wording.** 60-06's header (lines 12-13: "stored notification payloads replay through
  `RunNotificationPayload`") and 60-04's As built "For 60-06" (line 335) still describe the deleted replay. Reword the
  60-06 header (or add "superseded by review M1"); 60-04's As built is history and can stay.

## Not checked (round 2)

- The real stores' count of old `context_refs: []` rows (the DB could not be opened from this shell).
- The CI clean-install job, which would resolve uvicorn ≥ 0.52.1 on a fresh venv (local commits only).
- No live check; as in round 1, nothing uses the socket until 60-09 and 60-12 owns live acceptance.

## Verdict: SHIP

M1 and m1–m4 are fixed and proven: the full suite, ruff, the web gates and the stale bundle are green at `fdb91cc7`,
and the M1 regression test fails when the replay is put back. Before 60-06 counts as built, its As built must record
m5 (or fix it, about three lines plus the 60-04 §2 row), n1, n2, n6 and the n7 rewording. None of these changes the
code reviewed here.
