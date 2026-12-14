# 58-03 — Colour themes, Light/Dark/System and the shared page parts

> **Status:** SPEC-DRAFTED 2026-12-03. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
> **genesis-dev** after 58-02. The visual reference is `dev-mockups/shared/tokens.css` (the `html[data-palette]`
> block, the `--rail-*` tokens) and the mockup's `Box`, `PageHead`, `TH`, `Chips`, `Empty`, `Result`, `Badge`,
> `HealthIcon`. Implements ADR-097 (draft, `adr-drafts.md`).

## 1. Tokens (`web/src/styles/tokens.css`, `tailwind.config.ts`)

- Add the theme list as data in one place, `web/src/styles/themes.ts`: `id`, `name`, `note`, `brand`, `rail`, and the
  optional overrides 58-01 §6.1 needs. Ids and names: indigo (Indigo, the default), appian, ocean, forest, plum, ember,
  graphite; the notes are the mockup's (`kit.js` `PALETTES`). The tokens file gets one `html[data-palette="<id>"]`
  rule per theme, generated from or checked against that list by a test (one home, L-109).
- Add the rail tokens exactly as the mockup: `--rail`, `--rail-bg`, `--rail-fg` (white 66 %), `--rail-label` (white
  62 %), `--rail-hover` (white 8 %), `--rail-active` (`color-mix(brand 55 %, rail)`), `--rail-line` (white 9 %); in
  `.theme-dark` the rail goes one step deeper (`rail 72 % + black`) and the active item mixes 50 % (D20 (2)). Expose
  them as Tailwind colours (`rail`, `rail-fg`, …) so components never write `var(--rail-…)` by hand.
- Add the hero tokens the mockup builds from the brand: the three-layer `--hero-bg` gradient and the dot pattern, as
  CSS custom properties and utility classes (`.hero-bg`, `.hero-dots`), so the Home hero (58-05) re-themes with the
  brand.
- Add `--float-bg` / `--float-border` for the faint resting state of the bell (`.float-light`, 58-04).
- **Fix the contrast failures (58-01 §6.1):** Appian's dark active row (3.96:1), Ember's light active row (4.48:1),
  and check Graphite's light row (4.50:1). Adjust the theme's brand or its dark-primary mix, not the theme list
  (D20 (10)); record the final values and ratios in As built. Every theme × mode must give ≥ 4.5:1 for: white on brand,
  rail labels on the rail, dark primary-fg on primary, text-primary on primary-subtle over surface-1, white on the
  rail's active item.
- **Fix the badge tones (folded from Phase 57, 57-20 deviations 17–18):** the shared `Badge` reads 4.16:1 (warning)
  and 4.27:1 (success) in light mode, on about 330 badges. The restyled `Badge` (§3) must give ≥ 4.5:1 for every tone
  (primary, info, success, warning, danger) in every theme × mode; adjust the tone's text colour or its `-subtle` tint,
  measured on surface-1 and surface-2. Close the backlog item in As built.
- Keep `--brand-secondary`, the status colours and the surfaces as they are (ADR-055: light stays the default).
- `--primary-subtle` stays the tint for active states (L-123: no `bg-primary/NN`).

## 2. The appearance store (`web/src/stores/theme.ts`, `web/index.html`)

- `mode: "light" | "dark" | "system"` (stored in `genesis.theme`, values unchanged for light/dark so an existing
  choice survives; add `system`) and `palette: <theme id>` (new key `genesis.palette`, default `indigo`; an unknown
  stored id falls back to indigo).
- With nothing stored, `mode` is `system` (today's behaviour: the OS decides).
- `system` listens to `matchMedia("(prefers-color-scheme: dark)")` `change` and re-applies live (58-01 §6.2); the
  listener is removed when the mode leaves `system`.
- `toggle()` (the rail button) switches the *resolved* theme to the other of light/dark and stores that explicit mode
  (D4).
- The pre-paint script in `index.html` applies both `theme-light|theme-dark` and `data-palette` before first paint,
  and sets `<meta name="theme-color">` from the resolved theme's background. Keep it in step with the store by one
  shared list of keys and defaults (a test reads both).
- No backend setting (D4).

## 3. The shared page parts (D10, ADR-097)

Evolve today's primitives; add a part only where none exists. The set, each with its mockup reference:

| Part | Today | Mockup reference | Result |
|---|---|---|---|
| Page container | `shared/layout/Page.tsx` (`max-w-[1400px]`) | `mx-auto max-w-[1160px] px-8 pb-16`, top pad `pt-9` (`pt-6` on Home) | `Page` takes the mockup's width and padding |
| Page header | `Page` title/subtitle/actions | `PageHead` / `SetHead`: breadcrumb (xs, chevrons) → `h1` 2xl semibold → description (sm, `max-w-2xl`) → actions right | `PageHeader` with `crumbs`, `title`, `description`, `actions`; the only `h1` source |
| Section box | `SectionCard`, `Card` | `Box`: `rounded-xl border bg-surface-1`, optional 44 px header with title + action | `SectionBox` (or `SectionCard` restyled) |
| Table | `DataTable` | `TH`: 11 px uppercase tracking-wider fg-subtle header, `divide-y` rows, `hover:bg-surface-2`, `py-2.5/3` cells | `DataTable` restyled; every table uses it |
| Filter chips | `SegmentedControl` | `Chips`: `h-7 rounded-md px-2.5 text-xs`, active `bg-surface-1 shadow-e1` | `SegmentedControl` restyled (stays the only filter style, Phase 56 D8) |
| Empty state | `shared/feedback/EmptyState` | `Empty`: dashed border box, 44 px icon tile, title, body, optional primary CTA | `EmptyState` restyled |
| Health / result marker | `HealthDot`, `StatusPill` | `HealthIcon` (a shape per tone, WCAG 1.4.1) + `Result` (icon + label) | `HealthIcon` + `ResultLabel` |
| Badge | `Badge` | `Badge`: rounded-full 11 px, `-subtle` bg + tone text | `Badge` restyled |
| Buttons | `Button` | `Btn`: h-9, rounded-lg, primary / outline | `Button` sizes and variants match |
| Switch | `Switch` | `Switch`: h-5 w-9, primary when on | `Switch` restyled (never the mockup's hand-made one) |
| Stat tile | `MetricCard` | Overview tiles: xs label, 2xl semibold tabular value, clickable | `StatTile` (or `MetricCard` restyled) |
| Kbd, app tile, Genesis mark | `GenesisMark` | `Kbd`, `AppTile` (hue from the name), `GenesisMark` on `grad-brand` | `Kbd`, `AppTile` (hues from a token list, not raw `hsl`, ADR-097), `GenesisMark` |

Motion utilities from the mockup (`anim-in` fade-up, `anim-drawer`, `live-dot`, `progress-live`) live in
`styles/index.css` beside today's, all disabled under `prefers-reduced-motion` (D20 (9)).

## 4. The consistency guard (ADR-097)

A Vitest (or ESLint rule, the dev's choice, recorded) that scans `web/src/features/**` and fails on:
- an `<h1>` outside `PageHeader`;
- a `<table>` not rendered through `DataTable`;
- a hard-coded colour: hex, `rgb(`/`hsl(` literals, or Tailwind palette classes (`bg-emerald-300`, `text-white/…`
  on surfaces) outside `styles/` and `shared/ui/`; `/dev/**` exempt;
- a page component that does not render `Page`.
Each rule has a positive and a negative case (L-088's bypass + positive corpus); the allow-list is in one file with a
reason per entry. Pages not yet migrated at this sub-spec are on the allow-list with "58-0x"; the list must be empty
at 58-09.

## 5. Tests and gates

- Store: every mode transition (light → system → toggle), OS change while in system, unknown palette id, the
  pre-paint script and the store agree (a test executes the script in jsdom).
- Theme list ↔ tokens parity; contrast unit test over the list using the same formula as 58-01 §6.1 (luminance of the
  token values), failing below 4.5:1.
- jest-axe on every restyled part; the `/dev` KitchenSink shows every part in every theme (a theme picker on the page).
- `npm run lint && npm run typecheck && npm test`, then `npm run build` and commit `web/static/` as separate steps
  (L-089).

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-055", "ADR-093"]
lessons  = ["L-014", "L-069", "L-088", "L-089", "L-094", "L-109", "L-123"]
code     = ["genesis/web/src/styles/**", "genesis/web/src/stores/theme.ts", "genesis/web/index.html", "genesis/web/tailwind.config.ts", "genesis/web/src/shared/ui/**", "genesis/web/src/shared/layout/Page.tsx", "genesis/web/src/shared/feedback/**", "genesis/web/src/dev/KitchenSink.tsx"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md", "tracker:dev-mockups/shared/tokens.css", "tracker:dev-mockups/b-rail-and-panel.html"]
upstream = ["58-02"]
```
