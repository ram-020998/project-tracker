# 56-06 — Home page and navigation brand areas

> **Status:** SPEC-DRAFTED 2026-11-25; the 56-02 verdict is folded in (2026-11-26: D16, D17, D18, D23, D25). Repo:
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

_(genesis-dev fills in.)_

## Context manifest

```toml
areas    = ["web-shell", "observability-credits"]
adrs     = ["ADR-027", "ADR-032", "ADR-049", "ADR-055"]
lessons  = ["L-011", "L-014", "L-015", "L-039", "L-069", "L-089", "L-090", "L-094", "L-123"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/56-02-mockups.md"]
code     = ["genesis/genesis/api/skills.py", "genesis/genesis/lint/**", "genesis/web/src/features/applications/ApplicationsPage.tsx", "genesis/web/src/features/overview/**", "genesis/web/src/shared/layout/**", "genesis/web/src/shared/ui/logo.tsx", "genesis/web/src/shared/ui/appian-mark.tsx", "genesis/web/src/styles/**"]
upstream = ["56-02", "56-03", "56-04", "56-05"]
```
