# 58-12 — Fix pass after 58-09 round 1

> **Status:** SPEC-DRAFTED 2026-12-16. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
> **genesis-dev** from the 58-09 review (`reviews/58-09-review.md` §"Findings" and §8 "Fixes for 58-12"), then a
> scoped re-review by **genesis-review** (§5). Scope fixed by D29; the Runs choices by D30 and D31. Web only; no
> backend change, no migration.

## 1. Scope (D29)

In: **B1**, **M1**, **M2** (with D30 and D31), and the minors **m1–m4**. Out (backlog, filed by genesis-docs at
58-10): m5 (stale Phase 56 probes), m6 (the unused `update` field of `GET /system/shell-status`), m7 (Untrack → Cancel
focus), m8 (Chat and Run Detail without an `h1`), the nits n1–n5. m9 (the ADR-049 draft says v0.87.0) is genesis-docs'
at 58-10. Each fix gets a regression test that fails without it (show it, as in 58-06 and 58-11).

## 2. The blocker and the majors

- **B1 — the corner bell covers Chat's Send.** The bell (40 × 44 px at `right-5 bottom-5`) overlaps the Send button
  on `/chat/<id>` at every width (`evidence/58-09/logs/live-bell.log`).
  - Fix with the existing mechanism, one rule for "a page whose bottom edge holds controls": the Chat thread calls
    `useBottomBar(true)` (`web/src/shared/layout/bottom-bar.ts`) so the bell lifts as it does for Phase 57's
    `RecordingBar`. List every other routed page whose bottom-right corner holds a control (the live-bell check
    below) and apply the same rule to each one it finds (L-094).
  - Tests: a vitest that the Chat thread registers the bottom bar (the bell's lifted class is on); move the review's
    live-bell check (`evidence/58-09/scripts/live-bell.mjs`: no control's box meets the bell's box, after scrolling
    every scroller to its end) into `scripts/probes/phase58-04-shell.mjs` for every routed page.
- **M1 — secondary text on an active row < AA in dark.** Callers pass `text-fg-subtle` into `Row`'s `trailing`
  regardless of `active` (`shared/layout/panels.tsx` Boards totals and the Runs counts), and `ResourceManager.tsx:110`
  does the same for the MCP and CLI list's second line: 3.70–3.82:1 on `bg-primary-subtle` in every dark theme.
  - Fix with one rule in `Row` (`panel-parts.tsx`): when `active`, its trailing slot reads `text-primary` (as its
    `meta` line already does), and callers stop hard-coding `text-fg-subtle`; `ResourceManager` uses `text-fg-muted`
    (or `text-primary`) for the note on the active row.
  - Tests: add "fg-subtle / fg-muted on primary-subtle" pairs to `web/src/styles/themes.test.ts` (≥ 4.5:1 in every
    theme × mode, so the pair fails today for `fg-subtle` in dark and pins the rule); a class test on an active `Row`
    with `trailing`; re-run the review's `live-contrast.mjs` (`evidence/58-09/scripts/`).
- **M2 — the Runs status × workflow combination, D30, D31.** Before Phase 58 the page's status control and workflow
  `Select` set `?status=` and `?workflow=` together; now a View link drops `workflow` and a workflow row drops
  `status`.
  - **D31:** remove the panel's "By workflow" rows. The Runs page gets back a shared `Select` (never a native one,
    ADR-093) in the table toolbar beside search: "All workflows" + one option per installed workflow (today's
    source), writing `?workflow=` and keeping `?status=`; "All workflows" clears it.
  - **Views keep the other key:** each View link is built from the current params — it sets or clears `status` only
    and keeps `workflow` (and `q`, if the page keeps it in the URL); the View matching `?status=` is current whatever
    the workflow (with no `status`, "All runs" is current).
  - **D30:** while `?workflow=` is set, the View rows show no count (they stay links); the table's total is the figure.
    With no workflow, counts as today (`useRunCounts`, `qk.runCounts`).
  - Tests: `panels.test.tsx` — with `?workflow=w1` the Failed link is `/runs?workflow=w1&status=failed`, Failed is
    current after the click, no View shows a count, and there are no "By workflow" rows; `runs.test.tsx` — the
    dropdown writes `?workflow=` and keeps `?status=failed`, the request sends both filters, "All workflows" clears
    only `workflow`; the dropdown is the shared `Select` (axe clean).

## 3. The minors (m1–m4)

- **m1 — the hero orbit's app tiles wash out in dark** (`features/applications/HomeHero.tsx:73-76`: the dark tile
  tokens on the orbit's white chip, 1.95:1). Draw the orbit's `AppTile`s with the light tile tokens (a light
  `ThemeScope` around the orbit) so they read as the mockup in every mode. Test: extend the 58-05 probe's hero check to
  the orbit tiles (≥ 4.5:1 text on the chip in all 14 theme × mode).
- **m2 — Appian light: the board header's tile initials 4.47:1** (tile hue 7 on `/workbench/<app>`). Adjust tile 7's
  light foreground token (all themes share the tiles, so check the change keeps every other pair ≥ 4.5:1). Test: the
  `themes.test.ts` tile pairs cover tile 7 on the board header's surface; add the board header to
  `live-contrast.mjs`'s pages.
- **m3 — Catalog's prerequisite chips 4.27:1 in light** (`features/catalog/components/PrereqBadges.tsx:44`:
  `text-success` on `bg-success-subtle`; `border-success/30` / `border-warning/30` generate no CSS, L-123). Use
  `text-success-on-subtle` / `text-warning-on-subtle` and a `*-subtle` (or `border-border`) border. Test: a class test
  plus the probe.
- **m4 — "Settings" links open Appearance** (D13, D27): "Set your GitLab token in Settings" in `WorkflowsTab.tsx:79`
  and `skills/SkillsTab.tsx:72` → `/settings/gitlab`; "Configure in Settings" in `LaunchForm.tsx:91` →
  `/settings/mcp` (or the page the missing item lives on; check which). These and `GitlabSection.tsx:37` are also axe
  `link-in-text-block` (colour only): add `underline`. Find every other in-app link to bare `/settings` meant for a
  specific page (L-094) and list them in As built. Test: a link-target test per call site.

## 4. Gates

- `cd genesis/web && npm run lint && npm run typecheck && npm test`; then `npm run build`; then commit `web/static/` as
  its own commit and check it with `git show --stat <sha> -- web/static` after the build has settled (L-089). Stage by
  file and look at `git status` before each commit.
- Probes: the extended `phase58-04-shell.mjs` (the bell check on every routed page) and the review's
  `live-contrast.mjs` on the rendered pages, 1024 / 1280 / 1440 / 1920 px, light and dark, all seven themes for the
  contrast part (L-090).
- Commit locally on master; never push or tag (the release is 58-10).

## 5. Scoped re-review (genesis-review, 58-09 round 4)

The diff `54b187fc..<58-12 head>` (or the 58-12 base recorded in As built) only: each fix and its test; re-run the
live rows it touches — **A3** (the bell never covers a control, every page), **A5** (the 14 contrast rows), **A9**
(the Runs filters with D30/D31) — and the checks of §4. Rows already passed stay passed. Record the result in
`reviews/58-09-review.md` as a new round.

## As built

_(filled by genesis-dev)_

## Context manifest

```toml
areas    = ["web-shell", "web-runs"]
adrs     = ["ADR-055", "ADR-093"]
lessons  = ["L-069", "L-089", "L-090", "L-094", "L-109", "L-123"]
code     = ["genesis/web/src/shared/layout/panel-parts.tsx", "genesis/web/src/shared/layout/panels.tsx", "genesis/web/src/shared/layout/bottom-bar.ts", "genesis/web/src/features/notifications/NotificationBell.tsx", "genesis/web/src/features/chat/ChatPage.tsx", "genesis/web/src/features/runs/**", "genesis/web/src/features/settings/components/manager/ResourceManager.tsx", "genesis/web/src/features/applications/HomeHero.tsx", "genesis/web/src/features/catalog/**", "genesis/web/src/styles/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/reviews/58-09-review.md"]
upstream = ["58-04", "58-07", "58-08", "58-09"]
```
