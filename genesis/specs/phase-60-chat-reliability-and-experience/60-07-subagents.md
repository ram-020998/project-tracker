# 60-07 — Sub-agents in chat (probe-gated, fail closed)

> **Status:** SPEC-DRAFTED 2026-12-26. Repo: genesis (`genesis/chat/mode_profile.py`, `genesis/agents/`,
> `genesis/chat/subagents.py` new, `packages/kiro-agent-sdk/src/kiro_agent_sdk/`). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-06 (S5), **only if 60-02 §2
> = PASS** (D5 (3)). If it failed: mark this sub-spec DEFERRED in the umbrella ledger, move D4 item 6 to
> `specs/backlog/phase-60-follow-ups.md`, drop ADR-101 (adr-drafts.md), and 60-10 does not build the sub-agent card.
> Implements 60-04 §3.3 `subagent.*`, §4.7 and `GET …/subagents/{child_id}`. Draft rule: ADR-101 in `adr-drafts.md`.

## 1. Trust (D5 (2), ADR-101 draft)

- Each chat mode's projection (`mode_profile.py:304-347`) adds the sub-agent tool id 60-02 §2.1 recorded.
- The **allowed targets** of a chat are computed by program from its own profile: Genesis-projected agents whose
  built-ins ⊆ the parent's built-ins and whose MCP tool allowlist ⊆ the parent's effective trust
  (`_compute_effective_trust`, L-116: compare in the namespaced `@server/tool` form). The default target, when the
  model names none, is a projection of the parent's own profile.
- They are enforced by the mechanism 60-02 §2.2 proved; anything else is denied fail closed (ADR-086, L-113). A denied
  request shows in the panel as a refused sub-agent with the reason.
- A sub-agent's working folder is the parent's (`cwd_sandbox` modes) and its writes stay inside it (ADR-034).
- Copilot mode: a sub-agent gets **no** run-management tools; the copilot's human-confirm rule (ADR-033) is untouched.

## 2. Progress and records

- Map the child frames 60-02 §2.3 recorded to `subagent.started|update|ended` (60-04 §3.3) and to a
  `SubagentRecord` (§4.7) kept per turn on disk under the session folder (bulk, ADR-010) and referenced from the
  reply's `meta.subagents`. Fields the engine does not send stay `null` (never invented).
- **Credits (D10 (8), ADR-032):** a child's metered usage is shown on its record; the parent turn's total adds it
  unless 60-02 §2.5 showed the parent's `turn_end` already includes it (no double counting); provenance carried.
- **Progress checks:** a running sub-agent call uses the silence allowance from 60-02 §2.4 instead of the 720 s tool
  stall (passed into 60-05's `TurnWatch`).

## 3. Tests and gates

- Replay 60-02's sub-agent fixtures through the SDK and the manager: allowed target runs; a target with an extra
  built-in, an extra MCP tool, and Kiro's default agent are each refused (negative controls, L-117); the record
  matches the fixture; credits counted once.
- Gates: chat-area gates.

## As built

_(genesis-dev: the probe verdict it relied on, the enforcement mechanism, test counts, review verdict, notes for 60-10.)_

## Context manifest

```toml
areas    = ["chat", "sdk-acp", "security"]
adrs     = ["ADR-010", "ADR-029", "ADR-031", "ADR-032", "ADR-033", "ADR-034", "ADR-086"]
lessons  = ["L-017", "L-113", "L-114", "L-116", "L-117"]
code     = ["genesis/genesis/chat/mode_profile.py", "genesis/genesis/agents/**", "genesis/genesis/chat/subagents.py", "genesis/packages/kiro-agent-sdk/src/**"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/adr-drafts.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md"]
upstream = ["60-02", "60-05", "60-06"]
```
