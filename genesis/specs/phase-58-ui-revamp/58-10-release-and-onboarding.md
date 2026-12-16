# 58-10 — Combined release (Phase 57 + Phase 58) and onboarding

> **Status:** SPEC-DRAFTED 2026-12-03; **rewritten 2026-12-14 for D21** (one combined release). Repos:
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

_(filled by genesis-release: tags, pipeline ids, deploy notes; genesis-docs: write-back commits)_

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
