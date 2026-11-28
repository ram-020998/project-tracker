# 56-11 — Library: declare each workflow's skills

> **Status:** SPEC-DRAFTED 2026-11-26 (D33). Repo: **genesis-workflows**. Parent: `specs/phase-56-ui-modernisation.md`.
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

_(genesis-dev fills in: the per-workflow skills list, version bumps, CI evidence.)_

## Context manifest

```toml
areas    = ["workflows-library"]
adrs     = ["ADR-006", "ADR-012", "ADR-019", "ADR-069"]
lessons  = ["L-013", "L-057", "L-088", "L-094", "L-109", "L-112"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
code     = ["genesis-workflows/workflows/**", "genesis-workflows/ci/**", "genesis-workflows/registry.json"]
upstream = ["56-04"]
```
