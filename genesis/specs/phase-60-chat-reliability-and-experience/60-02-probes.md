# 60-02 — Probes on kiro-cli 2.37.1: limits, sub-agents, rewind and the frames the new chat needs

> **Status:** SPEC-DRAFTED 2026-12-26. Repo: genesis (`scripts/spikes/60-02/`, recorded fixtures under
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

_(genesis-dev: base commit, each verdict with fixture names and numbers, the tool-argument table (§4.2), and the
"for 60-05 / 60-07 / 60-08" notes.)_

## Context manifest

```toml
areas    = ["sdk-acp", "chat"]
adrs     = ["ADR-031", "ADR-032", "ADR-045", "ADR-086"]
lessons  = ["L-044", "L-113", "L-114", "L-117", "L-129"]
code     = ["genesis/scripts/spikes/60-02/**", "genesis/packages/kiro-agent-sdk/tests/fixtures/v3/**", "genesis/packages/kiro-agent-sdk/tests/test_v3_fixtures.py"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-01-findings.md", "tracker:specs/phase-53-kiro-sdk-v3/53-07-chat-backend.md", "tracker:specs/backlog/kiro-cli-3x-reverify.md"]
```
