# Phase 57 — The test flow model: screens, states, routes and regression packs (progress)

> **Status:** 🚢 SHIPPED 2026-12-16 in the combined genesis **v0.86.0** release (with Phase 58), then carried by
> **v0.86.1** (2026-12-17). playwright-appian **v0.4.1**, genesis-workflows **v0.30.0**; migrations m0031–m0033, DB v33.
> ADR-095, ADR-096 Accepted; amendments to ADR-078, ADR-081, ADR-084, ADR-087. Spec set:
> `specs/phase-57-test-flow-model.md` + `57-01..57-20`. **Live acceptance partly open (L-111):** 57-12 part 7 (A15 rows
> 2–7) did not run. Current state is `context/state/current.md`; decisions are `57-01-findings.md` (D1–D68); ADR texts
> are `reference/decision-log.md`.

## 1. What shipped

A test scenario took the application only part way to a case's screen; the steps from there belonged to nothing,
were copied into each case script and coupled to the previous case's end page, and a navigation failure read as a
product defect (57-01 §1–§2). Phase 57 makes the application's flow a **derived, validated model** and plans routes
to cases from it.

- **The model (ADR-095, 57-05/57-07).** Two program-owned identities: a **screen** (same screen fingerprint = same
  screen; place R1 + overlay + optional structure landmarks; record-type matched by observed view tabs) and a
  **workflow state** on a screen, keyed (screen, state key). People mark states while recording (they win), the agent
  proposes the rest, program code identifies duplicates/mismatches and validates the graph. Declared in the per-app
  workspace files (`screens/*.ts`, action `from`/`to` + input defaults/links/locks, `fixtures/*.ts`); genesis.db holds
  only the derived index (one reader, `FLOW_INDEX_VERSION` 7), program-held evidence and the lifecycle (proposed →
  accepted → verified → stale → broken; deprecated). An action may start from several states (one transition per
  (action, from) pair, m0032); a role's landing state is reachable from `@start` (m0033); marks may carry picked-element
  checks; a branch-deciding choice gets one action per value with the input locked.
- **One fingerprint reader + trace v2 (57-04).** The screen fingerprint lives once in playwright-appian, used by the
  recorder and the generated specs; trace schema v2 adds landmarks, marks, `start_state` and picks; the Mark-state
  toolbar is CSSOM-styled in a shadow root; Record-from-a-driven-page replays a route then records on the same page.
- **Route-planned execution + regression packs (ADR-096, 57-08/57-14).** A case bound to a state runs after a
  program-planned route in an isolated execution instance (a fresh context per role + fresh data); a checkpoint checks
  the expected screen then the state's assertions; a broken prerequisite stops the route and makes downstream
  **Blocked**, never Failed. Outcomes Passed/Failed/Blocked/Unverified/Stale/Skipped, each with a cause. Regression is
  person-picked **flows** (ordered routes through named via states) grouped into **packs**; a pack run executes each
  valid flow as one instance on one request, and a case marked *regression* rides along for free. One orchestrator with
  a legacy adapter (frozen) and a graph adapter.
- **Test Design + story verification (ADR-078/084 amendments, 57-09).** Test Design is screen-first and gives a case a
  *target screen*; story verification binds a case to a state (a binding gate asks the person when the model and the
  target disagree), writes check-only scripts and runs through the planner; the card goes to Done only when every case
  Passed and to Implementation only for a product-defect Failure.
- **The Flow map and capture review (57-11/57-19).** A per-app Flow map (hierarchy, inspector, execution overlay) and a
  capture-review page with a graph of the recording and resolvable flags.

## 2. Sub-phase build log (local commits before the release; full commit lists in `specs/phase-57-test-flow-model.md` §7)

| Sub | Content | Review |
|---|---|---|
| 57-01 | Findings, decisions D1–D26 (D2/D4/D5 rewritten after an external review) | — |
| 57-02 | Live QA probe (fingerprint stability/uniqueness, toolbar isolation, take-over) — **gate passed**; D27–D30 | SHIP (re-review) |
| 57-03 | Mockups (`/dev/phase-57`) — **gate passed**; user verdict P1–P12 = D31–D36 | SHIP (re-run 1) |
| 57-04 | playwright-appian: fingerprint reader, trace v2, toolbar, record-from-driven-page; v0.4.0 candidate; D37 | SHIP (round 3) |
| 57-05 | Workspace contracts, the index (m0031 → v31), lifecycle/provenance, validation, parser URL stubs | SHIP |
| 57-06 | HTTP contract + web types + golden fixtures (`api/testflow.py`; 501 stubs) | SHIP |
| 57-07 | Recording builds the model (action-capture 0.4.0, genesis-test-authoring 0.4.0); D40 | SHIP |
| 57-08 | Route planner + execution engine, orchestrator + adapters, Record from here | SHIP (round 2) |
| 57-09 | Test Design (screen-first) + story verification (binding, check-only); MIN_WORKFLOW_VERSION | SHIP (round 3) |
| 57-10 | Regression walk + ride-along (superseded by packs); D41 | SHIP (round 2) |
| 57-14 | Regression packs (person-picked flows via states, D43/D45) | SHIP (round 2) |
| 57-11 | Flow map + page changes (`/applications/:appUuid/testing/flow-map`) | SHIP (round 2) |
| 57-12 | Review + live acceptance, in parts; each part drove a fix round | parts 1–6 ran; part 7 open |
| 57-15 | Fixes from part 2 (F1–F9, D50 cross-role, D51 typed-value landmark) | SHIP |
| 57-16 | Fixes from part 3: multi-start actions (D53, m0032 → v32), reuse-state map (D54), replay spec | SHIP (round 2) |
| 57-17 | Fixes from part 4: linked inputs (D56), data-aware routes (D57), the header badge (D58) | SHIP (round 2) |
| 57-18 | Fixes from part 5: the landing state (D59, m0033 → v33), links across recordings (D60) | SHIP (round 2) |
| 57-19 | Capture-review page, *Pick elements* + picked checks (D63), locked branch inputs (D61) | SHIP (round 2) |
| 57-20 | Fixes from part 6: uploads, stale re-checks (D66/D67), look-alike states, the review page | SHIP |

## 3. Release (combined with Phase 58; run by 58-10, genesis-release, 2026-12-16)

playwright-appian **v0.4.1** (v0.4.0 tagged but its tag pipeline #7863627 failed on a 5 s test timeout, so `publish`
was skipped and never ran; v0.4.1 adds three explicit timeouts — the user chose a new version over a job retry; genesis
vendors apwt 0.4.1, SHA-1 matched, the project 13864 registry gives no SHA-512). genesis **v0.86.0** (app + the three
packages at one version, `CORE_MAJOR` 1; m0031–m0033 proved on online-backup store copies — the live stores were
already at v33; pipelines: master #7866007, tag #7866870, both green). genesis-workflows **v0.30.0** (pins +
`genesis_core_version` on `genesis.git@v0.86.0`; master #7867891, tag #7868095 green; the TypeScript parse test ran
locally and skipped in the node-less CI image, its bracket twin ran). Full record: 58-10 §As run. **Deploy:** the fleet
is main + userb; the full Sync per application (D39) did not run (Appian environments down).

## 4. Decisions and deviations

- **Combined release (D21/D68):** released before 57-12 part 7, so A15 rows 2–7 are open and said plainly (L-111).
- **Acceptance deviations (D48/D49):** parts 2–4 ran on merge-assist-dev as QA on fresh store copies (the QA host is
  gone); story-verification acceptance (A10, the A22 bind gate) was moved out.
- **The walk (57-10) was superseded by packs (D43)** before release; `regression_walk` never shipped.
- **`gsm provision --force` reset the three Phase-57 workflows' lock refs** from `v0.30.0` to `local` (same content) at
  the v0.86.1 deploy — a follow-up.

## 5. Lessons

Filed to the digest (`genesis-ctx add lesson`): **L-135** (a test that opens a browser and waits on purpose needs an
explicit timeout, not vitest's 5 s default — it cost playwright-appian 0.4.0 its publish). The many other candidates in
the 57-xx As builts were recurrences of existing lessons and are recorded there, not in the always-loaded digest:
L-089 (one step per message) recurred repeatedly; L-109 (one reader for a value shown and acted on); L-094 (list every
producer/consumer before keying on absence); L-011/L-083 (fixtures use real value shapes); L-090 (probe the real
browser); L-110/L-112 (run the whole suite / a CI-image run before a release commit); L-077 (refuse a partial merge in
the store). New-but-narrow candidates kept here: a derived index must keep the last good rows of a file it cannot read
(57-05 m1); a uniqueness constraint must not sit on a column a keyed rebuild rewrites in place (57-05 M2); a rule over a
lifecycle the run itself moves must read what the run proved, not the ladder's last word (57-08 M1).

## 6. ADRs, code map, areas

- **ADRs filed:** ADR-095 (the test flow model; amends ADR-078, ADR-081) and ADR-096 (route-planned execution and
  regression packs; amends ADR-081, ADR-084, ADR-087), both Accepted. The ADR-078/081/084/087 one-liners were refreshed
  to name the amendments.
- **Code map:** a Phase 57 block in `bible/03` (the apwt fingerprint reader + recorder, the kb flow model/store/views,
  the testexec planner/routed/orchestrator and index, the migrations, `api/testflow.py`, the web Flow map and
  capture-review page) + a `tags/codemap.toml` entry.
- **Areas:** the kb flow-model files and `api/testflow.py` added to **browser-testing** (`testexec/**`,
  `features/testing/**`, `src/**` already matched).

## 7. Open / not run

- **57-12 part 7 (A15 rows 2–7) did not run** — 57-20's fixes are proved by tests, mutations and the probe only; the
  rows never run are listed in 58-10's release notes.
- The **full Sync per application (D39) did not run** (dev environment down) — needed for the KB URL stubs.
- Backlog: `specs/backlog/phase-57-follow-ups.md` (57-13 §3 items: deferred D26 impact selection, the "creates"
  marker D36, the readiness-probe hang).

## 8. Architecture docs

Updated in `genesis/docs/architecture/` (the only copy; committed locally in the genesis repo, `89116cd9`, not
pushed): **testing.md** gained the whole test flow model, route-planned execution and regression packs (ADR-095/096);
**data-and-migrations.md** the m0031–m0033 tables and the DB v33 catalogue (and that the flow index is a derived copy
with its own `FLOW_INDEX_VERSION`); **api.md** the `testflow.py` routes and the capture/case additions;
**appian-parser.md** the URL stubs in object metadata; **features-and-stages.md** the screen-first Test Design + target
screen; **stories-and-workbench.md** the Verification-lane binding gate and the outcome→card rule (ADR-084 amendment);
**scheduler-and-jobs.md** the `regression_pack` schedule target; **workflow-library.md** the three workflows +
genesis-test-authoring at v0.30.0; **06** (module map + binding decisions), **07** (the test-execution scenario) and
**10** (ADR-095/096 in plain words + the amended-by notes). **Describes/Last reviewed** moved to v0.86.1 / 2026-12-17
on every document (a header sweep over the unchanged ones). Done by one `genesis-dev` sub-agent per document, each
grounded in the code at the current checkout; several corrected the briefs against the code (e.g. `GRAPH_PLANNABLE`
includes `stale`; `RP-`/`RF-` counters are lazily seeded, not migration-seeded).
