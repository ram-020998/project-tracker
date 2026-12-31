# 61-12 — Action catalog slice 3: features and stages, change requests, workbench, chat

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/copilot/catalog_rows/`, `genesis/copilot/pending.py`).
> Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-11 (S9). Applies 61-10 §3;
> read 61-10's and 61-11's As builts first.

## 1. Routes (~115)

Every route of `features.py`, `change_requests.py`, `workbench.py` and `chat.py`. Move each from `PENDING` to a row.

## 2. Notes for this slice

- **Features and stages:** create / update `edit`; delete `confirm`; stage start / milestone / lifecycle transitions
  `edit` (they go through `LifecycleService.transition`, ADR-050) with `starts_run` where a stage launches its workflow;
  **Finalize stories `confirm`** with the warning "This can't be undone. The backlog becomes story records." (ADR-060);
  story create / update `edit`; story delete `confirm`.
- **Change requests:** draft / update `edit`; **apply `confirm`** (program code applies the plan, the person confirms,
  ADR-076).
- **Workbench:** board create / rename `edit`; board or card delete `confirm`; adding stories to a board `edit`.
  **A card move that launches story-verification or the Implementation lane is `confirm`** (ADR-084, ADR-068). Check
  how the move route decides this: if one route covers both a plain move and a launching move, the row is `confirm`
  and its card wording says which happens for the target lane (read the lane from the arguments).
  **Implementation start `confirm`** with ADR-068's content: the rollback document link (`links`) and the lane's own
  confirm wording (umbrella §10 (2)); verification apply `confirm`. **From 61-04's approved card:** the row's `body` is
  the lane dialog's paragraph **verbatim** (61-04 As built, "Every user-facing string" → Cards), its warning "This writes
  to the live dev app.", and its link "Rollback document" with the meta "on the story page; written before the first
  change" (D25, pending the user's answer; without D25 the paragraph goes in the confirm template).
- **Chat:** session list / read / search / actions `read`; create a session `edit`; rename / pin `edit`; delete
  `confirm`; **send, queue, steer, continue, edit-resend, regenerate, rewind, fork, stop, mode switch and permission
  answers `never`** (§3 never 3–4); export `read`.

## 3. Tests and gates

Per-domain tier tests for every `confirm` and `never` row and a sample of the rest; a test that the Implementation row
carries the rollback link and that Finalize carries its warning; the coverage test green with a smaller `PENDING`.
Gates: genesis `pytest` + `ruff`.

## 4. Done when

Every route above is a row; the As built lists the `never` and `confirm` rows and how the board-move route was
classified (for 61-22's card and 61-23's review).

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["features-stages"]
adrs     = ["ADR-060", "ADR-068"]
lessons  = ["L-094", "L-106", "L-109", "L-131", "L-132"]
code     = ["genesis/genesis/copilot/catalog_rows/**", "genesis/genesis/copilot/pending.py"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-10-action-catalog-mechanism.md"]
upstream = ["61-11"]
```
