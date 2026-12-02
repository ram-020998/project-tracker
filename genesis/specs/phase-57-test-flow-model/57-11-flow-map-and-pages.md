# 57-11 — The Flow map and the page changes (web)

> **Status:** SPEC-DRAFTED 2026-12-02. Repo: genesis (`web/src/features/testing/**`, `web/src/features/test-design/**`,
> `web/src/features/workbench/Verification*.tsx`, `web/src/types/testing.ts`). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** (skill `genesis-web-dev`) after 57-10, to the design the
> user approved in 57-03 (its verdict decisions override this text where they differ).

## 1. Flow map (D14)

- A new section **Flow map** in the application page's Testing area (the Quality group, ADR-049 / Phase 56 grouping;
  old links keep working). Route chosen by the dev and listed in As built.
- **Canvas:** React Flow (ADR-027) with an ELK layout loaded lazily in its own chunk (L-015); back-edges pre-reversed
  and edges routed around nodes (L-067); screens as containers holding their states; transitions as labelled,
  directed edges; branches and joins visible.
- **Scale:** hierarchy from the fingerprint's place (application → site page / record type → screen → states), loaded
  one level at a time from `GET …/flow-graph?group=&depth=` (57-06); level-of-detail by zoom (L-034), never
  `fitView`-everything; minimap, zoom, pan, search (by state, screen, action, case key) that focuses and expands.
- **Badges, never colour alone:** lifecycle; route-verified (D5); validation issues (D23); per state the case count and
  regression-marked count.
- **Inspector** (side panel, `GET …/states/…`): fingerprint in plain words, assertions, cases (links to the canonical
  case and story pages, ADR-071), in/out transitions with role, provenance, lifecycle, evidence; actions *Record from
  here*, *Merge with…*, *Split*, *Deprecate* — each opens a Genesis confirm dialog and creates a proposal (57-07 §5);
  nothing edits files directly (D13).
- **Execution overlay** (one `SegmentedControl` or `Select`, ADR-093): none · a scenario's plan · regression coverage ·
  last run outcomes (icon + label for each of the six outcomes).
- Empty state: an application with no screens explains Record workflow and links to it.

## 2. Page changes

- **Scenario page:** a *Plan* panel from `GET /test-scenarios/{id}/plan` — instances as compact route strips, request
  cost, unbound cases with *Record from the nearest state*, legacy cases, fixtures with status; *Show on Flow map*.
- **Case page:** binding (bound/unbound/legacy), target screen (editable, D11), effect, route values, fixtures, and the
  *Regression* toggle with its eligibility line (D9).
- **Regression page:** the walk (routes, coverage numbers, ride-along and ineligible marked cases) beside the legacy
  regression suite; *Run walk*; schedule link.
- **Capture review:** screen and state proposals with the program's flags (57-07 §3), rename, reuse/new, confirm
  *distinct*, reject.
- **Results everywhere** (Workbench Verification, run detail of a test execution, scenario last result): the six
  outcomes with their cause; Blocked shows the failing step; Unverified shows why.

## 3. Rules

Tokens and `*-subtle` tints only (L-123); shared controls only (ADR-093); no `Button asChild` (L-069); jest-axe on every
new or changed view (L-014); keyboard reachability of the canvas (focusable nodes, a list fallback of the visible
level for screen readers); stub data free of real QA values in tests; `npm run build` and commit `web/static/` as
separate steps (L-089).

## 4. Tests and gates

Component tests per view; contract fixtures from 57-06 (L-011); the outcome list parity (L-122); `npm run lint &&
npm run typecheck && npm test`, `npm run build`.

## 5. As built

*(genesis-dev fills: commits, routes, components, the 57-03 verdict as applied, bundle sizes of the lazy chunk,
decisions, notes for 57-12's probes.)*

## Context manifest

```toml
areas    = ["web-shell", "browser-testing", "web-runs"]
adrs     = ["ADR-027", "ADR-049", "ADR-055", "ADR-071", "ADR-093"]
lessons  = ["L-011", "L-014", "L-015", "L-034", "L-067", "L-069", "L-089", "L-090", "L-122", "L-123"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-03-mockups.md", "tracker:specs/phase-57-test-flow-model/57-06-http-api.md"]
code     = ["genesis/web/src/features/testing/**", "genesis/web/src/features/test-design/**", "genesis/web/src/features/workbench/Verification*.tsx", "genesis/web/src/types/testing.ts", "genesis/web/src/lib/api/testing.ts"]
upstream = ["57-03", "57-06", "57-07", "57-08", "57-09", "57-10"]
```
