# 56-12 — Fix pass after the 56-09 review (round 1)

> **Status:** SPEC-DRAFTED 2026-11-28. Repo: genesis. Parent: `specs/phase-56-ui-modernisation.md`. Built by
> **genesis-dev** between 56-09's round 1 (NEEDS_CHANGES) and its re-review (D46). Read first: the 56-09 review
> (`reviews/56-09-review.md`, Findings), and the As built of 56-04 (§0) and 56-06 (§0). After this, 56-09 re-reviews
> this diff and re-runs the A8 skill rows, plus the new A14 (56-09 §4).

## 1. M1: a protected skill can be neither deleted nor replaced (D43)

- **Rule** (`genesis/dist/system_items.py` `protection()` / `refusal_detail()`): a skill is protected when some
  installed workflow declares its id, **whatever its source** (library or local), or when it is a library skill and
  an unknown workflow is installed. Drop the `source == "local"` exemption for declared ids (`:119-120`).
- **Replace refused:** `POST /skills` (`api/skills.py:186-189`) with `replace: true` on an existing protected id
  answers 409 `system_item`, decided inside `library_lock` so nothing can race it. A replace of a free library skill or
  of an undeclared local skill works as before.
- **Delete:** `DELETE /skills/{id}` uses the same rule, so a declared local copy (the user's
  `appian-object-generation`) is now refused.
- **UI** (`catalog/skills/SkillAuthorDialog.tsx:50-53,85`): for a protected id, the author dialog shows the System
  reason (the 409 wording, `catalog/skills/protection.ts`) and offers no save, instead of the "will replace it" note.
  A stale 409 shows the toast, as in 56-04 §2.
- **Tests:**
  - Replace of a declared library skill → 409, and the stored copy is unchanged (marker still `library`).
  - Replace of a declared local skill → 409.
  - Delete of a declared local skill → 409.
  - Replace and delete of a free library skill and of an undeclared local skill → 200.
  - A regression test reproducing the 56-09 sequence (409 → replace → delete) fails on the old code.

## 2. Restore library version (D44)

- **API:** `POST /skills/{id}/restore-library` overwrites the installed copy with the library's version of that id,
  through the same install path the Catalog's skill Update uses (Phase 53). Reuse it; don't copy it (L-109).
  - It is allowed while the skill is protected.
  - 404 if the library has no such id; 409 `same_as_library` if the contents are already identical.
  - It returns the updated skill item, whose `source` becomes `library`.
- **Offered when:** the item carries `library_differs: bool`, computed by comparing the installed copy with the
  library's version by content hash. It is shown only when the library has a version and it differs. Add the field to
  `GET /skills` and `GET /skills/{id}` alike (L-039).
- **UI:** a "Restore library version" action on the skill card and detail, opening a `ConfirmDialog` ("Replace your
  local copy with the library version? Your local changes are lost."), then a toast and a refreshed list. Uploading
  local content over a protected skill stays refused (§1).
- **Tests:** restore on a differing protected local copy → 200, `source: library`, `library_differs: false`; on an
  identical copy → 409 `same_as_library`; on an id the library lacks → 404. The contract row and fixtures are recorded
  from real responses (L-011).
- **Report in As built:** whether the user's real `appian-object-generation` differs from the library version. Read it
  through a read-only check, and don't change the real home.

## 3. m3: honest refusal wording (D43)

When every workflow in `required_by` is a system workflow (`system_workflow_ids()`), the 409 detail and the UI tooltip
say "Genesis needs this for <ids> (system workflows)" and don't suggest uninstalling. When some are uninstallable, name
those as the ones to uninstall first. Test both.

## 4. m2, n1, n2

- **m2:** add `expect(await axe(...)).toHaveNoViolations()` to the ForkDialog test
  (`run-detail/run-detail-hitl.test.tsx:239-260`) and to one launch-form test (`catalog/catalog.test.tsx`) (L-014).
- **n1:** swap `border-primary/60`, `border-primary/50` and `ring-primary/40` at `business-map/nodes.tsx:9,68`,
  `run-detail/components/NodeIterationsDialog.tsx:108` and `workbench/BoardColumn.tsx:31` to token classes that
  generate CSS (L-123). Probe each before and after.
- **n2:** make the date/time guard case-insensitive (`eslint.config.js:8`, the `i` flag), with a must-fail fixture line
  for `type="Date"` (L-088).
- **n3** (the ADR draft wording) is done by the spec agent in `adr-drafts.md`. Check it matches what you build.

## 5. Gates

- genesis `pytest` + `ruff`.
- Web `npm run lint && npm run typecheck && npm test`, then `npm run build` and commit `web/static/` as separate steps
  (L-089).
- genesis-workflows `ci/validate_library.py` against this checkout (unchanged library `b4990ba`).

## As built

_(genesis-dev fills in.)_

## Context manifest

```toml
areas    = ["config-secrets", "distribution", "web-shell"]
adrs     = ["ADR-006", "ADR-027", "ADR-034", "ADR-069"]
lessons  = ["L-011", "L-014", "L-039", "L-088", "L-089", "L-094", "L-109", "L-123"]
docs     = ["tracker:specs/phase-56-ui-modernisation/reviews/56-09-review.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md", "tracker:specs/phase-56-ui-modernisation/56-01-findings.md"]
code     = ["genesis/genesis/api/skills.py", "genesis/genesis/dist/system_items.py", "genesis/genesis/skills/store.py", "genesis/web/src/features/catalog/skills/**", "genesis/web/eslint.config.js"]
upstream = ["56-04", "56-06"]
```
