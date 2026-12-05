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
- **Part 2 (live acceptance, §3 A1–A22): not run.** The release waits for it (L-111).

## Context manifest

```toml
areas    = ["browser-testing"]
adrs     = ["ADR-081", "ADR-082", "ADR-084"]
lessons  = ["L-094", "L-105", "L-109", "L-110", "L-111", "L-112", "L-122"]
docs     = ["tracker:specs/phase-57-test-flow-model/57-01-findings.md", "tracker:specs/phase-57-test-flow-model/adr-drafts.md"]
code     = ["genesis/genesis/testexec/**"]
upstream = ["57-02", "57-03", "57-04", "57-05", "57-06", "57-07", "57-08", "57-09", "57-10", "57-11"]
```
