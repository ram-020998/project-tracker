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

_(genesis-release / genesis-docs fill in.)_

## Context manifest

```toml
areas    = ["release-ci", "distribution", "web-shell"]
adrs     = ["ADR-019", "ADR-046", "ADR-080"]
lessons  = ["L-030", "L-033", "L-056", "L-057", "L-089", "L-100", "L-111", "L-112"]
docs     = ["tracker:specs/phase-56-ui-modernisation.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
upstream = ["56-09"]
```
