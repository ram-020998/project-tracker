# Phase 58 — follow-ups and deferred items

> Created at the Phase 57 + 58 write-back (2026-12-17). Build and review findings the sub-phases deliberately deferred,
> plus the release/deploy follow-ups from 58-10 and 58-14 §As run. References: `specs/phase-58-ui-revamp/58-01-findings.md`,
> the 58-xx As builts and `reviews/58-09-review.md`, `reviews/58-10-post-release-review.md`, `reviews/58-13-review.md`,
> `reviews/58-15-review.md`.

## 1. 58-09 round-1 findings deferred to the backlog (D29)

- **m5 — stale Phase 56 probes.** `scripts/probes/phase56-app-page.mjs` (and the other Phase 56 probes that read the
  removed header `data-probe=app-header`) no longer run after the shell revamp; retire or repoint them (the 58-06/07/11
  probes replace them).
- **m6 — the unused `update` field of `GET /system/shell-status`.** The web no longer reads `ShellStatus.update`
  (update discovery moved to `UpdateCheck`, 58-08). Either drop it from the response or document it as unused so it is
  not wired back in; update the fixtures.
- **m7 — Untrack → Cancel focus.** `AppPanel`'s Untrack confirm, opened from the ⋯ menu, drops focus to `<body>` on
  Cancel (the controlled-Radix-dialog-without-a-trigger case, L-137-adjacent / 58-11 lesson). Record the opener and
  restore it, or move the "open the confirm after the menu's close step" pattern into `RowMenu`.
- **m8 — Chat and Run Detail without an `h1`.** Those two pages render without the shared `PageHeader` h1; give them a
  heading or confirm the canvas-page exception.
- The round-1 nits.

## 2. 58-09 round-4 optional nits (three)

The three optional nits left at the scoped re-review (58-09 round 4 SHIP). See `reviews/58-09-review.md` §9.

## 3. 58-11 deferred

- The Kanban lane background `bg-surface-2/60` in `BoardColumn.tsx` generates no CSS here (L-123); unchanged in 58-11,
  a visible change if fixed (use a `*-subtle` token).
- The Documents description wraps one word onto a second line at `max-w-2xl` (the shared `PageHeader`).
- r2-n1 (record the `ConfirmDialog` opener in `onOpenAutoFocus` instead of during render) and r2-n2 (move the
  menu→confirm focus pattern into `RowMenu`).

## 4. 58-13 (the Hub site) deferred

- Review **n6**, the three contrast cells, and the "ROUND2" placeholder left in 58-13's As built (`reviews/58-13-review.md`).
- **Upload the Hub site ZIP to Appian (D28).** 58-13 is built (review SHIP) on genesis-hub-site `main`, local and not
  released; the user uploads `build/genesis-hub-next-site.zip` by hand. Not tested in Appian (no site testing): the real
  CSP, storage inside Appian, the real `gh_mui_*` answers and the preview iframe are unverified (L-078).

## 5. Test flakes and a hanging test

- `tests/test_run_liveness.py::test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay` and
  `::test_live_reconnect_that_missed_nothing_gets_no_resync` — timing flakes under load. **Moved** to
  `specs/backlog/phase-60-follow-ups.md` §6 (seen again in 60-04, 60-05, 60-07, 60-09 and 60-11); that is their one home.
- ~~`tests/test_config.py::test_server_readiness_probe` **hangs** when a real docker (Colima) is running — it blocks on a
  host docker keychain prompt. Stub the handshake or give it a timeout (57-05 §8.8, 57-13 §7).~~ **Closed 2026-12-29:**
  fixed by genesis `4138c7f7` (the handshake stub) and `0f60ded1` (a `DOCKER_CONFIG` with a `config.json` that has a
  non-empty `auths` and no `credsStore`, so Docker never calls the keychain helper; L-131); review SHIP at round 2
  (`specs/backlog/reviews/58fu-readiness-probe-keychain-hang-review.md`); shipped in genesis v0.87.0.

## 6. The temporary QA-on-Dev-host override — remove it (ADR-099)

Remove the override and its code paths once a separate QA environment exists for the applications under test:
`_flag_on` and its callers, the CLI `env` group, `GET /config/environments/qa-on-dev-host`, the `QaSharesDevHostWarning`
row (`genesis/config/environments.py`, `cli/main.py`, `api/config_routes.py`, the web). Opened with 58-14.

## 7. 58-15 review nits

- **n3 — the seven `h-[92vh]` dialogs** need `h-[calc(92vh-var(--instance-banner-h))]` so they clear the instance
  banner strip.
- **n4 — `gsm add` should warn** when a name fails `^[A-Za-z0-9._-]{1,32}$` (a name Genesis refuses for
  `GENESIS_INSTANCE_NAME`).

## 8. Release / fleet follow-ups (58-10, 58-14 §As run — the user's call)

- **`gsm provision --force` resets lock refs.** The v0.86.1 deploy's `gsm provision --all --force` reset the three
  Phase-57 workflows' lock refs from `v0.30.0` back to `local` (same content). Re-run `gsm exec <inst> -- install --ref
  v0.30.0 action-capture test-design-analysis story-verification` to restore the tag refs, or teach `gsm provision` to
  preserve a tag ref it already holds.
- **genesis-fleet `master` → `main`.** `cca1cea` (58-15) is pushed to `origin/master`, but the remote default branch is
  `main`, which does not contain it. `bin/gsm` runs the local `master` checkout, so the fleet is unaffected; merging
  `master` into `main` is the user's call.
- **Delete the candidate branches.** `release/v0.86.0-candidate` and `release/v0.86.1-candidate` are still on genesis
  origin; delete them in the GitLab UI if not wanted (the release agent does not delete remote branches).
- **Run the full Sync per application** once the dev environment is back (GSS + Atlas Data Generator on main, GSS on
  userb) for the KB URL stubs (D39).

## 9. Capture review bugs (found on demo-v1, capture #3, 2026-12-22; D42)

All five are Phase 57 code (the capture review and test execution, 57-07/57-14/57-19/57-20, plus action-capture for
B3); B1, B2 and B4 block what the page offers. Found on demo-v1 (GSS app `_a-0000e5bc-…_930416`), capture #3 ("Fill
Factor Details", run `r-21329383fbbc`) and execution TE-000001; B1 and B2 reproduced on an online-backup copy of the DB
with `/tmp/repro_cap3.py` (the service's own steps, nothing written).

- **B1 (blocker) — a flag raised only by a resolution can never be answered.** `ProposalService.apply`
  (`genesis/testexec/proposals.py`) checks the resolutions against the flags of the *pre-resolution* re-check
  (`resolution_problems(checked, …)`), then `_resolve` applies them and checks again; a flag that the resolutions
  themselves raise is left open by `close_resolved` and refused by `open_flags`, and `_store_rechecked` stores only the
  pre-resolution flags, so the page never shows it. Case: `picked_check_failed` → `remove_check` empties form-filled's
  checks; the post-resolution re-check raises `indistinguishable_states` (factor-added vs form-filled, both without
  checks) → "1 program flag(s) must be resolved before accepting". Choosing Distinct for it cannot help: it is not
  stored, and sending it is refused with 400 "proposal S2 has no flag 'indistinguishable_states'". Removing the checks
  with the per-check editor (57-19 `checks`, applied before the re-check) is also a dead end from the page: the
  `picked_check_failed` flag stays on the stored proposal, the page keeps Accept off until it has a resolution, and
  sending `remove_check` is then refused (the flag is gone after the edit). Only an API call with the `checks` edit
  plus a resolution for the new flag gets through. Fix direction: after `_resolve`, store the re-checked proposals
  when new blocking flags appear (as `_store_rechecked` does for the pre-resolution ones) so the page shows them with
  the resolutions kept, or validate a resolution against the flags present at the step it is applied; and let a
  per-check removal settle `picked_check_failed` on the page. Test: the capture #3 shapes (two states, one with only
  failing picked checks), Accept through the page.
- **B2 (blocker) — a new state with a bound check on a stored screen is written without the `routeValue` import.**
  `ScreenFile.add_state` and `ScreenFile.add_checks` (`genesis/kb/flow_model.py`) call
  `_helpers_used(str(v) for v in …)` with a **generator**; `_helpers_used` iterates its sources once per helper, so
  `appianOf` uses it up and `routeValue` is never found. `screen_file_text` (a new screen) passes a list and is right.
  Result: the apply writes `import { appianOf, defineScreen } from '../lib'` with a `routeValue(data, …)` check and
  the workspace typecheck refuses it (422 "Cannot find name 'routeValue'", `screens/evaluation-summary.ts`). Any
  bound check (57-19 D56/D63) added to a stored screen hits it. Fix: materialise the sources in `_helpers_used`
  (`sources = list(sources)`); test `add_state` and `add_checks` with a check using both helpers (L-109: the new-screen
  and stored-screen writers must agree).
- **B3 — action-capture scopes repeated per-item fields to the whole dialog.** In a dialog with one Evaluation Team
  and one Evaluators dropdown per evaluation factor, both the proposed action code (P3, first segment) and the picked
  state checks (form-filled) used `dialog("Continue Setup").dropdown("Evaluation Team")`, which reads the first
  factor's (LPTA-1) field; the region `F2 | F2` holds only its heading and the factor's fields follow it (described
  "Factor {factorId} {factorTitle}"). The healer's patch had the same scope. A guided Retry (D41) fixed the action; the
  checks failed and were removed. Fix direction (genesis-workflows action-capture + the picked-check writer): when a
  label matches more than one field, scope to the item the recording acted on (its description or position), or flag
  the ambiguity at review instead of writing a check that reads another item.
- **B4 (blocker) — a lock from a multiple-dropdown pick is written as a list into a string input.**
  `lock_choices` (`genesis/testexec/picked_checks.py`, R5/D61) matches a picked choice to the action input whose
  recorded value equals it (`_same_value`: a multiple dropdown's list equals a string holding its one value) and then
  writes `_lock_literal(value)` — the **pick's** value, a list — instead of the input's recorded value. Case: capture #3
  P3 → ACT-000014 `{ name: 'evaluatorName', type: 'string', locked: ["Eric Evaluation Chair"] }`; the code calls
  `selectMultiple([input.evaluatorName])`, so apwt calls `getByRole('option', { name: [...] })`, and Playwright builds
  the unquoted selector `option[name=Eric Evaluation Chair]` (checked with the workspace's playwright-core) →
  "InvalidSelectorError … unexpected symbol "E"" on every route through form-filled (a recording started from it did
  not start). The replay passed because it ran the code before the lock was written (L-110: the replay did not prove
  the code that was saved). Fixed by hand on demo-v1 (`a033269`, D43). Fix: lock with the input's recorded value
  (`q["input"][names[0]]`), keep the declared type, and have the apply refuse a lock whose type differs from its
  input's; test with a one-value multiple dropdown into a string input.
- **B5 — an edited action can never return to Ready when only regression flows use it.** An action is Ready only
  after something that uses it passes at its current code (D28). `TestExecutionFinalizer._promote_actions`
  (`genesis/testexec/finalizer.py`) takes its roots only from passed legacy scenarios (their `TC-` case steps),
  their data setups and passed setup projects. A regression pack's routed flows (57-14) are never roots, even when
  an action's own step ran and passed at its current code. Run dependents (`library_service.run_dependents`) starts
  only the scenarios that use the item, so it is refused with 400 when none does. Case: demo-v1, ACT-000002/006/007
  hand-fixed (D-rows after D40); TE-000001 (pack RP-000001, commit `d353681`) passed all 7 route steps including
  theirs. Approve was still refused with 409 "its code changed since it last passed in use — use Run dependents",
  and Run dependents with 400 (2026-12-22). They stay Draft, and routes still run them. Fix: promote from a routed
  flow's passed transition steps (the action's own `test.step` ran and passed, at a commit where its file has its
  current hash, L-110), and let Run dependents run the packs or flows that route through the action. Related display
  gap: a pack run whose steps all passed over a screen that was stale when planned reads "unverified" and the
  execution reads "blocked", and the page gives no cause (D66 floor). Say that the run was the re-check.

## 10. Feature-stage runs and gates (found on demo-v1, 2026-12-18..20; D38, D40)

Moved here from 58-17 §5 (this is their one home).

- **S1 (blocker) — the healing workflows never record their deliverable's state pointer.** Their escalation gate
  refuses Accept at a verify escalation ("… was not produced") although the file exists: genesis-core
  `nodes/escalation.py` `_output_reason` reads `state.artifacts[output]`, and the workflows write the file without
  `record_artifact`. Confirmed live in `technical-design-analysis` (`_render_document`, `graph.py:403`, run
  `r-20b1380e524f`) and `feature-breakdown-analysis` (`breakdown.html`, run `r-8183e6cb44b8`); likely
  `ux-design-analysis` (`analysis.html`). Fix: record the pointer in the assemble step; tests drive the real assemble
  instead of injecting `state["artifacts"]` (L-083). genesis-workflows v0.30.1.
- **S2 — Chat reads a gate's `options` as its available actions.** On a standard escalation gate Chat saw `options`
  (`["reject"]`) and told the user only Reject was offered, while `allowed` offered retry, stop, rerun and
  restart_from. Fix: Chat reads `allowed` for a standard escalation gate; test with a real gate payload.
- **S3 — a stage's workflow started from Chat is not bound to its stage.** The copilot's `@genesis-control/start_run`
  (session `c-d0e3f07ddc0f`) copied stage 4's inputs into a plain run, so the Feature Breakdown stage stayed bound to
  the cancelled `r-facc69985b18`, never received the result, and Rerun / Restart were refused. Fix: route a
  stage-bound workflow's start through the stage (bind it), or have the copilot refuse it and point at the stage.
- **S4 — the hand edits on demo-v1 (decide: keep or undo).** Each was taken after an online backup in `/tmp`, which
  macOS clears on reboot: move the backups somewhere kept, or let them go.
  - D38: `run_events` seq 61114 (run `r-20b1380e524f`, gate `allowed` widened); backup
    `/tmp/demo-v1-genesis-before-r20b-accept.db`.
  - D40: seq 72399 (run `r-8183e6cb44b8`) and `kb_feature_stages` id 4 rebound (row_version 3 → 4); backup
    `/tmp/demo-v1-genesis-before-r8183-accept.db`.
  - D44: `last_replay_json` of ACT-000002/006/007 set to "passed in use in TE-000001" (B5 workaround); backup
    `/tmp/demo-v1-genesis-before-act-approve.db`.

## 11. Test-suite speed (raised during Phase 58; the user has not chosen whether to spec it)

The genesis CI job takes about 43 minutes and a full local run 45–50: pipeline 7883710's genesis job ran
`2896 passed, 155 skipped … in 2449.65s`, as one serial pytest (no pytest-xdist; the local machine has 11 CPUs), with
the time spread over many files rather than a few slow ones (per-file estimate from that job's log). Options to
compare in a spec (a proposed Phase 59): split the job into parallel CI jobs by test group, run pytest-xdist
(`-n auto`) after finding tests that share state (the SQLite files, ports, the `test_config` docker probe in §5),
and run only the affected tests locally while CI keeps the full set. L-112 applies: whatever runs locally must also
run in the CI image.

### As built (2026-12-31, genesis-dev; local only, not pushed)

The genesis app suite runs in parallel by default: `[tool.pytest.ini_options] addopts = "-n auto --dist worksteal"`,
with `pytest-xdist==3.9.0` and `execnet==2.1.2` pinned in the dev extra. No gate command and no `.gitlab-ci.yml` line
changed. `-n 0` runs one process (one test: 0.7 s at `-n 0`, 3.7 s at `-n auto`). Review: SHIP at round 4
(`reviews/58fu-11-test-suite-xdist-review.md`). Scratch evidence: `/tmp/testspeed/`, `/tmp/colima/gr-58fu11/`.

- **Commits** (genesis master, base `b58bf7a4`; the 61-02 commits `d12fecb3`, `9cd3c38d`, `b7b126ad` from another
  session sit between them): `991d1781` role-scan cache cleared per test, and the compose fixture reads the recorded
  scanner; `9ab06911` the recording-login test checks its own temp root; `d3917044` `/live` tests wait for the route's
  status read (by event), and the d57 planner budget counts CPU time; `3dc65077` **fix(chat)**: the steer's segment cut
  happens at the engine's `steering_injected`; `1afea9d3` the xdist pins and addopts; `411a0096` the shared scan
  workspace install and the scan recording write take an `flock`; `89d5fa9b` `-n auto` is capped at the container's
  CPU quota (`genesis/testing/xdist_workers.py`, answered from `tests/conftest.py`); `a1883230` the recording is
  replaced whole, and both scan locks have tests; `480a9270` **fix(kiro-agent-sdk)**: a write refused by kiro-cli's
  exit raises the classified exit, not `process_died`; `1e118b23` the SDK retrieves the failed future and tests the
  bound.
- **Times (11-CPU dev host):** serial baseline 3533 passed, 5 skipped in **1396 s**. Parallel, `-n auto`, back to back:
  worksteal 367, 388 and 377 s; load 433, 410 and 405 s; loadfile 416 and 418 s. Final head, three runs in a row: 3638
  passed, 5 skipped in **440, 441 and 406 s**, on a host loaded by another session (load average about 30). CI image
  (`python:3.13`, `--cpus=2`, aarch64 colima): 2 workers, 3486 passed and 155 skipped in 512 s.
- **Proof that no test was lost (L-110):** the `--collect-only -n 0` ids at `9cd3c38d` equal the ids the parallel `-v`
  run executed (3625 each). The base ids (3538) are a subset of the head's: one new chat test plus the 61-02 tests. No
  skip or xfail was added. A mutation check fails each changed test and is undone from a copy.
- **Fixed causes:** module state (the role-scan cache); a shared system temp dir; a shared `$TMPDIR` workspace (a cold
  parallel run skipped `test_flow_index`'s real-scanner test); wall-clock timing (`_live_with`, the d57 budget); and
  two product races that load showed. The steer race was 4 of 8 runs, and a 2 ms delay reproduces it. The SDK first
  write was 15 of 40 loaded runs in the CI image, and 0 of 40 after the fix. No `xdist_group` was needed.
- **Libraries:** not parallelised. Their suites are about a minute each (genesis-core 59 s, kiro-agent-sdk 30–61 s,
  parser 47 s), and their CI jobs run beside the genesis job.
- **Open:** (1) **Not proven in CI.** The speedup and the worker cap are unproven on the real runner until one
  candidate-branch pipeline is green (push only with the user's yes). Record its `created: N/N workers`. A runner with
  no CPU limit, or a quota on a parent cgroup, would bypass the cap. (2) `test_sail_cli`'s two host-binary tests fail
  in an aarch64 image, serial or parallel. That is the host architecture; CI is presumably amd64. (3) The steer fix has
  not been tried in a live chat. (4) The `/live` flakes in `phase-60-follow-ups.md` §6 are fixed by `d3917044`. The
  docs agent can close that entry.
