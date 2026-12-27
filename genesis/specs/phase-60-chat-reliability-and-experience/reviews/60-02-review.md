# Review 60-02 — base 892cccb4 (genesis-review, 2026-12-27)

What this change does: adds a throwaway probe harness under `genesis/scripts/spikes/60-02/` that drives kiro-cli 2.37.1
(`acp --agent-engine v3`) with the product's own chat projection, permission ladder and sandbox layout, and records the
evidence (`evidence/*.json(l)`, 39.71 metered credits). It cuts 19 fixture pairs into
`packages/kiro-agent-sdk/tests/fixtures/v3/` and pins today's SDK fold of them in `tests/test_v3_replay.py`
(`PROBE_60_02`, 19 parametrized cases + 3 named tests). No product or SDK source changes. Commits reviewed: `9dd7d634`,
`86b141c0` (both resolve; working tree clean).

## Checklist

ADRs
- [N/A] ADR-002 / ADR-004 / ADR-020 — no product launch path changed; the probes inject MCP servers per session
  (`lib.py` `Case.product` → `build_chat_mcp`, `probe_server` with `env` as a `{name,value}` list) and use a per-case
  Genesis-owned `KIRO_HOME`; no global Kiro config touched.
- [N/A] ADR-011, ADR-019, ADR-021, ADR-026, ADR-028, ADR-029, ADR-033, ADR-034, ADR-046, ADR-047, ADR-049, ADR-051,
  ADR-061, ADR-062, ADR-063, ADR-065, ADR-068, ADR-069, ADR-074, ADR-076, ADR-080, ADR-081, ADR-082, ADR-083, ADR-084,
  ADR-085, ADR-087, ADR-089, ADR-091, ADR-094, ADR-095, ADR-096, ADR-098, ADR-099 — no code in their scope changed (only
  `scripts/spikes/60-02/**` and SDK test fixtures/tests).
- [OK] ADR-031 — the probes run the real read-only/stage projections (`PROFILES[mode]` → `trust_policy` → `project`);
  additions are listed per case (`tools`/`mcp_servers` in every evidence file; `additions` in the sub-agent ones, see m2).
- [OK] ADR-032 — every credit figure is the metered `turn_completion` usage (`credits_per_turn` per evidence file); I
  summed `credits_total` over all 32 evidence files: 39.106 + 0.607 (replaced runs, Decision 5) = 39.71, as stated.
  §2.5 correctly says there is no per-child figure and recommends none be estimated.
- [OK] ADR-045 — compaction probed through the CLI surface (`_kiro/session/compact`, `compaction-failed.json`).
- [OK] ADR-077 — no bulk docs read by the harness; no `--trust-all-tools`.
- [OK] ADR-086 — every case starts `kiro-cli acp --agent-engine v3` under a scratch `KIRO_HOME`; `Case.session` fails
  closed unless listed + `config_option_update` to our id + no `not_found` (`lib.py:105-108`); forks are prompted only
  after a scoped activation check (`probe.py:532-588`). §3's recommendation is consistent with the evidence (see m1 for
  one omission).

Lessons
- [N/A] L-001 (the probe server env is a list, `lib.py:probe_server`), L-002, L-016 (see ADR-032), L-021, L-024, L-025,
  L-027, L-030, L-041, L-042, L-045, L-046, L-051, L-056 (tree clean, both commits complete), L-057, L-064, L-087, L-088,
  L-089, L-098, L-099, L-100, L-101, L-104, L-105, L-111, L-112, L-119, L-125, L-128, L-130, L-131, L-134, L-135, L-136 —
  nothing in their scope changed.
- [OK] L-017 / L-116 — the ladder is the real `kiro_agent_sdk.permissions.decide` with the session policy
  (`lib.py:use_ladder`); `sub-backstop-ladder.json` shows a real `no_identity` refusal, `sub-b2-wide-allowed.json` a real
  `outside_policy` refusal.
- [OK] L-044 — the installed 2.37.1 was probed; unadvertised `_kiro/checkpoint/revertMultiple` found and recorded.
- [OK] L-092 — no new `tests/__init__.py`; no non-test module or symbol named `test*` in `scripts/spikes/60-02`.
- [OK] L-110 — §1.2's Appian Dev MCP rows are recorded "Not run" (no evidence file claims them), §1.2 is PARTIAL, the
  §4.2 Dev MCP rows say "source (parsed, not run)". Nothing that did not run is marked passed.
- [OK] L-113 — `set_mode` answered `{}` on every fork (`rw-fork.json` `fork_A.set_mode`); activation is read from the
  scoped `config_option_update`; the final `rw-fork` run never prompted an inactive session (below).
- [OK] L-114 — MCP args read from `rawInput.arguments` + `tool_id` (`lib.py:correlated`, `make_fixtures.py:sdk_facts`,
  pinned in `test_60_02_fixture_folds_as_recorded`).
- [OK with m3] L-117 — product projection, real ladder, `skill-output/<id>` cwd for `cwd_sandbox` modes, one case per
  process (every `@case` builds its own `Case` → its own `kiro-cli`), negative controls for §1.1, §1.3, §1.5, §2, §3.
  The absence verdicts §4.1 and §4.4 have no control (m3).
- [OK] L-129 — the LEAKS regex finds nothing in the 19 fixtures (pytest) nor in `evidence/` (I ran the same regex over
  `evidence/` by hand: no hit). A wider grep (home dirs, `.kiro/`, email, hosts, ARNs, tokens) found only Kiro's
  bundled agent prompts inside `available_commands_update` (engine text, not user data). Documents are synthetic
  `PRB_*`; the memory store is empty; the probe token is the literal `probe-token`.

Gates
- [OK] `cd genesis/packages/kiro-agent-sdk && ../../.venv/bin/python -m pytest -q` → **343 passed** in 34.8 s.
- [OK] `../../.venv/bin/ruff check src tests` → All checks passed. `ruff check scripts/spikes/60-02` → All checks passed.
- [OK] `git diff --stat 892cccb4..86b141c0 -- packages/kiro-agent-sdk/src` → empty.
- [OK] `analyze.py --self-test` → `{"self_test": "PASS", "original": [true], "doctored": [[false, true]]}`.

### Brief item 2: the fork fix
`probe.py:scoped_active` filters frames by `params.sessionId == sid` from a start index; `fork()` and `load_active()`
both use it. In the final `rw-fork.jsonl` the six `session/prompt` frames go to `<SESSION_1>` (t1–t3, the original,
active), `<SESSION_2>` (A-ask, after `process 2: load fork A`, `after_load.active = true`, modes `vibe, vibe,
genesis-chat-read-only`) and `<SESSION_3>` (B-regen, B-ask, after process 3's load, active). No prompt was sent between
`fork:A-after-t1`/`fork:B-after-t2` and process 1's close; `fork_A.active`/`fork_B.active` are false and
`fork_activates_without_load` is false. `Case.session` still uses the 53-02 driver's unscoped `wait_mode`, which is safe
only because every case opens exactly one `session/new` per process (n1).

## Findings

### Blockers
None.

### Majors
- M1 **Child thinking does reach the parent; the As built says it was never seen** (60-02-probes.md, As built: the
  opening line, the §2 verdict row, "§2 detail" 2.3, "For 60-07" item 4). What: the As built states "no thinking was
  seen … the child produced none … unverified on the wire" and grades §2.3 PARTIAL partly on that. Problem: in
  `evidence/sub-b2-wide-allowed.jsonl` the child of `genesis-sub-wide` sends **30 `agent_thought_chunk` frames, every
  one with `_meta.kiro.agentSubtaskId`**, between its `Tool Load` and its `@probe/echo` call (the parent's own thoughts in
  `sub-c-vibe.jsonl` carry no `agentSubtaskId`, so these are the child's). The committed fixture
  `subagent-child-permission.jsonl` holds them (`expected.json` `"thought_chunks": 30`), so the deliverable contradicts
  its own fixture. 60-07 would design the panel's thinking block as "unproven" and 60-05/60-10 would not plan for it.
  Fix: correct those four places (child thinking arrives, tagged by `agentSubtaskId`, fixture
  `subagent-child-permission`); restate §2.3's verdict on what is really missing (only a per-child credit figure) and
  let the spec owner decide PASS vs PARTIAL; add one assertion to
  `test_60_02_subagent_child_frames_are_ordinary_tool_calls_today` (or a sibling) that the
  `subagent-child-permission` thought chunks all carry `agentSubtaskId` and fold to `AgentThoughtChunk` today. If
  skipped: 60-07 ships a sub-agent panel without the thinking it could show, against D4 item 6, on a false premise.

### Minors
- m1 **The fork answer's `modes.currentModeId` names our agent while the session is `vibe`** (As built §3 and "For
  60-08" item 1). What: `session/fork` answered `currentModeId: "genesis-chat-read-only"`
  (`session-fork-fallback.jsonl`; `rw-fork.json` `fork_A.current_mode`) while `config_option_update` and
  `_kiro/customAgent/not_found` show `vibe`. Problem: a 60-08 implementer who reads the fork answer as the activation
  signal would prompt a `vibe` session that has every built-in. Fix: one sentence in §3 and in 60-08 item 1: "the fork
  answer's `currentModeId` is wrong; only the scoped `config_option_update` counts", and optionally assert it in
  `test_60_02_a_fork_is_not_active_until_loaded`.
- m2 **Invalid runs read as PASS in the evidence, and `additions` is not where the As built says** (`evidence/`,
  README.md). What: `rw-fork-unscoped.json` has `"result": "PASS"` although Decision 3 says that run prompted two `vibe`
  forks; `README.md` does not mark it, `rw-fork-inclusive` or `silence-b-singleline` as invalid or superseded. The As
  built says each case lists its additions "under `additions`", but only the sub-agent cases have that key; the probe
  server and its tools appear only in `mcp_servers`/`agent.tools` of the others. Problem: the scripts are meant to be
  re-run on a kiro-cli upgrade (§5), and a reader comparing results would take the unscoped run as a pass. Fix: a
  "Superseded / invalid evidence" list in `README.md` naming those three files and why; change the As built wording to
  "listed in `tools` / `mcp_servers` (and `additions` for §2)".
- m3 **Two absence verdicts have no negative control** (§4.1 Plans FAIL "never sent", §4.4 "none"). What:
  `analyze.py --self-test` proves only the §1.3 detector (a doctored turn with its answer removed). Problem: §0 asks for a
  control per result; if the plan/non-text detector had a bug (e.g. a misspelt `sessionUpdate`), both verdicts would
  still read "absent". The As built says "Every result has a negative control". Fix: extend `--self-test` with one
  doctored `plan` update and one non-text `agent_message_chunk` block and require both to be detected (offline, no
  credits); or soften the sentence to name the results that have a control.
- m4 **"The target's own allow-shell rule did not approve it" is not controlled** (§2 detail "Child trust";
  `make_fixtures.py:231` note). What: the wide target's rule is `{capability: shell, match: ["**"], effect: allow}`
  from `project()`. Problem: the evidence cannot tell "the engine ignores a child's rules" from "this rule shape does not
  match a shell command"; no case shows the same rule auto-approving a shell call in a top-level session on 2.37.1. The
  60-07 recommendation (targets' tools ⊆ the parent's, keep the ladder) is safe either way, so only the causal sentence
  is at stake. Fix: reword to "the request still reached the parent's client and the ladder refused it; whether the
  target's own rules are consulted is not established", or cite a 53-xx fixture where that rule shape auto-approves.

### Nits
- n1 `lib.py:105` `Case.session` still relies on the 53-02 driver's unscoped `wait_mode`; reuse `probe.scoped_active`
  there (move it into `lib.py`) so a future case that opens a second session in one process cannot repeat Decision 3.
- n2 `silence-control.json` `note` still says "(>= 45 s)" while the fixed bar passes 44.99 s (Decision 5); update the
  note text.
- n3 `test_v3_replay.py` `test_60_02_fixture_folds_as_recorded` re-imports `ToolIndex, translate` inside the test after
  `_fold` already does, and never checks `exp["info_kinds"]`; drop the import or assert the kinds.

## For 60-05 / 60-07 / 60-08 (brief item 6)
- 60-05: items 1–7 match the evidence (max gap 123.96 s `silence-a` a5 before a 55,308-byte write; no `progressToken`;
  cancel 0.018 s with the marker 17.01 s later; compaction started 6.88 s after the prompt, completed 7.39 s later,
  `end_turn` at 4.275 %; stop reasons 108/13 + 1 `turn_end` `error`; 122 answers ≤ 17 ms after `turn_end`). Complete
  enough.
- 60-07: items 1–3 and 5 match the evidence (rules in `sub-*.json` `agent.rules`; `sub-b-wide`/`sub-c-*` refused by
  `agent-profile` with no marker and no probe-server call; `sub-control-open` created the marker; one
  `turn_completion` with `agentSubtaskId: null` covers parent + child). Item 4 is wrong on thinking (M1).
- 60-08: items 1–4 match `rw-fork`, `rw-revert`, `rw-preamble-*` (inclusive cut, A knows AMBER-41 only, B regenerated
  "Plorvek" without the old word, original replays 3 prompts; revert answer `{success: true, affectedFiles: []}`). Add
  the `currentModeId` trap (m1).

## Not checked
- No live probe re-run (credits; the brief asked not to). Verdicts are checked against the recorded evidence only.
- `make_fixtures.py` regeneration was not run: it writes into `tests/fixtures/v3/` and I am read-only on code; the
  fixture ⇄ evidence correspondence was spot-checked (`subagent-child-permission`, `session-fork-fallback`) instead.
- §4.2's 142-row table (`evidence/tool-args.{json,md}`) was spot-checked, not read row by row.
- §4.3's claim that `oldText`/`newText` hold whole files past 6,000 characters (the author also marks it unverified).
- Fleet instances and their genesis.db were not touched.

## Verdict: NEEDS_CHANGES
Fix M1 (As built text + one test assertion). m1–m4 are small text or offline-test changes and should go in the same
pass; the nits are optional. All gates are green and no rule is violated; the only blocking issue is a §2.3 statement
the committed evidence contradicts.

---

# Round 2 — fixes in `101b268b` (genesis-review, 2026-12-27)

Reviewed `git show 101b268b` (10 files: `test_v3_replay.py`, fixture `subagent-child-permission.jsonl`, spike
`README.md`, `analyze.py`, `lib.py`, `make_fixtures.py`, `probe.py`, `evidence/{analysis,smoke}.json(l)`) and the
As built of `60-02-probes.md`. Working tree clean; HEAD = `101b268b`.

## Round 1 findings

- **M1 — FIXED.** The opening line ("the parent sees the child's input, thinking, text, tool calls and result"), the
  §2 verdict row ("2.3 PASS except per-sub-agent credits"), §2 detail 2.3 ("its thinking (`agent_thought_chunk`, 30 in
  `subagent-child-permission`) … All child frames carry `_meta.kiro.agentSubtaskId`; the parent's own thoughts carry
  none") and For 60-07 item 4 ("Show input, thinking, tool calls, text and the final response") now match the
  evidence. New test `test_60_02_child_thinking_reaches_the_parent_tagged` asserts 30 `agent_thought_chunk` frames ==
  `expected.json` `thought_chunks`, every one tagged with `agentSubtaskId`, all 30 folding to `AgentThoughtChunk`.
  The §2.3 grade is honest against the spec's own bar (§2.3 asks for credits; the only gap is the per-child figure,
  named in 2.5 and For 60-07 item 5); §2's overall PASS follows the spec's rule (2 passes, 3 PASS or PARTIAL).
- **m1 — FIXED.** §3 ("its answer even reports `modes.currentModeId` = our id … Neither the fork's answer nor
  `set_mode`'s `{}` is an activation signal") and For 60-08 item 1 ("do not read activation from that answer");
  `test_60_02_a_fork_is_not_active_until_loaded` now asserts the fork answer's `currentModeId ==
  "genesis-chat-read-only"` while the session's modes end at `vibe`.
- **m2 — FIXED.** `README.md` gains "Superseded or invalid evidence" naming `rw-fork-unscoped` (invalid despite
  `PASS`), `rw-fork-inclusive`, `silence-b-singleline`, the stale `silence-control` note and the re-recorded `smoke`.
  The As built and Decision 1 now say "`agent.tools` / `mcp_servers`, and under `additions` for the §2 cases".
- **m3 — FIXED.** `analyze.py` adds `plan_frames` (the three ACP plan kinds) and `non_text_blocks`; `--self-test`
  doctors one real `agent_message_chunk` into a `plan` update and another copy into a `resource_link` block and
  requires each to be detected while the original shows neither. Run: `{"self_test": "PASS",
  "turn_end_without_answer": true, "plan_detector": true, "non_text_detector": true, …}`. `analysis.json` now records
  `plan_frames: 0` and `non_text_blocks: {}`. The As built names the controlled results (§1.1, §1.3, §1.5, §2, §3,
  §4.1, §4.4) and the uncontrolled ones (§1.4, §1.6, §4.2, §4.3).
- **m4 — FIXED.** §2 detail "Child trust" and the fixture note (`make_fixtures.py:231`, regenerated into
  `subagent-child-permission.jsonl` line 1; only that line changed) now say the request reached the parent's client
  and was refused by the ladder, and that whether the target's own rules are consulted "is not established".
- **n1 — FIXED.** `scoped_active` moved into `lib.py`; `Case.session` calls `new_session(..., set_mode=False)`, sends
  `set_mode` itself and fails closed on `scoped_active(self.acp, sid, agent["id"], s0)` (which also folds in the
  `not_found` check). `probe.py` imports it from `lib`. `smoke.json` re-recorded: `credits_total: 0`, `modes_seen:
  ["vibe", "genesis-chat-technical-design"]`, `active: true`. No other 60-02 caller read the removed
  `mode_active`/old `activation` keys (grep of `scripts/spikes/60-02/*.py`).
- **n2 — FIXED** in `probe.py` (future runs); the recorded `silence-control.json` keeps the old text, which the README
  now flags.
- **n3 — FIXED.** The fold test asserts `sorted(kinds) == exp["info_kinds"]`; the `ToolIndex, translate` import is
  now once, at the top of the test (it is used there), instead of mid-test.

## Gates (re-run)
- `cd genesis/packages/kiro-agent-sdk && ../../.venv/bin/python -m pytest -q` → **344 passed** in 34.2 s (343 + the
  new M1 test).
- `../../.venv/bin/ruff check src tests` → All checks passed; `ruff check scripts/spikes/60-02` → All checks passed.
- `cd genesis/scripts/spikes/60-02 && ../../../.venv/bin/python analyze.py --self-test` → PASS (above).
- `git diff --stat 892cccb4..101b268b -- packages/kiro-agent-sdk/src` → empty.

## New findings

### Blockers / Majors / Minors
None.

### Nits
- n4 Decision 3 (As built line 368) still says activation is checked in "`probe.py` `scoped_active`"; it now lives
  in `lib.py` and is used by `Case.session` too. Change the file name.
- n5 `lib.py` `Case.session` waits a fixed `asyncio.sleep(1.0)` after `set_mode` before reading
  `config_option_update`, where the 53-02 `wait_mode` polled up to 5 s. It fails closed, so it is safe, but a slower
  engine on a re-run (§5, kiro-cli upgrade) would raise "agent not active" spuriously. Poll `scoped_active` until
  active or ~5 s instead. Optional; the smoke shows the update 0.086 s after `set_mode`.

## Not checked (round 2)
- No live probe run, no `make_fixtures.py` run (read-only on code; the regenerated fixture diff is one note line and
  the 344 tests pass against it). Fleet instances and their genesis.db were not touched.

## Verdict (round 2): SHIP
Every round 1 finding (M1, m1–m4, n1–n3) is fixed in `101b268b` and the As built, with tests or offline controls
where asked. All gates green, no SDK source change. n4 and n5 are optional text/harness tidy-ups.
