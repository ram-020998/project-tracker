# 56-11 — Library: declare each workflow's skills

> **Status:** BUILT 2026-11-26 (genesis-workflows `b4990ba`, local; review SHIP). SPEC-DRAFTED 2026-11-26 (D33). Repo: **genesis-workflows**. Parent: `specs/phase-56-ui-modernisation.md`.
> Built by **genesis-dev** after 56-04 (BUILT, SHIP), which adds the `skills` key to the contract and exports the
> declaration-vs-graph check as `genesis.lint.check_declared_skills`. Read 56-04's As built first. Ships as
> genesis-workflows **v0.29.0** after genesis v0.85.0 (56-10).

## 1. What to change

- **Every workflow in `workflows/`** gets a `skills:` key in `workflow.yaml` and the same `skills` in `META` in
  `graph.py` (the parity lint requires both):
  - **With agent-node skills:** the workflow-level union of its `kiro_node(skills=[...])` literals, sorted. 56-04's
    survey found `story-implementation` (`appian`, `appian-object-generation`), and `story-verification`,
    `action-capture` and `setup-composer` (`genesis-test-authoring`, `playwright-appian`). The dev re-checks every
    workflow and lists the result in As built (L-094).
  - **With none:** `skills: []`.
  - **Per-run, user-picked skills** (`agent-prompt`'s callable): `skills: []`. User-picked skills are outside D27.
- A workspace skill that isn't a managed skill (`playwright-appian` comes from the run's own workspace) is still listed.
  The app intersects the declaration with the managed skills, so listing it is harmless and keeps the declaration equal
  to the graph.
- Bump each changed workflow's patch version, and update `registry.json` entries.

## 2. CI

- `ci/validate_library.py` calls `genesis.lint.check_declared_skills` (56-04) for every workflow. It fails if:
  - `skills` is missing;
  - it isn't a sorted list of strings;
  - it differs from the compiled agent nodes' literal skills.
- Show the check failing on a deliberately wrong fixture, and passing on the fixed workflow (L-088).
- **Pins:** the library pins move to `genesis.git@v0.85.0` (`#subdirectory=packages/<name>`), and `registry.json`'s
  `genesis_core_version` moves with them (L-057). Until genesis v0.85.0 is tagged, CI can only run against a local
  genesis checkout. Give it one run in the CI image against the release candidate before the release commit (L-112).
- The release note says the `skills` key needs genesis ≥ 0.85.0 to have any effect. An older app ignores it, because
  the key is additive (ADR-019).

## 3. Tests and gates

- `cd genesis-workflows && ../genesis/.venv/bin/python ci/validate_library.py`
- `cd genesis-workflows && ../genesis/.venv/bin/python -m pytest -q workflows --ignore=workflows/_fixtures`
- Every workflow's existing tests pass unchanged.

## As built

**Status:** built 2026-11-26 by genesis-dev; review **SHIP** (`reviews/56-11-review.md`: no blockers, majors or minors;
N1 left as a follow-up, N2 is this section). Repo **genesis-workflows** only; genesis unchanged. No ADR deviation. No
migration. Live acceptance is 56-09's.

### Commits (genesis-workflows `master`, local only; not pushed or tagged; base `2017afb` = v0.28.0)

| sha | what |
|---|---|
| `b4990ba` | feat(56-11): `skills` on every workflow + `_template`, patch bumps, `registry.json`, validate_library gates 3 and 6, fixtures, schema, steering 07, pins on v0.85.0 |

`git show --stat b4990ba`: 47 files; `git status --short --untracked-files=all` empty afterwards (L-056).

### Per-workflow skills (re-checked by compiling every graph, L-094)

A probe compiled each graph through `validate_library`'s own `_build_compiled` and listed every node's
`_genesis_skills`. Every compiled agent node carries the marker (0 without it). The library has no subgraphs.

| workflow | version | `skills` | from |
|---|---|---|---|
| action-capture | 0.3.0 → 0.3.1 | `[genesis-test-authoring, playwright-appian]` | `segment`, `heal` |
| agent-prompt | 0.2.0 → 0.2.1 | `[]` | `run_agent` skills are a per-run callable (marker `None`), user-picked, outside D33 |
| code-review | 0.2.0 → 0.2.1 | `[]` | 8 agent nodes, none with skills |
| erd-generation | 1.2.0 → 1.2.1 | `[]` | 2 agent nodes, none with skills |
| feature-breakdown-analysis | 0.4.0 → 0.4.1 | `[]` | 4 agent nodes, none with skills |
| generate-business-map | 0.2.0 → 0.2.1 | `[]` | 2 agent nodes, none with skills |
| hello-appian | 0.2.0 → 0.2.1 | `[]` | 1 agent node, no skills |
| memory-consolidation | 0.2.0 → 0.2.1 | `[]` | 2 agent nodes, none with skills |
| memory-maintenance | 0.2.0 → 0.2.1 | `[]` | 2 agent nodes, none with skills |
| setup-composer | 0.2.0 → 0.2.1 | `[genesis-test-authoring, playwright-appian]` | `compose`, `heal` |
| story-design-analysis | 0.4.0 → 0.4.1 | `[]` | 3 agent nodes, none with skills |
| story-implementation | 0.2.0 → 0.2.1 | `[appian, appian-object-generation]` | `reverify_design`, `prepare_rollback`, `verify` (`appian`); `implement`, `heal` (both); `author_wiki` none |
| story-verification | 0.2.0 → 0.2.1 | `[genesis-test-authoring, playwright-appian]` | `explore`, `author`, `triage`, `heal`, `propose` (the graph's literal is unsorted; the declaration is sorted) |
| sync-application | 0.4.0 → 0.4.1 | `[]` | no agent node |
| sync-documents | 0.2.0 → 0.2.1 | `[]` | no agent node |
| technical-design-analysis | 0.4.0 → 0.4.1 | `[]` | 6 agent nodes, none with skills |
| test-design-analysis | 0.2.0 → 0.2.1 | `[]` | 4 agent nodes, none with skills |
| test-execution | 0.2.0 → 0.2.1 | `[]` | no agent node |
| ux-design-analysis | 0.3.0 → 0.3.1 | `[]` | 6 agent nodes, none with skills |

This matches 56-04's survey. `_template` also declares `skills: []` (it stays 0.1.0; not a catalog entry), so a
workflow copied from it passes the new gate. The key sits after `required_cli` in both `META` and `workflow.yaml`.

### Changed

- **19 workflows + `_template`**: `skills` in `graph.py` `META` and `workflow.yaml`; patch bump in both and in
  `registry.json` (version strings changed in place, file formatting kept).
- **`ci/validate_library.py`**:
  - Gate 3: `_skills_violations(compiled, meta)` = `genesis.lint.check_declared_skills` (key present, ids by the
    app's own parser, equal to the compiled agent nodes' literals, per-run nodes skipped) plus a library rule: sorted.
    Failures print as `[skills:<id>] …`.
  - Gate 6: `_skills_fixture_failures()` requires `_fixtures/skills-declared` to pass, `_fixtures/skills-mismatch`
    to fail, and each of the 7 `SKILLS_BAD_CASES` (missing key, not a list, a non-id item, unsorted, a node skill left
    out, an extra skill, a duplicate) to fail over the passing fixture's graph (L-088).
- **Fixtures** (`workflows/_fixtures/`, never installed, ignored by pytest): `skills-declared/graph.py` (two literal
  nodes, one unsorted, plus a per-run callable node; declares `[appian, genesis-test-authoring]`) and
  `skills-mismatch/graph.py` (a node provisions `appian`, `META` declares `[gam]`).
- **Pins (L-057):** all four internal pins in `pyproject.toml` on `genesis.git@v0.85.0` (three by
  `#subdirectory=packages/<name>`, the app without). `registry.json` `genesis_core_version` is 0.85.0, and
  `genesis_core_major` stays 1. `pyproject` `version` stays 0.28.0 for the release agent (v0.29.0).
- **`schemas/workflow.schema.json`**: `skills` typed as an array of strings. The id and duplicate rules are left to
  genesis's one reader (L-109).
- **`steering/07-workflow-yaml-reference.md`**: a `skills` row (required, how it is checked, what the app does with
  it) and the example line.

### Tests and evidence (all against the local genesis checkout at `3280a6da`; v0.85.0 is not tagged)

- `../genesis/.venv/bin/python ci/validate_library.py` → `OK: skills check passes skills-declared and fails
  skills-mismatch and 7 wrong declarations` … `LIBRARY VALIDATION PASSED (19 workflow(s) validated)`.
- `../genesis/.venv/bin/python -m pytest -q workflows --ignore=workflows/_fixtures` → **678 passed**. The base count was
  also 678, and no test file changed.
- `ci/validate_skills.py` → PASSED (5); `python3 -I ci/check_internal_pins.py` → PASSED (9 bad tables rejected);
  `ruff check ci` + the two fixtures → clean.
- The gate fails first, then passes (L-088). These proofs ran in a scratch worktree of `2017afb`, removed afterwards:
  - With the new `validate_library.py` and fixtures over the **base** workflows, the gate failed all 19 with
    `[skills:<id>] META has no 'skills' key …`.
  - With the new tree and three real declarations broken (parity kept consistent), exactly three failures appeared:
    story-implementation `[appian]` (`agent node(s) ['heal', 'implement'] provision skill 'appian-object-generation'
    …`), story-verification unsorted (`must be sorted`) and hello-appian `[gam]` (`lists 'gam', which no agent node
    provisions`).
  - With the sort rule weakened, gate 6 reported `the skills check accepted an unsorted list`.
- The reviewer's own mutation probe over the 19 real workflows rejected all 56 wrong cases.

### Review

`reviews/56-11-review.md`: **SHIP**.
- N1 is left as a follow-up: the sort rule is library-only. `genesis test-workflow` and `genesis.lint` accept an
  unsorted list. Moving the rule into `check_declared_skills` would need a genesis change, which is outside this
  sub-spec, and `_skills_violations` could then be deleted.
- N2 is this section.

### Decisions and deviations

No ADR deviation.
1. **"Sorted" is enforced in the library CI**, because `check_declared_skills` (56-04) checks presence, ids and
   equality but not order, and §2 requires a sorted list. See N1.
2. **Literal lists in `META`**, not expressions over the graph's `SKILLS` constants. In action-capture and
   story-verification those constants are defined below `META`, and the yaml needs literals anyway. Gate 3 guards
   the drift.
3. **`_template` carries the key**, so a copy passes CI. Genesis's scaffolder already emits `skills: []` (56-04).
4. **Release-time items, left open on purpose:**
   - The L-112 run in the `python:3.13` image against the genesis v0.85.0 release candidate.
   - The release note: the key needs genesis ≥ 0.85.0 to take effect, and an older app ignores it (ADR-019,
     additive; the reviewer confirmed v0.84.0's parity lint passes).
   - The v0.29.0 version bump.
   - Don't push genesis-workflows `master` before genesis v0.85.0 is tagged: the pins name that tag, and CI would fail
     with `ResolutionImpossible`.

### Lesson candidates

None new. L-088 (prove a checker by weakening it once) and L-057 (move every pin together) were applied as written.

### Code-map changes

- `genesis-workflows/ci/validate_library.py`: `_skills_violations`, `SKILLS_BAD_CASES`, `_skills_fixture_failures`
  (gate 3 skills check, gate 6 skills fixtures).
- `genesis-workflows/workflows/_fixtures/skills-declared/`, `skills-mismatch/`: the skills-check fixtures.
- Every `workflows/*/graph.py` `META` and `workflow.yaml`: `skills` (required; the sorted union of agent-node skills).

## Context manifest

```toml
areas    = ["workflows-library"]
adrs     = ["ADR-006", "ADR-012", "ADR-019", "ADR-069"]
lessons  = ["L-013", "L-057", "L-088", "L-094", "L-109", "L-112"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
code     = ["genesis-workflows/workflows/**", "genesis-workflows/ci/**", "genesis-workflows/registry.json"]
upstream = ["56-04"]
```
