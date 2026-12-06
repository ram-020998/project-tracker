# 57-15 — Fixes from live acceptance (57-12 part 2)

> **Status:** SPEC-DRAFTED 2026-12-06. Repos: genesis (`web/src/features/testing/flow/**`, `testexec/**`, `kb/**`),
> genesis-workflows (`workflows/action-capture/**`, `skills/genesis-test-authoring/**`), playwright-appian (`src/recorder/**`
> for F6 only, if needed). Parent: `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** after 57-12 part 2
> (NEEDS_CHANGES), before the 57-12 re-run. The findings, causes and suggested fixes are in
> `reviews/57-12-review.md` "Part 2 — live acceptance"; this sub-spec fixes what is built and states the two decisions
> (D50, D51). Each fix gets a regression test that fails on the old code (mutation-checked on a copy, L-110).

## 1. Fixes

| # | Owner | Fix |
|---|---|---|
| F3 (blocker) | 57-11 | Keep the graph a layout was made for beside the layout and render only a matching pair (`keepPreviousData` paired an old layout with a new `groupById`, `FlowCanvas.tsx:265`); rerender regression test for opening a group that is not a neighbour, *Application overview* and the other interactions the user hit. While there: D31's dimmed neighbour cards appear only for groups joined by an edge (`flow_views.py:168`) — show every other group dimmed, as approved. |
| F1 | 57-07 | The prompt (`graph.py:1283`) says "screen **key**, never its proposal id"; the problem message (`:1093`) names the expected key; fixture with S-id refs refused. |
| F2 | 57-07 | `recording.py:478-492`: call `sync_lib` before `head()` at capture launch (as `compose.py:212`), so a pre-57 workspace scans with the current scanner; test with a pre-57 workspace. |
| F4 | 57-07 | Document (prompt + skill) and accept a **reused screen that gains a state** from a mark: the mark becomes a new state on the stored screen, never a new screen file or a screen `update`; fixture of captures 10/11/13/14's shape. |
| F5 | 57-07 + 57-08 | A Record-from-here capture's replay first runs the same route module to the start state, then the recording; test with no heal. |
| F6 | 57-04 + 57-07 | The trace records the opener of a new tab (`pageIndex` + the opening action); action-capture either follows the new tab in the replay or refuses the proposal with "stay in one tab" — the dev picks the one the recorder and replay can support, and the review says it plainly; the healer is told about the tab, not left to misdiagnose. |
| F7 | 57-07 | A `reuse` whose code does not declare the proposal's `from`/`to` (a pre-57 action, or an action reused from another state) is not accepted as is: it becomes an `update` that writes the literals (program check, flag in the review); test that the index then has the transitions. |
| F8 | 57-07 (+ 57-08/57-14 reads) | **D50:** mark actions whose from-state is reachable only through another role's transition *needs another role's data*; skip their standalone replay without failing; say so in the review; they enter as *accepted*; the first routed/pack run that passes them records the replay and verifies them. Test both halves. |
| F9 | 57-07 + 57-08 | **D51:** drop and flag any proposed landmark that contains a value typed in the same recording; fixture with a typed PIID in a heading. |
| Obs. | 57-08 | A thrown error in a transition is labelled `infrastructure` (`routed.py:426`) even when a route value caused it: classify by the same rules as ride-along (57-10 §6.4), so a route-value or assertion error is not reported as infrastructure. |

**Not in this sub-spec:** F10 (the overview coverage overlay opening and highlighting the groups a pack's flows pass)
is the user's later-phase change, filed in the backlog; story-verification acceptance (D49).

## 2. Rules

m0031 is frozen (D47): any schema change goes into **m0032** (forward-only, through the runner, tested on online-backup
copies of main (v31) and userb (v30), L-125). Don't restart userb; main's code runs as is (D47). QA rules unchanged
(ADR-082, D48 for the re-run).

## 3. Gates

genesis pytest + ruff; web lint/typecheck/test, `npm run build` and `web/static` committed separately (L-089);
genesis-workflows `validate_library`, `validate_skills`, pytest; playwright-appian lint/typecheck/test if F6 touches it
(no version bump: 57-13 releases v0.4.0).

## 4. Re-run (57-12 part 3, with the user)

After genesis-review SHIPs this diff: re-run A2, A4, A5 (incl. the user's judgement of the pack screens), A9 (the
cross-role run end to end), A18 and A20 on the kept store copy (`~/.genesis-57-12`) or a fresh one.

## 5. As built

*(genesis-dev fills: commits per repo, each fix with its test, m0032 if any, decisions, lesson candidates.)*

## Context manifest

```toml
areas    = ["browser-testing", "web-shell"]
adrs     = ["ADR-081", "ADR-082", "ADR-083"]
lessons  = ["L-015", "L-034", "L-076", "L-083", "L-105", "L-107", "L-110", "L-115"]
docs     = ["tracker:specs/phase-57-test-flow-model/reviews/57-12-review.md", "tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-07-recording-and-capture.md", "tracker:specs/phase-57-test-flow-model/57-11-flow-map-and-pages.md"]
code     = ["genesis/web/src/features/testing/flow/**", "genesis/genesis/testexec/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-07", "57-08", "57-11", "57-14"]
```
