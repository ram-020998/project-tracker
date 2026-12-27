# 60-06 — Live delivery: the chat WebSocket, the snapshot with the partial reply, and Resolve's first turn

> **Status:** BUILT 2026-12-27 (genesis `61aeb333`, `2d618e7b`, `57d60c8c`, `fdb91cc7`, local; base `d22671c7`;
> review SHIP at round 2). SPEC-DRAFTED 2026-12-26. Repo: genesis (`genesis/chat/hub.py` new, `genesis/api/chat_ws.py` new,
> `genesis/api/chat.py`, `genesis/chat/manager.py`, `genesis/chat/resolve.py`, `pyproject.toml`). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-05 (S4). Implements 60-04 §3
> and the snapshot half of §2.1.
> **Read first: 60-04's As built "For 60-06".** The snapshot is `wire.SessionSnapshot` (with `session.pinned` and
> `session.actions`); `test_the_changed_routes_keep_their_current_behaviour` changes with it. The hub counts watched
> sessions (`WatchFrame` parses any number; over `MAX_WATCHED` → socket `error too_many_watched`) and answers the
> §3.2 socket error codes (`bad_frame`, `unknown_frame`, `session_not_found`, added to 60-04 §3.2 on 2026-12-27):
> extend `wire.py`'s value set, `contract.json` (`GENESIS_WRITE_CONTRACT_FIXTURES=1`) and the web types with them in
> this sub-spec. `run.notification` and Resolve frames are session frames with `seq`; stored notification payloads
> are not replayed as frames (superseded by review M1: the client reads them over HTTP after `watch_ack`, 60-04 §5).
> The existing chat routes' 404 bodies gain `code: "session_not_found"` beside `detail` (additive).
> **Read first: 60-05's As built "For 60-06".** Subscribe with `ChatManager.subscribe_frames(session_id)` (frames
> already in `wire.dump` form with `seq`); build `turn.partial` from `ChatManager.turn_state(session_id)`
> (`wire.TurnState`, `partial.seq` = the last frame's seq); the snapshot's `gen` / `seq` are the manager's `gen` and
> `ChatSession.seq`. When a runner's `done` fires with no `turn.ended` (a failed store, 60-05 decision 8), push a fresh
> snapshot to that session's watchers. `POST …/messages` becomes the 202 receipt by calling `start_turn` (it already
> starts the turn at the POST) and its SSE body moves to the `…/messages/stream` adapter (§5).

## 1. Dependency (D3 (7))

Declare `websockets` directly in `pyproject.toml` with a lower bound matching the version in the dev venv, and the
comment style of the `sse-starlette` entry; check that a clean install (`scripts/install-packages.sh`) serves the
socket (the CI clean-install job, L-098: pip cannot see a missing transitive import).

## 2. The hub (`genesis/chat/hub.py`)

- One `ChatHub` in the app process. It subscribes to every `TurnRunner`'s fan-out (60-05 §1) and to the
  session-level publishers (notices, status, permission, Resolve proposals/notes, `run.notification`, `queue.changed`,
  `session.changed`), and routes each frame to the sockets watching its session.
- Mints `gen` at process start (60-04 §1).
- **Hold behind the snapshot (D3 (3)):** when a socket starts watching a session, the hub registers it first, holds
  that session's frames for that socket in order, builds the snapshot (the same function as `GET
  /chat/sessions/{id}`, one reader, L-109), sends `watch_ack`, then releases the held frames. Held frames per socket
  are capped (one per KiB of the 16 MiB hard cap, as KiroCrew `B/ws_snapshot_hold.py`); over the cap → close 4408.
- **Status frame:** every 5 s, one `status` per socket for its watched sessions (`running`, `turn_id`, `stop_state`).
- **Backpressure:** 60-04 §3.4 (4 MiB / 5 s, 16 MiB, close 4408). A slow socket never slows a turn: the runner
  publishes into a bounded per-socket queue and never awaits a socket write.

## 3. The route (`genesis/api/chat_ws.py`)

- `GET /api/chat/ws` (Starlette `WebSocket`), mounted with the `/api` router (ADR-028).
- **Origin and Host check before `accept()`** (60-04 §3.1, D3 (6)): compare `Origin` with the exact allowed set built
  from the bound host and port; `Host` must be a loopback name or IP with the bound port. For web development only,
  the Vite dev server's origin is added when `GENESIS_DEV_WEB_ORIGIN` is set (e.g. `http://localhost:5173`; never set
  by `gsm`; documented in the web README), and `web/vite.config.ts`'s `/api` proxy gains `ws: true` (its
  `changeOrigin` rewrites `Host` but not `Origin`). Refuse with 403 and log one line with the refused origin. No
  other auth (ADR-026).
- Client frames: `watch`, `ping` (60-04 §3.2); not JSON or failing the model → `error {code: "bad_frame"}`; an unknown
  `type` → `error {code: "unknown_frame"}`; > 64 KiB → close 1009. Watching an unknown session → `error {code:
  "session_not_found", session_id}`; the other watched sessions are still served.
- Cleanup on disconnect is shielded and never touches a turn (L-118; D3 (1)).

## 4. The snapshot (`GET /chat/sessions/{id}`, 60-04 §2.1, §4.2)

- Adds `gen`, `seq`, `turn` (with `partial` from the running `TurnRunner`, built under the runner's lock so `partial`
  and `seq` agree), `queue`, `has_older`, `session.actions` (60-04 §2.2), and paging (`limit`, `before`).
- Old rows: `meta.turn_status = "cancelled"` reads as `outcome: "stopped"`; rows with no `meta` read as `end_turn`.

## 5. Moving the SSE paths

- **`POST …/messages`**: becomes the 202 JSON receipt (60-04 §2.1). For the build window, a thin SSE adapter route
  `POST …/messages/stream` replays the turn's frames from the hub for the old web client (so every commit keeps the
  old chat working, umbrella §6); 60-09 deletes it and its caller in one commit.
- **Resolve's first turn** (`start_genesis_turn`, `manager.py:1168`; `useResolveStream`): its frames are ordinary
  session frames on the hub (`turn.started kind: "genesis"`); `GET …/notifications/stream` stays for the old client
  until 60-09 removes both. `run.notification` frames move to the hub too.
- Nothing else that uses SSE changes (Run Detail `/live`, runs events; ADR-090).

## 6. Tests and gates

- **Security (negative and positive corpus, L-088):** a foreign `Origin` (`http://evil.example`), `null`, a missing
  `Origin`, a non-loopback `Host`, a right origin with the wrong port: all refused before accept; the app's own
  origins accepted. Run it through a real server (uvicorn in-process) as well as the test client.
- **Hold:** frames published during snapshot building arrive after `watch_ack`, none lost, none duplicated (seq
  check), with a deliberately slow snapshot.
- **Turn independence:** close the socket mid-turn; the turn runs to its end; a new socket's snapshot holds the
  stored reply.
- **Backpressure:** a socket that never reads is closed 4408 within the window; the turn's timing is unaffected.
- **Cancellation:** socket cleanup under a cancelled task group (L-118).
- **The adapter:** the old web chat's tests still pass against `…/messages/stream`.
- Gates: chat-area gates.

## As built

**BUILT 2026-12-27, review SHIP at round 2** (`reviews/60-06-review.md`). No live acceptance here: nothing in the web
uses the socket until 60-09, and 60-12 owns live acceptance (L-111).

- **Base:** genesis `d22671c7` (master, v0.86.1 + 60-02/60-04/60-05, local).
- **Commits (genesis master, local, not pushed):** `61aeb333` (all source and tests); `2d618e7b` (`web/static` rebuild
  only); `57d60c8c` (review round 1: M1, m1–m4, n3, n4); `fdb91cc7` (`web/static` rebuild only). A fresh build after
  `fdb91cc7` left `web/static` clean (the reviewer's `diff -r` too).
- **Changed:**
  - `genesis/chat/hub.py` (new) `ChatHub`: one feed per watched session (`ChatManager.subscribe_frames`, which now
    registers at call time and returns a `FrameSubscription` with `close()`); hold behind the snapshot; release only
    frames with `seq > snapshot.seq`, and drop any later live frame at or below a watch's floor (the feed can lag a loop
    turn behind a synchronous snapshot); hold cap `HELD_MAX_FRAMES` = 16 MiB / 1024, held bytes count toward 16 MiB;
    status every 5 s (1 s tick); backpressure over queue + held + the transport's write buffer; after a hub-chosen close,
    5 s to drain, then `transport.abort()`; socket errors; 1009 / 1011 / 1012 / 4408; a fresh `watch_ack` when a runner
    ends with no `turn.ended`; `serve`'s cleanup under `anyio.CancelScope(shield=True)`, never touching a turn.
  - `genesis/api/chat_ws.py` (new): `refusal(scope)` (Origin + Host before accept, port from the scope's bound
    `server`), `dev_origin`, `allowed_origins`, `allowed_hosts`, `find_transport` (the asyncio transport behind
    Starlette's ASGI send: the owner of uvicorn's protocol `send`), `register_chat_ws`. Refusal = 403
    (`send_denial_response`) + one WARNING line naming the reason, Origin and Host.
  - `genesis/chat/manager.py`: the session seq moved to the manager (`_seqs`, `session_seq`, `publish`;
    `ChatSession.seq` is a property, `ChatSession.publish` delegates) because the live `ChatSession` is dropped and
    rebuilt on idle reap or a mode change; `snapshot()` (the one reader of the session read and `watch_ack`, built with
    no await so `seq`, `turn.partial` and the rows agree); `_wire_message` (the one reader of a message row: `meta` via
    `wire.read_meta`, an outcome-less assistant row reads `end_turn`, an unreadable part is dropped and logged);
    `turn_state()` is None once the runner's end is stored; `notify_session` also publishes `run.notification`,
    `resolve.proposal` and `resolve.note` as session frames (not a Genesis turn's legacy events); `delete_session` drops
    the seq; `start_genesis_turn`'s docstring (its frames are the runner's own).
  - `genesis/chat/store.py`: `ChatMessageStore.page(session_id, limit, before)` (one query of `limit + 1`, L-139).
  - `genesis/chat/mode_profile.py`: `SESSION_ACTIONS`, `session_actions(mode)` (all six only in read_only/copilot).
  - `genesis/chat/wire.py`: `SocketErrorCode` + `bad_frame`, `unknown_frame`, `session_not_found`;
    `SocketErrorFrame.session_id` (set exactly for `session_not_found`, validated); `CLOSE_CODES.internal_error` 1011.
  - `genesis/api/chat.py`: `GET /chat/sessions/{id}` → `SessionSnapshot` (`limit` 1–500 default 100, `before` ≥ 1;
    async); `POST …/messages` → 202 `TurnReceipt` via `start_turn` (`empty_message`, `prompt_too_long`,
    `turn_running`); `POST …/messages/stream` = the old SSE adapter; `ChatSessionNotFound` + `install_chat_errors`
    (every chat-route 404 is `{detail, code}`); `_message_dict` removed. `genesis/api/run_routes.py`: the outputs
    routes' 404 too. `genesis/api/app.py`: the hub, its `on_watch` (`supervisor.reconcile(sid)` + `check_sla()`),
    startup `chat_hub.start()`, shutdown 1012 before `chat.aclose_all()`.
  - `pyproject.toml`: `websockets>=15.0.1` (declared, D3 (7)); `uvicorn>=0.52.1` (review m2: write flow control in its
    default WebSocket protocol). `.gitlab-ci.yml` clean-install step 3b runs `scripts/probes/chat_ws_smoke.py` (new);
    its `changes:` list adds `chat_ws.py` and `hub.py`.
  - Web: `vite.config.ts` `ws: true`; `web/README.md` (new: `GENESIS_DEV_WEB_ORIGIN`); `lib/api/chat.ts` old
    `sendMessage` → `…/messages/stream`, old `getSession` → `?limit=500`; `types/chat.ts` (`SocketErrorCode`,
    `SocketErrorFrame.session_id`, `CHAT_FRAME_KEYS.error`, `CHAT_SOCKET_CLOSE.internal_error`); fixtures
    `frames/error.json`, `frames/error__session_not_found.json` (new), `contract.json` regenerated, the Phase 53
    `session-steered` / `session-stopped` regenerated (now the snapshot); MSW handlers of the old chat's tests moved to
    `…/messages/stream`.
  - **Contract changes made in 60-04 first:** §3.2 a binary frame is `bad_frame`; §3.4 1011 `internal_error` when a
    snapshot cannot be built, the send buffer counts the transport, a tab that has not read the close in 5 s is aborted
    (may see 1006); §4.3 the `end_turn` read and `_wire_message` as the one row reader; §5 step 1 the unconsumed
    notifications are read over HTTP after `watch_ack`, a card keyed by `id`.
- **The allowed sets as built (port = the bound one):** Origin exactly `http://127.0.0.1:<port>`,
  `http://localhost:<port>`, `http://[::1]:<port>` (case-insensitive; the bare name only on port 80), plus
  `GENESIS_DEV_WEB_ORIGIN` when it is a loopback `http(s)://host:port` (anything else ignored with a warning). Host
  exactly `127.0.0.1:<port>`, `localhost:<port>`, `[::1]:<port>`. Refused: a missing, `null` or repeated Origin, another
  scheme/port/name/path, a missing or repeated Host, a non-loopback or other-port Host (also on a `0.0.0.0` bind).
- **Measured** (real uvicorn in process, a raw TCP tab that never reads, 64 KiB frames, `/tmp/g606/measure_bp.py`):
  on uvicorn 0.51 with only the hub queue counted, 2.5 GB went out in 30 s with the queue never above 65 KB and no
  close (the protocol has no write flow control below 0.52.1). With the transport counted: the hard cap closed 4408 at
  16.8 MB unsent after 17.5 MB published (0.07 s); the soft window closed 4408 5.16 s after publishing stopped at
  4.4 MB unsent; the worst single publish was 0.39 ms. Hold: no wall-clock measure (the hold is exercised with a
  deliberately slow snapshot under a fake clock; frames 6–8 held, released after the ack, 9–10 live behind them).
- **Tests:** new `tests/test_chat_hub.py` (19: the error corpus and 1009; slow-snapshot hold with a seq check; the
  feed-lag floor; the hold cap; 1011 on a failed snapshot; a never-reading socket 4408 while the turn completes; a
  growing transport buffer → 4408 + abort; the 4 MiB / 5 s window with a shrink restart; status; the no-`turn.ended`
  resync; two tabs get each notification/proposal/note frame once and no stored row; Resolve's genesis turn as session
  frames; the seq survives a dropped live object; cleanup under a cancelled anyio task group; 1012) and
  `tests/test_chat_ws.py` (48: the bypass corpus (16) and positive corpus (5) against `refusal`, the app through the
  test client (403 + one log line) and a real uvicorn (raw upgrades: 403 / 400 vs 101); the Vite origin only with the
  variable; a turn outliving its socket and a new socket's snapshot holding the stored reply; paging over 120 rows;
  old rows and actions per mode; the app's watch catch-up republishes nothing; the `websockets` client; a real tab
  that never reads closed 4408 and aborted). Changed: `test_chat_wire.py` (`test_the_changed_routes_keep_their_current_behaviour`
  now pins the snapshot and the 404 code), `test_chat_api.py`, `test_phase53_api_contract.py`, `test_chat_turn_routes.py`,
  `test_chat_custom_agent.py`; web `phase53-contract.test.ts`, `phase60-contract.test.ts` (+1: `?limit=500`).
  Mutations that each fail a test: no shield; no release floor; no hold; no live-delivery floor; no shrink restart; no
  transport count; no Origin check (17 fail); the M1 replay put back. Fake clocks for every timing test (L-135).
  **Gates at `57d60c8c`:** app pytest **3265 passed, 5 skipped** (23 min; the reviewer: the same at `fdb91cc7`);
  `ruff check genesis` clean; web lint 0 errors (20 old warnings), typecheck clean, vitest 138 files / **2095 passed**.
- **Clean install (L-098):** `scripts/install-packages.sh --python <new venv> --no-model` resolved websockets 17.4,
  uvicorn 0.58.0, starlette 1.11.2, fastapi 0.169.0; `genesis db upgrade` (v34) and `genesis serve` on a spare port;
  the smoke passed on 127.0.0.1 and localhost (hello; foreign Origin 403). Negative control: with websockets
  uninstalled the server does not start (`langgraph_sdk` imports it), so the smoke fails. The venv was deleted.
- **Real store (L-125):** an online backup of `~/.genesis/genesis.db` (source read-only): the snapshot built for all 46
  sessions (170 messages, every mode) with no warning; the copy was deleted. The store holds 0 `chat_notifications` rows.
- **Review:** round 1 NEEDS_CHANGES (M1 the per-watch notification replay reached every other tab; m1 outputs 404s;
  m2 uvicorn floor; m3 `end_turn` not in the contract; m4 the old chat saw only 100 rows; n1–n5). Round 2 **SHIP**
  (m5, n6, n7 recorded below; n7 done in this file's header).
- **Decisions / deviations:** no ADR deviation.
  1. The transport's write buffer counts toward backpressure through a private path (`find_transport`), pinned by a
     real-server test; KiroCrew reads it the same way. It is the second bound behind uvicorn ≥ 0.52.1's flow control
     and the only thing that frees a dead tab quickly (`abort`).
  2. Unconsumed notifications are not replayed as frames (review M1); a watch only reconciles and checks the SLA.
  3. The session seq lives on the manager, not on `ChatSession` (a rebuilt live object would restart at 0).
  4. A snapshot that cannot be built closes 1011 (added to 60-04 §3.4); a binary client frame is `bad_frame`.
  5. The old web's `getSession` asks `?limit=500`; a session over 500 rows loses its oldest rows in the old chat until
     60-09 (real maximum today: 26 rows).
- **Lesson candidates:** (a) Probe the server's real flow control before designing backpressure on a queue: uvicorn's
  default WebSocket protocol below 0.52.1 never pauses a send, so a per-socket queue stayed at 65 KB while 2.5 GB piled
  up in the transport; count the transport and test with a real tab that never reads (L-117 / L-126 corollary).
  (b) A "replay on connect" moved from a per-connection stream to a shared fan-out replays to every other watcher:
  replay into the connection or read it over HTTP (M1; L-094 corollary). (c) A version floor must name the version
  that has the behaviour you rely on: pip keeps an installed version that satisfies a looser bound (m2).
- **Code-map changes:** `genesis/chat/hub.py` (new: `ChatHub`); `genesis/api/chat_ws.py` (new: the socket route, the
  Origin/Host check, `find_transport`); `genesis/chat/manager.py` (`publish`, `session_seq`, `snapshot`,
  `_wire_message`, `FrameSubscription`); `genesis/chat/store.py` (`ChatMessageStore.page`); `genesis/chat/mode_profile.py`
  (`session_actions`); `genesis/api/chat.py` (`ChatSessionNotFound`, `install_chat_errors`, `…/messages/stream`);
  `scripts/probes/chat_ws_smoke.py` (new); `web/README.md` (new); `tests/test_chat_hub.py`, `tests/test_chat_ws.py`.

### For 60-07 / 60-08

- Publish every new frame with `ChatManager.publish(session_id, FrameCls, …)` (or `ChatSession.publish`); never set a
  seq yourself. A frame the model refuses is logged and not sent.
- 60-08: build every `{message}` answer (version, edit) through `manager._wire_message`; gate the rerun routes with
  `mode_profile.session_actions` (the same list the session read sends); a pin change publishes `session.changed`.

### For 60-09 (web transport)

- Use `chatWireApi.snapshot` / `socketUrl`; after each `watch_ack`, read `GET …/notifications?unconsumed=true` and key
  a card by its `id` (a row the watch's own reconcile creates arrives both as a frame and in the list).
- **m5:** that route returns stored rows (`{id, session_id, run_id, kind, dedup_key, payload, created_at,
  consumed_at}`, no `type`, the payload as stored, an old `context_refs: []` possible). Read each payload through
  `wire.RunNotificationPayload` in `list_notifications`, add the route and its row shape to 60-04 §2 and a
  `chatWireApi.notifications` method, in the same commit.
- **n1:** a session whose newest 100 rows exceed 16 MiB is closed 4408 on its own `watch_ack` (a reconnect loop); real
  maximum 632 KB, so page the ack smaller or exempt it from the cap when it matters.
- **n2:** between the reply's store and the runner's end, a snapshot shows the stored reply with `turn: null` while
  `status` still says running; the later `turn.ended` (seq > floor) must be applied to a turn the view no longer shows
  as partial.
- A 4408 tab that never read the close is aborted after 5 s and sees 1006: treat 1006 like 4408 (reconnect, re-read).
- Delete `POST …/messages/stream`, `legacy_events`, `TurnRunner._legacy`, the notification SSE and their web callers,
  and revert `getSession`'s `?limit=500`, in one commit.

### For 60-13 (release) / genesis-docs

- **n6:** the dev venv (and so the fleet) runs uvicorn 0.51.0, below the new floor; the release must reinstall
  (`scripts/install-packages.sh`) and check `uvicorn.__version__ >= 0.52.1` on main and userb. Do not restart the
  fleet from this checkout before the release without a backup (it would run m0034 on the real store, L-125).
- New dependency `websockets` (already in the umbrella's release plan) and the uvicorn floor go in the changelog.

## Context manifest

```toml
areas    = ["chat", "api", "security"]
adrs     = ["ADR-026", "ADR-028", "ADR-031", "ADR-090"]
lessons  = ["L-018", "L-088", "L-097", "L-098", "L-109", "L-118"]
code     = ["genesis/genesis/chat/hub.py", "genesis/genesis/api/chat_ws.py", "genesis/genesis/api/chat.py", "genesis/genesis/chat/manager.py", "genesis/genesis/chat/resolve.py", "genesis/genesis/chat/wire.py", "genesis/pyproject.toml", "genesis/web/vite.config.ts", "genesis/web/src/types/chat.ts"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-01-findings.md"]
upstream = ["60-04", "60-05"]
```
