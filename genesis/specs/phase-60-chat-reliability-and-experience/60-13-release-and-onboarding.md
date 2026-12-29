# 60-13 — Release and onboarding

> **Status:** SPEC-DRAFTED 2026-12-26; **ready 2026-12-29**: 60-14 re-review SHIP, CI #7992883 green at `0c58c775`;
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

_(genesis-release, then genesis-docs.)_

## Context manifest

```toml
areas    = ["release-ci", "distribution", "db", "chat"]
adrs     = ["ADR-028", "ADR-031", "ADR-046", "ADR-080", "ADR-086"]
lessons  = ["L-030", "L-056", "L-057", "L-061", "L-089", "L-098", "L-100", "L-111", "L-112", "L-125"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience.md", "tracker:specs/phase-60-chat-reliability-and-experience/adr-drafts.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-12-review-and-acceptance.md"]
upstream = ["60-12"]
```
