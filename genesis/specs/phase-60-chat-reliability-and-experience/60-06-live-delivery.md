# 60-06 — Live delivery: the chat WebSocket, the snapshot with the partial reply, and Resolve's first turn

> **Status:** SPEC-DRAFTED 2026-12-26. Repo: genesis (`genesis/chat/hub.py` new, `genesis/api/chat_ws.py` new,
> `genesis/api/chat.py`, `genesis/chat/manager.py`, `genesis/chat/resolve.py`, `pyproject.toml`). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-05 (S4). Implements 60-04 §3
> and the snapshot half of §2.1.
> **Read first: 60-04's As built "For 60-06".** The snapshot is `wire.SessionSnapshot` (with `session.pinned` and
> `session.actions`); `test_the_changed_routes_keep_their_current_behaviour` changes with it. The hub counts watched
> sessions (`WatchFrame` parses any number; over `MAX_WATCHED` → socket `error too_many_watched`) and answers the
> §3.2 socket error codes (`bad_frame`, `unknown_frame`, `session_not_found`, added to 60-04 §3.2 on 2026-12-27):
> extend `wire.py`'s value set, `contract.json` (`GENESIS_WRITE_CONTRACT_FIXTURES=1`) and the web types with them in
> this sub-spec. `run.notification` and Resolve frames are session frames with `seq`; stored notification payloads
> replay through `RunNotificationPayload`. The existing chat routes' 404 bodies gain `code: "session_not_found"`
> beside `detail` (additive).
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

_(genesis-dev: base commit, the allowed-origin set as built, measured hold and backpressure numbers, test counts,
review verdict, notes for 60-09.)_

## Context manifest

```toml
areas    = ["chat", "api", "security"]
adrs     = ["ADR-026", "ADR-028", "ADR-031", "ADR-090"]
lessons  = ["L-018", "L-088", "L-097", "L-098", "L-109", "L-118"]
code     = ["genesis/genesis/chat/hub.py", "genesis/genesis/api/chat_ws.py", "genesis/genesis/api/chat.py", "genesis/genesis/chat/manager.py", "genesis/genesis/chat/resolve.py", "genesis/genesis/chat/wire.py", "genesis/pyproject.toml", "genesis/web/vite.config.ts", "genesis/web/src/types/chat.ts"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-01-findings.md"]
upstream = ["60-04", "60-05"]
```
