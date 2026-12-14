# Phase 57 — The test flow model: screens, states, routes and the regression walk

> **Status:** SPEC-DRAFTED 2026-12-02 (genesis-spec). Q&A complete: decisions D1–D26, with D2/D4/D5 rewritten after an
> external architecture review (`phase-57-test-flow-model/57-01-findings.md` §5–§6). **57-02 BUILT and the probe gate
> passed 2026-12-02** (review SHIP on re-review); its four rule changes are D27–D30, folded into 57-04, 57-05, 57-07,
> 57-08 and 57-12. **57-03 BUILT and the mockup gate passed 2026-12-03** (review SHIP on re-run 1); the user's verdict
> P1–P12 is D31–D36, folded into 57-04, 57-06, 57-07, 57-08, 57-11 and 57-12.
> Sub-specs: `phase-57-test-flow-model/57-01..57-13`. ADR drafts: `phase-57-test-flow-model/adr-drafts.md`.
> Repos: **playwright-appian** (recorder, fingerprint reader), **genesis** (model, index, planner, execution, API, web),
> **genesis-workflows** (action-capture, test-design-analysis, story-verification, the test-authoring skill).
> Builds on genesis v0.85.0 · genesis-workflows v0.29.0 · playwright-appian v0.3.1. Does not wait for the open Phase
> 51/53–56 live acceptance; Phase 52 (agent isolation) stays deferred (ADR-083's accepted risk still applies).

## 1. Why this phase exists

A test scenario selects one data setup and then runs its cases. The setup takes the application only part of the way
(e.g. it creates a request and lands on its summary); the steps from there to the screen a case verifies (click *Edit
Summary*, wait for the form) belong to nothing. Today they are copied into each case script, mixed with the checks,
coupled to the previous case's end page, and a navigation failure reads as a product defect (57-01 §1–§2).

The user's picture of the fix is a **graph of the application's flows**: numbered steps with the cases hanging off the
points where they are verified, branches (Submit vs Cancel), and a union of many recordings into one map. This is
state-transition **model-based testing** (57-01 §3); the main reason it fails in industry is the cost of drawing and
maintaining the model, which Genesis avoids by deriving the model from **recordings** (D1).

## 2. Goal

1. **A flow model of each application, derived from recordings:** *screens* (structural Appian locations, identified by
   a program-computed fingerprint), *workflow states* on screens, and *transitions* (actions) between states, held in
   the per-app test workspace files and indexed in genesis.db (D1–D5, D13, D21, D23).
2. **Recording that builds the model:** the human marks states in the recorded window; the agent fills the gaps; the
   human can record a new branch **from a known state** (D3, D11, D16).
3. **Cases bound to states**, with their data declared as route values and QA fixtures, and their effect declared
   (D10, D11, D19, D20).
4. **Route-planned execution:** Genesis computes the route to every case, groups cases into as few data instances as it
   can, shows the cost, and reports Blocked (not Failed) when a prerequisite breaks (D6, D7, D17, D22, D24).
5. **A regression walk** that covers every state and transition with a practical route set and runs the cases marked
   *regression* that ride along for free (D8, D9, D18).
6. **A polished Flow map** with hierarchy, inspector and execution overlay (D14).
7. **Old test code keeps running unchanged** beside the new model (D12, D24).

## 3. Decisions (locked with the user, 2026-12-02 — detail and rationale in `57-01-findings.md` §5)

| # | Decision |
|---|---|
| D1 | The flow graph is authored by demonstration (Record workflow), never drawn. |
| D2 | Two program-owned identities: a **screen** (same screen fingerprint = same screen) and a **workflow state** on a screen, keyed (screen, state key). The arriving action does not define a state. Agent proposes `reuse \| new`; program flags duplicates and mismatches; merge/split repair. |
| D3 | States are marked by the human while recording (wins) and proposed by the agent at unmarked splits. |
| D4 | Screen fingerprint = required *place* (URL design stubs, ids removed) + *overlay* (top dialog `aria-label`) + optional *structure* landmarks; yes/no signals; read after `waitForAppian`; *stable* (two arrivals with different data agree) and *unique* (no two screens share it) checked separately; links to KB objects. |
| D5 | A state is verified by its screen fingerprint plus optional *state assertions* (interaction or business state); a state with none is *route-verified* (weaker, shown); two indistinguishable states on one screen need a human's confirmation. |
| D6 | A scenario is a curated group of a story's cases; running it runs only its cases; the route travels through other stories' states without running their cases. |
| D7 | Scenarios prefer one screen but may span screens and data; the planner packs cases into as few data instances as it can and shows the request cost; it never blocks. Test Design changes from journey grouping to screen-first (ADR-078 amendment). |
| D8 | The regression suite walks the graph (states and transitions); it does not run every case. |
| D9 | The walk runs cases marked *regression* that ride along: state on a walked route, no extra data, declared effect read-only or navigation; eligibility shown at marking time; a ride-along assertion failure does not stop the walk. |
| D10 | A case's data = route values (overrides of recorded action inputs) + named QA fixtures. |
| D11 | Test Design gives a case a *target screen*; the story-verification author binds it to a state at scripting time; program checks it against the KB links; unbound cases report "needs a recording" and offer Record from the nearest state. |
| D12 | No migration: old actions, setups and case scripts keep running today's way; the Phase 51 regression suite stays. |
| D13 | Screens (with their states), action `from`/`to`, case `at`/`data`/`effect` and fixtures live in the workspace files; genesis.db only indexes them (ADR-081, L-109). |
| D14 | A polished Flow map ships: hierarchy from the fingerprint's place, zoom/pan/minimap/search, inspector (fingerprint, cases, transitions, role, provenance, lifecycle), execution overlay; mockups approved first. |
| D15 | One phase, one coordinated release; sub-phases are internal, independently testable milestones. |
| D16 | States are marked from a floating toolbar in the recorded window (shadow DOM, shortcut), excluded from trace and fingerprint. |
| D17 | Execution model: route, execution instance (fresh context + data per branch), checkpoint, recovery (stop → downstream Blocked; no run-time agent healing), outcomes Passed / Failed / Blocked / Unverified / Stale / Skipped with distinct causes, added to every consumer. |
| D18 | Coverage = state + transition; practical low-cost route set, no promised minimum; conditional coverage modelled, not measured. |
| D19 | Each case declares its effect: read-only, navigation, mutating, unknown (default). |
| D20 | Contracts: action input `required` + recorded `default`, case override, runtime-resolved values; data-instance key = route + resolved inputs + fixture keys + role context + dependencies; fixtures = key, discovery, expected conditions, owner, validated before every run. |
| D21 | One lifecycle ladder for screens, states and transitions (proposed → accepted → verified → stale → broken; deprecated) with provenance; the planner uses accepted and verified only. |
| D22 | A role change is a session boundary; the next role starts from its start state and finds the data through earlier outputs; validation refuses unreachable hand-offs. |
| D23 | One canonical graph from many recordings (edges = (from, action, to)); program validation of the graph; Record from here. |
| D24 | One orchestrator, a legacy adapter and a graph adapter, one result model; the legacy path is frozen. |
| D25 | A gating live probe on QA only comes first; review proofs 3–4 are sub-phase acceptance. |
| D26 | Deferred: impact-driven test selection; conditional coverage measurement. |
| D27 | Settle split by purpose: *identify* = R4's two agreeing reads 300 ms apart (≤ 6 pairs, else unsettled); *expected-screen check* = repeat until the expected fingerprint matches or a timeout (default 10 s). From the 57-02 probe. |
| D28 | The toolbar is styled through the CSSOM only (Appian's CSP) and guarded at window capture phase so neither Appian nor the recorder sees its events; shortcut on `e.code`. |
| D29 | Record from here = recorder-drives-the-route: one recorder process runs an importable `(page) => Promise<void>` route without capture, checks the expected screen, then records on the same page; `--attach` dropped; the Genesis wiring moves to 57-08. |
| D30 | A record view's record type is matched by "every observed view tab is in the stored set"; the set = KB view stubs ∪ tabs seen on QA, resolved at generation and embedded in generated specs (the screen file holds only the reference); ambiguity across two types is flagged by graph validation. |
| D31 | Flow map lands on B's application overview; opening a group lays it out in A's canvas with the other groups dimmed around it; level of detail as drawn in 57-03. |
| D32 | Different places are different screens (a start form vs the same interface in a dialog); the same screen under different hosting site pages stays one (R1). |
| D33 | A mutating case on a fixture is warned about, not forbidden. |
| D34 | A capture proposal with an open program flag cannot be accepted; each flag kind has its own resolution; no accept-anyway. |
| D35 | The *Last run* overlay has a run picker; results carry outcomes per route step; regression routes are full strips. |
| D36 | The rest of 57-03 stands (toolbar look, badges, 360 px inspector kept open on the route overlay, small card text); request cost = instances that create data. |
| D37 | An older apwt refuses a v2 trace by its version instead of silently dropping landmarks and marks; the schema `$id` is v2 (57-04 D-118). |
| D38 | No restart of main or userb until the 57-13 release (they run from the shared editable dev venv); m0031 may be amended until then; an unavoidable restart is asked first and freezes m0031 (later changes → m0032). |
| D39 | `KB_FORMAT_VERSION` stays 1; the stubs arrive by a full sync per application (release notes + deploy step); a "KB has no URL stubs — run a full sync" warning on capture and the Flow map keeps the gap visible. |
| D40 | State assertions are a labelled literal map (`{label: check}`); the reader indexes the labels; inspector and capture review show them; built in 57-07 as an amendment to the 57-05 contract, m0031 and the 57-06 inspector field. |
| D41 | A walk route may hand back to a role it already used (a D22 session boundary on the same data, not a D17 reset); it still never takes the same transition twice (57-10 review m1). Refined: no empty session; after a hand-back the role may only head for a state it could not reach before the hand-off, then the route ends (else the safe pre-D41 fallback); the walk's request cost correct or plainly labelled. |
| D42 | Home's regression badge shows the latest walk when the app has one, else the Phase 51 suite; `GET /applications` `regression` gains `source`. Built in 57-11. |
| D43 | Regression runs person-selected flows grouped into regression packs (many per app, mostly happy paths), not a walk of the whole graph. A flow = an ordered route on one request, proposed by Genesis from a chosen end state on the Flow map and confirmed by the person. Built in 57-14 before 57-11; refines D8/D18 for regression, supersedes D41's guard; Home's badge reads the newest pack run. |
| D44 | No mockup round for the pack screens: 57-11 builds them from 57-03's approved patterns; the user judges them at 57-12; any redesign is a later phase. |
| D45 | `flows/propose` takes ordered via states; the cheapest route per leg, joined into one route; on the Flow map the person adds the waypoints (e.g. submitted, approved) before *Add to regression* (57-14 review M1). |
| D46 | A case's effect is shown on the case page, not edited there; it lives in the case script (D13) and the page links to the script (57-11). |
| D47 | Main is restarted on the unreleased code before 57-12 (userb still not): m0031 is frozen, later schema changes go into m0032; v30 backups in `~/genesis-backups/pre-57-main-restart/`; story verification and routed features stay refused on main until the release. Amends D38. |
| D48 | 57-12 part 2 ran on merge-assist-dev as a temporary, signed-off ADR-082 deviation (the QA host is gone); main's environments must be set back; the release notes state it. Extended to part 3 and later re-runs: merge-assist-dev is QA only on a fresh store copy (`~/.genesis-57-12b`), never on main's environments. |
| D49 | Story-verification acceptance (A10, the A22 bind gate) moves to a separate phase; Phase 57 ships with those rows not run, said plainly. |
| D50 | A recording that needs another role's data skips its standalone replay and is proved (verified) by the first routed or pack run; until then routes through it read at best Unverified (57-12 F8). |
| D51 | A landmark containing a value typed in the same recording is data: dropped from the fingerprint and flagged in review (57-12 F9). |
| D52 | The Record dialog's *This flow continues another role's data* checkbox marks a recording like D50's rule (for a second role that finds the record by search); needs action-capture ≥ 0.5.0. |
| D53 | An action may start from several states (`from` is one state or a list, `to` stays one); each (action, start) pair is its own transition with its own evidence and lifecycle, keyed `action:ACT-…@<screen>:<state>`; a reuse from a new state adds a start, never replaces (reverses 57-15 F7); m0032 rebuilds `kb_test_transitions` and rewrites stored flow steps (57-12 P3-F3). |
| D54 | A capture that reuses a stored screen maps each of its states to a stored state or *new state* in the *reuse instead* resolution (pre-filled by Genesis, Accept off until all chosen); the apply rewrites the capture's references to the stored keys (57-12 P3-F2). |
| D55 | m0032's check on real pack flows is dropped (the only such store is gone; main and userb migrated cleanly on backups and hold no keys); 57-12 part 4 runs on a fresh online backup of main at v32 (57-16 §6). |
| D56 | Genesis proposes input → earlier-output links from the recorded values (equal, or contains as a whole word), the person confirms or sets them in the capture review; a linked input declares `from: '<output>'` and no default, so routes feed created values forward (57-12 P4-F5; D20 (A)). |
| D57 | The planner tracks the values a route has produced and takes a step with a linked input only after its producer (an earlier output, a case's data or a fixture); one rule for packs, Record from here and auto-planned routes; no producer → "no route" naming the input and its producers (57-12 P4-F6). |
| D58 | The Application page header's regression badge shows the newest pack run, else the suite, labelled as on Home, from the same backend value (57-12 P4-m4). |
| D59 | A role's landing state (`start_of: [role]` on the home screen's state, written at apply for a recording that began after sign-in on the site home, not on a start page) is reachable from `@start` with no step, at session starts only; `@start` stays the canonical session start; every session's first step checks the landing; with none declared nothing changes (57-12 P5-F1). |
| D60 | The capture review's link list holds every stored action's outputs in the application (producers that can precede the recording first), for every recording, so a second role's step can take the first role's value (57-12 P5-F2). |
| D61 | A choice that decides the branch gets one action per value (via *save as new action*), the deciding input declared `locked` to its value: the planner always uses it and a case cannot override it; one action with branches by value is backlogged. |
| D63 | A mark may carry picked elements; Genesis writes one labelled check per pick by component kind (text-like → has a value; choice → is <value>; checkbox → checked; button → enabled/disabled; tab → selected; section/text → shows; grids → rows), one table covering every apwt kind, enforced by a parity test and a QA probe. |
| D64 | No mockup for the capture review page and *Pick elements*: 57-19 builds from 57-03's approved patterns; the user judges them in part 6. |
| D65 | A `start_of` naming a removed test user is a per-state warning (the role ignored, the screen kept); a change of the app's roles re-indexes (57-18 m2, built in 57-19). |
| D66 | Runs may pass through a stale element as its re-check (at best Unverified; a pass restores it, a second failure makes it broken); a failure under a case's own data override is that case's, never the graph's (57-12 P6-F2). |
| D67 | Once a step has used a case's own data, every later failure in that run is the case's, never the graph's (refines D66; 57-20 deviation 20). |
| D68 | Release before 57-12 part 7: 57-13 runs on the 57-20 build; acceptance of 57-20 is open and said plainly in the release notes, state, progress and README; part 7 runs later on the released build (L-111). |
| D62 | From the user's acceptance observations, 57-19 adds: the Library lists captures waiting for review; *Review* opens a separate review page with a graph of the recording, warning icons on flagged screens and states, and a details panel to resolve them; element-picked marks (D63) and value branches (D61). One acceptance run (part 6) after 57-18 and 57-19. |

Defaults confirmed by the user (57-01 §5 closing exchange, 2026-12-02): story verification writes check-only case
scripts and runs through the planner; apwt trace v2 is additive (new minor); the parser stores record-type, site and
control-panel URL stubs (metadata, ADR-037); no Hub contract change (files shared through git); two new ADRs + three
amendments; one coordinated release with migration m0031.

## 4. Current state (code-grounded — full detail in `57-01-findings.md` §2)

- Setup per scenario (`kb_test_scenarios.setup_id`); the setup runs in its own Playwright project and passes only its
  outputs; the scenario's first case starts on a blank page (`testexec/generator.py`, §2.1–§2.2).
- Recording = apwt trace (`playwright_appian.trace.v1`) → `action-capture` splits into actions and setups; no states,
  no order beyond a setup's `uses`, no `capture_id` on library items, no branches, no assertions (§2.3).
- Test Design composes end-to-end journey scenarios across stories; cases have no "where" field (§2.4). Feature 6 on
  the main instance shows the effect (§2.5).
- Appian signals: URL design stubs, dialog `aria-label`, section headings are stable; record/task/action ids, `_cId`
  ids and the record header are not; no design-object id reaches the DOM (§3.3).

## 5. Design overview

| Concern | Sub-spec |
|---|---|
| Findings, research, decisions | 57-01 |
| Gating live probe on QA: fingerprint stability/uniqueness, recorder toolbar isolation, take-over of a driven page | 57-02 |
| Mockups: Flow map, inspector, overlays, scenario plan, case binding, regression walk, proposal review, recorder toolbar (gate) | 57-03 |
| playwright-appian: one fingerprint reader, trace v2 landmarks + marks, the toolbar, recording from a driven page | 57-04 |
| Workspace contracts (`defineScreen`, action `from`/`to` + input defaults, `defineCase` `at`/`data`/`effect`, `defineFixture`), the index (m0031), lifecycle + provenance, graph validation, parser URL stubs | 57-05 |
| HTTP API: contract table, web types, golden fixtures | 57-06 |
| Recording and action-capture: screen/state proposals, matching, record-type resolution, program checks, apply with provenance, merge/split proposals | 57-07 |
| Route planner and execution engine: data instances, fixtures, routed generator and route modules, checkpoints, Blocked propagation, outcome model, orchestrator + adapters, Record from here (D29) | 57-08 |
| Test Design (screen-first, target screen) and story verification (binding, check-only scripts, Unverified) | 57-09 |
| Regression walk: coverage planner, ride-along, regression marks, schedules | 57-10 |
| Regression packs: person-selected flows, propose from an end state, validation, pack runs, pack schedules (D43; reworks 57-10's route choice) | 57-14 |
| Flow map and page changes (web) | 57-11 |
| Review, hardening, live acceptance | 57-12 |
| Fixes from live acceptance (F1–F9, D50, D51) | 57-15 |
| Fixes from acceptance part 3: multi-start actions (D53, m0032), the reuse state map (D54), the replay spec, the login 409 | 57-16 |
| Fixes from acceptance part 4: linked inputs (D56), data-aware routes (D57), capture hardening, the header badge (D58) | 57-17 |
| Fixes from acceptance part 5: the landing state (D59, m0033), links across recordings (D60) | 57-18 |
| The capture review page, element-picked state checks, value-decided branches (D61–D64) | 57-19 |
| Fixes from acceptance part 6: uploads, stale re-checks (D66), look-alike states, bound links, the review page | 57-20 |
| Release + docs write-back | 57-13 |

The logical layers (from the review, 57-01 §6): recording and evidence (57-04, 57-07) → graph intelligence (57-07) →
application flow model (57-05) → test planner and regression planner (57-08, 57-10) → execution engine (57-08) → flow
visualisation and observability (57-11). Principle: **the graph is a derived, validated model of the application, not
a hand-maintained test artifact** — recordings are evidence, agents propose, program code validates identity and
contracts, the human resolves ambiguity.

## 6. Session plan

S1 = 57-02 (probe; **gate**: nothing is built on the fingerprint recipe until it passes — on failure, return to
genesis-spec with the evidence) → S2 = 57-03 (mockups; **gate**: user verdict folded into 57-11 and 57-06) → S3 = 57-04
(playwright-appian) → S4 = 57-05 (model, index, migration) → S5 = 57-06 (API contract first) → S6 = 57-07 (recording,
genesis + genesis-workflows) → S7 = 57-08 (planner, execution) → S8 = 57-09 (Test Design, story verification) → S9 =
57-10 (regression walk) → S9b = 57-14 (regression packs, D43) → S10 = 57-11 (Flow map and pages) → S11 = 57-12 (review + live acceptance; fix rounds 57-15 after part 2, 57-16 after part 3, 57-17 after part 4, 57-18 and 57-19 after part 5, 57-20 after part 6) → S12 = 57-13
(release, then docs). One at a time where they share a checkout; 57-04 (playwright-appian) may overlap 57-03. Every
intermediate commit keeps the gates green. Each sub-phase's As built is folded into the later sub-specs before they
are built. **Fleet rule (D38, amended by D47):** userb is not restarted until the release; main runs the unreleased code from
2026-12-05 and m0031 is frozen (later schema changes → m0032); every sub-phase's dev and review sessions use their own
port and a store copy. **Live proofs deferred to 57-12 (user, 2026-12-04):** the 57-04 headed
toolbar check and the 57-08 §6 branch proof run in 57-12's live acceptance (A2 and A6), not before 57-09. Accepted
risk: an engine defect found there is fixed late, across 57-08, 57-10 and 57-11; 57-12 runs A2 and A6 **first**, before
the other rows, so a defect stops acceptance early.

## 7. Sub-phase ledger

| Sub-phase | Repo | Content |
|---|---|---|
| 57-01 | project-tracker | Findings, research, decisions D1–D26, external review outcome |
| 57-02 | genesis (`scripts/probes/`), playwright-appian (spike only) | Live QA probe P1–P8; evidence + verdict (gate) — **BUILT** (genesis `44e48eee`, playwright-appian `0fd9414` on `spike/57-02` only, project-tracker `e1be668`; local; review SHIP on re-review; D27–D30) |
| 57-03 | genesis (`web/src/dev/`) | `/dev/phase-57` mockups; user review gate — **BUILT** (genesis `7b7a8684`, `14968a03`, `75dc66ef`, `5ae1b59a`, local; review SHIP at re-run 1; user verdict P1–P12 = D31–D36) |
| 57-04 | playwright-appian (`src/**`, `tests/**`) | Fingerprint reader, trace v2, toolbar, record from a driven page; v0.4.0 candidate — **BUILT** (playwright-appian `bbb222a`, `9741f80`, `fdb4e05`, `408441d` on `main`, local; review SHIP at re-review 3; D-118 = D37); open: the user's headed toolbar check |
| 57-05 | genesis (`testexec/`, `kb/testexec_store.py`, `db/migrations/m0031_*`, `packages/genesis-appian-parser/`) | Workspace contracts, index, lifecycle/provenance, validation, parser stubs — **BUILT** (genesis `e1d8f1d7`, `e5a4df53`, local; review SHIP at re-review; m0031 → DB v31) |
| 57-06 | genesis (`api/testing.py`, `api/testdesign.py`, `web/src/types/testing.ts`, `web/src/lib/api/testing.ts`) | HTTP contract table + fixtures — **BUILT** (genesis `b849f4eb`, `f8883bbd`, `85709819`, local; review SHIP at re-review; new `api/testflow.py`; 501 stubs for 57-07/57-08/57-10) |
| 57-07 | genesis (`testexec/recording.py`, `testexec/proposals.py`, `capture_finalizer`), genesis-workflows (`workflows/action-capture/`, `skills/genesis-test-authoring/`) | Recording builds the model — **BUILT** (genesis `1a588e03`, `a3120a3e`, `48f22de9`, `9ecda79a`, `aa099eeb`, `2c513d16`, `1b7e4c92`; genesis-workflows `6ffe6b3`, `4b7e2ce` — action-capture 0.4.0, genesis-test-authoring 0.4.0; local; review SHIP at re-review; D40 built; m0031 amended) |
| 57-08 | genesis (`testexec/planner*.py`, `testexec/generator.py`, `testexec/` orchestrator + result model) | Planner + execution — **BUILT** (genesis `8d0eb929`, `e4c8db77`, `fb426a92`, `e9e64e34`, `ebc2d943`, local; review SHIP at round 2; m0031 amended with the result columns); **open:** the §6 live proof (57-08 §8.9), needs a headed recording by the user |
| 57-09 | genesis-workflows (`workflows/test-design-analysis/`, `workflows/story-verification/`), genesis (`kb/testdesign.py`, `chat/story_verification_finalizer.py`) | Test Design + story verification — **BUILT** (genesis `ebc2d943..7a2f9578`; genesis-workflows `4b7e2ce..4499b7d` — test-design-analysis 0.3.0, story-verification 0.3.0, genesis-test-authoring 0.5.0; local; review SHIP at round 3) |
| 57-10 | genesis (`testexec/` regression, `kb/` regression, schedules) | Regression walk + ride-along — **BUILT** (genesis `ff1d5a3d`, `edf15942`, `8c5d6fe7`, local; review SHIP; no 501 left); D41 fix `b572ddce`, `844fb980`, `51db7566` (review SHIP round 2; two questions for the user, As built §6.13) |
| 57-11 | genesis (`web/src/features/testing/**`, `features/test-design/**`, `features/workbench/Verification*`) | Flow map + pages — **BUILT** (14 genesis commits over `71d020df`, up to `31f1b766`, local; review SHIP at round 2; main chunk 4,422,263 → 2,722,693 B; route `/applications/:appUuid/testing/flow-map`) |
| 57-14 | genesis (`testexec/`, `kb/`, `api/testflow.py`, schedules, m0031 amendment, web types) | Regression packs (D43, D45 via states) — **BUILT** (genesis `0055f7d2`, `33ce1536`, `f209d16c`, `ee386e56`, `b7be40c6`, `71d020df`, local); review round 2 **SHIP** (`reviews/57-14-review.md`); §9 proof deferred to 57-12 (A9, As built §10.11) |
| 57-12 | all | Review + gates + live acceptance — part 1 SHIP (code + gates); part 2 **NEEDS_CHANGES** (F3 blocker, F1/F2/F4–F9 major; `reviews/57-12-review.md`) → 57-15; part 3 **NEEDS_CHANGES** (P3-F1, P3-F2, P3-F3 major; A2, A18, A20, A5 pass; A4, A9 fail) → 57-16; part 4 **NEEDS_CHANGES** (P4-F5 blocker, P4-F1..F4, F6 major; A4, A6, A5, A21 pass; A9 only under hand edits; QA = GAM Test) → 57-17; part 5 **NEEDS_CHANGES** (P5-F1 blocker: no site-home recording applies; P5-F2 major) → 57-18 + 57-19; part 6 **NEEDS_CHANGES** (no blocker; P6-F1..F5 major; the landing, links across roles, locked branches and picked checks pass live) → 57-20; part 7 after 57-20 |
| 57-15 | genesis, genesis-workflows (playwright-appian for F6 if needed) | Fixes from live acceptance (F1–F9, D50, D51) — **BUILT** (genesis `50c4ca3b..3b75108b`, genesis-workflows `b282bcf..9704c89` — action-capture 0.5.0, genesis-test-authoring 0.6.0, playwright-appian `d60354a`, `7f43b73`; local; review SHIP; no m0032; D52) — then the 57-12 re-run |
| 57-16 | genesis (incl. m0032), genesis-workflows | Fixes from 57-12 part 3 (P3-F1, P3-F2/D54, P3-F3/D53, P3-m1, P3-Obs) — **BUILT** (genesis `4ea213c5..5fda88b1`, genesis-workflows `bae15f9`, `f51c294` — action-capture 0.6.0, genesis-test-authoring 0.7.0; m0032 → DB v32, `FLOW_INDEX_VERSION` 3; local; review SHIP at round 2) — then 57-12 part 4 |
| 57-17 | genesis, genesis-workflows, playwright-appian | Fixes from 57-12 part 4 (P4-F5/D56 blocker, P4-F6/D57, P4-F1..F4, P4-m1..m4/D58) — **BUILT** (genesis `e07c843e..77a7ae4e`, genesis-workflows `f74d521`, `6600998` — action-capture 0.7.0, genesis-test-authoring 0.8.0; playwright-appian `65aec75` (D-122); no schema change; `FLOW_INDEX_VERSION` 4; local; review SHIP at round 2) — then 57-12 part 5 |
| 57-18 | genesis (incl. m0033), genesis-workflows | Fixes from 57-12 part 5 (P5-F1/D59 blocker, P5-F2/D60, P5-m1) — **BUILT** (genesis `7bffa36c`, `edeb30a6`, `688e980d`; genesis-workflows `9c688d0`, `a6e85d7` — action-capture 0.8.0, genesis-test-authoring 0.9.0; m0033 → DB v33, `FLOW_INDEX_VERSION` 5; local; review SHIP at round 2) — then 57-19 |
| 57-19 | playwright-appian, genesis, genesis-workflows | Capture review page, *Pick elements* and picked checks, locked branch inputs (D61–D65) — **BUILT** (playwright-appian `2fb8a59`, `4146d4a`; genesis `2696cee9`, `be859a03`, `6b76c9dd`, `07e2ae1b`, `9f611a6f`; genesis-workflows `01675de` — action-capture 0.9.0, genesis-test-authoring 0.10.0; no schema change, DB v33, `FLOW_INDEX_VERSION` 6; QA probe 58 checks; local; review SHIP at round 2) — then 57-12 part 6 |
| 57-20 | playwright-appian, genesis, genesis-workflows | Fixes from 57-12 part 6 (P6-F1..F5, D66, P6-m1..m7) — **BUILT** (genesis `8930c352`, `9279d121`, `5b54e3a8`, `c12f62e8`, `369ed680`; genesis-workflows `5b042e8`, `d755ef0`, `990d33a` — action-capture 0.10.0, genesis-test-authoring 0.11.0; playwright-appian `554ac7b` (D-125); no schema change, DB v33, `FLOW_INDEX_VERSION` 7; probe 122 entries; local; review SHIP at round 3) — then 57-12 part 7 |
| 57-13 | playwright-appian, genesis, genesis-workflows, project-tracker | Release + write-back |

API sub-spec: **57-06**.

## 8. Release plan

One coordinated release (D15) after 57-12 = SHIP with its live acceptance done, in dependency order:
**playwright-appian v0.4.0** (trace v2 additive; the fingerprint reader) → **genesis v0.86.0** (vendors apwt v0.4.0,
L-119; migrations **m0031**, **m0032** and **m0033**, DB → v33; app + three packages at one shared version, ADR-080; `CORE_MAJOR` stays 1) →
**genesis-workflows v0.30.0** (action-capture, test-design-analysis, story-verification, the test-authoring skill;
pins and `genesis_core_version` → `genesis.git@v0.86.0`, L-057). Versions assume no patch moves a minor first.
Users update their workflows from the Catalog (L-033) and run a full KB re-sync so the new URL stubs are stored (57-05
§6).

## 9. Scope

**In:** §2. **Out:** drawing or hand-editing the graph (D1); migrating or retiring old test code (D12); a Hub contract
change (ADR-064); browser sessions on any environment but QA (ADR-082); agent healing during execution (ADR-081);
agent isolation (Phase 52); multi-user anything (ADR-026). **Deferred (D26):** impact-driven test selection;
conditional coverage measurement. Build findings go to `specs/backlog/phase-57-follow-ups.md` (created at write-back).

## 10. Defaults

The six confirmed defaults in §3 (closing paragraph). Smaller build defaults are stated in each sub-spec.

## 11. Risks

- **The fingerprint recipe fails on real Appian screens** (dialogs that keep the URL, evaluated dialog titles with data,
  conditional headings). Mitigation: the gating probe (57-02) on several real screens; landmarks chosen by the human
  on a clash (D4); a failed probe returns the phase to genesis-spec before any build.
- **apwt cannot take over an already-driven page** for Record from here. Mitigation: the probe decides; the fallback is
  for the recorder to drive the route itself inside its own session before handing over (57-04 §4).
- **Two execution models** (D12). Mitigation: one orchestrator and one result model (D24); the legacy adapter is the
  existing generator, unchanged, with its tests kept green.
- **New outcomes silently dropped by a consumer** (L-094, L-122). Mitigation: one backend list, a web parity test both
  ways, every consumer listed in 57-08 As built.
- **The index drifts from the files.** Mitigation: one reader (L-109); rows deleted with their source in one
  transaction (L-103); a parity test between the files and the index.
- **A large graph is unreadable or slow.** Mitigation: hierarchy and level-of-detail (L-034), cycle-aware layout
  (L-067), lazy chunk (L-015), a real-browser probe (L-090).
- **Fixtures vanish on QA.** Mitigation: discovered and validated before every run; Blocked "fixture not found" (D20).
- **Recorded evidence carries secrets.** Mitigation: the Phase 51 scrub of traces and reports (L-105) applies to v2
  traces and the probe evidence.
- **Stubs missing until re-sync** (incremental sync parses only modified objects, ADR-074). Mitigation: 57-05 §6 forces
  the re-parse the dev confirms is needed; the release notes say to run it.

## 12. ADR summaries (proposed; texts in `adr-drafts.md`, filed at 57-13)

- **ADR-095 — The test flow model:** screens, workflow states and transitions are recorded, proposed by agents,
  identified and validated by program code, kept in the per-app workspace files and indexed in genesis.db; screens are
  identified by a URL-stub + overlay + landmark fingerprint; one lifecycle ladder with provenance.
- **ADR-096 — Route-planned execution and the regression walk:** cases run at their bound state via planned routes in
  isolated execution instances; Blocked when a prerequisite fails; data instances by a defined key; fixtures validated
  before every run; regression walks states and transitions and runs only eligible ride-along cases.
- **ADR-078 amendment:** a scenario is a curated, screen-first group of a story's cases (not a journey); cases carry a
  target screen; Test Design no longer composes end-to-end scenarios.
- **ADR-081 amendment:** the workspace also holds screens, fixtures and the new contract fields; execution goes through
  one orchestrator with a legacy and a graph adapter.
- **ADR-084 amendment:** in story verification, Blocked (a failed prerequisite or fixture) and Unverified (an unbound
  case) go to the gate, never to Implementation.
- **ADR-087 amendment:** a user schedule may run an application's regression walk.

## Context manifest

```toml
areas    = ["browser-testing", "workflows-library", "features-stages"]
adrs     = ["ADR-078", "ADR-081", "ADR-082", "ADR-083", "ADR-084", "ADR-087"]
lessons  = ["L-094", "L-109", "L-110", "L-111", "L-112", "L-117", "L-122"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/adr-drafts.md"]
```
