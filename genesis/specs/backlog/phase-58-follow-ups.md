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
