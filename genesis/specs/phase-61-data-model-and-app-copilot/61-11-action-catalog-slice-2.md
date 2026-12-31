# 61-11 — Action catalog slice 2: applications, documents, config, native installs, memory, collaboration

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/copilot/catalog_rows/`, `genesis/copilot/pending.py`).
> Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-10 (S8). Applies 61-10 §3
> exactly; read 61-10's As built first for any clarified rule.

## 1. Routes (~115)

Every route of `applications.py` (including `GET …/data-model` from 61-07 if built, else its stub),
`documents.py`, `config_routes.py`, `native_mcp.py`, `native_cli.py`, `memory.py`, `collab.py`, `collab_sync.py`,
plus the `copilot_routes.py` rows not added in 61-10. Move each from `PENDING` to a row.

## 2. Notes for this slice

- **Applications:** track `edit`; untrack `confirm` ("removes the app's KB, features, boards and syncs from this
  machine"); sync and business-map generate `edit` with `starts_run`; pull `edit`; **publish `confirm`** (a write
  teammates receive).
- **Documents:** import / link `edit`; delete `confirm` (documents are global, ADR-041: say so in the card).
- **Config:**
  - `POST /config/secrets`, `POST /config/gitlab-token` → `never` (§3 never 1). Reading `GET /config/gitlab-token`
    (returns `set` only) → `read`.
  - Environments: list / read `read`; create / update → `never` when the body model carries a credential field (check
    `EnvBody` / `DevEnvBody` in `api/_shared.py` and say which in `why`), else `edit`; delete `confirm`; the dev toggle
    `confirm` (it changes which environment feeds the KB, ADR-036, ADR-048).
  - MCP / CLI registry: custom entry create / update / delete `confirm` (they change what agents can load, ADR-029);
    **tool allowlists `never`** (§3 never 3); the readiness probe `POST …/test` `read` with a `why`.
  - Retention apply `confirm` (reclaims run data). `/config/copilot` `never`. Chat settings (`/config/chat`, the
    turn limit) `edit`.
- **Native installs:** install / rollback `confirm`; `gws` login / logout `never` (§3 never 2).
- **Memory:** create / update / pin `edit`; delete `confirm`; memory jobs `edit` with `starts_run` when they start a
  run (check the route).
- **Collaboration:** settings that turn collaboration on / off `confirm`; any service-account key or credential `never`;
  publish / push routes `confirm`; reads `read`; team create / join `edit`.

## 3. Tests and gates

Per-domain tier tests for every `never` and `confirm` row in this slice and a sample of the rest; the 61-10 coverage
test stays green with a smaller `PENDING`. Gates: genesis `pytest` + `ruff`.

## 4. Done when

Every route above is a row with summary, `why` and (where needed) confirm wording and warnings; `PENDING` shrank by
exactly these routes; the As built lists the `never` and `confirm` rows added.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["config-secrets"]
adrs     = ["ADR-041", "ADR-048", "ADR-065", "ADR-091"]
lessons  = ["L-019", "L-070", "L-094", "L-100", "L-109", "L-131", "L-132", "L-140"]
code     = ["genesis/genesis/copilot/catalog_rows/**", "genesis/genesis/copilot/pending.py"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-10-action-catalog-mechanism.md"]
upstream = ["61-10"]
```
