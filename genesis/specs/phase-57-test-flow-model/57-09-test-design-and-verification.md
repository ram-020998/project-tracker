# 57-09 — Test Design (screen-first scenarios, target screens) and story verification (binding, check-only scripts)

> **Status:** SPEC-DRAFTED 2026-12-02. Repos: genesis-workflows (`workflows/test-design-analysis/**`,
> `workflows/story-verification/**`, `skills/genesis-test-authoring/SKILL.md`), genesis (`kb/testdesign.py`,
> `services/testdesign_stage.py`, `chat/story_verification_finalizer.py`, `api/testdesign.py` for `target_screen`).
> Parent: `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-08.

## 1. Test Design: screen-first grouping (D6, D7; ADR-078 amendment)

- `compose_scenarios_prompt` (`workflows/test-design-analysis/graph.py:1388`) changes from "an end-to-end flow a tester
  runs" to: *a scenario groups the cases a story's change needs verified, preferably all on one screen; split by
  screen; a hand-off check is an ordinary case on the screen where it is verified; never add `e2e-N` cases*. The rule
  "every case in at least one scenario" stays; "at least 2 steps" becomes "at least 1 step" (a one-screen change may
  have one case).
- The verify critic checks the new rule (cases of one scenario share a target screen unless the scenario says why).
- Program invariants (graph.py ~695-730) adjust to the step-count change.
- Existing finalized scenarios are not rewritten (D12); a top-up run uses the new rule.

## 2. Target screen on every case (D11)

- `design_cases_prompt` asks for `target_screen: {name, objects: [KB object refs]}` per case; objects follow L-095
  (UUID only when the KB confirms it). Finalize stores it in `kb_test_cases.target_screen_json` (57-05 §2; the column
  exists, NULL by default) through the testdesign store, and it is added to the case DTO and the web types.
- `PATCH /test-cases/{id}` accepts it (57-06); the case page shows it (57-11).

## 3. Story verification: binding and check-only scripts (D11, D13, D19)

- The `author` agent (`workflows/story-verification/graph.py:776-802`) gets the graph snapshot (screens, states,
  fingerprints, KB objects resolved from stubs) as files (L-042). Its exploration may use the read-only
  `apwt fingerprint --json` on its program-opened session: add `fingerprint` to Genesis's apwt subcommand allowlist and
  to the `genesis-test-authoring` skill (57-04 As built §6.10 found neither lists it), with a bypass and a positive
  corpus for the guard (L-088).
- For each case it proposes `at`, `effect` (default `unknown` unless the checks clearly only read or navigate),
  `data` (overrides of recorded inputs) and `fixtures`, and writes a **check-only** `defineCase` (no navigation, no
  route).
- **Program check:** the proposed state's screen resolves (via its stubs, 57-05 §6) to KB objects; they must overlap the
  case's `target_screen.objects`; on disagreement or when no state fits, the workflow pauses at a gate whose prompt is
  built from that state (L-106): *confirm the proposed state*, *pick another*, or *leave unbound*.
- A case with no fitting state stays **unbound**: no script, outcome Unverified, with *Record from the nearest known
  state* (57-07 §1) offered from the gate and the case page.
- Reliability trio on the author node (ADR-011) and the standard escalation gate (ADR-089) unchanged.

## 4. Verification results (ADR-084 amendment)

- Verification runs the story's scenarios through the orchestrator (57-08 §4). The finalizer reads `status` today
  (57-06 §4.4 consumer list); it must read `outcome`/`cause` from `kb/result_outcomes`. **From 57-08 §8.11:** the
  execution reads `blocked` for Unverified and Stale results, so map Blocked, Unverified **and Stale** to the gate.
- **Author guidance for case scripts (57-08 §8.2, §8.8):** declare `effect` (only read-only cases share an instance
  and can be depended on); `depends_on` only on a read-only case; route values via `data`; there is no "creates"
  marker, so the plan's request cost is an upper bound. Put this in the `genesis-test-authoring` skill and the author
  prompt.
- Mapping: all Passed → Done; any Failed (assertion/product) → Implementation; any Blocked or Unverified, none Failed →
  the gate (never Implementation), with the causes listed; Stale → the gate with "revalidate". The finalizer stores the
  terminal state before announcing it (L-093) and records the run's final status (L-120).

## 5. Tests and gates

Prompt/critic fixtures (feature 6's real shapes, scrubbed): screen-first grouping, no `e2e-N`, target screens; binding
check (agree, disagree → gate, none → unbound); finalizer mapping table; genesis-workflows `validate_library` +
`pytest`; genesis `pytest`, `ruff`.

## 6. As built

*(genesis-dev fills: commits in both repos, prompt diffs, gate shape, mapping, decisions, notes for 57-11/57-12.)*

## Context manifest

```toml
areas    = ["features-stages", "browser-testing"]
adrs     = ["ADR-078", "ADR-079", "ADR-084"]
lessons  = ["L-042", "L-064", "L-076", "L-083", "L-093", "L-095", "L-106", "L-115", "L-120"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/adr-drafts.md", "tracker:specs/phase-49-test-design/49-01-findings.md"]
code     = ["genesis-workflows/workflows/test-design-analysis/**", "genesis-workflows/workflows/story-verification/**", "genesis-workflows/skills/genesis-test-authoring/**", "genesis/genesis/kb/testdesign.py", "genesis/genesis/services/testdesign_stage.py", "genesis/genesis/chat/story_verification_finalizer.py", "genesis/genesis/api/testdesign.py"]
upstream = ["57-05", "57-06", "57-08"]
```
