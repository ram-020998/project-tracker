# Review 60-07 — base fdb91cc7, change d0d8f3f9 (genesis-review, 2026-12-28)

What this change does: every chat agent now lists Kiro's `invoke_sub_agent` tool and has exactly one allowed sub-agent,
`genesis-sub-<x>`. That target is a projection of the parent's own profile, minus the copilot's `@genesis-control`
tools and Resolve's `propose_action`. It is sent in the same `customAgents` batch, and the parent's two `subagent`
rules deny every other agent. The SDK splits a child's frames from the parent's (`subagent_frame`), keeps child text
out of `ResultMessage.result`, and counts child frames as progress of the parent call. The app maps child frames to
`subagent.started|update|ended`, stores one JSON record per child under `<state>/chat-sessions/<sid>/subagents/`, and
serves it at `GET …/subagents/{child_id}`.

Repo state: HEAD = `d0d8f3f9` (resolved), tree clean. The 60-04 contract edits in project-tracker are uncommitted
(`60-04-api-and-websocket-contract.md`, +12/−5). They match `wire.py` and `web/src/types/chat.ts`: §3.3 frames carry
`parent_tool_call_id`, §4.2 `subagents: [child_id…]`, §4.7 `parent_tool_call_id` + `text`, plus the "For 60-07" note.

## Checklist

Spec-manifest rules (ADR-010/029/031/032/033/034/086; L-017/094/113/114/116/117):

- [OK] ADR-010 — bulk stays out of state and chat. Child text, thoughts and tools go to a per-child file
  (`subagents.py` `write_record`). The reply's `meta.subagents` and `PartialReply.subagents` carry ids only
  (`turns.py` `_store`, `snapshot`). Tested by `test_the_allowed_target_runs_and_its_record_matches_the_recording`
  (`meta.subagents == [cid]`, record on disk = GET body).
- [OK] ADR-029 — the target's trust is `node.tools ∩ allowlist`, and never wider than the parent's.
  `TrustPolicy.__post_init__` refuses a wider target through `wider_parts`, which compares built-ins, MCP tools in the
  `@server/tool` form (`mcp_covers`), approvals, mode, and a sub-agent tool of the target's own.
  Tested by `test_a_wider_target_is_refused` and `test_a_wider_target_cannot_be_built`.
- [OK] ADR-031 — chat stays read-only and fail closed.
  - Every mode gets one target. The rule pair is deny `*` except the target id, then allow the target id
    (`agent_spec.subagent_rules`).
  - No mode gets the shell. `test_every_mode_projects_one_target_no_wider_than_its_parent` walks all `PROFILES` and
    asserts `execute_bash` is in neither agent.
  - The negative controls (L-117) are `subagent-denied-rule` (wider target), `subagent-default-denied` (`vibe`), and
    `test_the_rule_denies_every_agent_but_the_targets`. That last test covers `general-task-execution`,
    `semantic_reviewer` and `context-gatherer` with a model of the engine's rule matching, not a recording (see Not
    checked).
- [OK] ADR-032 — no per-child credits. Records are always `credits: null, provenance: "unavailable"`, and the turn
  total is the one metered `turn_completion`. Asserted in the record test (`disk.credits is None`) and in
  `test_a_sub_agent_cut_by_stop_…` (`end["credits"] == METERED["credits"]`).
- [OK] ADR-033 — no child request can reach the person's confirm card.
  - `_withheld` (`mode_profile.py:312`) removes every `@genesis-control` tool from the target. The walk's copilot
    branch asserts it.
  - The new SDK backstop (`permissions.py:191`) refuses, as `NOT_CONFIRMED`, any ask-mode request whose correlated
    call carries a child `agentSubtaskId`, without calling `on_permission`.
  - `test_a_childs_ask_request_never_reaches_the_person` covers it, with a positive control (the same request from the
    parent's own call is asked).
  - The copilot's own confirms are unchanged.
- [OK] ADR-034 — the target has the parent's `resources` and works in the parent's `cwd`. The sandbox modes assert
  `batch[1]["resources"] == batch[0]["resources"] and opts.cwd == opts.fs_write_root`. The records live in
  `chat_sessions_dir`, outside the agent's writable `skill_output_dir`.
- [OK] ADR-086 — Kiro's own agents are never targets. `test_a_target_never_names_an_engine_agent` checks that target
  ids pass through `agent_id_for`, and the deny rule refuses the reserved mode ids. Skills come only from the parent's
  `skill_dirs` (`project_agents`). Activation is still checked on the parent's id (`_after_session`, unchanged).
- [OK] L-017 — allowlists use the namespaced `@server/tool` form. The target's MCP list is a subset of the parent's
  reads (`subagent_target`), and nothing is trust-all.
- [OK] L-094 — I listed every consumer.
  - `trust_policy` has one caller (`manager.py:400`); `project` is used only by the client through `project_agents`.
  - `PartialReply` is built in one place (`turns.py:294`), and its new required `subagents` field is set there.
  - The web types, both shape fixtures and `phase60-contract.test.ts` are updated.
  - The tests whose expectations moved are `test_resolve`, `test_chat_manager`, `test_chat_v3_engine`,
    `test_v3_trust` and `test_v3_replay.policy_for`. None was weakened; each now also asserts the target.
  - Gap: the three `session.new/load` call sites are covered only in part (m1).
- [OK] L-113 — trust stays the projected agent. The target is a projected agent in the batch, not a flag. The parent's
  activation check is unchanged.
- [OK] L-114 — identity comes from `_meta`. The parent call is found by `_meta.kiro.kind == "agent-subtask"` or the
  `invoke_subagent_` id prefix, and child frames by `_meta.kiro.agentSubtaskId`.
  - The child's last step is named by its engine title "Subagent Response" with no `kind` (`tool_ids.builtin_tool_name`).
    This is display only: it is checked only on frames already tagged as a child's, and it only fills `run.output`
    when that is still empty.
  - Permission identity is still read only from the request's `_meta` (`identify`).
- [OK] L-116 — the trust set is tested against the real registry and real projection. The walk projects each mode on
  the real `mode_profile` and passes both agents through `fake_engine.schema_problems` + `genesis_problems` +
  `batch_problems`. `_clean` asserts the fake engine logged `agent_checked` for both agents of the real batch.
- [OK] L-117 — the product's own shapes are replayed. The six `subagent-*` recordings run through the real SDK client
  and the manager with the product batch, with negative controls and a bypass corpus (`BYPASS`, 12 cases).
  `test_the_walks_check_can_fail` checks that the checker itself can fail.
  - Gap: the shapes 60-02 never recorded remain unprobed (m2).

Other lines `genesis-ctx check` listed:

- [OK] L-093 — each record is stored before its frame, and every running child is ended `cancelled` and stored inside
  `_store`, before `turns.finish` and `turn.ended` (`turns.py` `_end_subagents`).
  `test_a_sub_agent_cut_by_stop_…` asserts `ended.seq < turn.ended.seq` and `records_at_end == [[f"{cid}.json"]]`.
- [OK] L-128 — `session_dir` accepts only one plain path segment (`_SEGMENT`, plus explicit `.`/`..` refusal), and
  `child_id` must match `^s-[0-9a-f]{12}$`. Tested by `test_a_session_folder_is_one_plain_segment` (7 bad ids) and
  `test_a_record_needs_a_child_id`.
- [OK] L-103 — the records do not outlive their session. `delete_session_dir` runs in the only session-delete path
  (`ChatManager.delete_session`; `ChatSessionStore.delete` has no other caller). Tested by
  `test_the_session_folder_goes_with_the_session`.
- [OK] L-107 — every child reaches a terminal status on each path: the call ends, the turn ends (`_end_subagents`), or
  a crash, where a disk record left `running` reads `cancelled` (`ChatManager.subagent`;
  `test_a_record_left_running_by_a_crash_reads_cancelled`).
- [OK] L-109 — the 60-04 contract has one home. Wire models, TS types and fixtures are tied together by
  `phase60-contract.test.ts` (88 passed).
- [OK] L-019 / L-140 — records are written atomically (`mkstemp` in the same folder, then `os.replace`, temp file
  removed on error). Only the turn writes them, and each server has its own state dir, so no cross-process lock is
  needed.
- [OK] L-111 — no live acceptance was run here. 60-12 owns it, and this report says so (Not checked, m2).
- [OK] L-021 / L-042 / L-064 — the child's bulk goes to the record file, not the parent reply.
- [N/A] The rest of the generated list does not apply: ADR-001/002/004/005/011/012/013/019/020/021/022/023/026/027/
  028/030/035–038/040–043/045–051/053/055/059–063/065/068/069/071/073–077/080–085/087–099 and
  L-001/002/003/004/007/010/012/016/018/023–031/039/041/044–049/051/053/054/056/057/058/061/068/069/070/073/081/086–089/
  092/096/098–101/104/105/112/115/118/119/125/129–136.
  - Reason: the change is chat trust, frames and records only. It adds no workflow node, no route ordering against a
    generic route, no migration, no registry, no release, no SSE or browser code, and no UI.
  - The one new route, `GET …/subagents/{child_id}`, replaces the 60-04 stub at the same path, so L-096 does not apply.
  - ADR-028: the route is still under `/api`.

Gates (run by me at d0d8f3f9):

- [OK] SDK: `pytest -q` → **446 passed** (38 s). `ruff check src tests` → clean.
- [OK] App: `pytest -q -p no:warnings` → **3301 passed, 1 failed, 5 skipped** (23 min 18 s).
  - The one failure is `test_run_liveness::test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay`, the
    known run-SSE load flake recorded in 60-05. It passes alone (`test_run_liveness.py` + `test_chat_subagents.py` +
    `test_resolve.py` → 110 passed).
  - The `test_resolve` failure the author saw before the commit is fixed at d0d8f3f9.
- [OK] App `ruff check genesis` → clean. genesis-core → **174 passed**.
- [OK] Web: `npm run typecheck` → clean. `vitest phase60-contract.test.ts` → 88 passed. `eslint` on the two changed
  files → clean.
- [OK] Stale bundle: `vite build --outDir /tmp/60-07-static` gives a folder identical to `web/static` (`diff -rq`), as
  expected for a types-only change.
- I did not re-run the full vitest suite (2095) or the full lint; the author reported both green, and only types and
  fixtures changed.
- I did not re-run the author's six mutations: I am read-only on code. Reading the tests, each of the six would fail
  at least one named test.

## Findings

### Blockers
None.

### Majors
None.

### Minors

- m1 **No test fails if `session/load` or the Clear `session/new` stops sending the targets**
  (`packages/kiro-agent-sdk/src/kiro_agent_sdk/client.py:203`, `:223`).
  - What: the three sites now pass `agents=self._batch()`.
    `test_the_client_sends_the_whole_batch` checks only `_batch()`. The replays (`_clean`) check only the first
    `session/new`. The existing `session/load` replays in `test_v3_replay.py` use policies without targets, where
    `_batch() == [agent]`.
  - Problem: revert `connect_load` (`:203`) to `agents=[dict(self._agent)]` and every test still passes. After an app
    restart, or any reopen through `session/load`, the parent's allow rule would then name an agent the engine was
    never given. Every sub-agent call in a resumed chat would fail. It would fail closed, so this is no security risk,
    but the feature would be silently broken.
  - Fix: one SDK test. Stub `Session.new` and `Session.load` to record their `agents=`, drive `connect`,
    `connect_load` and the Clear path (`:223`) with a target policy, and assert each sent
    `["genesis-x", "genesis-sub-x"]`.
  - If skipped: a later refactor of the load path can drop the target with green CI. The first sign would come at 60-12
    live acceptance, or from a user.

- m2 **The product shapes 60-02 never recorded are unprobed, and the spike harness cannot re-probe them**
  (`scripts/spikes/60-02/lib.py:70` `Case.product`; brief decision 6).
  - What: the recordings show a target without `resources`, on `session/new`, from a read-only parent. The product also
    sends three shapes nobody recorded:
    - a target with `skill://` `resources` (the spec-style modes and Resolve);
    - the batch re-sent on `session/load`;
    - the full parent prompt plus the hint, and a target prompt of the preamble plus the parent prompt.
  - The fake engine accepts all three because they pass its schema and D19 checks. The engine's own handling of
    `resources` on a target is not measured, and neither is the deny-only no-target shape. Leaving `Case.product` as
    recorded history is reasonable, but then no session can probe these shapes.
  - Fix: no code. Add these cases to 60-12's live acceptance plan (or 60-07's As built "notes for 60-10/60-12"):
    - one sub-agent from a spec-style mode (its target has `resources`); check the child can list a managed skill;
    - one from a chat reopened after an app restart (`session/load`);
    - one from copilot; check that no confirm card appears for the child.
  - If skipped: L-117/L-111 would recur. A target shape the engine treats differently could ship having passed only
    the fake.

- m3 **The ask-mode backstop relies on the request's `toolCallId` having been seen in a tagged frame**
  (`permissions.py:191`).
  - What: the backstop reads `correlated["subtask"]`, which `ToolIndex.identity` fills from the child's earlier
    `tool_call` or `tool_call_update`. The request itself carries no `agentSubtaskId` (`subagent-child-permission.jsonl`
    line 37).
  - Problem: if the engine sends a child's `request_permission` before any frame for that `toolCallId`, `corr` is
    empty, and a copilot child's request would reach `on_permission`, the person's card. Recorded sessions always send
    the `tool_call` first (lines 35→37), so this is not a shipped bug. It does make the backstop's guarantee depend on
    frame order. It is not a blocker because the primary defence, no confirm tool in the target, holds on its own.
  - Fix: write the dependency into the docstring at `permissions.py:5–11` ("relies on the call's frame arriving before
    its request, as recorded in 60-02"). Optionally, in `ask` mode, also refuse an uncorrelated request while any
    sub-agent call of the turn is running. The session has `_turn.subtasks` for this.
  - If skipped: an engine change in frame order would quietly lose the second layer.

### Nits

- n1 `subagent_hint` (`mode_profile.py:357`) tells the parent the target "has your read tools and no more". In the
  spec-style modes and Resolve the target also has the file-write built-ins, and in copilot it has fewer than the
  parent. "has your tools, minus run control and proposals" would be accurate.
- n2 `test_60_02_child_thinking_reaches_the_parent_tagged` and `…_ordinary_tool_calls_today`
  (`test_v3_replay.py:1201`, `:1212`) still say "today". They pin `translate`'s output, which is still true, but the
  split now happens in `subagent_frame` and `Session._messages`. One sentence pointing at `test_v3_subagents.py` would
  stop a reader thinking child text still folds into the reply.
- n3 The decision to withhold `@genesis-resolve/propose_action` goes beyond the spec text. It narrows the target, so it
  is consistent with ADR-101 ("equal or narrower") and ADR-089, and it is tested in `test_resolve` and
  `test_chat_v3_engine`. Record it in 60-07's As built "decisions" and in the ADR-101 draft's Decision list, so the
  docs agent files it.

The other decisions from the brief: I agree with all of them.

- **Tool-stall clock on child frames:** it is needed. `TurnWatch` would otherwise cut the parent call at 720 s while
  the child streams. It is bounded: a silent child still stalls, as the negative control
  `test_a_silent_child_still_hits_the_limits` shows. The spec's claim that a sub-agent "needs no special allowance"
  was wrong for the tool-stall limit, so record this deviation in As built.
- **Prompt hint:** fine, given n1.
- **Target `skill_dirs` = the parent's:** correct for ADR-034/086.

## Not checked

- Live engine behaviour of the unrecorded shapes in m2: a target with `resources`, the batch on `session/load`, the
  deny-only no-target rule. 60-12 owns live acceptance (L-111). A live probe before ship is not needed, because no UI
  consumes this until 60-10 and every gap fails closed.
- The engine refusing `general-task-execution`, `semantic_reviewer` and `context-gatherer`: shown by a model of the
  engine's rule reading, not by a recording. Only `vibe` and `genesis-sub-wide` are recorded.
- The full vitest suite (2095) and the full `npm run lint`: not re-run; only types and fixtures changed.
- The author's six mutations: not re-run (read-only on code); judged from the tests.
- The 60-07 As built section: still the placeholder. genesis-dev writes it after this review.

## Verdict: SHIP

No blockers or majors, and every gate is green apart from the known 60-05 run-SSE flake, which passes alone. Fix m1
(one small SDK test) before 60-10 builds on sub-agents, put m2's cases into the 60-12 acceptance plan, and record m3,
n3 and the tool-stall deviation in As built.

---

# Round 2 — post-SHIP fix 64706c97 (base d0d8f3f9; genesis-review, 2026-12-28)

Scope (L-136): only `git diff d0d8f3f9 64706c97`. It touches 4 files, +70/−6: `genesis/chat/mode_profile.py`,
`kiro_agent_sdk/permissions.py` (docstring only), `tests/test_v3_replay.py` (docstrings only) and
`tests/test_v3_subagents.py` (one new parametrized test). It also includes the uncommitted project-tracker edit to
`adr-drafts.md` (items 6 and 7). The genesis tree was clean at 64706c97.

## Round 1 findings

- [OK] **m1, fixed.** `test_every_session_path_sends_the_targets[start|load|new_session]`
  (`test_v3_subagents.py:274`) drives the real `KiroACPClient.start`, `load` and `new_session` (`client.py:183`,
  `:196`, `:210`). The stand-ins replace only `_launch`, `_after_session` and `_system_init`, none of which builds the
  `agents=` argument. So the three `session.new/load(..., agents=self._batch())` calls run unchanged
  (`client.py:189`, `:203`, `:223`). The `_RecordingSession` records the ids each call sends, and the test asserts
  exactly one `new` or `load` with `["genesis-x", "genesis-sub-x"]`.
  - The author ran the `[load]` mutation (`agents=[dict(self._agent)]` → fail). I did not re-run it, because I am
    read-only on code. The same mutation at `:189` or `:223` would yield `["genesis-x"]` and fail its case by the same
    assertion.
  - The `new_session` case sets `c._session = s`, so `_need()`, `check_usable()`, the `_turn is None` guard and
    `close()` are all exercised. That is the real Clear path.
- [OK] **m3, accepted as documented.** The `permissions.py` docstring (lines 11–13) now states that the second layer
  depends on frame order, and that the first layer (`_withheld`, `mode_profile.py:312`) does not.
  - I checked the author's reason for not building the optional guard. `Session._turn.subtasks` is only written
    (`session.py:452`) and read (`:461`), never cleared when a child ends. A "refuse uncorrelated ask while a sub-agent
    runs" check built on it would refuse the copilot's own confirms for the rest of any turn that used a sub-agent.
    That would be a real regression for a hypothetical engine change.
  - The first layer stands alone: no target holds a confirm tool. So leaving the guard out is the right trade-off.
- [OK] **m2, no code (as agreed).** It is carried to the As built "For 60-12" notes (three live cases). I will check it
  there when the As built is written, not here.
- [OK] **n1, fixed.** `subagent_hint` (`mode_profile.py:357`) now reads "has your tools, without run control, proposals
  or sub-agents of its own". This matches `_withheld` (control tools, `propose_action`) and `_SUBAGENT_STEERING`
  (`:322`, "cannot start, stop or answer workflow runs, propose actions, or start sub-agents of your own").
  - The three tests that use the hint build their expectation from `subagent_hint(...)`, not from literal text
    (`test_chat_manager.py:159`, `:195`; `test_chat_custom_agent.py:169`, `:249`). The wording change therefore needs
    no test edit, and these tests still pin where the hint sits in the prompt.
- [OK] **n2, fixed.** Both docstrings (`test_v3_replay.py:1202`, `:1214`) now name `translate` as the layer they pin.
  They point at `subagent_frame` (`updates.py:170`) and `Session._messages` (`session.py:437`), which both exist, and
  at `test_v3_subagents.py`.
- [OK] **n3, fixed.** `adr-drafts.md` items 6 and 7 (uncommitted in project-tracker) record the withheld tools,
  including `propose_action` (ADR-089), the ask-mode refusal, and the stall-clock rule with its silent-child bound. The
  As built still has to record the decision and the stall-clock deviation from the spec text. genesis-dev owns that.

## Checklist for this diff

- [OK] ADR-031 / ADR-033: no trust or behaviour change. The only runtime edit is prompt text, and the policy,
  projection and `_withheld` are untouched.
- [OK] L-094: `subagent_hint` has one runtime caller (`manager.py:402`), and every test consumer derives the expected
  text from the function.
- [OK] L-117 / L-110: the new test runs the real client methods and replaces only the I/O seams. I accept the author's
  mutation for the claim that it fails on the bug.
- [N/A] The rest of the round 1 list: no migration, route, web, workflow, release or registry change.

## Gates (run by me at 64706c97, targeted)

- SDK: `pytest -q tests/test_v3_subagents.py tests/test_v3_replay.py tests/test_v3_trust.py` → **312 passed**;
  `ruff check src tests` → clean.
- App: `pytest -q tests/test_chat_manager.py tests/test_chat_custom_agent.py tests/test_chat_subagents.py` →
  **98 passed**; `ruff check genesis` → clean.
- Not run by me: the full SDK suite (the author reports 449), the full app suite (the author runs it after this
  review), and web (no web file changed).

## Findings (round 2)

### Blockers / Majors / Minors
None.

### Nits
- r2-n1 The test name `test_60_02_subagent_child_frames_are_ordinary_tool_calls_today` still ends in "today". The new
  docstring explains it, so this is optional. Renaming it would drop the stale word.
- r2-n2 ADR-101 draft item 6, "A child's request in `ask` mode is refused, never shown to the person", could carry
  m3's caveat in a half-sentence ("…given the child's call frame arrives first, as recorded; the withheld tools hold
  regardless"). That way the filed ADR does not overstate the second layer. This is for the docs agent, not code.

## Not checked (round 2)
- I did not re-run the m1 mutation (read-only on code); I accepted it from the author's report and the assertion.
- Everything in round 1's Not checked still applies (live shapes, m2), and 60-12 owns it.

## Verdict (round 2): SHIP

64706c97 closes m1 with a test that fails on the bug, and it records m3, n1, n2 and n3 as agreed. The targeted gates
are green. The two nits are optional.
