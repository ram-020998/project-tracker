# Phase 60 — Chat that never loses a turn, with KiroCrew's chat functions in Genesis's own look

> **Status:** 🚢 **SHIPPED 2026-12-29 in genesis v0.87.0** (tag pipeline #7994358 green; m0034, DB v34; ADR-100 and
> ADR-101 Accepted; write-back done, `progress/phase-60-chat-reliability-and-experience.md`). **Live acceptance partly
> open (L-111):** known issue m-1 (D18, fix v0.87.x); Safari not run; the `too_large` chip tests only; the post-deploy
> per-surface turn on the fleet open until the user confirms it. SPEC-DRAFTED 2026-12-26 (genesis-spec); **60-02 and
> 60-03 BUILT 2026-12-27**, their As builts folded into
> the later sub-specs. Decisions D1–D18
> (`phase-60-chat-reliability-and-experience/60-01-findings.md` §7). Sub-specs:
> `phase-60-chat-reliability-and-experience/60-01..60-13`. ADR drafts: `phase-60-chat-reliability-and-experience/adr-drafts.md`
> (ADR-100, ADR-101).
> **60-03 mockup approved:** revision 1 of `dev-mockups/d-chat.html`, approved by the user 2026-12-27 (D6 gate met;
> 60-09..60-11 may start once their backend sub-specs are in).
> Repo: **genesis** only (backend, kiro-agent-sdk, web) plus the mockup in project-tracker `dev-mockups/`. One release at
> the end (D12). Base: genesis `v0.86.1` + its local commits at build start (record the base in 60-02's As built).

## 1. Why this phase exists

The user sees chat answers stop mid-work on every chat surface and has to ask "what happened?". The data shows why
(60-01 §2): Genesis cancels every chat turn after 300 s of wall-clock time, even while the agent is working, and the
web never shows that a turn failed. All six cut turns found were heavy stage-chat turns (33–95 tool calls) that ended
at 299.995–300.008 s with Kiro's `stopReason: "cancelled"`. Around that, the live reply is lost when the page
unmounts, a closed tab cancels the turn, and tool phases render blank.

The user also wants the chat to do what KiroCrew's chat does (tool lines with file names, thinking with a live tail,
quotes, sub-agent panels, plans, the motion), in a look that is Genesis's own (D1).

## 2. Goal

1. **No turn is cut while the agent works** (D2): progress checks plus a 4 h backstop; every limit hit is a stored,
   visible card with Continue.
2. **No reply is lost** (D3): a turn is a server task no viewer can cancel; live output over one origin-checked
   WebSocket; every loss path re-reads the session, partial reply included; persisted as it streams; an app restart
   mid-turn leaves an interrupted card with Resume.
3. **KiroCrew's chat functions** on the Chat page, the stage chats and Resolve (D4, D8–D10), sub-agents included if
   the probe passes (D5).
4. **Genesis's own look**, settled in an approved mockup before the web build (D6).

## 3. Decisions (locked with the user, 2026-12-26 — detail and reasons in `60-01-findings.md` §7)

| # | Decision |
|---|---|
| D1 | One phase, two goals (fix + KiroCrew functions); KiroCrew's list is a menu; terminal, file editor, git panel (ADR-031) and voice, crew windows, gateways, MCP app frames, live browser card, Side Chat are out. |
| D2 | Turn limits as KiroCrew: the 300 s ceiling goes; progress checks: silence (600 s, D13), 720 s tool stall, 60 s after a failed compaction (probed first); a 4 h backstop (5 min–24 h, never off), global + per session; a stored limit card with Continue and "Change turn time limit"; a log line per hit. Chat only. |
| D3 | A chat turn is a server task; live delivery over one WebSocket under `/api` for all three surfaces (incl. Resolve's first turn); `seq` + server generation, partial reply in the session read, replay floor, frames held behind the connect snapshot; every loss path re-reads; persisted at segment cuts; turn marker → interrupted card; Origin + Host checked; `websockets` declared. |
| D4 | The In list: 18 items (display, interactions, motion, accessibility); rewind/fork and sub-agents subject to probes. |
| D5 | Sub-agents enabled in every chat mode, fail closed (same or narrower trust), behind a kiro-cli 2.37.1 probe; dropped to the backlog if it fails. |
| D6 | Mockup first (`dev-mockups/`), approved by the user before any chat web work; visibly different from KiroCrew. |
| D7 | Web deps: no motion library (CSS `linear()`), `@tanstack/react-virtual`, `highlight.js` core (lazy), `diff`. |
| D8 | No rewind in the six stage chats; no file-restore mechanism anywhere. |
| D9 | No edit-and-resend or regenerate in stage chats; fork on the Chat page only. |
| D10 | Eleven defaults (limit setting location, Resolve like stage chats, session features Chat page only, `@` = working-folder files, server-side queue, `chat` notifications, tool titles, sub-agent credits, keyboard, m0034 + on-disk file copies, tests). |
| D11 | Two ADRs: ADR-100 (chat turn delivery; amends ADR-028), ADR-101 (sub-agents in chat; amends ADR-031, ADR-086; probe-gated). |
| D12 | One release at the end; no early patch. |
| D13 | Amends D2: the silence check stays at the SDK's measured 600 s (Phase 53 W14: a healthy 287 s silence while composing a large document); a short "ended without a result" check only if 60-02 §1.3 shows kiro-cli does that (it showed it never does). |
| D14 | Amends D10 (8): no per-sub-agent credits (the engine meters parent and child together, 60-02 §2.5; ADR-032). |
| D15 | Amends D4 item 4: the plan checklist mirrors kiro-cli's `todo_list` tool (KiroCrew's model), behind a probe in 60-08 §2a; to the backlog if the probe fails (2.37.1 sends no ACP plan frames). |
| D16 | Live acceptance on a separate acceptance instance (own non-editable venv, a copy of demo-v1's state, :8770/:8771), not the fleet; torn down after the verdict (60-12 §2.0). |
| D17 | 60-14 fix pass after 60-12's NEEDS_CHANGES: B1 follow after send, B2 an unconfirmed stop drops the client (Force stop at 5 s), B3 deadline waits in tests, B4 server-side `difflib` hunks, plus m1, m2, n1–n3; a scoped re-review. |
| D18 | Release with 60-14's m-1 (idle shown during the ~8 s kill of a frozen engine) open: backlog for v0.87.x, a known issue in the release notes. |

## 4. Current state (code-grounded — detail in `60-01-findings.md` §2–§3)

- One chat implementation for three hosts: `features/chat/ChatThread.tsx` + `Composer.tsx` + `useChatTurn`
  (`hooks.ts:119`); stage chats via `features/features/StageArtifactWorkspace.tsx:234` and
  `features/workbench/StoryDesignWorkspace.tsx:76`; Resolve via `features/run-detail/components/resolve/ResolveTab.tsx`.
- One turn = one `POST /chat/sessions/{id}/messages` SSE stream (`api/chat.py:337`) over `ChatSession.stream_turn`
  (`chat/manager.py:484`); `chat_turn_timeout` 300 s (`runtime/settings.py:63`) → SDK `turn_timeout`
  (`manager.py:344`); the same value is the copilot permission wait (`manager.py:351`).
- Assistant row stored once at turn end (`manager.py:565-590`); a closed stream cancels the turn; errors and stop
  reasons are not stored or shown; tools hidden (`showTools={false}`).
- Tables `chat_sessions(id, title, created_at, updated_at, mode, model, kiro_session_id)` and
  `chat_messages(seq, session_id, role, content, events, ts, usage, meta_json)` (m0002, m0003, m0004, m0011, m0029).

## 5. Design overview

| Concern | Sub-spec |
|---|---|
| Findings, evidence, research, decisions | 60-01 |
| Probes on kiro-cli 2.37.1: progress-check values, sub-agents (trust, progress, silence), rewind/fork/regenerate on v3, plan and compaction frames | 60-02 |
| The chat mockup (Genesis kit), user-approved | 60-03 |
| HTTP + WebSocket API contract, web types, golden fixtures, contract tests (the API sub-spec) | 60-04 |
| Turn engine: server-task turns, limits, stop reasons, abnormal-end records, segment persistence, restart recovery, queue, m0034 | 60-05 |
| Live delivery: the WebSocket hub, snapshot with the partial reply, frame hold, status frames, Origin/Host checks, Resolve's first turn, SSE `/messages` retired | 60-06 |
| Sub-agents in chat (probe-gated, fail closed) | 60-07 |
| Chat actions backend: tool titles, per-turn file copies + diffs, quotes, versions, edit-resend, rewind, fork, auto-title, pins, search, `@` files, `chat` notifications, per-surface gating | 60-08 |
| Web: transport client and transcript engine (WebSocket client, replay floor, watchdogs, virtualized list, follow, jump, minimap, smooth streaming, live region) | 60-09 |
| Web: message rendering (tool lines, thinking, plans, file chips + diffs, cards, markdown, footer, sub-agent card + panel, motion) | 60-10 |
| Web: composer and actions (quote, copy, queue, staged Stop, attachments, `@`, ↑, rerun actions, sessions, turn-limit menu + setting, notifications) | 60-11 |
| Review, hardening, live acceptance | 60-12 |
| Release + docs write-back | 60-13 |

## 6. Session plan

One at a time in the genesis checkout, except the mockup (project-tracker), which runs beside the backend work.

- S1 = **60-02** probes (genesis-dev). Its verdicts fold into 60-05, 60-07 and 60-08 before they are built.
- S1b = **60-03** mockup (genesis-dev, in project-tracker), in parallel with S1–S6; **the user approves it** before
  S7.
- S2 = **60-04** contract → S3 = **60-05** turn engine → S4 = **60-06** live delivery → S5 = **60-07** sub-agents
  (only if 60-02 §2 passed; else the item moves to the backlog, D5 (4)) → S6 = **60-08** actions.
- S7 = **60-09** → S8 = **60-10** → S9 = **60-11** (each needs the approved mockup, D6).
- S10 = **60-12** (genesis-review + live acceptance) → S11 = **60-13** (genesis-release, then genesis-docs).

Every intermediate commit keeps the gates green. Until 60-09 lands, the old web chat must keep working on the new
backend: 60-06 keeps the SSE `/messages` route as a thin adapter over the new turn task and 60-09 removes it (one
commit each, both tested).

## 7. Sub-phase ledger

| Sub-phase | Repo | Content |
|---|---|---|
| 60-01 | project-tracker | Findings, evidence, research, decisions D1–D14 |
| 60-02 | genesis (`scripts/spikes/60-02/`, `packages/kiro-agent-sdk/tests/fixtures/v3/`) | Probes on kiro-cli 2.37.1; recorded fixtures; verdicts — **BUILT** 2026-12-27 (genesis `9dd7d634`..`49f34d3e`, local; base `892cccb4`; review SHIP at round 2). §2 sub-agents **PASS** (60-07 goes ahead); §3 reruns PASS (`session/fork` + `session/load`); §4.1 plans **never sent** on 2.37.1; §1.2 Appian Dev MCP rows Not run (dev env down; 60-12 A0). As built folded into 60-04, 60-05, 60-07, 60-08, 60-10..60-12 on 2026-12-27 |
| 60-03 | project-tracker (`dev-mockups/`) | The chat mockup; user approval — **BUILT** 2026-12-27: `dev-mockups/d-chat.html` **revision 1 approved by the user 2026-12-27**; kit refreshed to v0.86.1 tokens; contrast AA in all 14 theme × mode pairs |
| 60-04 | genesis (`genesis/api/`, `web/src/types/`, `web/src/lib/api/`, `web/src/test/fixtures/chat/`) | API + WebSocket contract, types, fixtures, contract tests — **BUILT** 2026-12-27 (genesis `e0a98d60`..`6dc29729`, local; base `49f34d3e`; review SHIP at round 3). `genesis/chat/wire.py` + 20 `501 not_built` stubs; contract settled in 60-04 §1–§4 (every key present, ids, sub-agent frame fields, `context_refs` a dict); notes for 60-05..60-09 in its As built, folded into 60-05..60-09 on 2026-12-27 (socket error codes `bad_frame`, `unknown_frame`, `session_not_found` added to §3.2 for 60-06) |
| 60-05 | genesis (`genesis/chat/`, `packages/kiro-agent-sdk/src/`, `genesis/runtime/settings.py`, `genesis/db/migrations/`) | Turn engine, limits, persistence, queue, m0034 |
| 60-06 | genesis (`genesis/chat/`, `genesis/api/`, `pyproject.toml`) | WebSocket hub, snapshot, Origin/Host, Resolve first turn |
| 60-07 | genesis (`genesis/chat/`, `genesis/agents/`, `packages/kiro-agent-sdk/src/`) | Sub-agents (60-02 §2 PASSED: go ahead) |
| 60-08 | genesis (`genesis/chat/`, `genesis/api/`) | Chat actions backend — **BUILT** 2026-12-28 (genesis `1cd7e70e`, `7f726c8f`, `e6923f6d`, local; base `64706c97`; review SHIP at round 3). Reruns by `session/fork` + `session/load` in a new process (preamble fallback); `not_built` gone with the last stub. **§2a todo_list probe FAILED** (kiro-cli 2.37.1's v3 engine has no `todo_list` tool; evidence `scripts/spikes/60-08/`): no projection change, D4 item 4 moved to `specs/backlog/phase-60-follow-ups.md` §1, 60-10 §2.4 not built |
| 60-09 | genesis (`web/src/features/chat/`, `web/src/lib/api/`) | Web transport + transcript engine |
| 60-10 | genesis (`web/src/features/chat/`, `web/src/styles/`) | Web message rendering + motion |
| 60-11 | genesis (`web/src/features/chat/`, `web/src/features/settings/`, `web/src/features/notifications/`, stage + Resolve hosts) | Web composer + actions |
| 60-12 | genesis | Review, gates, live acceptance — **run 2026-12-28: NEEDS_CHANGES** (`reviews/60-12-review.md`: B1 follow after send, B2 Force stop unreachable, B3 CI red #7983397, B4 large diffs; m1, m2, n1–n3). Every other live row passed or is recorded Not run; ≈ 263 credits |
| 60-14 | genesis (`web/src/features/chat/`, `genesis/chat/`, `tests/test_chat_*.py`, probes) | Fix pass (D17): B1–B4, m1, m2, n1–n3 — **BUILT** 2026-12-29 (genesis `cbdb5848`, `0c58c775`, local; base `f613051e`); **re-review SHIP** (`reviews/60-14-review.md`): every blocker and minor holds on real turns; CI pipeline **#7992883** at `0c58c775` green (all six jobs); open: m-1 (the session read says idle while Genesis kills a frozen engine), n-1..n-3; A7 `too_large` tests only; Safari Not run (the user's choice) |
| 60-13 | genesis, project-tracker | Release + docs write-back — **DONE 2026-12-29**: genesis **v0.87.0** (`fe62d878`, `169808af`; master #7993996 and tag #7994358 green); fleet main/userb/demo-v1 on v0.87.0, DB v34; ADR-100/101 filed, L-141–L-144, the progress doc, the architecture docs (genesis `b58bf7a4`, local) |

API sub-spec: **60-04**.

## 8. Release plan

One genesis release after 60-12 = SHIP with its live acceptance done (D12): the next minor after v0.86.1 (v0.87.0
unless Phase 59 releases first); app + the three packages at one shared version (ADR-080); `CORE_MAJOR` stays 1;
migration **m0034** (DB v34) run first on online-backup store copies (L-125); new Python dependency `websockets`
(declared directly, D3 (7)) and the floor `uvicorn>=0.52.1` (60-06: write flow control); new web dependencies `@tanstack/react-virtual`, `highlight.js`, `diff` pinned exactly
(D7); `web/static/` committed (L-030, L-089); one CI run of the candidate before the release commit (L-112).
genesis-workflows, playwright-appian and the Hub site are untouched. 60-13 gives the steps.

## 9. Scope

**In:** §2 and D4. **Out:** D1's out-list; restoring files on any chat action (D8); workflow agent-node timeouts
(D2, chat only); a rebindable shortcut registry; OS notifications and sounds (D10 (6)); multi-user anything
(ADR-026). **Deferred:** build findings go to `specs/backlog/phase-60-follow-ups.md` (created at write-back); D4 item
6 and D5 if the sub-agent probe fails.

## 10. Defaults

D10 in `60-01-findings.md` §7, plus these spec defaults (change at review if wrong):

1. `GENESIS_CHAT_TURN_TIMEOUT` is retired; the backstop lives in the Settings store (D10 (1)). An instance that set
   the variable logs a one-line warning at start and ignores it.
2. The copilot permission wait gets its own value, 600 s, kept at least 60 s under the turn limit (KiroCrew's
   `TOOL_APPROVAL_TIMEOUT` and `APPROVAL_TURN_MARGIN_SECS`), no longer `chat_turn_timeout` (`manager.py:351`).
3. Reasoning text keeps today's storage (folded `agent.thought` events on the reply row); unlike KiroCrew it is
   persisted, so a reload still shows the thinking block.
4. The SSE `/messages` route is removed in 60-09 with its web caller; no other SSE route changes.

## 11. Risks

- **The WebSocket is a new server path** with its own cancellation, backpressure and security model. Mitigation: one
  hub, an Origin/Host negative test (D3 (6)), backpressure limits with a resync on drop, a cancelled-task-group test
  (as L-118 for SSE), and the 60-12 live reload test.
- **The 720 s tool-stall check may cut a long silent Appian MCP call** (e.g. a large export). Mitigation: 60-02 §1
  measures the longest silent tool on the real fleet; the value moves if the probe shows a legal longer silence.
- **Sub-agents loosen trust if the restriction leaks** (ADR-031, ADR-086). Mitigation: probe with a negative control
  first (L-117); fail closed; no ADR-101 without a passing probe.
- **A server-task turn outlives its viewer**, so a runaway turn costs credits until the 4 h backstop. Mitigation: the
  progress checks, Stop from any surface, the per-session limit, and the `chat` notification on an end.
- **A big web rebuild of three surfaces** can lose behaviour that hangs off today's components (steer labels, the
  copilot permission and launch cards, CR banners, Resolve proposal cards, `SessionOutputs`; L-094). Mitigation: 60-09
  lists every consumer of `ChatThread`, `useChatTurn` and `readSse` before replacing them, and 60-12 checks each.
- **jsdom sees no layout** (virtualizer, follow, motion). Mitigation: real-browser probes in 60-09..60-11 and the
  60-12 width probe (L-090).
- **Evidence carries the user's conversations** (60-01 §2). Mitigation: fixtures and screenshots use synthetic or
  redacted text (L-129); the `/tmp` database copies from the Q&A forensics are not committed.

## 12. ADR summaries (D11; texts in `adr-drafts.md`, filed at 60-13)

- **ADR-100 (amends ADR-028):** a chat turn is a server task no viewer can cancel; live output over one
  Origin/Host-checked WebSocket under `/api`; every loss path re-reads the session including the partial reply; a turn
  ends only by Stop, its own end, a progress check or the backstop, and a limit hit is a stored, visible card.
- **ADR-101 (amends ADR-031, ADR-086):** chat agents may start Kiro sub-agents only as Genesis-projected agents with
  equal or narrower trust, fail closed; filed only if 60-02's sub-agent probe passed.

## Context manifest

```toml
areas    = ["chat", "sdk-acp", "web-shell", "db"]
adrs     = ["ADR-026", "ADR-027", "ADR-028", "ADR-031", "ADR-032", "ADR-034", "ADR-045", "ADR-086", "ADR-093", "ADR-097"]
lessons  = ["L-015", "L-018", "L-030", "L-089", "L-090", "L-094", "L-111", "L-112", "L-117", "L-118", "L-125", "L-129"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-01-findings.md", "tracker:specs/phase-60-chat-reliability-and-experience/adr-drafts.md"]
```
