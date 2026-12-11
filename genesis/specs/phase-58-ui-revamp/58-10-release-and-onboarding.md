# 58-10 — Release and onboarding

> **Status:** SPEC-DRAFTED 2026-12-03. Repos: genesis, project-tracker. Parent: `specs/phase-58-ui-revamp.md`. Run
> by **genesis-release** (asks before every tag and push), then **genesis-docs** for the write-back. Starts after
> 58-09 = SHIP with its live acceptance done, and after Phase 57's release (D2).

## 1. Release (genesis only)

1. Confirm Phase 57's genesis v0.86.0 is tagged and pushed, and this branch sits on it.
2. Bump every version to **0.87.0** at once (app + `packages/` genesis-core, kiro-agent-sdk, parser; ADR-080);
   `CORE_MAJOR` stays 1 (ADR-019); no migration (DB stays at Phase 57's version).
3. Rebuild `web/static/` and commit it; check the release commit holds every changed file (L-056) and touches
   `web/**` so the frontend job runs (L-030).
4. Tag `v0.87.0` and push (ask first); watch CI master + tag green via `glab` (never call the CI variables API,
   L-100).
5. genesis-workflows and playwright-appian are not released; no pin moves (L-057 checked: nothing pins genesis to a
   version this phase changes). The fleet updates through `genesis up` self-update (ADR-046).
6. If the user chooses to release before live acceptance, say so in the release notes, README row and state (L-111).

Record the commits, tag, pipeline ids and the fleet update in **As run** below.

## 2. Docs write-back (genesis-docs)

- File **ADR-097** and the **ADR-049 amendment** from `adr-drafts.md` with `genesis-ctx add adr`; amendment links on
  ADR-055 and ADR-093.
- Lessons from the As builts' candidates (`genesis-ctx add lesson`).
- Code map: the new shell (`Rail`, `ContextPanel`, `Tree`), `styles/themes.ts`, the page parts, the consistency guard,
  `GET /needs-you`, `GET /runs/counts`, the new fields.
- `context/state/current.md`, `progress/phase-58-ui-revamp.md`, the changelog, the README row (SHIPPED), tracker §6;
  `specs/backlog/phase-58-follow-ups.md` with every deferred item (the mockup's dropped data points in 58-01 §4 if the
  user wants them later).
- `genesis-ctx lint` green.

## As run

_(filled by genesis-release)_

## Context manifest

```toml
areas    = ["release-ci", "distribution", "web-shell"]
adrs     = ["ADR-019", "ADR-046", "ADR-080"]
lessons  = ["L-030", "L-056", "L-057", "L-089", "L-100", "L-111", "L-112"]
docs     = ["tracker:specs/phase-58-ui-revamp.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md"]
upstream = ["58-09"]
```
