<!-- context/state/current.md — the current-state snapshot (47-05 §4). OVERWRITTEN every phase by genesis-docs:
     current values only, no history, no CI ids. History lives in progress/ and archive/. Keep ≤ 6.4K tokens. -->

# Genesis — current state

## Shipped versions (Phase 60: genesis v0.87.0, 2026-12-29)

| Repo | Tag | Branch |
|---|---|---|
| `playwright-appian` | v0.4.1 — `apwt` (npm proj 13864), vendored in genesis `testexec/vendor/` (0.4.0 tagged, unpublished) | main |
| `genesis` | v0.87.0 — app + `packages/` genesis-core (`CORE_MAJOR=1`), kiro-agent-sdk, parser (`KB_FORMAT_VERSION=1`), all 0.87.0; also carries 58-17 (planned as v0.86.2, never tagged) | master |
| `genesis-workflows` | v0.30.0 — action-capture 0.10.0, test-design-analysis/story-verification 0.3.0, skill genesis-test-authoring 0.11.0; pins `genesis.git@v0.86.0` | master |
| `genesis-hub-site` | untagged (ADR-092): read-only JS site; 58-13 Phase-58 redesign BUILT (SHIP), local, ZIP not uploaded (D28) | main |

kiro-cli: only **2.37.1** verified; 3.x unverified (`specs/backlog/kiro-cli-3x-reverify.md`, which now also re-probes
sub-agents). Python deps added in v0.87.0: `uvicorn>=0.52.1` (WebSocket write flow control), `websockets>=15.0.1`; web
deps pinned: `@tanstack/react-virtual` 3.15.4, `highlight.js` 11.12.0, `diff` 9.0.0.

## Databases, Dev MCP, tests

genesis.db (WAL) m0001–m0034, `current_version` = **34** (m0034 `chat_turns`: chat turns, segments, queue, reply
versions, session titles/pins/turn limit); memory.db `mm0001` (v1); embedder in `<state>/models/bge-small-en-v1.5/`.
Appian **Dev MCP + bundled SAIL CLI 26.9.35** (appian-dev-toolkit bundle, server 0.1.0+ea1f4b90; main, userb and demo-v1
share it through links). Tests at the release: genesis app pytest **3533** + 5 skipped; web vitest **2240** (149 files);
genesis-core 174 · kiro-agent-sdk 454 · parser all +1 skipped; genesis-workflows pytest 762, `validate_library` 19,
`validate_skills` 5; playwright-appian 1537 (105 files); agent-system 478.

## What works today

**Phase 60 (chat, ADR-100/101):** a chat turn is a server task no viewer can cancel (reload, page switch, closed tab);
live output over one Origin/Host-checked WebSocket `GET /api/chat/ws` for the Chat page, the stage chats and Resolve,
with a snapshot (partial reply included) on every reconnect. Limits: 600 s silence, 720 s tool stall, 60 s after a
failed compaction, a 4 h backstop (5 min–24 h) in Settings → General → Kiro (`/config/chat`) or per chat; every limit
hit is a stored card with Continue; a restart mid-turn leaves an interrupted card with Resume. Stop → Force stop at 5 s;
an unconfirmed stop or limit kills and reloads the engine. Tool lines name the file, document or Appian object;
thinking with a live tail; file chips + diffs (server hunks over 400,000 characters); sub-agents as a card + side panel
(one projected target per chat, no per-sub-agent credits); quote, copy, queue; edit, regenerate (versions), rewind and
fork on the Chat page only; search, pins, auto-titles; chat notices in the bell, a rail dot and toasts.
`GENESIS_CHAT_TURN_TIMEOUT` is no longer read.
**Phase 57 (test flow model, ADR-095/096):** per-app screens/states/transitions; route-planned bound cases in isolated
instances (broken prerequisite → Blocked); regression packs; Flow map + capture review. **Phase 58 (UI revamp,
ADR-097/098):** the rail + context panel, Light/Dark/System + seven colour themes, shared page parts, Home composer, a
"needs you" strip, run metrics on Runs, the instance banner, the render-derived Run Detail tab (58-17 fixes a finished
run's Flow tab), the temporary QA-on-Dev-host override (ADR-099).
**Baseline:** all Phase 51–56 (see the ADR digest). `genesis serve` → `/api` + SPA on :8760.

## Fleet + the QA-on-Dev-host override

main (:8760), userb (:8761) and **demo-v1 (:8762**, state `~/.genesis-fleet/instances/demo-v1/state`); all three
v0.87.0 / DB v34, collaboration on, one shared editable dev venv (uvicorn 0.58.0, websockets 15.0.1). The old `demo`
instance is gone (its folder remains, unregistered). main and userb: 19 workflows at v0.30.0 content (lock refs of the
three Phase-57 workflows read `local`). `gsm` = `<repos>/genesis-fleet/bin/gsm` (genesis-fleet `cca1cea` on
origin/master; remote default branch `main` lacks it). `genesis env qa-on-dev-host on|off|status` (ADR-099, CLI only,
default off): **on for demo-v1 only** (main off, userb off).

## Known open items

- **Phase 60 (L-111):** **m-1, a known issue (D18), fix planned for v0.87.x:** while Genesis kills a frozen kiro-cli
  (up to ~8 s after the 10 s cancel grace) another tab or a reload shows the chat idle and a send there gets
  `409 turn_running` (`specs/backlog/phase-60-follow-ups.md` §2). **Not run:** Safari / WebKit (the user's choice); the
  "too large to compare" chip (`too_large`) on a real turn (tests only, not reachable); a VoiceOver pass of the
  60-14 unconfirmed-stop wording (A14's VoiceOver pass by the user was on the 60-12 build). **Open until the user
  confirms:** one live turn per surface (Chat page, a stage chat, Resolve) on each fleet instance after the deploy; the
  transport, origin guard, migration and version were checked by the release agent.
- **Hub site (ADR-092):** 58-13 built (SHIP), not uploaded to Appian (D28); **port pending: genesis `54b187fc..v0.87.0`**
  (the chat rebuild and 58-17).
- **Phase 57/58 live acceptance partly open:** A15 rows 2–7 (57-12 part 7) did not run; the full **Sync per application
  (D39) did not run**; nobody has opened 58-16's Run Detail tabs, the instance banner or the three redesigned pages in a
  real browser on the fleet.
- Phase 51/53/54/55/56 acceptance still open (each progress doc). Agent isolation = Phase 52 (ADR-083). Backlog:
  `specs/backlog/phase-5{0,1,3,4,5,6,7,8}-follow-ups.md`, `phase-60-follow-ups.md`.

Active phase: none in build — Phase 60 SHIPPED (genesis v0.87.0), live acceptance partly open; Phase 59 (test-suite
speed) proposed.
