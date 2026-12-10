# 57-19 — The capture review page, element-picked state checks, value-decided branches

> **Status:** SPEC-DRAFTED 2026-12-09 (D61, D62, D63, D64). Repos: playwright-appian (`src/recorder/**`,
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
  as a value.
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

*(genesis-dev fills: bases, commits, each change with its test and mutation result, the mapping table and the probe's
per-kind results, the lock matching rule, gates, decisions/deviations, lesson candidates, code-map changes, review.)*

## Context manifest

```toml
areas    = ["browser-testing", "web-shell"]
adrs     = ["ADR-027", "ADR-071", "ADR-081", "ADR-082", "ADR-083", "ADR-093"]
lessons  = ["L-011", "L-015", "L-034", "L-067", "L-089", "L-090", "L-096", "L-105", "L-109", "L-110", "L-117"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/57-18-part5-fixes.md", "tracker:specs/phase-57-test-flow-model/57-04-apwt-recorder-and-fingerprint.md", "tracker:specs/phase-57-test-flow-model/57-11-flow-map-and-pages.md"]
code     = ["playwright-appian/src/recorder/**", "playwright-appian/src/core/taxonomy.ts", "genesis/genesis/testexec/**", "genesis/web/src/features/testing/**", "genesis-workflows/workflows/action-capture/**", "genesis-workflows/skills/genesis-test-authoring/**"]
upstream = ["57-04", "57-07", "57-11", "57-16", "57-17", "57-18"]
```
