# 57-12 — Review, hardening and live acceptance

> **Status:** in progress. Part 1 SHIP; part 2 NEEDS_CHANGES → 57-15; part 3 NEEDS_CHANGES (2026-12-07) → 57-16
> (D53, D54); part 4 (the re-run after 57-16, 2026-12-08) NEEDS_CHANGES: one blocker (P4-F5), five majors → 57-17 (D56–D58); part 5 (the re-run after 57-17, 2026-12-09) NEEDS_CHANGES: one blocker (P5-F1, a recording from the site home cannot be applied), one major from code reading (P5-F2) → 57-18 (D59, D60) and 57-19 (D61–D64); part 6 (the re-run after both, 2026-12-10) NEEDS_CHANGES: no blocker, five majors (P6-F1..F5) → 57-20 (D66); part 7 runs after it (57-20 §9). SPEC-DRAFTED 2026-12-02. Repos: all three. Parent: `specs/phase-57-test-flow-model.md`. Run by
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
    - **F9** [57-07 capture checks + 57-08 checkpoints] A data value became part of a screen's identity. The capture
      kept a data-bearing heading (the evaluation's PIID) as a landmark on *task-details-form* and
      *upload-documents-form*, so the first routed run fails that screen (`state_corruption`) and can never record the
      second arrival that D4 needs to drop it (`a9-packs-run-a-f9.json`).
    - **F10 (minor; also a requested change, D44)** [57-11] On the application overview, choosing a regression-pack
      coverage overlay neither opens the groups its flows pass nor highlights the paths (the user, A5).
    - **F3 widened (the user, A5):** the Flow map also breaks on *Application overview* and on other interactions.
    - Observation: a thrown error in a transition is labelled cause `infrastructure` (`routed.py:426`), also for a bad
      route value.
  - **A9 adaptation (user, 2026-12-06):** the app has no approval step. The cross-role flow is a document-upload task:
    the officer creates and submits an evaluation and assigns the task to the contracting-specialist (R1 = capture 11);
    the specialist completes it (R2 = capture 13, Accepted as Draft, F8); the officer sees it completed (R3 =
    capture 14).
  - **Rows run after session 1 (same day, same server and copy):**
    - **A9 (proof 4): PARTIAL, FAIL on F9.** Passed:
      - the flow proposed with via states is valid: 20 steps, `role_path` officer → specialist → officer, two
        hand-offs at `@start`; without via it is the officer's direct route, as 57-14 predicted;
      - packs RP-000002 and RP-000003 exist, `request_cost` 1 each;
      - TC-000001 is eligible and rode along in TE-000016 at no extra request; the mutating TC-000003 is ineligible;
      - in TE-000016 the specialist's search found the task of *that run's* evaluation (D22 data crossed the roles);
      - pack B ran on its own instance (TE-000018);
      - after retiring ACT-000013, pack B shows `broken`, its run is refused with 400 "has no valid flow", and with a
        valid flow added TE-000019 reads the broken flow Blocked (`prerequisite`);
      - retry cost: a failing flow runs twice (2 requests).
      Failed: TE-000016 stopped at the specialist's *open task* (F9). Copied into 57-14 §10.11. Evidence:
      `a9-packs-run-a-f9.json`, `a9-pack-b-broken-flow-a21.json`.
    - **A21: PASS.** The Home card shows the pack result labelled regression packs (the user), and the API's
      `regression.source` is `pack` with the single get matching the list. Not run: an app with only a Phase 51 suite
      (the copy tracks one app).
    - **A11: PARTIAL.** TS-000002 and TS-000024 ran on the legacy path (TE-000020) and report Blocked (`prerequisite`)
      in the new result model. The cause is environment data: DS-000001 picks a user of the old QA. Not shown: that
      they pass "as before".
    - **A12: PASS.** The probe gave 46 clean views (3 widths × 2 themes), and the user checked the manual pages. The
      probe's fixtures cannot show F3.
    - **A13: PASS with a limit.** A 320-state synthetic graph lays out its first level in 40 ms and a large group in
      195 ms. elkjs and @xyflow/react are not in the main chunk. The graph was stubbed, not a real index.
    - **A22: PARTIAL.** A Deprecate went through the Library's review and apply (capture 16), and Merge through a D34
      flag. Not run: inspector proposals (F3), Split, pack-flow rewrite on merge, the keyboard model with VoiceOver,
      and the bind gate (backlogged).
    - **A5: FAIL (F3, F10).** The user's D44 judgement of the pack screens is recorded with F10 and the breakage.
  - **Rows not run (for the release notes, L-111):**
    - **A1**: the 57-02 probe plan is bound to records on the old QA host, which has no DNS record.
    - **A3**: reuse was seen (captures 10, 11, 14) and one flag kind (`indistinguishable_states`); not run: the other
      flag kinds and the "different screen not merged" case.
    - **A7, A8, A19**: TS-000005 and TS-000006 have no bound cases, the app has no fixture, and the fill action has no
      Instructions input.
    - **A10, and A22's bind gate**: backlogged by the user to a separate story-verification phase.
    - **A15**: a data-titled dialog was met (F9), and a `/tasks/` URL was not (the task opened as a start-process
      page); not run: a related action as a page, *Update Evaluation* / TC-000008, a second application.
    - **A17**: no slow transition was contrived.
    - **A4, A16, A18 remainders**: listed above.
    - **A14**: the evidence scan (with self-test) found 0 hits. Traces and reports in the copy were not scanned
      because they are not committed. The copy will be deleted on the user's word.
  - **QA data written on merge-assist-dev:** about 13 evaluations, 5 tasks and 1 upload of the user's own document,
    from the recordings, replays and runs TE-000013..20.
  - **Clean-up:** see the closing note below.
  - **Overall verdict (part 2): NEEDS_CHANGES.** F3 is a blocker; F1, F2 and F4–F9 are major; F10 is minor. The
    proofs held where they could run: proof 3 (A6) passed, and proof 4 (A9) passed except for the cross-role end to
    end (F9). Once genesis-dev fixes the findings, re-run A2, A4, A5, A9 (cross-role), A18 and A20 on a fixed build.
    The release waits (L-111).
- **Part 3 (re-run on the 57-15 build, genesis-review with the user, 2026-12-07).** Evidence:
  `evidence/57-12/part3/` (signals only). Build under test: genesis `3b75108b`, genesis-workflows `9704c89`
  (action-capture 0.5.0, genesis-test-authoring 0.6.0), playwright-appian `7f43b73` (D-121 `d60354a`) as a proof-only
  0.4.0. The fleet was not restarted (main pid 50488 :8760, userb pid 41258 :8761); :8790 is another server (pid 23960)
  and is not used.
  - **D48 extended to part 3 (the user's sign-off, 2026-12-07):** QA = merge-assist-dev **on the store copy only**, UI
    test data as the app's test users, never a design object. Main's environments were already set back by the user
    (MergeAssist Dev = Dev, GAM Test = QA) and are not touched.
  - **Fresh copy (the user's choice):** part 2's `~/.genesis-57-12` is not reused, because its graph was built by
    pre-57-15 code. Part 3 uses a fresh copy of main, `~/.genesis-57-12b` (mode 700), and rebuilds the recordings, the
    A9 packs and the A18 base screen with the user. The user approved deleting `~/.genesis-57-12` and `/tmp/57-12` once
    the fresh copy passes its integrity check.
  - **Setup** (`part3/setup.json`): `.backup` of main's `genesis.db` (v31, integrity ok) and `memory.db`, rsync of the
    rest, schedules already off, collaboration gate unset; the copy's environments re-tagged through its own API (main
    unchanged). The server is `genesis serve` on **:8792** (reports :8892). The user ran `/tmp/57-12b/install-on-copy.sh`
    (the reviewer's shell guard refuses writes outside `/tmp`): action-capture 0.5.0, test-design-analysis 0.3.0,
    story-verification 0.3.0, test-execution 0.2.1 and the skill genesis-test-authoring 0.6.0 from genesis-workflows
    master `9704c89`, and the proof-only apwt 0.4.0 (scratch build of `7f43b73`, shasum `5b87d7ed…`, never committed to
    genesis) in the copy's workspace (`a2fdcba`). The old copy and `/tmp/57-12` are deleted. The fresh copy carried
    main's test-user credentials, which do not sign in on merge-assist-dev; the user re-entered them (P3-m1 below).
  - **Rows (re-run on the 57-15 build):**
    - **A20: PASS.** Capture 7 (`r-04f8b4d045c1`) went through with **no gate answered** (part 2 needed two). The
      program validators refused two segment attempts (D20A defaults; a typecheck error), the first replay failed on
      QA's duplicate-PIID check and the healer patched P2 correctly; the second replay passed with every arrival `here`.
      The capture review rendered in the user's browser; Accept all stayed disabled until the `indistinguishable_states`
      flag was resolved (`part3/a2-a20-record-with-marks.json`).
    - **A2: PASS.** v2 trace: 10 actions, 3 input entries, **0 key entries, 0 toolbar references**, marks `form-open`,
      `filled`, `submitted`; no `tabs` (none opened). F1 (screen keys in from/to), F2 (the pre-57 workspace scans) and
      F9 (no typed value in a landmark) held. The apply left 3 verified transitions.
    - **A4: FAIL on P3-F1** (stopped; the user chose to skip to the other rows). Record from here drove the route to
      *filled* by itself (the user saw it), and Genesis wrote the right `start-route.json` (ACT-000010, ACT-000011 with
      the recorded inputs). But action-capture 0.5.0's replay spec does not compile, so no recorded step ran; the run
      healed twice and escalated (about 4.5 credits); the user chose Stop (`part3/a4-f1-start-route-syntax.json`).
      Not run: the refusal on a wrong screen.
    - **F6 check: PASS.** A recording that went on in a new tab after *Go to evaluation* was refused at Stop, naming
      the opening click, with no capture run and no agent turn; the trace's `tabs[]` names the opener (D-121)
      (`part3/f6-stay-in-one-tab.json`).
    - **A18: PASS.** Captures 11 and 12 both proposed the new screen `evaluation-summary` (and the list screen under two
      keys). Their applies were sent at the same instant: capture 11 applied; capture 12 got 409 `stale_write` and wrote
      nothing; its next apply raised blocking `matches_existing_screen` flags on both screens. The workspace kept **one**
      file per screen. The user resolved them with `reuse_instead` and Distinct and applied (`part3/a18-*.json`). F4
      (the stored `evaluation-summary` gained `task-assigned` from a mark) and F7 (pre-57 ACT-000002/3/4 saved with
      from/to, warning in the review) held. This exposed **P3-F2**: the duplicate states cut the planner's routes until
      the user merged them on the Flow map (two graph proposals, captures 13/14; `part3/a22-merge-after-p3-f2.json`).
    - **F9 check: PASS.** In R2 the heading *Upload Document(s) | <PIID>* (the PIID typed in the search) was dropped and
      flagged `landmark_is_typed_value` (`part3/a9-r2-specialist.json`).
    - **A9 (proof 4): FAIL on P3-F3; stopped by the user.** Passed: R2 recorded with *This flow continues another role's
      data* (D52) skipped its replay without failing and entered accepted (F8/D50); the cross-role flow with the via
      state `task-assigned` proposed valid (14 steps, officer → specialist). Failed: R3 (capture 16) reused the
      Evaluations-link action ACT-000002 from the officer's home, and applying it would erase R1's
      `submitted → evaluations:open` transition (P3-F3, scenario in `part3/a9-p3-f3-one-from-per-action.json`). Capture
      16 was discarded. Not run: the pack run, D50's verification by a pack run, F9 at a real checkpoint, R3.
    - **A5: PASS with F10.** By mouse and keyboard the Flow map did not crash (F3): overview, non-neighbour groups,
      breadcrumb, search, minimap, level of detail, inspector, List view. Every other group is dimmed when one is open
      (D31). The overlay and run picker open; Add to regression made a valid flow (RP-000002). The user's D44 judgement:
      the pack screens are fine, except **F10** (still present, minor, out of 57-15's scope, backlogged): choosing a
      pack's coverage overlay neither expands nor highlights its flows' states (`part3/a5-flow-map.json`).
  - **Rows 57-15 changed but not re-run:** A6 (57-15's Obs relabels a thrown transition error `assertion` instead of
    `infrastructure`; A6 passes on Blocked vs Failed, which Obs does not change); A12 (F3 changed `FlowCanvas`; the
    user's mouse pass covered it on this build, the width probe was not re-run).
  - **Findings (part 3; owners in brackets):**
    - **P3-F1 (major)** [57-15 F5, genesis-workflows action-capture] `graph.py:638-639`: the start-route action line's
      second half is a plain string, so `"as object); }});"` writes one `}` too many and the replay spec does not
      compile; every Record from here whose route has an action fails. The F5 tests check substrings and stub the
      runner. Fix: `"as object); });"` and a test that compiles the spec (mutation-checked).
    - **P3-F2 (major)** [57-07 capture-apply resolutions] `reuse_instead` keeps the capture's own state keys and offers
      no mapping onto the stored screen's states, so a second recording through a stored list left 2 unreachable and 8
      indistinguishable blocking issues, which cut every route past that screen until the person merged by hand. Fix:
      a state map in `reuse_instead`, or propose Merge for each new state whose fingerprint equals a stored one.
    - **P3-F3 (major)** [57-05 model + m0031, with 57-07/57-15 F7, 57-08, 57-14; a spec decision] An action declares
      one `from`, so reusing it from a second starting state replaces the first and cuts a working flow; only a warning
      shows. Fix: actions may declare several `from` states (one transition per pair, m0032; a reuse adds a pair, F7's
      "replace" reversed); until then a blocking flag.
    - **P3-m1 (minor)** [51-10/51-11 recording start, `api/testing.py` `_call`] A wrong test-user password answers a
      bare 500 Internal Server Error; no apwt error is mapped.
    - **F10 (minor)** [57-11] still present, backlogged by the user.
  - **QA data written on merge-assist-dev (part 3):** about 9 evaluations, 2 tasks assigned, 1 task completed with a
    placeholder upload (`/tmp/57-12b/a9-upload.docx`, none of the user's documents).
  - **Rows never run (for the release notes, L-111):** part 2's list stands (A1, A3 remainder, A7, A8, A10, A15,
    A16 UI half, A17, A19, A22 remainders), plus from part 3: A4's wrong-screen refusal and its F5 replay; A9's pack
    run end to end.
  - **Overall verdict (part 3): NEEDS_CHANGES.** P3-F1, P3-F2 and P3-F3 are major. A2, A18, A20 and A5 pass, with F3
    and F1/F2/F4/F6/F7/F8/F9 confirmed on the fixed build. A4 and A9 fail. P3-F3 needs a spec decision (genesis-spec).
    The release waits (L-111).
  - **Evidence scan (L-105):** `/tmp/57-12b/scan.py` ran genesis's `runner.secret_files` (raw, JSON, `\u`-JSON,
    HTML/XML forms, zips opened) over the 13 files this part commits, for both test users' passwords and usernames and
    the QA host. Self-test: every planted needle found (10/10), a clean file not flagged. Result: **0 hits.**
  - **Clean-up:** the copy's server (pid 17367) is stopped, and the fleet and :8790 are untouched. No browser or apwt
    process is left, and no saved login remains: the workspace `.auth/` is empty and git-ignored, and no run folder
    holds a storage state. `~/.genesis-57-12b` and `/tmp/57-12b` are kept until the user says to delete them.
- **Part 4 (re-run on the 57-16 build, genesis-review with the user, 2026-12-08).** Evidence:
  `evidence/57-12/part4/` (signals only). Build under test: genesis `5fda88b1`, genesis-workflows `f51c294`
  (action-capture 0.6.0, genesis-test-authoring 0.7.0, test-design-analysis 0.3.0, story-verification 0.3.0,
  test-execution 0.2.1 installed on the copy, L-033), playwright-appian `7f43b73` as a proof-only 0.4.0 (shasum
  `5b87d7ed…`, identical to part 3's; workspace commit `a54b3c9`; never committed to genesis). The fleet was not
  restarted (main pid 50488 :8760, userb pid 41258 :8761); :8790 (pid 23960) was not used.
  - **Store (D55):** `~/.genesis-57-12c` (mode 700): `.backup` of main's `genesis.db` (v31, integrity ok; no run
    active) and `memory.db` (integrity ok), rsync of the rest without `run/`; no schedule enabled; the collaboration
    gate unset. After the first start: **v32**, `integrity_check` ok, `foreign_key_check` empty, and the flow index
    re-indexed on the first read (scanner version 2 → 3, `FLOW_INDEX_VERSION` 3). Server: `genesis serve` on
    **:8792** (reports :8892), pid 40321, `/tmp/57-12c/start-serve.sh`, `GENESIS_ARTIFACTS_DIR` inside the copy.
    The user ran `/tmp/57-12c/install-on-copy.sh` (the reviewer's shell guard refuses writes outside `/tmp` and
    `specs/`) (`part4/setup.json`).
  - **QA (the user, 2026-12-08): GAM Test, the real QA.** Its host now resolves and answers, so D48's deviation was
    not used: the copy kept main's tagging (MergeAssist Dev = dev, GAM Test = qa) and no environment was changed
    anywhere. ADR-082 holds for part 4. Both test users signed in on GAM Test with the copied credentials.
  - **Library reset (the user's choice, after P4-F1):** delete answers 409 for any item ever used (D16.1), so on the
    copy the 8 pre-57 actions, the setups DS-000001/4/5 and the legacy scenarios TS-000002/8/24 were **retired**, and
    TC-000007's script removed (it then needed a template script, P4-F2) (`part4/library-reset.json`).
  - **Rows, in the order run:**
    - **Base recording (A2-like; not a row):** capture 8 reused the pre-57 whole-create action across the person's
      marks (**P4-F1**) and was discarded; capture 10 split correctly but escalated three times on a typecheck of
      files outside its proposals (**P4-F2**, **P4-F3**, 11.3 credits) and was stopped; capture 12 passed (split at
      the marks, one heal for the duplicate PIID, no gate, 4.06 credits). Its apply gave three **verified**
      transitions with pair keys (`action:ACT-000010@@start`, …) (`part4/base-*.json`).
    - **A4: PASS (both halves).** Capture 13, Record from here from `create-evaluation:filled` (the Cancel branch):
      the replay ran the start route ACT-000010, ACT-000011 then the recorded Cancel, **no heal**, no gate
      (P3-F1 fixed). Capture 14, from `evaluation-created:submitted` with that screen's stored heading changed on the
      copy (commit `e99dbca`, reverted `7d250a2`): 409, nothing recorded, no trace, no run, no browser left; minor
      **P4-m1**: the message says "the page did not settle; timed out" instead of naming the heading. The next two
      starts from the same state on the restored file opened normally (the control)
      (`part4/a4-*.json`).
    - **P3-F2 (D54): backend PASS under a workaround; the UI path FAILS (P4-F4).** Captures 15 (`list-open`/`searched`
      on `evaluations-list`) and 16 (`open`/`filtered` on `evaluations`), both Record from here from *submitted*.
      Capture 15 applied; capture 16's apply raised the blocking `matches_existing_screen`. Its rows were pre-filled
      **new state / new state** (the D54 rule gives nothing here, minor **P4-m2**) and Accept was on with them (a
      choice, as D54 allows). With *reuse instead* (`open → list-open`, `filtered → searched`) plus Distinct on the
      screen's `indistinguishable_states` flag, the apply answered 400 "evaluations-list has no state filtered"
      twice (**P4-F4**). Applied by the reviewer through the API with the map only (the user's OK; P1/P2 rejected as
      duplicates): commit `9412f43` (the trace only), one list screen with two states, no `unreachable_state` or
      `indistinguishable_states` issue, and `flows/propose` to `evaluations-list:searched` valid (5 steps)
      (`part4/p3-f2-*.json`).
    - **A9 (proof 4): PASS under hand edits (P4-F5 blocker, P4-F6 major).**
      - Workarounds (the user's choice (a), `part4/a9-r1-and-hand-edits.json`, `a9-r2-hand-edits.json`): ACT-000015
        search takes `solicitationPiid` with no default; ACT-000016 opens the first row's link; ACT-000018 names the
        task `<recorded name> <PIID>` and outputs it; ACT-000020 searches My Tasks for that `taskName` (no default);
        ACT-000021 uploads the placeholder `a9-upload.docx`, committed to `tests/resources/` (P4-m3); the flow got
        `evaluation-created:submitted` as its first via state (P4-F6).
      - R1 (capture 18): from `evaluations-list:searched`, assigns the document task; recorded and replayed on
        capture 15's evaluation, because the route's search used the recorded PIID (how P4-F5 was found).
      - **R2 (capture 19), D52/F8: PASS.** *This flow continues another role's data* ticked: replay skipped, not
        failed; the three actions entered accepted; F9: no typed value in a landmark.
      - **R3 (capture 21), D53: PASS.** Reusing the Evaluations link ACT-000014 from the officer's home, the review
        said "accepting it adds the start state '@start' to the action (an update); its other start states and their
        evidence stay". After the apply (`fc4a025`) the file reads `from: ['evaluation-created:submitted', '@start']`
        and both pairs are **verified**: R1's pair stayed.
      - **The cross-role pack, one request: PASS.** The user added the flow from the Flow map to RP-000001
        (RF-000001, 17 pair-key steps, officer → specialist → officer, both pairs of ACT-000014 in one flow,
        `request_cost` 1). **TE-000013**: all 18 steps passed (shown Unverified, D21; execution status `blocked`, by
        design); **D22 across roles (under the hand edits)**: the plan fixed no value for the search or the task
        lookup, and the generated spec fed them from the route (`run.inputs({}, ['solicitationPiid'])`,
        `['taskName']`); **D50: PASS**, R2's three transitions became verified by this pack run; **F9 at a real
        checkpoint: PASS** (Task details and the Upload form recognised); **ride-along: PASS**, TC-000001 (read-only)
        ran at `task-assigned` in the same instance, TC-000003 (mutating) ineligible. **TE-000014**: Passed (fresh
        data gave the states their second arrival).
      - **Pack B on its own request; a broken transition affects only its own flow: PASS.** RP-000002 = the Cancel
        flow (ends at `my-activities:open`, where capture 13's Cancel was merged) and a list flow. With ACT-000015
        broken on the copy (`c83c063`, reverted `0988c27`), **TE-000015**: the Cancel flow passed in 1 attempt; the
        list flow failed at the broken search (its last step, cause `assertion`). **Retry cost:** the failing flow ran
        twice (29.3 s, 2 evaluations); the passing one once.
      - Evidence: `part4/a9-*.json`.
    - **A6 (proof 3): PASS on the pair-key build.** TS-000026 (TC-000004 at `evaluation-created:submitted`,
      TC-000002 at `my-activities:open`) plans 2 instances, `request_cost` 2. **TE-000017**: both passed. **TE-000018**,
      with TC-000004's data `ACT-000011.title = ''` (a route value, 57-08 §8.9 step 5): Submit failed, TC-000004
      **Blocked (prerequisite)**, the Cancel side passed; the Submit pair went `stale`. TE-000016 does not count: the
      reviewer's own TC-000002 check was wrong (fixed `756027e`). Copied to 57-08 §8.9 (`part4/a6-branches-proof3.json`).
    - **A5: PASS.** By mouse and keyboard the overlay and run picker colour the right transitions for TE-000014,
      TE-000015 and TE-000018; ACT-000014's two pairs each show their own result; no raw `@…` key (the user). Every
      `transition_id` of TE-000013..18 is a flow-graph transition id (API).
    - **A21: PASS.** The Home card shows the pack result (failed, TE-000015) labelled regression packs (the user);
      `regression.source` = `pack`, the single get matches the list. Minor **P4-m4** (a spec gap): the Application
      page header's badge reads only Phase 51 suite runs, so it shows nothing. Not run: an app with only a suite.
    - **A12: PARTIAL.** `phase57-product.mjs`: 46 Flow map views at 1280/1440/1920 × light/dark, all clean, 0 console
      errors, a 320-state graph in 39 ms / 192 ms. The other pages are not in the probe and were not re-checked by
      eye (`part4/a12-width-probe.json`).
  - **Findings (part 4; owners in brackets):**
    - **P4-F5 (blocker)** [57-07 prompt/skill and D20A check, 57-08 planner and generators] A route never feeds a
      created value to a later step: the planner fixes every recorded default as an input
      (`planner._transition_step`, `route_service` defaults), the generators take an earlier output only for an
      input with no fixed value (`routed.py` `inputs()`), and every recorded input has a default (D20A check). So a
      route that searches for or opens the record it created reuses the recorded record, and can read Passed on the
      wrong data; D22's hand-over never happens for a recorded action. Input names don't line up with outputs either
      (`searchTerm` vs `solicitationPiid`, a task number no step outputs).
    - **P4-F1 (major)** [57-07 checks + prompt] A reused action that spans the person's marks leaves the marked
      states with no transition (blocking `unreachable_state` after apply); nothing in the review says so. A second
      case: the site home proposed as a state (`my-activities:open`) that no action reaches.
    - **P4-F2 (major)** [51-18 R-m5, pre-existing] *Remove script* commits while generated suite specs still import
      the case, so the workspace stops typechecking and every later capture fails.
    - **P4-F3 (major)** [action-capture `v_segment`, replay, healing] A workspace broken before the agent's turn is
      blamed on the agent; Retry, Accept and the healer's restart all reuse the run's checkout, so none can pass
      (capture 10: 8 turns, 11.3 credits).
    - **P4-F4 (major)** [57-16 D54, `capture_apply`] *Reuse instead* with a state map cannot be applied from the UI
      when the screen also carries `indistinguishable_states`: Distinct/Merge pairs stay in the capture's keys.
    - **P4-F6 (major)** [57-08 planner, 57-14 propose] The planner ignores data needs: with D53's second start the
      cheapest route skips the step that produces a needed input, and propose answers valid.
    - **P4-m1 (minor)** [playwright-appian `waitForScreen`] A wrong-screen refusal reports only the last, unsettled
      read: "the page did not settle" instead of the differing heading.
    - **P4-m2 (minor)** [D54 `reuse_state_map`] The suggested map is empty in the P3-F2 case itself.
    - **P4-m3 (minor)** [57-07 review / workspace] A recorded upload needs its file in `tests/resources/`; Genesis
      neither puts it there nor warns.
    - **P4-m4 (minor, spec gap)** [D42/D43] The Application page header's regression badge ignores packs.
    - **Observations:** every Record from here capture lost its first agent turn to "S1: states must list the screen's
      states this recording reached" (about 1–1.5 credits each); Add to regression lists states only, so the Cancel
      flow is found under the merged state's name; an Unverified pack run reads execution status `blocked` (by
      design); a missing field is labelled cause `assertion`; the reviewer's shell guard did not refuse `mkdir`,
      `sqlite3 .backup`, `rsync` and `chmod` into `~/.genesis-57-12c` (L-088; writes the user asked for).
  - **Credits (metered, captures 8–21):** 39.94 in all; 11.30 went on capture 10 (P4-F3) and 1.49 on capture 8
    (P4-F1).
  - **QA data written on GAM Test (part 4), through the UI as the app's test users:** about 20 evaluations (19 counted
    from the captures and runs; the discarded captures 9 and 11 may add one each), 4–5 document tasks assigned (three
    on capture 15's evaluation by captures 17 and 18 and R1's replay), 3 tasks completed (R2 with one of the
    user's own documents, the user agreed; TE-000013 and TE-000014 with the placeholder `a9-upload.docx`). No design
    object, deployment or MCP write.
  - **Rows never run (for the release notes, L-111):** part 2's list stands (A1, A3 remainder, A7, A8, A10, A15, A16
    UI half, A17, A19, A22 remainders), plus: A21's suite-only app; A12's pages other than the Flow map. A9 ran under
    hand edits, so the product cannot yet build a cross-role flow from recordings alone (P4-F5, P4-F6).
  - **Overall verdict (part 4): NEEDS_CHANGES.** P4-F5 is a blocker; P4-F1, F2, F3, F4 and F6 are major. What 57-16
    fixed holds live: P3-F1 (A4), D53 (R3 and both pairs in one flow), D54's backend apply, D50, D52, F9, pair keys
    end to end (A5, A6). The release waits (L-111).
  - **Evidence scan (L-105):** see the review's Part 4.
  - **Clean-up:** see the review's Part 4.
- **Part 5 (re-run on the 57-17 build, genesis-review with the user, 2026-12-09).** Evidence:
  `evidence/57-12/part5/` (signals only). Build under test: genesis `77a7ae4e`, genesis-workflows `6600998`
  (action-capture 0.7.0, genesis-test-authoring 0.8.0, test-design-analysis 0.3.0, story-verification 0.3.0 installed
  on the copy; test-execution 0.2.1 as copied), playwright-appian `65aec75` as a proof-only 0.4.0 (shasum `b8772e00…`,
  workspace commit `0bb4d06`; never committed to genesis). The fleet was not restarted (main pid 50488 :8760, userb pid
  41258 :8761); :8790 (pid 23960) was not used.
  - **Store:** `~/.genesis-57-12d` (mode 700): `.backup` of main's `genesis.db` (v31, integrity ok; no run active)
    and `memory.db` (integrity ok), rsync of the rest without `run/`; no schedule enabled. After the first start:
    **v32**, integrity ok, `foreign_key_check` empty; the flow index re-indexed on the first read to **version 4**.
    Server :8792 (reports :8892), `/tmp/57-12d/start-serve.sh`. *Update testing runtime* clicked first (it was
    offered for `tsconfig.json`, commit `acf2c72`), then the proof build went in (`part5/setup.json`).
  - **QA: GAM Test** (ADR-082); no environment changed anywhere.
  - **Which apwt the recorder runs (row 6's question):** the workspace's own (`integrations/apwt/client.py:123`), so
    the proof build 0.4.0 from `65aec75` on this copy.
  - **Rows, in the order run:**
    - **A9 (row 1): NOT RUN, blocked at the base recording by P5-F1 (blocker).** Capture 8 (the officer from the site
      home, create with marks `form-open`, `filled`, `submitted`): the agent split the create at the marks (three new
      actions; the pre-57 ACT-000001 was not reused) and the fill step outputs `solicitationPiid` (`replay-outputs.json`),
      but every state carries the blocking `state_unreachable` flag, so nothing can be applied. Copied to 57-14 §10.11
      (`part5/base-capture8-site-home-unreachable.json`).
    - **P3-F2 through the UI (row 2): NOT RUN** (needs the base flow).
    - **P4-F1 (row 3): the split PASSES; the flag FAILS (P5-F1).** Twice (the first run and the re-run) the agent split
      at the marks. The new checks then make the site home unworkable: the workflow wants a state on the home screen
      and (new) every state to be an action's `from`/`to`, so the first action starts at `my-activities:home`/`open`
      instead of `@start`; Genesis's new check walks only from `@start` and flags all four states. *Re-run segment*
      (pressed by the user, run `r-5185c9d3edb7`): the mechanism works (ready → analysing → ready, the guidance in the
      prompt), the result is the same shape (`part5/base-capture8-rerun-segment.json`). *Drop the state* cannot help
      (the first action would start from a dropped state). Capture 8 left unapplied.
    - **P4-F2 / P4-F3 (row 4): PASS.** Remove script on TC-000007's case page (real browser, confirm dialog): one
      commit `94c93bd` deletes the script and the two suite specs that import it (their scenarios not retired); tsc
      clean. With a file that does not typecheck committed on the copy (`aa4bb14`, the user's script), Start answered
      409 "the workspace itself does not typecheck: actions/evaluations/zz-p4f3-broken.ts — …" in 1 s: no capture, no
      run, no browser, no credits. After the revert (`69d568b`) the user's next Record (capture 10) started normally and
      was discarded before Stop (no run) (`part5/p4-f2-*.json`, `p4-f3-*.json`).
    - **D58 (row 5): NOT RUN** (no pack run without the base flow).
    - **A4's refusal message, P4-m1 (row 6): NOT RUN** (Record from here needs a stored state). Not deferred to
      57-13: the recorder runs the workspace's proof build, so the next re-run can check it.
    - **A12 (row 7): NOT RUN** (the probe was not extended: with no flow on the copy the other pages show nothing
      worth measuring; offered to the user, who did not ask for it).
  - **Findings (part 5):**
    - **P5-F1 (blocker)** [57-17 P4-F1: genesis `capture_checks.unreachable_state_flags`; action-capture `v_segment`
      `unreached_state_problems` with the older "states must list" rule] No recording that starts on the site home can
      be applied while the home screen has no reachable state: the first recording of every application.
    - **P5-F2 (major, code reading; not reached live)** [57-17 D56 `capture_checks.input_links`] The capture review
      offers links only to earlier steps of the same recording, so a second role's recording (R2's task lookup, from
      `@start`) cannot take the first role's output; part 4 needed that link by hand.
    - **P5-m1 (minor, doc)** 57-17 As built says the `lib/index.ts` change offers *Update testing runtime*; it does not
      (`needs_runtime_update` reads only the apwt version and `tsconfig.json`; `lib/` is synced at the first recording,
      `f6a54e6`). On a workspace with a proof apwt the button is offered and would put 0.3.1 back.
    - **Nit:** `workspace_problem` typechecks the workspace folder, while its docstring says the exported HEAD.
  - **Credits (metered):** 11.87: capture 8's first run 5.46, the re-run 6.41; captures 9 and 10 none.
  - **QA data written on GAM Test (part 5), through the UI as the officer:** 3 evaluations (the person's Submit and one
    passing replay per run; the failed replays created none). No design object, deployment or MCP write.
  - **Rows never run (for the release notes, L-111):** part 4's list stands, plus this part's A9, P3-F2 (UI), D58, A4's
    message and A12's other pages.
  - **Overall verdict (part 5): NEEDS_CHANGES.** P5-F1 is a blocker. What 57-17 fixed and could be reached holds live:
    the split at the marks (P4-F1's first case), D56's replay outputs, *Re-run segment*'s mechanism, P4-F2 and P4-F3.
    The release waits (L-111).
  - **Evidence scan (L-105) and clean-up:** see the review's Part 5.
- **Part 6 (re-run on the 57-18 + 57-19 build, genesis-review with the user, 2026-12-10).** Evidence:
  `evidence/57-12/part6/` (signals only). Build under test: genesis `9f611a6f`, genesis-workflows `01675de`
  (action-capture 0.9.0, genesis-test-authoring 0.10.0, test-design-analysis 0.3.0, story-verification 0.3.0 installed
  on the copy; test-execution 0.2.1 as copied), playwright-appian `4146d4a` as a proof-only 0.4.0 (shasum `359f89aa…`,
  workspace commit `4a8d582`; never committed to genesis). The fleet was not restarted (main pid 50488 :8760, userb pid
  41258 :8761); :8790 (pid 23960) was not used.
  - **Store:** `~/.genesis-57-12e` (mode 700): `.backup` of main's `genesis.db` (v31, integrity ok, `foreign_key_check`
    empty; no run active) and `memory.db`, rsync of the rest without `run/`; no schedule enabled. After the first start:
    **v33**, integrity ok, `foreign_key_check` empty, the flow index re-indexed to **`FLOW_INDEX_VERSION` 6**. Server
    :8792 (reports :8892), `/tmp/57-12e/start-serve.sh`. *Update testing runtime* pressed once BEFORE the proof build
    (stale `tsconfig.json`, commit `caacdec`), never after. No capture was pending, so no pre-`688e980d` start-page
    capture needed discarding (`part6/setup.json`).
  - **QA: GAM Test** (ADR-082); no environment changed anywhere.
  - **Rows, in the order run:**
    - **1. The first recording: PASS** (capture 9, the officer from the site home; the user recorded the LPTA branch
      first and kept it). Marks *form-open* (No element), *method-chosen-as-lpta* (the Evaluation Method radio),
      *filled* (five fields), *submitted* (the confirmation text). No flag at all; Apply `271b098`: `my-activities:open`
      `start_of: ['contracting-officer']`, ACT-000010 `from: '@start'`, ACT-000011 `evaluationMethod` **locked**
      (no default), the picked checks written; 4 transitions verified. *form-open* has no check (decision 4: the agent
      proposed none). 5.03 credits (one segment turn refused for mixing `my-activities:open` and `'@start'`)
      (`part6/r1-first-recording.json`).
    - **2. The value branch (D61): PASS for the outcome; *save as new action* NOT REACHED** (capture 10, Record from
      here from *form-open*, Best Value). The agent proposed a new action, so `reuse_to_differs` never fired; after
      Apply two locked actions (ACT-000011 LPTA, ACT-000014 Best Value), two verified branches; propose to each end is
      valid (`part6/r2-value-branch.json`).
    - **3. A9 end to end: FAIL on "no hand edits" (P6-F1); everything before the upload PASSES with no hand edit.**
      R1 (capture 12, Record from here from *submitted*: list, search, open, add task) and R2 (capture 13, the
      specialist from the site home, *continues another role's data*); Pack A RP-000002 (the user, from the Flow map);
      TS-000026 (the hand-back case); Pack B RP-000003 (the user) and RP-000004 (the reviewer, same two flows).
      - The PIID link from the start route: PASS (search `from: 'solicitationPiid'`, proposed `equal`, accepted).
      - R2's link to the officer's `taskName` (D60): PASS (offered under *Earlier outputs*, chosen by the user for the
        search and the open; groups render in light and dark).
      - The route through the create (D57): PASS (propose to `completed-task` with **no via**: 13 steps, officer →
        specialist, the create first; part 4 needed a via state).
      - The landing check at each session start: PASS in every run (officer and specialist `here: true`).
      - The officer's final case on My activities after the hand-back: **PASS** (TE-000015: hand-back step reloads the
        site, checks the landing, TC-000002 passes; the landing state verified, R2's search verified, D50).
      - Pack A: **FAIL** at the upload. TE-000013: the action passes the bare file name, not `fixture()`; workaround
        (the user's choice) `7724495` + Adopt; TE-000014: `setInputFiles` times out: the field has no label, apwt
        recorded none and the agent guessed `'Upload Document(s)'` (P6-F1). Before it, every step passed on both runs:
        the links on this run's data, every picked check (`state_ok`), TC-000001 riding along, TC-000003 ineligible.
      - Pack B on its own request: PASS (TE-000016/17). A broken transition only fails its own flow: PASS (TE-000018,
        ACT-000014 broken on the copy, its flow 2 attempts, the LPTA flow 1).
      - Under: one hand edit (the `fixture()` line); the placeholder upload under the recorded name (`615df5c`, P4-m3);
        R1's `evaluationLabel` left fixed (works only because the old action clicks the first row; P6-F4).
      - Copied to 57-14 §10.11 (`part6/a9-*.json`).
    - **4. P3-F2 on the review page: NOT REACHED.** Capture 14 (Record from here from *submitted*): the agent reused
      `evaluations-list`, so `matches_existing_screen` never fired; it added two new states that mean the stored ones,
      unflagged (P6-F3, second case); discarded (`part6/r4-p3f2-not-reached.json`).
    - **5. The landing: PASS, with one finding.** Record from the landing (capture 15): apwt checked the screen through
      the no-op module and recorded (`start_state` in the trace); Apply wrote ACT-000002 `from: [..., '@start']` (D59
      (2)). A moved landing (the stored path set to a page no screen has): TE-000020 both flows **Blocked**
      (prerequisite) at step 0, "did not land on my-activities:open after sign-in: read …/page/my-activities; place,
      timeout differ"; no QA data. A first attempt (the path set to another screen's) made the landing's screen
      ambiguous and TE-000019 ran with **no landing check and no warning** (P6-m4). A start-page recording declaring no
      landing: not re-run live (57-18 B1's tests; no start-page recording this part). D60 groups: both themes
      (`part6/r5-*.json`).
    - **6. Other rows.**
      - **A4: PASS, both halves.** Capture 17 starts inside the Add Task dialog after an 8-step start route (no heal).
        Refusal (the landing's stored section changed on the copy): "not at the expected screen my-activities:open:
        section: expected "Tasks (changed on purpose)", got ["Active Evaluations","Tasks"]; timed out after 10000 ms";
        **P4-m1 fixed** on the proof build (`part6/a4-*.json`).
      - **D58: PASS** (API: the header's and Home's values both TE-000020 blocked, source pack; the user confirmed the
        UI).
      - **A6: PASS** (TS-000027, the method branches: 2 instances; TE-000021 both pass; TE-000022 with an empty start
        date: the picked check "Start Date has a value" fails at *filled*, TC-000004 Blocked, the Best Value side
        passes). D61's override of a locked input refused in the plan. Then `create-evaluation:filled` is stale and
        nothing can revalidate it (P6-F2). Copied to 57-08 §8.9 (`part6/a6-branches-proof3.json`).
      - **A5: PASS** (the user, mouse and keyboard, the new graph, the overlays for TE-000015/20/22).
      - **A12: PARTIAL** (74 probe views clean, but six A12 pages are not in the probe and its criteria pass the review
        page the user found unreadable; P6-m6).
      - **The user's judgement (D64):** the capture review page is hard to read and needs a proper UI and UX, with the
        selected stage's rows highlighted (P6-F5, U1–U9 in `part6/review-page-ux.json`); *Pick elements* "fine for the
        first iteration"; decision 11 (no recorded-step list) stands; n3 fine.
  - **Findings (part 6):** P6-F1 (a recorded upload never runs), P6-F2 (a stale element cannot be revalidated), P6-F3
    (two states nothing tells apart are not flagged when both have checks; a reused screen's new states cannot be
    mapped onto stored ones), P6-F4 (a "contains" link replaces the whole value), P6-F5 (the capture review page), all
    major; P6-m1..m6 minor; nits. Full text in the review's Part 6.
  - **Credits (metered, captures 9–17):** 20.54 (9: 5.03, 10: 3.91, 12: 3.94, 13: 3.24, 14: 1.66, 15: 1.28, 17: 1.48;
    11 and 16 had no run). Pack and scenario runs are program only.
  - **QA data written on GAM Test (part 6), through the UI as the app's test users:** about 18 evaluations (8 from
    captures 9, 12, 14 and 17, recording and replay each; 10 from TE-000013..19 and TE-000021) and 7 document tasks
    assigned (capture 12 ×2, TE-000013 ×2, TE-000014 ×2, TE-000015 ×1); 1 task completed with an upload (R2, by the
    user, with their own document). No design object, deployment or MCP write.
  - **Rows never run (for the release notes, L-111):** part 5's list stands, minus A9's links and route, D58, A4's
    message and A6; plus: *save as new action* (D61) live, P3-F2's UI path, R6 (D65) live, a task completed by a run
    (the upload), A12's six pages.
  - **Overall verdict (part 6): NEEDS_CHANGES.** No blocker; five majors. What 57-18 and 57-19 fixed holds live: the
    landing (written, normalised to `'@start'`, checked at every session start, after a hand-back, Blocking when
    moved, Record from it), D60's cross-recording link, D61's locks and refusal, D63's picked checks (verified at
    arrivals and catching a real negative), D57's route through the create with no via, D58, A4 with P4-m1, A5, A6.
    The release waits (L-111).
  - **Evidence scan (L-105) and clean-up:** see the review's Part 6.
- **Part 7 (A15 of 58-09, the combined Phase 57 + 58 candidate, 2026-12-16): IN PROGRESS.**
  - Candidate: genesis `54b187fc`, genesis-workflows `990d33a`, playwright-appian `554ac7b`.
  - Store prepared: `/tmp/58-09/store`, an online backup (`sqlite3 .backup`, L-125) of `~/.genesis-57-12e`: v33,
    integrity ok, `foreign_key_check` empty. Server: `genesis serve` on :8792 (reports :8892).
  - 57-20 §9 set-up done on the copy (2026-12-16, `evidence/58-09/scripts/{install-on-copy,build-apwt,apwt-into-workspace}.sh`
    in Phase 58's folder): action-capture **0.10.0** and genesis-test-authoring **0.11.0** from genesis-workflows
    `990d33a` (LocalSource; main's lockfile unchanged, action-capture 0.3.1); the proof-only apwt 0.4.0 built from
    playwright-appian `554ac7b` in a scratch clone (shasum `028343f5…`, `apwt --version` 0.4.0), committed in the
    copy's workspace as `420d9a0`; `7724495` reverted through the Library (`POST …/testing/actions/ACT-000019/revert`
    to `f5d7e5e`, workspace commit `0ba31b9`). *Update testing runtime* not pressed. The server still has to restart
    to load action-capture 0.10.0 (it waits for the ERD gate the review raised for 58-09 A7).
  - Server restarted after the gate was answered (pid 60976), no run active; flow index v7: 6 screens, 15 states, 16
    transitions, 3 issues (two `indistinguishable_states` on `evaluations-list:list-open` / `:searched`, and
    `kb_stubs_missing`).
  - **Row 1 (D66), Pack B: PASS.** TE-000023 (RP-000003) through the stale `create-evaluation:filled`: RF-000002
    Unverified, RF-000003 Passed (execution `blocked`, the finalizer's rule for unverified); the state then read
    `verified`; TE-000024 Passed, both flows. Pack A and the case-override half wait for row 2.
  - Why not run yet: every row needs the user (recordings, the review-page judgement), QA (GAM Test) and Kiro credits.
  - Navigation for the run (Phase 58): Testing is now the Quality tree (Library · Regression · Executions · Flow map ·
    Test Impact · Setup). The header's regression badge is now the Regression tree badge and the Overview banner.
  - The rows never run stay as 57-13 §1.5 lists them, plus every 57-20 §9 row. Report:
    `specs/phase-58-ui-revamp/reviews/58-09-review.md` (A15). Phase 58's findings (B1, M1, M2) do not touch testexec.

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-081", "ADR-082", "ADR-084"]
lessons  = ["L-094", "L-105", "L-109", "L-110", "L-111", "L-112", "L-122"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/adr-drafts.md"]
code     = ["genesis/genesis/testexec/**"]
upstream = ["57-02", "57-03", "57-04", "57-05", "57-06", "57-07", "57-08", "57-09", "57-10", "57-11"]
```
