# Review 58-09 — the combined Phase 57 + Phase 58 candidate, base 369ed680 (genesis-review, 2026-12-15/16)

**Reviewed:** genesis `54b187fc` (master, clean, 153 ahead of origin), genesis-workflows `990d33a` (clean),
playwright-appian `554ac7b` (clean). Phase diff `369ed680..54b187fc`: 335 files outside `web/static`, +20 700 / −6 739;
the backend part is 24 files (+2 578 / −305, of which 2 340 lines are probes).

What this change does: Phase 58 replaces the sidebar and top bar with a 72 px rail and a 248 px context panel, adds
seven colour themes with Light/Dark/System, rebuilds Home (hero, composer, "needs you", pins), turns the application
page and Settings into section trees, and moves every page onto one set of page parts guarded by a test (ADR-097
draft). The backend gains read-only reads: `GET /needs-you`, `GET /runs/counts`, `sync_running` / `quality` on the
applications list, feature stage progress, board `attention`, and the preflight Kiro links now open `/settings/kiro`.

**Round 4 (2026-12-16, the 58-12 fixes `54b187fc..f0b3ba16`): SHIP** — B1, M1, M2 and m1–m4 fixed and re-checked
live (A3, A5, A9 passed); see §9. A15 rows 2–7 (Phase 57 part 7) and n5 are still open.

**Round 1 verdict: NEEDS_CHANGES.** One blocker (B1: the corner bell covers Chat's Send button), two majors (M1 dark-mode
contrast of secondary text on active rows, M2 the Runs status × workflow filter is lost). The CI-image runs are complete
(round 2, VPN up; two playwright-appian load timeouts that pass alone, n5). Many live rows need the user, and Phase 57
part 7 (A15) has not run yet. Details below; the fixes for 58-12 are in "Fixes".

---

## 1. Checklist (`genesis-ctx check --since 369ed680 --repo genesis`, 430 files)

Evidence key: *BE* = the backend diff (`genesis/api/{app,applications,features,needs_you,run_routes}.py`,
`genesis/kb/{_object_reads_mixin,app_signals,boards,features,store}.py`, `genesis/runs/{manager,store}.py`,
`genesis/services/{needs_you,application_sync}.py`, `genesis/runtime/preflight.py`,
`genesis/testexec/regression_service.py`); every new or changed route is a GET except none (no write route was
added or changed). *WEB* = `web/src/**`. No DB migration (DB v33 from Phase 57), no package or workflow change.

### ADRs
- [N/A] ADR-001, 002, 004, 005, 009, 010, 011, 012, 018, 020, 022, 024, 025 — engine, ACP, MCP injection, reliability
  trio, state/blackboard, worker, async engine and fork are untouched: *BE* adds reads only; `git diff --stat
  369ed680..HEAD -- genesis packages` lists no file under `packages/`, no worker or engine module; in `runs/` only
  `store.py` (three read methods) and `manager.py` (`pending_gate_occurrence`, a read) changed.
- [OK] ADR-003, 008, 013, 023 — still one local FastAPI app embedding the engine and serving the SPA; no new process.
- [OK] ADR-007 — roles untouched (Catalog keeps its role filter; nothing-lost table, §5).
- [N/A] ADR-019, 080 — no package or version change (all 0.85.0 in both runs, `ci-image-genesis.txt`).
- [N/A] ADR-021, 033, 062, 068, 082, 084, 089 — no gate, approval, mutation or lane path changed; `needs_you.py:118-132`
  only *reads* gate occurrences through `RunManager.pending_gate_occurrence`.
- [OK] ADR-026 — no new bind or listener; the new routes are loopback `/api` GETs.
- [OK] ADR-027 / ADR-055 — no new web dependency (`git diff 369ed680..HEAD -- web/package.json`: one line removed,
  `@radix-ui/react-slot`, 58-03 m4); tokens evolve `styles/tokens.css` + `styles/themes.ts`.
- [OK] ADR-028 — `api/needs_you.py:11` and `api/run_routes.py` register under the `/api` router; the only new `fetch`
  / `"/api` strings in *WEB* are MSW handlers in tests.
- [N/A] ADR-029, 031, 032, 034, 045, 083, 086 — trust, chat posture, credits and Kiro launch unchanged; the Home
  composer only opens a Chat session with a first message (58-05, D14), no chat backend change.
- [N/A] ADR-030, 036, 037, 041, 048, 052, 054 — persistence and KB shapes unchanged (reads only).
- [OK] ADR-035, 043 — Chat keeps its image attachments (the composer's hidden file input, `HomeComposer.tsx:108`).
- [N/A] ADR-038, 039, 040, 042, 044, 046, 047, 050, 051, 053, 056–060, 063–067, 069–076, 078, 079, 081, 085, 087,
  088, 090, 092, 094 — not touched by the diff (no write, lifecycle, stage, collaboration, wiki, test-design, report
  origin, schedule-model, memory-brief, snapshot or skill-declaration code changed); their pages were restyled only,
  and the nothing-lost check (§5) found every action still reachable except M2.
- [VIOLATION, see M2] ADR-049 (with its 58 amendment draft) — the rail, panel and trees are as drafted, and every old
  URL resolves (§5); but D10 "every current filter stays" is broken for the Runs status × workflow combination.
- [OK] ADR-061 — boards come only from "+" (D26; `panels.tsx:67`).
- [OK] ADR-071 — one story page; `StoryRedirect` routes kept (`router.tsx:94,130`).
- [OK] ADR-077 — no agent-system change.
- [OK] ADR-091 — system items untouched.
- [OK] ADR-093 — no native `<select>`, date/time input or browser dialog outside `shared/ui` and `/dev`: the ESLint
  guard is green (`npm run lint`: 0 errors) and the D31 gaps were searched by hand: no `type={CONST}` producing a date
  type (the two `type={…}` hits are `"number" | "text"`, `LaunchFields.tsx:46`, `LaunchDialog.tsx:85`), no
  `createElement("select")`, no `confirm(`/`alert(`/`prompt(`. Native checkboxes, radios, a range and file inputs
  remain (30 sites); ADR-093 does not cover them and there is no shared `Checkbox` (backlog).
- [OK] ADR-097 (draft) — the guard's allow-list is empty (`web/src/test/page-guard/allow-list.ts:22-37`), the test
  "58-08: the allow-list is EMPTY" passes, positive and negative corpora exist for every rule
  (`page-guard.test.ts:20-200`). The known gaps (`scan.ts:20-24`) were searched by hand: `createElement(` only builds
  `a` and `style` elements (`BreakdownCardActions.tsx:48`, `TestDesignCardActions.tsx:16`, `TestsTab.tsx:65`,
  `frame-theme.ts:31`, the last writing `var()` token values); no `"#" +` colour (the three `` `#${…}` `` hits are a
  pack id, a CSS id selector and a sync id); no palette class built by concatenation; the one `style={ident}`
  (`StoryCard.tsx:170`) is a dnd transform; no named colour in a style object; `shared/ui/**` has no hex, `rgb(`,
  `hsl(` or palette class either. The rendered pages still fail AA in places (M1, m1–m3).

### Lessons
- [OK] L-011 / L-122 — the new shapes have fixtures and contract tests (`web/src/test/fixtures/**`, 58-02); vitest green.
- [OK] L-039 / L-109 — list and single-get carry the same fields from one reader:
  `tests/test_phase58_api.py::test_sync_running_and_quality_on_the_list_and_the_single_get`,
  `::test_each_count_equals_the_runs_filter_total`, `::test_board_attention_counts_the_cards_the_detail_flags` pass
  in the full run. The theme list has two homes (`styles/themes.ts`, the `index.html` pre-paint script) proven equal by
  `theme.test.ts` "the index.html pre-paint script agrees with the store".
- [OK] L-015 — `elkjs` is not in the main chunk (`grep -c elkjs web/static/assets/index-*.js` = 0); the Flow map is its
  own lazy chunk (`FlowMapPage-*.js`).
- [OK] L-030, L-056, L-089 — `npx vite build --outDir /tmp/58-09-static` then `diff -rq` against `web/static`: identical;
  `git status --short --untracked-files=all` empty; `git show --stat 54b187fc -- web/static`: 86 files, and the commit
  holds nothing outside `web/static` (0 other files). Each step ran in its own message.
- [OK] L-069 — no `Button asChild` added (the one diff hit is a guard-test string).
- [VIOLATION, see M1] L-090 / L-123 — the probes ran at four widths and both themes, but a contrast pair the probes
  never measured (secondary text on an active row in dark) fails on the rendered pages. No new opacity-on-token class in
  *WEB* source (the diff hits are tests and comments); old ones remain (backlog).
- [OK] L-088 — the ADR-097 guard has bypass and positive corpora per rule (above).
- [VIOLATION, see M2] L-094 — "every view, filter and action stays" reached each filter alone, not their combination.
- [OK] L-096 — `test_run_counts_is_not_shadowed_by_the_run_id_route` passes.
- [OK] L-110, L-111, L-112 — reported as run below; what did not run is named (§3, §7).
- [OK] L-125 — the store copy was made with `sqlite3 .backup` (`evidence/58-09/logs/make-copy.log`).
- [OK] L-129 — no memory text, document title or e-mail is in the committed evidence (redacted; no screenshot is
  committed).
- [N/A] L-001–L-010, L-012–L-014, L-016–L-029, L-031–L-035, L-037, L-040–L-055, L-057–L-068, L-070–L-087, L-091–L-093,
  L-095, L-097–L-108, L-113–L-121, L-124, L-126–L-128, L-130–L-133 — no code in their areas changed (engine, ACP, SDK,
  KB sync, parser, Hub, migrations, workers, releases, Kiro launch, memory, report origin, locks); the reads in *BE*
  take no lock and write nothing (L-091/L-097/L-108 do not apply to a read). L-124 does not apply: `needs_you` derives
  from durable rows each call.

### Gates (§2)
All listed gates ran; results in §2.

---

## 2. Gates and counts (on clean trees, one step per message)

| Gate | Where | Result |
|---|---|---|
| `ruff check genesis` | macOS | All checks passed |
| genesis `pytest -q -p no:warnings` | macOS, 22 m 39 s | **2984 passed, 5 skipped** (the three opt-in real-copy tests) |
| genesis-core / kiro-agent-sdk / parser (ruff + pytest) | macOS | **174** / **302** / all passed + 1 skipped |
| web `npm run lint` | macOS | 0 errors, 20 warnings |
| web `npm run typecheck` | macOS | clean |
| web `npm test` | macOS | **135 files, 1952 tests passed** |
| web build (out of tree) vs `web/static` | macOS | identical; tree clean; bundle commit `54b187fc` = 86 `web/static` files only |
| genesis-workflows `validate_library` / `validate_skills` / `pytest` | macOS | **19** / **5** / **762 passed** (incl. both P3-F1 tests) |
| playwright-appian `lint` / `typecheck` / `npm test` | macOS | clean / clean / **105 files, 1537 tests passed** |

## 3. CI-image runs (L-112: the first run of either phase's local work outside macOS)

No branch was pushed. The trees were staged under `/tmp/colima/gr-58-09/` (56-10's `stage.py`) and run with
`docker run --init`; scripts and logs are in `evidence/58-09/`.

| Suite | Image | Result |
|---|---|---|
| genesis app (ruff + pytest) | `python:3.13` | ruff clean; **2850 passed, 137 skipped, 2 failed**: the two known image-only `test_sail_cli` failures (`test_extract_sail_binary_for_host`, `test_install_appian_dev_bundle_installs_both`, the 56-10 baseline). The 137 skips are node/npm/git/Chromium/uv-dependent tests (no node in the image) plus the opt-in tests. 2850 + 137 + 2 = 2989 = the macOS total |
| genesis-core / kiro-agent-sdk | `python:3.13` | **174** / **302** passed |
| parser | `python:3.13` | the known image-only `test_parse_returns_populated_result` failure (baseline) |
| genesis-workflows (gate 9, validate_library, validate_skills, pytest) | `python:3.13`, against the staged genesis candidate, library `--no-deps` | gate 9 passed; **19**; **5**; **761 passed, 1 skipped**: the skip is `test_p3_f1_the_replay_spec_is_valid_typescript` ("no node/node_modules here: test_p3_f1_the_replay_spec_brackets_balance is the check that ran"). The parse test **passed on macOS** (node 20) |
| genesis frontend (`npm ci`, lint, typecheck, vitest, build, stale guard) | `node:20` | Round 1 (2026-12-16 morning): `npm ci` failed with `ENOTFOUND artifacts.eng.appianci.net` (228 lockfile entries resolve to the internal Artifactory; VPN down). **Rerun with the VPN up (06:26–06:38Z): clean `npm ci`; lint 0 errors / 20 warnings; typecheck clean; vitest 135 files, 1952 passed; build ok; the fresh build is identical to the committed bundle** (and the staged bundle is identical to the repo's `web/static`) |
| playwright-appian (lint, unit under xvfb with `--minWorkers=1 --maxWorkers=4`, build tests, pack, install-smoke) | `mcr.microsoft.com/playwright:v1.59.1-jammy` (node 24.14.1, the Artifactory registry) | **Run 06:41–06:48Z:** `npm ci` ok; lint + Prettier + typecheck clean; unit **1535 passed, 2 failed** — both "Test timed out in 5000ms": `tests/cli/agent-observe.test.ts` "errors: validation shown, then failed calls and console errors once each" and `tests/cli/record-route.test.ts` "usage errors exit 2: the three route options go together…"; build tests 48 passed; `npm pack --dry-run` ok (1033 files); install-smoke PASS (ESM and CommonJS). The two files alone in the same image: **32/32 passed three times out of three**. They are load timeouts on colima's 3 CPUs (57-13 §1.1 already saw 5 s CLI tests time out under load), see n5 |

The CI-image run is now complete for every job. The only failures are the known image-only baseline (genesis ×2,
parser ×1) and the two playwright-appian load timeouts that pass alone (n5).

---

## 4. Findings

### Blocker
- **B1 The corner bell covers Chat's Send button at every width** (`web/src/features/notifications/NotificationBell.tsx`
  placement, `web/src/features/chat/Composer.tsx:333` area; the Chat thread is `Page layout="bleed"` since 58-11).
  - What: the bell is fixed at the bottom right (40 × 44 px at `right-5 bottom-5`); Chat's composer reaches the bottom
    right corner, and its Send button sits at the same spot.
  - Case: on `/chat/<id>` at 1024, 1280, 1440 and 1920 px the bell overlaps Send by 40 × 20 px of its 40 × 32.
    `document.elementFromPoint` at Send's centre and at its lower edge returns the Notifications button
    (`evidence/58-09/logs/live-bell.log`; a click there opens the popover, not a send). Only the top 8 px of Send
    still send. Enter still sends. A3's "never covers a page's last control" fails.
  - Fix: the Chat page reserves the corner, using the existing mechanism: call `useBottomBar(true)` from the Chat
    thread (`shared/layout/bottom-bar.ts`) so the bell moves up as it does for the RecordingBar, or give the composer
    footer `pr-16`. Keep one rule for "a page whose bottom edge holds controls".
  - Regression test: a vitest that the Chat thread registers the bottom bar (the bell's lifted class is on); and add
    the live-bell check (`evidence/58-09/scripts/live-bell.mjs`: no control's box meets the bell's box, after
    scrolling every scroller to its end) to `scripts/probes/phase58-04-shell.mjs` for every routed page.
  - If skipped: every mouse user clicking Send opens Notifications instead.

### Majors
- **M1 Secondary text on an active row fails AA in every dark theme** (`web/src/shared/layout/panels.tsx:73` (Boards
  total), the Runs count spans in `RunsPanelBody` (`panels.tsx`, the `text-fg-subtle` trailing counts),
  `web/src/features/settings/components/manager/ResourceManager.tsx:110` (the MCP and CLI list's second line)).
  - What: these pass `text-fg-subtle` regardless of `active`; on the active row's `bg-primary-subtle` in dark mode
    `--fg-subtle` (#7c869b) measures 3.70–3.82:1. `Row` already switches its own `meta` line to `text-primary` when
    active (`panel-parts.tsx:56`), but not the caller-supplied `trailing`.
  - Case (axe on the rendered pages, 1280 px, `evidence/58-09/logs/live-contrast-14.txt`): all seven themes × dark,
    e.g. Indigo dark "531" on the active "All runs" row 3.81:1, the active board's total 3.81:1, the selected MCP
    server's "Dev MCP (lcp-mcp-server) as a …" 3.81:1, Ocean dark 3.70:1. Light passes everywhere. A5 (and D20 (10))
    fails. The 58-03 pairs never measured `fg-subtle` on `primary-subtle`.
  - Fix: one rule in `Row` — when `active`, its trailing slot reads `text-primary` (or `text-fg-muted`), and callers
    stop hard-coding `text-fg-subtle`; `ResourceManager` uses `text-fg-muted` for `note` on the active row.
  - Regression test: add "fg-subtle / fg-muted on primary-subtle" pairs to `themes.test.ts` (dark ≥ 4.5) and a class
    test on an active `Row` with `trailing`; re-run `live-contrast.mjs`.
- **M2 The Runs status × workflow filter combination is lost** (`web/src/shared/layout/panels.tsx:117-120,150`).
  - What: before Phase 58 the page's status `SegmentedControl` and workflow `Select` set `?status=` and `?workflow=`
    together (`369ed680:web/src/features/runs/RunsPage.tsx:41,87,89`). Now each View link is `/runs?status=<s>` and
    each workflow row `/runs?workflow=<id>`, each dropping the other, and no View is active while a workflow is set.
  - Case: to see the failed runs of `sync-documents`, open `/runs?workflow=sync-documents` and click Failed: the URL
    becomes `/runs?status=failed` and the table shows every workflow's 138 failed runs. Only a hand-typed URL combines
    them (the page still reads both, `RunsPage.tsx:30-31`). D10 ("every view, filter and action today's page has is
    kept") and L-094.
  - Fix: build each link from the current params, keeping the other key (a View sets/clears `status` only, a workflow
    row sets `workflow` and a second click clears it); mark both active. The View counts stay unscoped (they are
    `GET /runs/counts`), so show them only when no workflow is set, or say "all workflows" (a user decision; flag it in
    58-12).
  - Regression test: `panels.test.tsx` — with `?workflow=w1` the Failed link is `/runs?workflow=w1&status=failed` and
    both rows are current; `runs.test.tsx` — that URL sends both filters.

### Minors
- **m1 The hero constellation's app tiles wash out in dark** (`web/src/features/applications/HomeHero.tsx:73-76`).
  The dark tile tokens (18 % hue fill, light text) are drawn on the orbit's white chip: 1.95:1 in all seven dark
  themes (axe, `live-contrast-14.txt`). The orbit is `aria-hidden` decoration, so WCAG 1.4.3 does not strictly apply,
  but it looks wrong against the mockup. Fix: render the orbit's `AppTile`s with the light tile tokens (a light
  `ThemeScope`) or drop the white chip in dark. Test: extend the 58-05 probe's hero check to the orbit tiles.
- **m2 Appian light: the board header's tile initials 4.47:1** (tile hue 7 on `/workbench/<app>`). Adjust tile 7's
  light foreground; add the board header to `live-contrast.mjs`'s pages.
- **m3 Catalog's prerequisite chips 4.27:1 in light, every theme** (`web/src/features/catalog/components/PrereqBadges.tsx:44`:
  `text-success` on `bg-success-subtle`; `border-success/30` / `border-warning/30` generate no CSS, L-123). Pre-existing
  since Phase 7, but on a 58-07 page: use the 58-03 `text-success-on-subtle` / `text-warning-on-subtle` tokens and a
  `*-subtle` border. Test: a class test plus the probe.
- **m4 "Settings" links open Appearance** (`WorkflowsTab.tsx:79`, `skills/SkillsTab.tsx:72`: "Set your GitLab token in
  Settings" → `/settings`; `LaunchForm.tsx:91` "Configure in Settings" → `/settings`). `/settings` now opens
  Appearance (D13). Point them at `/settings/gitlab` and `/settings/mcp` (as D27 did for the preflight links). These
  and `GitlabSection.tsx:37` are also axe `link-in-text-block` (colour only): add `underline`. Test: a link-target test
  per call site.
- **m5 Stale probes** (spec §1.4): `scripts/probes/phase56-home-nav.mjs:142` reads `nav[aria-label=Primary]` (now
  "Sections", `Rail.tsx:150`), `phase56-memory.mjs:264` reads `table[aria-label=Memories]` (now a `ul`,
  `MemoryList.tsx:221`), `phase56-tints.mjs:27-29` lists Sidebar classes that no longer exist. Delete the three (the
  58-0x probes cover the pages). `phase58-04-shell.mjs:245` opening `/settings/general` is fine: it measures a Settings
  page with a panel, which Appearance is.
- **m6 `GET /system/shell-status` still builds `update`, which nothing reads** (`genesis/api/system.py:98-105,139-143`;
  `web/src/types/system.ts:38`; the fixtures). Both comments still name the deleted `UpdateBanner`. Drop the field
  (and the type key and fixture key), so it is not wired back in against the one `UpdateCheck` query (58-08 n2).
- **m7 Untrack → Cancel drops focus to `<body>`** (`AppPanel.tsx:146,161-168`; 58-11 r2-n2). Move the "open the
  confirm after the menu's close step" deferral from `SessionList` into `RowMenu` and use it in `AppPanel`. Test: the
  `chat-panel.test` focus test's twin for AppPanel.
- **m8 Chat and Run Detail have no `h1`** (`ChatPage.tsx:64`, `RunDetailPage.tsx:192-200`; both `Page layout="bleed"`
  without `PageHeader`). Pre-existing (369ed680 had none either), but ADR-097 says every page builds from the page
  header. Make the run's title row an `h1` (PageHeading) and give Chat a visually hidden one. Test: one h1 per routed
  page in the live probe.
- **m9 ADR-049 amendment draft says "genesis v0.87.0"** (`adr-drafts.md:12`); D21 made it v0.86.0. For genesis-docs at 58-10.

### Nits
- n1 `ConfirmDialog` records its opener during render (`confirm-dialog.tsx:39-45`; 58-11 r2-n1): move it to `onOpenAutoFocus`.
- n2 `MenuButton.focusAfterPick: () => void` vs `RowMenu.focusAfterPick: () => HTMLElement | null` (`row-menu.tsx:62,103`; r2-n3).
- n3 axe `scrollable-region-focusable`: the MCP/CLI config `<pre>` (`McpDetail.tsx:200`, `CliDetail.tsx:86`) and the
  spreadsheet preview's `max-h-[70vh]` box: add `tabIndex={0}`.
- n4 A document page renders the document's own headings as `h1`s (up to 14 on `/documents/5`). Pre-existing; demote
  rendered document headings or put them in an `article` with its own outline.
- n5 (Phase 57, playwright-appian) two CLI tests rely on vitest's default 5 s timeout and timed out under load in the
  Playwright image (they pass alone, 3/3). GitLab's `unit` job runs with the same `--maxWorkers=4`; give the two tests
  an explicit timeout (as the 57-04 detached-route tests have) before the v0.4.0 tag, or expect a flaky pipeline.

### Backlog candidates (spec §1.4 and this review)
- `BoardColumn.tsx:20` `bg-surface-2/60` generates no CSS (L-123; a visible change to fix).
- The Documents page description wraps one word onto a second line at `max-w-2xl` (shared `PageHeader`).
- No shared `Checkbox`/`Radio`: 30 native checkbox/radio/range sites remain (ADR-093 does not cover them).
- Phase 57: the route strip's "Start" chip `text-primary` on `bg-primary-subtle` measures 4.16:1 (Ocean light) and
  4.35:1 (Indigo dark) on the execution page (`testing/flow/RouteStrip.tsx:34`, also `FlowCanvas.tsx:153`,
  `CaptureGraph.tsx:86`); with 57-20 deviation 17 (app-wide badge contrast), a Phase 57 backlog item.
- `tests/test_config.py::test_server_readiness_probe` (docker keychain prompt) did not hang this time; still unstubbed.

### Observation (not a code finding)
- **userb serves the Phase 58 bundle against its 2026-12-01 backend.** The fleet runs the dev checkout: userb (pid
  41258, started Dec 1) reads the new `web/static` from disk, but its Python predates 58-02, so `GET /api/needs-you`
  answers 404 there (main, restarted 2026-12-15 09:44, answers 200). Until userb restarts, its Home, rail badges and
  Runs panel call routes it does not have. I did not restart anything.

---

## 5. Hardening (spec §1.4)

| Item | Result |
|---|---|
| ADR-097 guard allow-list empty; gaps searched | OK (§1, ADR-097) |
| Contrast on real pages, every theme × mode | **Fails in dark** (M1; m1–m3). Details in A5 |
| ADR-093 native controls and D31 gaps | OK (§1) |
| Tokens only (no hex / rgb / hsl / palette class in `features/**`, the shell, `shared/ui`) | OK: the guard is green and the by-hand search found none |
| Every old URL resolves (D13) | OK. `router.tsx` paths are identical before and after (`diff` of the `path:` lists: none). Live on :8792: `/settings`, `/settings/general` → Appearance; `/settings/mcp/appian-dev`, `/settings/cli/apwt` → their pages; `?tab=testing` → Library; `?tab=testing&view=library|regression|executions|setup` → that section; `/applications/<uuid>` → Overview; `/applications/<uuid>/wiki` → Object Wiki; `/workbench` → the first board. Unit tests: `settings-tree.test.tsx` "the resolver …", `appSections.test.tsx` FORMS |
| Backend-built links open the right page | OK. Every link the backend writes maps to a route (`runtime/notifications.py:174`, `runtime/scheduler.py:345,417,534,539`, `services/feature_activity.py:117,132,152`, `services/needs_you.py:132,147,159,175`, `api/search.py:44,64,74`, `runtime/preflight.py:27,112,126,128,136,148`). Live: the notification link and nine search hits opened their pages (`live-pages-1280.log`); `GET /needs-you` was empty on the copy, so its links were not opened live (unit-tested in 58-02) |
| Nothing lost (D10, D12) | **One loss: M2.** Every other item in the 58-05..58-08 and 58-11 As builts is reachable (a sub-agent traced each to a mounted component and its test; I re-checked the Runs case myself). Accepted drops: D5, D9, D12, D25, D27 |
| Contract parity (L-011, L-039, L-109) | OK (§1, L-039) |
| Secrets never render | OK. Settings shows "•••• (set)" + Replace only (`SecretField.tsx:22-36`), the Environments password fields always start empty (`EnvironmentsSection.tsx:101,122-123,291-292`). Live: every page's HTML scanned for the 10 secret values of 8+ characters in the copy's `secrets.json` (values never printed): no hit at 1024, 1280 or 1920. The only hit, `jira/JIRA_EMAIL`, is the user's e-mail, which the avatar's tooltip shows by design (D16), so e-mail keys are excluded |
| Stale probes | m5 |
| Open 58-08 item (`ShellStatus.update`) | still open: m6 |
| Open 58-11 nits | r2-n1 → n1, r2-n2 → m7, r2-n3 → n2; all still open |

---

## 6. Live acceptance (A1–A17)

**Set-up.** A separate server, `genesis serve` on **:8792** (reports :8892), genesis `54b187fc` from the dev venv
(`evidence/58-09/scripts/start-serve.sh`, pid 11293), over `/tmp/58-09/store` (mode 700): `sqlite3 .backup` of
`~/.genesis-57-12e`'s `genesis.db` (v33, integrity ok, `foreign_key_check` empty) and `memory.db`, rsync of the rest
without `run/`; 531 runs (370 done, 138 failed, 23 cancelled), 0 schedules enabled, 1 application (AS GSS Full
Application, 5 features), a copy of the secrets; collaboration master gate unset. The fleet was not touched (main :8760
pid 39269, userb :8761 pid 41258; :8790 not used). Probes are Chromium (playwright-appian's Playwright) unless named.
Screenshots stay in `/tmp/genesis-review/58-09/` (not committed: they show document titles and the e-mail).

| # | Result | Evidence |
|---|---|---|
| A1 Shell | **Passed (user, 2026-12-16: "I have verified all rows and everything is working fine")** for the look against the mockup. Automated parts pass: rail 72 px, panel 248 px inline from 1100 px and overlay below, every rail label on one line, ⌘\ hides the panel and a reload keeps it hidden, the env dot reads "connected" (evening) and "unreachable" (morning, VPN down) on the live copy | 58-04 probe "no problems" (`probe-p04-tail.txt`); `live-keys.log` |
| A2 Search | **Passed** (Chromium): the rail item, ⌘K and "/" open it; "/" in the Home composer types a slash and opens nothing; Escape closes; "Evaluation" in the palette returns Features (2) and Documents (5); `GET /search?q=AS GSS` returns the application and its link opens Overview. The Pages and Actions groups by eye: passed (user, 2026-12-16). Safari/Firefox under A16 | `live-keys.log` |
| A3 Corner bell | **Failed** (B1: covers Chat's Send; measured, so the user's "fine" does not clear it). Keyboard: Enter opens the popover (All/Unread, Earlier, Mark all read, Clear read, the item), Escape returns focus to the bell. Mark read / remove / Clear read on real items and the update card: passed (user) | `live-bell.log`, `live-keys.log` |
| A4 Themes | **Passed (user, 2026-12-16: "I have verified all rows and everything is working fine")**: System with the OS setting changed live, no flash on reload. Automated: the pre-paint script and the store agree for every stored value (`theme.test.ts`); 58-08 probe re-themes the whole app for all 14 picks | `probe-p08-tail.txt` |
| A5 Contrast | **Failed** in dark (M1), minor misses m1–m3. The 14 rows below |  `live-contrast-14.txt`, `probe-p03/p04/p05-tail.txt` |
| A6 Home | **Passed (user, 2026-12-16: "I have verified all rows and everything is working fine")** for the composer → Chat send, the first-run store and the rest by eye; the drawer with a real gate and a real failed run was also seen by the probe (A7). Automated: the 58-05 probe at 4 widths × 2 modes × 2 themes, 2 cards per row below 1280 and 3 from 1280, hero text ≥ 4.5 in all 14 (worst 4.73 Ocean light); live Home renders with one app: "Needs attention 1" (regression pack blocked), four chips with the app named | `probe-p05-tail.txt`, `live-pages-1280.log` |
| A7 Needs you rules | **Passed, except one sub-row not run.** On the copy (2026-12-16, runs launched with your yes): (1) a failed run is listed: `sync-application` for a non-existent app (`r-3a2967cab2fa`, failed fast with "No connected environment URL", no Appian call) → `failed_run`; (2) **a newer run of the same workflow + app clears it**: `r-fcc427f14a49` (same inputs; Relaunch is refused for this workflow, "Use Run now on the Schedules page") → only the new one listed; (3) **a run older than 7 days is not listed**: the copy's 138 failed runs (newest 2026-11-23) give 0 items; (4) a real gate is listed: `erd-generation` dry run `r-af1ba3b46ef7` at its Approval gate → `gate` item "ERD Generation · Approval", the rail's Runs badge "Runs, 2 need you", Home's strip "1 gate waiting · 1 failure" and the drawer with both; (5) **answering a gate removes it: passed** — the user approved the ERD gate in the browser; the run finished `done` and `GET /needs-you` dropped the gate (2 failures left, 0 gates); (6) "a failed sync and its run are listed once": **Not run** — the two failed syncs of the tracked app (`r-af4dcd196e8a`, `r-f76d0e9f7ca5`) failed before writing a `kb_syncs` row, so they show as `failed_run` only and the dedupe had nothing to fold (unit-tested in 58-02) | `live-needs-you-before.log`; API reads in this section |
| A8 App workspace | **Partly passed.** A real sync on the copy (`r-f76d0e9f7ca5`): while it ran, Overview's banner read "… A sync is running now. View sync run" and the tree's Syncs row had its live "Syncing" dot; after the run ended the Syncs page cleared in **1.0 s** and Overview in **8.0 s** (≤ 15 s). The switcher label kept "Regression pack blocked", which outranks "Syncing…" in D22's order, so Home's card read the same; by design. Business Map capability box, the Regression "Failing" box on a real pack run, ⌘\ by eye, both themes on every section: passed (user, 2026-12-16). Every section and drill-down page opens with one h1 and the right tree node current (`live-pages-*.log`); the Flow map opens with the panel hidden; the 58-06 probe is clean | `live-sync-end-2.log`, `probe-p06-tail.txt` |
| A9 Section pages | **Failed on M2** (Runs filters). Panel counts equal `GET /runs/counts` and the table totals on the copy (Failed 138, Done 370, All 531); 58-07/58-11 probes clean. The running-run and the "Next up" UTC vs local items: passed (user, 2026-12-16); M2 is measured, so it stands | `live-pages-1280.log`, `probe-p07-tail.txt`, `probe-p11-tail.txt` |
| A10 Settings | **Passed (user, 2026-12-16: "I have verified all rows and everything is working fine")** for the update on a test install, the Dev MCP mismatch, Kiro sign-in/out, Hub on/off, Reclaim space, Safari focus and the 14 Appearance pages by eye. Automated: every tree page and old form opens its page live | `live-pages-1280.log` |
| A11 Width probe | **Passed** for layout (mock probes 58-04..58-11 at 1024/1280/1440/1920 × light/dark × Indigo/Ember; live pages at 1280 Indigo light, 1024 Ember dark, 1920 Ocean light: no page scrolls sideways, overlay below 1100 px with focus back on the rail item). Its contrast part fails (A5) | `live-pages-*.log`, `live-keys.log` |
| A12 Reduced motion | **Passed (user, 2026-12-16: "I have verified all rows and everything is working fine")** with the OS setting. Emulated `prefers-reduced-motion: reduce`: no running animation after 2.8 s on Home, Runs, Schedules, the bell ring at 1e-6 s; without it drift, orbit spin, bob and bell-ring run (positive control) | `live-motion.log` |
| A13 Keyboard and axe | **Passed (user, 2026-12-16: "I have verified all rows and everything is working fine")** for VoiceOver; the axe items below stay as findings (m4, n3, A5). Keyboard: Tab order rail → composer, palette, bell, overlay as above. axe serious/critical on 67 pages × 3 themes: the contrast items (A5), `link-in-text-block` (m4), `scrollable-region-focusable` (n3); no other serious issue | `live-pages-*.log` |
| A14 Both fleet instances | **Passed (user, 2026-12-16: "I have verified all rows and everything is working fine")**. userb was restarted on the user's go (2026-12-16 07:5xZ, `gsm restart userb`, no run active; online backup of v30 first in `/tmp/58-09/userb-backup/`): now pid 60445, **DB v33**, integrity ok, `foreign_key_check` empty, `GET /needs-you` 200 | `gsm status`, sqlite3 reads |
| A15 Phase 57 part 7 | **In progress.** Set-up done (57-12 As built). Row 1 (D66), Pack B: **passed** — TE-000023 ran through the stale `create-evaluation:filled`: RF-000002 **Unverified**, RF-000003 Passed (the execution reads `blocked`, the finalizer's rule for unverified, `testexec/finalizer.py:110`); the state was then `verified`; TE-000024 **Passed** (both flows). Row 1's "a case-override failure leaves the state alone" and Pack A wait for row 2 (Pack A needs the re-recorded upload). Row 3 partly seen: the re-index flags `evaluations-list:list-open` and `:searched` as `indistinguishable_states` (the same check). Rows 2–7 need recordings with the user. Recorded in 57-12's As built | executions TE-000023, TE-000024 on the copy |
| A16 Browsers | **Passed (user, 2026-12-16: "I have verified all rows and everything is working fine")** in Safari and Firefox | — |
| A17 Boards, Chat, Knowledge | **Passed (user, 2026-12-16: "I have verified all rows and everything is working fine")** (a design run failing, Memory with real texts, Delete → Cancel in three browsers). Live Chromium: the Boards panel attention dot shows on the one board (attention 1), Documents and Memory pages render | `live-pages-1280.log` |

**A5 — the 14 rows** (token pairs on the painted page, 58-03 probe; rail and bell from the 58-04 probe; then axe
colour-contrast on 12 rendered pages per theme × mode at 1280 px, `live-contrast-14.txt`):

| Theme · mode | Button (primary-fg on primary) | Rail label | Active row label | Rail active item | Rendered pages (axe) |
|---|---|---|---|---|---|
| Indigo light | 6.29 | 7.16 | 5.41 | 10.18 | 0 failing |
| Indigo dark | 6.69 | 7.50 | 4.79 | 11.43 | **4 × 3.81** (M1) + hero tile 1.95 (m1) |
| Appian light | 8.21 | 7.31 | 6.85 | 12.33 | board tile 4.47 (m2) |
| Appian dark | 6.69 | 7.57 | 4.79 | 13.52 | **4 × 3.82** (M1) + m1 |
| Ocean light | 5.36 | 6.87 | 4.67 | 8.88 | 0 failing |
| Ocean dark | 7.39 | 7.35 | 5.18 | 10.15 | **4 × 3.70** (M1) + m1 |
| Forest light | 5.48 | 7.00 | 4.76 | 9.17 | 0 failing |
| Forest dark | 7.25 | 7.42 | 5.11 | 10.43 | **4 × 3.74** (M1) + m1 |
| Plum light | 5.70 | 7.29 | 4.91 | 9.84 | 0 failing |
| Plum dark | 6.89 | 7.56 | 4.91 | 11.07 | **4 × 3.79** (M1) + m1 |
| Ember light | 5.55 | 7.35 | 4.79 | 9.83 | 0 failing |
| Ember dark | 6.93 | 7.59 | 4.96 | 11.04 | **4 × 3.78** (M1) + m1 |
| Graphite light | 5.51 | 7.36 | 4.78 | 9.80 | 0 failing |
| Graphite dark | 7.17 | 7.60 | 5.06 | 10.99 | **4 × 3.75** (M1) + m1 |

Hero text (58-05 probe, every theme × mode at 1024 and 1920, blobs at rest and at their drift extreme): worst 4.73:1
(Ocean light, the status line); the bell at rest: icon ≥ 3.56, count ≥ 5.3. The Catalog chips (m3, 4.27 in light)
were found on a later page set, so they are not in the column.

---

## 7. Not checked / not run
- The CI-image runs: complete (§3, round 2 on 2026-12-16 with the VPN up).
- A7's "answering a gate removes it" (your gate) and its failed-sync dedupe (no `kb_syncs` failure on the copy).
- A15 (Phase 57 part 7): in progress (row 1 for Pack B passed; rows 2–7 need recordings with the user). The rows the
  user verified by hand (A1, A4, A6, A8 rest, A10, A12, A13 VoiceOver, A14, A16, A17, A3's actions) rest on the
  user's word; I have no evidence of my own for those parts.
- `GET /needs-you` links on real items: the gate's and the failures' `/runs/<id>` links were opened from the drawer by
  the probe only as far as reading them.
- Safari and Firefox (A16): the user's check; Playwright's WebKit and Firefox are not Safari or Firefox, so I did not
  use them as evidence.
- I read the backend diff and the cross-cutting web code; the per-sub-spec diffs were each reviewed SHIP at their
  rounds and I did not re-read every web file.

## 8. Fixes for 58-12 (then a scoped re-review)
1. B1 — the bell clears Chat's Send (and a probe check for every page).
2. M1 — secondary text on active rows ≥ 4.5:1 in dark (Row trailing rule, ResourceManager note), with token-pair tests.
3. M2 — the Runs panel keeps `status` and `workflow` together (and a decision on the counts while a workflow is set).
4. m1–m8 as listed (m9 goes to genesis-docs at 58-10); n1–n4 optional.
5. Then: the live rows that need the user, including A15 (part 7; any Phase 57
   finding goes to a Phase 57 fix sub-spec), and n5 (two apwt CLI test timeouts) before the playwright-appian tag.

## Verdict: NEEDS_CHANGES

---

## 9. Round 4 — the 58-12 fix pass, scoped re-review (genesis-review, 2026-12-16)

**Reviewed:** genesis `54b187fc..f0b3ba16` (master, clean; local only). `d68c94c8` = the fixes and tests (27 files,
+625 −101, nothing under `web/static`); `f0b3ba16` = `web/static` only (87 files, `git show --name-only` lists nothing
else). Scope (58-12 §5): each fix and its test, the live rows A3, A5, A9, and the §4 checks. Rows already passed stay
passed.

What this change does: the corner bell now sits 12 px above any registered bottom-edge element that reaches its column
(the Chat thread registers its composer, which also covers the stage workspace and story design chat). Secondary text
on an active panel row reads `text-primary` (or `fg-muted` in the MCP/CLI list). The Runs workflow filter moves back
to the page as the shared `Select`, the panel's Views keep `?workflow=` and show no counts while one is set. Four
minors: orbit tiles in a light scope, five tile foregrounds adjusted, prerequisite chips on `-on-subtle` tokens, and
the "Settings" links open the page they mean, underlined.

### 9.1 Checklist (`genesis-ctx check --since 54b187fc --repo genesis`, 114 files incl. `web/static`)

Evidence key: *DIFF* = `git diff --stat 54b187fc d68c94c8`: only `web/src/**` (25 files) and `scripts/probes/` (2);
no `genesis/` Python, no `packages/`, no migration, no `package.json`/lockfile change, no route or API client change.

**ADRs**
- [N/A] ADR-001, 002, 004, 005, 009, 010, 011, 012 (not listed), 013, 019, 020, 021, 022, 025, 029, 030, 031, 032,
  033, 034, 035, 036, 037, 038, 040, 041, 042, 043, 044, 045, 046, 047, 048, 050, 051, 053, 056, 057, 058, 059, 060,
  062, 063, 064, 065, 066, 067, 068, 069, 071, 072, 073, 074, 075, 076, 078, 079, 080, 081, 082, 083, 084, 085, 086,
  087, 088, 089, 090, 091, 092, 094 — engine, ACP, MCP, chat trust, KB, Hub, stages, stories, testing, schedules,
  release layout: none touched (*DIFF*). The chat change is a wrapper `div` + `useBottomBar` around `Composer`
  (`ChatThread.tsx:200-202,349-364`); no send/steer/tool path changed.
- [OK] ADR-003 / 008 — still the one local app; web-only change.
- [OK] ADR-007 — the workflow filter lists every installed workflow, no role gating (`RunsPage.tsx` `workflowOptions`).
- [OK] ADR-026 — no new network surface (*DIFF*).
- [OK] ADR-027 / 055 — tokens and existing primitives only: `Select`, `ThemeScope`, `Row`; the tile changes are token
  values in `tokens.css:84-90,215-216`; no raw palette class (lint guard green).
- [OK] ADR-028 — no URL built in a component for `/api`; the Runs page reads through `useRuns`/`useInstalled`.
- [OK] ADR-049 — nav unchanged (`nav.ts` not in *DIFF*).
- [OK] ADR-061 — Boards panel rows unchanged except the total's colour (`panels.tsx:74`).
- [OK] ADR-077 — the agents ran from packs; not a code rule here.
- [OK] ADR-093 — the Runs filter is the shared `Select` (`RunsPage.tsx` toolbar); the unit test asserts no `select`
  element (`runs.test.tsx` "the workflow dropdown writes ?workflow= …"), live the page has 0 `main select` and the
  control is the searchable listbox variant (20 options, `round4/runs-filters.log`). ESLint guard green.

**Lessons**
- [N/A] L-001, 002, 003, 005, 006, 007, 008, 013, 016, 017, 018, 019, 022, 023, 024, 025, 027, 028, 029, 031, 041,
  042, 043, 044, 045, 046, 047, 049, 051, 053, 054, 057, 058, 059, 060, 061, 062, 063, 064, 066, 067, 070, 071, 072,
  073, 075, 076, 081, 082, 083, 084, 085, 086, 087, 091, 092, 093, 095, 096, 098, 099, 100, 101, 103, 104, 105, 107,
  113, 114, 115, 116, 118, 119, 122, 125, 128, 129, 130, 131, 132, 133 — backend, SDK, release or data paths not in
  *DIFF*. L-101: I ran tools as `npx --no-install`.
- [OK] L-010 — no client-path change; MSW handlers use `/api/...` (`runs.test.tsx`, `catalog.test.tsx`).
- [OK] L-011 — no contract type or fixture changed; the panel test still reads the recorded `run-counts.json`.
- [OK] L-012 — the MCP/CLI manager only changes the note's colour (`ResourceManager.tsx:110-111`).
- [OK] L-014 — jest-axe used through the existing setup (new axe calls in `runs.test.tsx`, `panels.test.tsx`).
- [OK] L-015 — no new dependency; entry chunk +1.6 KB (58-12 As built).
- [OK] L-030 — this is web work; the static commit is a real `web/**` change.
- [OK] L-048 — the bundle ships from `web/static`; :8792 serves `index-DosLw2tH.js`, the committed one.
- [OK] L-055 / L-068 — untouched.
- [OK] L-056 — every changed source file is in `d68c94c8`; the fresh build equals `web/static` (below).
- [OK] L-069 — no `<Button asChild>` added (`grep` of the diff).
- [OK] L-088 — not touched by the code; see Observation (the author's report of a guard gap).
- [OK] L-089 — the author committed the bundle on its own; I ran each gate in its own message and checked the bundle
  with a separate build + `diff -r` after the build exited.
- [OK] L-090 — the layout claims are measured in a real browser at 1024/1280/1440/1920 (A3, A5 below); the class tests
  only pin the fix.
- [OK] L-094 — the fixes reach every consumer I could find: `Row` trailing has two callers (`panels.tsx:73,154`), both
  dropped their colour; `Tree` badges have two producers (`AppPanel.tsx:151` → `treeBadge`, `SettingsPanel.tsx:24`):
  only the Features count was plain text, now colourless; the Settings badges are tone pills with their own colour.
  Bare `/settings` links: my `git grep` of `web/src` and `genesis/` finds only `nav.ts:36` and `breadcrumbs.ts:113`
  (both mean Settings itself) and comments, matching the As built. The bottom-bar rule: `ChatThread` hosts all three
  pages the live check found.
- [OK] L-106 / L-109 — the dropdown reads the same `useInstalled` hook the panel used (one source); the View links are
  built from the live `URLSearchParams`.
- [OK] L-110 — I re-ran the fail-without-fix myself: the ten changed test files over a `git archive 54b187fc` copy
  (`/tmp/58-12-rv-base`): **20 failed**, the same 20 the As built lists, each on its own fix (B1 `bellBottom` / no
  `data-lifted`; M1 the slot and note classes; M2 the Failed href, the missing Workflow filter, the By-workflow rows;
  m1 no light scope; m2 the active-row tile pairs; m3 `text-success`; m4 the hrefs and `hover:underline`).
- [OK] L-111 — the live rows were re-run on the store copy (below), not inferred from tests.
- [OK] L-112 — web-only, the same toolchain as round 2's CI-image run (`node:20`, clean); no new tool assumed.
- [OK] L-117 — both probes carry a negative control: the shell probe's bell-at-rest case sees "Message" and "Send";
  themes.test's "would catch the 58-03 tile values" and "keeps fg-subtle off the active row".
- [OK] L-123 — no `/NN` opacity on a token colour added; `PrereqBadges` drops `border-success/30`/`border-warning/30`
  for `border-border` (class test asserts no `/\d+`); `panels.test` still asserts no `bg-primary/10`.

**Gates** (genesis web; the Python, playwright-appian and genesis-workflows gates listed by area mapping are N/A:
*DIFF* touches none of them)
- [OK] `npm run lint` — 0 errors, 20 warnings (the base count).
- [OK] `npm run typecheck` — clean.
- [OK] `npm test` — **135 files, 1967 passed** (base 1952).
- [OK] stale bundle — `npx --no-install vite build --outDir /tmp/58-12-review-static`, then
  `diff -r /tmp/58-12-review-static web/static`: **identical**. `git status --short`: clean.

### 9.2 Live rows (the :8792 store copy, pid 60976, serving `f0b3ba16`'s bundle; the fleet was not touched)

| # | Result | Evidence |
|---|---|---|
| A3 Corner bell | **Passed.** The committed shell probe, live, 62 real pages × 4 widths: 0 views with a control under the bell; lifted on chat-thread, feature-stage and story-design-chat; the negative control (bell back at rest on the chat thread) sees Message and Send. The growth claim, checked separately: with the textarea dragged to its 192 px maximum the bell moved up with the composer (gap 13 px), and after a resize to 1024 × 700 it followed (gap 13 px, no control hit) | `round4/probes.log`, `round4/bell-grow.mjs` |
| A5 Contrast | **Passed.** axe colour-contrast on 15 rendered pages × 4 widths × 7 themes × light/dark: **840 views, 0 failing nodes**. My copy of the script adds a rendered check (the original swallows a failed `goto`, nit r4-n2): 0 views without the shell or page text, 0 not in the asked theme. Orbit tiles (aria-hidden, not measured by axe): 58-05 probe worst **5.34:1**. Token pairs: fg-muted on an active row ≥ 5.96, every tile on an active row ≥ 4.53, all 63 pairs × 14 pass | `round4/live-contrast-4w.log`, `round4/probes.log` |
| A9 Section pages (Runs filters) | **Passed.** `/runs?status=failed` → Failed current (142, = `GET /runs/counts`). The dropdown shows "All workflows" + 19 workflows (searchable listbox, no native select); picking Sync Appian Application writes `?status=failed&workflow=sync-application`, the request carries both, the table reads 55 runs = the API total; every View link keeps `workflow`, none shows a count, Failed is current, no "By workflow" rows. Done → `?status=done&workflow=…`, 92 = API. "All workflows" → `?status=done`, counts back (Done 374 current). Back restores the combination. Only GETs were sent | `round4/runs-filters.log` |

### 9.3 Findings

No blocker, no major, no minor.

**Nits** (optional; none blocks)
- r4-n1 **The bottom-bar comments say the composer "grows with its text"** (`bottom-bar.ts:7`, the
  `ChatThread.tsx:200` comment). The `Textarea` is `resize-y` with `max-h-48` (`input.tsx:33`,
  `Composer.tsx:329`): typing eight lines left the composer's top at 754 px; it grows when the user drags the handle
  (or with image previews). The mechanism is right; reword to "grows (the resize handle, image previews)". Also
  `BELL_RIGHT`/`BELL_SPAN`/`BELL_GAP` are exported but used only in that file: drop `export`.
- r4-n2 **`evidence/58-12/scripts/live-contrast.mjs` swallows a failed navigation** (`page.goto(...).catch(() => {})`),
  so a page that never loads would count as "0 failing nodes". It did not happen here (my copy's rendered check: 0
  blank views), but a future re-run could pass vacuously. Add the rendered check from `round4/live-contrast.mjs`.
- r4-n3 **The Runs dropdown's unit test covers only the menu variant** (3 options); a real install has > 10 workflows,
  so users get the searchable listbox (`searchable={workflowOptions.length > 10}`). The live check above exercised it;
  a 12-workflow case in `runs.test.tsx` would pin it.

### 9.4 Observation (not a code finding)
- The author reports that the genesis-dev shell guard let Python heredocs write repo files and only refused a
  `sed -i`. The final diff is the reviewed one, so no harm here, but it is a write path the guard does not see (L-088:
  test guards with a bypass corpus). For genesis-docs / the agent system, not for 58-12.

### 9.5 Not checked
- The full mock run of `phase58-04-shell.mjs` (rail contrast, geometry): not re-run by me. The diff does not touch the
  rail, and my live run used the same probe in `--bell-only --live` mode.
- Look by eye, Safari and Firefox for the three changed areas (bell position on Chat, the Runs toolbar, the Catalog
  chips): the user's check. Playwright Chromium only here.
- A3's live check runs on the store copy's data: a page whose bottom-right control appears only with other data (e.g.
  a long list's last row on a page the copy shows short) is covered only as far as the copy's data reaches.
- The other open rows of §6 are unchanged by this round: A15 (Phase 57 part 7) rows 2–7 are still open.

### Round 4 verdict: **SHIP**
B1, M1, M2 (with D30 and D31) and m1–m4 are fixed, each with a regression test that fails on the base (re-run by me:
20 failed). Every gate is green and the bundle is fresh. A3, A5 and A9 pass live. The three nits are optional. 58-09
as a whole is still waiting on A15 rows 2–7 (Phase 57 part 7) and n5 before the playwright-appian tag.
