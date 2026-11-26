# 56-06 — Home page and navigation brand areas

> **Status:** SPEC-DRAFTED 2026-11-25. Repo: genesis (`web/`). Parent: `specs/phase-56-ui-modernisation.md`. Built by
> **genesis-dev** only after the user approves 56-02 (F5). **Before the build, the spec agent folds in the 56-02
> verdict:** the chosen Home direction (A or B, D10), whether the full chart stays (D11), the primary colour (D15) and
> any changes, all recorded as decisions in 56-01 §5. Until then, §2 describes both directions.

## 1. Data (from 56-05)

- `GET /home`: KPIs and trend, unchanged.
- `GET /applications`: the D12 fields.
- The nav footer and health data from 56-05 §6.

No new client polling beyond today's 15 s Home refresh. The health dot uses the cache in 56-05 §6.

## 2. Home (`web/src/features/applications/ApplicationsPage.tsx`, `features/overview/`)

- **Applications first.** They are the largest block above the fold at 1280 px. There is a grid/list switch, stored in
  local storage. The grid is about 3 per row at 1440 px. The list view shows 10 apps without scrolling at 1080 px of
  height.
- Cards (D12) carry these fields:
  - name
  - release badge
  - regression badge
  - last sync status and time
  - open features
  - stories in progress
  - last activity
  - the UUID in a tooltip
  - the KB counts on a secondary line
  
  The whole card is a link and keyboard focusable.
- Empty, loading and error states keep `EmptyState` and its siblings.
- **Hero:** direction A is a short strip; direction B holds the KPIs. Both carry the greeting, "Add application" and the
  `AppianMark` backdrop, tilted and faint. The mark is `aria-hidden`, tinted from a token at low strength, never over
  text contrast below AA, and drawn without animation when `prefers-reduced-motion` is set.
- **KPIs:** the same 4 metrics with provenance on credits (ADR-032). The range `SegmentedControl` and `AutoRefreshChip`
  move to the rail (A) or the hero (B).
- **Runs over time** sits lower on the page (D11), unless the 56-02 verdict removed it.
- Remove the old `WelcomeHero` and `OverviewSection` layout code that is no longer used. No dead component may stay
  imported.

## 3. Navigation brand areas (`web/src/shared/layout/Sidebar.tsx`, `AppShell.tsx`)

- **Top:** the refreshed Genesis mark and wordmark plus "for Appian".
  - **Wire the health dot:** pass the dev environment and its reachability from `AppShell`. Link it to Settings →
    Environments.
  - Show three states: reachable, unreachable, and no dev environment, which shows "No dev environment" and links to
    add one.
- **Bottom:** a quiet footer with the version (`web/src/version.ts`), an "Update available" pill when there is one
  (linking to the existing update flow), and Kiro sign-in status. When collapsed, show one icon with a tooltip that
  holds all three.
- Fix the `bg-primary/10` uses in `Sidebar.tsx` and `NavRow` with `*-subtle` tokens (L-123). Probe the old page first,
  then the new one.
- Persist the collapse state in local storage. Today it is lost on reload.

## 4. Brand colour (D15, only if the 56-02 verdict picks Appian blue)

- Change only `styles/tokens.css`: `--brand`, `--primary`, `--primary-fg` if needed, the `-subtle` variants, the dark
  theme values and `--grad-brand*`. Use the values recorded in 56-02 As built.
- `GenesisLogo` (`shared/ui/logo.tsx`) and the favicon (`index.html:9-17`) use hard-coded gradients. Point them at the
  new colours.
- Contrast: text on `--primary`, `--primary` on `--bg`, and focus rings must meet WCAG AA in both themes. Record the
  ratios.
- Probe the main pages (Home, Runs, Run Detail, Catalog, Settings, Chat) in both themes after the change (L-090).

## 5. Tests and gates

- Vitest + jest-axe: Home with 0, 1 and 10 apps, both view modes; card fields from the 56-05 fixture (L-011); the nav
  in all three health states and both footer states, expanded and collapsed.
- `npm run lint && npm run typecheck && npm test`, then `npm run build` and commit `web/static/` as separate steps
  (L-089).
- Real-browser screenshots at 1280 / 1440 / 1920 px, light and dark, attached to As built.

## As built

_(genesis-dev fills in.)_

## Context manifest

```toml
areas    = ["web-shell", "observability-credits"]
adrs     = ["ADR-027", "ADR-032", "ADR-049", "ADR-055"]
lessons  = ["L-011", "L-014", "L-015", "L-039", "L-069", "L-089", "L-090", "L-123"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/56-02-mockups.md"]
code     = ["genesis/web/src/features/applications/ApplicationsPage.tsx", "genesis/web/src/features/overview/**", "genesis/web/src/shared/layout/**", "genesis/web/src/shared/ui/logo.tsx", "genesis/web/src/shared/ui/appian-mark.tsx", "genesis/web/src/styles/**", "genesis/web/index.html"]
upstream = ["56-02", "56-03", "56-05"]
```
