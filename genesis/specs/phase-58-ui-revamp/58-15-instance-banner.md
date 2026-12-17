# 58-15 — The instance banner (genesis v0.86.1)

> **Status:** BUILT 2026-12-17 (§As built), review SHIP at round 2 (`reviews/58-15-review.md`). Base genesis
> `98966ac4` (58-14's last commit) and genesis-fleet `ad6d8bc`; commits genesis `3c7180e0`, `d0e32204`, `77d22cd1`,
> `2d1c12da` and genesis-fleet `cca1cea` (local, not pushed). Live check and release open (with 58-14).
> Was: SPEC-DRAFTED 2026-12-16 (after the Phase 57 + 58 release). Repos: **genesis** (backend + web) and
> **genesis-fleet** (one line). Parent: `specs/phase-58-ui-revamp.md`. Decision D35 (the user's reference: Appian
> Designer's "GAM-DEV" environment banner). Built by **genesis-dev** after 58-14 (one checkout), reviewed with it, and
> released with it as **genesis v0.86.1** (no migration). genesis-fleet is untagged: commit locally, push on the
> user's yes.

## 1. Why

The fleet runs several Genesis instances (main :8760, userb :8761, demo :8762) that look the same. Like Appian's
environment banner, a thin strip should name the instance on every page. Genesis does not know its instance name
today: `gsm` sets only the state dir, artifacts dir and collaboration variables (`genesis-fleet/genesis_fleet/
manager.py` `_env`), and the only label Genesis shows is the **dev environment's** (the rail mark's dot, from
`GET /system/shell-status`).

## 2. genesis-fleet (D35 (4), (7))

- `Manager._env(inst)` sets `env["GENESIS_INSTANCE_NAME"] = inst.name` beside `GENESIS_STATE_DIR`. Every verb that
  starts or restarts an instance passes it; an instance gets it on its next start, new ones on their first.
- Test in `tests/test_manager.py`: the env built for an instance carries its name, and a caller's own
  `GENESIS_INSTANCE_NAME` does not leak into another instance (the value is always the instance's).
- Gate: the repo's own test command (read its README / pyproject). One local commit on its default branch.

## 3. genesis backend (D35 (4))

- `GET /system/shell-status` (`genesis/api/system.py:96`) gains `instance: {name: str, port: int} | null`: `name` from
  `GENESIS_INSTANCE_NAME` (stripped; at most 32 characters; letters, digits, `-`, `_` and `.` only, else treated as no
  name), `port` the port this server listens on. `null` when there is no valid name (a hand-run `genesis serve`, a
  fresh install). It is static per process, so it adds nothing to the route's 60 s cache work (L-133).
- Mirror the shape in `web/src/types/system.ts` with a fixture, both ways (L-011).
- pytest: set / unset / invalid name; the port; the fixture.

## 4. genesis web (D35 (1)–(3), (5))

- **The banner** (`shared/layout/InstanceBanner.tsx`, mounted once in `AppShell` above the rail and the content):
  - Shown only when `shell-status.instance` is set; otherwise nothing renders and the layout is as today.
  - ~24 px tall, full window width, a neutral dark grey from new tokens `--instance-banner-bg` /
    `--instance-banner-fg` (white), the same in every colour theme and in light and dark (declared once for both mode
    classes; never the brand colour). White 12 px medium text, centred, the name in capitals (`MAIN`, `USERB`).
    Contrast ≥ 4.5:1 (add the pair to `themes.test.ts`).
  - Tooltip (`title` and the accessible description): "<name> · :<port> · Dev: <dev env label>" (the dev part only
    when `shell-status.dev_env` is set). Accessible name "Genesis instance <name>"; not a landmark; not focusable; not
    dismissible.
  - Everything below starts under it: the rail, the context panel, `<main>`, the narrow overlay and its scrim, the
    search palette's drop position, the drawers (needs you, notifications) and the corner bell's bottom offset stay
    correct. One CSS variable (e.g. `--instance-banner-h`, 0 when hidden) feeds every offset, so nothing hard-codes
    24 px (L-109).
  - Tokens only (ADR-097 draft); no `bg-…/NN` opacity classes (L-123).
- **The tab title** (D35 (5)): prefix every page title with "<NAME> · " while an instance name is set (one helper at
  the place the app sets `document.title`; if pages set titles in several places, route them through it, L-094).
- **First paint:** the banner appears with the first `shell-status` answer (no flash of a wrong name; a short delay
  with no banner is fine). It is not part of the pre-paint script.

## 5. Tests and gates

- vitest + jest-axe: banner absent without `instance`; present with it (text in capitals, tooltip with and without
  `dev_env`); the shell's offsets with and without it (the rail, panel, overlay and drawers start below it); the tab
  title prefix on two pages; contrast pair test.
- Browser probe (extend `scripts/probes/phase58-04-shell.mjs` or add one): with `instance` set and not set, at 1024 /
  1280 / 1440 / 1920 px, light and dark, two colour themes — the banner spans the width at the top, nothing overlaps
  it, the narrow overlay starts below it, no page scrolls sideways, the bell still clears every control (58-12's
  check) (L-090).
- Gates, one step per message (L-089): backend pytest + ruff; web lint + typecheck + vitest; `npm run build`, then
  commit `web/static/` separately and check it with `git show --stat`; genesis-fleet's own tests.

## 6. Review and release

Reviewed with 58-14 (genesis-review on the diff from the v0.86.0 tag, plus the genesis-fleet commit). Live check with
58-14's (§6 there), on the user's yes: `gsm restart --all` with the new genesis-fleet; each of main, userb and demo
shows its own name in the banner and the tab; a hand-run `genesis serve` on a spare port shows none. Released with
58-14 as genesis v0.86.1; the genesis-fleet commit is pushed on the user's yes (no tag). genesis-docs adds the banner
and `GENESIS_INSTANCE_NAME` to the code map and the operator notes.

## As built

**Base.** `genesis-ctx status --brief` 2026-12-17: genesis `master` clean at `98966ac4` (v0.86.0 + 58-14's three
commits, 58-14 BUILT with its As built written); genesis-fleet `master` clean at `ad6d8bc` = `origin/master`.

**Commits** (local only; nothing pushed, tagged or restarted; the fleet untouched):
- genesis-fleet `cca1cea` — `_env` sets `GENESIS_INSTANCE_NAME = inst.name`; the test; README env list; the test
  fixture's hermeticity fix (below).
- genesis `3c7180e0` — backend + web source, tests, fixture, probe (no `web/static`).
- genesis `d0e32204` — `web/static` only (88 files; `git show --stat`; a rebuild afterwards left the tree clean).
- genesis `77d22cd1` — review m1, n1, n2 (tests + `instance.ts` + blank lines).
- genesis `2d1c12da` — `web/static` only (86 files; proven the same way).

**Changed.**
- genesis-fleet `genesis_fleet/manager.py` `_env`: the name, always the instance's own (every verb goes through
  `_genesis` → `_env`: add's `db upgrade`, start, stop, restart, exec, provision's install).
- `genesis/runtime/settings.py`: `parse_instance_name(raw)` (the one reader: strip, `[A-Za-z0-9._-]{1,32}`, else
  `""`); `Settings.instance_name` from `GENESIS_INSTANCE_NAME`.
- `genesis/api/system.py`: `GET /system/shell-status` adds `instance: {name, port} | null`, computed per request
  **after** the 60 s cache lock (a dict merge, no I/O, the cached value not mutated; L-133). `_instance()`: port =
  the ASGI scope's `server` port (uvicorn fills it from the accepted socket), else the port of `api_base`, else 0.
- web: `types/system.ts` `ShellStatus.instance`, `ShellInstance`; fixture `system/shell-status.json` gains
  `instance: {name: "userb", port: 8761}` (re-recorded from the real route, only that key kept, L-011);
  `shared/layout/InstanceBanner.tsx` (role `note`, name "Genesis instance <name>", `title` = tooltip = accessible
  description, visible capitals `aria-hidden`, `z-[60]`, `h-banner`, `bg-instance-banner text-instance-banner-fg`,
  12 px medium, centred; a layout effect marks `<html data-instance-banner>` and sets `document.title`, both undone on
  unmount or when the name goes); `shared/layout/instance.ts` (`BASE_TITLE`, `documentTitle`, `instanceTooltip`);
  `AppShell` root is now `flex-col`: the banner, then the old row (`flex min-h-0 flex-1`).
- The one height: `styles/index.css` `:root { --instance-banner-h: 0px }` /
  `:root[data-instance-banner] { … 1.5rem }`; Tailwind `spacing.banner` (`top-banner`, `h-banner`). Offsets:
  `ContextPanel` overlay + scrim (`top-banner bottom-0`; the overlay lost `h-full`, which on a fixed box is the
  viewport and would overrun), `CommandPalette` scrim (`top-banner`) and drop (`top-[calc(var(--instance-banner-h)_+_12vh)]`),
  `shared/ui/dialog.tsx` right `DrawerContent` (`top-banner bottom-0`: needs-you, change requests),
  `StageBuilderPage` immersive (`fixed inset-x-0 bottom-0 top-banner`). The bell, `RecordingBar`, bottom drawers and
  the toaster sit at the bottom and need nothing.
- Tokens: `--instance-banner-bg: #50535a`, `--instance-banner-fg: #fff` in the shared `:root, .theme-light,
  .theme-dark` block (declared once for both modes, never the brand); Tailwind `instance-banner`.
- The five hand-made shell-status stubs in the settings tests gained `instance: null`.
- Probe: `scripts/probes/phase58-04-shell.mjs` — banner on/off (a mock switch), `bannerInfo`/`bannerProblems`,
  `measureAll`, a negative control, the needs-you drawer case, the every-page bell pass both ways plus a
  sideways-scroll check on every page, `--no-bell`.

**Tests and counts.**
- genesis-fleet: `pytest -q` **18 passed** (17 + `test_each_instance_gets_its_own_instance_name`: start, restart,
  stop, exec; a caller's `GENESIS_INSTANCE_NAME=main` never names `userb`; the caller's env untouched).
- Backend: new `tests/test_instance_banner.py` (26: accepted/refused names incl. 33 characters, spaces, `/`, a
  non-ASCII letter, a zero-width space and a tab; set / unset / invalid via the route; the cache never freezes the
  port; the `api_base` fallback incl. no port → 0; a real uvicorn server on a free port answers its own port whatever
  `GENESIS_API_BASE` says); `test_phase56_api.py` (exact dicts gain `instance: None`, the recorded fixture carries
  `userb` :8761, the `ctx` fixture drops an inherited name). Full suite **3046 passed, 5 skipped** (58-14: 3020);
  `ruff check genesis` clean.
- Web: new `shared/layout/instance-banner.test.tsx` (13, jest-axe): absent without an instance (no strip, no mark,
  title unchanged); capitals, tokens, classes, no `/NN`, first in the frame above the row holding the rail and
  `<main>`; not a landmark, not focusable, no control; tooltip with and without Dev (and with port 0); goes away with
  a later answer and on unmount; the overlay + scrim, inline panel, palette + scrim and a drawer offsets; the height
  set in exactly one place; the tab title on two pages; `documentTitle` and `index.html`'s title. `features.test.tsx`
  +1 (the immersive builder, review m1). `themes.test.ts`: the pair (64 per theme × mode, was 63) and one test that the
  banner is the same grey and white in all 14 and never the brand. `phase56-contract.test.ts`: `Exact<ShellStatus>`
  + `Exact<ShellInstance>` both ways. Lint 0 errors / 20 warnings (the base), `tsc` clean, vitest **137 files, 1989
  tests** (58-14: 136 / 1974); `npm run build`.
- Entry chunk `index-*.js` 2,848,407 → 2,849,607 B at `d0e32204` (+1.2 KB).
- Negative controls (run by me): the fleet line reverted → the new fleet test fails; `system.py` + `settings.py`
  reverted → the backend tests fail; the offsets + `index.css` reverted → 4 of the new web tests fail; `tokens.css`
  reverted → `themes.test.ts` fails; review m1/n1 fixes reverted → exactly their two tests fail.

**Real browser (L-090).** `node scripts/probes/phase58-04-shell.mjs --out /tmp/genesis-probes/phase58-15-shell`
(full: banner on/off × 1024/1280/1440/1920 × light/dark × Indigo/Ember, plus the bell on all 52 pages × 4 widths ×
on/off): **0 views with a control under the bell, both ways**; no page scrolls sideways; its only problems were two
probe artefacts (below). Re-run after fixing them, `--no-bell --out /tmp/genesis-probes/phase58-15-shell-r2`:
**no problems**. With the banner: the strip at (0, 0), full width, 24 px, `--instance-banner-h` = 1.5rem, white 12 px
500 on `rgb(80, 83, 90)` at **7.70:1** in all 7 themes × 2 modes; nothing paints over it (elementFromPoint at five
points; the negative control, a z-70 layer, was reported); rail, inline panel and `<main>` from 24 to 860; the 1024
overlay and its scrim 24 → 860; the needs-you drawer 24 → 860; the palette 12vh under it; no vertical page scroll.
Without it: no strip, the variable 0px, everything from 0 as before. Rail, panel and bell checks as 58-04 (rail label
worst 6.87:1, bell icon 3.56:1, count 5.30:1). Screenshots (not committed), in both folders:
`{home,runs,settings}-<width>-<indigo|ember>-<light|dark>-<banner|plain>.png`, `runs-1024-overlay-*`,
`home-{1024,1440}-drawer-*`, `search-1440-*`, `bell-1440-*`.
- Probe artefacts fixed in the probe, not the app: (1) an open Radix modal sets `pointer-events: none` on `<body>`, so
  `elementFromPoint` skipped the banner and reported the scrim under it as "covering" (the screenshot shows the strip
  on top); the measurement makes the banner hittable while it probes. (2) The drawer selector also matched the bell's
  popover (`role=dialog`); it now needs `.fixed`.

**Review.** `reviews/58-15-review.md` (with 58-14; 58-14 not regressed: its files unchanged since `98966ac4`). Round 1
SHIP: m1 the immersive builder's offset untested → a test (`77d22cd1`); n1 a ":0" tooltip when the port is unknown →
the tooltip leaves it out, tests both sides; n2 blank lines → fixed in genesis, the genesis-fleet test's one blank
line left (the user asked for one fleet commit; cosmetic, accepted); n3 the seven `h-[92vh]` dialogs tuck ≤ 4 px
under the strip below a 600 px window (close buttons clear) → follow-up; n4 gsm accepts names Genesis refuses (no
banner, no warning; matches the spec) → follow-up. Round 2 **SHIP**, no new findings.

**Decisions / deviations (no ADR deviation).**
1. The port is the listening socket's (ASGI `server` scope), not a new variable: `serve` only `setdefault`s
   `GENESIS_API_BASE`, so an inherited value could name the wrong port; the fallback keeps other ASGI hosts working.
2. The banner sits above every layer (`z-[60]`); only layers whose content would sit under it are offset. Centred
   dialogs and their scrims are left as they are (the strip paints over the scrim, so it stays readable).
3. `role="note"` with `aria-label`; `title` gives the tooltip and the accessible description (no hidden span); the
   visible capitals are `aria-hidden` so the name is not read twice.
4. The app never wrote `document.title` (only `index.html`), so the banner owns it through `documentTitle`;
   `BASE_TITLE` is kept equal to `index.html` by a test.
5. The colour is `#50535a` (white on it 7.70:1), a neutral grey close to Appian's environment strip.
6. genesis-fleet's `test_provision_skips_mcp_when_source_missing` already failed at `ad6d8bc` on this host (its
   fixture fell back to the host's `~/.genesis/cli-tools`); the fixture now sets `GENESIS_FLEET_CLI_TOOLS_SRC` to a
   missing path, so the repo's own test command passes. Test-only, in the one fleet commit.

**Lesson candidates.**
- `elementFromPoint` is a hit test, not a paint test: under an open Radix modal (`pointer-events: none` on `<body>`)
  every in-page element is skipped, so an "is it covered?" probe must make its target hittable while it measures, and
  needs a negative control (L-117).
- `h-full` on a `position: fixed` box is the viewport's height, so moving its `top` down makes it overrun the
  bottom; give a fixed layer `top` and `bottom` instead.
- A host-dependent default (a tool dir under `~`) leaks into tests that "neutralise host sources" unless every such
  default is overridden in the fixture.

**Code-map changes (for genesis-docs).** `genesis/runtime/settings.py` `parse_instance_name`,
`Settings.instance_name` (`GENESIS_INSTANCE_NAME`); `genesis/api/system.py` `_instance`, shell-status `instance`.
`web/src/shared/layout/InstanceBanner.tsx` (mounted once in `AppShell`, above the rail row), `instance.ts`
(`documentTitle`, `instanceTooltip`, `BASE_TITLE`); `--instance-banner-h` (index.css, Tailwind `banner`), tokens
`--instance-banner-bg/-fg`. genesis-fleet `_env` passes `GENESIS_INSTANCE_NAME`. The operator notes: an instance's
banner and tab show its gsm name; a hand-run `genesis serve` shows none.

**For the live check and genesis-release (§6).**
- Live check (with 58-14's §6, on the user's yes, no run active): genesis-fleet `cca1cea` must be what `gsm` runs (it
  is the local checkout; `bin/gsm` runs it in place), then `gsm restart --all`. Each of main, userb and demo shows its
  own name in the banner and the tab ("MAIN · Genesis"), the tooltip "<name> · :<port> · Dev: <dev env>"; Search,
  the narrow overlay (below 1100 px) and the needs-you drawer start under the strip; a hand-run `genesis serve` on a
  spare port (with `GENESIS_INSTANCE_NAME` unset) shows none. Not run here (L-111): the immersive builder and window
  heights under 860 px were not opened in a browser.
- Release: genesis **v0.86.1** with 58-14 (all four versions together, ADR-080; no migration, DB stays v30); one CI
  run, or a run in the `python:3.13` image, before the release commit (L-112): `test_port_is_the_listening_socket_under_uvicorn`
  binds a free loopback port. genesis-workflows keeps its pins on v0.86.0 (L-057: nothing moves). genesis-fleet:
  push `cca1cea` on the user's yes (no tag).
- Follow-ups for the backlog: review n3 (`h-[calc(92vh-var(--instance-banner-h))]` on the seven 92vh dialogs) and n4
  (warn in `gsm add` when a name fails `^[A-Za-z0-9._-]{1,32}$`).

## Context manifest

```toml
areas    = ["web-shell", "api"]
adrs     = ["ADR-026", "ADR-027", "ADR-028"]
lessons  = ["L-011", "L-089", "L-090", "L-094", "L-109", "L-123", "L-133"]
code     = ["genesis/genesis/api/system.py", "genesis/web/src/types/system.ts", "genesis/web/src/shared/layout/**", "genesis/web/src/styles/**", "genesis-fleet/genesis_fleet/manager.py"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/58-04-app-shell.md"]
upstream = ["58-04", "58-14"]
```

## As run

_(genesis-release, 2026-12-17. Released with 58-14 and 58-16 as genesis **v0.86.1**. The full record (CI, deploy,
release notes, the genesis-docs hand-off) is in `58-14-qa-on-dev-host-override.md` §As run.)_

- **genesis:** tag `v0.86.1` on `6ab0b51c` (asked and confirmed). It carries this sub-spec's `3c7180e0`, `d0e32204`,
  `77d22cd1` and `2d1c12da`. Candidate CI #7882475 green, master #7883710 green, tag #7884660 treated as green on the
  user's word (the agent did not see it finish).
- **genesis-fleet:** `cca1cea` pushed to `origin/master` (`ad6d8bc..cca1cea`, asked and confirmed), no tag, no CI.
  The remote's default branch is `main` (`9e9f10a`), which doesn't contain `cca1cea`. `bin/gsm` runs the local
  checkout, so the fleet uses the new `_env`.
- **Live check:** the user confirmed it passed (2026-12-17).
- **Deploy:** the fleet is now main (:8760) and userb (:8761) only; demo is gone. After `gsm provision --all --no-mcp
  --no-env --force` and `gsm restart --all`, `GET /api/system/shell-status` returns `instance` `{name: "main", port:
  8760}` and `{name: "userb", port: 8761}`, and both serve the bundle with the banner. Before the restart, userb ran
  pre-58-15 code (no `instance` key). Not checked by eye: the strip and the "MAIN · " / "USERB · " tab title in a
  browser.
- **Follow-ups:** review n3 (the 92vh dialogs) and n4 (`gsm add` name warning) are handed to genesis-docs for the
  backlog.
