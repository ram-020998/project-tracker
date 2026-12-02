# 57-03 — Mockups: Flow map and the test pages (gate)

> **Status:** SPEC-DRAFTED 2026-12-02. Repo: genesis (`web/src/dev/phase-57/**`, lazy route `/dev/phase-57`). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-02 passes. **Gate:** the user reviews the
> mockups; the verdict is recorded as new decisions in 57-01 §5 and folded into 57-06 and 57-11 before they are built
> (as Phase 56's 56-02).

## 1. Purpose

D14 asks for "a very good looking graph" and a professional workflow-orchestration feel. The Flow map is a new
abstraction, so the user must see it before it is built. Mockups use stub data only (no real QA values) and the
existing tokens and shared controls (ADR-055, ADR-093); they live under `/dev` and never ship as a product route.

## 2. What to mock (stub data from feature 6's Evaluation flow, 57-01 §2.5)

1. **Flow map, two directions** for the user to pick:
   - **A — layered canvas:** left-to-right ELK layout, states as cards grouped inside their screen (a screen is a
     container; its states are rows or chips), transitions as labelled edges, branches and joins visible, minimap,
     zoom, search, a group breadcrumb (application → site/page or record type → screen).
   - **B — overview + focus:** an application map of collapsed groups (by site page / record type) with counts; picking
     a group opens its screens and states; the rest dims.
   Both show: per state the attached and regression-marked case counts; lifecycle (proposed, accepted, verified,
   stale, broken, deprecated) by a small badge, never by colour alone; route-verified states (D5) marked as such;
   validation issues (D23) as a warning badge.
2. **State inspector** (side panel): screen fingerprint (place, overlay, landmarks) in plain words; state assertions;
   attached cases; in/out transitions with role; provenance (capture, time, proposer); lifecycle; actions *Record from
   here*, *Merge with…*, *Split*.
3. **Execution overlay**, one control with: none · a scenario's planned route(s) · regression coverage (covered /
   uncovered transitions and states) · the last run's outcomes (Passed, Failed, Blocked, Unverified, Stale, Skipped —
   each with an icon and a label, not colour alone).
4. **Scenario page plan panel:** the planned data instances with their routes as a compact strip, the request cost
   ("this run creates 3 requests"), unbound cases ("needs a recording of *Edit Summary form*" + Record from the nearest
   state), legacy cases, fixtures with their validation status.
5. **Case page:** binding (state, or unbound, or legacy), declared effect, route values, the *Regression* toggle with its
   eligibility line ("Rides along at *Create Evaluation form · filled*" / "Needs its own data — not eligible").
6. **Regression page:** the walk (routes as strips), coverage numbers (states %, transitions %), ride-along cases, and
   the legacy regression suite beside it.
7. **Capture proposal review:** screen and state proposals beside action proposals, with the program's flags
   ("matches existing screen *Evaluation summary*", "fingerprint differs from the reused screen").
8. **Recorder toolbar:** the floating toolbar in the recorded window (collapsed, expanded with the name field, a mark
   confirmation), drawn as it will look in apwt (57-04).

Both themes; widths 1280 / 1440 / 1920.

## 3. Review gate

The user walks the mockups. The dev records the verdict (direction A or B, changes) and the screenshots in
`evidence/57-03/`. Width and theme screenshots from a real browser (L-090).

## 4. As built

*(genesis-dev fills: commits, the route, screenshots, the user's verdict as new decisions, follow-ups for 57-11.)*

## Context manifest

```toml
areas    = ["web-shell", "browser-testing"]
adrs     = ["ADR-027", "ADR-055", "ADR-093"]
lessons  = ["L-015", "L-034", "L-067", "L-069", "L-090", "L-123"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-56-ui-modernisation/56-02-mockups.md"]
code     = ["genesis/web/src/dev/**"]
upstream = ["57-02"]
```
