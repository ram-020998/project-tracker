# 57-01 — Findings: the test flow model (states, paths and branches between data setups and test cases)

> **Status:** IN PROGRESS — Q&A with the user started 2026-12-02; decisions are recorded in §5 as they are taken.
> Parent: `specs/phase-57-test-flow-model.md` (not yet written). The phase slug is provisional.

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

To be completed as the Q&A proceeds.

## 5. Decisions (Q&A with the user, 2026-12-02)

| # | Decision | Reason |
|---|---|---|
| D1 | **The flow graph is authored by demonstration, not drawn.** People do not draw or edit flowcharts; they show the flow by using the application through **Record workflow**, and Genesis derives the graph from what was recorded (as it already derives actions and data setups). | The user built Record workflow for exactly this; the cost of building and maintaining hand-drawn models is the main reason model-based testing is abandoned in industry (§3). |
| D2 | **A state is identified by a program-computed fingerprint, never by its name.** The name is a human label only. Two proposals with the same fingerprint are the same state; the agent matches against the existing states (`reuse \| new`, as it does for actions) and program code flags a "new" state whose fingerprint already exists and a "reuse" whose fingerprint differs; merge and split repair what slips through. The same fingerprint is the state's "am I here?" check at run time. | An agent names the same state differently across runs and can give two states one name; either breaks the union of recordings and the path planning. Identity owned by program code follows the house rule that agents propose and program code decides (cf. ADR-075 program-owned ids, ADR-089). |
| D3 | **States are placed and named by both the human and the agent (option c).** The human marks states while recording ("I am now at X"); those marks and names win. The agent proposes a state at every split point the human did not mark, and the human confirms in the proposal review. | The human's marks carry the names that matter for testing (where cases attach); the agent keeps the graph connected between them. |
| D4 | **The Appian state fingerprint is a short list of required conditions, not a hash of the page** (§3.3): (1) *place* = the URL reduced to its design stubs (site, page/group, record type, record view, report), every per-instance id removed; (2) *overlay* = the top open dialog's `aria-label`, or none; (3) *landmarks* = 1–3 static section headings or the selected tab, used only when place + overlay are not unique. Program code enforces it: signals are read only after `waitForAppian` settles; a fingerprint is *verified* only when two arrivals with different data read the same (signals that differ are data and are dropped); no two states of an application may share a fingerprint (on a clash the human picks a discriminating landmark from the differing signals); a known state that stops matching is flagged *needs re-fingerprint*, never guessed. The design stubs resolve the state to KB objects for impact (ADR-079). The recipe is confirmed by a live QA probe before the build relies on it (L-117). | Appian renders no stable test id (`testLabel` is not in the DOM; `_cId` ids vary per render) but its URL stubs, dialog labels and section headings are design-derived and match between dev and QA; a list of required conditions survives conditional content where a whole-page hash breaks. The ae findings are code-read only, so a live probe must prove them. |
| D5 | **A fingerprint identifies a screen; states on the same screen are variants distinguished by the action that arrived there** (e.g. "Create Request form" after `fill-create-request` is the state where cases 3.1–3.3 attach, distinct from the same form just opened). | Data-only differences ("open" vs "filled") cannot be told apart by structure, and should not be; the arriving action is exactly what made the difference. |
| D6 | **A test scenario is a curated group of cases, not a journey.** Inside a feature, the person groups the cases written for one story's change by functionality; running a scenario runs **only its cases**, to prove that story's change. The flow graph is application-wide and shared by every feature: to reach a scenario's cases, Genesis travels through existing states and actions, but it does **not** run the cases that other features or stories attached to those states. | The user's model (2026-12-02): a new feature often touches an existing branch of the application; its stories' scenarios must verify only the new change, not re-run that branch's existing cases (that is the regression suite's job). |
| D7 | **A scenario should group the cases verified on one screen, but may span screens and data when it must** (amended the same day, see below). Test Design prefers one screen (one *place* + *overlay* fingerprint, D4, across its variants, D5) per scenario: all of a story's Create-form edits together, the summary page's cases in another. When a scenario's cases need different screens or different data (boundary values, a legacy record), running that scenario may create several requests; that is accepted. The planner groups the cases into as few data instances as it can (cases that share a screen and data share one request) and shows the cost (how many requests a run creates) before it runs; it does not block. Within one data instance, cases run in route order. Phase 49's journey grouping (§2.4) changes to this preference, so the `test-design-analysis` compose prompt and critic change, and ADR-078's scenario meaning needs an amendment. | User (2026-12-02): first stated as a strict one-screen rule to avoid creating many requests; then relaxed after feature 6 (§2.5) showed same-screen cases needing different data. The cost of extra requests is paid only when that one scenario is run for its story, never by the regression suite (D8). |
| D8 | **The regression suite traverses the flow graph; it does not run every case.** A regression run walks every flow (every action/edge) of the application's graph with the fewest routes and checks each state's fingerprint on arrival (cf. GraphWalker `edge_coverage(100)`, §3). Story scenarios and their cases run only when that scenario is run. | User (2026-12-02): running every scenario's cases in regression would create a very large number of requests and take very long; regression's job is to prove the flows still work. Replaces Phase 51's regression model (regression items reference feature scenarios, §2.4), so the regression suite, its schedule (ADR-087) and ADR-081's execution model need review in this phase. |
| D9 | **A regression walk also runs the cases marked "regression" that ride along for free.** A person marks a few cases *regression*; the walk runs a marked case only when (1) its state is on a route the walk already takes, (2) it needs no data beyond what that route already created, and (3) it does not change the data (it leaves the page on the state it found, re-checked by the fingerprint after the case). Genesis shows at marking time whether a case is eligible ("rides along at *Create Evaluation form, filled*" or "needs its own data — not eligible"). A ride-along case that fails is reported against itself and does not stop the walk; a broken fingerprint after it does. | User (2026-12-02): wants a few behavioural checks in regression without creating any extra request; a flows-only walk would miss a broken rule (e.g. the 4,000-character cap) while every flow still passes. |
| D10 | **A case's data is declared as route values plus named QA fixtures, never as free text alone.** (1) *Route values*: the case sets values for the inputs of the actions on its route (e.g. `fill-create-evaluation.instructions = <501 chars>`); every input it does not set keeps the recorded value. Cases with identical route values share one request; a case that sets none can ride along (D9). (2) *Fixtures*: data the UI cannot create (TS-6's legacy evaluation) is a named fixture — a known record that already exists on QA, found through a search action, never created by Genesis. | Program code cannot compare Given text, so it could not group cases into requests (D7) or decide ride-along (D9). Fixtures keep Genesis inside ADR-082 (QA data changes only through the UI) for data no UI path can produce. |
| D11 | **A case is bound to its state at scripting time, not at Test Design.** (1) Test Design gives each case a *target screen* (a name plus its existing KB object links: interface, record view, record action) and no state. (2) When the story's cases are scripted (the `story-verification` author step), the agent proposes the case's state from the graph; program code checks the state exists and that its KB links (via the URL stubs, D4) agree with the case's linked objects; the human confirms any disagreement. (3) If the screen has not been recorded yet, the case stays *unbound*; running its scenario reports "needs a recording of <screen>" and offers **Record from the nearest known state**. | Cases are written from the spec before the screen exists; states exist only after a recording on QA. Binding at the first point the screen can exist keeps Test Design independent of QA and turns a graph gap into a clear "record this" task instead of a failing case. Agent proposes, program checks, human confirms (D2). |
| D12 | **No migration of existing test code; old items keep running as they do today.** Existing actions, data setups and case scripts get no states, no backfill and no re-recording; the flow graph starts fresh from new recordings. The current execution path (a case with no declared state navigates itself from a blank page) stays alongside the route planner, and the Phase 51 scenario-based regression suite keeps working beside the new graph walk (D8). A case script that declares no state is *legacy* and runs today's way; a new case with no script yet is *unbound* (D11). | User (2026-12-02): "leave the old items, we don't need them", then chose to keep them running rather than retire them. Cost accepted: two execution models to maintain and test. |
| D13 | **States, action from/to and case bindings live in the per-app workspace files; genesis.db only indexes them** (ADR-081). A state is a file (e.g. `states/<slug>.ts`: name + fingerprint, D4); an action declares `from`/`to` in its `defineAction` contract; a case declares `at` (its state) and `data` (route values, D10) in `defineCase`. The graph's edges and each case's state are a derived index built from the files, like `kb_test_refs` from imports today. No UI form re-enters these facts. | One home and one reader per contract (L-109); ADR-081 already puts test code in files and only the catalog in the DB; the alternative (DB rows edited in the UI) would create a second home that drifts from the code. |
| D14 | **A polished visual Flow map ships in this phase.** A per-application Testing page draws the graph (states as nodes, actions as edges, branches visible; per state the attached and regression-marked case counts); a state's side panel shows its fingerprint, cases and in/out actions with *Record from here*, *Merge with…* and *Split* (each a proposal, D13). The scenario page shows planned routes and request cost (D7); the case page shows its binding and ride-along eligibility (D9); the regression page shows the walk. The look is approved from mockups before the build (as Phase 56's 56-02), and the graph honours the run-graph lessons: level-of-detail for large graphs (L-034), cycle-aware ELK layout with pre-reversed back-edges (L-067), the heavy library loaded lazily (L-015), design tokens and shared controls (ADR-055, ADR-093), and a real-browser check at several widths and both themes (L-090). | User (2026-12-02): "I want a very good looking graph in this phase"; the picture is what shows the branches and the union the user described. |
| D15 | **One phase, one release; built in sub-phases.** Everything decided here (the live probe, the apwt recorder work, the model and index, action-capture, Test Design, the route planner and generator, the regression walk with ride-along, the Flow map) ships together in one coordinated release of playwright-appian, genesis and genesis-workflows. The regression walk is not split into a later phase. | User (2026-12-02): "releasing this in half doesn't make sense". |
| D16 | **States are marked from a floating toolbar inside the recorded browser window** (a *Mark state* button + name field, plus a keyboard shortcut). The toolbar lives in an isolated layer (shadow DOM): its clicks never enter the trace and it is excluded when the fingerprint is read. The live probe proves it changes neither Appian's behaviour nor the fingerprint. | User (2026-12-02): marking happens at the moment the person is looking at the state, without switching to the Genesis tab, so the human's name (which wins, D3) is given in context. |

## Context manifest

```toml
areas = ["browser-testing", "workflows-library"]
adrs = ["ADR-078", "ADR-081", "ADR-082", "ADR-083", "ADR-084"]
lessons = ["L-109", "L-110"]
docs = ["tracker:specs/phase-51-test-execution-engine.md", "tracker:specs/phase-51-test-execution-engine/51-01-findings.md"]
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
