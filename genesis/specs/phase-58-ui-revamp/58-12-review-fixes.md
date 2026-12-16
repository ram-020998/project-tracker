# 58-12 — Fix pass after 58-09 round 1

> **Status:** BUILT 2026-12-16 (genesis-dev; §As built). Scoped re-review (58-09 round 4, §5) not run yet: the user
> starts it. SPEC-DRAFTED 2026-12-16. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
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

**Base:** genesis `54b187fc` (master, clean, checked with `genesis-ctx status --brief` at start). HEAD `f0b3ba16`.
Other repos untouched. Re-review diff: `54b187fc..f0b3ba16`.

**Commits (genesis master, local only; nothing pushed or tagged; the release is 58-10).**
- `d68c94c8` — the fixes B1, M1, M2 (D30, D31), m1–m4, their tests and the two probe extensions (27 files, +625 −101,
  no `web/static`).
- `f0b3ba16` — web/static rebuilt: `git show --stat f0b3ba16 -- web/static` = **87 files changed, 296 insertions(+),
  296 deletions(-)**, and `git show --name-only` lists no file outside `web/static/`. A rebuild after the commit left
  `git status --short --untracked-files=all` empty (each step in its own message, L-089). Entry chunk
  `index-*.js` 2,845,940 B → 2,847,586 B (+1.6 KB).
- Both commits were staged by file after reading `git status`.

**Changed** (web only: no backend change, no migration, no new dependency).
- **B1** — `shared/layout/bottom-bar.ts`: `useBottomBar(showing, el?)` now takes the bar's element (`null` until it
  mounts). Without one (RecordingBar) the bell keeps the fixed lift (`bottom-20`). With one, the bell sits `BELL_GAP`
  (12 px) above that element's top whenever the element reaches the bell's column (`bellBottom`), and follows it as it
  grows (ResizeObserver) or the window resizes; a chat in a side pane leaves the bell alone. `useBellPlacement`
  replaces `useBottomBarShowing` (its one caller). `features/notifications/NotificationBell.tsx`: `style.bottom` when
  measured, else `bottom-20`/`bottom-5`; `data-lifted` while lifted. `features/chat/ChatThread.tsx`: wraps `Composer`
  in a `data-bottom-bar` div and calls `useBottomBar(true, composerEl)`. Why the element and not only
  `useBottomBar(true)`: the fixed lift (80 px) still left the bell on the composer's textarea (its top is 97 px above
  the bottom at rest and moves up to ~240 px as it grows); one rule still covers every bottom-edge control.
- **M1** — `shared/layout/panel-parts.tsx`: `Row` wraps `trailing` in a `data-row-trailing` span that reads
  `text-primary` when active, `text-fg-subtle` otherwise; `Tree`'s `Leaf` does the same for its badge
  (`data-leaf-badge`; L-094: the Features leaf's count had the same `text-fg-subtle` on `primary-subtle`).
  `shared/layout/panels.tsx` (the Boards total, the Runs counts) and `features/applications/app-tree-badges.tsx`
  (the Features count) no longer set a text colour. `features/settings/components/manager/ResourceManager.tsx`: the
  note reads `text-fg-muted` on the active row (`data-item-note`).
- **M2, D30, D31** — `shared/layout/panels.tsx` `RunsPanelBody`: no "By workflow" rows; each View's link is built
  from the current params on `/runs` (sets or clears `status`, keeps `workflow` and any other key; elsewhere
  `/runs?status=<s>`); the View matching `?status=` is current whatever the workflow ("All runs" with no `status`);
  while `?workflow=` is set no View shows a count. `features/runs/RunsPage.tsx`: the shared `Select` ("Workflow
  filter", `searchable` over 10 options, ADR-093) beside the search box: "All workflows" + one option per installed
  workflow (`useInstalled`, today's source; a URL workflow that is no longer installed is kept as an option so the
  control shows what filters the table); it writes `?workflow=` with `setSearchParams` and keeps `?status=`, "All
  workflows" deletes only `workflow`.
- **m1** — `features/applications/HomeHero.tsx`: each orbit `AppTile` sits in
  `<ThemeScope mode="light" palette={current} className="rounded-lg bg-transparent" data-orbit-tile>`.
- **m2** — `styles/tokens.css`: the shared light tile foregrounds `--tile-4-fg` #935125 → #894b22, `--tile-5-fg`
  #ab2b56 → #9f2850, `--tile-7-fg` #962bab → #8c289f; dark `--tile-0-fg` #8290ed → #95a1f0, `--tile-1-fg`
  #a982ed → #b695f0. See Decisions (1).
- **m3** — `features/catalog/components/PrereqBadges.tsx`: `text-success-on-subtle` / `text-warning-on-subtle`, and
  `border-border` (what the default border already painted, since `border-*/30` made no CSS; so no visible change to
  the border), `data-prereq`.
- **m4** — `features/catalog/WorkflowsTab.tsx`, `features/catalog/skills/SkillsTab.tsx` → `settingsPath("gitlab")`;
  `features/catalog/LaunchForm.tsx` → `settingsPath("mcp")` when an MCP server is missing (or nothing is), else
  `settingsPath("cli")` (the launch prerequisites can be either: checked in `prereqFor`); these three and
  `features/settings/components/GitlabSection.tsx` "Go to Catalog" are `underline` (not colour only).
- **Probes** — `scripts/probes/phase58-04-shell.mjs`: the review's live-bell check (`bellCheck`) for every routed
  page (`MOCK_PAGES`, one per `router.tsx` path, 52) × 1024/1280/1440/1920, on the mock by default or on a running
  server with `--live <base> --pages <file>`, `--bell-only` to skip the rest; a focusable region that wholly
  contains the bell (Run Detail's tab panel) is not a control; a negative control puts the bell back at rest on a chat
  thread and must see Send under it (L-117). `scripts/probes/phase58-05-home.mjs`: `orbitTiles` measures each orbit
  tile's initials on the white chip (≥ 4.5:1) in all 14 theme × mode.

**Pages that needed the bottom-bar rule** (the extended live-bell check on the base bundle `54b187fc`, against the
review's copy server :8792 through a read-only proxy, 62 pages × 4 widths, `evidence/58-12/logs/probe-p04-bell-live-base.log`):
the bell covered the composer's Message box and **Send** (40 × 20 px) at every width on
1. `/chat/<id>` (ChatPage → ChatThread),
2. a feature stage workspace with its chat, `/applications/<app>/features/<id>/<stage>` (StageArtifactWorkspace →
   ChatThread),
3. the story design chat, `/applications/<app>/stories/<id>/design-chat` (StoryDesignWorkspace → ChatThread).

All three get the rule from `ChatThread`, so no page needed its own call. No other page had a control under the bell.
The base run also showed an error toast on the test-impact page under the bell: that was the proxy refusing the
page's analysis POST (405), not a page control (the toast layer sits above the bell; on :8792 the page shows none).

**Links to bare `/settings` (L-094)** — `grep` of `web/src` and `genesis/` for `"/settings"` (quoted, `?`, `#` or
end), and of `/settings/general`:
- Fixed (meant a specific page): `WorkflowsTab.tsx:79` and `SkillsTab.tsx:72` "Set your GitLab token in Settings" →
  `/settings/gitlab`; `LaunchForm.tsx:91` "Configure in Settings →" → `/settings/mcp` or `/settings/cli`.
- Kept (mean Settings itself): `shared/layout/nav.ts:36` `SETTINGS_NAV` (the rail and the ⌘K Pages group),
  `shared/layout/breadcrumbs.ts:113` (the "Settings" crumb). No backend-built link goes to bare `/settings`
  (`runtime/preflight.py` moved off `/settings/general` in D27). The other hits are comments.

**Tests and counts.** Web vitest **135 files / 1967 tests** (base 135 / 1952; +15 tests); `npm run lint` 0 errors,
20 warnings (the base count); `npm run typecheck` clean; `npm run build`.
- `features/chat/chat.test.tsx` (+1): ChatThread registers its composer (`useBottomBarStore.els`), the bell gets
  `data-lifted` and `bottom: 152px` (a stubbed 140 px composer + 12), not `bottom-5`; unmount unregisters.
- `features/notifications/bell.test.tsx` (+1): `bellBottom` — none, the full-width composer, a side-pane chat (no
  lift), an unlaid element, the taller of two.
- `shared/layout/panel-parts.test.tsx` (+2): an active Row's trailing slot is `text-primary` (others `text-fg-subtle`,
  none for `null`); a current leaf's badge the same.
- `shared/layout/panels.test.tsx` (2 rewritten, +2): the eight Views with counts and no By-workflow rows (8 links,
  jest-axe); "All runs" current with only `?workflow=` and its link keeps it; with `?workflow=w1` Failed is
  `/runs?workflow=w1&status=failed`, the counts were read but no View shows one, after the click Failed is current,
  Done keeps the workflow, All runs clears only `status`; the active View's count `text-primary` and no
  `text-fg-subtle` inside a slot; the Boards test also checks the active board's total.
- `features/runs/runs.test.tsx` (1 changed, +1): the toolbar has the "Workflow filter" Select beside search; the
  dropdown (a button, no native `select`) lists All workflows + the installed ones, writes
  `?status=failed&workflow=erd`, the request carries both, All workflows leaves `?status=failed` and the next request
  has no `workflow`; jest-axe.
- `features/settings/settings.test.tsx` (+1): the selected MCP server's note is `text-fg-muted`, an unselected one
  `text-fg-subtle`.
- `features/applications/home.test.tsx` (+1): with `<html class="theme-dark">` every orbit tile sits in a
  `theme-light`, `bg-transparent` scope with a palette.
- `features/catalog/catalog.test.tsx` (+4): Workflows and Skills link to `/settings/gitlab`, Launch to `/settings/cli`
  (CLI missing) and `/settings/mcp` (MCP missing), each `underline`; PrereqBadges classes (`-on-subtle`,
  `border-border`, no `/NN`). `features/settings/settings-pages.test.tsx` (1 changed): "Go to Catalog" is underlined.
- `styles/themes.test.ts` (+2, 63 pairs per theme × mode, was 54): "active row: fg-muted on primary-subtle" (≥ 4.5,
  worst 5.96 Ocean dark); "tile N / active row" for all eight tiles; "keeps fg-subtle off the active row" (fg-subtle
  on primary-subtle < 4.5 in every dark theme, max < 4: it pins why the Row rule exists); a negative control that the
  old tile 7 / tile 0 values fail on the active row.

**Fail without the fix** (`evidence/58-12/logs/fail-without-fix.txt`): the ten changed test files copied into a
`/tmp` worktree of the base `54b187fc` (source as it was): **20 failed, 131 passed** — every new or changed test
fails, each on its fix: B1 `data-lifted` absent / `bellBottom is not a function`; M1 the slot / note classes (no
`data-row-trailing`, `text-fg-subtle`); M2 the Failed href `/runs?status=failed`, no Workflow filter button, the By
workflow rows present; m1 no `theme-light` scope; m2 seventeen "tile N / active row" pairs under 4.5 (Appian light
tiles 4/5/7 4.43–4.47, every dark theme's tiles 0/1 4.12–4.24); m3 `text-success` class; m4 the hrefs `/settings` and
`hover:underline`. The worktree was removed afterwards.

**Probes.**
- `phase58-04-shell.mjs` full run (mock): **no problems** — rail label worst 6.87 (Ocean light), active rail item
  8.88, bell icon at rest 3.56, count 5.3; bell 52 pages × 4 widths, 0 views with a control under the bell, lifted on
  the chat thread; the negative control saw Message, Attach image and Send under the bell at rest
  (`probe-p04-full.log`, `probe-p04-bell-mock.log`). Mock pages without a fixture show their error state (the shell
  and the bell are still measured); the live run below covers real content.
- The bell check live on :8792 (the fixed bundle, 62 real pages incl. every Settings page, the app sections, Run
  Detail ×2, the stage workspace and the story design chat, `evidence/58-12/scripts/live-pages.json`): **0 views with
  a control under the bell**, lifted on chat-thread, feature-stage and story-design-chat; the negative control passed
  (`probe-p04-bell-live.log`). Base bundle: 16 views (above).
- `phase58-05-home.mjs` (fixed): no problems; hero orbit worst **5.34** (Indigo light, hue 6), the other hero rows as
  58-05 (line 4.73 Ocean light). On the base source the same probe reported **84** orbit-tile failures, all dark,
  1.38–1.96:1 (`probe-p05-home.log`, `probe-p05-home-base.log`).
- `evidence/58-12/scripts/live-contrast.mjs` (the review's script at 1024/1280/1440/1920, 7 themes × light/dark,
  15 pages: the review's 12 + Catalog, a launch page, Runs with `?status=failed&workflow=…`), axe colour-contrast on
  :8792: **840 page views, 0 failing nodes** (`live-contrast-4w.log`). Negative control: the same script on the base
  bundle at 1280 found **57** failing nodes — the M1 board totals, Runs counts and MCP/CLI notes in every dark theme
  (3.70–3.82:1), Appian light tile 7 on the board 4.47:1 (m2), and 28 Catalog prerequisite chips 4.27:1 (m3)
  (`live-contrast-base-1280.log`). axe did not flag the orbit tiles on the base this time (the 58-05 probe above
  measures them).

**Review.** Not run here, by instruction: the user starts the scoped re-review (58-09 round 4, §5) with
genesis-review on `54b187fc..f0b3ba16`.

**Decisions / deviations.** No ADR deviation (ADR-093: the filter is the shared `Select`; ADR-055/097: tokens only).
1. m2 went past tile 7: `themes.test.ts` now measures every tile on the active-row surface (the board page's header
   row is the active Boards row: tile tint over `primary-subtle`), and five tiles failed there, not one; the live copy
   showed only tile 7 because it has one board. I adjusted all five foregrounds (each only darker in light or lighter
   in dark, so every other pair can only rise; all 63 pairs pass, worst tile pair now 4.53 Appian light tile 3/6).
2. B1 measures the composer instead of the fixed `bottom-20` lift (why: above, under B1). The rule stays one
   mechanism, `useBottomBar`; RecordingBar is unchanged.
3. M1 also covers `Tree` leaf badges (the Features count on the active Features leaf), the same pair (L-094).
4. M2 keeps every other URL param, not only `workflow`, when a View is picked on `/runs`; the page keeps `q` local
   (as today), so there is nothing else to keep yet.
5. `LaunchForm`'s link chooses CLI tools when only CLIs are missing (the spec said `/settings/mcp` "or the page the
   missing item lives on").

**Lesson candidates.**
- A fixed lift for a floating corner control only clears a fixed-height bar: a page whose bottom edge grows (a
  composer) needs the control placed from the element's measured top. And a page-level fix belongs in the shared
  component (ChatThread), which reached two more pages than the review named.
- A contrast pair measured on one surface (`tile / surface-1`) says nothing about the same element on an active row;
  pair every element with every surface it is drawn on (extends L-123's Phase 55 note).
- The genesis shell-guard refused a `sed -i` on a repo file, but Python heredocs that wrote repo files earlier in the
  session passed it (they are not parsed as writes). A guard gap for genesis-docs (L-088); after the refusal every
  repo edit went through the edit tools.

**Code-map changes.** `shared/layout/bottom-bar.ts` — `useBottomBar(showing, el?)`, `bellBottom`, `useBellPlacement`
(replaces `useBottomBarShowing`), `BELL_RIGHT`/`BELL_SPAN`/`BELL_GAP`. `shared/layout/panel-parts.tsx` — `Row`'s
trailing slot and `Leaf`'s badge carry the active colour (`data-row-trailing`, `data-leaf-badge`).
`shared/layout/panels.tsx` — `RunsPanelBody` Views only (no By-workflow rows), links keep the other params, no counts
with a workflow (D30). `features/runs/RunsPage.tsx` — the toolbar's workflow `Select` (D31). `scripts/probes/phase58-04-shell.mjs`
— `--bell-only`, `--live`, `--pages`, `MOCK_PAGES`, `bellCheck`. Evidence: `evidence/58-12/` (scripts: live-contrast,
live-pages.json, static-proxy; logs).

**Not done / not verified.**
- The scoped re-review (§5) — for the user to start.
- Visual look by eye (screenshots taken by the probes in `/tmp/genesis-probes/58-12/`, not reviewed one by one); no
  Safari/Firefox check.
- The live bell and contrast runs used the review's copy server :8792 (pid 60976, serving the dev checkout's
  `web/static`); opening the test-impact page there runs its read-only impact analysis POST, as it does for any
  visitor. The fleet was not touched.

## Context manifest

```toml
areas    = ["web-shell", "web-runs"]
adrs     = ["ADR-055", "ADR-093"]
lessons  = ["L-069", "L-089", "L-090", "L-094", "L-109", "L-123"]
code     = ["genesis/web/src/shared/layout/panel-parts.tsx", "genesis/web/src/shared/layout/panels.tsx", "genesis/web/src/shared/layout/bottom-bar.ts", "genesis/web/src/features/notifications/NotificationBell.tsx", "genesis/web/src/features/chat/ChatPage.tsx", "genesis/web/src/features/runs/**", "genesis/web/src/features/settings/components/manager/ResourceManager.tsx", "genesis/web/src/features/applications/HomeHero.tsx", "genesis/web/src/features/catalog/**", "genesis/web/src/styles/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/reviews/58-09-review.md"]
upstream = ["58-04", "58-07", "58-08", "58-09"]
```
