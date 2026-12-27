# 60-07 — Sub-agents in chat (probe-gated, fail closed)

> **Status:** SPEC-DRAFTED 2026-12-26; **go-ahead 2026-12-27: 60-02 §2 PASSED** (restriction holds; progress reaches
> the parent; no per-sub-agent credits, D14). Repo: genesis (`genesis/chat/mode_profile.py`, `genesis/agents/`,
> `genesis/chat/subagents.py` new, `packages/kiro-agent-sdk/src/kiro_agent_sdk/`). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-06 (S5). Implements 60-04
> §3.3 `subagent.*`, §4.7 and `GET …/subagents/{child_id}`. Draft rule: ADR-101 in `adr-drafts.md`. Read 60-02's As
> built "§2 detail" and "For 60-07" first; the fixtures are `subagent-*` in
> `packages/kiro-agent-sdk/tests/fixtures/v3/`.

## 1. Trust (D5 (2), ADR-101 draft; mechanism from 60-02 §2.2)

- **Tool:** each chat mode's projection (`mode_profile.py:304-347`) adds `invoke_sub_agent` to its `tools`. Its
  arguments sit in `rawInput` (not nested): `{name, prompt, explanation, contextFiles}`; the `tool_call` id is
  `invoke_subagent_<id>`, `_meta.kiro {kind: "agent-subtask", agentSubtaskId}`; the child ends with `Subagent Response
  {response, files}`, which is the parent call's `rawOutput`.
- **Rules:** the parent projection gets exactly two `subagent` rules: `{capability: "subagent", match: ["*"], exclude:
  [<allowed ids>], effect: "deny"}` and `{capability: "subagent", match: [<allowed ids>], effect: "allow"}`. With no
  allowed ids, only the deny rule (fail closed). Each allowed target is a Genesis projection **sent in the same
  `customAgents` batch** as the parent (v3 takes `customAgents` only on `session/new` and `session/load`).
- **Targets:** computed by program from the parent's profile: tools ⊆ the parent's built-ins, MCP allowlist ⊆ the
  parent's effective trust (`_compute_effective_trust`, compared in the `@server/tool` form, L-116), and **the
  parent's own rules**. A target runs with its own tool list (60-02 `subagent-child-permission`), so a target must
  never hold a tool the parent lacks. The default target is a projection of the parent's own profile
  (`genesis-sub-<mode>`).
- **The ladder stays the backstop:** an `invoke_sub_agent` permission request has no identity and is refused
  (`no_identity`); a child's own tool requests arrive with an identity at the parent session's client and are judged by
  the parent's policy (`kiro_agent_sdk.permissions.decide`). Keep both; test both.
- **Copilot:** the targets of a copilot chat get **no** `@genesis-control` tool, so no child request can reach the
  person's confirm card (ADR-033); the copilot's own confirms are unchanged.
- **SDK changes** (none exist today, 60-02 "For 60-07" 1): `TrustPolicy` gains the sub-agent tool and target list;
  `tool_ids.rule_capabilities()` gains `subagent`; the projection writes the two rules; the fake engine's D19 check
  learns both, so tests can't pass on a projection the real engine would treat differently.
- A refused request shows in the panel as a refused sub-agent with the engine's reason ("Blocked by a permission rule
  …").
- A sub-agent's working folder is the parent's (`cwd_sandbox` modes) and its writes stay inside it (ADR-034).

## 2. Progress and records

- **Where:** sub-agent frames arrive through the same `TurnRunner` (`genesis/chat/turns.py` `_absorb`, 60-05 As built
  "For 60-07"); split and map them there and publish through `ChatManager.publish(session_id, FrameCls, …)` /
  `ChatSession.publish` (60-06 As built: never set a `seq` yourself; a frame the model refuses is logged, not sent).

- **Split the child's frames from the parent's** by `_meta.kiro.agentSubtaskId` (the parent's own `invoke_sub_agent`
  call also carries it, with `kind: agent-subtask`). Today the SDK folds the child's text and thinking into the reply
  (`test_60_02_subagent_child_frames_are_ordinary_tool_calls_today`,
  `test_60_02_child_thinking_reaches_the_parent_tagged`): child text and thinking must **not** enter the parent's
  answer, segments or thinking block.
- Map them to `subagent.started|update|ended` (60-04 §3.3) and a `SubagentRecord` (60-04 §4.7): input
  (`rawInput.name`/`prompt`), thinking, tool lines, text, the final `Subagent Response`, status, times. Genesis mints
  `child_id` as `s-<12 hex>` and maps the engine's `agentSubtaskId` to it; the frames' `counts.tool_calls` and
  `last_tool` feed the card's running line (60-04 As built "For 60-07"). Kept per turn
  on disk under the session folder (bulk, ADR-010) and referenced from the reply's `meta.subagents`.
- **Credits (D14, ADR-032):** the engine meters one `turn_completion` for parent and child together (60-02 §2.5), so
  there is **no per-sub-agent figure**. The record's credits are `null` with `provenance: "unavailable"`; the parent
  turn's total (which already includes the child, counted once) is shown as today.
- **Progress checks:** the child's frames reach the parent live, so a running sub-agent needs no special allowance
  (60-02 §2.4); the engine aborts a child itself after `KIRO_SUBAGENT_DEADLINE_MS` (1 h).

## 3. Tests and gates

- Replay `subagent-allowed`, `subagent-text`, `subagent-denied-rule`, `subagent-denied-ladder`,
  `subagent-default-denied` and `subagent-child-permission` through the SDK and the manager: the allowed target runs;
  a wider target, Kiro's `general-task-execution`, `vibe` and `semantic_reviewer` are each refused (negative controls,
  L-117); a child's shell request is refused by the parent's policy; the child's text and thinking stay out of the
  parent reply; the record matches the fixture; credits counted once, no per-child figure.
- A projection test: every mode's targets hold no tool the parent lacks (walk every mode, L-094).
- Gates: chat-area gates.

## As built

_(genesis-dev: the projection as built, test counts, review verdict, notes for 60-10.)_

## Context manifest

```toml
areas    = ["chat", "sdk-acp", "security"]
adrs     = ["ADR-010", "ADR-029", "ADR-031", "ADR-032", "ADR-033", "ADR-034", "ADR-086"]
lessons  = ["L-017", "L-094", "L-113", "L-114", "L-116", "L-117"]
code     = ["genesis/genesis/chat/mode_profile.py", "genesis/genesis/agents/**", "genesis/genesis/chat/subagents.py", "genesis/packages/kiro-agent-sdk/src/**"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/adr-drafts.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-02-probes.md"]
upstream = ["60-02", "60-05", "60-06"]
```
