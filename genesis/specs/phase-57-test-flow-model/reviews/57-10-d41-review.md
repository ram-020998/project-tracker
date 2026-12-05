# Review 57-10 D41 follow-up — base 8c5d6fe7, commit b572ddce (genesis-review, 2026-12-04)

What this change does: `planner.walk` drops the `seen_roles` clause, so a greedy extension may hand back to a role the
route already used (officer → approver → officer, D41). It keeps "never re-take a transition on this route" and adds
one rule the user did not ask for: a hand-off edge may not leave a `@start` node, so a route never makes two hand-offs
in a row. The `…_never_back` test is replaced by a submit → approve → see-result test, a never-twice test is added, and
the determinism test covers the hand-back graph.

Code review only. No live acceptance (the §4 proof is 57-12's; D38: main :8760 and userb :8761 not touched).

Evidence files (outside the repo, nothing in the repo changed):
- `/tmp/d41-review/probe.py`: five walk shapes, run against HEAD and against copies.
- `/tmp/d41-review/run_mut.sh`: runs the committed planner tests plus the probe on a copied package tree.
- Copies: `/tmp/d41-review/old` (planner.py from 8c5d6fe7), `/tmp/d41-review/noguard` (the guard replaced by `True`),
  `/tmp/d41-review/session` (a review-only variant: no re-take within one session only).
- `/tmp/d41-review/pytest-full.txt`: the full suite at HEAD.

## Checklist

### ADRs
- [N/A] ADR-011, ADR-089: no agent node changed; the walk is program code.
- [N/A] ADR-019, ADR-080, ADR-046: no version, packaging or package-layout change.
- [N/A] ADR-021, ADR-068: no gate or design-object write.
- [N/A] ADR-026, ADR-028, ADR-085: no endpoint or bind change. `GET …/regression/walk-plan` keeps its shape (`walk_plan` unchanged).
- [N/A] ADR-029, ADR-031, ADR-033, ADR-034, ADR-045, ADR-069, ADR-086, ADR-094: no chat, trust, skill or Kiro change.
- [N/A] ADR-032: `request_cost` is a request count, not credits.
- [N/A] ADR-047, ADR-049, ADR-061, ADR-062, ADR-063, ADR-065, ADR-074, ADR-076, ADR-078, ADR-087, ADR-091: not touched.
- [N/A] ADR-077: no agent-system change.
- [OK] ADR-081: executions stay program-only. A hand-back runs through the existing `RoutePages.startAt(role, restart=true)`, which re-opens the role's start URL in that role's own context (`genesis/testexec/routed.py:348–355`). The step carries `handoff: true` and `from: "@start"`, as the new test asserts.
- [OK] ADR-082, ADR-083: no new browser or credential path. A hand-back reuses the role's program-opened QA session.
- [N/A] ADR-084: story verification is not changed.

### Lessons
- [N/A] L-017, L-045, L-113, L-116, L-117: no trust change.
- [OK] L-025, L-027: the pinned `ruff check genesis` passes ("All checks passed!").
- [N/A] L-030, L-056, L-057, L-099, L-112: no release in this commit. No web file changed, and `web/src/test/fixtures/testing/walk-plan.json` is untouched (`git show --stat b572ddce` lists two files).
- [N/A] L-044, L-051, L-061, L-081, L-087, L-088, L-089, L-090, L-091, L-092, L-096, L-098, L-100, L-101, L-103, L-104, L-105, L-107, L-115, L-119, L-125, L-128, L-129, L-130: not in this diff's scope.
- [OK] L-094: the callers of `walk` are `genesis/kb/testdesign.py:476–480` (the case DTO's ride-along eligibility through `Walk.slot`) and `genesis/testexec/route_service.py:20`. Both read the unchanged `Walk` object. Only the routes and slots change, which is intended: a case at `result:approved` now rides on WALK.1.
- [OK] L-109: `Walk.slot` stays the one reader of "on a planned route".
- [OK] L-110: my own runs. Planner tests at HEAD: 20 passed. Mutations: `old` fails `test_a_walk_route_hands_back_to_a_role_it_already_used_on_the_same_data` (1 failed / 19 passed); `noguard` fails `test_a_walk_route_never_hands_off_twice_in_a_row` (1 failed / 19 passed). Each test fails on the mutation it targets.
- [OK] L-111: acceptance is left to 57-12, as the brief says.
- [N/A] L-131: no read-only safety claim.

### Gates
- [OK] `.venv/bin/python -m pytest -q -p no:warnings --deselect tests/test_config.py::test_server_readiness_probe` → **2738 passed, 4 skipped, 1 deselected** (1025 s). This matches the dev's figure.
- [OK] `.venv/bin/ruff check genesis` (and the test file) → clean.
- [N/A] web lint / typecheck / vitest / build: no web change, and the fixture is unchanged.
- [N/A] playwright-appian and genesis-workflows gates: those repos are not touched.

## The guard: correct, over-restrictive, matches D41?

- **Mechanically exact: OK.** A route can stand on `(@start, role)` only right after a hand-off, so `node[0] != START` on hand-off edges means exactly "no two hand-offs in a row".
  - A transition cannot end at `@start`. The reader refuses it (`genesis/kb/flow_model.py:436`, `invalid_declaration`) and validation flags it (`:624`, `unknown_state_ref`). Both are BLOCKING (`:52`, `:57`).
  - An extension starts from `route.node`, which always ends in a real transition's `to_ref`.
  - The first leg uses the unrestricted `base` Dijkstra. That leg never needs two hand-offs in a row, because every `(@start, r)` is a zero-cost source.
  - So the guard does not over-restrict through a `to_ref` of `@start`.
- **Its stated reason does not hold, and it over-restricts in a common shape.** See M1.

## Step-5 claim: verified

On the `old` copy, `_approval_graph()` gives `WALK.1 [officer, approver] ACT-1,2,3,7,8` and `WALK.2 [officer] ACT-9`, with request_cost 2 and `uncovered []`.

The reason is the one the dev gives. `(@start, officer)` is a source of the base Dijkstra, so ACT-9 is always reachable by a fresh route and never reads as `unreachable`. The see-result step ran on fresh data that no approver had approved. The same holds for the three-role probe: `WALK.2 [officer] ACT-9`, request_cost 2.

## Findings

### Blockers
None.

### Majors
- M1 **The never-twice guard is a rule D41 does not contain, its D17 reason applies equally to a path the code allows, and in a common shape it brings back the defect D41 fixes** (`genesis/testexec/planner.py:565–570`; test `tests/test_testexec_planner.py` `test_a_walk_route_never_hands_off_twice_in_a_row`).
  - What: the code refuses officer → approver (no action) → officer, on the grounds that the officer would take another branch on the same data, a D17 reset.
  - Problem 1, the reason is inconsistent. On the old `…_never_back` graph (`_graph()` plus approver ACT-7 `@start → tasks:approve`), HEAD gives `WALK.1 [officer, approver, officer] ACT-1,2,3,7,5`. After one approver action, the officer takes ACT-5, its alternative `@start` branch, on the submitted data. In D17 terms this is the same thing the guard forbids. The guard only removes the variant with zero approver actions. The test comment "the officer's other branches stay their own routes" holds only because the approver in that graph has nothing to do.
  - Problem 2, it defeats D41's purpose in a likely shape. Take the approval graph plus one more officer action, ACT-5 `@start → list:open`. That is a usual officer start, e.g. "open my requests", and its key sorts before the see-result ACT-9.
    - HEAD: `WALK.1 [officer, approver, officer] ACT-1,2,3,7,8,5` and `WALK.2 [officer] ACT-9`, request_cost 2. The hand-back spends itself on ACT-5. From `list:open` the route may hand off to the approver, but the guard then forbids the return. So see-result runs again on fresh, unapproved data, which is the pre-D41 behaviour. On QA that step would most likely fail or block falsely.
    - `noguard`: one route, `ACT-1,2,3,7,8,5,(approver, no action),9`, request_cost 1.
    - Which branch the hand-back takes depends only on action-key order, so whether D41 works depends on how actions happen to be numbered.
  - The walk cannot tell "see the approved result" from "another officer branch". The model has no marker for which data a transition needs, and no guard built on hand-off adjacency can tell them apart.
  - Fix (the user decides, since this rule goes beyond the request):
    - (a) Recommended: drop the guard, i.e. delete `node[0] != START` and allow all hand-off edges. This is the literal request and the fix the 57-10 review m1 proposed. Turn `…_never_hands_off_twice_in_a_row` into a test of the shape above (see-result on WALK.1, request_cost 1). Its cost, an unrelated officer branch after a hand-back on the same data, is a kind D41 already accepts (problem 1).
    - (b) Keep the guard, but record it as a user-confirmed amendment to D41. Pin the shape above in a test as a named known limit, and fix the comment and docstring so they no longer claim it enforces D17.
  - If skipped: in apps where the first role has more than one start action, the see-result step often stays on fresh data. The walk reports a false Failed/Blocked there and pays the extra request that D41 was chosen to remove.

### Minors
- m1 **D41 as written still leaves the 57-10 review's own m1 example at two routes. My earlier review predicted one; that prediction was wrong** (`/tmp/57-10-handback.py`; probe shape 5).
  - What: in that example, the officer's see-result path re-uses its navigation action: `@start → list:open` (ACT-1), then `list:open → record:approved` (ACT-5).
  - Problem: after the hand-back the officer would have to re-take ACT-1. D41 keeps "a route never takes the same transition twice", so HEAD (and `noguard`) give `WALK.2 [officer] ACT-1,5` on fresh data. My 57-10 review m1 said the route "would continue → officer @start → ACT-1 → ACT-5". That was incorrect.
  - I tried a variant that forbids re-taking a transition within one session only (`/tmp/d41-review/session`). It fixes this shape but merges branches: the old test graph becomes one route, `ACT-1,2,3,7,5,7,1,2,4`, which runs the cancel branch (ACT-4) on the submitted data. That undoes D17's branch isolation, so I do not propose it.
  - Fix: name this limit in D41 / the 57-10 As built ("D41 helps only when the role's return path shares no transition with its earlier path"). Add a backlog item for a data-dependency marker on a transition ("needs the output of …"), the counterpart of D36's missing "creates" marker. No code change now.
  - If skipped: 57-12 acceptance may expect one route for a flow like this and see two.
- m2 **`request_cost` is no longer an upper bound for a walk** (`web/src/types/testing.ts:1076` says "an upper bound, as a scenario plan's, D36"; `planner.py:700` gives `request_cost = len(routes)`).
  - Problem: with hand-backs, one route can pass two data-creating officer branches. On the old test graph, if ACT-5 creates a record, WALK.1 creates two records (ACT-1..3 and ACT-5) and WALK.2 one more: three requests, reported as 2. This follows from D41 itself, with or without the guard.
  - Fix: reword the type comment and the D36 note to "one per route; a route with a hand-back may create more". The marker from m1 would make it exact.
  - If skipped: the plan text understates the requests a walk creates.

### Nits
None beyond M1's comment wording.

## Not checked
- The live §4 proof and any QA run of a hand-back route (deferred to 57-12; D38).
- Whether real QA apps have the M1 shape (a role with more than one start action). I judged it likely from the 57-08 §6 and 57-10 fixtures, not from the workspace files.

## Verdict: NEEDS_CHANGES

The literal request is implemented correctly: `seen_roles` is gone, there is no re-take, hand-backs cost `HANDOFF_COST` and land at the role's start, the tests are mutation-proven, the run is deterministic, and every gate is green. But the extra guard needs the user's decision. Either drop it (M1 (a), recommended) or record it as a D41 amendment with its limit pinned in a test (M1 (b)). m1 and m2 are wording and backlog follow-ups.

---

# Round 2 — commit 844fb980 (base 8c5d6fe7; genesis-review, 2026-12-05)

What changed since b572ddce: comments only in `genesis/testexec/planner.py` (the `walk` docstring, the guard comment,
a new `request_cost` comment in `walk_plan`) and `web/src/types/testing.ts` (`WalkPlan.request_cost`). The guard's code
(`node[0] != START`, `planner.py:574–575`) is unchanged. In `tests/test_testexec_planner.py` the never-twice test is
renamed `test_a_walk_route_never_opens_a_session_that_takes_no_action` with a new comment, and
`test_known_limit_a_hand_back_spent_on_another_branch_leaves_see_result_on_fresh_data` pins my round-1 M1 shape.
Backlog item `specs/backlog/phase-57-follow-ups.md` §6 is new (uncommitted).

Code review only; no live acceptance (57-12; D38: main :8760 and userb :8761 not touched).

Evidence (outside the repo): `/tmp/d41-r2/probe.py` builds the 57-10 fixture workspace's walk graph by hand (the
`tests/test_flow_index.py` ACTIONS + SETUP, all `buyer`; roles `buyer`, `vendor`). `/tmp/d41-r2/noguard` is a copy of
the HEAD package with the guard replaced by `True`.

## Does the dev's reading of the fixture result hold?

The fact holds; the label does not.

- **The fact: reproduced.** On `noguard` the fixture walk is one route, `WALK.1 [buyer, vendor, buyer]
  DS-000001, ACT-000003, ACT-000001(handoff, @start), ACT-000002, ACT-000004, ACT-000005`, request_cost 1. At HEAD it
  is the two routes `test_flow_api` expects, request_cost 2. With roles `buyer` only, both copies give the two routes,
  so the vendor's idle session is the only thing that joins them.
- **The label: it is not a D17 reset.** D17 defines a reset as "a new instance from the role's start state", i.e.
  fresh data. This route keeps the submitted evaluation. What it breaks is the other half of D17: "a branch never
  reuses another branch's instance". ACT-000003 (submit) and ACT-000004 (open update) are alternative branches out of
  `evaluation-summary:open`, and the route runs update → fill on the evaluation it just submitted. On QA that would
  most likely fail or block (Update Details on a submitted record), a false result.
- **That breach is not specific to an idle session.** Give the vendor one action (`ACT-000010 @start →
  vendor-tasks:review`, probe shape 3). Then HEAD, with the guard, also gives one route: `[buyer, vendor, buyer]
  DS-000001, ACT-000003, ACT-000010, ACT-000001, ACT-000002, ACT-000004, ACT-000005`. Update → fill runs on the
  submitted evaluation exactly as before. The guard keeps the breach out of this fixture only because the fixture's
  vendor has nothing to do. In a real two-role app the other role almost always has an action.
- **D41 does not accept it either.** D41 says a hand-back "carries the same data instance forward, not a D17 reset …
  and not a branch (D17's isolation is between alternative paths)". The user chose D41 on the premise that a hand-back
  continues the flow and does not cross into an alternative branch. The walk cannot keep that premise in either variant.
  My round-1 report called this crossing "a kind D41 already accepts" (M1 problem 1, fix (a)). That was wrong, and I
  withdraw it.

## Is keeping the guard the right call to put to the user?

Yes, as the default, but with the framing corrected (R2-m1, R2-m2). Neither variant is right in every shape, and the
real fix is the backlog §6 marker. The two variants fail differently:

| Shape | Guard (HEAD) | No guard |
|---|---|---|
| 57-10 fixture (vendor has no action) | 2 routes, branches isolated: correct | 1 route, update on submitted data: D17 breach |
| Round-1 M1 (second officer start action sorts first) | see-result on fresh data, +1 request: the pre-D41 result | 1 route, see-result on approved data: correct |
| Fixture + one vendor action | 1 route, update on submitted data: D17 breach | same |

When the guard fails, the walk falls back to the pre-D41 result: an extra route on fresh data, which D17 permits. When
the no-guard variant fails, the walk merges two branches onto one instance, which D17 forbids. So the guard is the more
conservative default, and I no longer recommend round-1 option (a). The user should still be told the third row: the
guard does not make hand-backs branch-safe.

An idea I have not tested: refuse a hand-off only to a role with no usable transition at all. It gives the right result
in rows 1 and 2 but not row 3, and it is a heuristic tuned to these examples. I do not propose it without the user.

## Comments, tests and backlog item

- [OK] Guard comment mechanics: "a session in which the role takes no action" equals "two hand-offs in a row". A route
  stands on `(@start, r)` only right after a hand-off, and no transition ends at `@start` (round 1).
- [VIOLATION, R2-m1] "D17 reset" wording: `planner.py:539–540` ("a D17 reset"), `:569–570` ("which D17 calls a reset
  (a new instance)"), the renamed test's comment ("a D17 reset"), and the commit message.
- [VIOLATION, R2-m2] "accepted by D41" (`planner.py:540–541`) and "D41 accepts that" (`:571–572`).
- [OK] m2 resolved. `planner.py:705–706` and `testing.ts:1076–1077` say one per route, not an upper bound. That
  matches `request_cost: len(routes)` (`:707`). No web component shows the walk's `request_cost`: a grep of
  `web/src/features/**/*.tsx` finds no use. The scenario plan's "upper bound" text (`planner.py:30–32`,
  `testing.ts:1054`) is about `plan_scenario` and stays correct.
- [OK] Known-limit test. It asserts the exact M1 routes, role paths, full 7/7 coverage and request_cost 2.
- [OK] Mutation, my own run (L-110). On `/tmp/d41-r2/noguard` with the HEAD test file, 2 failed / 19 passed:
  `…_never_opens_a_session_that_takes_no_action` (line 248) and `test_known_limit_…` (line 264) fail. The probe confirms
  the fixture shape that makes `test_flow_api`'s walk test fail on `noguard` (1 route). I did not re-run the dev's
  `old` mutation; round 1 already proved the hand-back test against it.
- [VIOLATION, R2-n1] Backlog §6 says "Two limits follow" over three bullets. Its branch-crossing example (the
  officer's list page after the approval) is a harmless read. The serious case is a mutating alternative branch (update,
  cancel) run on the submitted data (probe shape 3), and the item should name it.
- [N/A] D41's text in `57-01-findings.md` is unchanged, correctly: a findings amendment belongs to the spec agent and
  the user. I could not check 57-10 As built §6.13 because it is still being written.

## Gates (round 2)

- [OK] `.venv/bin/python -m pytest tests/test_testexec_planner.py tests/test_flow_api.py
  tests/test_testexec_orchestrator.py tests/test_testexec_routed.py` → 93 passed.
- [OK] `.venv/bin/ruff check genesis tests/test_testexec_planner.py` → "All checks passed!".
- [OK] `npm run -s typecheck` (web) → exit 0. The web change is a comment only, and `web/static` is unchanged in
  `git diff 8c5d6fe7 844fb980 --stat`.
- [Not re-run] The full pytest suite (the dev reports 2739 passed / 4 skipped / 1 deselected; round 1 ran it at
  b572ddce, 2738), web lint, vitest and build. Since b572ddce the only code change is comments, plus one added test.

## Findings (round 2)

### Blockers
None.

### Majors
None. Round-1 M1 is resolved on the code side by option (b): the guard is kept, its limit is pinned in a test, and it
is flagged to the user. The decision itself is still the user's (see "What to put to the user").

### Minors
- R2-m1 **The idle-session route is called a "D17 reset"; by D17's own definition it is a branch-isolation breach**
  (`planner.py:539–540`, `:569–570`; the comment on `test_a_walk_route_never_opens_a_session_that_takes_no_action`).
  - Fix: reword to "restarts the role on the same data and runs its other branch on that data, which D17's branch
    isolation forbids".
  - If skipped: the user and the As built read the guard as enforcing D17's reset rule, which no rule here does.
- R2-m2 **"Accepted by D41" is not in D41, and the guard does not stop the crossing in a realistic shape**
  (`planner.py:540–541`, `:571–572`; probe shape 3).
  - Fix: say "D41 does not cover this; a known limit (57-10 As built §6.13, backlog §6), pending the user's
    confirmation". Optionally pin probe shape 3 (a vendor action, then update on the submitted data) as a second
    known-limit test, so a future fix shows up as a test change.
  - If skipped: a reader concludes that the user agreed to branch crossing. The user did not.

### Nits
- R2-n1 Backlog §6: "Two limits" over three bullets. Name the mutating-branch example (R2-m2) next to the list-page
  one.

## What to put to the user (for 57-10 As built §6.13)

1. Keep the no-idle-session guard: yes or no. Recommended yes, for the conservative-failure reason above.
2. Accept, as a known limit of D41 until the backlog §6 marker exists: (a) the round-1 M1 shape (see-result on fresh
   data), and (b) a hand-back after the other role acts may run the first role's alternative branch on the same data,
   with or without the guard (probe shape 3). D41's text ("not a branch") then needs an amendment by the spec agent.

## Not checked (round 2)
- The live §4 proof (57-12; D38).
- 57-10 As built §6.13 (not yet written).
- The full pytest suite, web lint, vitest and build at 844fb980 (see Gates).

## Verdict: SHIP

No blockers or majors, and the gates I ran are green. The guard stays as the conservative default, its known limit is
pinned and mutation-proven, and m2 is fixed. R2-m1 and R2-m2 are comment fixes. Fold them into the As built commit, or
leave them for the docs pass. This SHIP covers the code. 57-10 should not close until the user has answered the two
questions above and the answers are recorded in As built §6.13.
