# Review 57-19 — bases playwright-appian `65aec75`, genesis `688e980d`, genesis-workflows `a6e85d7` (genesis-review, 2026-12-10)

Reviewed: playwright-appian `2fb8a59` + `4146d4a`; genesis `2696cee9` (source, tests, fixtures, probe) + `be859a03`
(`web/static` only, 103 files); genesis-workflows `01675de`; project-tracker `3e74f9d` (§9 As built,
`evidence/57-19-probe/`). Every sha resolves; all three code trees were clean before and after the review. This is a code
review only: the live re-run belongs to 57-12 part 6.

What this change does: apwt's recorder gains *Pick elements* / *No element* after a named mark and writes the picks into
the v2 trace's `marks[].elements` (D-123, D-124). At finalize, Genesis turns each pick into a labelled state check from
one table (`testexec/picked_checks.RULES`), replacing the agent's checks for that state. A picked choice that an action of
the same recording set locks that action's input (`locked`, D61): the planner always passes the value and refuses a
case that overrides it. A `start_of` naming a removed test user becomes the warning `unknown_landing_role` instead of
dropping the screen (D65). The Library now lists the captures waiting for review, and *Review* opens the new page
`/applications/:appUuid/testing/captures/:captureId`, which has a lazy graph, a keyboard step list and the existing
proposal cards.

## Gates (run by me, one at a time, foreground)

| Gate | Result |
|---|---|
| genesis `pytest -q -p no:warnings -x --deselect tests/test_config.py::test_server_readiness_probe` | **2908 passed, 5 skipped**, 1 deselected (20 min 45 s) |
| genesis `ruff check genesis` (+ `tests/test_testexec_picked_checks.py`) | All checks passed |
| genesis targeted: `test_testexec_picked_checks`, `_landing`, `test_testing_api`, `_recording`, `_record_from_here` | 141 passed, 0 skipped (the `@needs_wf` tests ran) |
| web `tsc --noEmit` | clean |
| web `eslint .` | 0 errors, 20 warnings (the pre-existing 20) |
| web `vitest run` | 108 files, 1442 passed |
| stale bundle: `vite build --outDir /tmp/57-19-review-static` then `diff -r … web/static` | **identical** |
| `git show --name-only be859a03` outside `web/static/` / `2696cee9` inside it | 0 / 0 files (L-089) |
| entry chunk `index-D7TNBO2D.js` (the one `index.html` loads) | no `elk.layered`, no `xyflow`; `CaptureGraph-*.js` is its own chunk |
| genesis-workflows `ci/validate_library.py` / `ci/validate_skills.py` | 19 workflows / 5 skills passed |
| genesis-workflows `pytest -q workflows --ignore=workflows/_fixtures` | 755 passed |
| genesis-workflows `ruff check workflows/action-capture` | All checks passed |
| playwright-appian `npm run lint` / `npm run typecheck` | clean / clean |
| playwright-appian `npm test` | 105 files, 1526 passed |
| playwright-appian `npm run build` | not run by me (release only, `dist` is git-ignored; `npm test` left `dist/` built from HEAD) |

### My own mutations (L-110)

I used a copy of the dev's script (`/tmp/57-19-review/mutate.py`, its own backup path), one per message. Each one made a
single anchored replacement in `genesis/testexec/picked_checks.py` and ran `tests/test_testexec_picked_checks.py` +
`tests/test_testing_api.py` (r3 also `test_testexec_landing.py`). Every file was restored and its sha256 checked
("RESTORED ok").

| # | Mutation (`lock_choices` rule) | Result |
|---|---|---|
| r1 | `candidates = order[:]`: any action proposal of the recording can be locked, not only those at or before the marked state | **survived** (16 passed) |
| r2 | `_same_value` compares lists in order (a multiple dropdown's "same values in any order") | **survived** (16 passed) |
| r3 | `_control_label` reads a radio's `label` instead of its `group_label` | **survived** (76 passed) |

## Checklist

`genesis-ctx check --since <base>` ran for all three repos. The lists are long and mostly the same, so the ADRs and
lessons the diff cannot reach are grouped at the end with their reason.

### ADRs
- [OK] ADR-001 / ADR-011 / ADR-089: no new agent node and no change to control flow. action-capture adds only prompt and
  outline lines (`graph.py` `_picked_note`, `_picked_prompt_lines`); picks, checks and locks are program code at finalize
  and apply (`capture_finalizer._check_flow`, `proposals.apply`). `validate_library` passed, which includes the trio lint.
- [OK] ADR-006 / ADR-094: action-capture 0.9.0 in `META`, `workflow.yaml` and `registry.json`; `META.skills` is
  unchanged; skill 0.10.0 is in `skills-registry.json`. Proved by `test_57_19_versions_are_in_step` and validate_*.
- [OK] ADR-010 / ADR-018: checks and locks live in the workspace files; the capture row carries only the proposal JSON,
  which it already did.
- [OK] ADR-012: the app process imports `picked_checks` (pure Python), never workflow code.
- [OK] ADR-019 / ADR-080: no `CORE_MAJOR` change and no version bump (57-13 releases).
- [OK] ADR-021 / ADR-068 / ADR-082: no QA write in this work. The probe cancelled its form (evidence README). Pick mode
  only reads the page, and `toolbar-pick.test.ts` proves its events never reach the page.
- [OK] ADR-026 / ADR-028: no new endpoint. The page uses the existing `GET …/captures/{id}`
  (`api/testing.py:876`, app-scoped through `_capture`) and the client's `testingApi.capture` (`lib/api/testing.ts:119`).
  `CaptureApplyBody.checks` is typed `dict[str, dict[str, dict[str, Any]]]`, and every value is checked in
  `edited_checks` (a 400 with problems).
- [OK] ADR-027 / ADR-093 / ADR-055: the new UI uses `shared/ui` (`Button`, `Badge`, `Input`, `Field`, `Dialog`). The
  added lines have no native `<select>`, date input, `window.confirm`, `asChild` or token opacity modifier (grep of
  `git diff … -- web/src`). ESLint has 0 errors.
- [OK] ADR-071: there is one canonical page and the Library's *Review* links to it (`CapturesPanel.tsx:90`). The old
  inline review is gone. Minor m3 covers one entry point that still points at the Library.
- [OK] ADR-081: checks and locks are written into the committed screen and action files (`flow_model.set_input_locks`,
  `ScreenFile.set_checks` helpers); the DB holds the catalog only (`testexec_store._contract` stores `locked`).
- [OK] ADR-083 / ADR-086: no change to the agent's tools, trust or Kiro launch.
- [OK] ADR-090: the Flow map's snapshot route is untouched. The capture graph is a separate page that reads the capture.
- [N/A] ADR-003, 005, 007, 008, 013–017, 020, 022–025, 029–050, 052–067, 069, 070, 072–079, 084, 085, 087, 088, 091,
  092: the diff touches no chat, KB sync, documents, features/stages, collaboration, memory, schedules, system items,
  Hub, reports origin or deployment code.

### Lessons
- [OK] L-011 (fixture/contract parity): `capture-picked-checks.json` is recorded from the real finalizer in
  `test_57_19_capture_8_…` (`record(...)`, which compares shapes and transition keys). `contract.test.ts` checks it:
  the `PICKED` / `PICKED_STATE` / `LINK_ROW` exact-key maps, assertions = picked labels, a bound text, and locks equal to
  the locked rows.
- [OK] L-015 / L-034 / L-067: `CaptureGraph` is `lazy()` in its own chunk (checked in the built bundle); the layout reuses
  `layoutFlowGraph`, which gained an optional `labels` map. The Flow map passes none, so its layout is unchanged.
- [OK] L-053: Genesis requires action-capture `CAPTURE_WORKFLOW_VERSION = (0, 9, 0)` at start and stop
  (`test_every_recording_needs_action_capture_0_9_0_at_start_and_at_stop`; the dev's mutation g24).
- [OK] L-089: the bundle sits in its own commit, is checked after the build, and is identical to my rebuild.
- [OK] L-090: `evidence/57-19-probe/web-widths/result.json` has 28 entries (light and dark at 1280/1440/1920; the
  `text` case at 1280/1440). Every entry has `page_hscroll` false, 0 overflow, 0 clipped text, 0 overlaps and 0 label
  hits; `errors` is []. The label overlap the probe found earlier is fixed by `labels`. Nit n3 covers what the probe
  shows about fit.
- [OK] L-094: I compared every action of the removed inline `CaptureCard` review with the new code.
  - Decide, Apply, Accept all and Discard (ready) move to the page through `ProposalsReview`. So do the flag
    resolutions, input links, Re-run segment and the "Library items the composer added" list
    (`CaptureReviewPage.tsx:126`).
  - View run, Discard while recording, failed or gated, and the missing-step Record workflow stay in the Library's
    `CaptureStatusCard` (`CapturesPanel.tsx:53`, since `waitsForReview` is false for them).
  - Applied and discarded captures stay reachable from "Recent captures".
  - `VerificationSection.tsx:138` is untouched, and the page refuses `kind === "verification"` with a pointer to the
    story page.
  - The other `ProposalsReview` in `test-design/TopupPanel.tsx` is a different local component.
- [OK] L-096: no backend route was added. The SPA route is a static segment that no other param route matches
  (`router.tsx:109–130`). `capture-review.test.tsx:175` proves by behaviour that the app router serves the page
  (`createMemoryRouter(router.routes, …)`).
- [OK] L-101: every tool I ran was `npx --no-install …`.
- [OK] L-105 / L-129: I scanned the evidence and the new fixture `capture-picked-checks.json` myself. Neither holds the
  store copy's two QA usernames in raw, `%40` or `\u0040` form (0 hits), any `/Users/` path or any real host (the QA host
  is `<qa-host>`). Pick values are cleaned to one line and never read from a password (`pick.ts` `NOT_PICKABLE`,
  `page-model.ts:196/265`; mutation A2).
- [OK] L-109: there is one table, one rule source and one reader. The picks become checks only in `picked_checks`. The
  landing stays in `flow_model.landing_states`, which `capture_facts` mirrors. `locked` is read once in `route_service`
  and in the planner's `PlanGraph.locked`.
- [VIOLATION] L-110 (prove each rule by a test that fails without it): three of the four documented sub-rules of the
  lock matching rule survive mutation (r1–r3 above). This is major M1.
- [OK] L-111: §9 and this report both say that live acceptance is open (part 6).
- [OK] L-115: the `SKILL.md` front matter is unchanged except `version`; `validate_skills` passed.
- [OK] L-117: the QA probe used the real toolbar over CDP, the proof apwt build and Genesis's own table. It replayed each
  check on a second arrival with a negative control (`results.json`, 58 checks, 1 explained). It did not probe the
  locks: nothing was saved, so no apply ran (see Not checked).
- [OK] L-122: `unknown_landing_role` has a web label (`flow/meta.ts`); `test_flow_meta` / `logic.test.ts` pass.
- [OK] L-123: no `/<n>` modifier on a token colour in the added classes.
- [OK] L-125: the probe's store copy was made with the online backup (`/tmp/57-19/backup_main.py`; I did not re-read
  it). I opened the copy only with `?mode=ro`.
- [OK] L-128: screen and state keys still go through `plain_key`; a check label is a JSON string inside the file, never
  a path.
- [N/A] the other lessons the check lists (L-003 … L-133, not named above): the diff touches no SSE, chat, secrets,
  KB parser, run lifecycle, schedules, memory, migrations or reaping code.

### Gates
- [OK] every gate in the table above is green. My counts match §9's.

## Decisions asked about

- **Decision 5 (the locked value is not in D20 (B)'s instance key): acceptable.** `data_key` is built from
  `route_values` (`planner.py:408`), which keeps only values that differ from `graph.defaults`. A locked value is put
  into `defaults` (`route_service.py:78–81`), and `locked_overrides` refuses any other value (`planner.py:418`). So a
  locked input can never make two cases' keys differ, and adding it would only change every existing key. Cases on the
  two branches are still kept apart: a case joins an open instance only when its state lies on a cheapest route from
  that instance's node (planner rule 4, `planner.py:20`). The branch states are reached through different transitions,
  so they plan separate instances, or one legal route through both. `test_57_19_the_other_value_…` plans each branch
  with its own value. §5's sentence should be amended to match, by the docs agent or in the As built.
- **Decision 6 (freshness by re-validation on a test-user change): acceptable.** The reader no longer reads roles
  (`_start_of_problem` drops `roles`), so a re-index would change nothing. Issues are recomputed by
  `revalidate_flow` on `add_user` and `remove_user`, which never fails the settings change (`flow_index.py:56`). The
  API's PATCH refuses a missing role (`api/testing.py:168`), so `edit_user` cannot add a role. Proved by
  `test_57_19_removing_a_test_user_…` and the dev's mutation g12. Minor m2 covers the edge where the last test user is
  removed.
- **Decision 11 (the details panel's "what happened" is the proposal's facts, with no trace-step list): acceptable for
  part 6, but it is a deviation and should be labelled one.** §2 explicitly asks for "the recorded steps with their
  values, the reads". The page shows from → to, the recorded input values, code, replay and picked checks. Steps without
  an input (clicks, navigation) and the reads are not shown. The reason given ("§2 says add a field only if the graph
  needs one") is a stretch: the details panel is not the graph. The user judges the page in part 6 (D64). See m4.
- **Decision 12 (nothing selected shows every proposal): acceptable.** A setup or compose proposal has no node, and this
  keeps it reviewable. Apply, Accept all and the open-flag gate still cover the whole capture (`ProposalsReview` filters
  only the rendered rows).
- **Decision 13 (a link choice for a locked input is dropped, never refused): acceptable.** It is dropped before
  `checked_link_choices` runs (`proposals.py:358`). The dev's mutation g20 and the capture 8 test, which sends
  `{"P2": {"instrumentType": "noSuchOutput"}}`, prove it.
- **Decision 14 (the landing check's `check(page, this.data)` is not mutation-checked): acceptable.** It is the same
  one-token change as the checkpoint's call (`routed.py:525/548`), which g13 proves. The landing runs before any step,
  so its data is empty anyway.

## Findings

### Blockers
None.

### Majors
- M1 **The lock matching rule is tested only for a single-value dropdown; three of its documented rules have no test**
  (`genesis/testexec/picked_checks.py:439–520`, `tests/test_testexec_picked_checks.py:228`).
  - What: `lock_choices` decides which action input gets written `locked:` into code. §9 documents four rules: the last
    action on control L at or before the mark; a radio's label is its `group_label` and its value its option's
    `label_element` text; a multiple dropdown matches its values in any order; only proposals that reach the marked
    state or an earlier one are candidates.
  - Problem: `test_57_19_the_lock_matching_rule` and the capture 8 / D61 tests use only the dropdown *Instrument Type*.
    My mutations r1 (any later proposal is a candidate), r2 (multi order matters) and r3 (a radio read by `label`) all
    pass every test.
  - Concrete case: part 6 step 1 (§8) picks *Evaluation Method*, and on GAM Test that is a **radio** (evidence
    `picks.json`: `{"kind": "radio", "label": "Evaluation Method", …}`). If the radio branch broke, `lock_choices` would
    silently return `{}`. The value-decided branch (D61, part 6 step 2) would then never be locked, and nothing would
    say why. The QA probe exercised checks, not locks, because nothing was applied.
  - Fix: add three cases to `test_57_19_the_lock_matching_rule`:
    1. A radio `change` action with `group_label` and `label_element.text`. The real shape is in the store copy's
       capture 1 trace: `group_label 'Multiple or Single Award IDV'`, `label_element.text 'Multiple Award'`. Check that
       it locks.
    2. A multiple dropdown whose trace value is `["B", "A"]` and whose pick is `["A", "B"]`. Check that it locks.
    3. A later action proposal (after the marked state's `to`) that has one input equal to V. Check that it is not the
       one locked.
  - Re-run r1–r3; each should then fail.
  - If skipped: the D61 headline case reaches part 6 proved only for a kind it does not use.

### Minors
- m1 **A duplicate of an existing helper** (`picked_checks.py:484` `_trace_actions`). What: it flattens
  `pages_visited[].actions`. Problem: this is `capture_checks.trace_actions` (`capture_checks.py:48`) line for line,
  and that helper is the documented index `marks[].after_action` counts over. If one changes, the two must change
  together. Fix: import `trace_actions` from `.capture_checks` and delete `_trace_actions`.
- m2 **Removing the last test user gives no `unknown_landing_role` warning** (`flow_model.py:771`,
  `flow_store.py:707`). What: both checks treat an empty role set as "roles not given" (`if view.roles and …`,
  `if roles:`), as `landing_states` does. Problem: an app with one test user, *officer*, whose landing is `home:open`.
  After *Remove* there is no warning, `landing_states` still returns officer's landing and `capture_facts` keeps it. D65
  says a removed user shows at once. Fix: pass `roles=None` for "not given" and `()` for "none", and test removing the
  only user. Or accept the edge (with no test user nothing runs) and state it in §9.
- m3 **The Flow map's proposal message still sends the person to the Library, not to the capture**
  (`flow/ProposalActions.tsx:66`, `:94`). What: after Merge, Split or Deprecate it shows "Review it in the Library".
  Problem: the response carries `r.capture` (line 94), yet §2 / ADR-071 say every entry point links to the one review
  page, so the person needs one more click to find the row. Fix: pass `r.capture.id` up and link to
  `captureReviewPath(appUuid, id)`.
- m4 **Decision 11 is a deviation from §2 but is not labelled as one** (§9 decision 11). Fix: mark it "Deviation to
  confirm" as decision 5 is, so the user decides on it in part 6 rather than finding it.

### Nits
- n1 `edited_checks` does not keep shortened labels unique (`picked_checks.py:385`, the shorten branch). Shortening "shows 'Saved today'"
  to "Saved" on a state that also has "shows 'Saved'" gives two rows with one label: the `assertions` dict keeps one
  (the same check) and the review's React keys collide. Fix: run the new label through `_unique` over the other labels.
- n2 The shorten preview label (`CaptureDetails.tsx` `PickedRow`) shows the literal `shows 'PIID-0001 created'`, while
  the server writes the bound `shows '{solicitationPiid} created'` (the capture 8 test). The written label is the right
  one; only the preview differs.
- n3 The width probe's opening view shows 3 of the 5 cards at 1280 and 1440, and 4 at 1920 (`visible_cards`, zoom 0.55).
  It is a small graph, so the person must pan to see it all. This is for the user's part-6 judgement of the page.

## Not checked
- Live behaviour of pick mode, the review page and the locks on GAM Test (57-12 part 6). In particular, a lock written
  from a real radio pick has never run.
- playwright-appian `npm run build` (release only); the dev's mutations A1–B3, g1–g25, w1–w14 and f1–f3 (I read their
  list and ran r1–r3 of my own).
- The page in a real browser in both themes beyond the dev's 28 probe screenshots, which I read as JSON, not as images.
- Whether the agent snapshot's behaviour is byte-identical after `page-script.ts` moved into `page-model.ts`. I relied on
  playwright-appian's 1526 tests.

## Verdict: NEEDS_CHANGES

Fix M1: add the radio, multi-order and earlier-state cases to the lock rule test, and show that r1–r3 now fail.
m1–m4 are cheap and should go in the same pass; the nits are optional. No production code is known to be wrong. The
change is otherwise sound, every gate is green, and decisions 5, 6, 12, 13 and 14 are acceptable as built.
