# Phase 60 — ADR drafts (filed by genesis-docs at 60-13 with `genesis-ctx add adr`)

> **Filed 2026-12-29** as ADR-100 and ADR-101 in `reference/decision-log.md` (Accepted), each reconciled with what was
> built (600 s silence, D13; the unconfirmed-stop drop, D17 (1); `uvicorn>=0.52.1`; child frames as the parent call's
> progress; no per-sub-agent credits, D14). The decision log is the home; this file is the draft history.

> Confirmed with the user 2026-12-26 (D11). ADR-100 and ADR-101 are the next free ids after ADR-099; check again at
> filing. ADR-101 is filed only if 60-02's sub-agent probe passed and 60-07 was built (D5 (4)); otherwise drop it and
> say so in the progress doc.

---

## ADR-100 — Chat turn delivery: server-task turns over one checked WebSocket

**Rule (one-liner):** A chat turn is a server task no viewer can cancel; live output goes over one Origin/Host-checked
WebSocket under /api; every loss re-reads the session with its partial reply; a limit hit is a stored, visible card.

**Amends:** ADR-028 (the `/api` surface now includes one WebSocket route; SSE stays for every other live view).

**Status:** proposed (Phase 60).

**Context:** chat turns were cancelled at a 300 s wall-clock ceiling while the agent worked, the failure was never
shown, a closed stream cancelled the turn, and a page change lost the live reply (60-01 §2). KiroCrew keeps turns as
server tasks, treats live frames as best effort and recovers every loss by re-reading a snapshot that includes the
partial reply (60-01 §4.1).

**Decision:**
1. A chat turn runs as a server task owned by the chat manager. Closing a tab, reloading, sleeping or a dropped
   connection never cancels it; only Stop, its own end, a progress check or the wall-clock backstop end it (60-01 D2,
   D3).
2. Progress checks: 600 s with no frame at all (Genesis's measured value: a healthy turn composing a large document
   was silent for 287 s, Phase 53 W14); 720 s with no frame from a running tool; 60 s of silence after a failed
   compaction; and, only if kiro-cli is shown to end turns without a result, a short check for that state. Backstop: 4 h by default, 5 min–24 h, never disabled; global and per
   session. Every limit hit is stored on the turn and shown as a card with Continue; the SDK's transport wait always
   outlives the backstop so the card, not a raw timeout, is what the user gets.
3. Live chat output goes over one WebSocket under `/api`. The upgrade is refused unless `Origin` is the app's own
   loopback origin and `Host` is a loopback host (Genesis ships no auth, ADR-026; browsers apply no CORS to
   WebSockets).
4. Every chunk carries a per-session `seq` and a server-generation id. The session read returns the in-flight partial
   reply with the same `seq`; the client keeps a replay floor, drops duplicates and shows a gap. Frames are held
   behind the connect snapshot. Reconnect, tab return, a silent socket, stalled rows and an idle session with no turn
   end all trigger a re-read.
5. The reply is persisted at each segment cut; a turn marker written before dispatch turns an app restart mid-turn
   into a stored interrupted card with Resume.

**Alternatives:** keep SSE per send and add a join-from-event-N stream (rejected by the user, D3); a short ceiling with
automatic "continue" (rejected: it restarts mid-tool-call and hides the failure); raising the ceiling only (rejected:
still silent and still cancels on a closed tab).

**Consequences:** a new server path with its own backpressure and cancellation tests; the web chat client is
rewritten around a snapshot + live merge; a runaway turn can cost credits for up to the backstop unless stopped.

---

## ADR-101 — Sub-agents in chat, fail closed

**Rule (one-liner):** A chat agent may start Kiro sub-agents only as Genesis-projected agents whose trust equals or is
narrower than its parent chat's; every other target is denied, and a probe must prove it before it is enabled.

**Amends:** ADR-031 (the read-only chat may delegate, within its own trust), ADR-086 (the projected agent's tool list
includes the sub-agent tool; its targets are projected agents only).

**Status:** proposed (Phase 60); 60-02 §2 PASSED (2026-12-27), so it is filed if 60-07 is built.

**Context:** the user wants KiroCrew's sub-agent cards and panel (60-01 D4 item 6, D5). Genesis chat agents have no
sub-agent tool today (`chat/mode_profile.py:304-347`), and a Kiro sub-agent runs as an agent of its own, which could
carry tools the read-only chat must not have.

**Decision:**
1. Every chat mode's projected agent gets Kiro's sub-agent tool (`use_subagent`; v3 `invoke_sub_agent`).
2. The only targets a chat may start are Genesis-projected agents whose tool list and MCP allowlist are a subset of
   the parent's; any other target is denied (fail closed), recorded and shown in the panel.
3. A sub-agent has no credit figure of its own: the engine meters parent and child in one `turn_completion` (60-02
   §2.5), which the parent turn's total already includes once. Genesis never estimates a per-sub-agent share (ADR-032).
4. A running sub-agent is an ordinary running turn for the progress checks (its child's frames reach the parent live,
   60-02 §2.4).
5. Enforcement (60-02 §2.2): the parent projection lists `invoke_sub_agent` and two `subagent` rules (deny `*` except
   the allowed ids; allow them); each allowed target is a projection sent in the same `customAgents` batch, with tools
   ⊆ the parent's and the parent's rules; a child's own tool requests are judged by the parent session's policy.
6. (60-07 build) Each chat has one target, `genesis-sub-<x>`, a projection of its own agent minus every tool whose call
   reaches a person's card: the copilot's `@genesis-control` tools (ADR-033) and Resolve's `propose_action`
   (ADR-089). A child's request in `ask` mode is refused, never shown to the person (given the child's call frame
   arrives before its request, as every 60-02 recording shows; the withheld tools hold regardless).
7. (60-07 build) A child's frames count as progress of its parent's `invoke_sub_agent` call, so the tool-stall limit
   does not cut a sub-agent that is still streaming; a silent child still hits it.

**Alternatives:** no sub-agents (option (b) of D5); sub-agents with any agent (rejected: breaks ADR-031).

**Consequences:** the trust projection gains a target list; a probe with a negative control guards every kiro-cli
upgrade (L-117).
