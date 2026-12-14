# 58-03 — Colour themes, Light/Dark/System and the shared page parts

> **Status:** BUILT 2026-12-03 (§6), review SHIP at round 2 (`reviews/58-03-review.md`). Base genesis `5ef4754d`;
> commits `08fbb327`, `18d4f456`, `d7a9779a`, `7bbf3b58` (local, not pushed). Was: SPEC-DRAFTED 2026-12-03. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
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

## 6. As built

**Base (for 58-09's `genesis-ctx check --since`):** genesis `5ef4754d` (58-02's last commit; tree clean on master at
start). Other repos untouched.

**Commits (genesis master, local only; nothing pushed or tagged).**
- `08fbb327` — 58-03: themes, the appearance store and pre-paint script, the tokens, the page parts, the page guard,
  the KitchenSink, tests and the browser probe.
- `18d4f456` — web/static rebuilt from `08fbb327` (88 files, web/static only; `git show --stat` checked, a rebuild
  afterwards left the tree clean, L-089).
- `d7a9779a` — review round 1 fixes (M1, m1–m4, N1, N2, N4).
- `7bbf3b58` — web/static rebuilt from `d7a9779a` (87 files, web/static only; proven the same way).

**Changed (web only; no backend, no migration, no new dependency, D17).**
- New `web/src/styles/themes.ts`: `THEMES` (the one list: id, name, note, brand, rail, optional `darkPrimaryMix`),
  `ColourTheme`, `PaletteId`, `PALETTE_IDS`, `DEFAULT_PALETTE` (`indigo`), `DEFAULT_DARK_PRIMARY_MIX` (62),
  `isPaletteId`, `themeById`, `THEME_COLOR` (`<meta theme-color>` per mode).
- `web/src/styles/tokens.css`: the `:root` knobs gain `--rail` and `--primary-dark-mix`; seven `[data-palette="<id>"]`
  rules (any element, not only `html`); the dark `--primary` is `color-mix(brand var(--primary-dark-mix), white)`;
  `--<tone>-on-subtle` for primary/success/warning/danger/info (tone 85 % + black light, + white dark);
  `--tile-0..7-{fg,bg}` per mode; one block `:root, .theme-light, .theme-dark` with the rail tokens (`--rail-bg`,
  `--rail-fg` 66 %, `--rail-label` 62 %, `--rail-hover` 8 %, `--rail-active` brand 55 % + rail, `--rail-line` 9 %),
  `--hero-bg`, `--hero-dots`, `--float-bg`, `--float-border`; `.theme-dark` deepens the rail (rail 72 % + black,
  active 50 %).
- `web/tailwind.config.ts`: colours `primary|success|warning|danger|info-on-subtle`, `rail` (DEFAULT = `--rail-bg`,
  `fg`, `label`, `hover`, `active`, `line`), `float` (DEFAULT, `border`), `tile-<n>` and `tile-<n>-fg` (`TILE_HUES` 8).
- `web/src/styles/index.css`: `anim-in`, `anim-drawer`, `live-dot`, `progress-live`, `hero-bg`, `hero-dots`,
  `float-light` beside the Phase 27 utilities (the existing global `prefers-reduced-motion` rule stops them all); the
  unused `.metric-value` and its `@layer components` removed.
- `web/src/stores/theme.ts` rewritten (API below); `web/index.html` pre-paint script (mode class, `data-palette`,
  theme colour; `<html>` starts `class="theme-light" data-palette="indigo"`); `app/providers.tsx` calls
  `applyAppearance`. `setTheme` → `setMode` at every caller (CommandPalette, TopBar, AppearanceSection, the
  Phase 54–57 mockup pages, StoryWorkspacePage.test).
- Page parts: `shared/layout/Page.tsx` (rewritten), new `shared/layout/PageHeader.tsx`; `shared/ui/section-card.tsx`
  → `section-box.tsx` (`SectionCard` → `SectionBox` at all callers); `shared/ui/metric-card.tsx` → `stat-tile.tsx`
  (`MetricCard` → `StatTile` at all callers: AppSectionViews, run-detail Timeline, StorageSection,
  design-system.test, KitchenSink); restyled `data-table.tsx`, `segmented.tsx`, `badge.tsx`, `button.tsx` (the
  `asChild` prop and the `@radix-ui/react-slot` import removed; the dependency dropped from package.json),
  `switch.tsx`, `health-dot.tsx` (now draws `HealthIcon`), `shared/feedback/states.tsx` (`EmptyState`, and
  `ErrorState` unchanged); new `health-icon.tsx`, `kbd.tsx`, `app-tile.tsx`, `app-tile-hue.ts`, `theme-scope.tsx`;
  `index.ts` exports them. `dev/KitchenSink.tsx` rebuilt.
- The guard: new `web/src/test/page-guard/scan.ts`, `allow-list.ts`, `web/src/test/page-guard.test.ts`; the token
  resolver `web/src/test/token-css.ts`.
- Probe: new `scripts/probes/phase58-03-themes.mjs`.

**Tests and counts.** Web vitest **115 files / 1529 tests** (base 110 / 1471; +5 files, +58 tests); lint 0 errors,
20 warnings (the base count); `tsc` clean; `npm run build`.
- `src/styles/themes.test.ts` (11): list ↔ `[data-palette]` rules both ways, `:root` knobs = Indigo, knobs set nowhere
  else, both mode classes declare the same tokens (+ a negative control), `THEME_COLOR` = each mode's `--bg`; 45
  contrast pairs × 7 themes × 2 modes from the real tokens through `test/token-css.ts` (WCAG 2.x, 4.5:1 text, 3:1
  icons); the resolver reproduces 58-01 §6.1's Indigo row exactly; a negative control restores the old Ember brand,
  Appian mix and warning text and expects them to fail.
- `src/stores/theme.test.ts` (10): defaults to System following the OS; stored light/dark kept; unknown palette →
  Indigo, unknown mode → System; light → system → toggle → toggle with the OS listener counted 0 → 1 → 0; live OS
  change only while System; `setPalette`; another tab's `storage` event; the real index.html script run in jsdom for
  5 modes × 9 palettes × 2 OS preferences against `resolveAppearance`; storage that throws.
- `src/shared/ui/page-parts.test.tsx` (18, nine jest-axe): every part's behaviour and the mockup look pinned at class
  level; `Button asChild` refused by the type checker.
- `src/dev/KitchenSink.test.tsx` (4, jest-axe): all 14 theme × mode samples in their own scope, every part present,
  the pickers drive the store.
- `src/test/page-guard.test.ts` (15): bypass and positive corpora per rule (h1 6/6, table 4/4, colour 20/20, page 3 +
  4 exemptions), scope and exempt folders, and the real tree = the allow-list with exact counts.
- Changed: `StoryWorkspacePage.test.tsx` (M1 regression: no dashed frame inside the Design document box),
  `memory.test.tsx` / `StoryWorkspacePage.test.tsx` titles.
- Browser: `node scripts/probes/phase58-03-themes.mjs` on Chromium against the real Tailwind build — 420 pairs, no
  problems; it also proves every new utility generates CSS (L-123), the pre-paint script per theme × mode, that each
  ThemeScope sample paints its own rail (14 distinct), and that System follows an OS change live. Screenshots in
  `/tmp/genesis-probes/phase58-03-themes/` (not committed).

**Review.** `reviews/58-03-review.md`: round 1 NEEDS_CHANGES (M1 EmptyState framed by default inside existing boxes;
m1 the scoped-preview test too weak; m2 three colour-rule bypasses and two false positives; m3 allow-list per file, not
per occurrence; m4 unused `@radix-ui/react-slot`; m5 the width drop; N1–N4); round 2 **SHIP** (fixes in `d7a9779a`,
each with a test), on the condition that this As built records m5, m6 and N3 (below).

**Final contrast (from the tokens; the probe's Chromium values agree).** Every pair ≥ 4.5:1 (icons ≥ 3:1).

| Theme | Brand | White on brand | Primary-fg on primary, light / dark | Rail label, light / dark | Active row, light / dark | White on rail active, light / dark | Worst Badge tone, light / dark | Worst AppTile hue, light / dark |
|---|---|---|---|---|---|---|---|---|
| Indigo | #4f46e5 | 6.29 | 6.29 / 6.69 | 7.16 / 7.50 | 5.41 / 4.79 | 10.18 / 11.43 | 4.76 / 4.89 | 4.66 / 4.99 |
| Appian | #2322f0, dark mix 52 % (was 62 %) | 8.21 | 8.21 / 6.69 | 7.31 / 7.57 | 6.85 / **4.79** (was 3.96) | 12.33 / 13.52 | 4.76 / 4.89 | 4.66 / 4.99 |
| Ocean | #0e7490 | 5.36 | 5.36 / 7.39 | 6.87 / 7.35 | 4.67 / 5.18 | 8.88 / 10.15 | 4.76 / 4.89 | 4.66 / 4.99 |
| Forest | #047857 | 5.48 | 5.48 / 7.25 | 7.00 / 7.42 | 4.76 / 5.11 | 9.17 / 10.43 | 4.76 / 4.89 | 4.66 / 4.99 |
| Plum | #7c3aed | 5.70 | 5.70 / 6.89 | 7.29 / 7.56 | 4.91 / 4.91 | 9.84 / 11.07 | 4.76 / 4.89 | 4.66 / 4.99 |
| Ember | #ba3e0c (was #c2410c) | 5.55 | 5.55 / 6.93 | 7.35 / 7.59 | **4.79** (was 4.48) / 4.96 | 9.83 / 11.04 | 4.76 / 4.89 | 4.66 / 4.99 |
| Graphite | #245fe2 (was #2563eb) | 5.51 | 5.51 / 7.17 | 7.36 / 7.60 | **4.78** (was 4.4999) / 5.06 | 9.80 / 10.99 | 4.76 / 4.89 | 4.66 / 4.99 |

Badge tones, worst over every theme × mode × surface-1/surface-2: primary 5.22 (Appian dark, surface-2), success 4.89
(light, surface-2; was 4.27 on surface-1 and 3.80 on surface-2), warning 4.76 (light, surface-2; was 4.16 / 3.70),
danger 4.89 (dark, surface-2; was 4.19), info 5.83, neutral 6.44. `fg-subtle` on surface-1/2 worst 4.61 (dark
surface-2); the HealthIcon tones worst 4.35 (warning, light surface-2; 3:1 required). The 57-20 badge item
(`specs/backlog/phase-57-follow-ups.md` §18) is closed for the shared Badge; its "probe every page at
1280/1440/1920" part moves to 58-09's page probes.

**Guard allow-list (`web/src/test/page-guard/allow-list.ts`, 41 entries; must be empty at 58-09).** By migrating
sub-spec: **58-04** CommandPalette colour (scrim). **58-05** ApplicationsPage h1 + page. **58-06** ApplicationDetail h1;
AnnotatablePreviewDialog, PulledChangeRequests, StageBuilderPage colour (white iframe canvas); StageBuilderPage h1 ×3,
StageWorkspaceHeader h1, TestDesignEntry h1; tables in FeaturePage, StoriesTab, DocumentTable, ObjectWikiTable,
CasesTable, TestCasePage, TestImpactTab, ComposeDialog, ContractForm, ExecutionPage ×2, ExecutionsView, LibraryView,
RegressionView, BindingsCard, PlanPanel, UsersSection, StoryWorkspacePage; StoryDesignChatPage page. **58-07**
RunDetailPage page; ScheduleDetailPage tables ×2. **58-08** CopilotSection table; StorageSection colour (hand-made
scrim). **58-11** WorkbenchPage h1 + page; ChatPage page; MemoryWorkspace h1 + page; CsvTable, SpreadsheetView tables.

**Decisions and deviations.**
1. The guard is a **Vitest** (TypeScript compiler API), not an ESLint rule: the page rule is cross-file (router →
   page file) and the allow-list needs a reason, a sub-spec, an exact count and a stale check per entry. Known gaps,
   listed in `scan.ts`: a tag from a non-literal, a colour or class built by concatenation, a named colour in a style
   object held in a variable, and "#123" written in prose (reads as hex).
2. The badge fix adds `-on-subtle` text tokens instead of changing the tone colours, because §1 keeps the status
   colours as they are; the brands of Ember and Graphite and Appian's dark mix fix the active row (§1).
3. Rail, hero and float tokens are declared on every mode class and the palette rules match any element, so
   `ThemeScope` previews are drawn by the real tokens (built here for 58-08).
4. Renames rather than parallel parts: `SectionCard` → `SectionBox`, `MetricCard` → `StatTile` (restyled to the
   mockup's tile, gaining `onClick`/`to`). `HealthDot` keeps its API and now draws `HealthIcon` (a shape per state).
   `StatusPill`/`StatusDot` unchanged. `Page` keeps `subtitle` as a deprecated alias of `description` (19 callers;
   the migrations move them).
5. `Button`'s `asChild` prop is removed (L-069), so the type checker refuses it; `@radix-ui/react-slot` dropped from
   package.json (still installed transitively by Radix).
6. `EmptyState`'s dashed frame is **opt-in** (`framed`, review M1): the 41 existing callers keep a frameless look
   (they sit in cards, boxes and popovers); page-level empty states turn it on as their page migrates.
7. `Switch` keeps a `border-border-strong` edge the mockup lacks, so the off track shows on a surface-1 card.
8. `AppTile` text is darker than the mockup's for hues 190, 160, 24 and 205 (the mockup's read 2.4–3.7:1 on the tint).
9. The appearance store also re-applies on another tab's `storage` event (58-08 §2 asked for it; it lives in the
   store).
10. `Page` gains `layout="bleed"` (no width or padding) so the full-height workspaces (Chat, Run Detail, the board,
    the story design chat) can render `Page` and leave the allow-list.

**Lesson candidates.**
- A token resolver in the test (the cascade, `var()`, `color-mix` with premultiplied alpha) lets jsdom measure the
  contrast of the real CSS; prove it by reproducing a known measured row exactly and by a negative control that
  restores the old values, then confirm once on real browser paint (L-123, L-117).
- When a primitive's *default look* changes (here an opt-out frame), the callers are consumers too (L-094): prefer
  an opt-in for a look that only fits some contexts, so the failure mode of a forgotten prop is "plain", not "broken".
- A guard's allow-list should pin counts per entry, not only (file, rule), or a listed file can regress silently.

**Code-map changes (for genesis-docs).** `web/src/styles/themes.ts` (THEMES, PaletteId, THEME_COLOR);
`tokens.css` (`[data-palette]` rules, rail/hero/float/on-subtle/tile tokens, `--primary-dark-mix`);
`stores/theme.ts` (mode/theme/palette, setMode/setPalette/toggle, resolveAppearance, applyAppearance,
APPEARANCE_KEYS); `shared/layout/PageHeader.tsx` (PageHeader, PageHeading, PageCrumb); `shared/layout/Page.tsx`
(layout page|home|bleed); `shared/ui/section-box.tsx` (was section-card), `stat-tile.tsx` (was metric-card),
`health-icon.tsx`, `kbd.tsx`, `app-tile.tsx` + `app-tile-hue.ts`, `theme-scope.tsx`; `test/page-guard/` (scan,
allow-list) + `test/page-guard.test.ts`; `test/token-css.ts`; `scripts/probes/phase58-03-themes.mjs`.

**For 58-04 / 58-05 / 58-06 / 58-07 / 58-08 / 58-11 — the APIs.**
- **Theme store** (`@/stores/theme`, `useTheme`): state `mode: "light" | "dark" | "system"`, `theme: "light" | "dark"`
  (applied now), `palette: PaletteId`; actions `setMode(m)`, `setPalette(p)`, `toggle()` (the rail's sun/moon:
  switches the applied theme and stores that explicit mode, leaving System). Also `resolveAppearance(storedMode,
  storedPalette, prefersDark)`, `applyAppearance({theme, palette})`, `APPEARANCE_KEYS`, `DEFAULT_MODE`. Themes:
  `THEMES`, `themeById`, `isPaletteId`, `DEFAULT_PALETTE` from `@/styles/themes`.
- **58-08 Appearance:** the scoped preview is built: `<ThemeScope mode="light|dark" palette={id}>` draws its children
  with that theme's real tokens (mode class + `data-palette` on the element; `bg-bg text-fg`). System's split preview
  = two ThemeScopes. Cross-tab re-apply is already in the store. The preview test "no colour literals" can call
  `scanSource` from `src/test/page-guard/scan.ts`.
- **`Page`** `{ layout?: "page" | "home" | "bleed"; crumbs?: PageCrumb[]; title?; description?; actions?; className?;
  children }` (`subtitle` deprecated). **`PageHeader`** `{ crumbs?: {label, to?}[]; title; description?; actions?;
  className? }` — the only h1; `useBreadcrumbs()` output (`{to,label}[]`) fits `crumbs` directly (58-04 §6).
  **`PageHeading`** `{ className?, id?, children }` — the h1 for a page without a plain header (Home hero, 58-05).
- **`SectionBox`** `{ title?; icon?; description?; actions?; flush?; headingLevel?: 2 | 3; className?; bodyClassName?;
  children }`. **`DataTable`** `{ label; toolbar?; className?; children }` + `DataTableHead`, `DataTableHeader`
  (th attributes, e.g. `aria-sort`), `DataTableCell`, `DataTableRow { onOpen?; className?; aria-label? }` (no `onOpen`
  = a plain row). **`SegmentedControl`** unchanged API (`options, value, onChange, size?, aria-label`).
- **`EmptyState`** `{ icon?; title; description?; action?: { label; onClick; icon? }; framed?; className? }` — pass
  **`framed`** for a page-level empty state that stands in for a list or table (the mockup's dashed box); leave it off
  inside a box, card or popover (review m6: every migrating sub-spec, 58-05..58-11).
- **`HealthIcon`** `{ tone: "success" | "warning" | "danger" | "info" | "neutral"; label?; className? }`;
  **`ResultLabel`** `{ tone; children; className? }`; `HealthDot` as before. **`Badge`** `{ tone?: "neutral" | "primary" |
  "success" | "warning" | "danger" | "info" }` (`BadgeTone`). **`Button`** variants primary/secondary/outline/ghost/
  danger, sizes sm/md/lg/icon, `loading`; no `asChild` (style a link with `buttonVariants`). **`Switch`** = Radix
  props. **`StatTile`** `{ label; value; icon?; sub?; trend?; onClick?; to? }`. **`Kbd`** `{ children }`.
  **`AppTile`** `{ name; size? = 28; className? }` (+ `tileHue`, `appInitials`, `TILE_CLASSES`). **`GenesisMark`**
  `{ size?, title? }` unchanged.
- **Tokens / utilities:** `bg-rail`, `text-rail-fg`, `text-rail-label`, `bg-rail-hover`, `bg-rail-active`,
  `border-rail-line` (58-04); `.float-light`, `bg-float`, `border-float-border` (58-04 — **N3:** `.float-light` paints
  `fg-subtle` at opacity 0.78, so add it to 58-04's probe); `.hero-bg`, `.hero-dots` (58-05); `text-<tone>-on-subtle`
  for tone words on a tint; `anim-in`, `anim-drawer`, `live-dot`, `progress-live`.
- **Width (review m5):** `Page` is now 1160 px wide with `px-8` on every page; 58-06 (the story page grid) and 58-07
  (the Runs and Schedules tables, the 3-column schedule wizard) check their widest view at 1160 px.
- The guard's allow-list names the file and rule each sub-spec must clear; remove the entry in the same commit.

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-055", "ADR-093"]
lessons  = ["L-014", "L-069", "L-088", "L-089", "L-094", "L-109", "L-123"]
code     = ["genesis/web/src/styles/**", "genesis/web/src/stores/theme.ts", "genesis/web/index.html", "genesis/web/tailwind.config.ts", "genesis/web/src/shared/ui/**", "genesis/web/src/shared/layout/Page.tsx", "genesis/web/src/shared/feedback/**", "genesis/web/src/dev/KitchenSink.tsx"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md", "tracker:dev-mockups/shared/tokens.css", "tracker:dev-mockups/b-rail-and-panel.html"]
upstream = ["58-02"]
```
