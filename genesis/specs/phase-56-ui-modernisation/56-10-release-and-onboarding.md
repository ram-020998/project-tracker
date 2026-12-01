# 56-10 — Release and onboarding

> **Status:** SPEC-DRAFTED 2026-11-25; two releases since D33. Repos: genesis, genesis-workflows, project-tracker. Parent: `specs/phase-56-ui-modernisation.md`.
> Starts after 56-09 = SHIP **and its live acceptance has passed**. **genesis-release** asks before every tag and push;
> then **genesis-docs** does the write-back.

## 1. Release (two releases, D33)

1. **genesis v0.85.0**, assuming no v0.84.x patch moves the minor; otherwise use the next minor.
   - Bump the version in the `pyproject.toml` files of the app and the three packages (one shared version, ADR-080),
     in `create_app`, and in `web/src/version.ts`.
   - There is no migration; the DB stays at v30 (F6).
   - `web/package-lock.json` must hold `react-day-picker` 10.0.2 and `@date-fns/tz`. **Check the registry hosts (D32):**
     list every `resolved` host in the lockfile and confirm CI can reach each one. 56-03 installed from npmjs.org while
     the configured Artifactory registry was down, and the lockfile already mixed both. Get a clean `npm ci` in the CI
     image before the release commit. If a host is wrong, ask the user before rewriting the lockfile.
   - Run `npm run build` and commit `web/static/` as separate steps (L-089).
   - Verify the release commit holds every changed file (L-056).
   - Do one CI run before the release commit (L-112).
   - Tag, then push on the user's go-ahead. CI must go green: packages, genesis, frontend, clean-install. If a
     follow-up tag touches no web file, force the frontend job with a real `web/**` touch (L-030).
2. **genesis-workflows v0.29.0** (56-11, D33; built at `b4990ba`): **don't push genesis-workflows master before genesis
   v0.85.0 is tagged**, because its pins already name that tag and CI would fail to resolve them. Every workflow
   declares `skills`, and each catalog workflow is already patch-bumped. Bump the library version to v0.29.0. The pins
   **and** `registry.json` `genesis_core_version` are already on `genesis.git@v0.85.0` (L-057). Give it a run in the
   `python:3.13` CI image against the genesis release candidate before the release commit (L-112), then tag and push on
   the user's go-ahead, with CI green. Release note: the `skills` key takes effect on genesis ≥ 0.85.0. Update the
   workflows from the Catalog (L-033); until then, every library skill stays protected.
3. Never read CI variables through the API (L-100).
3b. **Known CI risks at the tag (56-09):** in the `python:3.13` image, genesis shows 3 failures:
   `test_sail_cli.py::test_extract_sail_binary_for_host`, `::test_install_appian_dev_bundle_installs_both`, and the
   parser's `test_parse_returns_populated_result`. The same three failed in 55-12's image run of v0.84.0, whose real CI
   pipeline was green, and Phase 56 doesn't touch those files. If any goes red in the real pipeline at the tag, stop and
   ask the user. Don't re-tag or skip the test on your own.
4. Name every 56-09 §3 row that could not run in the release notes, README row and state (L-111). From round 2: the
   56-12 controls (the author dialog's System reason, Restore library version) were checked by component tests and the
   API, not in a real browser; and the 56-12 diff has had no CI-image run, so the step-1 run before the release commit
   must cover genesis `19d9ee5f` (L-112).

## 2. Deploy

- Never restart while a run is active.
- On the fleet, run `gsm provision --all --no-mcp --no-env --force`, then `gsm restart --all`. After the library
  release, update the workflows from the Catalog on each instance (L-033).
- Check `/openapi.json` `info.version`. Open Home, an Application page and Memory on each instance.

User checklist for the release notes:
- Home now puts applications first, 3 per row. The KPIs and a runs sparkline sit in an "At a glance" rail, and its
  range (Today / 7 Days / 30 Days / All) now changes the KPIs too. The full "Runs over time" chart has left Home.
- The Application page has grouped navigation. Old links still work.
- Memory has a new graph, sortable dated lists and Load more.
- Date and time fields use Genesis pickers. Dropdowns and confirmations are Genesis controls everywhere.
- System workflows, curated MCP servers and CLIs, the built-in `apwt`, and skills that an installed workflow uses
  can't be deleted or replaced. The API answers 409, and for a skill the message names the workflows that need it. A
  protected skill whose local copy differs from the library can be put back with **Restore library version**. Until
  you update your workflows to genesis-workflows v0.29.0, every library skill stays protected.
- Settings → CLI lists Playwright Appian (`apwt`) as a built-in CLI. The separate testing card is gone.
- HTML documents render in Run Detail and chat outputs.
- API changes for anyone scripting:
  - `system` on catalog items
  - `source` on custom agents
  - the 409 `system_item` refusals
  - the `apwt` CLI card and the reserved name
  - `preview_kind: "html"`
  - the `GET /applications` signals
  - `GET /home?days=` (KPIs and trend for a window; no `days` keeps the old response)
  - `GET /memory` `offset`/`sort`/`order`/`total`
  - `GET /system/shell-status` (new, D28)
  - `system` and `required_by` on skill items (D27)
  - `library_differs` on skill items, `POST /skills/{id}/restore-library`, and the 409 on `POST /skills {replace: true}` for a protected skill (D43, D44)

## 3. Docs write-back (genesis-docs)

- **ADRs** from `adr-drafts.md` (F9 confirmed, D24). File ADR-091 with `genesis-ctx add adr --id ADR-091 --title "System items cannot be deleted" --areas config-secrets,distribution,workflows-library,web-shell,security --rule … --status accepted --phase 56 --body-file …`. File the ADR-027 amendment the house way, as a new ADR that amends ADR-027 or an amendment section, whichever `genesis-ctx add adr --amends ADR-027` gives. Bring both drafts up to date with what was built first. File the ADR-069 amendment (D33) the same way, with `--amends ADR-069`.
- **Lessons** from the As built sections.
- **Areas:** add the new paths (`web/src/shared/ui/date-picker.tsx`, `time-picker.tsx`, `confirm-dialog.tsx`,
  `appian-mark.tsx`, `genesis/dist/system_items.py`, `features/applications/appSections.ts`, `web/src/dev/mockups/phase56/**`)
  to the right areas so `check` routes them.
- **Architecture docs** (`genesis/docs/architecture/`): the web design system (controls, tokens, the colour if it
  changed), the application page navigation, delete protection, and the API changes.
- Also update: `context/state/current.md` (versions, test counts, what works), the code map,
  `progress/phase-56-ui-modernisation.md`, `changelog.md`, README row 56 → SHIPPED, tracker §6, and **create**
  `specs/backlog/phase-56-follow-ups.md` (56-09 m1). It holds D31 (the guard gaps), D39 (the 91 opacity classes, the
  `SessionList.tsx:49` contrast, and the library's redundant sort check at `ci/validate_library.py:103-105`), D42
  (memory edge contrast, overlapping hub chips, a layout worker), and D47 (a timeout on GitLab requests, the test
  cache's `typescript/package.json` check, and the opacity-class count now 76). Run `genesis-ctx index && lint` and get it green.

## As run / As built

## As run (2026-12-01, genesis-release)

**§1 and §2 are done; §3 is genesis-docs'.** Start point: genesis `19d9ee5f` (56-12, 56-09 round 2 SHIP) and
genesis-workflows `b4990ba` (56-11 SHIP). The user confirmed each push, each tag and the deploy, one at a time. All CI
ran between 14:46 and 16:40 UTC, outside the D27 window (18:30–20:30 UTC).

### Versions

| Repo | Version | Tag | Tagged commit |
|---|---|---|---|
| genesis | 0.85.0 (the app and the three packages; `CORE_MAJOR` 1 and `KB_FORMAT_VERSION` 1 unchanged; no migration, DB v30; no new Python dependency) | `v0.85.0` (annotated) | `f94c365a` (release commit on `19d9ee5f`) |
| genesis-workflows | 0.29.0 (56-11 `b4990ba`; pins and `genesis_core_version` on v0.85.0, `genesis_core_major` 1) | `v0.29.0` (annotated) | `43c3f12` (release commit on `b4990ba`) |
| playwright-appian | not released (unchanged at 0.3.1) | — | — |

### CI pipelines

| Repo | Pipeline | Ref / sha | Result |
|---|---|---|---|
| genesis | #7633727 | `master` `f94c365a` | green, all six jobs; `genesis` 2409 passed, 72 skipped |
| genesis | #7634348 | tag `v0.85.0` (`f94c365a`) | green, all six jobs; `genesis` 2409 passed, 72 skipped |
| genesis-workflows | #7635662 | `master` `43c3f12` | green: library-validate (gate 9; pip resolved the real pins: genesis, genesis-core, genesis-appian-parser 0.85.0, genesis-workflows 0.29.0; skills self-test 7/7; LIBRARY VALIDATION PASSED, 19), skills-validate, workflow-tests (678 passed) |
| genesis-workflows | #7636157 | tag `v0.29.0` (`43c3f12`) | green, all three jobs |

The known image-only failures (§1 item 3b) did not show in GitLab CI: both `test_sail_cli` tests and the parser's
`test_parse_returns_populated_result` passed in both genesis pipelines.

### What happened, in order

1. **Lockfile hosts (D32).** `web/package-lock.json` resolves from two hosts: `artifacts.eng.appianci.net:443` (228
   entries) and `registry.npmjs.org` (565). The v0.84.0 lockfile had the same two hosts (228 + 563), and its `frontend`
   job ran `npm ci` green in #7560648. Phase 56 added two entries, `react-day-picker` 10.0.2 and `@date-fns/tz` 1.5.0,
   both on npmjs.org. No rewrite was needed, so the user was not asked for one. The clean `npm ci` in step 3 reached
   both hosts.
2. **Bump** (working tree on `19d9ee5f`): 0.85.0 in `pyproject.toml`, the three `packages/*/pyproject.toml`, the
   parser `__version__`, `create_app` (`genesis/api/app.py`) and `web/src/version.ts`; `test_version_sync` 6 passed.
   Other `0.84.0` strings are only in the architecture docs (genesis-docs, §3), the 56-02 mockup fixture and probe
   scripts, and `shell.test.tsx` (which reads `GENESIS_VERSION`). The README status now names Phase 56 and the checks
   not run in a real browser (L-111). `npm run build` ran in its own message.
3. **CI-image runs of the candidate tree** (the bumped working tree with the rebuilt bundle, staged under
   `/tmp/colima/gr-56-10/` by `stage.py`; it covers the 56-12 diff, §1 item 4; logs in `evidence/56-10/`):
   - `python:3.13` with `--init` (`run-genesis.sh`, the four package jobs): genesis ruff clean, **2407 passed, 72
     skipped, 2 failed**, the two known `test_sail_cli` image failures; genesis-core **174**; kiro-agent-sdk **302**;
     the parser failed only `test_parse_returns_populated_result` (179 bundles where 174 are expected, the known
     image-only failure).
   - `node:20` (`run-frontend.sh`, the frontend job): clean `npm ci` (747 packages), lint 0 errors / 20 warnings,
     typecheck clean, vitest **1256 passed (94 files)**, a fresh build identical to the bundle being committed. A first
     attempt was cut off at vitest when the tool call was interrupted; the full re-run above is the result.
4. **Release commit `f94c365a`:** 8 source files plus 68 `web/static` files (`git show --stat -- web/static`, 76 files
   in all). After the commit, `git status --short --untracked-files=all` was empty. A fresh `npm run build` in its own
   message left it empty too (L-056, L-089).
5. **genesis `master` pushed** (`14721760..f94c365a`, 40 commits) → **#7633727 green**. Tag `v0.85.0` created on
   `f94c365a` (`rev-list` checked in its own message), pushed → **#7634348 green**.
6. **genesis-workflows.** `pyproject.toml` 0.29.0; the pins (`genesis-core`, `kiro-agent-sdk`, dev
   `genesis-appian-parser` with `#subdirectory=packages/<name>`, dev `genesis` without) and `registry.json`
   `genesis_core_version` were already on v0.85.0 at `b4990ba` (L-057).
   - **CI-image run** (`run-lib.sh`, `python:3.13`, genesis from `git archive v0.85.0`): gate 9 passed;
     `validate_library` **19**, skills self-test 7/7; `validate_skills` **5**; pytest **678**. The library was
     installed `--no-deps`, since the container has no GitLab credentials for the `git+ssh` pins. The real pins first
     resolved in #7635662.
   - Release commit `43c3f12`; tree clean afterwards. `master` was pushed only after the genesis tag existed
     (`2017afb..43c3f12`) → **#7635662 green**. Tag `v0.29.0` on `43c3f12` (checked in its own message), pushed →
     **#7636157 green**.
7. **Deploy (§2, the user's go-ahead), 22:27–22:29 IST (16:57–16:59 UTC).**
   - **Before:** main (pid 86140) and userb (pid 6321) healthy, both on 0.84.0; `GET /api/runs?status=running` →
     `total: 0` on each, checked again just before provisioning. The release adds no Python dependency, state-dir
     asset or migration, so the install script and a stop/start were not needed (`provision` → `restart`).
   - **Backup** `/tmp/genesis-release-56-10/backup/20261201-222730/` (mode 700; `backup.py`, SQLite online backup from
     a read-only source, L-125): main `genesis.db` integrity ok, v30, 512 runs, `memory.db` ok; userb ok, v30, 158
     runs, `memory.db` ok; each `installed.lock.json`.
   - `gsm provision --all --no-mcp --no-env --force`: the 19 workflows on each instance from the checkout at `v0.29.0`
     (clean; ref `local`), at their 56-11 patch versions (e.g. story-implementation 0.2.1, erd-generation 1.2.1). This
     is the Catalog update (L-033): the same library at the same versions.
   - `gsm restart --all`: main pid **41246**, userb **41258**; `gsm status` healthy.
   - **After, on both instances** (`check.py`, output in `evidence/56-10/post-deploy-check.txt`):
     - `/openapi.json` `info.version` **0.85.0**; `db status` schema **v30**, nothing pending, `memory.db` v1;
     - `/api/catalog`: 19/19 library workflows at the v0.29.0 versions; 16 carry `system: true`;
     - `/api/skills`: `appian` and `appian-object-generation` `required_by: [story-implementation]`;
       `genesis-test-authoring` `required_by: [action-capture, setup-composer, story-verification]`; `gam` (and
       userb's `sail-mockup-generation`) declared by nobody and not protected. So the v0.29.0 declarations are read,
       and "every library skill protected" no longer applies on the fleet. `library_differs` is false everywhere
       (main's `appian-object-generation` is still `source: local`);
     - `GET /api/home?days=7` 200 (`window`, `trend`, `metrics`, …); `/api/applications` 200 (1 app each) and its detail
       200; `/api/memory` 200 (main total 67, userb 0); `/api/system/shell-status` 200;
     - SPA `/`, `/applications/<uuid>` and `/memory` 200, serving `assets/index-E4rDpSWh.js`, the bundle in the
       committed `web/static/index.html`;
     - main's log since this start: no `Traceback`, `ERROR`, `WARNING` or "database is locked" lines.
   - This is API and bundle only. **Nobody has opened Home, an Application page or Memory in a browser after the
     deploy**; the user does that.

### Release notes (the user checklist)

- **Versions:** genesis **v0.85.0** (no migration, DB v30), genesis-workflows **v0.29.0**. The `skills` key in v0.29.0
  takes effect on genesis ≥ 0.85.0; an older app ignores it (additive, ADR-019).
- Home now puts applications first, 3 per row. The KPIs and a runs sparkline sit in an "At a glance" rail, and its
  range (Today / 7 Days / 30 Days / All) now changes the KPIs too. The full "Runs over time" chart has left Home.
- The Application page has grouped navigation. Old links still work.
- Memory has a new graph, sortable dated lists and Load more.
- Date and time fields use Genesis pickers. Dropdowns and confirmations are Genesis controls everywhere.
- System workflows, curated MCP servers and CLIs, the built-in `apwt`, and skills that an installed workflow uses
  can't be deleted or replaced. The API answers 409, and for a skill the message names the workflows that need it
  (system workflows are named as such). A protected skill whose local copy differs from the library can be put back
  with **Restore library version**. Until you update your workflows to genesis-workflows v0.29.0 (Catalog), every
  library skill stays protected.
- Settings → CLI lists Playwright Appian (`apwt`) as a built-in CLI. The separate testing card is gone.
- HTML documents render in Run Detail and chat outputs.
- **API changes** for anyone scripting:
  - `system` on catalog items
  - `source` on custom agents
  - the 409 `system_item` refusals
  - the `apwt` CLI card and the reserved name
  - `preview_kind: "html"`
  - the `GET /applications` signals
  - `GET /home?days=` (KPIs and trend for a window; no `days` keeps the old response)
  - `GET /memory` `offset`/`sort`/`order`/`total`
  - `GET /system/shell-status` (new, D28)
  - `system` and `required_by` on skill items (D27)
  - `library_differs` on skill items, `POST /skills/{id}/restore-library`, and the 409 on `POST /skills {replace: true}`
    for a protected skill (D43, D44)
- **Not run (L-111):**
  - The 56-12 controls (the skill author dialog's System reason and Restore library version) were checked by component
    tests and the API, not in a real browser.
  - Nobody opened Home, an Application page or Memory in a browser on the deployed fleet (API and bundle checks only,
    step 7).
  - The genesis-workflows CI-image run installed the library `--no-deps`; the real pins were first resolved in
    #7635662 (green).
  - The 56-09 §3 rows A1–A14 all ran and passed (A1–A13 by the user on 2026-11-28; A8's skill rows and A14 re-run in
    round 2), on a store copy with the release candidate, not on the released fleet.
  - Phase 51 (51-12), 53 (53-11 §5), 54 (54-10 not-run rows) and 55 (55-11 §3, A1–A14) acceptance stays open as before.

### Deferred / follow-ups

- **For the user:**
  - Open Home, an Application page and Memory on main (:8760) and userb (:8761).
  - Delete `/tmp/genesis-release-56-10/` (the database backups) once happy with v0.85.0, then `/tmp/colima/gr-56-10/`
    (image staging).
  - The older `/tmp/genesis-release-55-12/` and `/tmp/genesis-release-54-11/` backups are still there.
- **For genesis-docs (§3):**
  - The architecture docs still say v0.84.0 (`docs/architecture/**`, including `modules/api.md`'s `create_app`
    literal and `workflow-library.md`'s pins line).
  - State and test counts at this release: genesis CI 2409 passed + 72 skipped; web vitest 1256 (94 files); core 174 ·
    sdk 302; genesis-workflows pytest 678, `validate_library` 19, `validate_skills` 5.
  - 56-09's lesson candidate: record the colima image's three image-only failures (`test_sail_cli` ×2, the parser bundle
    count) as a known baseline. They passed again in GitLab CI here.
  - The 56-12 follow-ups (m4 GitLab timeout, the opacity-class count 76, the `typescript/package.json` cache check) are
    already listed in §3.

### Evidence

`evidence/56-10/`:
- `stage.py`;
- `run-genesis.sh` + `genesis-run.txt`;
- `run-frontend.sh` + `frontend-run.txt`;
- `run-lib.sh` + `lib-run.txt`;
- `backup.py`;
- `check.py` + `post-deploy-check.txt`.

_(genesis-docs fills in As built for §3.)_

## Context manifest

```toml
areas    = ["release-ci", "distribution", "web-shell"]
adrs     = ["ADR-019", "ADR-046", "ADR-080"]
lessons  = ["L-030", "L-033", "L-056", "L-057", "L-089", "L-100", "L-111", "L-112"]
docs     = ["tracker:specs/phase-56-ui-modernisation.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
upstream = ["56-09"]
```
