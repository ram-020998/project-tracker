# 60-07 — Sub-agents in chat (probe-gated, fail closed)

> **Status:** BUILT 2026-12-28 (genesis `d0d8f3f9`, `64706c97`; review SHIP round 2). SPEC-DRAFTED 2026-12-26;
> **go-ahead 2026-12-27: 60-02 §2 PASSED** (restriction holds; progress reaches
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

**BUILT 2026-12-28, review SHIP at round 2** (`reviews/60-07-review.md`). No live acceptance here: no UI uses
sub-agents until 60-10, every gap fails closed, and 60-12 owns live acceptance (L-111; its cases are below).

- **Base:** genesis `fdb91cc7` (master, v0.86.1 + 60-02/60-04/60-05/60-06, local).
- **Commits (genesis master, local, not pushed):** `d0d8f3f9` (all source and tests); `64706c97` (review round 1:
  m1, m3, n1, n2). No `web/static` commit: only TS types and fixtures changed, and a fresh build left `web/static`
  unchanged (mine and the reviewer's out-of-tree `diff -rq`).
- **The projection as built (per chat session):**
  - The parent (`genesis-chat-<mode>`, or `genesis-chat-agent-<n>` with a custom agent) lists its tools plus
    `invoke_sub_agent`, and two `subagent` rules: `{match: ["*"], exclude: ["genesis-sub-<x>"], effect: "deny"}` and
    `{match: ["genesis-sub-<x>"], effect: "allow"}`. Its prompt ends with one sentence naming that target.
  - One target, `genesis-sub-<x>` (`mode_profile.subagent_target_id`: `genesis-chat-` → `genesis-sub-`), in the same
    `customAgents` batch on `session/new`, `session/load` and the Clear's `session/new`. It is a projection of the
    parent's own profile: the same built-ins, the same MCP reads minus `_withheld` (every `@genesis-control` tool;
    `@genesis-resolve/propose_action`), all auto-approved as the parent's are, the parent's mode, the parent's
    `skill_dirs` (so the same `resources`), no `invoke_sub_agent`. Its prompt is a sub-agent preamble then the parent's
    prompt (custom-agent instructions included).
  - A policy with the tool and no target (SDK only; no chat mode) gets the deny rule alone, `{match: ["*"], effect:
    "deny"}` without `exclude`. That shape is not measured on the engine.
- **Changed:**
  - **SDK** (`packages/kiro-agent-sdk`): `TrustPolicy.subagent_tool` / `subagent_targets` and `SubagentTarget`
    (`agent_spec.py`); `TrustPolicy.wider_parts` refuses a target with a built-in, MCP tool (`@server/tool` form via
    `mcp_covers`, L-116) or approval the parent lacks, another mode, or a sub-agent tool of its own; target ids are one
    literal name (`[A-Za-z0-9_.-]`, they are rule patterns) after `agent_id_for`. `subagent_rules`, `project` (the tool
    and the rule pair; a parent naming itself or > 64 targets refused), `project_agents` (the batch).
    `tool_ids.json` gains the measured `subagent` entry and `subagent` in `rule_capabilities`; `tool_ids.subagent()`;
    `builtin_tool_name` names the parent call `invoke_sub_agent` and the child's last step `subagent_response` (the
    engine's `usedTools` names). `client.py` sends `_batch()` on all three session paths. `updates.py`:
    `SubagentFrame` / `subagent_frame` (roles `call` / `child` / `response`), and `ToolIndex` records a child call's
    `subtask`. `session.py`: a child's text never enters `ResultMessage.result`; a child's frame refreshes its parent
    call's tool-stall clock (`_Turn.subtasks`). `permissions.py`: a sub-agent request stays `no_identity` (by design);
    in `ask` mode a request whose correlated call is a child's is refused `not_confirmed` without asking. Public
    surface: `SubagentTarget`, `SubagentFrame`, `subagent_frame`.
  - **SDK fake engine** (`tests/fake_engine.py`, D19): knows `invoke_sub_agent` and the `subagent` capability;
    `_subagent_rule_problems` (an agent with the tool carries exactly the measured pair, the deny alone with no ids;
    an agent without it no `subagent` rule); `batch_problems` + `_rule_covered` (every allowed target is in the batch,
    with no tool or rule its parent lacks; MCP patterns compared by coverage, so a narrower target passes).
  - **App:** `genesis/chat/subagents.py` (new): `SubagentRun`, `new_child_id` (`s-<12 hex>`), `end_status` (`done` /
    `denied` from the engine's refusal text / `failed` / `cancelled`), records at
    `<state>/chat-sessions/<session_id>/subagents/<child_id>.json` (new `Settings.chat_sessions_dir`, outside the
    agent's writable sandbox), atomic write, `session_dir` refusing anything but one plain segment (L-128),
    `delete_session_dir`. `genesis/chat/turns.py`: `_absorb` sends a child's frames to `_subagent_child` only (never the
    answer, segments, thinking, tool lines, stored events or the old SSE); the parent call starts the record
    (`subagent.started`), child tool calls/updates move the card (`subagent.update`: `counts.tool_calls`, `last_tool`),
    the call's end stores and sends `subagent.ended` and sets its tool line (`denied` for a refusal); `_store` ends a
    still-running child `cancelled` and stores it before the reply row and `turn.ended` (L-093), and writes
    `meta.subagents`; `turn_state()` fills `partial.subagents`; `_new_line` / `_update_line` shared by parent and child.
    `genesis/chat/mode_profile.py`: `trust_policy(…, agent_id=, prompt=)` always attaches the target;
    `subagent_target`, `subagent_target_id`, `_withheld`, `_SUBAGENT_STEERING`, `subagent_hint`.
    `genesis/chat/manager.py`: the policy and the hint in `_build_options`; `subagent(session_id, child_id)` (the live
    record, else the disk one; a disk record left `running` reads `cancelled`); `delete_session` removes the session
    folder. `genesis/api/chat.py`: `GET …/subagents/{child_id}` built (async; `session_not_found`, `bad_id`,
    `subagent_not_found`). `genesis/chat/wire.py`: `SubagentRecord.parent_tool_call_id` / `text`,
    `PartialReply.subagents`.
  - **Web (types and fixtures only):** `web/src/types/chat.ts` (`PartialReply.subagents`,
    `SubagentRecord.parent_tool_call_id` / `text`), `shapes/snapshot-partial.json`, `shapes/subagent-record.json`,
    `phase60-contract.test.ts` key tables.
  - **Contract changes made in 60-04 first:** §4.2 `partial.subagents: [child_id…]` (a reload mid-turn must still show
    an ended child's card); §4.7 `parent_tool_call_id` (a stored reply names only ids, the card needs its tool line)
    and `text` (the child's own text, kept out of the reply; `output` is its final response or the refusal reason);
    the "For 60-07" note.
- **Tests:** new `packages/kiro-agent-sdk/tests/test_v3_subagents.py` (85: the table pinned to the 60-02 recordings;
  wider targets refused, 7 cases; malformed target lists and ids; engine mode ids renamed; the rule pair, deny-only,
  no change without the tool; the batch; every session path sends the targets; the fake engine's bypass corpus (12)
  and positive corpus; the ladder refuses a sub-agent request `no_identity` for the allowed target, the wider target,
  `general-task-execution`, `vibe` and `semantic_reviewer` in every mode; a child's shell request refused by the
  parent's policy (with a positive control); a child's ask request never asked (with a positive control); the split
  helper; the six `subagent-*` recordings replayed through the real client with the full recorded `session/new`;
  the engine-rule model denies every agent but the target; a streaming child past 720 s is not cut, a silent one is)
  and `tests/test_chat_subagents.py` (40: every mode walked (L-094) with a negative control that the walk can fail; the
  six recordings replayed through `ChatManager` on the real SDK client over the fake engine from their prompt on:
  frames, record on disk = GET = recording, child text and thinking out of the reply, `meta.subagents`, refusals
  `denied` with the engine's reason, the ladder's `reject_once` and notices, credits = the one metered figure; Stop
  mid-sub-agent: live GET, `partial.subagents`, `cancelled` stored before `turn.ended`; an unknown subtask's frames
  dropped; `end_status`; path checks; a crashed record reads `cancelled`; the folder goes with the session; the route).
  Changed: `test_v3_trust.py` (the measurement pin adds `subagent`), `test_public_surface.py`, `test_v3_replay.py`
  (`policy_for`, two docstrings), `test_chat_manager.py`, `test_chat_custom_agent.py` (`_read_only_problems` knows the
  tool and the pair; the custom agent's target), `test_chat_v3_engine.py` (Resolve's batch), `test_resolve.py`,
  `test_chat_wire.py` (the route leaves the stub tests).
  Mutations, each failing its tests and reverted: child frames let through `_absorb` (5 fail); `_withheld` off (copilot
  and Resolve walks, the Resolve engine test); child text into `ResultMessage.result`; no stall refresh; no deny rule (19 app and at least 20 SDK tests fail); no ask-mode guard; `session/load` sending only the agent.
  **Gates:** SDK `pytest -q` **449 passed** (364 at the base), `ruff check src tests` clean; app `ruff check genesis`
  clean; app `pytest -q -p no:warnings` at `64706c97` **3302 passed, 5 skipped** (23 min 36 s; the first run, before the
  commit, had the `test_resolve` exact-list failure since fixed and the known `test_run_liveness` load flake, which
  passes alone; the reviewer's run at `d0d8f3f9`: 3301 passed, the same flake); genesis-core 174 passed; web lint 0
  errors (20 old warnings),
  typecheck clean, vitest 138 files / **2095 passed**, build left `web/static` unchanged.
- **Review:** round 1 **SHIP** (m1 no test of the targets on `session/load` / Clear; m2 unrecorded product shapes; m3
  the ask-mode backstop depends on frame order; n1–n3). Round 2 on `64706c97` **SHIP** (m1 fixed with a test that
  fails on the bug; m3 documented, the optional guard declined because `_turn.subtasks` records starts only and would
  refuse the copilot's own confirms; n1, n2 fixed; n3 in the ADR-101 draft; r2-n2 done there too, r2-n1 rename
  skipped).
- **Decisions / deviations:** no ADR deviation; ADR-101 (draft) items 6 and 7 record the two below that go past the
  spec text.
  1. **Tool-stall clock (deviation from §2 "needs no special allowance"):** the parent's `invoke_sub_agent` call sends
     nothing between `in_progress` and `completed`, so `TurnWatch` would cut any sub-agent working past 720 s as a
     stalled tool. A child's frame now counts as its parent call's progress; a silent child still stalls (tested both
     ways). The 600 s silence check is unchanged.
  2. **`propose_action` withheld from Resolve's target** (narrower than the spec asks; ADR-089: a proposal card is the
     Resolve chat's to raise), beside the spec's `@genesis-control` rule for copilot.
  3. **Ask-mode backstop** in the SDK ladder: a child's request in `ask` mode is refused without asking (second layer
     after `_withheld`; depends on the child's `tool_call` arriving before its request, as recorded).
  4. **The parent's prompt names its target** (`subagent_hint`); without it the model guesses Kiro's own agents, which
     the rule refuses.
  5. **The target's prompt** is a sub-agent preamble then the parent's prompt; **its `skill_dirs`** are the parent's.
  6. **The deny-only rule** (no targets) omits `exclude` (KiroCrew `kas_subagent_rules` denies with no match at all);
     unmeasured, unused by any chat mode.
  7. **Records** are written at a child's start and end (and at the turn's store), not per frame; GET reads the live
     record while the turn runs. A record left `running` by a crash reads `cancelled` (read side only).
  8. **The session folder** `<state>/chat-sessions/<id>/` is new here (60-08's tool payloads and file copies belong in
     it too) and is removed with the session.
  9. **The 60-02 spike harness is left as recorded history.** Its `Case.product` builds the old single agent; to
     re-probe on a kiro-cli upgrade (ADR-101 consequence) it must send `project_agents`' batch.
- **Lesson candidates:** (a) A limit keyed on a tool call's own updates misreads a delegating call: a sub-agent's call
  is silent while its child streams, so progress must be attributed through the subtask id, and a silent child must
  still stall (extends L-126 / 60-02 §2.4). (b) A trust projection that sends several agents must be tested on every
  session path that sends them (`new`, `load`, Clear), not only the first: a resumed session that drops the target
  fails closed and silently (review m1; L-094 corollary). (c) A fake that checks a narrower agent by rule equality
  rejects a correct projection: compare rules by coverage (the Resolve target).
- **Code-map changes:** `genesis/chat/subagents.py` (new: `SubagentRun`, records, `chat_sessions_dir` paths);
  `genesis/chat/turns.py` (`_subagent_started` / `_subagent_call_ended` / `_subagent_child` / `_end_subagents`,
  `_new_line`, `_update_line`); `genesis/chat/mode_profile.py` (`subagent_target`, `subagent_target_id`,
  `subagent_hint`, `_withheld`); `genesis/chat/manager.py` (`subagent`); `genesis/runtime/settings.py`
  (`chat_sessions_dir`); `packages/kiro-agent-sdk`: `agent_spec.py` (`SubagentTarget`, `subagent_rules`,
  `project_agents`, `wider_parts`), `updates.py` (`subagent_frame`), `tool_ids.json` (`subagent`);
  `tests/test_chat_subagents.py`, `packages/kiro-agent-sdk/tests/test_v3_subagents.py`.

### For 60-08 (chat actions)

- Put tool payloads and file copies under `Settings.chat_sessions_dir / <session_id>` (`subagents.session_dir` checks
  the id); `delete_session` already removes that folder.
- `TurnRunner._tool_call` now builds lines through `_new_line` (and updates through `_update_line`), shared with the
  sub-agent records: put `tool_titles.py` there and both get titles. A sub-agent's own tool calls are not on the
  reply's `meta.tools`; `GET …/tools/{tool_call_id}` should decide whether it serves them (they are in the record).
- `todo_list` (60-08 §2a): a child's `todo_list` call arrives tagged as a child's frame and goes to its record, not
  the parent's `agent.plan`.
- A rerun (fork + `session/load`) re-sends the batch through the client (tested); the forked session's agent check is
  on the parent id only.

### For 60-10 (web message rendering)

- The card sits on the parent's tool line whose `tool_call_id` = the frame's `parent_tool_call_id`; the tool line's
  `tool` is `invoke_sub_agent` and its status mirrors the record (`denied` for a refusal).
- Live: `subagent.started` / `update` / `ended` (counts, `last_tool` for the running line). After a reload mid-turn,
  `turn.partial.subagents` lists the ids: read each with `chatWireApi.subagent`. A stored reply: `meta.subagents`.
- The panel: `input`, `thoughts`, `text` (the child's own words), `tools`, `output` (its result, or the engine's
  refusal reason when `denied`). Show no credit figure (`credits` is always `null`, D14); the turn's footer total
  already includes the child.

### For 60-12 (live acceptance; review m2)

Three cases on the fleet, each with a negative control: (1) a sub-agent from a spec-style mode (its target carries
`skill://` `resources`): the child runs and can list a managed skill; (2) one from a chat reopened after an app
restart (`session/load` with the batch): the target is still allowed; (3) one from copilot: the child runs and no
confirm card appears for it. Also ask once for a Kiro agent (`general-task-execution`): refused by the rule.

## Context manifest

```toml
areas    = ["chat", "sdk-acp", "security"]
adrs     = ["ADR-010", "ADR-029", "ADR-031", "ADR-032", "ADR-033", "ADR-034", "ADR-086"]
lessons  = ["L-017", "L-094", "L-113", "L-114", "L-116", "L-117"]
code     = ["genesis/genesis/chat/mode_profile.py", "genesis/genesis/agents/**", "genesis/genesis/chat/subagents.py", "genesis/packages/kiro-agent-sdk/src/**"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/adr-drafts.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-02-probes.md"]
upstream = ["60-02", "60-05", "60-06"]
```
