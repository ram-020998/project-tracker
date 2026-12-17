# 58-15 — The instance banner (genesis v0.86.1)

> **Status:** SPEC-DRAFTED 2026-12-16 (after the Phase 57 + 58 release). Repos: **genesis** (backend + web) and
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

_(filled by genesis-dev)_

## Context manifest

```toml
areas    = ["web-shell", "api"]
adrs     = ["ADR-026", "ADR-027", "ADR-028"]
lessons  = ["L-011", "L-089", "L-090", "L-094", "L-109", "L-123", "L-133"]
code     = ["genesis/genesis/api/system.py", "genesis/web/src/types/system.ts", "genesis/web/src/shared/layout/**", "genesis/web/src/styles/**", "genesis-fleet/genesis_fleet/manager.py"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/58-04-app-shell.md"]
upstream = ["58-04", "58-14"]
```
