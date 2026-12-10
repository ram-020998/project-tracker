# 57-19 — The capture review page, element-picked state checks, value-decided branches

> **Status:** BUILT 2026-12-10, review **SHIP** (round 2, `reviews/57-19-review.md`; §9); live re-run = 57-12 part 6, whose findings (P6-F3 look-alike states, P6-F5 the review page, P6-m3) are fixed in **57-20**. Spec drafted 2026-12-09 (D61, D62, D63, D64). Repos: playwright-appian (`src/recorder/**`,
> `src/core/trace-schema.ts`, `src/core/types.ts`), genesis (`genesis/testexec/**`, `genesis/kb/flow_model.py`, the
> workspace `lib/` templates, `genesis/api/testing.py`, `web/src/features/testing/**`, `web/src/types/testing.ts`, the
> app router), genesis-workflows (`workflows/action-capture/**`, `skills/genesis-test-authoring/**`). Parent:
> `specs/phase-57-test-flow-model.md`. Built by **genesis-dev** (skills `genesis-playwright-appian-dev`,
> `genesis-backend-dev`, `genesis-web-dev`, `genesis-workflow-authoring`) **after 57-18**, then 57-12 part 6 runs on both.
> Source: the user's observations from acceptance parts 2–5 (D62). No mockup round (D64): build from the patterns 57-03
> approved; the user judges in part 6. Each change gets a regression test that fails on the old code, mutation-checked
> on a copy (L-110).
>
> **57-18 folded in (2026-12-10):** bases genesis `688e980d`, genesis-workflows `a6e85d7`, playwright-appian `65aec75`.
> DB v33 (m0033 `start_of_json`), `FLOW_INDEX_VERSION` 5, action-capture 0.8.0 (new optional `start_path` input),
> genesis-test-authoring 0.9.0. The landing is written only for a site-home recording with no start page (D59 as
> corrected); Record from a landing runs a no-op route module so apwt checks the screen (57-18 decision 1); the D60
> link groups use `shared/ui/select.tsx`'s new option `group`. The review page (§2) must show the landing
> (`LandingBadge`), the `landing_differs` flag and its two resolutions, and the D60 groups.

## 1. What changes

| # | Change | Decision |
|---|---|---|
| R1 | The Library lists only the captures waiting for review; *Review* opens a separate capture review page | D62 (1, 2) |
| R2 | The review page: a graph of the recording, warning icons on flagged screens and states, a details panel to resolve them | D62 (2) |
| R3 | *Pick elements* after *Mark state*; apwt records the picks in the v2 trace | D63 |
| R4 | Genesis turns each pick into a labelled state check by component kind (one mapping table, parity test, QA probe) | D63 |
| R5 | A choice that decides a branch: one action per value, the deciding input locked | D61 |
| R6 | A `start_of` naming a removed test user: a per-state warning, not a dropped screen file | D65 |

## 2. R1–R2: the capture review page

- **Library.** `CapturesPanel` (`LibraryView.tsx:164`) shows one row per capture that is waiting for review (status
  `ready`, or with open flags): recording name, role, when, the number of proposals and of open flags, and *Review*.
  Other captures (applied, discarded, failed, analysing) stay reachable from a compact "Recent captures" list or the
  existing filters; the dev keeps every current action reachable (L-094: list every entry point that opens
  `ProposalsReview` today).
- **Route.** One canonical page, `/applications/:appUuid/testing/captures/:captureId` (ADR-071's pattern: every entry
  point links here, no second review surface); registered before any generic path-param route that also matches it,
  proved by behaviour (L-096). Breadcrumb back to the Library.
- **Graph.** A small, lazy-loaded graph (reuse the Flow map's `FlowCanvas` / ELK layout and its chunk, L-015, L-034,
  L-067): the recording's screens in visit order with their states (marks named), the action proposals as edges with
  their names, the Record-from-here start route (if any) as a dimmed lead-in, and the stored screens and states the
  recording reuses or joins, dimmed, so the person sees where it connects. A flagged screen, state or action shows a
  warning icon (blocking vs warning styles from the existing badges); keyboard and screen-reader reachable (jest-axe).
- **Details panel.** Selecting a node or edge opens its details below the graph: what happened (the recorded steps
  with their values, the reads and the picked checks, R4), the proposal (match/reuse, states, assertions, inputs and
  D56/D60 links, D61 locks), and each flag with its resolutions (the existing `CaptureDetails`/`FlagRow` resolution
  controls, D54 state map, Distinct/Merge, *Drop the state*, *Re-run segment*). *Apply* and *Discard* sit on the page;
  Accept stays off while a blocking flag is open, as today.
- Data: the existing capture/proposals API; add a field only if the graph needs it (web types, golden fixtures from real
  responses, L-011). Real-browser width probe at 1280/1440/1920, light and dark (L-090; extend
  `scripts/probes/phase57-product.mjs`).

## 3. R3: *Pick elements* in the recorder (playwright-appian)

- After *Mark state* (and its name), the toolbar offers **Pick elements** and **No element**. In pick mode, hovering
  highlights the element apwt would read (its taxonomy root, `src/core/taxonomy.ts`); a click selects it (several
  allowed; a second click on a picked one unpicks); *Done* ends the mode; Escape cancels the picks. The pick click and
  the hover never reach Appian (captured and stopped before the page, as the toolbar's own events; D16) and never enter
  the trace's actions; the fingerprint read still excludes the toolbar layer. The toolbar says why an element is not
  pickable (a password field; no label and no visible text).
- The v2 trace's mark gains `elements: [{kind, label, scope?, value?, text?, state?}]` (additive key, a D-entry in
  playwright-appian, BIBLE line, no version bump: 57-13 releases v0.4.0): `kind` = the taxonomy type, `label` and
  `scope` as the component library resolves them, `value` read by the kind's `valueStrategy` at the mark, `text` for a
  text pick, `state` for enabled/disabled, checked, selected, row counts. Redact as the trace does (L-105); a password
  is never read.
- Tests: the toolbar corpus (57-04 §3) extended to pick mode (no Appian event, no trace action, no fingerprint change);
  a real-browser test per kind on the harness pages; the trace schema and its parity test.

## 4. R4: picked elements become labelled state checks (genesis)

- **One mapping table** in genesis (e.g. `testexec/picked_checks.py`), one entry per apwt taxonomy type and component
  factory, producing a label and the check's TypeScript (through the workspace `lib/` helpers, so the check uses the
  same component library as actions). The rules are D63's: text-like inputs → "*<label>* has a value"; choices → "is
  *<value>*" (multi: exactly those values); checkbox → checked / not checked (a group: exactly those); button → shown
  and enabled / disabled; link, card → shown; tab → selected; section → shows the section; dialog → covered by the
  overlay (no check, said in the review); read-only grid → has rows / is empty; editable grid → has *N* rows; grid
  selection → *N* rows selected; text on the page → shows '*<text>*', a part equal to a typed value or a known route
  output bound to that value (D56) instead of a literal, the person may shorten the text in the review; password or
  unlabelled with no text → not pickable.
- **Completeness:** a parity test reads apwt's `TAXONOMY` types and component factories (from the vendored or
  workspace build) and fails when one has no entry (or an entry names a kind apwt no longer has).
- **Live probe (L-117):** on GAM Test screens, pick each kind the Evaluation app shows (and the apwt harness for the
  rest), write the checks, replay them on a second arrival with different data; record per kind: verified, or the gap
  and its fix. A kind that fails is fixed before part 6, or the toolbar refuses it with the reason.
- **Writing:** at apply, each picked check is written into the state's `assertions` map (D40) by program code; the
  agent's proposed assertions for that state are dropped (the person's marks win, D3); an agent may still propose
  checks for states the person did not mark. Two states on one screen whose checks differ need no Distinct (the
  existing `indistinguishable_states` rule sees the difference). The review shows each check with its label and lets the
  person remove one or shorten a text check.
- **Segment prompt and skill:** a mark with picked elements already has its checks; never replace or re-propose them.

## 5. R5: value-decided branches (D61)

- `ContractField` gains `locked?: Literal` on inputs (a literal; with `locked` there is no `default` and no `from`; any
  two of them on one input → `invalid_declaration`). The reader, `contract_json`, `flow_model` and the web types carry
  it; bump `FLOW_INDEX_VERSION` if 57-18's bump is already taken.
- **When it is written:** at apply, when a state's picked choice check (R4) reads the value an action proposal set on
  that control in the same recording, that action's input is written `locked: <value>` (program code: match the control
  by the trace action's label and the proposal's recorded input value; the dev records the matching rule). When a later
  recording reuses the action with another value to a different state, the existing `reuse_to_differs` flag fires and
  its *save as new action* resolution writes the copy with the new value locked (57-16).
- **Use:** the planner always passes the locked value; a case `data` override of a locked input is refused in the plan
  (the step names the input and its locked value); D56 never proposes a link for it; D20 (B)'s instance key includes it
  as a value. *Amended 2026-12-10 (As built decision 5, accepted by review and genesis-spec):* a locked value is **not**
  part of the instance key: no case may override it, so it never separates two instances, and the two branches already
  plan separately (different actions and transition keys).
- Tests: the create-evaluation shape (Best Value recorded and marked; a second recording with LPTA → a new action, both
  locked, two states told apart by their checks, two branches in the graph); a case overriding the method refused;
  mutation each.

## 5b. R6: a landing for a removed test user (D65)

- `flow_model._start_of_problem` stops making an unknown role an `invalid_declaration`; the reader keeps the state and
  its screen file; `_landing_issues` adds a warning `unknown_landing_role` naming the state and the role (new issue
  kind, severity warning, web label, fixture). `landing_states` already filters by `view.roles`; keep it the one reader.
- Freshness: `FlowIndexService.ensure_current` re-indexes when the application's set of test-user roles changes
  (include it in the freshness key beside HEAD and `FLOW_INDEX_VERSION`; or re-validate on a role change in the
  testing settings), so a removed user shows at once.
- Tests: remove a test user whose role a screen's `start_of` names → the screen stays indexed, routes through its
  other states still plan, the warning names the state and role, and it shows without a new commit; mutation each.

## 6. Rules and versions

- No schema change expected (checks and locks live in the files, D13). If one is needed, it goes into m0034 (m0033 is
  57-18's; check read-only that main and userb are below the new version first, L-125). A reader change bumps
  `FLOW_INDEX_VERSION` 5 → 6.
- Fleet: no restart of main or userb (D38, D47). Never :8790.
- Versions (unreleased): playwright-appian stays labelled for v0.4.0 (the trace's `elements` and pick mode, a D-entry);
  action-capture 0.8.0 → **0.9.0** and genesis-test-authoring 0.9.0 → **0.10.0** (the prompt and skill lines above),
  registries and `META.skills` in step (ADR-094); Genesis's minimum action-capture → 0.9.0 (L-053). 57-13 takes the final numbers from this As built.

## 7. Gates

playwright-appian lint, typecheck, build, test; genesis full `pytest` (deselect the readiness probe) + `ruff check
genesis`; web lint, typecheck, test, `npm run build`, `web/static` committed separately and checked after the build
exits (L-089); genesis-workflows `validate_library`, `validate_skills`, `pytest workflows`. Baseline counts first (57-18
final: genesis 2892 passed / 5 skipped; web 106 files / 1422; workflows 754; playwright-appian 1502).

## 8. Re-run (57-12 part 6, with the user)

After genesis-review SHIPs 57-18 and 57-19, on a fresh online backup of main at :8792 (never :8790), QA = GAM Test,
the workspace's apwt = the proof build from playwright-appian HEAD (do not press *Update testing runtime* after
installing it, 57-18 P5-m1); action-capture 0.9.0 and genesis-test-authoring 0.10.0 installed on the copy. Before any
Accept, discard or re-record any capture on the copy that opened on a start page and was made before genesis
`688e980d` (57-18 decision 8: it carries no start page and would declare a wrong landing):

1. **The first recording** (P5-F1/D59): the officer's create from the site home with marks *form open* (no element),
   *method chosen* (pick *Evaluation Method*), *filled* (pick a required field), *submitted* (pick the confirmation
   text); the review page shows the graph and no unreachable or indistinguishable flag; Apply; the home state carries
   the officer's landing.
2. **Value branch** (D61): record the LPTA path; *save as new action*; two locked actions, two branches.
3. **A9 end to end** with no hand edits, including R2's link to the officer's `taskName` (D60) and the officer's final
   case on My activities after the hand-back (the landing check).
4. **P3-F2 through the UI** (reuse instead with the pre-filled map, alone and with Distinct), now on the review page.
5. **The landing live (57-18 notes):** Record from the landing (apwt's screen check through the no-op module); a pack
   run's first step of each session checks the landing, and a moved landing Blocks naming both screens; a start-page
   recording declares no landing; the D60 link groups in both themes.
6. **A4** (Record from here, both halves, the P4-m1 message on the proof build), **D58**, **A6**, **A5** on the new
   graph, **A12** with the review page in the probe, and the user's judgement of the review page and pick mode (D64).

## 9. As built

*genesis-dev, 2026-12-10 (two sessions; the first stopped at the user's request for a handover). Review: see
"Review" at the end. The live re-run is 57-12 part 6 (§8).*

**Bases.** genesis `688e980d`, genesis-workflows `a6e85d7`, playwright-appian `65aec75`. Baseline at the bases, before
any change: genesis 2892 passed / 5 skipped (readiness probe deselected); web 106 files / 1422; genesis-workflows
`pytest workflows` 754; playwright-appian 102 files / 1502.

**Commits (local only; nothing pushed or tagged).**

| Repo | Commit | What |
|---|---|---|
| playwright-appian | `2fb8a59` | R3 / **D-123**: *Pick elements* / *No element* after a named mark; the v2 trace's `marks[].elements` |
| playwright-appian | `4146d4a` | QA-probe fixes / **D-124**: picks under a cover and in a shared field layout, inline-labelled dropdowns, image-named cards |
| genesis | `2696cee9` | R1, R2, R4, R5, R6 and the 0.9.0 minimum: source, tests, fixtures, the width probe |
| genesis | `be859a03` | `web/static` alone (103 files, all under `web/static/`, `git show --stat`; a fresh rebuild afterwards left `git status --short --untracked-files=all` empty, L-089) |
| genesis | `6b76c9dd` | review round 1: M1, m1, m3, n1, n2 (below) |
| genesis | `07e2ae1b` | `web/static` alone (87 files, all under `web/static/`; a rebuild afterwards left the tree clean) |
| genesis | `9f611a6f` | review round 2 n4: a test only (no source, no bundle change) |
| genesis-workflows | `01675de` | action-capture 0.9.0, genesis-test-authoring 0.10.0, registries in step (ADR-094) |

### Each change, its test, its mutation

Every mutation ran on the working copy through `/tmp/57-19/mutate.py` (backs the file up, makes one anchored
replacement, runs the tests, restores from the backup and checks the sha256; refuses while a backup exists; never
`git checkout`, L-110), with `PYTHONDONTWRITEBYTECODE=1`, one per message. "→ N" is the number of tests that failed.

- **R3 (playwright-appian, D-123, D-124).** The toolbar offers *Pick elements* and *No element* after a named mark;
  pick mode lives in the window guard (the hover and the click never reach Appian and never enter the trace's actions;
  the fingerprint read still excludes the toolbar layer); hover boxes in the closed shadow root; Done / Escape / a
  second click unpicks; `src/recorder/page-model.ts` (the agent snapshot's in-page model, shared); `src/recorder/pick.ts`
  (`PICK_HELPERS`, `pickElements`, `PICK_KINDS` = TAXONOMY ∪ SCOPES types, `NOT_PICKABLE`, `MAX_PICKS` 50); trace
  `marks[].elements` (`TracePick`, `TracePickState`, schema `$defs.pick`, `trace-keys.ts`), absent for *No element*.
  The QA probe's fixes (D-124): a pick toggles on `pointerup` (a disabled button gets no click); `resolveAt` looks
  beneath an overlay (`document.elementsFromPoint`); two controls in one field layout get their own pick area;
  `Dropdown.getSelected` drops `aria-hidden` content (an inline label); the dropdown read selector
  `.DropdownWidget---value_display`; `firstText` includes an image's name. Tests: `tests/recorder/toolbar-pick.test.ts`
  (every kind on the harness copies equals the component library's read; the pick corpus: no page event, no action,
  fingerprint unchanged; not pickable; unpick / Escape / No element), `pick.test.ts`, `recorder-v2.test.ts` (the real
  Recorder), `landmarks.test.ts`, the schema parity, the `taxonomy-only` invariant,
  `tests/components/inline-label-and-card-name.test.ts`. Mutations: A1 pick-mode guard off → 6; A2 password accepted →
  1; A3 `withLandmarks` drops elements → 2; A4 the binding ignores picks → 1; A5 an editable grid read as read-only →
  1; A7 one shared pick area → 1; A8 no look beneath an overlay → 1; A9 pick on click → 1; B1 `getSelected` keeps an
  inline label → 1; B2 the first-span selector → 2; B3 no image names → 1. (A6, cancelling `pointerdown`, survived; that
  change was reverted as unproven.)
- **R4, picked elements → labelled checks (genesis).** `testexec/picked_checks.py`: `RULES` (one entry per apwt kind,
  below), `checks_for`, `known_bindings`, `picked_entries`, `with_picked_checks` (at finalize, a marked state with picks
  gets exactly the picked checks as `assertions`, the agent's are dropped and named in `agent_assertions_dropped`),
  `edited_checks` (at apply, the person's removals and shortened texts), `bound_parts`, `text_check`. A check is
  `async (page, data) => { const a = appianOf(page); await expect.poll(…)… }` through the workspace `lib/` helpers
  (`templates/lib/index.ts` `appianOf`, `routeValue`; `StateAssertions` takes the route data); `routed.py` passes
  `this.data` to a state check; `kb/flow_model.py` writes and reads the screen file's import line
  (`import { appianOf, defineScreen, routeValue } from '../lib';`, `SCREEN_LIB_HELPERS`, `_LIB_IMPORT`,
  `ScreenFile.helpers`, `_uses_expect`). `capture_finalizer._check_flow` runs the picks, then the locks, before
  `check_proposals`; `proposals.apply(checks=)`; `api/testing.py` `CaptureApplyBody.checks`. Tests
  (`tests/test_testexec_picked_checks.py`): completeness against apwt's `TAXONOMY`, `SCOPES` and `GRID_CONTEXTS` read
  from the vendored install AND the sibling checkout's `dist` (`…every_apwt_kind_and_factory_has_one_entry`); the rules
  by kind; every check typechecks in a real workspace and the reader indexes its labels; a picked mark gets exactly
  its checks and an unpicked one keeps the agent's; remove / shorten with a bound part kept bound; two states told apart
  by their picks need no Distinct; capture 8 end to end (picks → checks, a lock, a shortened text, a stale link choice
  for the locked input dropped); a bound check reads route data in a real node run of `_routed.ts`;
  `tests/test_testing_api.py::test_57_19_apply_forwards_the_persons_picked_check_edits`. Mutations: g1 the picks
  ignored at finalize → 4; g2 a choice check says "has a value" → 4; g3 the `tab` entry removed → 2; g4 a text never
  binds → 4; g5 a shortened text ignored → 1; g13 a checkpoint check gets no route data → 1; g22 the finalizer
  ignores the picks → 2; g19 the screen file imports no helper → 3 (typecheck); g21 the person's edits not applied → 1
  (after the capture 8 test was made to read the shortened check, it survived first); g23 the API drops `checks` → 1.
- **R5, value-decided locks (D61).** `picked_checks.lock_choices` (the rule below) → the proposal's `locks`;
  `ContractField.locked` read by `flow_model._contract_link_problems` (`locked` beside `default`, `from` or `recorded`,
  or on an output → `invalid_declaration`), stored by `testexec_store._contract` (`_is_literal`), written into the code
  at apply by `flow_model.set_input_locks` through `proposals._locks_written` (a reuse already locked to the same value
  is left; locked to another value → a warning, never relocked); `capture_checks.input_links` gives a locked input a
  `locked` row and never a link; `proposals.apply` drops a link choice for a locked input before checking the choices;
  `route_service` passes a locked value as the route's default and fills `PlanGraph.locked` (also in Record-from-here
  copies); `planner.locked_overrides` refuses a case whose `data` overrides it, naming the input and its value.
  `FLOW_INDEX_VERSION` 6. Tests: the lock rule; `set_input_locks` + the reader and the store refusing two of them; the
  planner passes the locked value and refuses an override (an override equal to it is none); no link for a locked
  input; capture 8 with the lock written and the stored contract locked; the D61 second recording (the other value →
  `reuse_to_differs` → *save as new action* → two locked actions, two branches, the two states told apart, no
  Distinct). Mutations: g6 no lock → 3; g7 the planner accepts an override → 3; g8 a locked input proposed a link → 2;
  g9 the reader accepts `locked` beside `default` → 1; g14 the locked value not a route default → 1; g15 the lock not
  written at apply → 2; g16 the finalizer makes no locks → 2; g17 the store drops `locked` → 3; g20 a stale link choice
  for a locked input checked instead of dropped → 1 (survived until the filter moved before the check and the capture 8
  test sent such a choice); g25 the store accepts `locked` beside `default` → 1.
- **R6, a removed test user's landing (D65).** `flow_model._start_of_problem` no longer refuses an unknown role;
  `_landing_issues` warns `unknown_landing_role` per state and role (new WARNING kind); `flow_store.capture_facts` keeps
  only test-user roles in `start_of`; `settings_service._roles_changed` re-validates the flow graph on add and remove.
  Web label in `flow/meta.ts`. Tests: the reader keeps the state and validate warns; removing a test user keeps the
  screen, warns at once with no commit, routes through the screen still plan, the capture facts drop the role, adding
  it back clears it; `test_testexec_landing.py`'s D65 parametrization (`["auditor"]` → None). Mutations: g10 the old
  refusal back → 2; g11 no warning → 2; g12 no re-validation on a user change → 1; g18 the capture facts keep a removed
  role's landing → 1 (survived until the remove-user test read the capture facts).
- **R1–R2, the capture review page (web).** `CaptureReviewPage.tsx` at
  `/applications/:appUuid/testing/captures/:captureId` (router, `captureReviewPath`, `useCapture` polling while
  recording or analysing; breadcrumb Application › Testing › Library; "Back to library"): the status card, the lazy
  `flow/CaptureGraph.tsx` (its own chunk; laid out by the Flow map's `layoutFlowGraph`, which gained an optional
  `labels` map so ELK reserves room for the action names; Enter/Space select a state card, Escape clears), the
  "Recording steps" list of the same items as buttons in recorded order, and the details below (`ProposalsReview only=`;
  nothing selected = every proposal; Apply, Accept all and Discard always cover the whole capture). Pure model
  `flow/capture-graph.ts` (`captureGraph`, `flagStates`, `flagTone`, `stepItems`, `selectedProposals`, `checksToSend`).
  `CaptureDetails`: `PickedChecks`/`PickedRow` (remove, shorten with a must-be-a-part alert), the landing badge on its
  state, picks with no check said. `InputLinks`: a locked row (value, why, no control). `flow/badges.tsx`
  `CaptureFlagBadge` (blocking vs note, with a count and a word). `CapturesPanel`: one row per capture waiting for
  review (kind, name, role, when, proposals, open blocking flags, *Review*), the status cards of captures still
  recording, analysing, at their gate, failed or a composed setup's missing step (every action they had: View run,
  Discard with the confirm, Record workflow), and "Recent captures" (applied, discarded) as links to their read-only
  review page. Types `PickedCheck`, `CheckEdits`, `ContractField.from/recorded/locked`, `CaptureProposal.locks`,
  `InputLinkRow.locked`, `CaptureStateProposal.picked/picked_notes/agent_assertions_dropped`; `applyCapture` body
  `checks`; `logic.ts` `waitsForReview`, `reviewCounts`, `captureFailure`. Tests: `capture-review.test.tsx` (the step
  list and the selection, the landing, the picked checks, the locked input, the shortened text sent as the backend apply
  test applies it, a removal, a stored state's note, analysing and missing captures, the route through the app router),
  `flow/capture-graph.test.tsx` (the model from the real fixture, flags on states / screens / edges, the canvas in jsdom
  with its badges, click and keyboard selection, jest-axe), `library.test.tsx` (the row, its counts, Review → the page,
  every earlier review test now through Review, Recent captures links), `capture.test.tsx`, `input-links.test.tsx` and
  `compose.test.tsx` moved to the page, `breadcrumbs.test.tsx`, `flow/logic.test.ts`, `contract.test.ts` (`FIELD`,
  the input-link row with and without `locked`, the new `capture-picked-checks` check). Mutations: w1 no capture waits
  for review → 10; w2 a shortened text never sent → 2; w3 the details ignore the selection → 3; w4 a locked input gets a
  control → 1; w5 the route serves no review page → 1; w6 no landing badge → 1; w7 the breadcrumb not back to Library →
  1; w8 no `unknown_landing_role` label → 1; w9 selecting a state shows nothing → 5; w10 Apply sends no check edits →
  2; w11 the row never counts open flags → 1; w12 a state flag not on its state → 2; w13 Enter on a card selects
  nothing → 1; w14 picked checks not shown → 3. The label-width change has no jsdom test (jsdom lays out nothing): the
  width probe found the overlap without it (`/tmp/57-19/web-probe-2`: the *Fill evaluation details* label over the
  *form-open* card at every width) and none with it.
- **Versions.** action-capture 0.9.0 (`_picked_note` in the outline, `_picked_prompt_lines` in the segment prompt,
  META, `workflow.yaml`, `registry.json`); genesis-test-authoring 0.10.0 (`SKILL.md` "A mark with `picked` elements
  already has its checks", `skills-registry.json`); `META.skills` unchanged; Genesis `CAPTURE_WORKFLOW_VERSION` 0.9.0.
  Tests: `test_57_19_versions_are_in_step`, `test_57_19_the_outline_shows_the_picks_and_the_prompt_says_a_picked_mark_has_its_checks`,
  `test_every_recording_needs_action_capture_0_9_0_at_start_and_at_stop`. Mutations: f1 the outline shows no picks →
  1; f2 the prompt line removed → 1; f3 the skill line changed → 1; g24 the minimum back to 0.8.0 → 1.

### The mapping table (`picked_checks.RULES`)

| apwt kind | Factories | Check (label) |
|---|---|---|
| `text_input`, `date`, `time` | `textField`, `dateField`, `timeField` | "*L* has a value" (`getValue()` not ""), empty → "*L* is empty" |
| `styled_text` | `richTextEditor` | "has a value" / "is empty" (`isEmpty()`) |
| `picker` | `picker` | "has a value" / "is empty" (the value count) |
| `file_upload` | `fileUpload` | "has a value" / "is empty" (`uploadedFiles()` count) |
| `dropdown` | `dropdown` | "*L* is *V*" (`getSelected()`); nothing → "*L* has no value" |
| `multi_dropdown` | `dropdown` | "*L* is exactly *A, B*" (one value: "is *A*"); nothing → "has no value" |
| `radio` | `radioGroup` | "*L* is *V*"; nothing → "*L* has no selection" |
| `select` | `dropdown` | not pickable: apwt's page model has no native `<select>` |
| `checkbox` | `checkbox` | "*L* is checked" / "is not checked"; a group: "*L* has exactly *A, B* checked" / "nothing checked" |
| `button` | `button` | "*L* is shown and enabled" / "*L* is disabled", as at the mark |
| `link`, `card` | `link`, `card` | "*L* is shown" |
| `tab` | `tabs` | "*L* is the selected tab" (or "a tab that is not selected") |
| `section` | `section` | "shows the section *L*" |
| `dialog` | `dialog` | no check: covered by the screen's overlay (said in the review) |
| `grid` | `grid`, `editableGrid` | read-only: "has rows" / "is empty"; editable: "has *N* rows"; a selection: "has *N* rows selected" |
| `element` (text) | — | "shows '*T*'" (`pageText()` contains it); a part equal to a known output is `{name}` / `routeValue(data, name)`; the person may shorten it |
| `password`, `form` | — | never picked (a password is never read; pick a field or text of a form) |

A pick inside a dialog is read inside it (`a.dialog(<label>)` for the factories a Dialog provides). A text part binds
only to a known output: the Record-from-here start route's outputs, or a typed input that the same action outputs
under the same name; other typed values stay literal; a bound part is at least 3 characters and a whole word.

### The QA probe per kind (L-117)

On GAM Test from a fresh online backup of main (`/tmp/57-19/backup_main.py` → `~/.genesis-57-19`; main was v31),
proof server `:8792`, the officer's program-opened login, the proof apwt from playwright-appian `4146d4a`; picks made
with the real toolbar over CDP, Genesis's table run on them, each check replayed on a second arrival with other data
and a negative control. Nothing saved on QA. Result after D-124: **58 checks, 1 unexpected** (*Mask Evaluators during
Evaluation is No* failed in the negative arrival because that arrival also switched the method to LPTA; the field
depends on the method; not a gap). Evidence: `evidence/57-19-probe/` (scanned, L-105: 15 files, 0 hits; host and local
paths scrubbed).

| Kind | On QA (positive / negative) |
|---|---|
| text_input | ✓ "has a value"; an empty one fails |
| date | ✓ "has a value" and "is empty" |
| radio | ✓ (LPTA fails *Best Value*); a dialog-scoped radio ✓ on another record |
| dropdown | ✓ (another option fails); the inline-labelled *Assignee* needed D-124 |
| multi_dropdown | ✓ "has no value" (needed D-124); a chosen Status fails |
| picker | ✓ (cleared fails) |
| file_upload | ✓ "is empty" (no filled negative: no upload made) |
| button | enabled ✓ / disabled ✓ (disabled needed the `pointerup` and beneath-overlay fixes) |
| link | ✓ (the nav link is on every page; *Update Details* fails on the home) |
| card | ✓ (needed D-124: the image name in the label) |
| grid (read-only) | ✓ "has rows" (selection count not exercised: 0 selected) |
| section | ✓ |
| text | ✓ literal; the record heading's literal fails on another record, its **bound** version (`{solicitationPiid} \| {title}`) passes |
| dialog | no check by design; on QA the dialog frame is covered by fields, so a pick there lands on a field |
| checkbox, checkbox group, tab, styled_text, time, editable grid, multi_dropdown with values | harness copies only (not on these QA screens): picked with the real toolbar and replayed: pass on the filled copy; checkbox, group and multi fail on the unfilled copy (tabs, time, notes, grids equal on both: no negative) |
| select | never pickable (apwt has no native select) |

### The lock matching rule (`picked_checks.lock_choices`)

For each picked choice check (a dropdown, radio group or multiple dropdown pick) of a state's mark, with label L and
value V: the trace's last `set_value` / `select` / `change` / `click` action at or before that mark on a control
labelled L (the element's `label` / `aria-label` / `label_element` text, a radio's `group_label`) must have set V (a
radio's value is its option's label text, a select's its `selectedText`). Then the action proposal that reaches the
marked state or an earlier state of the recording (its `to` is the state, or it comes before it in recording order)
and has exactly one input whose recorded value equals V (for a multiple dropdown, the same values in any order) is
locked on that input. More than one such input on that proposal → none (a person locks by hand); no trace action
setting L to V → none (the value was there before the recording).

### Gates (at `2696cee9` / `01675de` / `4146d4a`; round 1 re-runs at `6b76c9dd` below)

| Gate | Result |
|---|---|
| genesis `pytest -q` (deselect `tests/test_config.py::test_server_readiness_probe`) | 2908 passed, 5 skipped; at `6b76c9dd`: **2910** passed, 5 skipped |
| genesis `ruff check genesis` | clean |
| web `tsc --noEmit` | clean |
| web `eslint .` | 0 errors, 20 warnings (the pre-existing 20) |
| web `vitest run` | 108 files, 1442 passed; at `6b76c9dd`: 108 files, **1443** |
| web `npm run build` + `web/static` | `be859a03`; a rebuild after it left the tree clean; the entry chunk holds no `xyflow` / `elk.layered`, `CaptureGraph` is its own chunk |
| genesis-workflows `validate_library` / `validate_skills` | 19 workflows / 5 skills passed |
| genesis-workflows `pytest workflows` | 755 passed |
| playwright-appian `lint`, `typecheck`, `build` | clean |
| playwright-appian `npm test` (after `4146d4a`) | 105 files, 1526 passed |
| width probe (L-090) | 28 entries at 1280 / 1440 / 1920, light and dark: all clean, 0 page or console errors (`evidence/57-19-probe/web-widths/`) |

No schema change (no m0034); DB stays v33.

### Decisions and deviations

1. **A check reads the route data.** Checks are `async (page, data) => {…}`, reading the page through `appianOf` and a
   bound text through `routeValue`; `routed` passes `this.data`; the screen file imports the helpers it uses.
2. **A text part binds only to a known output** (the start route's outputs, or a typed input the same action outputs
   under the same name); other typed values stay literal.
3. **An empty text-like pick → "is empty"** (D63 lists only "has a value").
4. **A mark with no picks keeps the agent's checks** (an old trace cannot be told from *No element*).
5. **Deviation to confirm: the locked value is not added to D20 (B)'s instance key** (§5 "D20 (B)'s instance key
   includes it as a value"). No case may override a locked value, so it can never split one instance from another, and
   cases on the two branches already plan separate instances (different actions, different transition keys). Adding it
   would change every existing instance key for no case it separates. Review round 1: acceptable (`data_key` keeps only values that differ
   from the defaults, and a locked value is a default no case may override); §5 to be amended.
6. **R6 freshness = re-validate on a test-user change** (the spec's second option), not a freshness-key change: no
   schema change; `capture_facts` filters `start_of` to known roles. The reader no longer reads roles at all, so a
   re-index is never needed for a role change.
7. **No schema change, no m0034.** 8. **`FLOW_INDEX_VERSION` 6.**
9. **The capture graph is its own small React Flow canvas** reusing the Flow map's ELK layout and lazy chunk, not
   `FlowCanvas` (which is `FlowGraph`-specific and has no edge selection). `layoutFlowGraph` gained an optional
   `labels` map (the Flow map passes none, so its layout is unchanged).
10. **A grid pick's kind is `grid` with `state.editable`**; the pick kinds are TAXONOMY ∪ SCOPES types.
11. **Deviation to confirm (review m4): "what happened" on the details panel is the proposal's facts** (its from →
    to, the recorded input values in the
    input rows, the code, the replay, the picked checks), not a separate list of trace steps: the capture API carries no
    trace steps. §2 asks for the recorded steps with their values and the reads: steps without an input (clicks,
    navigation) and the reads are not shown. The user judges the page in part 6 (D64); adding them needs a capture API
    field (the trace's actions and reads per proposal).
12. **Selecting nothing shows every proposal**, so a setup or compose proposal that is not on the graph stays
    reviewable; a stored state or the start route says there is nothing to review there.
13. **A link choice for a locked input is dropped at apply, never refused** (a client that still shows its control).
14. **Not mutation-checked:** the landing check's `check(page, this.data)` in `routed.RouteRun.landing` (the same
    change as the checkpoint's, which g13 proves; a landing check runs before any step, so its data is empty).
15. **Accepted edge (review m2): removing the LAST test user shows no `unknown_landing_role` warning.** An empty
    role set reads as "roles not given" in `landing_states`, `_landing_issues` and `capture_facts`, as before 57-19.
    With no test user nothing can be recorded or planned, and the Setup readiness already says so; telling "none" from
    "not given" would change the one landing reader for every caller, so it is left.

### Lesson candidates

1. **A mutation that survives names the missing assertion, not a wrong change.** Three survived first (g18, g20, g21):
   each test exercised the path but asserted something both versions satisfy (the shortened check's text, the facts the
   capture checks read, a link choice the apply never saw). Read the assertion against the mutant before calling it
   covered. The reviewer's r1–r3 found the same gap one level up: a rule documented in four parts was tested
   for one kind of control. Give each documented clause of a rule its own case.
2. **A layout engine places a label only in the room it was told about.** The Flow map's layout reserves the target
   state's name; the capture graph draws the action's name, so its labels overlapped the cards until the caller passed
   its own words. Only the real-browser probe saw it (L-090).
3. **Moving a review surface moves its tests' entry point.** Every Library review test had to go through *Review*; the
   page's lazy canvas is mocked in those tests and has its own jsdom test, as FlowMapPage's tests do.

### Code-map changes

- playwright-appian: `src/recorder/pick.ts` (`PICK_HELPERS`, `pickElements`, `PICK_KINDS`, `NOT_PICKABLE`,
  `MAX_PICKS`), `src/recorder/page-model.ts`, the toolbar's pick mode, `core/types.ts` `TracePick`/`TracePickState`,
  trace schema `$defs.pick`; D-123, D-124.
- genesis `testexec/picked_checks.py` (new: `RULES`, `checks_for`, `known_bindings`, `picked_entries`,
  `with_picked_checks`, `edited_checks`, `bound_parts`, `text_check`, `lock_choices`). `kb/flow_model.py`:
  `SCREEN_LIB_HELPERS`, `ScreenFile.helpers`, `set_input_locks`, the `locked` reader rule, issue kind
  `unknown_landing_role`. `kb/flow_store.py` `capture_facts` role filter. `kb/testexec_store.py` `locked`.
  `testexec/planner.py` `PlanGraph.locked`, `locked_overrides`. `testexec/route_service.py` locked defaults.
  `testexec/proposals.py` `apply(checks=)`, `_locks_written`. `testexec/capture_finalizer.py` picks and locks.
  `testexec/capture_checks.py` locked link rows. `testexec/settings_service.py` `_roles_changed`. `testexec/routed.py`
  checks get the data. `templates/lib/index.ts` `appianOf`, `routeValue`, `LockedField`. `testexec/flow_index.py`
  `FLOW_INDEX_VERSION` 6. `testexec/recording.py` `CAPTURE_WORKFLOW_VERSION` 0.9.0.
- genesis web: `features/testing/CaptureReviewPage.tsx` (route `applications/:appUuid/testing/captures/:captureId`),
  `flow/CaptureGraph.tsx` (lazy), `flow/capture-graph.ts`, `CapturesPanel` rows + `CaptureStatusCard`,
  `flow/badges.tsx` `CaptureFlagBadge`, `flow/layout.ts` `labels`, `paths.ts` `captureReviewPath`, `hooks.ts`
  `useCapture`, `logic.ts` `waitsForReview`/`reviewCounts`/`captureFailure`, `shared/layout/breadcrumbs.ts` captures,
  `web/src/test/capture-review.tsx` (the page harness), `scripts/probes/phase57-product.mjs` capture cases.
- genesis-workflows `action-capture/graph.py` 0.9.0 (`_picked_note`, `_picked_prompt_lines`);
  `skills/genesis-test-authoring/SKILL.md` 0.10.0.

### What reaches the fleet

The fleet runs the dev checkout's editable venv: the rebuilt `web/static` is served to main and userb at once,
against server processes still running the old Python until a restart (none from this session). The Library there
shows the review rows, and *Review* opens the new page over the old backend (the page reads only fields the old
backend already sends; picks, locks and the landing warning need the new backend and action-capture 0.9.0).

### Review

Round 1 (`reviews/57-19-review.md`): **NEEDS_CHANGES** — M1 major (the lock rule tested only for a single-value
dropdown; the reviewer's mutations r1 "any later proposal is a candidate", r2 "a multiple dropdown's values in
order", r3 "a radio read by `label`" all survived), m1–m4, n1–n3; decisions 5, 6, 12, 13 and 14 acceptable, 11
acceptable if labelled a deviation. Every gate count matched. Fixes (`6b76c9dd`, `07e2ae1b`):

- **M1.** `test_57_19_the_lock_rule_for_a_radio_a_multiple_dropdown_and_only_up_to_the_marked_state`: a radio with
  the real trace shape (read-only from the store copy's capture 1: `change`, value `None`, `group_label` +
  `label_element.text`, no `label`), the other option not locked, a later proposal with the same value never the one
  locked, a multiple dropdown whose trace order differs from the pick. The reviewer's r1, r2 and r3 re-run on the
  working copy → 1 each.
- **m1.** `lock_choices` uses `capture_checks.trace_actions` (the duplicate `_trace_actions` deleted).
- **m2.** Accepted and stated (decision 15). **m4.** Decision 11 labelled a deviation.
- **m3.** The Flow map's proposal message links to the created capture's review page ("Review it",
  `captureReviewPath`; `actions.test.tsx`). Mutation w16 (back to the Library) → 1.
- **n1.** A shortened text's label is made unique against the unchanged labels
  (`test_57_19_a_shortened_text_never_takes_another_checks_label`; mutation n1 → 1).
- **n2.** The shorten preview shows the label the server writes (`capture-graph.shortenedLabel`, the same rule as
  `picked_checks.text_check`, compared on four cases; the page test now reads `shows '{solicitationPiid} created'`;
  mutation w15 → 1). **n3** (3 of 5 cards in view at 1280) is for the user's part-6 judgement.

Round 2 (same report): **SHIP**. The reviewer re-ran every gate at `07e2ae1b` (genesis 2910 / 5, ruff clean, web tsc
clean, eslint 0 errors / 20 warnings, vitest 108 / 1443, a fresh build identical to `web/static`, the entry chunk
free of the graph libraries) and r1–r3: each now fails the new lock test. M1, m1, m3, m4, n1 and n2 fixed; m2
accepted (decision 15); n3 left for part 6. One new optional nit, n4 (the preview's label rule pinned in TS only),
fixed after the verdict in `9f611a6f`: `test_57_19_the_text_label_rule_the_review_preview_mirrors` asserts the same
four cases in Python (mutation `MIN_BIND_LEN` 3 → 2 → 1; the file 18 passed, ruff clean).

Decision 5's acceptance means §5's sentence "D20 (B)'s instance key includes it as a value" should be amended (for
genesis-docs / genesis-spec).

## Context manifest

```toml
areas    = ["browser-testing", "web-shell"]
adrs     = ["ADR-027", "ADR-071", "ADR-081", "ADR-082", "ADR-083", "ADR-093"]
lessons  = ["L-011", "L-015", "L-034", "L-067", "L-089", "L-090", "L-096", "L-105", "L-109", "L-110", "L-117"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-18-part5-fixes.md", "tracker:specs/phase-57-test-flow-model/57-04-apwt-recorder-and-fingerprint.md", "tracker:specs/phase-57-test-flow-model/57-11-flow-map-and-pages.md"]
code     = ["playwright-appian/src/recorder/**", "playwright-appian/src/core/taxonomy.ts", "genesis/genesis/testexec/**", "genesis/web/src/features/testing/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-04", "57-07", "57-11", "57-16", "57-17", "57-18"]
```
