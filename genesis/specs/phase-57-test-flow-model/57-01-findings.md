# 57-01 — Findings: the test flow model (states, paths and branches between data setups and test cases)

> **Status:** DONE (spec) — Q&A with the user 2026-12-02; decisions D1–D26 in §5 (D2/D4/D5 rewritten after the
> external review, §6). Parent: `specs/phase-57-test-flow-model.md`. Proposed ADRs: `adr-drafts.md`.

---

## 1. The problem (as stated by the user, 2026-12-02)

A test scenario (e.g. TS-000002) holds ordered test cases (e.g. TC-7, TC-17) and may select one data setup that runs
before them. A data setup takes the application only to a certain point: for an *Edit Summary* check, the setup
creates the request and lands on the request summary. The cases cannot be verified there: the user must first click
the *Edit Summary* action and wait for its form to open. **Nothing in Genesis owns these intermediate steps** between
the end of a data setup and the starting point of a test case.

The user's picture of the fix is a **sequence with sub-steps**:

1. click Create request · 2. wait for the form · 3. fill the form — **3.1, 3.2, 3.3 = the cases verified on the
   filled form** · 4. Submit · … · 6. navigate to the request summary · 7. click Edit Summary · … · 10. the form is
   open — **10.1 = the cases verified on the Edit Summary form**.

Because every case sits at a known step, the steps before any case can be traced. Several scenarios can be joined
(a union) into one straight flow. The flow **branches** (Submit vs Cancel on the create form), with cases on each
branch, so the whole thing is a **tree (graph) of the application's workflows**. The user's open questions: is it
possible, is it practical, and how is it created and maintained.

## 2. How Genesis works today (verified in code, 2026-12-02)

Paths: `genesis/` = the platform repo, `workflows/` = `genesis-workflows/workflows`.

### 2.1 The test model (Phases 49 and 51)

- **genesis.db (catalog only, ADR-081).** Scenario `kb_test_scenarios` (m0025; `setup_id` nullable FK +
  `changes_shared_data` added in m0026:272-276) · case `kb_test_cases` (`gherkin_json`, …) · scenario steps
  `kb_test_scenario_steps (scenario_id, case_id, position)` · action `kb_test_actions` and data setup
  `kb_test_setups` (m0026:131-155; `key, name, area, slug, role_key, path, content_hash, contract_json, status, origin,
  last_replay_json`) · case script `kb_test_case_scripts` (one per case) · `kb_test_refs` (derived from imports).
- **Workspace files.** `actions/<area>/<slug>.ts` (`defineAction`), `setups/<slug>.ts` (`defineSetup`, outputs only),
  `cases/TC-000123.ts` (`defineCase`, "its When + Then"); `suites/**` and `playwright.config.ts` are generated.
- **Contract.** `contract_json = {inputs, outputs}` only; unknown keys are rejected (`testexec_store.py:118-135`).
  There is **no start page, precondition or end page**. 51-01 D28 says an action "assumes a starting page and state";
  that assumption is modelled nowhere.
- **Setup selection is per scenario** (`kb_test_scenarios.setup_id`, `RegressionService.set_scenario_setup`,
  `api/testing.py:443`). No per-case setup.

### 2.2 Execution (`genesis/testexec/generator.py`)

- The setup runs in its own Playwright project `setup:<instance>` and saves only its outputs to
  `$GENESIS_RUN_DATA/<instance>.json` (`_setup_ts` 452-468, `support_ts` 366-430). **No browser state crosses over.**
- Each scenario is one `test()` in `suites/<instance|none>/NNN-TS-key.spec.ts` (`_scenario_ts` 471-491); its cases are
  sequential `test.step`s on one page per role (`RolePages.ctx`, 406-430); `workers: 1`.
- **The first case starts on a blank signed-in page** and must navigate itself (`genesis-test-authoring` SKILL.md
  83-85); later cases continue on the previous case's page. The `story-verification` author agent
  (`workflows/story-verification/graph.py:776-802`) is told only that, plus `ctx.data` (the setup outputs).
- **Consequence.** The intermediate clicks end up inside each case script, mixed with the checks: duplicated across
  cases, coupled to the previous case's end page, and a navigation failure reads as a case failure (a product defect
  under ADR-084) rather than "blocked".
- No precondition / entry / preamble / beforeEach concept exists in the generator or the Phase 51–56 backlog.

### 2.3 Recording (Phase 51: 51-07, 51-16, 51-17, 51-18)

- **Record workflow** (Testing → Library, `RecordDialog.tsx`; `POST /applications/{app}/testing/recordings`,
  `api/testing.py:804`) starts `apwt record start --detach` from the app process (`testexec/recording.py`). The human
  drives a visible Chromium on QA, signed in as the chosen role's test user (the recorder never holds the password).
  One recording at a time; one recording = one role (51-01 D13).
- **Captured:** apwt trace `playwright_appian.trace.v1` at `<workspace>/captures/<id>/trace.json`
  (`playwright-appian/src/core/types.ts:128-230`): `start_url`, `pages_visited[{page_number, url, actions[]}]`; each
  action has `action` (click/input/…/navigate/…), `url`, element attributes (label, aria-label, role, …), `value`,
  `scope`, `gridContext`. **No screenshots, DOM/a11y snapshots, page titles, record-type or form titles.**
- **Split.** Stop launches the `action-capture` workflow: `generate` → `segment` (agent + trio) → `v_segment` →
  `replay` ↔ `heal` → `present`. The segment agent splits at business boundaries (SKILL.md §4: a dialog opened or
  closed, Create/Save/Submit, a navigation to another page or record), makes typed literals inputs and created ids
  outputs, prefers reuse (`match: reuse|update|new`), and writes `proposals.json` in recorded order. The human
  accepts per item; apply commits with `origin='record'` (`proposals.py`).
- **What the split throws away:** the order (A followed B) is kept only in the setup's `uses` list; **no start or end
  state** per action; library rows have **no `capture_id`** (the only link is the commit message "Apply capture #N").
  A recording holds **no assertions** and has **no branch notion** (a second recording from mid-flow is an unrelated
  capture; `start_path` can only pick a start URL).

### 2.4 How scenarios are grouped today (Phase 49)

- **Created by** the `test-design-analysis` workflow: one agent turn per epic writes cases, then one turn composes
  scenarios over the whole pool (`compose_scenarios_prompt`, `workflows/test-design-analysis/graph.py:1388`); Finalize
  turns them into TC-/TS- records (`genesis/services/testdesign_stage.py`). Users can also create, reorder and edit
  steps by hand (`TestScenarioPage.tsx`; `PUT /test-scenarios/{id}/steps`, `api/testdesign.py:418`).
- **The grouping rule is the opposite of D7.** The prompt defines a scenario as *an end-to-end flow a tester runs
  (e.g. create a request, submit it, then approve it)*: an ordered list of case refs, at least 2 steps, every case in
  at least one scenario, plus new `e2e-N` cases for hand-offs between stories. Scenarios span stories (49-01 D2, D14).
- **No "where" field on a case** (`kb_test_cases`, m0025: no area/screen/form/tag). The only location signal is
  `kb_test_case_objects` (case → Appian object, ADR-079), which can include the interface.
- **No validation** that a scenario's cases share a screen or need one flow (`_check_step_cases`,
  `kb/testdesign.py:729-750`, checks suite membership and not-retired only). Execution runs one setup per scenario
  (`generator.py:8-20`), but nothing checks the cases need only one.

### 2.5 Live check: feature 6 (`GET /api/features/6/test-suite`, main :8760, 2026-12-02)

Feature 6 (Evaluation Instructions field, app `_a-0000e5bc-…_930416`): 34 cases, 7 scenarios, all `ready`; only
TS-000002 has a data setup (`setup_id` 1). Screens inferred from each case's Given/title and its linked interfaces
(`kb_test_case_objects`).

| Scenario | Screens its cases are verified on | Fits D7? |
|---|---|---|
| TS-000001 Create Evaluation form (6 cases) | Create Evaluation form; TC-000008 checks the same form reached by a second path (`AS_GSS_FM_createEvaluationFromSolicitation`) | yes, but one case needs two routes to one screen |
| TS-000002 Create persists + renders in summary (TC-7, TC-17) | Create form → submit → summary (an end-to-end hand-off, GNS_000007 → GNS_000014) | **no** |
| TS-000003 Update Evaluation action (6 cases) | Update Evaluation form; TC-000015 saves and checks the persisted value (summary objects linked) | mostly; TC-15's check is after the Save edge |
| TS-000004 Summary read-only (5 cases) | Summary | yes |
| TS-000005 Summary truncation / Show more (7 cases) | Summary — but each case needs **different data** (≤500, exactly 500, 501, >500, max length) | screen yes, **one data instance no** |
| TS-000006 Legacy evaluation, empty state, fill via Update (6 cases) | Summary + Update Evaluation form; needs a **legacy record** (null instructions, created before the field existed) that the UI cannot create | **no** |
| TS-000007 Summary character count (2 cases) | Summary; stored vs truncated value = two data instances | screen yes, data no |

Findings: (1) the agent's journey grouping (§2.4) shows in TS-2, TS-3 (TC-15) and TS-6; (2) **one screen does not
mean one data instance**: boundary and variant cases on the same screen need different records (TS-5, TS-7), so
screen grouping alone does not guarantee "one request per scenario"; (3) some data cannot be produced through the UI
at all (TS-6's legacy record, ADR-082 allows UI-only data changes), so it must pre-exist on QA; (4) a case's check can
sit after a transition (TC-15: When = Save, Then = the stored value), so it is verified at the state the Save reaches;
(5) one case can need the same screen through two routes (TC-8).

## 3. How other products solve it (web research, 2026-12-02)

Content was rephrased for compliance with licensing restrictions.

| Approach | Products | What it gives | What it lacks |
|---|---|---|---|
| Reusable step blocks | [mabl flows](https://help.mabl.com/hc/en-us/articles/19078188344980-Flows) (nested, parameterised — [nested flows](https://help.mabl.com/hc/en-us/articles/47845030358932-Nested-flows)); Tosca [reusable TestStepBlocks](https://docs.tricentis.com/tosca-cloud/en-us/content/create_tests/design_reusable_teststeps.htm) + [recovery scenarios](https://docs.tricentis.com/tosca-cloud/en-us/content/create_tests/design_recovery_cleanup_scenarios.htm); Xray Preconditions ([the 90 %-repeated-steps complaint](https://community.atlassian.com/t5/Jira-questions/I-need-an-xray-test-as-precondition-for-another-test/qaq-p/2045938)) | no duplication; an edit propagates | no order, no branches; every path wired by hand |
| Shared Givens | Gherkin [Background](https://cucumber-rs.github.io/cucumber/main/writing/background.html) | steps run before each scenario of a feature | one fixed prefix per feature |
| Isolated tests | Playwright [best practices](https://playwright.dev/docs/next/best-practices) | each test reaches its state cheaply; no cascades | repeats work; no flow view |
| Model-based testing (state transition) | [GraphWalker](https://github.com/GraphWalker/graphwalker-rs) / AltWalker (vertices = states where checks run, edges = transitions, guards, shared states across models, generators + stop conditions such as [`vertex_coverage(100)`](https://docs.getxray.app/display/XRAY640/Model-Based+Testing+using+AltWalker+and+Python)); Curiosity [Quality Modeller](https://knowledge.curiositysoftware.ie/docs/reusable-subflows) (flowcharts, subflows, a master model, [smallest covering path set](https://knowledge.curiositysoftware.ie/docs/advanced-configuration-1)); Tosca [TestCase-Design](https://docs.tricentis.com/tosca-cloud/en-us/content/testcase_design/testsheets.htm) | the user's picture exactly: union, branches, generated paths, coverage | the model must be built and maintained |

Industrial evidence: GraphWalker on large web/mobile apps improved path coverage and real-fault detection
([Saha et al.](https://arxiv.org/pdf/2104.02152.pdf)); adoption remains sparse
([Bernardino et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC9149667/)) and **crafting the models is the main
obstacle** ([UMD, ITNG 2015](https://www.cs.umd.edu/~atif/papers/itng2015.pdf)).

### 3.1 Mapping to Genesis

| User's sequence | MBT term | Genesis today |
|---|---|---|
| click Create, Submit, click Edit Summary | edge (transition) | action `ACT-` |
| "form open", "on the summary" | vertex (state) | **missing** |
| 3.1, 3.2, 10.1 | checks at a vertex | test case `TC-` |
| create → submit → summary | a stored path | data setup `DS-` |
| Submit vs Cancel | two edges out of one vertex | two unrelated actions |

The only missing concept is a **named state**. If every action declares its start and end state and every case
declares the state it is verified at, the graph, the union and the path to any case are computed.

### 3.2 Constraints found so far

- **Appian writes cannot be undone**: after Submit the Cancel branch cannot be tested on the same request, so a tree
  runs as several root-to-leaf paths that re-run the data-creating edges; a browser cannot fork.
- **One walk vs many paths**: a single covering walk is fast but one broken edge blocks everything after it;
  per-case paths are isolated but repeat work. A broken edge must mark downstream cases **blocked**, not failed
  (fits ADR-084).
- **Each state needs a cheap "am I here?" check**, or a wrong turn surfaces as a confusing case failure.
- Existing actions, setups and case scripts carry no states: migration is a question.

### 3.3 Appian signals for a state fingerprint (code research, 2026-12-02)

Sources: the Appian platform repo `/Users/ramaswamy.u/repo/ae` (paths below relative to `appian-libraries/`), apwt
(`playwright-appian/src`) and the Genesis KB parser. A fingerprint must be the same on every arrival and independent
of record ids, data, user and environment (objects are deployed, so stubs and UUIDs match between dev and QA).

| Signal | Stable? | Evidence |
|---|---|---|
| URL design stubs: `siteUrlStub`, `pageUrlStub`/group, `recordTypeUrlStub`, `viewUrlStub`, `reportUrlStub` | **yes** (design stubs) | `ae/.../urlrewrite/ReactSitesFilterForwarder.java:74-76`; `ae-plugin-rest-apis/.../SiteRestService.java:434,972,988`; `GWTPlaceChange.web.js:27-142` |
| URL per-instance segments: `opaqueRecordReference`, `taskId`, `opaqueActionId`, `processModelOpaqueId` | **no** (encrypted / per instance) | `OpaqueUrlBuilderImpl.java:103,235`; `RecordsSailFunctions.java:873,950-961` |
| Record-action dialog | **URL does not change** when it opens in a dialog (inferred, strong) | `RelatedActionLink.jsx:270-293`, `recordActionWidgetHelpers.js:27-37` |
| Dialog `role=dialog` + `aria-label` | yes, if the action title is static; the label is the **evaluated** action title | `ModalDialogLayout.jsx:~351-360`; `RecordActionModal.jsx:102`; apwt `taxonomy.ts:247-302` |
| Section `role=region` + `aria-labelledby` heading text | yes for static labels (only when the section has a label) | `SectionLayout2.jsx:401,514-516,620-626`; apwt `page-helpers.ts:134-148` |
| Tabs `role=tab` + `aria-selected` | likely (not inspected in ae) | apwt `agent/snapshot/page-script.ts:347-354` |
| Record header title | **no** (evaluated per-record title) | `RecordViewsFeedSupplier.java:99-146` (`RECORD_HEADER`) |
| `_cId`-based element ids | **no** (varies per render) | `EvaluatorUtils.java:21,57` (tests normalise it away); `RecordActionModal.jsx:75` |
| CSS tokens `File---class` | deterministic per build, can change across Appian versions | `sail-client/web/config/postcss.config.js:47-53` |
| `data-testid` | per component *type* only (presence marker) | `sail-client/src/components/*/test-ids` |
| SAIL `testLabel` | not rendered in the DOM (inferred) | `.kiro/steering/sail/sail-interface-components.md:447`; only `_KeyboardShortcutsManager.jsx:185` in the client |
| Design-object UUIDs in DOM or UI responses | **none found** | — |
| "Page settled" | apwt `waitForAppian` (no `/suite/` XHR in flight for a quiet window) | `playwright-appian/src/wait.ts:1-80` |

**KB link.** Record-type `views[].url_stub` and site `pages[].url_stub` + `ui_object_uuid` are already in
`kb_objects.metadata_json`; the record type's own `url_stub` and the Site / Control Panel `url_stub` are parsed but
not on the parser allowlist (`genesis_appian_parser/api.py:~48-70`), and record-action titles are stripped as SAIL
expressions. Adding the stubs is metadata, not SAIL (ADR-037). No URL→object index exists today.

**Limit.** A fingerprint identifies a *screen*. Two states that differ only in data ("Create form open" vs "Create
form filled") have the same screen fingerprint.

## 4. Options considered

| Question | Options | Chosen |
|---|---|---|
| Where do the steps between a setup and a case live? | (A) in the case script (today); (B) the setup ends on the page; (C) scenario-level entry steps; (D) per-case entry from library actions; (E) a flow graph with states | E, which generalises D (D1–D5) |
| How is the graph authored? | drawn (Curiosity-style flowcharts); derived from declarations; recorded | recorded, stored as declarations, graph derived (D1, D13) |
| Who names states? | (a) agent; (b) human while recording; (c) both | c (D3) |
| Where is the mark control? | (a) toolbar in the recorded window; (b) Genesis recording panel; (c) shortcut only | a (D16) |
| State identity | name; fingerprint; screen + workflow state | screen + workflow state (D2, after review) |
| States with no visible difference | (a) assertion required; (b) route-verified allowed | b (D5) |
| What is a scenario? | journey (Phase 49); screen-strict; screen-preferred | screen-preferred (D7) |
| Regression | run every case; walk flows only; walk + ride-along | walk + ride-along (D8, D9) |
| Old test code | backfill by replay; re-record; leave as is (run / retire) | leave and keep running (D12) |
| Storage of graph facts | DB rows edited in UI; workspace files indexed | files (D13) |
| Flow map | visual graph now; list first | visual graph now (D14) |
| Delivery | one phase; split (walk later) | one phase, one release (D15) |

## 5. Decisions (Q&A with the user, 2026-12-02)

| # | Decision | Reason |
|---|---|---|
| D1 | **The flow graph is authored by demonstration, not drawn.** People do not draw or edit flowcharts; they show the flow by using the application through **Record workflow**, and Genesis derives the graph from what was recorded (as it already derives actions and data setups). | The user built Record workflow for exactly this; the cost of building and maintaining hand-drawn models is the main reason model-based testing is abandoned in industry (§3). |
| D2 | **Two identities, both program-owned: a *screen* and a *workflow state*** (revised 2026-12-02 after the external review, §6, which found that the first D2 — "same fingerprint = same state" — contradicted the first D5). A **screen** is a structural Appian location identified by its *screen fingerprint* (D4); two proposals with the same screen fingerprint are the same screen. A **workflow state** is a meaningful point on a screen (e.g. screen *Create Evaluation form* → states *open*, *filled*, *validation error*); it belongs to exactly one screen and is identified by program code as (screen, state key), never by its name, which is a human label. The arriving action does **not** define a state: two different actions may lead to the same state. The agent matches proposals against existing screens and states (`reuse \| new`, as it does for actions); program code flags a "new" screen whose fingerprint already exists and a "reuse" whose fingerprint differs; merge and split repair what slips through. | An agent names things differently across runs and can give two things one name; identity owned by program code keeps the union of recordings and the planning sound (agents propose, program code decides: cf. ADR-075, ADR-089). Separating screen from state removes the contradiction without losing the ability to attach cases to "filled" vs "open". |
| D3 | **States are placed and named by both the human and the agent (option c).** The human marks states while recording ("I am now at X"); those marks and names win. The agent proposes a state at every split point the human did not mark, and the human confirms in the proposal review. | The human's marks carry the names that matter for testing (where cases attach); the agent keeps the graph connected between them. |
| D4 | **Screen fingerprint = required signals plus optional signals; it establishes *location* only** (revised 2026-12-02 after review). Required: (1) *place* = the URL reduced to its design stubs (site, page/group, record type, record view, report), every per-instance id removed; (2) *overlay* = the top open dialog's `aria-label`, or none. Optional: (3) *structure* landmarks = 1–3 static section headings or the selected tab, promoted to required only when place + overlay are not unique. Each signal is yes/no — no confidence scores. Program code enforces it: signals are read only after `waitForAppian` settles; a fingerprint is *stable* only when two arrivals with different data read the same (signals that differ are data and are dropped) — this proves stability, not uniqueness; *uniqueness* is a separate check that no two screens of the application share a fingerprint (on a clash the human picks a discriminating landmark from the differing signals); a known screen that stops matching becomes *stale* (D21), never guessed. The design stubs resolve the screen to KB objects for impact (ADR-079). Proven by the live QA probe before the build relies on it (D25, L-117). | Appian renders no stable test id (`testLabel` is not in the DOM; `_cId` ids vary per render) but its URL stubs, dialog labels and section headings are design-derived; a list of required conditions survives conditional content where a whole-page hash breaks. Yes/no signals keep "am I here?" a clear answer; the review's per-signal confidence levels were declined as fuzzy. |
| D5 | **A workflow state is verified by its screen fingerprint plus optional *state assertions*; a state with no assertion is *route-verified*** (revised 2026-12-02 after review; option (b)). State assertions are explicit, observable conditions on the screen — *interaction state* (a control enabled/disabled, a validation message shown) or *business state* (a visible record status) — added where they can be. A state with no assertion is checked by its screen fingerprint plus the route that reached it, and is shown as a weaker check (*route-verified*). Two states on one screen with no assertion that tells them apart must be explicitly confirmed as distinct by a person. | User (2026-12-02) chose (b): forcing an assertion onto every state would make people invent awkward checks for states defined by what was done ("filled"); (b) is honest about how strong each check is. Principle from the review: the screen fingerprint establishes location; state assertions establish the conditions that make it meaningful. |
| D6 | **A test scenario is a curated group of cases, not a journey.** Inside a feature, the person groups the cases written for one story's change by functionality; running a scenario runs **only its cases**, to prove that story's change. The flow graph is application-wide and shared by every feature: to reach a scenario's cases, Genesis travels through existing states and actions, but it does **not** run the cases that other features or stories attached to those states. | The user's model (2026-12-02): a new feature often touches an existing branch of the application; its stories' scenarios must verify only the new change, not re-run that branch's existing cases (that is the regression suite's job). |
| D7 | **A scenario should group the cases verified on one screen, but may span screens and data when it must** (amended the same day, see below). Test Design prefers one screen (D2, D4) per scenario: all of a story's Create-form edits together, the summary page's cases in another. When a scenario's cases need different screens or different data (boundary values, a legacy record), running that scenario may create several requests; that is accepted. The planner groups the cases into as few data instances as it can (cases that share a screen and data share one request) and shows the cost (how many requests a run creates) before it runs; it does not block. Within one data instance, cases run in route order. Phase 49's journey grouping (§2.4) changes to this preference, so the `test-design-analysis` compose prompt and critic change, and ADR-078's scenario meaning needs an amendment. | User (2026-12-02): first stated as a strict one-screen rule to avoid creating many requests; then relaxed after feature 6 (§2.5) showed same-screen cases needing different data. The cost of extra requests is paid only when that one scenario is run for its story, never by the regression suite (D8). |
| D8 | **The regression suite traverses the flow graph; it does not run every case.** A regression run walks the application's graph with a practical, low-cost set of executable routes that covers every eligible state and transition (cf. GraphWalker `edge_coverage(100)`, §3), checking each screen fingerprint and state assertion on arrival; coverage semantics in D18. Story scenarios and their cases run only when that scenario is run. | User (2026-12-02): running every scenario's cases in regression would create a very large number of requests and take very long; regression's job is to prove the flows still work. Replaces Phase 51's regression model (regression items reference feature scenarios, §2.4), so the regression suite, its schedule (ADR-087) and ADR-081's execution model need review in this phase. |
| D9 | **A regression walk also runs the cases marked "regression" that ride along for free.** A person marks a few cases *regression*; the walk runs a marked case only when (1) its state is on a route the walk already takes, (2) it needs no data beyond what that route already created, and (3) its declared effect is *read-only* or *navigation* (D19) — a fingerprint check after the case only detects state corruption, it cannot prove the data was not changed. Genesis shows at marking time whether a case is eligible ("rides along at *Create Evaluation form, filled*" or "needs its own data — not eligible"). A ride-along case whose assertion fails is reported against itself and does not stop the walk; an infrastructure failure or a broken fingerprint after it (state corruption) stops that route and blocks what follows (D17). | User (2026-12-02): wants a few behavioural checks in regression without creating any extra request; a flows-only walk would miss a broken rule (e.g. the 4,000-character cap) while every flow still passes. |
| D10 | **A case's data is declared as route values plus named QA fixtures, never as free text alone.** (1) *Route values*: the case sets values for the inputs of the actions on its route (e.g. `fill-create-evaluation.instructions = <501 chars>`); every input it does not set keeps the recorded value. Cases with identical route values share one request; a case that sets none can ride along (D9). (2) *Fixtures*: data the UI cannot create (TS-6's legacy evaluation) is a named fixture — a known record that already exists on QA, found through a search action, never created by Genesis. The contracts are in D20. | Program code cannot compare Given text, so it could not group cases into requests (D7) or decide ride-along (D9). Fixtures keep Genesis inside ADR-082 (QA data changes only through the UI) for data no UI path can produce. |
| D11 | **A case is bound to its state at scripting time, not at Test Design.** (1) Test Design gives each case a *target screen* (a name plus its existing KB object links: interface, record view, record action) and no state. (2) When the story's cases are scripted (the `story-verification` author step), the agent proposes the case's state from the graph; program code checks the state exists and that its KB links (via the URL stubs, D4) agree with the case's linked objects; the human confirms any disagreement. (3) If the screen has not been recorded yet, the case stays *unbound*; running its scenario reports "needs a recording of <screen>" and offers **Record from the nearest known state**. | Cases are written from the spec before the screen exists; states exist only after a recording on QA. Binding at the first point the screen can exist keeps Test Design independent of QA and turns a graph gap into a clear "record this" task instead of a failing case. Agent proposes, program checks, human confirms (D2). |
| D12 | **No migration of existing test code; old items keep running as they do today.** Existing actions, data setups and case scripts get no states, no backfill and no re-recording; the flow graph starts fresh from new recordings. The current execution path (a case with no declared state navigates itself from a blank page) stays alongside the route planner, and the Phase 51 scenario-based regression suite keeps working beside the new graph walk (D8). A case script that declares no state is *legacy* and runs today's way; a new case with no script yet is *unbound* (D11). | User (2026-12-02): "leave the old items, we don't need them", then chose to keep them running rather than retire them. Cost accepted: two execution models to maintain and test. |
| D13 | **States, action from/to and case bindings live in the per-app workspace files; genesis.db only indexes them** (ADR-081). A screen is a file (e.g. `screens/<slug>.ts`: name + screen fingerprint, D4) and declares its workflow states (key, name, optional state assertions, D5); an action declares `from`/`to` states in its `defineAction` contract; a case declares `at` (its state) and `data` (route values, D10) in `defineCase`. The graph's edges and each case's state are a derived index built from the files, like `kb_test_refs` from imports today. No UI form re-enters these facts. | One home and one reader per contract (L-109); ADR-081 already puts test code in files and only the catalog in the DB; the alternative (DB rows edited in the UI) would create a second home that drifts from the code. |
| D14 | **A polished visual Flow map ships in this phase.** A per-application Testing page draws the graph (states as nodes, actions as edges, branches visible; per state the attached and regression-marked case counts); a state's side panel shows its fingerprint, cases and in/out actions with *Record from here*, *Merge with…* and *Split* (each a proposal, D13). The scenario page shows planned routes and request cost (D7); the case page shows its binding and ride-along eligibility (D9); the regression page shows the walk. The look is approved from mockups before the build (as Phase 56's 56-02), and the graph honours the run-graph lessons: level-of-detail for large graphs (L-034), cycle-aware ELK layout with pre-reversed back-edges (L-067), the heavy library loaded lazily (L-015), design tokens and shared controls (ADR-055, ADR-093), and a real-browser check at several widths and both themes (L-090). Refined after review: the map is navigable by hierarchy derived from the screen fingerprint's place (application → site/page or record type → screen → states) with zoom, pan, minimap and search, never all states at once; the inspector also shows the state's role, provenance and lifecycle status (D21); an *execution overlay* highlights a scenario's planned route, regression coverage, and outcomes (D17) on the graph. Graph usability is a first-class acceptance requirement. | User (2026-12-02): "I want a very good looking graph in this phase"; the picture is what shows the branches and the union the user described. |
| D15 | **One phase, one release; built in sub-phases.** Everything decided here (the live probe, the apwt recorder work, the model and index, action-capture, Test Design, the route planner and generator, the regression walk with ride-along, the Flow map) ships together in one coordinated release of playwright-appian, genesis and genesis-workflows. The regression walk is not split into a later phase. Internally the sub-phases are independently testable vertical slices (engineering milestones, not releases), so a fundamental problem surfaces early rather than at the end. | User (2026-12-02): "releasing this in half doesn't make sense". |
| D16 | **States are marked from a floating toolbar inside the recorded browser window** (a *Mark state* button + name field, plus a keyboard shortcut). The toolbar lives in an isolated layer (shadow DOM): its clicks never enter the trace and it is excluded when the fingerprint is read. The live probe proves it changes neither Appian's behaviour nor the fingerprint. | User (2026-12-02): marking happens at the moment the person is looking at the state, without switching to the Genesis tab, so the human's name (which wins, D3) is given in context. |
| D17 | **Execution is a first-class model: route, execution instance, checkpoint, recovery, outcome** (review §6, issue 3). A *route* is a sequence of actions from a start state to a target state. An *execution instance* is a fresh browser context per role plus fresh data, in which one route runs; because Appian writes cannot be undone, a branch never reuses another branch's instance, and *reset* always means a new instance from the role's start state. A *checkpoint* is a state verified on arrival (D4, D5). *Recovery*: when a transition fails, the route stops and every case and transition after it is *Blocked*; no agent heals at run time (executions are program-only, ADR-081). Outcomes: **Passed**, **Failed** (an assertion or the product's behaviour), **Blocked** (a prerequisite transition, checkpoint or fixture failed), **Unverified** (no sufficient evidence, e.g. an unbound case), **Stale** (a graph element needing revalidation), **Skipped** (deliberately excluded); an assertion failure, an infrastructure failure and state corruption are reported as different causes. Every new outcome is added to every consumer of results, backend and web, with a parity test (L-094, L-122); story verification maps Blocked to its gate, not to a product defect (ADR-084). | Deriving the graph is the easy part; executing its routes reliably against stateful Appian is the hard part, so its semantics must be explicit, not hidden in the generator. |
| D18 | **Coverage is measured as state coverage and transition coverage; the planner's objective is a practical, low-cost set of routes, never a promised minimum** (review §6, issue 4). The model lets an edge carry conditions (an action plus the route values it needs, D10), so *conditional coverage* can be added later; this phase does not measure it. | Covering every edge of a directed graph with cycles, constraints and irreversible actions is not a shortest-path problem; promising a minimum would be a hard guarantee for no user benefit. Conditional combinations multiply fast. |
| D19 | **Each case declares its effect: `read-only`, `navigation`, `mutating` or `unknown` (the default)** (review §6, issue 5), in its case file (D13). Only `read-only` and `navigation` cases can ride along (D9); `mutating` cases run in their own execution instance; `unknown` is never eligible until declared. | A fingerprint check after a case cannot prove the data did not change (open, edit, save, return leaves the same fingerprint); eligibility must come from the declared behaviour. |
| D20 | **Route-value and fixture contracts** (review §6, issue 6). (A) An action input declares `required` and a recorded `default`; a case may override it; a *runtime-resolved* value comes from an earlier action's output (e.g. the created id). (B) The key that decides which cases share one data instance is: route identity + every resolved input value + fixture keys + role/execution context + declared dependencies between cases. (C) A fixture is a contract: stable key, a discovery strategy (a search action and its criteria), expected initial conditions (state assertions), an owner, and it is **found and validated before every run**; a missing or changed fixture makes its cases Blocked ("fixture not found"), never silently assumed. Environment is always the single QA environment (ADR-082). | Without a contract the planner cannot group cases safely, and a fixture deleted on QA tomorrow would turn into misleading failures. |
| D21 | **One lifecycle ladder for every graph element, with provenance** (review §6, 4A and 4B, merged). Screens, states and transitions move *proposed → accepted → verified → stale → broken*, plus *deprecated* (no longer a supported flow). *Proposed* = agent or human proposal awaiting review; *accepted* = confirmed in review (a human-marked state enters here); *verified* = program-proven (fingerprint stable, D4; transition replayed); *stale* = its signals or the KB objects behind it changed and it needs revalidation; *broken* = it can no longer be verified and needs re-recording. The planner uses only accepted and verified elements; a route through an accepted-but-unverified element yields Unverified, not Passed. Provenance on every element: the capture id (fixes the missing `capture_id`, §2.3), recording time, environment (QA), proposer (human or agent), source action, and the KB sync it was checked against. | The review's separate lifecycle list and confidence list describe the same thing; one ladder is simpler to show and to reason about. Without provenance a changed graph cannot be diagnosed. |
| D22 | **Roles and session boundaries are explicit in the graph** (review §6, 4C). Every action has a role; a change of role between two actions is a *session boundary*: the planner opens that role's session (program-opened, QA-pinned, credentials never reach an agent: ADR-083) and continues from the role's start state, finding the data through earlier outputs (e.g. the created id via a task list or search action). Graph validation refuses a route whose hand-off has no reachable entry for the next role. | A graph can look connected while a transition cannot run as the next user; the recording model is one recording per role (51-01 D13). |
| D23 | **The graph is a canonical model derived from many recordings, and it is validated** (review §6, 4D and §6 "missing"). Recordings are evidence; edges are deduplicated as (from state, action, to state); two recordings that reach the same state by different paths add alternative edges, not duplicate states. Recording a new path from an existing state is supported (*Record from here*, D11). Program code validates the graph: disconnected or unreachable states, edges whose from/to state is unknown, screens with ambiguous fingerprints, and states on one screen that nothing distinguishes (D5) are reported on the Flow map and block their use in planning. | The graph is a derived, validated model of the application, not another hand-maintained test artifact (the review's principle, consistent with D1 and D13). |
| D24 | **One execution orchestrator with two adapters and one result model** (review §6, D12). A *legacy adapter* runs today's scenario → setup → case scripts path unchanged; a *graph adapter* runs routes → transitions → checkpoints → cases. Both report through one result model (D17 outcomes), so reporting, story verification and the UI do not know which path ran. The legacy path is frozen (no new features); no migration is planned and that policy is written down. | Keeps D12's decision (old items keep running) without letting legacy semantics leak into the new architecture. |
| D25 | **A gating live probe on QA comes first; the later proofs are milestone acceptance** (review §6, §9, refined). The probe (first sub-phase) proves (1) fingerprint stability and uniqueness across different records, data, sessions and arrival paths **on QA only** — the review's dev-vs-QA comparison is dropped because ADR-082 allows browser test sessions only on QA and execution never runs elsewhere — and (2) the recorder toolbar (D16): shadow-DOM isolation, the shortcut, marks, trace exclusion, no change to Appian behaviour or to the fingerprint; and whether apwt can take over an already-driven page for *Record from here*. Nothing is built on the fingerprint recipe until the probe passes. The review's proofs 3 (two branch routes in fresh instances) and 4 (edge coverage + a ride-along case + correct Blocked reporting) need the planner and the walk, so they are the acceptance tests of those sub-phases. | Proofs 3 and 4 cannot run before the code they test exists; probing dev would violate ADR-082. |
| D26 | **Deferred:** impact-driven test selection (a changed interface → its states → their transitions and cases → the routes that must run). The model keeps it possible: every screen links to KB objects through its stubs (D4) and ADR-079 impact already walks `kb_dependencies`. Conditional coverage measurement (D18) is also deferred. | The review's long-term opportunity; out of scope for this phase's single release (D15). |
| D27 | **Settle (57-02 D-57-02-1, R4), split by purpose.** *Identifying* an unknown screen (recording, probes): `waitForAppian`, read, pause 300 ms, wait, read again; settled when two consecutive reads agree on place, overlay, view tabs, headings, sections and login form; stop after 6 pairs → *unsettled*, never "here". *Checking an expected screen* (execution checkpoints, Record from here's start check): repeat the agreeing-pair read until the expected fingerprint matches or a timeout passes (default 10 s, configurable), then "not here". | P5: plain `waitForAppian` missed a just-opened dialog 1 in 353 reads; R4 alone misses a first server call that starts ≥ ~700 ms after the click, which during execution would turn a slow but correct transition into a false Blocked. At a checkpoint the expected screen is known, so waiting for it removes that limit. |
| D28 | **The toolbar is styled through the CSSOM only and guarded at window capture phase (57-02 D-57-02-2).** Appian's CSP forbids inline styles; a window capture-phase guard keeps toolbar events away from Appian's listeners as well as the recorder's, and stops only events whose target is inside the toolbar host; the toolbar finds its own targets from its closed root; the shortcut keys on `e.code` (macOS Option+Shift+M gives `e.key` "Â"). Appian committing a field on the blur caused by clicking the toolbar is normal Appian behaviour; 57-04 acceptance checks the trace keeps exactly one input entry. | P6 run 1 failed on both points (7 CSP errors, marks lost to the closed root); run 2 passed after the fix. |
| D29 | **Record from here = recorder-drives-the-route (57-02 D-57-02-3).** One recorder process, signed in from a saved login, runs an importable route function `(page) => Promise<void>` (label-only calls, no credentials) on its own page with no capture and no toolbar, checks the target fingerprint (D27 expected-screen check), refuses on a mismatch, then injects the listener and the toolbar into the same page. `--attach` to an apwt session is dropped (it would need a debugging port on a signed-in QA browser). The route function is produced by 57-08's generator, so the Genesis wiring of Record from here moves from 57-07 to 57-08; 57-04 accepts any module that exports such a function. | P7: `Recorder.start` always opens a new context and lost the open dialog (T1); recording on the driven page worked (T2). |
| D30 | **A record view's record type is a landmark matched against a stored view-stub set (57-02 D-57-02-4), with two guards.** A site URL carries no record type and view tabs are conditional per record, so apwt reads the record's visible view-tab stubs and a read matches when **every observed tab is in the stored set**. The stored set = the KB's full `views[].url_stub` set for the record type (ADR-079; conditional views included) **∪ every tab seen on QA arrivals** (evidence), because the KB is fed from dev (ADR-036) and QA may still show a view dev removed; tabs seen on QA but absent from the KB are shown on the Flow map. When the type does not resolve in this app's KB (a cross-app type), the stored set is the QA-observed union. Graph validation (D23) flags any observed tab set that is a subset of two record types' sets (possible with custom stubs such as `summary`), and the screen then needs a second landmark. **One home:** the screen file stores only the record-type reference; the set is resolved from the KB and the evidence when a routed spec is generated and embedded in that generated file, never committed. | P1/P3: 150/150 evaluation reads resolved through the KB, 0 false and 0 missed matches; the subset test and the dev-vs-QA skew are risks the probe could not exercise. |
| D31 | **The Flow map lands on B's application overview and opens a group into A's canvas** (57-03 P1). The landing is one card per group (site page or record type) with counts and merged edges labelled by count (never one action's name). Opening a group lays it out in A's layered canvas (group › screen › state, labelled edges, breadcrumb, search, minimap, inspector) while the other groups stay around it as dimmed cards with count-labelled edges; it opens at zoom 0.7 with the leading neighbour card at the left edge. Clicking a dimmed card opens that group; *Application overview* returns. Level of detail as drawn (57-03 P2, P3): never fit-everything; a group opens at its flow's start at zoom 0.8; full badges and labels at ≥ 0.7, icons only at 0.45–0.7, names only below 0.45 (the overlay's outcome or coverage icon at the far level); edge labels from 0.7, below it only route steps, outcomes and overview counts keep a label; ELK reserves each label's space. | User's verdict at the 57-03 walk-through (2026-12-03). |
| D32 | **Screens differ when their place differs** (57-03 P4, a note on D4). A form reached through two different places is two screens, each with its own states and routes: e.g. *Create Evaluation* as a start form vs the same interface opened as a record-action dialog on a solicitation summary (different place, overlay present). The same screen reached under different hosting site pages stays **one** screen, because R1 drops the hosting page stub (57-02 §5.3). The capture review's "fingerprint differs" flag stands for a proposed reuse across different places. | User's verdict (2026-12-03); reconciled with R1 so the two rules do not contradict. |
| D33 | **A mutating case on a fixture is warned about, not forbidden** (57-03 P5, a note on D20). The scenario plan says the fixture "may no longer match its expected conditions"; no dedicated fixture is required; the before-every-run fixture check (D20) still applies, so a later run Blocks if the fixture no longer matches. | User's verdict (2026-12-03). |
| D34 | **A capture proposal with an open program flag cannot be accepted; each flag kind has its own resolution** (57-03 P6). *Matches existing screen* → reuse instead (or confirm it is new by adding a landmark); *fingerprint differs from the reused screen* → update the stored fingerprint, or make it a new screen; *ambiguous record type* → pick the type and add a second landmark; *tab seen on QA but not in the KB* → acknowledge (a note, not a blocker); *two states nothing tells apart* → mark distinct, or merge. *Accept all* is off while any flag is open. No "accept anyway". | User's verdict (2026-12-03); keeps program-detected identity problems from entering the files unresolved (D2). |
| D35 | **The *Last run* overlay has a run picker, and results carry outcomes per route step** (57-03 P7, review m4). The picker lists the application's executions (regression walks and scenario runs), newest selected by default; the overlay shows the picked run's outcomes per route step, because a state reached on two routes can be Passed on one and Blocked on the other. Regression routes are drawn as full strips from the role's start, each with its own per-step outcomes (P8). | User's verdict (2026-12-03) and the 57-03 review. |
| D36 | **The rest of the 57-03 drawing stands** (P9–P12 and the build's choices): the recorder toolbar as drawn (bottom-right pill, ⌥⇧M, expanded with the screen read and name field, a confirmation with Undo, Mark off while settling), with neutral colours that 57-04 picks for the apwt shadow root; the badge set and words as in the badge key; the inspector docks at 360 px, appears only when a state is selected and stays open on the route overlay (the route fit stops at the 0.55 zoom floor); card secondary text stays small and is read in the inspector; the plan's *request cost* counts the instances whose route passes a data-creating transition (fixture instances create none), shown beside the instance count. | User's verdict (2026-12-03); the cost definition matches D7's "how many requests a run creates". **As built (57-08 §8.8 decision 1):** the model has no per-transition "creates" marker, so `request_cost` counts every instance that does not start from a fixture — an upper bound, shown as "up to N requests" (57-11). A "creates" marker is a backlog item. |
| D37 | **Trace v2 is refused by an older apwt by its version, not read with its landmarks dropped** (57-04 D-118). The published schema `$id` moves to `playwright_appian.trace.v2` and BIBLE §1.5 says a new major may mark an additive layer a consumer must tell apart; readers that skip the version check still ignore the new keys (tested). This amends 57-04 §2's "a v1 reader ignores the new keys". | Silently dropping landmarks and marks would build stateless actions from a v2 trace (e.g. an older Genesis reading a shared workspace); refusing fails loudly. Genesis always vendors the apwt it ships with, so the current path is unaffected. User confirmed 2026-12-03. |
| D41 | **A walk route may hand back to a role it already used** (officer → approver → officer; 57-10 review m1). A hand-back is a D22 session boundary that carries the same data instance forward, not a D17 reset (a reset means fresh data) and not a branch (D17's isolation is between alternative paths). The walk keeps its other no-backtracking rule: a route never takes the same transition twice. Change in `planner.walk` (drop the `seen_roles` clause) with a test that a submit → approve → see-result flow is covered by one route, and the `…_never_back` test replaced. | Without it, states a role reaches only after another role acts (e.g. "sees the approved result") may be unreachable for the walk and read as uncovered, besides costing an extra request per such flow. User chose this (2026-12-04). **Refined after the fix (57-10 As built §6.13, review `57-10-d41-review.md`; user, 2026-12-04):** (1) *no empty session* — a route never hands off twice in a row, so every session on a route takes at least one action (kept from the fix; without it the fixture walk bounced buyer → vendor → buyer and ran a second branch on the same data); (2) *hand-back guard* — after a hand-back to a role already on the route, that role may only head for an uncovered state it could **not** reach before the hand-off (one the other role's action made reachable, e.g. *result:approved*); the route ends there and never takes a branch the role could already reach earlier (Cancel, Update); when no such state exists there is no hand-back and the walk falls back to the pre-D41 extra route on fresh data. The guard is a deterministic approximation from the graph; the proper fix is a "needs the output of" marker on transitions (backlog §6). (3) The walk's `request_cost` must again be correct, or be labelled plainly on the plan (57-10 §6.13 limit 3). |
| D42 | **Home's regression badge shows the latest regression walk when the application has one, else the Phase 51 suite as today.** The `regression` field of `GET /applications` (`app_signals`) picks the application's newest `walk` execution if any exists, otherwise its newest `regression` execution; it gains `source: "walk" \| "suite"` so the card can label it; `status` keeps the existing values (`passed`, `failed`, `error`, `blocked`, `running`), with a walk's Unverified/Stale results reading `blocked` as the execution does (57-08 §8.4). The single get matches the list (L-039). | Going forward the walk is the application's regression check (D8); applications without a walk lose nothing. User chose (a) (2026-12-04). |
| D38 | **No restart of the fleet (main :8760, userb :8761) until the 57-13 release.** Both run `genesis serve` from the shared editable dev venv, so a restart would load the unreleased Phase 57 code: migrate both stores to v31 (forward-only), write the new `lib/` helpers into the real app workspaces, and make the parser allowlist live (57-05 §8.10, L-099). Until release, m0031 may still be amended because no live store holds v31. If a restart becomes unavoidable, the user is asked first; from then on m0031 is frozen and any later schema change goes into m0032. Acceptance runs on its own port against a store copy (57-12). | Verified 2026-12-03 with `ps`: both fleet servers run from `~/repo-gitlab/ramaswamy.u/genesis/.venv`. Later sub-phases (57-07, 57-08, 57-10) may still need schema changes. User chose this rule. |
| D39 | **`KB_FORMAT_VERSION` stays 1; the URL stubs arrive by a full sync.** The release notes and the 57-13 deploy tell the user to run Sync with mode *full* once per application on every machine; auto schedules also get them at their periodic full refresh (default 7 days); incremental-only schedules get them only by a manual full sync. **So the gap is never silent:** when an application's KB holds record types but none carries a `url_stub` (a pre-57 parse), capture (57-07) and graph validation raise a warning "KB has no URL stubs for this application — run a full sync", shown on the capture review and the Flow map; record-type resolution then falls back to the QA-observed set (D30) until the sync runs. | User chose to keep the version (2026-12-03) over the recommended bump; the warning keeps D30's matching and the screen-to-KB links from failing silently for incremental-only applications. |
| D40 | **State assertions carry labels.** In a screen file, a state's `assertions` is a literal map from a label to a check, e.g. `assertions: {'Validation message shown': async (page) => …}`. The one reader indexes the labels (each check stays a hash, as today); the inspector, the capture review and the D5 distinct-or-merge decision show them; 57-07's agent proposes the labels with the assertions. Built in 57-07 as an amendment to the 57-05 contract (`lib/index.ts` `ScreenState.assertions`, `scan-refs.mjs`, `flow_model`, `screen_file_text`) and to m0031 (a labels column on `kb_test_states`; allowed under D38), and the 57-06 inspector field becomes `assertions: {declared, labels, hash}`. A screen file with the old function form is refused by the reader as `invalid_declaration` (none exist outside fixtures: nothing has been released). | User chose labels (2026-12-03): the approved inspector shows the checks, and a person deciding whether two states differ (D5) must see what tells them apart without opening the file. |

## 6. External review of the decisions (2026-12-02)

The user obtained an independent architecture review of D1–D16 and asked for an assessment. The review approved the
direction and asked to resolve foundations before implementation. Outcome, agreed with the user:

| Review point | Outcome |
|---|---|
| Issue 1 — D2/D5 contradiction (same fingerprint = same state vs variants by arriving action) | **Accepted.** Screen vs workflow state (D2, D4, D5 rewritten); the arriving action does not define a state. |
| Issue 2 — a screen fingerprint cannot verify a business state; layered verification | **Accepted in part.** Required + optional yes/no signals and optional state assertions (D4, D5 option b); per-signal confidence levels declined; stability ≠ uniqueness made explicit. |
| Issue 3 — explicit execution semantics | **Accepted** (D17). |
| Issue 4 — coverage dimensions; no promised minimum | **Accepted**; conditional coverage modelled, not measured this phase (D18, D26). |
| Issue 5 — ride-along needs declared effects | **Accepted** (D19, D9 revised). |
| Issue 6 — route-value and fixture contracts | **Accepted** (D20). |
| 4A/4B — lifecycle, provenance, confidence | **Accepted, merged** into one ladder (D21). |
| 4C — roles and session boundaries | **Accepted** (D22). |
| 4D — canonical graph from many recordings; record from a state | **Accepted** (D23, D11). |
| D12 adapters + common result model | **Accepted** (D24). |
| D14 hierarchy, inspector, execution overlay | **Accepted** (D14 refined). |
| D15 internal milestones | **Accepted** (D15 refined; matches the sub-phase plan). |
| Missing capabilities: graph validation, execution context, recovery, observability, versioning | **Accepted**, mapped to D17, D21–D23; execution context extends what exists (`RolePages`, setup projects, saved logins) rather than a new engine. |
| Outcome set Passed/Failed/Blocked/Unverified/Stale/Skipped | **Accepted**, with every consumer updated (D17, L-094, L-122). |
| §9 proofs | **Refined** (D25): proofs 1–2 gate on QA only (dev comparison dropped, ADR-082); proofs 3–4 become sub-phase acceptance. |
| Impact-driven testing | **Deferred** (D26). |

## Context manifest

```toml
areas = ["browser-testing", "workflows-library"]
adrs = ["ADR-078", "ADR-081", "ADR-082", "ADR-083", "ADR-084"]
lessons = ["L-109", "L-110"]
docs = ["tracker:specs/phase-51-test-execution-engine.md", "tracker:specs/phase-51-test-execution-engine/51-01-findings.md", "tracker:specs/phase-57-test-flow-model/adr-drafts.md"]
code = [
  "genesis/genesis/testexec/**",
  "genesis/genesis/kb/testexec_store.py",
  "genesis/genesis/api/testing.py",
  "genesis/web/src/features/testing/**",
  "genesis-workflows/workflows/action-capture/**",
  "genesis-workflows/skills/genesis-test-authoring/**",
  "playwright-appian/src/**",
]
upstream = []
```
