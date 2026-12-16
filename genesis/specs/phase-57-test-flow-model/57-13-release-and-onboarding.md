# 57-13 — Release and onboarding

> **Combined with Phase 58 (2026-12-14, 58-01 D21):** this release now ships together with Phase 58 in one genesis
> v0.86.0, run by `specs/phase-58-ui-revamp/58-10-release-and-onboarding.md` after 58-09 = SHIP. 57-12 part 7 runs with
> 58-09 at the end. The steps below stay the home of Phase 57's release facts; 58-10 gives the combined order and adds
> Phase 58's parts.
>
> **Status:** READY 2026-12-14 by **D68**: the user releases before 57-12 part 7, so live acceptance of 57-20 stays open
> and is said plainly everywhere (§1.5, §3). Release candidate: genesis `369ed680`, genesis-workflows `990d33a`,
> playwright-appian `554ac7b`. SPEC-DRAFTED 2026-12-02. Repos: playwright-appian, genesis, genesis-workflows, project-tracker. Parent:
> `specs/phase-57-test-flow-model.md`. Starts after 57-12 = SHIP **and its live acceptance has passed** (or an explicit
> user decision to release first, then said plainly everywhere, L-111). **genesis-release** asks before every tag and
> push; then **genesis-docs** does the write-back.

## 1. Release (one coordinated release, D15; dependency order)

1. **playwright-appian v0.4.0:** bump `package.json`; `npm run lint && npm run typecheck && npm test`, plus **one suite
   run in the CI image** before the release commit (L-112; 57-04 saw 5 s CLI tests time out under heavy local load
   with unbounded workers); `npm run build`;
   tag `v0.4.0` = package version; push on the user's go-ahead; publish to the project 13864 npm registry; CI green.
2. **genesis v0.86.0** (assuming no v0.85.x patch moves the minor):
   - vendor apwt v0.4.0: fetch with `npm pack playwright-appian@0.4.0 --registry <project URL>`, match `npm view
     dist.shasum`, update `VENDORED_APWT_VERSION` and its test (L-119); routed runs, fixture checks and Record from
     here refuse below 0.4.0 (`ROUTED_MIN_APWT`, 57-08);
   - check that `testexec/templates/route-build.mjs` and the other new templates ship as package data in a non-editable
     install (L-048; the clean-install CI job);
   - migrations m0031, m0032 (57-16, D53) and m0033 (57-18, D59), DB → v33; tested on online-backup store copies (L-125); take an online
     backup of every fleet store before the restart (main is at v31, userb at v30; main's v31 backup from 57-16 is
     `~/Genesis/backups/phase57-16-pre-v32-20261208/genesis.db`, its v30 backup is in `~/genesis-backups/pre-57-main-restart/`);
   - bump the app and the three packages to one version (ADR-080), `create_app`, `web/src/version.ts`; `CORE_MAJOR`
     stays 1;
   - `npm run build`, then commit `web/static/` as a separate step (L-089); verify the release commit holds every
     changed file (L-056); one CI run before the release commit (L-112);
   - tag, push on the user's go-ahead; CI green (packages, genesis, frontend, clean-install); force the frontend job
     with a real `web/**` touch if a follow-up tag touches no web file (L-030).
3. **genesis-workflows v0.30.0:** don't push before genesis v0.86.0 is tagged; pins **and** `registry.json`
   `genesis_core_version` → `genesis.git@v0.86.0` (L-057); each changed workflow (action-capture 0.10.0, test-design-analysis 0.3.0, story-verification 0.3.0 (not bumped by 57-18),
   the genesis-test-authoring skill 0.11.0, as built in 57-07, 57-09, 57-15..57-20; the final numbers are in 57-20 As
   built) and `skills` declarations current (ADR-094); genesis refuses Record from here and the D52 checkbox
   with an action-capture older than 0.10.0 (57-20), and the skill is genesis-test-authoring 0.11.0, so the release notes say to update it with the others. **Version coupling (57-09 §6.8):** genesis v0.86.0 refuses
   story-verification < 0.3.0 (`MIN_WORKFLOW_VERSION`), and the 0.3.0 workflows need genesis ≥ `7a2f9578`; so
   verification is unavailable on a machine between the genesis upgrade and the Catalog update — the release notes say
   to update the workflows straight after upgrading. A run in the `python:3.13`
   CI image against the genesis release candidate (L-112); tag and push on the user's go-ahead; CI green.
4. Never read CI variables through the API (L-100).
5. Release notes: update workflows from the Catalog (L-033); **run Sync with mode full once per application** for the
   KB URL stubs (D39: `KB_FORMAT_VERSION` stays 1; incremental-only schedules never get them otherwise); old tests keep
   running unchanged (D12); name every 57-12 §3 row that did not run (L-111), the D48 acceptance deviation
   (merge-assist-dev as QA, on store copies for parts 3–4) and D49 (story-verification acceptance moved out); D53: an
   action may now list several start states, and m0032 rewrites stored pack flows and results to the pair keys; D56: inputs can take an earlier step's output
   (proposed at capture), so existing actions keep their recorded values until linked in a capture review; D59: the
   first site-home recording declares the role's landing; D61/D63: picked state checks and locked branch inputs; D66/D67:
   runs re-check stale elements. **Acceptance is open (D68):** say at the top of the notes that 57-12 part 7 has not run,
   that 57-20's fixes are proved by tests, mutations and the probe only, and list the rows never run: A1, A3 remainder,
   A7, A8, A10 and A22's bind gate (D49, story verification moved out), A11, A13–A17 remainders, A19, A22 remainders,
   D61's *save as new action*, P3-F2's review-page path, R6/D65, a task completed by a run, A12's six pages (the probe
   covers them, not by eye), and every 57-20 row (57-20 §9).
6. The replay-spec TypeScript parse test (57-16 P3-F1) skips in the `python:3.13` CI image, which has no node; its
   bracket-balance twin runs there. Run the parse test locally on the release candidate and say in As run where each
   ran (L-112).
7. Backlog at write-back: `tests/test_config.py::test_server_readiness_probe` hangs when a real docker (Colima) is
   running; it needs a stub or a timeout (57-05 §8.8).

## 2. Deploy

Never restart while a run is active. Fleet: `gsm provision --all --no-mcp --no-env --force`, then `gsm restart --all`;
update the workflows from the Catalog on each instance (captures and Record from here refuse action-capture < 0.10.0,
57-18);
click *Update testing runtime* on each app (offered by the template `tsconfig.json` and the apwt version, 57-18 P5-m1;
never on a workspace still holding a proof apwt build before v0.4.0 is vendored: it would put 0.3.1 back); the Application header's regression badge is
blank on main and userb from 57-17's `web/static` until this restart (57-17 §9), so check it after;
check A4's wrong-screen message (P4-m1, D-122) on the vendored apwt v0.4.0 if part 5 could not; run Sync with mode full once per application on each instance
(D39); check `/openapi.json` `info.version`;
open the Flow map on each instance. Userb may now be restarted (D38 ends at the release). Keep `~/.genesis-57-12e` for
part 7 (it holds a copy of the secrets).

## 3. Write-back (genesis-docs)

- File ADR-095, ADR-096 and the ADR-078, ADR-081, ADR-084, ADR-087 amendments from `adr-drafts.md` (`genesis-ctx add
  adr`), using the next free ids. The drafts were brought in line with the build on 2026-12-05 (57-12 part 1 finding 3);
  check them once more against the final As builts before filing.
- Lessons from the As built candidates; the code map (Phase 57 section: testexec planner, orchestrator, index tables,
  apwt fingerprint module, the web Flow map); `context/state/current.md`; `progress/phase-57-test-flow-model.md`;
  changelog; README row (SHIPPED, live acceptance open, D68); tracker §6; `specs/backlog/phase-57-follow-ups.md` (created during the build at 57-09; add
  D26's deferred items, the "creates" marker (D36), and the readiness-probe hang).
- Area routing: add the new paths (`genesis/genesis/testexec/planner*`, `playwright-appian/src/fingerprint/**`, any new
  web folder) to the `browser-testing` area; `genesis-ctx lint` green.

## 4. As run

*Run as part of the combined release:* see `specs/phase-58-ui-revamp/58-10-release-and-onboarding.md` → As run
(2026-12-16): playwright-appian **v0.4.1** (0.4.0 tagged, never published), genesis **v0.86.0**, genesis-workflows
**v0.30.0**, every tag, pipeline id and deploy note. §1.6: the TypeScript parse test ran and passed locally and
skipped in the `python:3.13` image (its bracket twin ran). §2's full Sync per application did not run (Appian
environments down). *(genesis-docs fills: write-back commits.)*

## Context manifest

```toml
areas    = ["release-ci", "browser-testing", "distribution"]
adrs     = ["ADR-019", "ADR-080", "ADR-094"]
lessons  = ["L-030", "L-033", "L-056", "L-057", "L-089", "L-100", "L-111", "L-112", "L-119"]
docs     = ["tracker:specs/phase-57-test-flow-model/adr-drafts.md", "tracker:specs/phase-56-ui-modernisation/56-10-release-and-onboarding.md"]
code     = ["playwright-appian/package.json", "genesis/genesis/testexec/vendor.py", "genesis-workflows/registry.json"]
upstream = ["57-12", "57-16", "57-17", "57-18", "57-19", "57-20"]
```
