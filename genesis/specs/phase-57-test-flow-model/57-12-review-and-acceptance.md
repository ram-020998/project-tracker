# 57-12 — Review, hardening and live acceptance

> **Status:** SPEC-DRAFTED 2026-12-02. Repos: all three. Parent: `specs/phase-57-test-flow-model.md`. Run by
> **genesis-review** (read-only on code) after 57-02..57-11 are BUILT. Report:
> `specs/phase-57-test-flow-model/reviews/57-12-review.md` with SHIP / NEEDS_CHANGES. genesis-dev fixes findings (each
> with a regression test) before the release; the release waits for §3 (L-111).

## 1. Independent review

File:line evidence per point, plus `genesis-ctx check --since <phase base>` in each repo.

1. **Identity (D2, D4):** screen identity comes only from the fingerprint; no name is used as identity; the fingerprint
   holds no per-instance id; one reader (apwt) used by recorder, routed specs and probes (L-109).
2. **Files are the one home (D13):** no route or UI writes graph facts outside the review/apply path; index = files
   (parity test); rows deleted with their source (L-103).
3. **Lifecycle (D21):** same-data arrivals never verify; the planner uses accepted/verified only; Unverified never
   reads as Passed.
4. **Execution (D17, D24):** Blocked propagation; distinct causes; no agent at run time; legacy adapter byte-identical
   behaviour on the Phase 51 fixtures; one result model.
5. **Outcomes everywhere (L-094, L-122):** every consumer listed in 57-08 As built handles the six outcomes; web and
   backend lists match both ways.
6. **Ride-along (D9, D19):** eligibility needs a declared effect; `unknown` never rides; a state corruption stops the
   route.
7. **Fixtures (D20):** validated before every run; a missing fixture Blocks with cause `fixture`.
8. **Safety:** QA only (ADR-082); credentials never in agent inputs, traces, evidence or reports (ADR-083, L-105); the
   toolbar is isolated (57-04 §3 corpus); `npx --no-install` (L-101); processes reaped (L-104); terminal states on
   every error path (L-107).
9. **Test Design / verification (57-09):** no `e2e-N`; target screens stored with confirmed UUIDs only (L-095); the
   verification mapping sends Blocked/Unverified to the gate.
10. **ADR drafts** match what was built.

## 2. Gates

- playwright-appian: `npm run lint && npm run typecheck && npm test`
- genesis: `pytest`, `ruff`; parser `pytest`, `ruff`; web `npm run lint && npm run typecheck && npm test`, then
  `npm run build` and commit `web/static/`
- genesis-workflows: `ci/validate_library.py` and `pytest` against the genesis release candidate
- one CI run, or a run in each CI image, before the release commits (L-112)

## 3. Live acceptance

On QA (ADR-082) with the release candidate on its own port against a copy of the user's Genesis home made with the
online backup (L-125); the fleet is not restarted. Proofs 3 and 4 of the review (D25) are A6 and A9.

| # | Check | Pass |
|---|---|---|
| A1 | **Probe carried through:** the 57-02 rules hold on the release candidate for the probed screens (re-run the probe scripts) | identical verdicts |
| A2 | **Record with marks:** record the Evaluation create flow with 3 toolbar marks; the trace has no toolbar events; the review shows screen/state proposals with the marks' names. **Includes the deferred 57-04 §5b headed toolbar check** (57-04 §6.12 steps 1–5: one input entry for the typed field, no key entry, 2 marks); record the result in 57-04 §6.6 too. **Run first with A6.** | as stated |
| A3 | **Matching:** record a second flow through an existing screen; the review proposes `reuse`; a deliberately different screen is not merged; one flag of each kind seen | as stated |
| A4 | **Record from here (D29):** from *Evaluation summary* record the *Update Evaluation* branch (or, if it is still not on QA, *Update Details*); the recorder drives the route itself, starts with the dialog still open, and refuses when the expected screen is wrong | as stated |
| A5 | **Flow map:** the graph shows both recordings joined at the shared state; it lands on the application overview and opens a group into the layered canvas with the other groups dimmed around it (D31); level of detail, search, breadcrumb, minimap, inspector and the overlay with its run picker (D35) work by mouse and keyboard. The **regression-pack screens** (pack list, a pack's flows, *Add to regression*, per-pack coverage overlay) had no mockup (D44): the user judges them here, and records requested changes for a later phase | user confirms against 57-03's approved drawing (`evidence/57-03/`) |
| A6 | **Branches (proof 3) — the deferred 57-08 §6 proof:** follow 57-08 §8.9 steps 1–6 on the release candidate (port 8792 or another free port, never 8790): a scenario with one case after Submit and one after Cancel plans 2 instances, runs 2 requests, both pass (Passed by the second run); a broken Submit transition makes its case Blocked, not Failed, and the Cancel side still passes. Record the result in 57-08 §8.9 too. **Run first with A2;** a defect here stops acceptance | as stated |
| A7 | **Data instances:** feature 6's TS-000005 bound to states plans one instance per distinct instructions length and shows the cost before running | as stated |
| A8 | **Fixtures:** TS-000006's legacy evaluation as a fixture is discovered and validated; with the criteria changed to match nothing, its cases are Blocked "fixture not found" | as stated |
| A9 | **Regression packs (proof 4, D43) — the deferred 57-14 §9 proof:** on the same copy and port as A6: add the approve happy path (create → submit → approve → officer sees Approved) to a pack from the Flow map (*Add to regression* on the end state with *submitted* and *approved* as via states, D45; route confirmed); run the pack: one request, the officer's check passes on the approved request; a second pack holding the Cancel flow runs on its own request; a read-only marked case on the happy path rides along without an extra request; a mutating marked case is ineligible; a broken transition Blocks only its own flow. Note the retry cost (a failing ride-along re-runs its flow once). **Run right after A2/A6** | as stated |
| A10 | **Story verification:** drag a story with bound and unbound cases to Verification; bound cases run via the planner; the unbound case goes to the gate with *Record from the nearest state*; no Implementation move. Also (57-09 §6.11): a real author binds cases from `flow-graph.json`; `apwt fingerprint --json` works on a real session; each bind-gate answer (Accept, Retry, Leave unbound, Send back, Stop) works in the browser; a routed **product** defect sends the card to Implementation; a refused move shows its reason on the card (R2-m1). Needs playwright-appian 0.4.0 in the workspace and the 0.3.0 workflows installed on the acceptance server (L-033) | as stated |
| A11 | **Legacy unchanged:** an old scenario and the Phase 51 regression suite run as before; results show in the new result model | as stated |
| A12 | **Width and theme probe (L-090):** Flow map, inspector, scenario plan, case page, regression packs page, capture review, Verification section, Schedules pack picker and the execution page at 1280 / 1440 / 1920 px, light and dark, in a real browser against the release candidate with a real flow index. 57-11 probed only the Flow map (with stubbed `/api`); extend `scripts/probes/phase57-product.mjs` to the other pages (57-11 As built decision 6) | no overflow or clipping |
| A13 | **Performance:** Flow map with ≥ 150 states (a stub graph on the copy) stays interactive; first level renders in < 1 s on the user's machine; 57-11's large-graph layout-time numbers hold on the release candidate; elkjs and @xyflow/react are not in the main chunk (L-015) | as stated |
| A18 | **Capture flags (D34):** a proposal with an open blocking flag cannot be accepted (UI and API 409 `flag_open`); each resolution applies as stated (57-07 §7.11, incl. `unsettled_mark`); a QA-only tab note does not block; **two simultaneous applies of the same new screen** (two captures) end with one screen and a flag on the second, never two files (57-07 left this unprobed) | as stated |
| A20 | **A real capture on QA (57-07 not verified live):** a real `segment` turn on a v2 recording with marks proposes screens and states as 57-07 §2 says; replay arrivals reach the evidence; the capture review renders in a real browser; the D34 resolutions work against real `detail` values (landmarks from a real trace) | as stated |
| A22 | **Graph edits and the keyboard (57-11 notes):** a Merge, a Split and a Deprecate proposal from the inspector go through the Library's review and apply, and pack flows that used the merged state are rewritten (57-14); the bind gate's *Record from here* opens a real recorder; the Flow map keyboard model (Tab, Enter, Escape, arrows) and the List view work in a real browser with VoiceOver | as stated |
| A19 | **Mutating case on a fixture (D33):** the plan warns and still runs | as stated |
| A21 | **Home badge (D42, D43):** after A9's pack run, the Evaluation app's card shows the pack's result labelled as regression packs; an app with only a Phase 51 suite still shows its suite result | as stated |
| A14 | **Secrets scan:** traces, evidence, reports and the review report scanned in every escaped form (L-105) | nothing found |
| A15 | **Ground 57-02 could not probe:** run each of these that exists on QA by then, and name each that does not in the release notes (L-111) — a related action opened as a page; *Update Evaluation* and TC-000008's from-solicitation path; an Appian `/tasks/` URL; a dialog whose title carries record data (R2's fallback branch); a second application with its own test users | each one run: fingerprint stable and unique as in 57-02, or the gap named |
| A16 | **Record-type sets (D30):** a record view whose type shows a conditional view on one record and not another matches both; a view tab seen on QA but not in the KB shows the warning on the Flow map; a contrived tab set that is a subset of two types is flagged as ambiguous; on a store copy whose KB predates the stubs, the "run a full sync" warning shows (D39) and disappears after a full sync | as stated |
| A17 | **Slow transition (D27):** on a transition whose first server call is slow (the slowest seen on QA, or a throttled network on the copy), the checkpoint waits for the expected screen and passes; it is not reported Blocked | as stated |

## 4. As built

*(genesis-review fills: report path, verdict per round, acceptance results with run ids.)*

- **Report:** `reviews/57-12-review.md`.
- **Part 1, round 1 (2026-12-05), review + gates: SHIP (code level).** Bases: genesis `017349c7` (= `44e48eee~1`),
  playwright-appian `38f87fd`, genesis-workflows `43c3f12`. The brief's `4b7e2ce~1` = `6ffe6b3` would skip 57-07's
  feature commit. Heads: `31f1b766`, `408441d`, `4499b7d`. No blocker and no major.
  - **Minors, to fix before or at 57-13:**
    - m1: execution kinds and schedule target types have no both-ways web/backend list test; `contract.test.ts:204` is
      stale. Owner 57-14.
    - m2: the opt-in L-125 test `test_m0031_on_an_online_backup_of_the_real_store` fails since D47 (main is v31).
      Owner 57-05.
    - m3: `adr-drafts.md` drifts from the build: ADR-096 and the ADR-087 amendment still describe the walk; the ADR-084
      amendment omits Stale, Skipped and the bind gate; ADR-095 says "only indexed"; ADR-096's causes list is short;
      the ADR-081 amendment does not mention uncommitted routed specs.
  - **Nit:** n1 (the base note).
  - **Gates, re-run by the reviewer:**
    - apwt: lint and typecheck clean, 1498 tests passed.
    - genesis: 2768 passed, 4 skipped, 1 deselected; ruff clean.
    - parser: 54 passed, 1 skipped; ruff clean.
    - web: 0 lint errors, tsc clean, 1381 tests passed, fresh build identical to `web/static`.
    - genesis-workflows: validate_library 19, validate_skills 5, pytest 721.
  - **m0031:** run on online-backup copies. userb went v30 → v31 and was idempotent; its schema is identical to main's
    and a fresh store's.
  - **L-105:** the scan of 524 committed files found 0 passwords, 0 QA host and 0 usernames.
- **Part 2 (live acceptance, §3 A1–A22): session 1 (2026-12-06), stopped at a clean point (reviewer context).**
  Evidence: `evidence/57-12/` (signals only; credential scan with self-test: pass, 15 files, 0 hits).
  - **Setup.** The store copy is `~/.genesis-57-12` (mode 700): `.backup` of main's `genesis.db` (v31, integrity ok)
    and `memory.db`, rsync of the rest, all schedules off, collaboration master gate unset. The server is
    `genesis serve` on **:8792** (reports on :8892), genesis `ca6b158e`, started by `/tmp/57-12/start-serve.sh`, log
    `/tmp/57-12/serve.log`. The fleet was not restarted. Proof-only apwt 0.4.0 is in the copy's workspace (`f107420`,
    from the scratch build `/tmp/57-12/apwt`). action-capture 0.4.0, test-design-analysis 0.3.0, story-verification
    0.3.0 and test-execution 0.2.1 are installed on the copy from local genesis-workflows master. The full sync
    `r-cef26244177e` raised the record types with a `url_stub` from 0 to 66 (`setup.json`).
  - **QA deviation (user sign-off, 2026-12-06):** the QA host `eng-test-gam-automation-site` has no DNS record. The
    user relabelled the environments **on main**: MergeAssist Dev became QA and GAM Test became Dev. The copy mirrors
    this through its API. So acceptance writes test data on `merge-assist-dev`, the KB's source environment. This is
    an **ADR-082 deviation, accepted as temporary**. The user re-entered the test users' usernames and passwords on the
    copy (Testing → Setup). **Main must be set back** (Dev = MergeAssist Dev) after acceptance.
  - **Rows done:**
    - **A2: PASS with F1, F2.** The 57-04 headed toolbar check passed: 1 input entry, 0 key entries, 2 marks, no toolbar
      event (also copy to 57-04 §6.6). Capture 8 is applied: 3 marks named as typed, 0 toolbar events, the replay is
      green (`a2-*.json`).
    - **A6 (proof 3): PASS.** TS-000026 plans 2 instances and 2 requests. TE-000013 read Unverified / Passed, and
      TE-000014 Passed / Passed. In TE-000015 the Submit side was broken by a route value: the Fill transition failed,
      and Submit and TC-000001 read **Blocked (prerequisite)** while the Cancel side passed (`a6-branches-proof3.json`).
      Deviation: Title and PIID are generated in the action's code, so the break moved one step earlier. Copy to 57-08
      §8.9.
    - **A18, partial: the API check passed.** Accept all with an open `indistinguishable_states` flag answered 409
      `flag_open` and wrote nothing. The UI check passed too: the user saw Accept all disabled and resolved the flag
      with Merge (capture 10) and Distinct (capture 11). Not run: the two concurrent applies.
    - **A16, partial: the full-sync half passed.** No `kb_stubs_missing` warning showed after the full sync. Not run in
      the UI: the warning before the sync (the graph had no screen yet).
    - **A4, partial: PASS for driving the route.** Record from here drove the route and started on the expected screen
      three times (captures 9/10 at *filled*, capture 11 at *submitted*). Not run: the refusal on a wrong screen.
    - **A20: PASS with F1–F8.** Real segment turns on v2 recordings, replay arrivals and the capture review in a real
      browser (captures 8, 10, 11, 13).
  - **Findings (all major unless noted; owners in brackets; evidence files named):**
    - **F1** [57-07] The segment prompt's `'<screen>:<state>'` makes the agent use proposal ids (`S2:…`) in from/to,
      and the check's message never names the key (`a2-f1-…`).
    - **F2** [57-07, genesis `recording.py`] The capture launch exports a checkout with the pre-57 `lib/scan-refs.mjs`
      (no `sync_lib`, unlike `compose.py:212`), so the first v2 capture on every pre-57 workspace fails its check
      (`a2-f2-…`).
    - **F3, blocker for A5** [57-11 web] The Flow map crashes on opening a group: a stale layout is paired with the new
      graph's groups (`FlowCanvas.tsx:265`, `keepPreviousData`). Minor: D31 neighbour cards appear only for groups
      joined by an edge (`f3-flowmap-crash/`).
    - **F4** [57-07 prompt/skill] When a mark lands on a stored screen, the agent drops `marks` and proposes screen
      files or a screen `update`. It recurred in captures 10, 11 and 13 (`a6-f4-…`).
    - **F5** [57-07 + 57-08 §3b] A Record-from-here capture's replay starts on a blank page, not at the start state,
      so it fails and relies on the healer (`a6-f5-…`).
    - **F6** [57-07 + 57-04] A click that opens a new browser tab (*Go to evaluation*) is proposed as a same-page step,
      the replay cannot follow it, and the healer misdiagnoses it (`a9-f6-…`).
    - **F7** [57-07] A reused pre-57 action carries from/to in the proposal but not in its code, so after the apply the
      index silently lacks the transitions (6 unreachable states). Workaround on the copy: ACT-000002/3/4 saved with
      from/to (`a9-f7-…`).
    - **F8** [57-07 + 57-08/57-14] A second-role recording (the specialist completing the officer's task) can never
      replay green alone: there is no data from the first role (`a9-f8-…`).
    - Observation: a thrown error in a transition is labelled cause `infrastructure` (`routed.py:426`), also for a bad
      route value.
  - **A9 adaptation (user, 2026-12-06):** the app has no approval step. The cross-role flow is a document-upload task:
    the officer creates and submits an evaluation and assigns the task to the contracting-specialist (R1 = capture 11,
    applied); the specialist completes the task (R2 = capture 13); the officer sees it completed on the evaluation's
    Tasks tab with the *completed* filter (R3, not recorded yet). The upload file for program runs is
    `/tmp/57-12/a9-upload.docx`.
  - **Resume here (session 2):**
    1. Check that :8792 is still up (`lsof -nP -iTCP:8792 -sTCP:LISTEN`; else `bash /tmp/57-12/start-serve.sh`, which
       needs the `/tmp/57-12` scratch). Capture 13's run `r-470bb9d7d056` waits at its gate: the replay failed at
       P1 Search tasks (F8, expected). Recommended answer: **Accept** (its proposals stay Draft), then resolve any flags
       and apply.
    2. R3 (officer, Record workflow from the site home): Evaluations → search the PIID → open → Tasks tab → filter
       completed; mark `task-completed`.
    3. A9 per 57-14 §10.11 steps 4–8 with D45 `via`: pack A ends at R3's `task-completed`, via
       `evaluation-created:submitted`, `evaluation-summary:task-assigned` and R2's `task-done` (role_path officer →
       specialist → officer). Pack B is the Cancel flow (`my-activities:home` via `create-evaluation-form:filled`).
       Then: ride-along TC-000001 (read-only at *submitted*, mark regression), a mutating marked case (ineligible),
       retire ACT-000013 for the broken flow, and the retry cost. *Add to regression* goes through the API, because
       the Flow map crashes (F3). The user approved the runs.
    4. Then A21 (after A9), A1, A3, A5 (blocked by F3 until fixed), A7, A8, A10, A11, A12 (`phase57-product.mjs` plus
       a manual list), A13–A15, A17, A19, A22, and the rest of A4, A16 and A18.
    5. QA data so far: about 9 evaluations, 3 tasks and 1 upload (the user's document) on merge-assist-dev.
    6. Still to clean up: the saved logins `/tmp/57-12/probe-57-04/state/*.json`, the scratch `/tmp/57-12`, the copy
       `~/.genesis-57-12` (ask the user; it holds secrets), and setting main's environments back.
  - **Verdict so far: NEEDS_CHANGES** (F3 blocker; F1, F2 and F4–F8 major). The release waits for the fixes and the
    rest of part 2 (L-111).

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-081", "ADR-082", "ADR-084"]
lessons  = ["L-094", "L-105", "L-109", "L-110", "L-111", "L-112", "L-122"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/adr-drafts.md"]
code     = ["genesis/genesis/testexec/**"]
upstream = ["57-02", "57-03", "57-04", "57-05", "57-06", "57-07", "57-08", "57-09", "57-10", "57-11"]
```
