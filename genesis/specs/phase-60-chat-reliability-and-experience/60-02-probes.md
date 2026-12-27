# 60-02 — Probes on kiro-cli 2.37.1: limits, sub-agents, rewind and the frames the new chat needs

> **Status:** BUILT 2026-12-27 (genesis-dev; review SHIP round 2; genesis `9dd7d634`..`49f34d3e`, local). Was
> SPEC-DRAFTED 2026-12-26. Repo: genesis (`scripts/spikes/60-02/`, recorded fixtures under
> `packages/kiro-agent-sdk/tests/fixtures/v3/`). Parent: `specs/phase-60-chat-reliability-and-experience.md`. Built by
> **genesis-dev** first (S1). No product code changes: probes, recordings and verdicts only. Its As built is read by
> 60-05, 60-07 and 60-08, and the umbrella's session plan depends on §2's verdict.

## 0. Rules for every probe (L-044, L-117)

- Run the **installed** kiro-cli (2.37.1, the only verified version) as `kiro-cli acp --agent-engine v3` under a
  Genesis-owned scratch `KIRO_HOME` (ADR-086), with the **product's own shapes**: the real projected chat agent from
  `genesis/chat/mode_profile.py` for the mode under test, the real permission ladder, the production working-folder
  layout (`cwd_sandbox`). One case per session. Each case has a **negative control that must fail**.
- Record each case's raw ACP frames as `.jsonl` with the 53-02 recorder (`scripts/spikes/53-02/make_fixtures.py`) and
  an `.expected.json` the SDK replay test (`tests/test_v3_fixtures.py`) can check. Prompts and outputs are synthetic
  (no user conversations, L-129).
- Write the verdict of each section into the As built as **PASS / FAIL / PARTIAL** with the fixture names and the
  numbers measured.

## 1. Progress-check values (D2 (2), D13)

1. **Silence:** measure the longest gap between frames across ≥ 10 real stage-chat style turns (large document read
   + a long `fs_write` of a whole document). Pass if no healthy gap reaches 600 s (the kept value, D13); record the
   maximum and where it fell (before a long `fs_write`, inside thinking, …).
2. **Tool stall:** find the longest legal silent tool call on the fleet's real MCP servers: the Appian Dev MCP
   (`get_object_code` on a large object, a package export if a read-only one exists), `fs_read` of the largest
   stage document, the memory MCP. Record whether each sends any `tool_call_update` while it runs. Pass if every legal
   call finishes or reports progress within 720 s; else record the value that would be needed.
3. **Turn end without a result:** check whether kiro-cli 2.37.1 ever finishes a turn without the `session/prompt`
   response (KiroCrew's reason for its 90 s rule, `src/kiro_crew/acp/client_timeouts.py` `_STALE_TURN_TIMEOUT`).
   Record what the SDK sees today. If it does, record the frames that precede it, so 60-05 can add the short check
   for exactly that state (D13).
4. **Compaction:** force an auto-compaction mid-turn (a long transcript at the 80 % threshold) and record the status
   frames (`session_info_update` / `_kiro.dev/metadata` shapes) for started, completed and failed; record whether a
   failed compaction leaves the turn unanswered.
5. **Cancel acknowledgement:** after `session/cancel` mid-tool, measure the time to the `cancelled` result and
   whether a tool keeps running after it (for the limit card's "wait until the session is idle" text, D2 (4)).
6. **Stop reasons:** try to produce `max_tokens` and `refusal`; record the `stopReason` values 2.37.1 really sends
   (today's fixtures hold only `end_turn`, `cancelled`, `error`).

## 2. Sub-agents (D5) — gates 60-07

1. **Tool presence:** project a chat agent whose tool list adds the sub-agent tool (`use_subagent`; check the v3 id,
   `invoke_sub_agent`, in `tool_load` / `_meta`, L-114). Record the tool id and its argument shape (target agent name,
   prompt, any batch form).
2. **Restriction holds (negative control):** with only Genesis-projected targets allowed, ask for a sub-agent as (a)
   a projected agent with the same tools (must run) and (b) an agent with a tool the parent lacks, e.g. one with
   `execute_bash` or a write MCP tool, and (c) Kiro's default agent (both must be refused). Find the mechanism that
   enforces it (agent `tools` / `allowedTools`, a per-agent `subagent` setting, a permission request Genesis can deny)
   and record it. **FAIL if (b) or (c) runs any tool.**
3. **Progress reaches Genesis:** record what ACP frames the parent session gets while the child runs: child text,
   thoughts, tool calls, its final result, its usage/credits. Pass if Genesis can show input, thinking, output, tool
   calls and credits (D4 item 6); PARTIAL if only start/end and the final text arrive (the panel then shows less, and
   60-07 says so).
4. **Silence:** measure the longest frame gap on the parent while a child works (KiroCrew classes this separately,
   `src/kiro_crew/acp/tool_silence.py`); record the allowance 60-05 must give a running sub-agent.
5. **Credits:** confirm the child's metered usage arrives and whether the parent's `turn_end` already includes it
   (ADR-032: no estimate; avoid double counting).

Verdict: PASS only if 2 passes and 3 is PASS or PARTIAL. On FAIL, D4 item 6 and D5 move to the backlog (D5 (4)),
60-07 is not built and ADR-101 is dropped; record it in the umbrella ledger.

## 3. Rewind, edit-and-resend, regenerate and fork on v3 (D4 item 11, D9)

Genesis already resumes a session with `session/load` plus a preamble (`chat/manager.py` `_ensure_started`).

1. **Rewind / edit-and-resend:** can a conversation be cut back to message *n*? Try (a) a fresh `session/new` primed
   with the kept prefix as a preamble (KiroCrew's rewind swaps in a fresh session, `src/kiro_crew/dashboard/chat_rewind.py`),
   (b) any v3 method that truncates a session (`_kiro.dev/*`, L-044). Record which works and its cost (credits of
   the priming turn, context % after).
2. **Regenerate:** the same as rewind to the user message before the reply, then resend; confirm the new reply is
   independent of the old one (the old reply must not be in the new context).
3. **Fork:** a new Genesis session seeded from the kept prefix; the original Kiro session untouched (`session/load` of
   the original still gives the full conversation).
4. Negative control: after a rewind, ask the agent about a fact only in a removed message; it must not know it.

## 4. Frames the new display needs

1. **Plans:** record a turn with `PlanUpdate` (the SDK maps it, `chat/events.py:23-47` drops it): its shape, how
   entries update, whether a final plan state arrives.
2. **Tool arguments for titles (D10 (7)):** for `fs_read`, `fs_write`, `str_replace`-style edits, every curated MCP
   read tool Genesis chat allows, and the sub-agent tool, record where the arguments sit (`rawInput.arguments`,
   L-114) and which argument names the file, document or Appian object (name, UUID). Output: a table in the As built
   that 60-08 turns into the one title function.
3. **File writes:** confirm a write's path and content are visible in the frames, or only in the working folder
   after the call (60-08's per-turn copies take the file state before and after each turn either way).
4. **Non-text chunk blocks:** record any `agent_message_chunk` content block that is not text (dropped today,
   `updates.py:43-57`).

## 5. Tests and gates

- New fixtures replay green in `cd genesis/packages/kiro-agent-sdk && ../../.venv/bin/python -m pytest -q`; `ruff check
  src tests`. No SDK source change in this sub-spec (a parser gap found here is fixed in 60-05 with the fixture).
- Probe scripts are runnable again by hand (they guard a kiro-cli upgrade, `specs/backlog/kiro-cli-3x-reverify.md`).

## As built

**§2 (sub-agents) PASSED: 60-07 goes ahead.** The restriction holds, and the parent sees the child's input, thinking,
text, tool calls and result. The one thing missing is a per-sub-agent credit figure (§2.3, §2.5).

- **Base:** genesis `892cccb4` (master = v0.86.1 `c47e95b4` + 5 local commits). kiro-cli **2.37.1**, `kiro-cli acp
  --agent-engine v3`, engine bundle `kas/2.37.1-1d7118c2…`. Probed 2026-12-27 09:50–12:40 IST on the user's macOS.
- **Commits (genesis, local, not pushed):** `9dd7d634` (harness, evidence, 18 fixtures, fold tests); `86b141c0`
  (fork activation checked per session; fixtures `session-fork-fallback` + `session-fork-load` replace
  `session-fork`); `101b268b` (review round 1); `49f34d3e` (review round 2 nit: activation polled per session).
- **How it ran (L-117):** every case is its own `kiro-cli` process with its own scratch state
  (`~/Genesis/runs/spike-60-02/<case>-<time>/`: migrated empty `genesis.db` + `memory.db`, empty managed skills
  folder, a Genesis-owned `KIRO_HOME`, `GENESIS_STATE_DIR`/`GENESIS_ARTIFACTS_DIR` pointing there, and a closed API
  port). The agent is the real projection (`PROFILES[mode]` → `build_chat_mcp`/`build_resolve_mcp` → `trust_policy` →
  `project`, `scripts/spikes/60-02/lib.py` `Case.product`), cwd is the `skill-output/<id>` sandbox for the stage
  modes, writes are confined to it, and every permission request is answered by `kiro_agent_sdk.permissions.decide`.
  What a case adds on top (the probe MCP server; the sub-agent tool, rules and targets) shows in its evidence's
  `agent.tools` / `mcp_servers`, and under `additions` for the §2 cases. Negative controls: §1.1 (a known 45 s
  silence), §1.3, §4.1 and §4.4 (`analyze.py --self-test`: doctored recordings must be flagged), §1.5 (no cancel),
  §2 (an open parent that must leak) and §3 (a removed fact must be unknown; a kept one known). §1.4, §1.6, §4.2 and
  §4.3 record shapes and have no control. The superseded and invalid evidence files are listed in the spike's
  `README.md`. Prompts and documents are synthetic (`PRB_*` objects), and the
  memory store is empty (L-129). No fleet instance was touched and no fleet `genesis.db` was read.
- **Credits (metered, ADR-032):** **39.71 in total.** §1.1 stage turns 34.52 (`silence-a` 15.59, `silence-b` 17.51,
  `silence-b-singleline` 1.41, an invalid first run, see Decision 2). Everything else 5.19: `silence-control` 0.096,
  `tool-progress` 0.101, `tool-fsread-large` 0.274, `tool-mcp-reads` 0.321, `cancel-cancel` 0.103,
  `cancel-control` 0.099, `compaction` 0.652, `compaction-failed` 0.041, `stop-max-tokens-words` 0.010,
  `stop-max-tokens-digits` 0.009, `plan-turn` 0.164, `sub-a-same` 0.260, `sub-a2-text` 0.234, `sub-b-wide` 0.107,
  `sub-b2-wide-allowed` 0.354, `sub-backstop-ladder` 0.098, `sub-c-general-task-execution` 0.116, `sub-c-vibe` 0.135,
  `sub-c-semantic_reviewer` 0.104, `sub-control-open` 0.203, `rw-fork` 0.153, `rw-fork-unscoped` 0.353,
  `rw-fork-inclusive` 0.372, `rw-revert` 0.114, `rw-preamble-cut` 0.067, `rw-preamble-control` 0.051, and 0.607 for
  five runs that were replaced after a harness fix (Decision 6). `smoke` and `sub-tools-*` cost 0. The per-turn
  figures are in each `evidence/<case>.json` (`credits_per_turn`).

### Verdicts

| § | Verdict | Fixtures | Measured |
|---|---|---|---|
| 1.1 Silence | **PASS** | `stage-long-write`, `mcp-tool-silent` (control) | 10 stage-chat turns (technical_design projection): longest gap **123.96 s** (a5, writing a 55,308-byte document); per turn 67.5 / 90.2 / 2.6 / 14.2 / 124.0 / 73.5 / 123.3 / 31.4 / 4.1 / 85.0 s. Every gap over 30 s sat between the last `agent_thought_chunk` and the `Write File` `tool_call`, which arrives only when its arguments (`path` + the whole `text`) are complete. Control: a known 45 s silent MCP call measured 44.99 s. Nothing came near 600 s. |
| 1.2 Tool stall | **PARTIAL** | `mcp-tool-silent`, `mcp-progress-not-forwarded`, `fs-read-truncated`, `mcp-read-tools` | An MCP call sends `pending` → `in_progress` at its start and nothing more until `completed`. The engine sends the MCP server **no `progressToken`**, so a server cannot report progress (`sleep_progress` 30 s was silent). `read_file` of a 347,241-byte document took 0.01 s and was cut at 30,000 characters ("truncated to fit the available context"). genesis-kb reads took 0.00–0.07 s, genesis-memory 0.01–0.04 s, introspection `list_runs` 0.49 s (all on empty stores). `fs_append` took 14.2 s from its `tool_call` to `completed`. **Appian Dev MCP rows Not run:** `merge-assist-dev.appianpreview.com` had no DNS record (NOERROR, 0 answers) at 11:30 and 11:57 IST, and the QA host did not resolve either, so `get_object_code` on a large object and a read-only package export were not measured. The 720 s value is therefore not validated for the one server that matters. |
| 1.3 Turn end without a result | **PASS** (never happens) | `user-message-id` (turn frames), analysis | Across 127 prompts in 67 recorded files (60-02, 53-02, 53-07, 53-13), no turn ever sent `turn_end` without its `session/prompt` answer. The answer came ≤ 17 ms after `turn_end`/`turn_completion` (median 5 ms, n = 122). The only 2 unanswered prompts are 53-02 W5's killed process. Negative control (`analyze.py --self-test`): a real turn with its answer removed is flagged. The SDK today ends a turn on the prompt answer only; it treats `turn_end` as state. **D13's short check is not needed.** |
| 1.4 Compaction | **PARTIAL** | `compaction-mid-turn`, `compaction-failed` | One prompt over 80 % of claude-haiku-4.5's 200K window was compacted inside the same turn: `session_info_update` `summarization_started` (`{summarization: {status: "running"}}`) came 6.9 s after the prompt and `summarization_completed` (`{conversationSummary, truncated}`) 7.4 s later. The turn then ended `end_turn` at 4.3 % context. **Failed:** `_kiro/session/compact` with the session model set to an unknown id answered `{success: false}` in 2.18 s and sent no `summarization_*` frame. A failed compaction inside a turn was not reproduced. The engine code sends `summarization_failed {reason: "error" \| "canceled"}` (`tKu`, `handleSummarizationAction`), but whether such a turn is left unanswered is unmeasured. |
| 1.5 Cancel | **PASS** (measured) | `cancel-tool-keeps-running` | `session/cancel` 3 s into a 20 s MCP call: the answer was `cancelled` **0.018 s** later and the call's update was `failed`. But the **MCP server finished the call**: its marker was written 17.01 s after the cancel. A prompt sent at once was accepted and answered (`end_turn`, 0.72 s) while that call was still running. The aborted turn was metered at 0.083 credits. Control without a cancel: marker at 20 s. |
| 1.6 Stop reasons | **PARTIAL** | analysis; `stop-max-tokens-*` evidence | Seen in prompt answers: `end_turn` (108) and `cancelled` (13), plus JSON-RPC errors (-32000 / -32603, the 53-02 cases). Seen in `turn_end.stopReason`: `end_turn`, `cancelled` and `error` (1). **`max_tokens` was not produced:** both wordings on claude-haiku-5.5 were declined by the model in plain text (`end_turn`). **`refusal` not attempted:** it needs a prompt a safety classifier refuses. From the engine code: the ACP schema enum is `end_turn | max_tokens | max_turn_requests | refusal | cancelled`, the prompt handler literally returns only `end_turn`/`cancelled`, and `turn_end` may carry `stopDetails`. |
| 2 Sub-agents | **PASS** (2.2 PASS; 2.3 PASS except per-sub-agent credits) | `subagent-allowed`, `subagent-text`, `subagent-denied-rule`, `subagent-denied-ladder`, `subagent-default-denied`, `subagent-child-permission` | See §2 below. |
| 3 Rewind / regenerate / fork | **PASS** | `session-fork-fallback`, `session-fork-load`, `checkpoint-revert`, `user-message-id` | See §3 below. |
| 4.1 Plans | **FAIL** (never sent) | `plan-absent` | No `plan` / `plan_update` / `plan_removed` frame in any of the 127 recorded prompts, including one that asked for a plan first. The engine has the schema but no emitter for a projected chat agent, so on 2.37.1 a plan is plain text only. |
| 4.2 Tool arguments | **PASS** | `mcp-read-tools`, `stage-long-write`, `fs-read-truncated`, `subagent-allowed` | Table below; the full table (142 rows) is `scripts/spikes/60-02/evidence/tool-args.{json,md}`. |
| 4.3 File writes | **PASS** | `stage-long-write` | The path and the whole content are in the frames, three times over. (1) The `tool_call` `rawInput`: `fs_write`/`fs_append` `{path, text}`, `str_replace` `{path, oldStr, newStr, replace_all}`, plus `locations[].path`. (2) The completed `tool_call_update` `content: [{type: "diff", path: "file://…", oldText, newText}]` holding the file before and after, plus `_meta.kiro.preview {file, local, original, modified (kiro-snapshot-v2:// URIs), originalContent, modifiedContent}`. (3) The client request `fs/write_text_file {sessionId, path, content}`. Not verified: that `oldText`/`newText` hold the whole file past 6,000 characters, because the evidence scrubber cuts strings there. |
| 4.4 Non-text chunks | **PASS** (none) | all | 2,555 `agent_message_chunk`, 4,115 `agent_thought_chunk` and 15 `user_message_chunk` blocks were all `type: "text"`. |

### §2 detail: the sub-agent enforcement mechanism

- **Tool:** `invoke_sub_agent`, named in the agent's `tools`. It does not appear in `_kiro/tools/didChange`, which
  lists built-in tags only; the call itself shows it. The `tool_call` has id `invoke_subagent_<id>`, title
  `Sub-agent: <name>`, `_meta.kiro {kind: "agent-subtask", agentSubtaskId}`. Its arguments sit in `rawInput`, not
  nested: `{name, prompt, explanation, contextFiles}` (the engine also reads `preset`). No batch form was seen. The
  child ends by calling `Subagent Response {response, files}`, and the result is the parent call's `rawOutput`.
- **Enforcement (2.2):** the parent projection gets two rules, `{capability: "subagent", match: ["*"], exclude:
  [<allowed ids>], effect: "deny"}` and `{capability: "subagent", match: [<allowed ids>], effect: "allow"}`. Each
  allowed target is a Genesis projection sent in the same `customAgents` batch. Results:
  - (a) `genesis-sub-same` (the parent's tools exactly) ran with no permission request.
  - (b) `genesis-sub-wide` (adds the shell and file writes) failed: "Blocked by a permission rule (deny subagent
    matching \"*\"); the user did not reject it. Source: agent-profile."
  - (c) `general-task-execution`, `vibe` and `semantic_reviewer` failed with the same message.
  - In (b) and (c) the marker file was not created and the probe server saw no call.
- **Second layer:** with only the allow rule (no deny), an unlisted target reaches the client as
  `session/request_permission` (`toolId: invoke_sub_agent`, `consent.capability: subagent`, `resource`: the target
  name). The SDK ladder finds no identity for it and answers `reject_once` (`no_identity`), and nothing ran.
- **Child trust (mechanism):** a wide target that the rule allows runs with **its own tool list**: it called the
  shell, which the parent does not have. Its shell call still reached the **parent session's** client as
  `run_command`/`shell`, and the ladder refused it with the parent's policy (`outside_policy`). Whether the engine
  consults the target's own rules (its projection carried an allow-shell rule, `match: ["**"]`) is not established:
  no case shows that rule shape auto-approving a shell call. Under a projected parent, the engine's registry holds only
  the client agents plus the bundled `semantic_reviewer`. When not denied by rule, `general-task-execution` answers
  "not found in registry".
- **Negative control:** with no rules and v2's blanket approve, the wide target ran the shell and created the marker.
  This proves the detector used in (b) and (c) can see a leak.
- **2.3 Progress:** the parent receives the input (`rawInput.name`/`prompt`), the child's `tool_call` and
  `tool_call_update` frames, its thinking (`agent_thought_chunk`, 30 in `subagent-child-permission`), its text
  (`agent_message_chunk`, 14 in `subagent-text`), and its final response. All child frames carry
  `_meta.kiro.agentSubtaskId`; the parent's own thoughts carry none. Missing: any per-child usage frame (2.5). PASS
  except credits per sub-agent.
- **2.4 Silence:** the child's frames reach the parent live, so the parent's longest gap equals the child's own
  longest tool or model silence (40.01 s for a 40 s tool). The engine aborts a child itself after
  `KIRO_SUBAGENT_DEADLINE_MS` without progress (default 3,600,000 ms; code).
- **2.5 Credits:** one `turn_completion` covers parent and child (0.260 credits in `subagent-allowed`, `usedTools:
  [invoke_sub_agent, tool_load, tool_call, tool_call, subagent_response]`). Today's sum over `turn_completion`s
  counts the child once, so there is no double counting. There is no per-child figure.

### §3 detail: the rerun mechanism that works on v3

Every prompt gets `session_info_update` `user_message_id_assigned {userMessageId}`. That id is what both methods
take.

- **`session/fork`** `{sessionId, cwd, mcpServers, _meta: {kiro: {messageId}}}` is advertised in
  `initialize.agentCapabilities.sessionCapabilities.fork._meta.kiro.messageId`. It answers `{sessionId, modes,
  configOptions}`, and its cut is **inclusive**: it keeps the exchange of `messageId` (`rw-fork-inclusive`).
  - **The fork does not take the client agent.** It lists our agent, and its answer even reports `modes.currentModeId`
    = our id, but `session/set_mode` moves it to `vibe` (`_kiro/customAgent/not_found {requestedAgent,
    fallbackAgent: "vibe"}`, `config_option_update` mode `vibe`). `customAgents` in the fork's `_meta` is ignored.
    Neither the fork's answer nor `set_mode`'s `{}` is an activation signal; only that session's
    `config_option_update` counts.
  - **The fix is the product's resume path.** In a new process, `session/load` of the forked session with the agent
    re-sent, then `set_mode`, gives `config_option_update` to our id and no `not_found`
    (`session-fork-fallback` → `session-fork-load`).
  - With that: fork A after message 1 knew AMBER-41 and not COBALT-77 (the negative control). Fork B after message 2
    regenerated message 3 ("Plorvek"); asked, it knew both codewords and the new word but not the old one
    ("Vorplin"). The original, loaded afterwards, replayed all 3 prompts and was untouched. A loaded fork's first turn
    cost 0.040 credits at 0.55 % context.
- **`_kiro/checkpoint/revertMultiple`** `{sessionId, messageId}` (not in `extensionMethods`) cuts the same session
  back to *before* `messageId` (exclusive) and answers `{success: true, affectedFiles: [], totalFiles: 0}`. The
  agent stayed active, the removed fact was gone, and the next turn cost 0.040 credits. It refuses while a turn runs,
  and it restores files the agent's tools wrote after that message (engine code: `affectedFiles` from snapshots).
- **The preamble fallback** (`session/new` + `_build_preamble` of the kept prefix) works: it knew AMBER-41 only; the
  control with both exchanges knew both. The priming turn cost 0.067 credits at 0.55 % context.

### §4.2 tool-argument table (for 60-08's title function)

A built-in tool's arguments are in `rawInput` (not nested) and its `tool_call` also has `locations[].path`. An MCP
tool's arguments are in `rawInput.arguments`, with `rawInput.tool_id` = `server::tool` (L-114). Titles of the shell
and of a sub-agent call are written by the model (one shell call was titled "Create the sub-marker file"), so build
titles from the arguments, never from `title`. Source: **wire** = recorded here; **schema** = the Genesis server's
`inputSchema`; **source** = the installed Dev MCP's functions (parsed, not run; not on the wire, env down). The model
may also send an argument the schema does not name (it called `get_object_detail` with `name` when told to); a title
function must tolerate that.

| Tool | Source | Arguments | Names the file / document / object | Search text | App scope |
|---|---|---|---|---|---|
| `read_file` | wire | path, offset, limit | `path` | — | — |
| `list_directory` | wire | path, depth, explanation | `path` | — | — |
| `fs_write` / `fs_append` | wire | path, text | `path` | — | — |
| `str_replace` | wire | path, oldStr, newStr, replace_all | `path` | — | — |
| `invoke_sub_agent` | wire | name, prompt, explanation, contextFiles | `name` (the target agent) | — | — |
| `Subagent Response` (child's last step) | wire | response, files | — | — | — |
| `execute_bash` (no chat mode has it) | wire | command, description, run_in_background | — | — | — |
| `Tool Load` (engine step, L-114) | wire | tool_ids | — | — | — |
| `@genesis-kb/search_objects`, `search_bundles` | schema + wire | query, app_name, object_type / bundle_type, limit | — | `query` | `app_name` |
| `@genesis-kb/get_object_detail`, `get_orphan` | schema + wire | object_uuid, app_name | `object_uuid` (UUID: show by name only when the KB confirms it, L-095) | — | `app_name` |
| `@genesis-kb/get_object_code`, `get_dependencies`, `get_transitive_dependencies` | schema + wire | object_name, app_name (+ direction, edge_types, max_hops) | `object_name` | — | `app_name` |
| `@genesis-kb/get_entry_points_for_object` | schema | object_uuid, object_name, app_name | `object_uuid` / `object_name` | — | `app_name` |
| `@genesis-kb/get_dependency_path` | schema | from_name, to_name, app_name, direction, max_hops | `from_name` → `to_name` | — | `app_name` |
| `@genesis-kb/get_dependents_batch`, `get_precedents_batch` | schema | object_uuids, app_name | `object_uuids` (a list) | — | `app_name` |
| `@genesis-kb/get_bundle` | schema | bundle_id, app_name, object_type, limit | `bundle_id` | — | `app_name` |
| `@genesis-kb/get_document` | schema + wire | document_id | `document_id` | — | — |
| `@genesis-kb/list_documents`, `search_documents` | schema | app_uuid (+ query, limit) | — | `query` | `app_uuid` |
| `@genesis-kb/list_applications`, `get_app_overview`, `get_shared_objects`, `get_hub_objects`, `list_orphans` | schema + wire | app_name, object_type, limit / top_n / min_bundles | — | — | `app_name` |
| `@genesis-memory/search_memory`, `get_personal_memory` | schema + wire | query, scope, entity_refs, types, top_k | — | `query` | — |
| `@genesis-memory/get_entity`, `get_entity_memories`, `get_related_entities`, `get_relationships` | schema + wire | entity_ref, entity_kind (+ top_k, depth, rel_type, current) | `entity_ref` | — | — |
| `@genesis/get_run`, `get_run_steps`, `get_run_events` | schema | run_id (+ kinds, limit) | `run_id` | — | — |
| `@genesis/list_runs`, `list_failures`, `list_workflows`, `get_workflow`, `integration_health`, `platform_stats` | schema + wire | limit, status, workflow / id / (none) | `id` (workflow) | — | — |
| `@genesis-control/*` read tools (copilot) | schema | run_id / workflow_id / (none) | `run_id` / `workflow_id` | — | — |
| `@genesis-resolve/*` (Resolve) | schema | node, after_seq, kinds, limit / action, params, rationale | `node` | — | — |
| `@appian-dev/get*` by UUID (23 tools) | source | uuid (+ version, expressionFilePath, savePath, testCaseUuid, field_name, expand, includeMetadata) | `uuid` | — | — |
| `@appian-dev/getApplication`, `listApplicationObjects` | source | appUuid (+ objectTypes) | — | — | `appUuid` |
| `@appian-dev/list*` in an app (17 more tools, e.g. `listExpressionRules`, `listRecordTypes`, `listAgents`) | source | appUuid, query / name (+ uuids), limit, offset | `name` / `uuids` where given | `query` | `appUuid` |
| `@appian-dev/listApplications`, `listObjects` | source | query (+ types, lastModifiedBy/From/To, appUuid, limit, offset) | — | `query` | `appUuid` (listObjects) |
| `@appian-dev/list*` of one object (`listRecordType*` ×5, `listObjectVersions`, `listRecordData`, `listFolderContents`, `listGroupMembers`, `list*TestCases` ×2) | source | uuid (+ limit, offset, directOnly, memberType) | `uuid` | — | — |
| `@appian-dev/getProcessModelNode`, `listProcessModelNodes` | source | processModelUuid (+ nodeId) | `processModelUuid` | — | — |
| `@appian-dev/getProcessModelNodeTypeSchema` | source | type, referenceUuid, formInterfaceUuid | `referenceUuid` | — | — |
| `@appian-dev/getObjectDependents` | source | object | `object` | — | — |
| `@appian-dev/getConnectedSystemType`; `getDevMcpVersionInfo`, `listConnectedSystemTypes`, `listMyTasks`, `listProcessModelFolders`, `listProcessModelNodeTypes` | source | typeId; (none) / limit, offset | `typeId`; — | — | — |
| `@appian-dev/validateExpression` | source | expression, bindings, isInterface | — | — | — |
| `@appian-dev/validateDesignObject` | not found | (no function of that name in the installed source) | — | — | — |
| `@appian-dev/run*TestCase(s)`, `testInterface`, `testProcessModel`, `testRule` | source | uuid (+ testCaseUuid, inputs, timeoutSeconds, …) | `uuid` | — | — |

### For 60-05 (turn engine, limits)

1. **Silence 600 s (D13): keep it.** The measured maximum is 124 s across 10 heavy stage turns. The silence before
   a large `fs_write` grows with the document (a 55 KB write took 124 s), so 600 s means a single write roughly 4–5
   times larger. One caution from the engine code, not seen on the wire: a model-stream idle watchdog
   (`KIRO_STREAM_IDLE_WARN_MS` 60 s, `KIRO_STREAM_IDLE_TIMEOUT_MS` 300 s, behind
   `KIRO_FEATURE_STREAM_IDLE_WATCHDOG_ENABLED`). If it is on, the engine would end a silent model stream itself
   before Genesis's check fires.
2. **Tool stall 720 s: progress cannot reset it for MCP tools.** The engine passes no `progressToken` and sends no
   update while an MCP call runs, so the check sees an MCP call as silent from `in_progress` to `completed`. The value
   is unvalidated for the Appian Dev MCP (Not run). Measure the Dev MCP before the 60-12 live acceptance, or ship 720
   s knowing that a longer legal export would be cut. While a sub-agent runs, its child's frames arrive, so treat
   `invoke_sub_agent` like any running turn. The engine's own 1 h child deadline sits above every Genesis value.
3. **No "ended without a result" check (D13 §1.3 = never).**
4. **Compaction:** key the 60 s check on `summarization_failed`, whose shape is known from code only. Read
   `summarization_started` / `summarization_completed {conversationSummary, truncated}` for the compaction card.
   Manual `_kiro/session/compact` failing answers `{success: false}` with no status frame, so treat that answer as
   the failure.
5. **Cancel:** the engine acknowledges in ≤ 20 ms and is idle at once (the next prompt is accepted), but an MCP call
   already running finishes its work. The limit card's "wait until the session is idle" should say that a tool call
   that already started may still finish (e.g. "a tool that was running may still complete its work").
6. **Stop reasons:** prompt answers carry only `end_turn` / `cancelled`. `turn_end` (today dropped as state)
   carries `stopReason` (`end_turn` / `cancelled` / `error`) and optional `stopDetails`. Map every value in the
   schema enum defensively (`max_tokens`, `max_turn_requests`, `refusal`), unseen on 2.37.1, and read `turn_end`,
   not only the answer.
7. **Frames the SDK drops today** (`updates.translate` → state, pinned by `test_60_02_fixture_folds_as_recorded`):
   `user_message_id_assigned`, `turn_start`/`turn_end`, `focus_update`, `summarization_*`,
   `pending_interaction`/`interaction_resolved` (around a permission request). Add a parser for the ones 60-05 needs,
   with these fixtures.

### For 60-07 (sub-agents)

1. **Projection:** add `invoke_sub_agent` to `tools`, plus the two `subagent` rules (deny `*` except the allowed ids;
   allow them). Send each allowed target in the same `customAgents` batch. The SDK cannot express any of this today:
   `TrustPolicy` has no sub-agent entry, `tool_ids.rule_capabilities()` lacks `subagent`, and the fake engine's D19
   check must learn both. A fail-closed default (no allowed ids) is just the deny rule.
2. **Targets must be projected with tools ⊆ the parent's and the same rules.** A target runs with its own tool list
   (`subagent-child-permission`), and what stopped its shell was the client ladder judging the request with the
   parent's policy. In copilot mode (`ask`), a child's request would reach the person's confirm card. Decide whether
   that is allowed.
3. **Keep the ladder's backstop:** `invoke_sub_agent` requests have no identity and are refused. A child's own tool
   requests do arrive with an identity (`run_command` → shell) and are judged by the parent's policy.
4. **Display:** split by `_meta.kiro.agentSubtaskId` (the parent's own call has `kind: agent-subtask`). Today the
   SDK folds the child's text and thinking into the reply
   (`test_60_02_subagent_child_frames_are_ordinary_tool_calls_today`,
   `test_60_02_child_thinking_reaches_the_parent_tagged`). Show input, thinking, tool calls, text and the final
   response.
5. **Credits (D10 (8)) cannot be per sub-agent.** Only the turn total is metered, and it includes the child. Show the
   turn total with its provenance and no per-child figure (ADR-032: never estimate). Say so in ADR-101.

### For 60-08 (chat actions)

1. **Rerun mechanism = `session/fork` + `session/load`, fail closed.**
   - Fork at the `userMessageId` of the **last message to keep** (the cut is inclusive), with no `customAgents`
     needed.
   - Then `session/load` the new session with the agent re-sent, `set_mode`, and require ADR-086's activation for
     *that* session before any prompt: a `config_option_update` for it with our id and no `not_found`. A fork alone
     falls back to `vibe`, which has every built-in, while its answer's `currentModeId` still names our agent; do not
     read activation from that answer.
   - Rewind to message *n* or edit-and-resend message *n* = fork at *n − 1* (and send the edited text). Regenerate
     reply *n* = fork at *n − 1* and resend message *n*. Fork = the same, with the original kept.
   - Cutting before message 1 = `session/new`.
   - Tested with the load in a new process only; whether the same process can load the fork (it already holds it
     open) was not tested.
2. **Do not use `_kiro/checkpoint/revertMultiple`.** It is unadvertised (D15), it rewrites the session in place
   (no versions), and it restores files written by tools after the message, which contradicts D8/D9. The preamble
   fallback remains for a failed fork or load.
3. **Titles:** use the table above. Take built-in paths from `rawInput.path` (or `locations[0].path`) and MCP
   arguments from `rawInput.arguments`. Never use the title.
4. **File copies / diffs:** each completed write carries `diff` content with `oldText`/`newText` and a
   `_meta.kiro.preview`. The per-turn copies still give the before/after state independently of these frames (and of
   whether they hold the whole file, not verified past 6,000 characters).

### Tests

- `cd genesis/packages/kiro-agent-sdk && ../../.venv/bin/python -m pytest -q` → **344 passed** (302 at v0.86.1). This
  adds 19 fixture parses (`test_v3_fixtures.py`) and 19 `test_60_02_fixture_folds_as_recorded` cases plus four
  named tests in `test_v3_replay.py`: child frames as plain `ToolCall`s, child thinking tagged with
  `agentSubtaskId`, a fork inactive until loaded (and its answer's misleading `currentModeId`), and refusals naming
  their layer. `ruff check src tests` → clean. `ruff check scripts/spikes/60-02` → clean (outside CI's scope).
  `analyze.py --self-test` → PASS (three doctored recordings flagged).
- The guard `test_every_fixture_has_a_replay_test` now counts 30 + `len(PROBE_60_02)` (49 fixtures).
- No SDK source change (`git diff 892cccb4 -- packages/kiro-agent-sdk/src` is empty).

### Review

- Round 1 (`reviews/60-02-review.md`, base `892cccb4`, commits `9dd7d634` + `86b141c0`): **NEEDS_CHANGES**, no
  blockers. M1: child thinking does reach the parent (30 tagged thought chunks in `subagent-child-permission`) while
  the As built said none was seen. m1: the fork answer's `currentModeId` trap. m2: invalid evidence unmarked and the
  `additions` wording. m3: no control for the plan / non-text verdicts. m4: an uncontrolled claim about the child's
  own rules. Nits n1–n3. All fixed in `101b268b` and in this As built (fork activation check moved into
  `lib.Case.session`; `analyze.py --self-test` now covers plans and non-text blocks; README lists the superseded
  evidence).
- Round 2 (same report, commit `101b268b`): **SHIP**. Every round 1 finding fixed; gates re-run green (344 passed,
  ruff clean, `--self-test` PASS, no SDK source change). Optional nits n4 (Decision 3 named the wrong file) and n5
  (a fixed 1 s wait after `set_mode` instead of polling) fixed in `49f34d3e` and this text; `smoke` re-run at 0 credits
  with the polling check active.

### Decisions / deviations

1. **Additions to the product shape:** the probe MCP server (`echo`, `sleep`, `sleep_progress`, `marker_sleep`,
   `lookup_object`) and, for §2, the sub-agent tool, the two `subagent` rules and two target agents. They show in each
   evidence's `agent.tools` / `mcp_servers` (and `additions` for §2). Nothing in the real projection was removed.
2. **The first `silence b` run was invalid** (1.41 credits): its source document was one line, `read_file` stops at
   30,000 characters with no way to page past it by line, and the model refused to write. It is kept as
   `silence-b-singleline`. The rerun used a multi-line document like real stage documents.
3. **The first two fork runs prompted two `vibe` forks** (`rw-fork-unscoped`, `rw-fork-inclusive`, 0.73 credits).
   The 53-02 driver's `wait_mode` matched the original session's `config_option_update` and so reported the forks
   active. This was a harness defect against L-113; no tool ran in those forks (0 tool calls, 0 permission requests).
   Activation is now checked per session (`lib.py` `scoped_active` / `wait_active`, used by `Case.session` and the
   fork cases), and an inactive fork is never prompted. The
   inclusive-cut finding comes from those runs' conversation content and is confirmed by `session-fork-load` (one
   replayed prompt after a fork at message 1).
4. **Compaction ran on claude-haiku-4.5 (200K window)**, not the default claude-sonnet-5.5 (1M window, about 800K
   tokens to reach 80 %), to keep the cost to 0.65 credits. **`max_tokens` was tried on claude-haiku-5.5** for cost.
   `refusal` was not attempted.
5. **Detectors fixed before final runs:** the first `sub-b`/`sub-c` judgement counted the parent's own call (it
   carries `agentSubtaskId`) as a child tool. The first `silence-control` bar was ≥ 45 s against a measured 44.99 s.
   The first `sub-control` target (`general-task-execution`) could not fail because it is not in a projected
   parent's registry. All were rerun (0.607 credits, figures from the run logs).
6. **The fixtures keep `agent_thought_chunk` frames** (53-02 dropped them), so 60-05/60-10 can build the thinking
   block from real frames; the content is synthetic. `make_fixtures.py` reuses the 53-02 recorder's helpers and file
   format with its own registry, and no 53-02 fixture changed.
7. **§1.2's Appian Dev MCP rows are recorded as Not run, never passed (L-110).** Re-run `probe.py` with a Dev MCP case
   once the dev environment resolves. The case is not written yet, because it needs the env-scoped credentials
   (ADR-048) from an instance store.

### Lesson candidates

- **Check activation per session, never "any session in this process":** a probe driver's mode wait matched another
  session's frames and two forks the engine had moved to `vibe` were prompted (extends L-113 / L-117 (6) to harness
  code).
- **`session/fork` drops the client agent:** after any call that creates a session (new, load, **fork**), require the
  activation signal for that session; on v3 only `session/new` and `session/load` take `customAgents`.
- **On v3 a `cancelled` answer is not a stopped tool:** the engine acknowledges in milliseconds while an MCP call runs
  to its end, and MCP calls report no progress (no `progressToken` is sent).

### Code-map changes

- `genesis/scripts/spikes/60-02/`: `lib.py` (the product's shapes on the 53-02 driver), `probe.py` (cases),
  `probe_mcp60.py`, `analyze.py`, `tool_table.py`, `engine_grep.py`, `make_fixtures.py`, `README.md`, `evidence/`.
- `packages/kiro-agent-sdk/tests/fixtures/v3/`: 19 new fixture pairs (49 in all). `tests/test_v3_replay.py`:
  `PROBE_60_02` and the 60-02 fold tests.

## Context manifest

```toml
areas    = ["sdk-acp", "chat"]
adrs     = ["ADR-031", "ADR-032", "ADR-045", "ADR-086"]
lessons  = ["L-044", "L-113", "L-114", "L-117", "L-129"]
code     = ["genesis/scripts/spikes/60-02/**", "genesis/packages/kiro-agent-sdk/tests/fixtures/v3/**", "genesis/packages/kiro-agent-sdk/tests/test_v3_fixtures.py"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-01-findings.md", "tracker:specs/phase-53-kiro-sdk-v3/53-07-chat-backend.md", "tracker:specs/backlog/kiro-cli-3x-reverify.md"]
```
