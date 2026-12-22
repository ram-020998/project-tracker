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

- `tests/test_run_liveness.py::test_live_reconnect_that_missed_a_hint_gets_one_resync_and_no_replay` — a timing flake
  under load (D37, the 58-10 post-release review).
- `tests/test_run_liveness.py::test_live_reconnect_that_missed_nothing_gets_no_resync` — a timing flake under load
  (the 58-02 review, carried from Phase 55). Give both a deterministic wait for the `run.final` frame.
- `tests/test_config.py::test_server_readiness_probe` **hangs** when a real docker (Colima) is running — it blocks on a
  host docker keychain prompt. Stub the handshake or give it a timeout (57-05 §8.8, 57-13 §7).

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

Both are Phase 57 code (the capture review, 57-07/57-19/57-20) and both block an Accept the page offers. Found on
demo-v1 capture #3 ("Fill Factor Details", run `r-21329383fbbc`, GSS app `_a-0000e5bc-…_930416`); reproduced on an
online-backup copy of the DB with `/tmp/repro_cap3.py` (the service's own steps, nothing written).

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
