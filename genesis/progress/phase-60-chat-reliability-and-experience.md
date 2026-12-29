# Phase 60 — Chat that never loses a turn, with KiroCrew's chat functions in Genesis's own look (progress)

> **Status:** 🚢 SHIPPED 2026-12-29 in genesis **v0.87.0** (tag at `169808af`; CI master #7993996 and tag #7994358
> green, all six jobs). Migration m0034 (DB v34). ADR-100 (amends ADR-028) and ADR-101 (amends ADR-031, ADR-086)
> Accepted. Spec set: `specs/phase-60-chat-reliability-and-experience.md` + `60-01..60-14`; decisions D1–D18 in
> `60-01-findings.md` §7. **Live acceptance partly open (L-111)**, and one known issue (m-1) ships (D18). Current
> state is `context/state/current.md`.

## 1. Why and what shipped

The user saw chat answers stop mid-work on every chat surface. 60-01 §2 found the cause: Genesis cancelled every chat
turn at a 300 s wall-clock ceiling while the agent worked, the failure was never shown, a closed SSE stream cancelled the
turn, and a page change lost the live reply (six heavy stage-chat turns ended at 299.995–300.008 s). The user also asked
for KiroCrew's chat functions in a look that is Genesis's own (D1).

- **Turns that are never lost (ADR-100).** A chat turn is a server task (`genesis/chat/turns.py` `TurnRunner`) that no
  viewer can cancel. Progress checks end a turn only when nothing moves: 600 s with no frame (D13), 720 s with no update
  from a running tool, 60 s after a failed compaction. A 4 h backstop (5 min–24 h) is set in Settings → General → Kiro or
  per chat. Every end is stored before it is announced; a limit hit is a card with Continue; a restart mid-turn leaves an
  interrupted card with Resume. Stop → Force stop at 5 s; an unconfirmed stop or limit kills and reloads the engine
  (D17 (1)). The server keeps the queue.
- **One checked socket.** Live output for the Chat page, the stage chats and Resolve goes over `GET /api/chat/ws`
  (Origin/Host checked before accept), with a per-session `seq`, a snapshot that holds the partial reply, a hold behind
  the snapshot, re-reads on every loss and backpressure (needs `uvicorn>=0.52.1`, `websockets` declared). The SSE send
  and notification streams are gone; Run Detail keeps SSE.
- **KiroCrew's functions, Genesis's look.** Tool lines that name the file, document or Appian object; thinking with a
  live tail; file chips and diffs (server `difflib` hunks for large stage documents); sub-agents as a card and side
  panel (ADR-101: one projected target per chat, narrower trust, no per-sub-agent credits, D14); quote, copy, queue;
  edit, regenerate with versions, rewind and fork on the Chat page only (D8–D10); search, pins, auto-titles; chat
  notices in the bell, a rail dot and toasts; a virtualized transcript with follow, jump pill and minimap; motion with
  CSS `linear()` springs, off under reduced motion. Built from the user-approved mockup (60-03 rev 1, D6).
- **Not built:** the live plan checklist (D4 item 4, D15: kiro-cli 2.37.1's v3 engine has no `todo_list` tool, 60-08
  §2a FAIL; backlog §1).
- **Also in v0.87.0:** 58-17 (a finished run's Flow tab can be reached again; planned as v0.86.2, never tagged) and the
  readiness-probe test fix (`4138c7f7`, `0f60ded1`, test code only; closes `phase-58-follow-ups.md` §5's hang).

## 2. Sub-phase build log (genesis master, all local until the release push)

| Sub | Content | Commits | Review |
|---|---|---|---|
| 60-01 | Findings, research, decisions D1–D18 | — | — |
| 60-02 | Probes on kiro-cli 2.37.1: silence (max 124 s), MCP tools silent, cancel 18 ms, sub-agents PASS, `session/fork` + `session/load` PASS, no plan frames; 19 fixture pairs | `9dd7d634`..`49f34d3e` (base `892cccb4`) | SHIP round 2 |
| 60-03 | The chat mockup `dev-mockups/d-chat.html` (project-tracker); rev 1 approved by the user 2026-12-27 | — | the user |
| 60-04 | The wire contract (`chat/wire.py`), typed stubs, web types, golden fixtures | `e0a98d60`, `ff90e02d`, `6dc29729` | SHIP round 3 |
| 60-05 | Turn engine, limits, ends, segments, restart recovery, queue, Continue, `/config/chat`, m0034 | `b812b68c`, `5e49682b`, `e7172ad8`, `d22671c7` | SHIP round 3 |
| 60-06 | The socket hub and route, the snapshot, Origin/Host check, backpressure, `uvicorn>=0.52.1` | `61aeb333`, `2d618e7b`, `57d60c8c`, `fdb91cc7` | SHIP round 2 |
| 60-07 | Sub-agents in chat, fail closed | `d0d8f3f9`, `64706c97` | SHIP round 2 |
| 60-08 | Actions backend: tool titles, payloads, file copies + diffs, reruns, titles, pins, search, `@`, chat notices; `todo_list` probe FAIL | `1cd7e70e`, `7f726c8f`, `e6923f6d` | SHIP round 3 |
| 60-09 | Web socket client + transcript engine; the SSE paths removed | `22aa31c7`, `080a99a3`, `65b53e52`, `661c5feb` | SHIP round 2 |
| 60-10 | Web message rendering (`render/`), `ToolLine.segment`, highlight.js + diff | `8519ac29`..`a887aa3d` (8 commits) | SHIP round 2, confirmed round 3 |
| 60-11 | Web composer and actions (`compose/`), session list, notices, the limit setting, `?source=` | `5016df06`, `4dcb16b3`, `b8a6854a`, `605f8ddb`, `f613051e` | SHIP round 2, confirmed round 3 |
| 60-12 | Review + live acceptance on a separate acceptance instance (D16) | — | **NEEDS_CHANGES**: B1 follow after send, B2 Force stop unreachable, B3 CI red (#7983397), B4 large diffs; m1, m2, n1–n3 |
| 60-14 | Fix pass (D17): B1–B4, m1, m2, n1–n3 | `cbdb5848`, `0c58c775` | re-review **SHIP**; candidate CI #7992883 green; m-1, n-1..n-3 open |
| 60-13 | Release v0.87.0, deploy, this write-back | `fe62d878`, `169808af` | — |

Live acceptance (60-12, then the 60-14 re-review) ran on fresh acceptance instances (`:8770`, `:8771`) built from the
candidate in their own non-editable venvs on online-backup copies of demo-v1's, userb's and then main's state, and were
torn down after each verdict. Passed with real turns: a 352 s Feature Breakdown stage turn with 89 tool calls (A1),
reload / page switch / tab close mid-turn (A2), restart mid-turn → Resume (A3), the 5-minute limit card (A4),
sub-agents including a 12 min 45 s child with 235 tool calls not cut (A8/A8a), reruns through the engine (A10a), search,
pins and toasts (A11), Resolve incl. the Genesis-authored first turn (A12, 60-14), widths (A13), reduced motion and
VoiceOver by the user (A14), Chrome and Firefox (A15), the look against the mockup by the user (A16), two instances
(A17); after 60-14, Stop and Force stop on a SIGSTOPped kiro-cli, the large-document diff from server hunks, and every
minor. A deviation: demo-v1 had already been restarted from the dev venv on 2026-12-28 and ran m0034 on its real store
before the release, so m0034 was recorded on the userb copy (60-12 §2.0).

## 3. Release and deploy (60-13 As run)

- **v0.87.0:** the seven version files `0.86.1 → 0.87.0` (`fe62d878`), `web/static` rebuilt alone (`169808af`, 86
  files, L-089, L-030). No commit after the candidate head `0c58c775` but those two, so candidate CI #7992883 stood
  (L-112). Master pushed `6ab0b51c..169808af` (48 commits), pipeline **#7993996** green; tag `v0.87.0` pipeline
  **#7994358** green (all six jobs, verified job by job). `release/v0.87.0-candidate` deleted after the tag.
- **Dependencies:** `uvicorn>=0.52.1`, `websockets>=15.0.1`; web `@tanstack/react-virtual` 3.15.4, `highlight.js`
  11.12.0, `diff` 9.0.0 pinned exactly. genesis-workflows, playwright-appian and genesis-hub-site not released (D12);
  no pin moved (L-057 checked).
- **Deploy (2026-12-29):** fleet main (:8760), userb (:8761), demo-v1 (:8762), no run active (L-061). The operator
  waived the store backups ("no backups are needed, just restart all 3"), so m0034 ran on main's and userb's real
  stores without a pre-image (v33 → v34; demo-v1 already v34). `gsm stop --all` → `scripts/install-packages.sh
  --editable --dev` (uvicorn 0.58.0, websockets 15.0.1) → `gsm start --all`; no `gsm provision`. `/openapi.json` 0.87.0
  on all three; the socket accepts only each instance's own origin (101) and refuses a foreign or another instance's
  origin (403).
- **Release notes** (plain words, 60-13 As run): name the known issue m-1 and the rows not run (below).

## 4. Credits (metered, ADR-032)

| Where | Credits |
|---|---:|
| 60-02 probes | 39.71 |
| 60-08 `todo_list` + fork probe | 0.25 |
| 60-12 live acceptance (estimate approved: 60–120) | ≈ 263 (A1 took three tries: 49.4 + 12.8 not counted + 70.1; A8a(5) 72.9; A4 27.8; the rest mostly Haiku) |
| 60-14 re-review live checks | ≈ 0.8 |
| **Total measured** | **≈ 304** (development and review sessions themselves are not included) |

60-12 spent more than twice the approved estimate, mostly on the long Sonnet/Opus stage turns A1 and A8a(5) need; it was
reported to the user at the time.

## 5. ADRs, lessons, code map

- **ADRs filed** with `genesis-ctx add adr`, each reconciled with what was built: **ADR-100** (amends ADR-028): the
  silence check is 600 s (D13), not 90 s; no "ended without a result" check (60-02 §1.3); an unconfirmed stop or limit
  drops the engine (D17 (1)); `uvicorn>=0.52.1` for the socket's flow control (60-06); the per-session limit and
  `/config/chat`; m-1 named under Consequences. **ADR-101** (amends ADR-031, ADR-086): one target per chat, the withheld
  tools, the ask-mode refusal, a child's frames count as progress of its parent call (60-07 decision 1), no
  per-sub-agent credits (D14). 60-07 was built, so ADR-101 was filed. `amended_by` set on ADR-028, ADR-031 and ADR-086,
  and their one-liners refreshed (the chat WebSocket under `/api`; sub-agents no wider; projected sub-agent targets).
- **Lessons filed:** **L-141** (probe the server's real write flow control and pin the version that has it; 60-06),
  **L-142** (a v3 `cancelled` answer does not stop a running MCP call, and a frozen kiro-cli never answers: treat an
  unconfirmed cancel as a dead engine; 60-02 §1.5, 60-12 B2, 60-14), **L-143** (a real-browser probe guards a
  behaviour only while every later change re-runs it; 60-12 B1, 60-10 M1, 60-14), **L-144** (`Textarea` for multi-line
  edits; a popover from a Radix menu item opens after the focus restore; 60-11).
- **Merged into existing lessons** (a Phase 60 sentence each, fingerprints refreshed): L-083 (real-shaped passthrough
  fixtures, re-record with the producer, the shared fake server; 60-04, 60-09, 60-10), L-093 (compute the end once at
  the store; make the stored pointer safe before the first await; 60-05, 60-08), L-094 (every session path of a
  multi-agent projection, the shared fan-out replay, the whole exchange range, recovery in the startup hook; 60-05..08),
  L-109 (one reader = the model's own validator; 60-04), L-110 (a mutation check whose swapped values coincide; 60-14),
  L-113 (activation per session; `session/fork` drops the agent; engine ids per session; 60-02, 60-08), L-114 (split a
  sub-agent's frames by `agentSubtaskId` and count them as the parent call's progress; 60-02, 60-07), L-116 (compare
  rules by coverage in a fake; 60-07), L-117 (mint a probe marker per run; size a limit from real data; 60-08, 60-12
  B4), L-122 (every value set in the parity check; 60-04), L-131 (the `DOCKER_CONFIG` keychain isolation; the
  readiness-probe review M1), L-135 (wait by deadline, not loop turns; 60-12 B3, 60-14), L-139 (filter by source in SQL;
  60-11 M2). Areas widened: L-083, L-122, L-135, L-139 now also tag `chat`.
- **Dropped candidates** (specific, fixed and pinned by a test): 60-05 (c) a recovery must know the kind of turn it
  recovers (the command-row test); 60-09 (b) a frame that asks for a re-read is kept for the replay (the replay test);
  60-10 (b) streaming spans break `getByText` (the `textOf` helper in `src/test/chat-live.ts`).
- **Code map:** a Phase 60 block in `bible/03` (`chat/wire.py`, `turns.py`, `hub.py`, `api/chat_ws.py`,
  `tool_titles.py`, `files.py`, `reruns.py`, `notices.py`, `subagents.py`, `config/chat_settings.py`, m0034, the SDK
  additions, web `features/chat/live|render|compose/`, the probes, what was removed) and a `tags/codemap.toml` entry.
  The `chat` area now also covers `api/chat_ws.py`, `api/chat.py`, `config/chat_settings.py`, the chat wire types and
  client, the chat-notice files, `ChatTurnSettings.tsx` and the chat fixtures.

## 6. Checks made in this write-back

- **VoiceOver (asked to check both reports):** both are right; they cover different builds. 60-12 A14 records
  VoiceOver **passed by the user** on the 60-12 candidate (no speech per chunk, the finished reply and the end card each
  said once). 60-14 then changed the unconfirmed-stop wording, and its re-review lists "a VoiceOver pass of the **new
  unconfirmed wording**" as not checked (the live-region text was read from the DOM, not heard); the release notes repeat
  that narrower item. No report was changed; the state and README say both.
- **Fleet:** `context/state/current.md` said "demo is gone" (Phase 58); `gsm status` shows **demo-v1 on :8762**
  (healthy, v0.87.0), beside main and userb. The old `demo` folder remains on disk, unregistered. Corrected in the state
  and the architecture docs. Also found: demo-v1's `environments.json` has **`allow_qa_on_dev_host: true`** (ADR-099),
  while ADR-099's record and the old state said "on no instance". The state now says "on for demo-v1 only"; the ADR text
  is left as the record of its filing.

## 7. Open / not run (L-111)

- **Known issue m-1 (D18), fix planned for v0.87.x:** while Genesis kills a frozen kiro-cli (up to ~8 s after the 10 s
  grace) another tab or a reload shows the chat idle and a send there gets `409 turn_running`
  (`specs/backlog/phase-60-follow-ups.md` §2).
- **Not run:** Safari / WebKit (the user's choice); the "too large to compare" chip (`too_large`) on a real turn (tests
  only; no real chat turn can produce one); the `model_unavailable` → Settings variant on Resolve (unit-tested); a
  VoiceOver pass of the 60-14 unconfirmed-stop wording; the B3 delay-injection proof re-run (the green Linux CI is the
  evidence).
- **Open until the user confirms:** one live turn per surface (Chat page, a stage chat, Resolve) on each fleet instance
  after the deploy. The release agent checked the transport, the origin guard, the migration and the version; the
  per-surface UX was accepted on the acceptance instance in the 60-14 re-review.
- **Hub site port pending:** genesis `54b187fc..v0.87.0` (the Hub site's sync log baseline); 58-13 is still not
  uploaded to Appian (D28).
- Backlog: `specs/backlog/phase-60-follow-ups.md` §1–§10 (plan checklist, m-1, nits, Kiro's history after a kill,
  `read_file` truncation, the `/live` flakes moved from Phase 58, the reports-port reuse, the HTTP `Host` check, the
  60-02 harness, optional review nits and the docstring/web leftovers found in the architecture review);
  `kiro-cli-3x-reverify.md` §2 item 2a (re-probe sub-agents on a kiro-cli upgrade).

## 8. Architecture docs

Updated in `genesis/docs/architecture/` (the only copy; committed locally in the genesis repo, `b58bf7a4`, not pushed;
it ships with the next release): **chat-and-skills.md** rewritten for the turn engine, the socket hub and route, the
snapshot, limits and ends, recovery, the queue, sub-agents and the chat actions (`GENESIS_CHAT_TURN_TIMEOUT` replaced by
`/config/chat` and the per-session limit); **web-app.md** for the socket client, `live/`, `render/` (incl.
`ToolLine.segment`), `compose/`, the session-list marks, chat notices with `GET /notifications?source=`, and 58-17;
**api.md** the socket and every changed, new and removed chat route; **configuration-and-secrets.md** `/config/chat` and
the fleet; **observability-and-credits.md** chat credits on `turn.ended`, none per sub-agent; **kiro-agent-sdk.md** the
Phase 60 SDK additions; **data-and-migrations.md** m0034; **memory.md** (hidden and copied rows not distilled),
**custom-agents.md** (the custom agent's sub-agent target), **runs-and-workers.md** (the chat recovery after the orphan
sweep); the numbered **03, 04, 05, 06, 07, 08, 09, 10, 11**, the glossary and the README. **Describes / Last reviewed**
moved to v0.87.0 / 2026-12-29 on every document. Done by four `genesis-dev` sub-agents (chat-and-skills; web-app;
api + four modules; the numbered docs) plus a header sweep, each grounded in the code at `169808af`. No module document
is "planned".
