# 60-13 — Release and onboarding

> **Status:** **DONE 2026-12-29** — released genesis v0.87.0 (As run below), write-back done (genesis-docs, §3:
> `progress/phase-60-chat-reliability-and-experience.md`). SPEC-DRAFTED 2026-12-26; **ready 2026-12-29**: 60-14 re-review SHIP, CI #7992883 green at `0c58c775`;
> release with m-1 open as a known issue (D18). Repos: genesis, project-tracker. Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Run by **genesis-release** (asks before every tag and push), then
> **genesis-docs** for the write-back. Starts after 60-12 = SHIP with its live acceptance done, or an explicit user
> decision to release first (then said plainly in the release notes, README row and state, L-111). One release (D12).

## 1. Release

1. **Version:** the next genesis minor after v0.86.1 (v0.87.0 unless Phase 59 released first; check the latest tag).
   App + `packages/` genesis-core, kiro-agent-sdk, parser at one shared version (ADR-080); `CORE_MAJOR` stays 1.
2. **Migration m0034** (DB v34): run on online-backup copies of main's, userb's and demo-v1's stores first (L-125);
   record before/after `current_version` and row counts of `chat_sessions` / `chat_messages`.
3. **Dependencies:** `websockets` declared in `pyproject.toml` (D3 (7)); **`uvicorn>=0.52.1`** (60-06: 0.51 has no
   write flow control, so a tab that stops reading piled up 2.5 GB in 30 s); `@tanstack/react-virtual`, `highlight.js`,
   `diff` pinned exactly in `web/package.json` (D7); the lockfile committed. Both go in the changelog.
3a. **Reinstall before the fleet restarts (60-06 n6):** the dev venv and the fleet run uvicorn 0.51.0. Run
   `scripts/install-packages.sh` and check `uvicorn.__version__ >= 0.52.1` on main and userb (and demo-v1 if kept).
   Never restart a fleet instance from this checkout before the release without an online backup of its store first:
   the restart runs m0034 on the real store (L-125).
4. `npm run build`, commit `web/static/` separately; `git show --stat <sha> -- web/static` after the build settled
   (L-089); the release commit holds every changed file (L-056) and touches `web/**` (L-030).
5. **One CI run of the candidate before the release commit** (L-112): **done** — `release/v0.87.0-candidate` at the
   60-14 head `0c58c775`, pipeline **#7992883**, all six jobs green (60-14 review). If any commit lands after
   `0c58c775` before the release commit (the version bump and `web/static` aside), run CI on the candidate again. Then
   tag, push on the user's go-ahead; CI green (packages, genesis, frontend, clean-install). Delete
   `release/v0.87.0-candidate` after the tag (asked first).
6. genesis-workflows, playwright-appian and genesis-hub-site are not released (D12); no pin moves (L-057 checked:
   nothing pins the genesis app for chat). The release also carries the readiness-probe test fix (genesis `4138c7f7`,
   `0f60ded1`; test code only).
7. Never read CI variables through the API (L-100).
8. **Release notes** (plain words): chat turns are no longer cut at 5 minutes; a turn keeps running when you reload,
   switch pages or close the tab, and you see it where you left it; a 4-hour backstop you can change in Settings →
   General → Kiro or per chat, with a card and Continue when it is reached; Genesis restarts leave a Resume card; tool
   calls show what they touched; thinking, file changes and diffs; sub-agents (if 60-07 shipped); quote, copy,
   queue, Force stop; edit, regenerate, rewind and fork on the Chat page (not in stage chats or Resolve, by design);
   search, pins and auto-titles; chat notifications; `GENESIS_CHAT_TURN_TIMEOUT` is no longer read. Name every 60-12
   row not run (L-111). **Known issue (D18):** if Kiro freezes and does not confirm a Stop, Genesis restarts it, which
   takes up to about 8 seconds; during that time another tab or a reload shows the chat as idle and a send there is
   refused with "a turn is already in progress"; wait a few seconds and send again (fix planned for v0.87.x,
   `specs/backlog/phase-60-follow-ups.md` §2). **Not run:** Safari (the user's choice); A7's "too large to compare"
   chip on a real turn (covered by tests only).

## 2. Deploy

Never restart an instance while a run or a chat turn is active (L-061). `gsm provision`, `gsm restart --all` (main,
userb, demo-v1 if still in the fleet); open one chat per surface on each instance and watch one turn end; check the
socket connects from each instance's own origin only.

## 3. Docs write-back (genesis-docs)

- File **ADR-100** (amends ADR-028) and, only if 60-07 was built, **ADR-101** (amends ADR-031, ADR-086) from
  `adr-drafts.md` with `genesis-ctx add adr`; amendment links on the amended ADRs. If 60-07 was deferred, record that
  ADR-101 was dropped.
- Lessons from the As builts. Code map: `chat/turns.py`, `chat/hub.py`, `api/chat_ws.py`, `chat/wire.py`,
  `chat/tool_titles.py`, `chat/files.py`, `chat/reruns.py`, `chat/subagents.py` (if built), m0034, the web
  `features/chat/live/` and `render/` folders.
- `progress/phase-60-chat-reliability-and-experience.md`; `specs/backlog/phase-60-follow-ups.md` (deferred items,
  D4 item 4 if 60-08 §2a failed, any rerun action 60-02 could not support, and **`read_file` truncation**: on kiro-cli
  2.37.1 `read_file` cuts a document at 30,000 characters ("truncated to fit the available context"; a 347 KB file,
  60-02 §1.2), so a stage chat may not see the whole of a large document; investigate paging with `offset`/`limit` or
  steering).
- **State correction from the Q&A:** `context/state/current.md` says "demo is gone", but `demo-v1` (:8762,
  `~/.genesis-fleet/instances/demo-v1/state`) was running on 2026-12-26 (60-01 §2); fix the fleet line.
- **Sub-agents in chat (60-07 As built):** the 60-02 spike harness's `Case.product` does not send the new target batch;
  re-probing sub-agents on a kiro-cli upgrade needs it updated (add to `specs/backlog/kiro-cli-3x-reverify.md`).
- **Architecture docs (60-09):** the genesis `docs/architecture` chat pages still describe the SSE send stream and the
  notification stream, both deleted in 60-09 (`22aa31c7`); rewrite them for the socket (60-04 §3, ADR-100). Also
  (60-10): `docs/architecture/modules/web-app.md` and `chat-and-skills.md` still describe the pre-60-10 message
  pieces; add `features/chat/render/` and `ToolLine.segment`. Also (60-11): `web-app.md`, `chat-and-skills.md` and
  `api.md` do not describe `features/chat/compose/`, the session-list marks or `GET /notifications?source=`.
- **Backlog (60-12 review "Observations outside this phase"):** (1) a `genesis serve` started right after a graceful
  stop failed twice on its reports port ("[Errno 48] Address already in use"): the ADR-085 reports server does not
  reuse its address; (2) the HTTP API answers any `Host` (`http://127.0.0.1.nip.io:8770` loaded the SPA; only the
  socket checks `Host`): a DNS-rebinding hardening item for the ADR-026 posture, not a Phase 60 change.
- **Backlog (60-09, 60-11):** `tests/test_run_liveness.py`'s `/live` reconnect tests
  (`test_live_reconnect_that_missed_nothing_gets_no_resync` and a sibling) fail under load and pass alone; add a
  follow-up to make them load-independent (fake clock or an event wait instead of wall-clock timing, L-135).
- **Architecture docs (60-05 review n5):** `docs/architecture/modules/configuration-and-secrets.md:811` and
  `chat-and-skills.md:218`, `:985` (genesis repo) still name `GENESIS_CHAT_TURN_TIMEOUT`; replace them with the
  `/config/chat` setting (`<state>/chat.json`, 60-05 decision 1) and the per-session limit.
- **Close a backlog item fixed during the phase:** `specs/backlog/phase-58-follow-ups.md` line 48 (and the 51-17
  review line 33): `tests/test_config.py::test_server_readiness_probe` no longer hangs on the macOS keychain (genesis
  `4138c7f7`, `0f60ded1`, local; review SHIP at round 2,
  `specs/backlog/reviews/58fu-readiness-probe-keychain-hang-review.md`). It ships with this release. Lesson candidate
  from its review (M1): an empty `DOCKER_CONFIG` folder does not stop Docker's keychain helper, because with no
  `config.json` Docker detects `docker-credential-osxkeychain` on `PATH`; isolation needs a `config.json` with a
  non-empty `auths` and no `credsStore` / `credHelpers` (extends L-131).
- `context/state/current.md`, changelog, README row (SHIPPED, with any open acceptance said plainly), tracker §6;
  `genesis-ctx lint` green.

## As run

### Release half (genesis-release, 2026-12-29)

**Version.** Latest tag before release was `v0.86.1`; Phase 59 did not release, so the next minor is **v0.87.0** (matches
§1.1). App + the three `packages/` at one shared version (ADR-080). `CORE_MAJOR` stays **1**
(`packages/genesis-core/genesis_core/types.py`); parser `KB_FORMAT_VERSION` stays **1**.

**Version locations bumped** `0.86.1 → 0.87.0` (all 7; `tests/test_version_sync.py` 6 passed):
`pyproject.toml`, `packages/genesis-core/pyproject.toml`, `packages/kiro-agent-sdk/pyproject.toml`,
`packages/genesis-appian-parser/pyproject.toml`, the parser `__version__`
(`packages/genesis-appian-parser/genesis_appian_parser/__init__.py`), `create_app` (`genesis/api/app.py`
`FastAPI(version=…)`), and `web/src/version.ts` `GENESIS_VERSION`.

**Release commits (genesis master), on the 60-14 head `0c58c775`:**
- `fe62d878` — the 7 version files only (source bump). Holds every changed non-bundle file (L-056); touches `web/**`
  via `web/src/version.ts` (L-030).
- `169808af` — `web/static` rebuilt (`npm run build`), 86 files, committed separately (L-089). A fresh rebuild after
  the commit left `git status --short --untracked-files=all` empty (deterministic); `git show --stat 169808af --
  web/static` confirmed only bundle files.

No commit landed after `0c58c775` other than the version bump and `web/static`. The readiness-probe test fix
(`4138c7f7`, `0f60ded1`; test code only, §1.6) was already an ancestor of `0c58c775`, so no fresh candidate CI was
needed (§1.5). The candidate branch `release/v0.87.0-candidate` (head `0c58c775`) ran CI **#7992883**, all six jobs
green (verified via `glab`).

**Push + CI (never read CI variables, L-100):**
- **Master** pushed `6ab0b51c..169808af` (fast-forward, 48 commits). Pipeline **#7993996** (ref `master`, sha
  `169808af`) — **success**, all six jobs (`genesis`, `genesis-core`, `kiro-agent-sdk`, `genesis-appian-parser`,
  `frontend`, `clean-install`), ~45 min (13:29→14:14 UTC).
- **Tag** `v0.87.0` (annotated) created at `169808af` and pushed. Pipeline **#7994358** (ref `v0.87.0`, tag:true, sha
  `169808af`) — **success**, all six jobs (`genesis`, `genesis-core`, `kiro-agent-sdk`, `genesis-appian-parser`,
  `frontend`, `clean-install`), ~47 min (14:17→15:04 UTC), verified job-by-job via `glab`.

**Dependencies & migration (in the shipped tree):** `uvicorn>=0.52.1` (60-06 review m2: 0.51 has no WebSocket write
flow control) and `websockets>=15.0.1` (D3 (7); was only transitive) in `pyproject.toml`;
`@tanstack/react-virtual 3.15.4`, `highlight.js 11.12.0`, `diff 9.0.0` pinned exactly in `web/package.json` (D7), the
lockfile committed. Migration **m0034** (`genesis/db/migrations/m0034_chat_turns.py`) takes the DB to **v34** (chat
turn status/stop reason, reply segments, quotes, reply versions, session titles + pins, the queue, the per-session
limit).

**Not released (D12):** genesis-workflows, playwright-appian, genesis-hub-site are untouched. No pin moved (L-057
checked: nothing pins the genesis app for chat; genesis-workflows keeps its existing genesis pin).

### Release notes (plain words — §1.8)

- Chat turns are no longer cut off at 5 minutes.
- A turn keeps running when you reload the page, switch pages or close the tab; you see it where you left it when you
  come back.
- There is a 4-hour backstop you can change in Settings → General → Kiro, or per chat from the chat's ⋯ menu; when it
  is reached the turn stops with a card and a Continue button.
- If Genesis itself restarts mid-turn, the chat shows a Resume card.
- Tool calls now show what they touched (the file, document or Appian object by name), with thinking, file changes and
  diffs; a stage chat's document edits show a before/after diff.
- Chat agents can run Kiro sub-agents (60-07 shipped), shown as a card with a side panel (input, thinking, output, tool
  calls); there is no separate per-sub-agent credit figure (D14).
- Quote a reply, copy as Markdown or rich text, queue messages while a turn runs, and Force stop a stuck turn.
- Edit, regenerate (with versions), rewind and fork are on the Chat page only — not in the stage chats or Resolve, by
  design (D8, D9, D10 (2)).
- Session search, rename with auto-titles, and pins (Chat page).
- A notification when a turn finishes or fails in a chat you are not watching.
- `GENESIS_CHAT_TURN_TIMEOUT` is no longer read; the limit lives in Settings and per chat.

**Known issue (D18, m-1 — fix planned for v0.87.x, `specs/backlog/phase-60-follow-ups.md` §2):** if Kiro freezes and
does not confirm a Stop, Genesis restarts it, which takes up to about 8 seconds. During that window another tab or a
reload shows the chat as idle, and a send there is refused with "a turn is already in progress". Wait a few seconds and
send again.

**Not run / covered only by tests (L-111):** Safari / WebKit (the user's choice); the "too large to compare" chip
(`too_large`) and the B4 5 MB / 2 s diff cut on a real turn (not reachable from a real chat — tests only); the
`model_unavailable` → Settings → Kiro variant on Resolve (unit-tested only); a VoiceOver pass of the new unconfirmed
wording (the live-region text was read from the DOM, not heard); the B3 delay-injection timing proof was not re-run
(the green Linux CI run is the evidence). See `reviews/60-14-review.md` "Not checked".

### Deploy (§2, §1.3a) — done 2026-12-29 (genesis-release)

Fleet: **main** (:8760), **userb** (:8761), **demo-v1** (:8762) — all healthy, 0 workflow runs active before the
restart (L-061 checked on each). The fleet runs from the shared editable dev venv.

- **Backups: WAIVED by the operator** (2026-12-29: "no backups are needed, just restart all 3"). m0034 ran on the real
  main and userb stores without a pre-image; both were at v33 → v34 (demo-v1 already v34). Pre-deploy DB versions:
  main v33 (pending m0034), userb v33 (pending m0034), demo-v1 v34 (no pending).
- **Reinstall (required for the chat WebSocket):** `gsm stop --all` (ports 8760/8761/8762 confirmed free) →
  `scripts/install-packages.sh --editable --dev` into the shared venv → `gsm start --all`. No `gsm provision` (the
  workflow library is unchanged, D12 — avoids the lock-ref reset). Venv after: **uvicorn 0.58.0** (≥ 0.52.1 ✓),
  **websockets 15.0.1** ✓. The memory model was already present (0 fetched, 0 re-embedded; Phase 60 adds no state
  asset).
- **Versions live:** `/openapi.json` `info.version` = **0.87.0** on all three.
- **m0034 (DB v34):** `db status` = schema version **34**, pending (none) on main, userb and demo-v1. main and userb
  migrated v33 → v34 on restart; demo-v1 was already v34. memory.db stays v1 on all three.
- **Row counts (main / userb):** `chat_sessions` 46 / 0, `chat_messages` 170 / 0; the new `chat_turns` 0 / 0 and
  `chat_queue` 0 / 0. All nine `chat_*` tables present (`chat_sessions`, `chat_messages`, `chat_message_versions`,
  `chat_turn_segments`, `chat_turns`, `chat_queue`, `chat_notifications`, `chat_permissions`, `chat_run_links`).
- **Socket origin guard (live, `GET /api/chat/ws`):** verified per instance — each accepts only its own loopback
  origin (`http://127.0.0.1:<own port>` → handshake 101) and refuses a foreign origin and another instance's origin
  (HTTP **403**). main: `http://evil.example` → 403, own → 101; userb/:8761 and demo-v1/:8762: own → 101, `:8760` → 403.
- **Fleet final:** `gsm status` all ● healthy on v0.87.0 (main pid 9575, userb 9591, demo-v1 9595).

**Not done by the release agent — handed to the operator (needs your Kiro sign-in + a browser, L-111):** opening one
chat per surface (Chat page, a stage chat, Resolve) on each instance and watching one turn end in the browser. The
transport (socket upgrade + origin guard), the migration and the running version are verified above; the per-surface
live-turn UX was accepted on the fresh acceptance instance in the 60-14 re-review (SHIP). Do a quick browser pass on
the fleet when convenient.

### Remaining gated steps (genesis-release)
1. Tag pipeline **#7994358** confirmed green (all six jobs) — done.
2. `origin/release/v0.87.0-candidate` deleted after the tag (`git push origin --delete`, confirmed gone) — done.
3. Deploy — done (above); the per-surface browser turn check is the operator's.

_(genesis-docs does the §3 write-back next.)_

## Context manifest

```toml
areas    = ["release-ci", "distribution", "db", "chat"]
adrs     = ["ADR-028", "ADR-031", "ADR-046", "ADR-080", "ADR-086"]
lessons  = ["L-030", "L-056", "L-057", "L-061", "L-089", "L-098", "L-100", "L-111", "L-112", "L-125"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience.md", "tracker:specs/phase-60-chat-reliability-and-experience/adr-drafts.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-12-review-and-acceptance.md"]
upstream = ["60-12"]
```
