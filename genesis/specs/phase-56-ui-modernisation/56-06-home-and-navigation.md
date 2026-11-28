# 56-06 — Home page and navigation brand areas

> **Status:** BUILT 2026-11-28, review SHIP (see As built). SPEC-DRAFTED 2026-11-25; the 56-02 verdict is folded in (2026-11-26: D16, D17, D18, D23, D25). Repo:
> genesis (`web/`). Parent: `specs/phase-56-ui-modernisation.md`. Built by **genesis-dev** after 56-03 and 56-05. The
> approved drawing is the reference: `web/src/dev/mockups/phase56/home.tsx` (Home A and the card) and `nav.tsx` (the
> mark-panel footer) at genesis `94ed1174`. 56-02 As built lists the screenshots.

## 0. Carry-overs (backend)

1. **D36:** `GET /skills/{id}` (`genesis/api/skills.py`) returns the same protection fields as the list items (`system`,
   `required_by`, `protected_reason`, `unknown_workflows`), computed by the same `system_skill_requirements()` reader
   (L-039, L-109). Add a test that the single get equals the matching list item for a declared skill, a free skill and
   an unknown-workflow case. Update the contract row and fixture (L-011).
2. **D37:** `genesis.lint.check_declared_skills` also requires the `skills` list to be sorted, with no duplicates, so
   that `genesis test-workflow` and library CI apply one rule. Add a positive and a negative case (L-088). Check that the
   56-11 library (genesis-workflows `b4990ba`) still passes `ci/validate_library.py` against this genesis checkout.

Gates: pytest + ruff.

## 1. Data (from 56-05)

- `GET /home?days=<1|7|30|all>` (D25): the KPIs and the trend for the chosen range.
- `GET /applications`: the D12/D16 fields.
- The nav footer and health data from `GET /system/shell-status` (D28; `{dev_env, update, kiro: {signed_in, email}}`,
  cached 60 s on the server).

No new polling beyond today's 15 s Home refresh. The health dot uses the 56-05 §6 cache.

## 2. Home, direction A (`web/src/features/applications/ApplicationsPage.tsx`, `features/overview/`)

- **Hero strip (D16):**
  - About 188 px high (`min-h-[188px]`, `py-8`).
  - It holds the greeting, "N applications · M need attention" and **Add application**.
  - The whole `AppianMark` (140 px, −12°) sits at the strip's start, behind the greeting and fully inside the strip. It
    is `aria-hidden`, `text-primary` at low opacity on `grad-brand-soft`, and has no animation under
    `prefers-reduced-motion`.
  - Text never sits on the mark at under AA contrast. Keep the probe check from 56-02 that the mark's rotated box lies
    inside the strip.
- **Applications:**
  - The left column takes most of the page. The grid is **3 cards per row at every width** (`grid-cols-3`).
  - A grid/list switch is stored in local storage. The list view shows all 10 apps without scrolling at a viewport
    1080 px high.
  - The card is as drawn and shows only 56-05 §4's fields. The name is the card's link and has the header row to itself
    (two lines, then clipped).
  - Next come release and regression on a wrapping row. Regression shows every status: passed, failed, error, blocked,
    running. Either extend `RegressionBadge` with an opt-in prop or use a card-local badge; don't change the
    Application page's badge behaviour by accident.
  - Then: open features, stories in progress, "Last activity <time>", and the last sync status and time.
  - The KB counts sit on a secondary line, with the UUID copy button and the UUID in its tooltip.
  - Card states: at rest, hover, keyboard focus, sync failed, syncing, never synced.
- **"At a glance" rail:**
  - The range `SegmentedControl` (Today / 7 Days / 30 Days / All, default 7 Days) drives `GET /home?days=` (D25).
  - The 4 KPI tiles follow the range, and their labels name the window. Credits carry provenance (ADR-032).
  - The runs sparkline follows the range too, with hourly, daily or weekly buckets as the API returns them.
  - `AutoRefreshChip` stays.
- **The full "Runs over time" chart leaves Home (D17).** Remove `TrendSection` and anything else only Home used for it.
  Remove the old `WelcomeHero` / `OverviewSection` layout code that is no longer used, so no dead component stays
  imported. If `TrendChart` has no other user, keep it in `shared/ui` but drop its lazy import from Home (L-015).
- Empty, loading and error states keep `EmptyState` and its siblings.

## 3. Navigation brand areas (`web/src/shared/layout/Sidebar.tsx`, `AppShell.tsx`) (D13, D18)

- **Top:**
  - The Genesis "G" drawn on the token gradient (`grad-brand`, so it follows the tokens), with the glyph in
    `text-primary-fg` (D23), and the wordmark "Genesis for [a] Appian".
  - **Wire the health dot.** `AppShell` passes the dev environment and its reachability. The line has three states:
    reachable (green dot + name), unreachable (triangle + name in danger) and none ("+ Set up a dev environment"). It
    links to Settings → Environments.
  - The collapsed badge uses the same shapes, so state is never shown by colour alone.
  - `GenesisLogo` (`shared/ui/logo.tsx`) and the favicon (`index.html:9-17`) keep their indigo gradient; indigo stays
    (D23).
- **Footer, the Appian mark panel:**
  - A `--primary-subtle` panel with a `grad-brand` top line and a faint tilted "a" in the right gutter (`pr-16`), so no
    text sits on the mark.
  - It shows the version (`web/src/version.ts`), an "Update · vX" pill when there is one (linking to the existing
    update flow), and the Kiro line ("Kiro · <account>" or "Kiro signed out · Sign in").
  - **Collapsed:** one button showing **only the info icon**, not the "a". Its tooltip and accessible name carry all
    three facts, with a dot when something needs the user.
  - Measure the muted text contrast on the panel in both themes (the 56-02 probe values: 6.87 light / 6.08 dark).
- Persist the collapse state in local storage. Today it is lost on reload.

## 4. Tokens (D23; indigo stays)

- No brand-colour change.
- Add **`--primary-subtle`** to `styles/tokens.css` (10 % primary in light, 18 % in dark, as in the mockup's
  `brand.css`) and a Tailwind colour for it. Use it to replace the `bg-primary/NN` classes that generate no CSS (L-123):
  the Sidebar's active row, `NavRow`, `Badge tone="primary"` (`bg-primary/15`), and every other `bg-primary/NN` the dev
  finds (L-094; list them).
- Probe each page with those components before and after the change.
- Glyphs on `grad-brand` use `text-primary-fg`, not white: the nav mark, the application tile and any other site the
  dev finds. This closes the dark-mode 2.9:1 gap.
- Dark `text-primary` on `grad-brand-soft` is 4.45:1, under 4.5. Don't put body text in that pairing on Home or in the
  nav. List every remaining site in As built for the backlog.

## 5. Tests and gates

- Vitest + jest-axe:
  - Home with 0, 1, 4 and 10 apps, both view modes, 3 per row (class test).
  - Card fields and every regression status from the 56-05 fixture (L-011).
  - The range control calls `GET /home` with each `days` value, and the KPI labels change.
  - No "Runs over time" chart on Home.
  - The nav in all three health states and both footer states, expanded and collapsed; the collapsed button has only
    the info icon.
  - Collapse persists.
- `npm run lint && npm run typecheck && npm test`, then `npm run build` and commit `web/static/` as separate steps
  (L-089).
- Real-browser screenshots at 1280 / 1440 / 1920 px, light and dark, against the 56-02 shots of the same surfaces,
  attached to As built. Reuse `scripts/probes/phase56-mockups.mjs` checks where they apply: the mark inside the strip,
  cards in the first row, footer geometry and contrast.

## As built

**Status:** built 2026-11-28 by genesis-dev; review **SHIP** (no blockers or majors). m1 and m2 done here, n1–n4 fixed
in `1eaf2886`; m3 is genesis-workflows' (below). The fixes after the SHIP were not re-reviewed; they are small, tested,
and every gate is green after them. Repo `genesis` only; genesis-workflows unchanged. No migration. No ADR deviation (the
reviewer agrees). Live acceptance with a real dev environment and Kiro sign-in is the user's (56-09).

### Commits (genesis `master`, local only; not pushed or tagged; base `3280a6da`)

| sha | what |
|---|---|
| `3751fca7` | §0: `GET /skills/{id}` protection fields, the sorted-skills lint, tests, `skills/skill-detail.json` + its web contract test |
| `52e8826f` | Home A, the card, the rail, the nav brand areas, the collapse store, `--primary-subtle` and every replaced site, `scripts/probes/phase56-home-nav.mjs` (no `web/static`) |
| `c6ba60e6` | `web/static` rebuilt (71 files) |
| `1eaf2886` | review fixes m1 (`scripts/probes/phase56-tints.mjs`), n1–n4 |
| `36b95b23` | `web/static` rebuilt for the fixes (69 files) |

Each bundle commit was checked with `git show --stat <sha> -- web/static` in its own call; a fresh build, then a separate
`git status --short --untracked-files=all`, was empty after each (L-089). The reviewer's out-of-tree build of `c6ba60e6`
is identical to `web/static`.

### §0 Backend carry-overs

- **D36:** `api/skills.py` `get_skill` merges `_requirements().protection(id, manifest.source)` into `manifest` (where
  `source` already is; 56-04 review n1). `tests/test_skill_protection.py::test_the_single_get_carries_the_list_items_protection_fields`
  compares the four fields and `source` with the matching `GET /skills` item for a declared skill, a free library skill,
  an authored skill and the unknown-workflow case (and a 404). It records `skills/skill-detail.json`; the web type is
  `SkillProtection` (shared by `SkillInfo` and `SkillDetail.manifest`), checked by `phase56-contract.test.ts` through
  `skillsApi.detail`. The 56-05 contract table has the new `GET /skills/{id}` row.
- **D37:** `lint/contract.py` `check_declared_skills` adds "META 'skills' must be sorted: …, expected …" (the library's
  wording). Duplicates were already the parser's error. The app's reader (`parse_declared_skills`) stays order-free.
  `tests/test_lint.py`: the old "order-free" assertion became a sorted one; the new test has sorted, single and empty
  positives and unsorted and duplicated negatives with their messages (L-088).
- **Library check:** genesis-workflows at `b4990ba`, `../genesis/.venv/bin/python ci/validate_library.py` against this
  checkout: LIBRARY VALIDATION PASSED (19); the skills check passes `skills-declared`, fails `skills-mismatch` and the 7
  wrong declarations (the unsorted case now fails through genesis).

### §2 Home, direction A

- `features/applications/ApplicationsPage.tsx`: the hero (`min-h-[188px]`, `py-8`, `data-probe=hero`), the whole
  `AppianMark` (140 px, −12°, `aria-hidden`, static) at `left-5`, the h1 "Welcome back" / "Welcome to Genesis", "N
  applications · M need attention" (attention = last sync failed, or the newest regression failed or errored) and Add
  application; the applications section with the grid/list switch; the rail. `WelcomeHero`, `Stat`, `LastSyncBadge` and
  the second Add button are gone.
- `features/applications/AppCard.tsx` (new): `AppCard`, `AppGrid` (`grid-cols-3`, no responsive override), `AppList`
  (`DataTable`, row opens the app), `SyncStatus`, `RegressionSignalBadge`, `ReleaseBadge`, the UUID copy button (UUID in
  its tooltip; toast on copy). `app-signals.ts`: `appPath`, `REGRESSION_BADGE` (every status), `needsAttention`. The
  Application page's `RegressionBadge` is untouched (card-local badge, as §2 allows).
- `features/overview/AtAGlance.tsx` (new): the range `SegmentedControl` (default 7 Days) → `useHome(days)`
  (`GET /home?days=1|7|30|all`, `keepPreviousData`, 15 s refresh); 4 KPI tiles whose label names the window the
  response reports (`window.days`: "in the last 24 hours", "in the last 7/30 days", "all time"); credits with
  provenance ("metered", "metered · partial" + `*`, "unavailable" with "n/a"); the sparkline "Runs per hour/day/week";
  `AutoRefreshChip`. `range.ts` holds `RANGES`, `windowPhrase`, `bucketUnit`.
- **Removed (D17):** `features/overview/OverviewPage.tsx` (`OverviewSection`, `MetricsGrid`, `TrendSection`,
  `filterByRange`, `OverviewPage`; no route used it) and its test. `TrendChart` stays in `shared/ui` (the testing
  `PassRateChart` and KitchenSink use it); Home no longer imports it (L-015). `qk.home(days?)` keys per window.

### §3 Navigation

- `shared/layout/NavBrand.tsx` (new) `NavTop`, `NavFooter`; `nav-brand.ts` the paths, `UPDATE_BANNER_ID` and
  `footerSummary`. `shared/ui/logo.tsx` gains `GenesisMark` (the G strokes shared with `GenesisLogo`, on `grad-brand`,
  `text-primary-fg`); `GenesisLogo` and the favicon keep their indigo (`GenesisLogo` now has no app user, only its test).
- Top: reachable = green dot + label; unreachable = `TriangleAlert` + label in danger; none = `Plus` + "Set up a dev
  environment"; each links to `/settings/environments`, with the detail in `title` and screen-reader text. Collapsed, a
  badge link of the same shapes on the mark. Nothing is claimed before `shell-status` loads.
- Footer (mark panel): version (`version.ts`), the "Update · vX" pill (a button that focuses the UpdateBanner's Update
  button; the banner gained `id`, `tabIndex=-1`, `role=region`; with no banner on the page it toasts), "Kiro · <email>" or
  "Kiro signed out · Sign in" (→ `/settings/general`, where `KiroSection` is). Collapsed: one button with only the Info
  icon, `aria-label` and tooltip = `footerSummary` (version, update, Kiro), a dot when an update exists or Kiro is
  signed out; clicking it expands the nav.
- `AppShell` reads `useShellStatus()` (`features/system/hooks.ts`, `staleTime` 60 s, no polling) and passes it to
  `Sidebar` (the `health`/`environment` props are gone). `stores/prefs.ts` gains `navCollapsed` and `homeView` in
  localStorage (`genesis.nav-collapsed`, `genesis.home-view`; unknown values fall back). `GENESIS_TAGLINE` removed (no
  user left).

### §4 Tokens

`--primary-subtle` in `styles/tokens.css` (`color-mix(var(--primary) 10 %)` light, 18 % dark) and `primary.subtle` in
`tailwind.config.ts` (`bg-primary-subtle`). Built CSS: `.bg-primary-subtle{background-color:var(--primary-subtle)}`; no
`bg-primary/` rule exists, before or after.

**Every `bg-primary/NN` replaced (L-094; `grep -rnE "bg-primary/[0-9]+" web/src` outside `dev/` now finds only the
comment in `shared/ui/timeline.tsx:27`):**

| site | before | after |
|---|---|---|
| `shared/layout/Sidebar.tsx` NavRow active, Workbench row active, board sub-tab active | `bg-primary/10` | `bg-primary-subtle` |
| `shared/ui/badge.tsx` `tone="primary"` | `bg-primary/15` | `bg-primary-subtle` |
| `shared/layout/CommandPalette.tsx:174` active item | `bg-primary/10` | `bg-primary-subtle` |
| `settings/components/manager/ResourceManager.tsx:120` custom tier | `bg-primary/15` | `bg-primary-subtle` |
| `run-detail/components/NodeListView.tsx:39` current | `bg-primary/15` | `bg-primary-subtle` |
| `run-detail/components/NodeIterationsDialog.tsx:108` selected | `bg-primary/10` | `bg-primary-subtle` |
| `test-design/TestImpactTab.tsx:110`, `test-design/TestCasePage.tsx:281` chips | `bg-primary/15` | `bg-primary-subtle` |
| `features/StageBuilderPage.tsx:240` icon tile, `:233` drop zone | `bg-primary/10`, `/5` | `bg-primary-subtle` |
| `workbench/BoardColumn.tsx:31` drop target | `bg-primary/5` | `bg-primary-subtle` |
| `applications/business-map/nodes.tsx:9,68` start and capability nodes | `bg-primary/10` | `bg-primary-subtle` |
| `chat/Composer.tsx:228` context bar, `applications/ApplicationDetail.tsx:220` sync progress | `bg-primary/60` | `bg-primary opacity-60` (a fill, not a tint) |

**Glyphs on `grad-brand` now `text-primary-fg`:** the nav mark (`GenesisMark`), `ApplicationDetail.tsx:81` (the
application tile), `chat/ChatPage.tsx:18`. The old Home card tile and footer card are gone; the new card tile is
`grad-brand-soft` with an icon, as drawn.

**Before/after (m1, `scripts/probes/phase56-tints.mjs`, evidence `tints-before/`, `tints-after/`):** each class string
rendered on a surface-1 card in Chromium with its own revision's Tailwind. At `3280a6da` all 17 sites × 2 themes computed
`rgba(0, 0, 0, 0)`, and the Runs "Running" pill (`Badge tone="primary"`) had no background; after, every site renders the
tint (10 % / 18 %, the fills `opacity 0.6`), and text on it is 5.41:1 light / 4.79:1 dark (`text-primary`) or 15.4 / 12.28
(`text-fg`). The Composer bar and the sync progress fill were invisible before and are now drawn. Visual shots: Home and
the nav (below) and Runs (`tints-*/runs-1440-*.jpg`); the drag states, the Chat composer and Application detail were
measured by class, not shot.

**Dark `text-primary` on `grad-brand-soft` (4.45:1):** none on Home or in the nav (the probe measures every hero text).
Remaining sites with body text in that pairing, for the backlog: `chat/SessionList.tsx:49` (the active session row). The
other `grad-brand-soft` + `text-primary` uses are icon tiles (3:1 applies): `catalog/agents/AgentsTab.tsx:35`,
`catalog/components/WorkflowCard.tsx:40`, `catalog/skills/SkillCard.tsx:62`, `features/FeaturesTab.tsx:85`,
`features/FeaturePage.tsx:232`, `shared/ui/metric-card.tsx:23`, `shared/ui/timeline.tsx:28` (a dot), and the new card tile.

**Other opacity modifiers on `var()` colours that generate no CSS (L-123; backlog, not 56-06's scope):** 91 classes, from
`grep -rnoE "(bg|border|ring|text)-(primary|success|warning|danger|info|surface-[123]|fg|fg-subtle|border)/[0-9]+" web/src`
outside `dev/`: about 55 `border-{danger,warning,info,success}/NN` (alert boxes in testing, settings, chat, catalog,
change requests); `border-/ring-primary/NN` (`business-map/nodes.tsx:9,68`, `McpDetail.tsx:107`,
`NodeIterationsDialog.tsx:108`, `BoardColumn.tsx:31`, `Sidebar.tsx:59` hover); `bg-danger/5` (`StoryCard.tsx:35`,
`LifecycleActions.tsx:25`, `TopupPanel.tsx:32`, `LibraryItemPage.tsx:462`); `bg-warning/10` (`VerificationDialog.tsx:48`,
`BusinessMap.tsx:122`, `nodes.tsx:11`); the `bg-surface-N/NN` glass bars (`TopBar.tsx:26`, `RunDetailPage.tsx:190`,
`Composer.tsx:204`, `StageWorkspaceHeader.tsx:19`, `MemoryWorkspace.tsx:38`, `RunGraph.tsx:122`, …); `border-border/60`
and `text-fg-subtle/50` in `StoryCard.tsx`; `border-fg/20`, `border-fg-subtle/40` in `nodes.tsx`.

### Tests

- Backend: `test_skill_protection.py` (+1), `test_lint.py` (+1, one changed).
- Web:
  - `features/applications/home.test.tsx` (new, 14): 1, 4 and 10 apps in a `grid-cols-3` grid with no responsive
    override and the hero count (jest-axe each); the list view (11 rows, stored); empty (EmptyState, no switch, h1);
    the card's fields from the recorded `applications.json` and the UUID only in the tooltip; every regression status,
    sync failed (danger border), syncing, and the attention count; the range calling `GET /home` with `7`, `1`, `30`,
    `all` (never without `days`) and the KPI labels and values changing; partial credits `*`; unavailable "n/a"; no "Runs
    over time" / Recharts on Home; the sparkline with 0, 1 and 3 buckets (no NaN, fails on the old code).
  - `shared/layout/shell.test.tsx` (+17): the three health states expanded and collapsed (link, shapes, names); the G on
    `grad-brand` with `text-primary-fg`; nothing claimed before load; the footer with update + signed in and up to date +
    signed out; the pill focusing the banner, and its toast with no banner; the collapsed footer in three states (one svg,
    not `APPIAN_MARK_PATH`, the dot, the tooltip, expanding); the active row's token; `AppShell` reading shell-status and
    storing the collapse across a remount. jest-axe on each.
  - `stores/prefs.test.ts` (new, 3): defaults, a reload (fresh module) keeping both choices, unknown values.
  - `applications.test.tsx` updated to the new card; `overview.test.tsx` deleted with its page; `phase56-contract.test.ts`
    (+1, the skill detail).
- **Gates** (after `1eaf2886`): backend `.venv/bin/python -m pytest -q -p no:warnings` **2460 passed, 3 skipped** (after
  §0; the later commits are web only); `.venv/bin/ruff check genesis` clean. Web `npm run lint` 0 errors / 20 warnings
  (the baseline; the new files' helpers are in `.ts` files so they add none); `npx tsc --noEmit` clean; `npx vitest run`
  **93 files, 1163 passed**; `npm run build` + clean status.

### Real-browser screenshots (L-090)

`node scripts/probes/phase56-home-nav.mjs --out <dir>` starts Vite from `web/` and answers `/api` with `page.route` (a
URL predicate: the glob `**/api/**` also caught Vite's `/src/lib/api/*.ts` modules) in the recorded shapes, 10 apps in
every card state. Final run: **32 entries, all clean** (evidence `evidence/56-06/`, `result.json`, `probe.log`, JPEGs):

| check | result |
|---|---|
| hero | 188 px at every width, the mark's rotated box inside the strip |
| grid | 3 cards in the first row at 1280 (213 px each), 1440 (267), 1920 (336); nothing spills out of a card |
| list | 10 rows end at 987 px in a 1080 px window (1440 and 1920) |
| page / badges / buttons / headings | no sideways scroll, no wrapped badge, button or heading |
| active nav row | `primary / 0.1` light, `/ 0.18` dark (before: `rgba(0, 0, 0, 0)`, `before/`) |
| hero text (over the tint and, where it overlaps, the mark) | min 5.71 light / 4.69 dark |
| footer muted text on the panel | 6.87 light / 6.08 dark (the 56-02 values); `text-primary` "Sign in" 5.41 / 4.79 |
| nav top | "for Appian" 4.99 dark; dev label ≥ 5.45; the G glyph 6.69 at the dark gradient's middle, 4.29 at its start |
| KPI label | 4.99 dark |

Names: `home-<1280|1440|1920>-<light|dark>`, `home-list-<1440|1920>-*` (1080 high), `home-1app-1440-*`,
`home-4apps-1440-*`, `home-empty-1440-*`, `home-range-{today,30days,all}-1440-*`, `nav-collapsed-1440-*`,
`nav-{unreachable,none}[-collapsed]-1440-*`. Compared with the 56-02 `home-a-1440-light-indigo` and `nav-brand` shots:
the same hero, card, rail, top and footer (the reviewer agrees). The page scrolls inside `<main>`, so each shot is the
viewport. Fixture data only (L-129).

The probe's first runs found three things the drawing did not show, fixed in `52e8826f`:
1. Dark fg-muted text over the hero mark at 16 % measured 4.4:1 → the dark mark is 12 % (4.69).
2. Danger text "need attention" on the dark tint measured 3.85:1 → the count is `text-fg` with a danger triangle (an
   icon, ≥ 3:1).
3. The `AutoRefreshChip` beside the heading wrapped "At a glance" in the 288 px rail → the chip sits at the rail's foot.

### Review

`reviews/56-06-review.md`: **SHIP**. m1 (before/after beyond Home) → `phase56-tints.mjs` above; m2 (the §4 lists) → this
As built; n1 (NaN sparkline), n2 (silent pill), n3 (`ring-white/20` dropped from `GenesisMark`), n4 (the card rings on
`has-[:focus-visible]` only) fixed in `1eaf2886`. **m3, open for genesis-workflows' next change:** delete the now
unreachable sort branch in `ci/validate_library.py:103-105` (and its docstring), so the rule has one home (L-109).

### Decisions / deviations

No ADR deviation. Choices the spec did not fix:
1. The hero mark's dark opacity is 12 %, not the drawing's 16 %, and the attention count is `text-fg` + a danger
   triangle, not danger text: both from measured contrast (§3 above), which the spec ranks above the drawing.
2. The AutoRefreshChip moved to the rail's foot (it wrapped the heading).
3. KPI labels name the window from the response (`window.days`); "Today" reads "in the last 24 hours", because `days=1`
   is 24 hourly buckets, not the calendar day. Success rate has one decimal and duration uses `formatDuration`, as drawn
   (the Overview showed hours).
4. `bg-primary/60` fills became `bg-primary opacity-60`; `bg-primary/5` drop states take the 10 % token. Each was
   invisible before.
5. The Update pill focuses the existing UpdateBanner (the only update flow); Sign in goes to Settings → General; the
   collapsed footer button expands the nav.
6. The skill detail's protection fields live in `manifest`, beside `source`.

### Lesson candidates

1. **A Playwright route glob for an API prefix also matches a dev server's module paths:** `**/api/**` caught Vite's
   `/src/lib/api/client.ts` and the app never booted. Route with a predicate on the URL's pathname.
2. **Measure text over decoration, not only over the surface:** the hero text passed on the tint and failed where it
   crossed the 16 % mark (4.4:1), and danger text failed on the dark tint itself (3.85:1). A mockup's contrast values
   for one pairing say nothing about the text placed over its art (L-123 again, a new case).
3. **A Tailwind opacity modifier on a token that never rendered can hide a missing feature, not only a tint:** two
   progress fills (`bg-primary/60`) had shown nothing since they were written.

### Code-map changes

- `web/src/features/applications/AppCard.tsx` (`AppCard`, `AppGrid`, `AppList`, `SyncStatus`, `RegressionSignalBadge`,
  `ReleaseBadge`), `app-signals.ts` (`appPath`, `REGRESSION_BADGE`, `needsAttention`).
- `web/src/features/overview/AtAGlance.tsx` (`AtAGlance`, `Sparkline`), `range.ts`; `hooks.ts` `useHome(days)`.
  `OverviewPage.tsx` deleted.
- `web/src/shared/layout/NavBrand.tsx` (`NavTop`, `NavFooter`), `nav-brand.ts`; `Sidebar` takes `status`; `AppShell`
  reads `useShellStatus` and the stored collapse.
- `web/src/shared/ui/logo.tsx` `GenesisMark`.
- `web/src/features/system/hooks.ts` `useShellStatus`; `lib/query/keys.ts` `qk.home(days?)`, `qk.shellStatus`.
- `web/src/stores/prefs.ts` `navCollapsed`, `homeView` (+ keys).
- `web/src/styles/tokens.css` `--primary-subtle`; Tailwind `bg-primary-subtle`.
- `web/src/types/skill.ts` `SkillProtection`; `genesis/api/skills.py` detail fields; `genesis/lint/contract.py` sorted rule.
- `scripts/probes/phase56-home-nav.mjs` (Home + nav), `scripts/probes/phase56-tints.mjs` (the tint before/after).
- Backlog: the 91 opacity-modifier classes above; `chat/SessionList.tsx:49`; genesis-workflows m3.

## Context manifest

```toml
areas    = ["web-shell", "observability-credits"]
adrs     = ["ADR-027", "ADR-032", "ADR-049", "ADR-055"]
lessons  = ["L-011", "L-014", "L-015", "L-039", "L-069", "L-089", "L-090", "L-094", "L-123"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/56-02-mockups.md"]
code     = ["genesis/genesis/api/skills.py", "genesis/genesis/lint/**", "genesis/web/src/features/applications/ApplicationsPage.tsx", "genesis/web/src/features/overview/**", "genesis/web/src/shared/layout/**", "genesis/web/src/shared/ui/logo.tsx", "genesis/web/src/shared/ui/appian-mark.tsx", "genesis/web/src/styles/**"]
upstream = ["56-02", "56-03", "56-04", "56-05"]
```
