# 61-13 — Action catalog slice 4: test design, test flow, testing — and an empty pending list

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/copilot/catalog_rows/`, `genesis/copilot/pending.py`).
> Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-12 (S10). Applies 61-10 §3;
> read the earlier slices' As builts first.

## 1. Routes (~100)

Every route of `testdesign.py`, `testflow.py` and `testing.py`, plus any route still in `PENDING` (new routes landed
since 61-10, e.g. from 61-07 or 61-14 stubs). Move each to a row. Then **`PENDING` must be empty** and the coverage test
gains `assert PENDING == ()`; `pending.py` stays as an empty tuple so the shape is ready for a future phase.

## 2. Notes for this slice

- **Test design:** suites / scenarios / cases create / update `edit`; retire `edit` (ADR-078: retire, not delete);
  delete `confirm`; **Finalize `confirm`** (one-time, ADR-078) with its warning; top-up apply `confirm`.
- **Test flow:** screens / states / transitions edits `edit`; capture apply `confirm`; deletes `confirm`.
- **Testing / execution:** any route that starts an execution, a regression pack or a capture on the QA environment
  `confirm` with `starts_run` where it starts a run (ADR-082: it changes app data through the UI as test users);
  library (actions, setups, case scripts) edits `edit`; deletes `confirm`; **test-user passwords and any credential
  route `never`** (§3 never 1); report reads `read`.

## 3. Tests and gates

Per-domain tier tests for every `confirm` and `never` row and a sample of the rest; the coverage test with the empty
assertion; the report script lists no `pending` row. Gates: genesis `pytest` + `ruff`.

## 4. Done when

The catalog covers every `/api` route; `PENDING` is empty and asserted empty; the As built gives the final counts per
tier (for 61-23 and the release notes).

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["api", "browser-testing", "security"]
adrs     = ["ADR-078", "ADR-081", "ADR-082", "ADR-095", "ADR-096", "ADR-099"]
lessons  = ["L-094", "L-105", "L-109", "L-131", "L-132"]
code     = ["genesis/genesis/copilot/catalog_rows/**", "genesis/genesis/copilot/pending.py"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-10-action-catalog-mechanism.md"]
upstream = ["61-12"]
```
