# Review 56-11 — genesis-workflows base 2017afb (v0.28.0), change b4990ba (genesis-review, 2026-11-26)

What this change does: every library workflow (all 19, plus `_template`) now declares `skills` in `META` and
`workflow.yaml`, equal to the sorted union of its compiled agent nodes' `kiro_node(skills=[...])` literals, so the app
(genesis ≥ 0.85.0, 56-04) can tell which library skills an installed workflow needs without importing `graph.py`.
`ci/validate_library.py` gate 3 enforces the declaration through genesis's `check_declared_skills` plus a library
"sorted" rule, and gate 6 proves the check on a passing fixture, a failing fixture and seven wrong declarations. Each
catalog workflow gets a patch bump, and the four internal pins plus `registry.json` `genesis_core_version` move to
genesis v0.85.0.

Reviewed: `git diff 2017afb b4990ba` (47 files), `genesis/lint/contract.py:83-131` (`check_skills_key`,
`check_declared_skills`), `genesis/dist/system_items.py:72-104` (`parse_declared_skills`), genesis-core
`nodes/agent.py:603` (the `_genesis_skills` marker), `genesis/cli/create_workflow.py:31,100` (the scaffolder),
`genesis/dist/install.py:68-80` (the only reader of `genesis_core_version`), D27/D33 in `56-01-findings.md`, the
ADR-069 amendment draft in `adr-drafts.md`. HEAD = b4990ba (resolved; genesis-workflows ahead 1, dirty 0).

## Checklist

- [OK] **ADR-006** — each workflow stays a self-contained folder; `registry.json` entries move with the folders.
  Gate 5 (catalog drift: id, version, name, required_mcp/cli) passes on all 19 after the bumps
  (`validate_library.py` → `LIBRARY VALIDATION PASSED (19 workflow(s) validated)`).
- [OK] **ADR-012** — the app reads only the declaration. The graph is compiled only in library CI
  (`_build_compiled`, gate 3/6); genesis reads `skills` from the installed yaml via `parse_declared_skills`
  (`system_items.py:86`). Nothing in this diff makes the app import workflow Python.
- [OK] **ADR-019** — additive key; `genesis_core_major` stays 1 (`registry.json:3`). Checked an older app: v0.84.0's
  parity lint compares yaml keys against META (both carry `skills`, so no drift), `REQUIRED_META_KEYS` does not
  reject extra keys, and `genesis_core_version` is only recorded in the lockfile (`install.py:72,79`), never gated.
- [OK] **ADR-069 + draft amendment** — key required on every library workflow, `[]` when none
  (15 workflows), per-run callable skills left out (`agent-prompt` `[]`, `graph.py:74` with the D33 comment). My
  compile of every graph: every agent node carries `_genesis_skills` (0 missing); the only `None` marker is
  `agent-prompt/run_agent` (callable); the 19 nodes of kind `None` are plain program functions (`generate`,
  `persist_wiki`, `run_playwright`, …), none an agent. Declared lists equal the compiled unions:
  story-implementation `[appian, appian-object-generation]` (reverify/rollback/verify `appian`, implement/heal both);
  action-capture, setup-composer, story-verification `[genesis-test-authoring, playwright-appian]`. No subgraph
  nodes exist in the library, so the top-level node walk in `check_declared_skills` misses nothing today.
- [OK] **L-013** — `skills` is mirrored, not yaml-only; the parity lint (`check_meta_yaml_parity` +
  `check_skills_key`) passes on all 19, including `agent-prompt/workflow.yaml` whose line carries a trailing comment.
- [OK] **L-057** — all four internal pins on `genesis.git@v0.85.0` (`pyproject.toml:17-18,24-25`);
  `genesis_core_version` 0.85.0; `git grep "0.84"` finds no other pin. `python3 -I ci/check_internal_pins.py` →
  `INTERNAL-PIN CHECK PASSED`.
- [OK] **L-088** — the check is proven by a positive and a negative corpus at every run: gate 6
  (`validate_library.py:123-142`) → `OK: skills check passes skills-declared and fails skills-mismatch and 7 wrong
  declarations`. Each `SKILLS_BAD_CASES` entry (`:112-120`) targets one rule (missing, not a list, non-id, unsorted,
  missing node skill, extra skill, duplicate). I also ran my own mutation probe over the 19 real workflows
  in-process: for each, the declaration with the key removed, an extra skill added, the last skill dropped and (for
  two-skill lists) the order reversed — 0 of 56 wrong cases accepted, and all 19 real declarations pass.
- [OK] **L-094** — every producer and reader listed: the 19 catalog workflows and `_template` (diff), genesis's
  scaffolder already emits `skills: []` (`create_workflow.py:31,100`), the schema
  (`schemas/workflow.schema.json`) and the only authoring doc that lists META keys (`steering/07`; `git grep
  required_cli -- '*.md'` finds only steering 07 and 04, and 04 is about MCP/CLI usage). `registry.json` does not
  carry `skills`, and no genesis reader expects it there (the app reads installed yamls).
- [OK] **L-109** — one reader: gate 3 calls `genesis.lint.check_declared_skills`, which uses
  `parse_declared_skills`, the same parser the app uses. The schema types the key only as an array of strings and
  leaves id/duplicate rules to genesis. The library's only own rule is order (`_skills_violations`, `:99-108`), which
  runs only after genesis's check passes, so it never re-implements the id rules.
- [OK, open by design] **L-112** — not yet run in the `python:3.13` CI image against the genesis release candidate;
  the brief and spec §2 put this on the release agent before the release commit. Nothing in the new code needs a tool
  the image lacks (pure Python, stdlib + genesis.lint). Pushing master before genesis v0.85.0 is tagged would red CI
  (`ResolutionImpossible` on the v0.85.0 pins); the commit is local, so this is release ordering, not a defect.
- [OK] Gate `validate_library.py` → PASSED (19), output above.
- [OK] Gate `pytest -q workflows --ignore=workflows/_fixtures` → `678 passed in 40.98s` (same as base; no test file
  changed, so "existing tests pass unchanged" holds).
- [OK] `ci/validate_skills.py` → `SKILLS VALIDATION PASSED (5 skill(s) validated)`; `ruff check ci
  workflows/_fixtures/skills-declared workflows/_fixtures/skills-mismatch` → `All checks passed!`.
- [N/A] genesis gates (`pytest`, `ruff check genesis`) — genesis is unchanged by this sub-spec; its 56-04 commits
  were reviewed in `56-04-review.md`. The genesis working tree is clean at 3280a6da.
- [N/A] Every other ADR/lesson the check listed (web, runs-worker, browser-testing, db, chat…) — the diff touches only
  library metadata, the library CI script, two fixtures, the schema and one steering doc.

## Findings

### Blockers
None.

### Majors
None.

### Minors
None.

### Nits
- N1 **The sort rule is library-only** (`ci/validate_library.py:104-107`). What: `genesis test-workflow` and
  `genesis.lint` accept an unsorted `skills` list; only library CI rejects it. Problem: an author who runs the
  ADR-014 local harness first learns about the order at MR time. The CI message names the expected order, so this
  costs at most one push. Fix (optional, a genesis change): move the order check into `check_declared_skills` later
  and delete `_skills_violations`. If skipped: nothing breaks.
- N2 **Spec As built is still the placeholder** (`56-11-library-skill-declarations.md`, "As built"). This is expected
  at this point, since genesis-dev writes it with this review's verdict. Fill it with the per-workflow list and the
  evidence from the brief.

## Not checked
- The L-112 CI-image run against the genesis v0.85.0 release candidate (release-time, by design).
- Live behaviour on the fleet: installing v0.29.0 on a genesis v0.85.0 instance and seeing a declared library skill
  refuse delete (409 `system_item`) while an undeclared one deletes. That belongs to the Phase 56 live acceptance.
- Your scratch-worktree negative proofs (base workflows fail all 19; three broken real declarations fail exactly
  three). I reproduced the equivalent in memory with the mutation probe above instead of re-creating the worktree.

## Verdict: SHIP
