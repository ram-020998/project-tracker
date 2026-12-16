# 58-10 — Combined release (Phase 57 + Phase 58) and onboarding

> **Status:** RELEASED 2026-12-16 (genesis v0.86.0, genesis-workflows v0.30.0, playwright-appian v0.4.1; acceptance
> open: A15 rows 2–7, D32; see As run). SPEC-DRAFTED 2026-12-03; **rewritten 2026-12-14 for D21** (one combined release). Repos:
> playwright-appian, genesis, genesis-workflows, project-tracker. Parent: `specs/phase-58-ui-revamp.md`. Run by
> **genesis-release** (asks before every tag and push), then **genesis-docs** for both phases' write-back. Starts after
> 58-09 = SHIP with its live acceptance done, which includes Phase 57's 57-12 part 7 (D21), or an explicit user
> decision to release first (then said plainly everywhere, L-111).
> **Phase 57's steps stay in `specs/phase-57-test-flow-model/57-13-release-and-onboarding.md` (one home):** this
> sub-spec gives the combined order and adds Phase 58's parts. Where the two disagree on a version, this one wins
> (genesis carries both phases at v0.86.0).

## 1. Release order

0. **n5 first (D32; genesis-dev, before genesis-release starts):** in playwright-appian, give the two CLI tests that
   rely on vitest's 5 s default explicit timeouts — `tests/cli/agent-observe.test.ts` "errors: validation shown, then
   failed calls and console errors once each" and `tests/cli/record-route.test.ts` "usage errors exit 2: the three
   route options go together…" (they timed out under load in the CI image and pass alone, 58-09 §"CI"). One commit on
   playwright-appian `main`, local; `npm run lint && npm run typecheck && npm test`; then one suite run in the CI image
   (`mcr.microsoft.com/playwright:v1.59.1-jammy`) as 57-13 §1.1 asks. Record it under As run.
   **Acceptance open (D32):** A15 rows 2–7 (Phase 57's 57-12 part 7) did not run; every other 58-09 row passed or
   was fixed in 58-12 and re-checked (round 4 SHIP). Say so at the top of the release notes, in both README rows and
   in the state file (L-111).
1. **playwright-appian v0.4.0** — 57-13 §1.1 as written (one suite run in the CI image before the release commit,
   L-112; publish to the project 13864 registry). Phase 58 adds nothing here.
2. **genesis v0.86.0 = Phase 57 + Phase 58** — 57-13 §1.2 as written (vendor apwt 0.4.0 with the shasum check, L-119;
   template package data, L-048; migrations m0031–m0033, DB → v33, on online-backup store copies, L-125; the one
   version for app + packages, ADR-080; `CORE_MAJOR` stays 1), plus for Phase 58:
   - no further migration (Phase 58 adds none), no new web dependency (D17);
   - `npm run build`, then commit `web/static/` separately (L-089); `git show --stat <sha> -- web/static` after the
     build has settled; the release commit holds every changed file of both phases (L-056) and touches `web/**`
     (L-030);
   - **one CI run of the combined candidate before the release commit** (L-112; D21 skipped the early Phase 57 run,
     so this is the first CI run of both phases' local work — budget time for failures in either);
   - tag `v0.86.0`, push on the user's go-ahead; CI green (packages, genesis, frontend, clean-install).
3. **genesis-workflows v0.30.0** — 57-13 §1.3 as written (pins and `registry.json` `genesis_core_version` →
   `genesis.git@v0.86.0`, L-057; the workflow and skill versions from 57-20's As built; the CI-image run). Phase 58
   changes no workflow.
4. Never read CI variables through the API (L-100).
5. **Release notes** = 57-13 §1.5 (everything there, including its acceptance-open list if any 57-12 part 7 row is
   still not run) **plus Phase 58:** the new rail and context panel; Light · Dark · System and seven colour themes in
   Settings → Appearance (stored per browser, so each instance and browser keeps its own); the Home composer opens
   Chat; "needs you" on Home; the run metrics moved to Runs; Workbench is labelled Boards and Documents + Memory are
   Knowledge, with every old URL still working; the update banner is gone (the Settings dot, the bell card and
   Settings → Updates). Settings (wording from 58-08's As built): "Settings is now a section tree in the side panel:
   General (Appearance, Kiro, Storage, Chat copilot, Updates), Integrations (MCP servers, CLI tools, GitLab),
   Environments and Collaboration. Old Settings links still work; Settings → General now opens Appearance. Appearance
   has Light, Dark and System, and seven colour themes that change the rail, buttons, links and the Home banner at
   once. Updates has its own page, and Genesis checks for a new release every 5 minutes on every page again. Kiro
   sign-in has its own page, and the setup checklist's Kiro links open it. Secrets show only '•••• (set)' with
   Replace." Name every 58-09 row that did not run (L-111).
6. 57-13 §1.6 and §1.7 (the TypeScript parse test, the readiness-probe backlog item) as written.

## 2. Deploy

**Before the release (2026-12-16):** main runs the candidate genesis from the dev checkout, so the released v0.29.0
workflows were refused ("update the action-capture workflow to 0.10.0 or later"). To unblock it, action-capture
0.10.0, test-design-analysis 0.3.0 and story-verification 0.3.0 were installed on main from the local candidate
(`gsm exec main -- install --from <genesis-workflows> …`, genesis-workflows `990d33a`, lock ref `local`; no run was
active). After genesis-workflows v0.30.0 is tagged, update these three from the Catalog on main (and on any instance
given the same local install) so the lockfile moves from `local` to the tag, and check the genesis-test-authoring
skill is the library's 0.11.0. The same day, for the recorder's Mark state toolbar, an apwt **0.4.0 proof build**
(playwright-appian `554ac7b` in a scratch clone with only the version set to 0.4.0, tarball sha1
`028343f501eebfe7068bd67b2e9f5d2450e36351`) goes into the GSS test workspace on main and on demo by
`/tmp/58-apwt-proof-install.sh` (a workspace commit each). Do not press *Update testing runtime* there before the
release (it would put the vendored 0.3.1 back); after genesis v0.86.0 vendors apwt 0.4.0, press it once per app to
replace the proof build with the released one.

57-13 §2 as written (never restart while a run is active; `gsm provision`, `gsm restart --all`; Catalog updates of the
workflows; *Update testing runtime*; one full Sync per application, D39; the Flow map on each instance). Add: open Home,
an application's Overview and Settings → Appearance on main and userb, and check each keeps its own theme (D4, 58-09
A14). The Application header's regression badge that 57-13 §2 says to check no longer exists after Phase 58: check the
Regression tree badge and the Overview banner instead.

## 3. Docs write-back (genesis-docs, both phases)

- **Phase 57:** 57-13 §3 as written (ADR-095, ADR-096 and the ADR-078/081/084/087 amendments; lessons; code map;
  progress; backlog; area routing).
- **Phase 58:** file **ADR-097** and the **ADR-049 amendment** from `phase-58-ui-revamp/adr-drafts.md` with
  `genesis-ctx add adr` (ADR-097 is the next free id after Phase 57's ADR-095/096; check); amendment links on ADR-055
  and ADR-093. Lessons from the As builts. Code map: the new shell (`Rail`, `ContextPanel`, `Tree`),
  `styles/themes.ts`, the page parts, the consistency guard, `GET /needs-you`, `GET /runs/counts`, the new fields.
  `progress/phase-58-ui-revamp.md`; `specs/backlog/phase-58-follow-ups.md` (the mockup's dropped data points in 58-01
  §4 if the user wants them later; from 58-02's As built: `tests/test_config.py::test_server_readiness_probe` hangs
  on a host docker keychain prompt — stub the handshake — and the
  `test_run_liveness.py::test_live_reconnect_that_missed_nothing_gets_no_resync` timing flake under load; from 58-08:
  the unused `update` field of `GET /system/shell-status`, if 58-09 leaves it; from 58-11: the Kanban lane background
  `bg-surface-2/60` that generates no CSS (L-123) and the Documents description wrap, if 58-09 leaves them; from 58-09
  round 1: m5 stale Phase 56 probes, m6 the unused `update` field, m7 Untrack → Cancel focus, m8 Chat and Run Detail
  without an `h1`, the nits; from 58-09 round 4: its three optional nits; from 58-13's review: n6, the three contrast
  cells and the "ROUND2" placeholder in 58-13's As built). **Agent system (D32):** the genesis-dev shell guard blocks
  `sed -i` but lets a Python heredoc write repo files — fix the guard in `agent-system/` (with a bypass case, L-088).
  Fix m9: the ADR-049 amendment draft says "genesis v0.87.0"; it is v0.86.0 (D21).
- Shared: `context/state/current.md` (one snapshot for v0.86.0), the changelog, both README rows (SHIPPED, with any
  open acceptance said plainly), tracker §6; `genesis-ctx lint` green.

## As run

_(genesis-release, 2026-12-16; genesis-docs adds the write-back commits. genesis-dev's §0 record is at the end.)_

> **Acceptance is open (D32, L-111):** A15 rows 2–7 (Phase 57's 57-12 part 7) did not run. 57-20's fixes are proved
> by tests, mutations and the probe only. The deploy's full Sync per application (D39) did not run: the Appian
> environments are down (`merge-assist-dev.appianpreview.com` does not resolve), and the user said they are not
> required for this release.

### Versions

- **playwright-appian v0.4.1** (published). **v0.4.0 is tagged but was never published:** its tag pipeline failed in
  `unit` on a 5 s test timeout, so `publish` was skipped; tags are never moved, so 0.4.1 carries 0.4.0's features
  plus three test timeouts (the user chose a new version over a job retry). Tarball:
  `https://gitlab.appian-stratus.com/api/v4/projects/13864/packages/npm/playwright-appian/-/playwright-appian-0.4.1.tgz`.
- **genesis v0.86.0** = Phase 57 + Phase 58: the app and genesis-core, kiro-agent-sdk, genesis-appian-parser, all
  0.86.0; `CORE_MAJOR` 1, `KB_FORMAT_VERSION` 1; DB v33 (m0031–m0033); vendors apwt **0.4.1** (not 0.4.0 as §2 and
  57-13 say; `ROUTED_MIN_APWT` stays 0.4.0).
- **genesis-workflows v0.30.0**: action-capture 0.10.0, test-design-analysis 0.3.0, story-verification 0.3.0, the
  genesis-test-authoring skill 0.11.0; all four pins and `registry.json` `genesis_core_version` on
  `genesis.git@v0.86.0`, `genesis_core_major` 1.
- genesis-hub-site: not released (no tag, ADR-092; 58-13's review).

### Tags (each asked and confirmed) and commits

| Repo | Tag | Commit | Commits in the release |
|---|---|---|---|
| playwright-appian | `v0.4.0` (unpublished) | `74604c9` | `9ad9c03` (n5), `74604c9` release: 0.4.0 |
| playwright-appian | `v0.4.1` | `0f3c90f` | `0f3c90f` release: 0.4.1 (three fingerprint-test timeouts) |
| genesis | `v0.86.0` | `2020b2b0` | `0dd6d2e3` release (bump + vendor), `38bc54c6` web/static, `19f22eb7` test fix, `e540dd2e` Run Detail fix, `2020b2b0` web/static |
| genesis-workflows | `v0.30.0` | `4ce508c` | `4ce508c` release: v0.30.0 |

### CI pipelines

| Repo | Pipeline | Ref | Result |
|---|---|---|---|
| playwright-appian | #7863373 | main `74604c9` | green (lint, unit, build, install-smoke; live-e2e manual) |
| playwright-appian | #7863627 | tag v0.4.0 | **failed**: `unit`, one test timed out at 5 s; publish and verify-published skipped |
| playwright-appian | #7863814 | main `0f3c90f` | green |
| playwright-appian | #7863906 | tag v0.4.1 | green, `publish` and `verify-published` included |
| genesis | #7864853 | `release/v0.86.0-candidate` `19f22eb7` | **failed**: `frontend`, one test; the other five jobs green (the L-112 candidate run) |
| genesis | #7866007 | master `2020b2b0` | green, all six jobs |
| genesis | #7866870 | tag v0.86.0 | green, all six jobs |
| genesis-workflows | #7867891 | master `4ce508c` | green (library-validate, skills-validate, workflow-tests): the real v0.86.0 pins resolved first here |
| genesis-workflows | #7868095 | tag v0.30.0 | green |

No CI variables were read (L-100). The branch `release/v0.86.0-candidate` is still on genesis origin (delete it in
the GitLab UI if not wanted; this agent does not delete remote branches).

### What happened, in order

1. **§0 (n5):** checked `9ad9c03` on playwright-appian `main` and its CI-image run (§0 at the end).
2. **playwright-appian 0.4.0:** `npm version 0.4.0 --no-git-tag-version`, `src/core/version.ts`, the README tarball
   URL, CHANGELOG `[0.4.0] - 2026-12-16` (an n5 line added) and `planning/TRACKER.md`. Gates: lint, typecheck clean;
   the first `npm test` had 7 failures in 5 files (e.g. the version message in `init.test.ts`) because the CLI tests
   run `dist/cli/index.js`, still the 0.3.1 build; a second run passed 1537 before the build; `npm run build`, then
   `apwt -v` = 0.4.0. Pushed `main`, #7863373 green, tagged and pushed `v0.4.0`.
3. **v0.4.0 tag pipeline #7863627 failed:** `tests/fingerprint/page-read.test.ts` "D-122 … the timeout names the
   heading" timed out at 5002 ms (3373 ms on main #7863373; it opens a browser page and waits 2.5 s on purpose).
   The user chose a 0.4.1 (option B) over retrying the job.
4. **playwright-appian 0.4.1:** the D-122 test and its two waiting siblings in the same block (R5, 1.2 s; unsettled,
   1.5 s) got explicit 30 s timeouts; no other test waits on purpose under the 5 s default. Version 0.4.1 in the same
   places; CHANGELOG `[0.4.1]` and `[0.4.0] … (tagged, not published)`. Build first, then lint, typecheck, `npm test`
   1537 passed. `0f3c90f` pushed, #7863814 green, `v0.4.1` tagged and pushed, #7863906 published.
5. **Vendor (L-119):** the `~/.npmrc` token line counted (1), never printed. `npm pack playwright-appian@0.4.1
   --registry …/projects/13864/packages/npm/`: SHA-1 `31ff3c455e3feabb8d81498d5041713c3f0f74a1` = `npm view …
   dist.shasum`. **The GitLab registry returns no `dist.integrity`** for this package (`npm view … dist --json` has
   only `shasum` and `tarball`), so SHA-512 could not be compared; local SHA-512
   `7YRQv2G3nCMO8Jez4qkTOQ6NGSPvlg1vaNc/3jalE6fPEM0nBdM+Q/R5G1s2udiG4biykt4ZFHWykdYNiUu6gQ==`. Copied byte for byte to
   `genesis/testexec/vendor/playwright-appian-0.4.1.tgz` (0.3.1 removed), sha256
   `7d29ed75f0de5e27031e6c70f907834be1dec97daa63f81b2042c1447bb996db`; `vendor.py` version, sha256, source commit
   `0f3c90f` and docstring.
6. **Migrations (L-125):** online-backup copies of main's v30 backup (`~/genesis-backups/pre-57-main-restart/`) and
   v31 backup (`phase57-16-pre-v32-20261208`) in `/tmp/58-10-migcheck/`; `genesis db upgrade` applied [31, 32, 33]
   and [32, 33]; both at v33, `integrity_check` ok, `foreign_key_check` 0 rows, 512 runs each. **The live stores were
   already at v33** on main, userb and demo (the editable dev venv migrated each at its last restart), so the deploy
   applied none; 57-13 §2's "userb at v30" no longer held.
7. **Package data (L-048):** a non-editable `pip wheel` of the candidate holds all 7 files of
   `genesis/testexec/templates/` (incl. `route-build.mjs`) and the 0.4.1 tarball.
8. **genesis bump (ADR-080):** root and the three `packages/*/pyproject.toml`, the parser `__version__`, `create_app`
   and `web/src/version.ts` → 0.86.0; `tests/test_version_sync.py` 6 passed. `npm run build`, release commit
   `0dd6d2e3` (source), `38bc54c6` (web/static), fresh rebuild → `git status` empty (L-089).
9. **Local gates:** app pytest 2983 passed, 5 skipped, **1 failed**:
   `test_flow_api.py::test_a_recording_from_a_state_is_validated_and_needs_the_route_capable_apwt` assumed the
   workspace's vendored apwt was below 0.4.0 (L-119's literal-version mistake). Fixed in `19f22eb7` by pinning
   `runtime_version` to 0.3.1 as its siblings do; the file 49 passed. genesis-core 174, kiro-agent-sdk 302, parser all
   + 1 skipped; ruff on CI's targets clean (the 73 findings of `ruff check .` are in tests/ and scripts/, which CI does
   not lint); web lint, typecheck clean, vitest 135 files / 1967.
10. **Candidate CI (L-112, user option 1a):** `19f22eb7` pushed as `release/v0.86.0-candidate` → #7864853: five jobs
    green, `frontend` failed one test: `resolve.test.tsx` "review m1: back on /runs/:id with no Resolve tab offered,
    the page shows Flow (never an empty body)", `aria-selected="false"`. Cause: leaving `/resolve`, the first render
    drops the Resolve tab while the stored tab is still "resolve" (no tab selected, no panel), and an effect switches
    to Flow one render later; the slow runner (590 s against 54 s locally) asserted between them. The test was right.
    Fix A (user's choice, made here): `RunDetailPage.tsx` renders `shownTab` (Flow while Resolve is not offered) for
    `<Tabs value>` and the Graph/List switch (`e540dd2e`), web/static `2020b2b0`, fresh rebuild clean; web lint,
    typecheck, `run-detail/` 5 × 153 passed, vitest 1967. Not fail-first locally (it passes here without the fix too);
    the master `frontend` job was the check and passed. **Not reviewed by genesis-review** (a release-agent fix).
11. Pushed genesis `master` (159 commits), #7866007 green; tagged `v0.86.0` on `2020b2b0` (`rev-list` = origin/master,
    checked in its own message), pushed, #7866870 green.
12. **genesis-workflows:** `pyproject.toml` 0.30.0, the four pins and `registry.json` `genesis_core_version` →
    v0.86.0 together (L-057). Local (genesis venv): `validate_library` 19, `validate_skills` 5, pytest 762; the
    57-13 §1.6 TypeScript parse test `test_p3_f1_the_replay_spec_is_valid_typescript` **ran and passed locally**
    (no skip). **CI image** (`evidence/58-10/scripts/run-lib.sh`, `python:3.13` under colima, genesis from
    `git archive 2020b2b0`, library `--no-deps`): gate 9 passed, versions all 0.86.0 / 0.30.0, `validate_library` 19
    (skills check passes), `validate_skills` 5, pytest **761 passed, 1 skipped** (the TS parse test: no node in the
    image; its bracket twin ran). The first image run was cut by the tool timeout during pip install (PyPI at about
    34 kB/s in colima, L-112); the rerun took 17:36–18:31 UTC. The user said to push without waiting; it had finished
    green a minute before. Release commit `4ce508c`, pushed, #7867891 green; `v0.30.0` tagged, pushed, #7868095 green.
13. **The D27 time window is obsolete:** the genesis-release skill still says not to run genesis CI at 18:30–20:30
    UTC because of `test_regression_job_handler_starts_due_apps_and_skips_busy_ones`; 54-04 replaced that test with
    `test_regression_schedule_starts_the_due_app_follows_it_and_skips_busy_ones` (`tests/test_testexec_execution.py`)
    on one fake clock. The tag pipeline ran into the window and passed.

### Deploy (§2, each step on the user's yes)

- **Backups (L-125):** `~/Genesis/backups/phase58-10-pre-v0.86.0-20261216/{main,userb,demo}/` — `genesis.db` and
  `memory.db` by SQLite online backup; each `integrity_check` ok, v33, runs 518 / 160 / 11 (= live).
- 0 running runs on :8760, :8761, :8762 (checked before provision and again before restart); the library checkout at
  `v0.30.0`. `gsm provision --all --no-mcp --no-env --force` (19 workflows each; userb moved from action-capture
  0.3.1, test-design-analysis 0.2.1, story-verification 0.2.1), then `gsm restart --all`, then `gsm status` (all
  healthy, a listener on each port). `/openapi.json` `info.version` **0.86.0** on all three; `db status` no pending,
  memory.db v1. No dependency or state-dir asset changed (the only dependency change: `@radix-ui/react-slot` removed
  from `web/package.json`), so no `install-packages.sh` step.
- **Lockfile:** before the release **all 19 workflows** on every instance had lock ref `local` (from `gsm provision`,
  which installs from the checkout), not only the three 58-10 §2 names. `gsm exec <inst> -- install --ref v0.30.0
  action-capture test-design-analysis story-verification` (from GitLab, the Catalog's path) on main, demo and userb:
  the three now have ref `v0.30.0`; the other 16 stay `local` with v0.30.0 content.
- **genesis-test-authoring was 0.3.0** in the managed `.kiro/skills/` on all three instances (`library_differs:
  true`): workflow installs do not refresh Chat's managed skills. `POST /skills/genesis-test-authoring/restore-library`
  on each → **0.11.0**, no skill differs from the library on any instance. (Done without asking first; it replaced a
  `source: library` copy with the library's own version.)
- **Update testing runtime** on the GSS app (`_a-0000e5bc…_930416`), main and demo, through
  `POST …/testing/workspace/update-runtime`: both jobs succeeded; `npx --no-install apwt --version` = **0.4.1** in both
  workspaces (main `ed16e20` + `15e7a25` template tsconfig; demo `e1e5fd7`). main's workspace keeps its uncommitted
  `captures/7–11/` and `.DS_Store` files, untouched.
- **Full Sync per application (D39): not run.** The first (main, GSS, run `r-0b22e85cbfee`) failed in `v_export`:
  `NameResolutionError … merge-assist-dev.appianpreview.com` (the VPN was up: GitLab and Artifactory resolved). The
  user: the environments are down, so the full syncs are not required. Run them once the dev environment is back
  (GSS and Atlas Data Generator on main and demo, GSS on userb) so the KB URL stubs arrive.
- **Not checked by eye (the user's):** Home, an application's Overview and Settings → Appearance on main and userb
  (each keeps its own theme), the Flow map on each instance, the Regression tree badge and the Overview banner; A4's
  wrong-screen message on the vendored apwt (57-13 §2).

### Release notes

**Acceptance is open (D32, D68, L-111).** A15 rows 2–7 (Phase 57's 57-12 part 7) did not run: 57-20's fixes are
proved by tests, mutations and the probe only. Rows never run: A1, A3 remainder, A7, A8, A10 and A22's bind gate
(D49, story verification moved out), A11, A13–A17 remainders, A19, A22 remainders, D61's *save as new action*,
P3-F2's review-page path, R6/D65, a task completed by a run, A12's six pages (the probe covers them, not by eye), and
every 57-20 row (57-20 §9). From 58-09: A7's "a failed sync and its run are listed once" (no failed `kb_syncs` row to
fold; unit-tested); the rows the user checked by hand rest on the user's word; Safari and Firefox are the user's
check. The deploy's full Sync per application did not run (the Appian environments are down).

- **Versions:** genesis **v0.86.0** (DB v33, migrations m0031–m0033), genesis-workflows **v0.30.0**, playwright-appian
  **v0.4.1** (vendored; 0.4.0 was tagged but never published).
- **Update straight after upgrading:** from the Catalog, update action-capture (0.10.0), test-design-analysis (0.3.0)
  and story-verification (0.3.0), and the genesis-test-authoring skill (0.11.0; use *Restore library version* if the
  Skills page says it differs) (L-033). genesis v0.86.0 refuses story-verification below 0.3.0, so story verification
  is unavailable until the update; Record from here and the other-role-data checkbox need action-capture 0.10.0.
- Press **Update testing runtime** on each application (Testing → Setup) to move the workspace to apwt 0.4.1.
- **Run Sync with mode full once per application** (D39: the KB URL stubs; `KB_FORMAT_VERSION` stays 1, so
  incremental-only schedules never fetch them).
- **Phase 57 (the test flow model):** old tests keep running unchanged (D12). An action may list several start
  states, and m0032 rewrites stored pack flows and results to the pair keys (D53). Inputs can take an earlier step's
  output, proposed at capture, so existing actions keep their recorded values until linked in a capture review (D56).
  The first site-home recording declares the role's landing (D59). Picked state checks and locked branch inputs
  (D61, D63). Runs re-check stale elements (D66, D67). Acceptance deviations: merge-assist-dev served as QA, on store
  copies for parts 3–4 (D48); story-verification acceptance moved out (D49).
- **Phase 58 (the UI revamp):** a new rail and a context panel. Light · Dark · System and seven colour themes in
  Settings → Appearance, stored per browser, so each instance and browser keeps its own. The Home composer opens Chat;
  "needs you" on Home; the run metrics moved to Runs. Workbench is labelled Boards, and Documents + Memory are
  Knowledge; every old URL still works. The update banner is gone (the Settings dot, the bell card and Settings →
  Updates).
- **Settings:** Settings is now a section tree in the side panel: General (Appearance, Kiro, Storage, Chat copilot,
  Updates), Integrations (MCP servers, CLI tools, GitLab), Environments and Collaboration. Old Settings links still
  work; Settings → General now opens Appearance. Appearance has Light, Dark and System, and seven colour themes that
  change the rail, buttons, links and the Home banner at once. Updates has its own page, and Genesis checks for a new
  release every 5 minutes on every page again. Kiro sign-in has its own page, and the setup checklist's Kiro links
  open it. Secrets show only '•••• (set)' with Replace.
- **Fixed at release:** leaving a run's Resolve tab no longer shows a frame with no tab selected (Run Detail shows Flow
  from the first render).

### Deferred / follow-ups

- **For the user:** the browser checks above; the five full Syncs when the dev environment is back; delete
  `release/v0.86.0-candidate` on genesis origin if not wanted; delete `/tmp/58-10-migcheck/`, `/tmp/58-10-vendor/`,
  `/tmp/58-10-wheel-a/` and `/tmp/colima/58-10-ci/` once happy; the backups stay in
  `~/Genesis/backups/phase58-10-pre-v0.86.0-20261216/`.
- **For genesis-docs (§3), beyond 58-10 §3 and 57-13 §3:**
  - Say **apwt 0.4.1** (not 0.4.0) in the state, changelog and README rows; 0.4.0 tagged, unpublished.
  - The genesis-release skill: remove the D27 18:30–20:30 UTC window (obsolete since 54-04); note that the project
    13864 registry gives no `dist.integrity` (SHA-1 only); note that `gsm provision` leaves every lock ref `local` and
    does not refresh Chat's managed skills (a stale managed skill needs *Restore library version*).
  - Lesson candidates: (1) a test that opens a browser and waits on purpose needs an explicit timeout (0.4.0 lost
    its publish to it); (2) a UI effect that corrects state one render late shows an inconsistent frame that only a
    slow CI runner catches: derive the shown value during render.
  - Backlog: the `e540dd2e` Run Detail fix had no genesis-review; review it with the next Run Detail change.
  - Test counts at this release: genesis app pytest 2984 + 5 skipped (local; CI green); web vitest 1967 (135 files);
    genesis-core 174; kiro-agent-sdk 302; genesis-workflows pytest 762 (761 + 1 skipped in the image),
    `validate_library` 19, `validate_skills` 5; playwright-appian 1537 (105 files).
- Phase 57's 57-13 §4 points here.

### Evidence

`evidence/58-10/`: `scripts/run-apwt.sh`, `scripts/run-lib.sh`; `logs/ci-image-playwright-appian{,-unit}.txt`
(§0), `logs/ci-image-genesis-workflows{,-pytest}.txt` (step 12).

### §0 (n5) — genesis-dev, 2026-12-16

- **Commit:** playwright-appian `9ad9c03` on `main` (parent `554ac7b`), local: not pushed, not tagged; version still
  0.3.1 (the bump is step 1). The two tests now end `}, 30_000); // four CLI runs: 5 s is too tight when the machine
  is busy`. The repo has no timeout constant; slow CLI tests pass a per-test literal, and this matches the sibling
  "errors: an Appian error dialog" test. No other change.
- **Local gates (macOS, at `9ad9c03`'s tree):** `npm run lint` (ESLint + Prettier) clean; `npm run typecheck` clean;
  `npm test` **105 files, 1537 passed**.
- **CI image (L-112, 57-13 §1.1):** `mcr.microsoft.com/playwright:v1.59.1-jammy` (node 24.14.1, the Artifactory
  registry) under colima (3 CPUs, 8 GB) on this Mac, `docker run --init`, on a staged copy of `9ad9c03`
  (58-09's `stage.py`), with `evidence/58-10/scripts/run-apwt.sh` (58-09's script: lint, unit, build, install-smoke).
  **Run 14:45–14:52Z:** `npm ci` ok; lint + typecheck clean; unit under xvfb with `--minWorkers=1 --maxWorkers=4`
  **105 files, 1537 passed, 0 timeouts**; the two n5 tests passed in 4671 ms and 4627 ms (just under the old 5 s
  default); build ok, build tests 48 passed; `npm pack --dry-run` ok (1033 files); install-smoke PASS (ESM and
  CommonJS). A first attempt at 14:41Z failed at `npm ci` with ENOTFOUND for the Artifactory host (VPN down; the host
  also got NXDOMAIN); rerun with the VPN up. Logs: `evidence/58-10/logs/ci-image-playwright-appian{,-unit}.txt`.
- **Review:** none: test-only timeouts, no behaviour change. The CI-image run above is the check n5 asked for.

## Context manifest

```toml
areas    = ["release-ci", "distribution", "web-shell"]
adrs     = ["ADR-019", "ADR-046", "ADR-080"]
lessons  = ["L-030", "L-033", "L-048", "L-056", "L-057", "L-089", "L-100", "L-111", "L-112", "L-119", "L-125"]
docs     = ["tracker:specs/phase-58-ui-revamp.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md", "tracker:specs/phase-57-test-flow-model/57-13-release-and-onboarding.md", "tracker:specs/phase-57-test-flow-model/adr-drafts.md"]
upstream = ["58-09", "57-13"]
```
