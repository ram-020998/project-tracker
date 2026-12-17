# Review 58-15 (with 58-14) — base v0.86.0, HEAD d0e32204; genesis-fleet cca1cea on ad6d8bc (genesis-review, 2026-12-17)

What this change does: genesis-fleet now passes `GENESIS_INSTANCE_NAME=<instance>` to every `genesis` it runs.
Genesis reads and validates that name once (`parse_instance_name`), adds `instance: {name, port} | null` to
`GET /system/shell-status` outside the 60 s cache, and the shell shows a 24 px neutral-grey strip naming the instance
above the rail and the page. The tab title gets a "<NAME> · " prefix. One CSS variable, `--instance-banner-h`, which
is 0 without a banner, feeds every layer that must start under the strip.

Scope: the 58-15 source commit 3c7180e0, the bundle commit d0e32204 and genesis-fleet cca1cea. For 58-14 (4e56e2d3,
8d554b4c, 98966ac4; SHIP at round 2 in `58-14-review.md`) I checked only that 58-15 does not regress it.
`git diff 98966ac4 3c7180e0 --stat` over 58-14's files (`genesis/config`, `genesis/cli`, `api/config_routes.py`,
`testexec`, `settings/components`, `features/testing`, `types/config.ts`, `lib`) is empty. 58-15 changes 58-14's tests
in one way only: `instance: null` added to the hand-made shell-status stubs in `qa-on-dev-host.test.tsx` and
`environments-type.test.tsx`. Both suites pass.

**Live acceptance on the fleet is not part of this review.** It is 58-15 §6 together with 58-14 §6, and the user runs
it later on their yes. Nothing here was restarted, pushed or tagged, and the fleet was not touched (L-111).

## Gates (run by me, one per step)

| Gate | Result |
|---|---|
| `git rev-parse --short HEAD` (genesis) | `d0e32204` = the brief; tree clean |
| `.venv/bin/python -m pytest -q -p no:warnings` | **3046 passed, 5 skipped** (22 m 38 s) |
| `.venv/bin/ruff check genesis` (ruff 0.15.20, pinned) | All checks passed |
| `npm run lint` | 0 errors, 20 warnings (the base count the author quotes) |
| `npm run typecheck` | clean |
| `npx vitest run` | **137 files, 1988 tests passed** |
| `npx vite build --outDir /tmp/58-15-review-static` then `diff -r … web/static` | **IDENTICAL** (the committed bundle is fresh) |
| `git show --name-only d0e32204` outside `web/static/` | 0 files (88 files, all bundle; L-089) |
| built CSS has `.top-banner`, `.h-banner`, `.bg-instance-banner`, `.text-instance-banner-fg`, `.z-[60]`, `top-[calc(var(--instance-banner-h)_+_12vh)]`, both `--instance-banner-h` rules | yes (`web/static/assets/index-MXQHgE38.css`; L-123) |
| genesis-fleet `…/.venv/bin/python -m pytest -q` at cca1cea | **18 passed**; tree clean; `origin/master` still ad6d8bc (not pushed) |
| Probe artefacts `/tmp/genesis-probes/phase58-15-shell{,-r2}` | r2: banner (0, 24 px, full width) at 1024–1920; rail/main top 24, overlay + scrim 24→860, needs-you drawer 24→860, `covered` empty; plain: everything at 0; negative control reported 5 covering hits. Full run: 418 bell rows, 0 hits, 0 errors. Screenshot `runs-1024-overlay-ember-dark-banner.png` checked by eye: strip above the rail and the overlay, the scrim starts under it |

`genesis-ctx check 58-15 --since v0.86.0` is not a valid form (the tool takes no sub-spec id). I ran
`genesis-ctx check --since v0.86.0 --repo genesis`, which covers 131 files including 58-14's and the bundle.

## Checklist

Areas mapped: api, browser-testing, config-secrets, distribution, features-stages, release-ci, security, web-shell.
Several areas come in only through 58-14's files (config-secrets, distribution, most of browser-testing). The 58-14
review answered those lines at round 2, and 58-15 does not touch those files (see Scope). So I mark them N/A for
58-15 and group them at the end.

### ADRs
- [OK] ADR-008: the banner is part of the product UI shell (`AppShell.tsx:62`).
- [OK] ADR-012: the app process imports no workflow code. `system.py:_instance` reads only `Settings` and the request scope.
- [OK] ADR-023: a plain FastAPI route (`system.py:97`); nothing else changes in the server.
- [OK] ADR-026: no new bind, port or auth surface. The port is read from the socket uvicorn already accepted; `genesis/cli/main.py` and the loopback guard are unchanged by 58-15.
- [OK] ADR-027: Tailwind tokens and utilities only (`tailwind.config.ts` `instance-banner`, `spacing.banner`). No raw palette class; the hex sits in `tokens.css` beside the other shared tokens.
- [OK] ADR-028: the route is `/api/system/shell-status`. The web reads it through the existing `useShellStatus` hook; no component calls `fetch` or names `/api` (`InstanceBanner.tsx:18`).
- [OK] ADR-055: it evolves the existing tokens and primitives; no MUI.
- [OK] ADR-093: no native control is added. The banner is a `div` with no `select`, `input` or `confirm`; lint is clean.
- [OK] ADR-077: this review ran without `--trust-all-tools`, using genesis-ctx.
- [N/A] ADR-001, 002, 003, 004, 005, 006, 007, 011, 013, 016, 017, 019, 020, 021, 022, 024, 029, 030, 031, 032, 033, 034, 035, 036, 037, 038, 040, 041, 042, 043, 044, 045, 046, 047, 048, 049, 050, 056, 057, 058, 059, 060, 061, 062, 063, 064, 065, 067, 068, 069, 071, 072, 073, 074, 075, 076, 078, 079, 080, 081, 082, 083, 084, 085, 086, 087, 089, 090, 091, 092, 094: 58-15 changes no workflow, agent, MCP, KB, secret, environment, DB, schedule, test-execution, chat or stage code. The only features-stages file is a one-class layout change (`StageBuilderPage.tsx:88`). The ADR-082 amendment (58-14) was answered in `58-14-review.md`. ADR-080: no version bump in this range; the release sub-spec handles it.

### Lessons
- [OK] L-011: the type `ShellStatus.instance`/`ShellInstance` (`web/src/types/system.ts:42-49`) matches the fixture `fixtures/system/shell-status.json`, which the real route recorded (`test_phase56_api.py:623`, `record("shell-status", …)`). The fixture is checked both ways by `phase56-contract.test.ts` (`Exact<ShellStatus>` plus `expectShape(s.instance, SHELL_INSTANCE)`). The hand-made stubs gained `instance: null`.
- [OK] L-014: no new ambient types; `axe` is used in the existing way (`instance-banner.test.tsx`).
- [OK] L-015: no new dependency.
- [OK] L-030: this range touches `web/**`, so the frontend job runs.
- [OK] L-056: `git status` is clean, and 3c7180e0 holds every source and test file listed in the brief.
- [OK] L-068: `index.html` is unchanged apart from the rebuilt asset hashes; it is still served as before.
- [OK] L-083: the fixture holds the real shape (`userb`, 8761, recorded through the real route with `" userb "` stripped).
- [OK] L-089: the bundle commit is separate and checked with `--name-only`. I ran the gates one per step.
- [OK] L-090: the geometry was measured by a real-browser probe at 1024/1280/1440/1920, in both modes and two themes, with and without the banner (`phase58-04-shell.mjs` `bannerProblems`). jsdom tests only pin classes. The exceptions are the immersive builder (m1) and heights under 860 px (n3).
- [OK] L-094: I listed every consumer. Writers of `document.title` in `web/src`: only `InstanceBanner.tsx:31,34` (grep). Fixed layers that start at the top: `ContextPanel` overlay and scrim, the `CommandPalette` scrim and content, the right `DrawerContent`, the `StageBuilderPage` immersive view. All are offset. The bottom drawer, `RecordingBar` (`bottom-4`), the bell (`bottom-*`) and the toaster (`bottom-right`) sit at the bottom and need no offset. Dialog scrims and centred dialogs are left as they are (decision 3). Shell-status stubs: five updated; `home`, `bell` and `shell` tests use the fixture.
- [OK] L-109: one height variable (`index.css:30-35`, pinned by `instance-banner.test.tsx` "set in exactly one place"), one reader of the env variable (`parse_instance_name`), and one title helper (`documentTitle`), with `BASE_TITLE` checked against `index.html`.
- [OK] L-110: the gates ran at d0e32204, which is the reviewed tree.
- [OK] L-111: I state here that live acceptance is still open.
- [OK] L-117: the probe has negative controls for the banner (a red layer at z-70 must be reported; r2 reported 5 hits) and for the bell (Send under a bell at rest).
- [OK] L-123: no `/NN` opacity class. The test asserts this (`not.toMatch(/\/\d{2}\b/)`) and the built CSS has every utility.
- [OK] L-133: `instance` is computed after the `with lock:` block (`system.py:107-112`), once per request, with no I/O. `test_instance_is_not_frozen_by_the_cache` proves two requests in one cache window get their own ports. The dev-env probe still runs under the lock; that is older code that 58-15 neither adds to nor worsens.
- [OK] L-025/L-027: ruff is pinned (0.15.20) and clean.
- [OK] L-112: one local CI-like full run (`pytest` 22 min plus vitest) at the release commit. A CI run in the CI image is still for the release.
- [N/A] L-001, 002, 003, 004, 010, 012, 017, 018, 019, 023, 028, 029, 031, 033, 034, 039, 041, 042, 043, 044, 045, 048, 049, 051, 052, 053, 054, 055, 057, 058, 061, 062, 063, 064, 069, 070, 071, 072, 073, 075, 076, 081, 082, 084, 085, 086, 087, 088, 091, 092, 093, 095, 096, 098, 099, 100, 101, 103, 104, 105, 107, 113, 115, 116, 118, 119, 125, 128, 129, 130, 131, 132: 58-15 touches none of these mechanisms (no SSE, secrets, MCP, DB writes, migrations, run workers, Playwright reports or route order). The route path is unchanged, so L-096 is N/A. L-019 and L-091 (58-14's flock) are in `58-14-review.md` round 2.

### Gates
- [OK] `pytest`: 3046 passed / 5 skipped. [OK] `ruff check genesis`: clean.
- [OK] web `lint` (0 errors) + `typecheck` + `vitest` (1988). [OK] `npm run build`: the committed `web/static` equals a fresh build.
- [N/A] `playwright-appian` lint/typecheck/test/build: that repo is not changed (the probe is in genesis `scripts/probes`).
- [N/A] `genesis-workflows` `validate_library` + pytest: that repo is not changed.
- [OK] genesis-fleet `pytest -q`: 18 passed.

## Findings

### Blockers
None.

### Majors
None.

### Minors
- m1 **The immersive builder's offset has no test** (`web/src/features/features/StageBuilderPage.tsx:88`). What: the
  immersive Stage Builder changed from `fixed inset-0 z-50` to `fixed inset-x-0 bottom-0 top-banner z-50`. Problem:
  this is the only offset site that neither a unit test nor the probe checks. `grep -rn "top-banner" --include=*.test.*`
  finds only `instance-banner.test.tsx`, which covers the overlay, scrims, palette and drawer, and the probe never
  opens a builder. If someone reverts it to `inset-0`, every test and the probe still pass. The banner (z-60) would
  then cover the top 24 px of `StageWorkspaceHeader`, which holds the builder's title row and its exit control.
  Fix: add one test that renders `StageBuilderPage` in immersive mode (the existing stage-builder test setup) and
  asserts the root's classes contain `top-banner` and `bottom-0` and not `inset-0`. Or add a builder URL to the
  probe's banner-on list and check `rect.t === bannerH`. Suggested regression test:
  `stage-builder.test.tsx › "the immersive builder starts under the instance banner (58-15)"`. If skipped: a silent
  regression hides the builder's header under the strip on fleet instances only.

### Nits
- n1 **The tooltip can read ":0"** (`genesis/api/system.py:143`). What: `int(port or 0)` when the scope has no
  `server` and `api_base` has no port (for example `GENESIS_API_BASE=http://localhost`). Problem: the tooltip and the
  description read "main · :0 · Dev: …". Under `genesis serve` (uvicorn) the scope always carries the socket's port,
  so this only happens under another ASGI host. Fix: leave the port part out when the port is 0
  (`instanceTooltip`: `if (s.instance.port) parts.push(…)`), or send `port: null`. Suggested regression test: in
  `test_port_falls_back_to_api_base`, add `GENESIS_API_BASE=http://localhost` with `scope={}` and assert the chosen
  answer. In `instance-banner.test.tsx`, assert `instanceTooltip({instance:{name:"m",port:0},dev_env:null}) === "m"`.
- n2 **Blank lines in `settings.py` and the fleet test** (`genesis/runtime/settings.py:44-45`, `:100-101`;
  `genesis-fleet/tests/test_manager.py:124-125`). One blank line before `@dataclass`, none between the new
  `instance_name` field and `@property def collab_config_path`, and one before `def test_adopt_existing_…`. The ruff
  rule set does not catch this; the surrounding code uses two blank lines and one blank line before a property. Fix:
  add the blank lines. No test needed.
- n3 **The 92vh dialogs tuck under the banner below 600 px of window height** (`h-[92vh]` in
  `SpecCardActions.tsx:49`, `FeaturePage.tsx:354`, `TechnicalDesignCardActions.tsx:61`,
  `AnnotatablePreviewDialog.tsx:87`, `BreakdownCardActions.tsx:71`, `UxCardActions.tsx:50`,
  `PulledChangeRequests.tsx:49`). A centred 92vh dialog starts at 4vh, which is under 24 px when the window is less
  than 600 px tall. At 500 px the dialog's top 4 px sit under the strip. Its close button at `top-4` (y ≈ 36 px) stays
  clear. This confirms decision 3's "a few px" and puts the threshold at 600 px. Not a fix for this release. If it
  matters later, use `h-[calc(92vh-var(--instance-banner-h))]` on those seven. Suggested regression test: a probe case
  that opens one 92vh dialog at 1280×560 with the banner on and asserts its header row is at or below the banner's
  bottom.
- n4 **gsm accepts instance names that Genesis refuses** (`genesis-fleet/genesis_fleet/manager.py:96`, `add`). The
  fleet does not validate names, so `gsm add "user b"` or a 33-character name gives a running instance with no banner
  and no message. This matches the spec ("else treated as no name"). Optional: warn in `add` when the name fails
  `^[A-Za-z0-9._-]{1,32}$`. Suggested regression test: `test_add_warns_on_a_name_genesis_cannot_show`.

## Decisions asked about
1. **Port from the ASGI scope `server`, fallback `api_base`.** Agreed. uvicorn fills `server` from the accepted
   socket, so the answer is the port the request reached. A new env variable would be a second home for a value
   `--port` already sets (L-109). It is also safer than `api_base` alone: `cli/main.py:162` only `setdefault`s
   `GENESIS_API_BASE`, so a value inherited from the caller's shell would win. `test_port_is_the_listening_socket_under_uvicorn`
   proves this with `GENESIS_API_BASE=…:1`. A proxy in front of the server (such as the Vite dev server) would still
   show the server's own port, which is what the tooltip promises.
2. **Instance outside the cache.** Agreed and tested (L-133). It is a dict merge with no I/O, and the cached value is
   not mutated (`{**value, …}`).
3. **z-[60] with selective offsets.** Agreed. The AppShell root makes no stacking context, so z-60 competes with the
   Radix portals at body level. The probe's `elementFromPoint` pass with a negative control shows nothing covers the
   strip. The cost is n3 under 600 px, and the popper layers in "Not checked".
4. **`title` as the accessible description, `role=note`.** Agreed. With `aria-label` as the name, accname takes the
   description from `title`. `toHaveAccessibleDescription` pins this, and axe is clean. It is not a landmark (the test
   asserts no `banner`/`region`), and the visible capitals are `aria-hidden`, so the name is not read twice.
5. **The banner owns `document.title`.** Agreed. A grep finds no other writer. `index.html` ships "Genesis" and a
   test keeps `BASE_TITLE` equal to it. Restoring `BASE_TITLE` on cleanup is correct while this is the only writer;
   the module comment tells a future page to route its title through `documentTitle`.
6. **The fleet fixture fix.** Agreed. It is test-only and uses the existing override (`manager.py:168`
   `GENESIS_FLEET_CLI_TOOLS_SRC`). It makes the repo's own test command pass on a host that has `~/.genesis/cli-tools`:
   18 passed here. It is outside the spec's one line but needed for the §2 gate, and it is named in the commit message.

## Spec check (58-15)
- §2 fleet: `_env` sets the name (`manager.py:68`). Every verb goes through `_genesis` → `_env` (`manager.py:81`).
  The test covers start, restart, stop and exec, and a caller's `main` never names `userb`. OK.
- §3 backend: strip, ≤ 32 characters, `[A-Za-z0-9._-]`, else null; the port; set/unset/invalid/port/fixture tests. OK.
- §4 web: shown only with `instance`; full width; neutral tokens declared once for both modes and never the brand
  (`themes.test.ts`, 7.70:1 in all 14); 12 px medium capitals; tooltip with and without Dev; name "Genesis instance
  <name>"; not focusable or dismissible; one variable; tokens only; the tab title prefix on two pages (Applications,
  Runs); appears with the first answer and is not pre-painted. OK, apart from m1 (the immersive builder offset is
  not tested).
- §5: vitest + axe and the probe at four widths × two modes × two themes, on and off, with the bell both ways and
  sideways scroll. OK.

## Not checked
- Live acceptance on the fleet (58-15 §6 with 58-14 §6): each of main, userb and demo shows its own name in the banner
  and the tab, and a hand-run `genesis serve` shows none. Open; the user runs it on their yes.
- Radix popper layers (tooltips, popovers, selects; all `z-50`) opened upward from a control within about 40 px of the
  strip. Radix's collision boundary is the viewport, not the area under the banner, so such a layer could open partly
  under the strip. I found no concrete control that does this, and the probe does not open poppers.
- Window heights below 860 px (see n3), and the immersive builder in a browser (see m1).
- CI in the CI image at the release tag (L-112); that is the release step.

## Verdict: SHIP

No blockers or majors, and every gate is green at d0e32204. The 58-14 behaviour is untouched. m1 should be fixed in
this release if it is cheap (one test). The nits are optional.

## Round 2

Delta: `git diff d0e32204..2d1c12da` in genesis. `77d22cd1` changes 5 files: `genesis/runtime/settings.py`,
`tests/test_instance_banner.py`, `web/src/features/features/features.test.tsx`,
`web/src/shared/layout/instance-banner.test.tsx` and `web/src/shared/layout/instance.ts`. `2d1c12da` is the bundle
commit: `git show --name-only --format= 2d1c12da` lists 86 paths and none outside `web/static/`.

### Gates (run by me at 2d1c12da, one per step)
- `vitest run features.test.tsx instance-banner.test.tsx`: 2 files, 41 passed. Filtered with `-t "58-15 review m1|tooltip"`,
  2 passed and 39 skipped, so both new assertions run and are not skipped.
- `pytest tests/test_instance_banner.py`: 26 passed.
- `ruff check genesis` (the CI command, `.gitlab-ci.yml:22`, ruff 0.15.20): all checks passed. Also
  `ruff check tests/test_instance_banner.py`: passed. A plain `ruff check tests` reports 66 pre-existing F811 fixture
  re-imports in other files. CI does not lint `tests/`, and the delta touches none of them.
- `npm run typecheck`: clean. `eslint` on the three changed web files: no output (0 problems).
- `npm run build` on a clean tree at 2d1c12da, then `git status --short`: 0 lines. The committed `web/static/` matches a
  fresh build.
- I did not re-run the full backend suite or the full vitest suite. The backend delta is two blank lines in
  `settings.py` plus one test, and the web source delta is one function in `instance.ts` plus two tests, so the
  author's full runs (vitest 137 files / 1989) and the targeted runs above cover it.

### Round 1 findings
- m1 **FIXED.** `features.test.tsx:420` › "the immersive builder starts under the instance banner (58-15 review m1)"
  renders the UX builder route, clicks **Expand**, finds **Exit full screen** (which proves immersive mode), and
  asserts the nearest `div.fixed` carries `fixed`, `top-banner`, `bottom-0` and `inset-x-0` but not `inset-0`. That
  root is `StageBuilderPage.tsx:88`. Reverting to `fixed inset-0 z-50` drops `top-banner`, so `arrayContaining` fails,
  and the `inset-0` check fails too. This agrees with the author's negative control. The test sits in
  `features.test.tsx` instead of the suggested `stage-builder.test.tsx`. That is fine, because that file already
  holds the `StageBuilderPage` UX setup (`renderUx`).
- n1 **FIXED** with the suggested web-side fix. `instance.ts:23-24` pushes `:${port}` only when the port is truthy.
  `instance-banner.test.tsx:151-152` pins `"m"` and `"m · Dev: D"` for port 0, and the existing `"main · :8760 · Dev:
  GAM Dev"` case still passes. `test_port_falls_back_to_api_base` now sets `GENESIS_API_BASE=http://localhost` with
  `scope={}` and asserts `port: 0`, which pins the server half of the contract that the tooltip relies on. Reverting
  the tooltip gives `"m · :0"`, so the new web assertion fails.
- n2 **FIXED in genesis.** `settings.py` now has two blank lines before `@dataclass` (`:45-46`) and one before
  `@property def collab_config_path` (`:102`). The genesis-fleet blank line is left as it is, by choice. It is
  cosmetic and accepted.
- n3, n4 **Not changed, by choice.** Both were optional and are recorded for follow-up. Accepted.

### New findings
None. The delta changes no behaviour except that the tooltip omits a zero port, and no other caller of
`instanceTooltip` depends on `:0`. A grep shows the banner is its only consumer.

### Not checked (round 2)
Unchanged from round 1: live acceptance on the fleet, Radix poppers near the strip, heights under 860 px (n3), CI in
the CI image at the tag (L-112). The immersive builder is now pinned by a jsdom class test but has still not been
opened in a real browser.

### Verdict: SHIP
