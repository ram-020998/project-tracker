# Review 58-03 — base 5ef4754d (genesis-review, 2026-12-03)

Commits reviewed: `08fbb327` (source) and `18d4f456` (web/static only), both on local `master`, not pushed.
`git diff 5ef4754d..18d4f456`: 154 files, all under `web/` plus `scripts/probes/phase58-03-themes.mjs`. No Python.

What this change does: it adds the seven colour themes as one list (`styles/themes.ts`) mirrored by `[data-palette]`
rules in `tokens.css`, together with rail, hero, float, `-on-subtle` and tile tokens. It rewrites the appearance store
for Light/Dark/System plus a palette, and the pre-paint script now matches the store. It restyles or renames the shared
page parts (Page, the new PageHeader, SectionCard→SectionBox, DataTable, SegmentedControl, EmptyState, HealthIcon and
ResultLabel, Badge, Button without `asChild`, Switch, MetricCard→StatTile, Kbd, AppTile, ThemeScope), and it adds
the ADR-097 page guard as a Vitest with an allow-list.

## Checklist

**Gates (re-run by me):**
- [OK] `cd web && npm run lint`: 0 errors, 22 warnings. Two of the warnings are new, both `react-refresh/only-export-components` in `shared/ui/app-tile.tsx:16,23` (N2).
- [OK] `npm run typecheck`: `tsc --noEmit` clean.
- [OK] `npx vitest run`: **115 files / 1526 tests passed**, which matches the dev's claim.
- [OK] Stale bundle: `npx vite build --outDir /tmp/r5803-static` then `diff -r /tmp/r5803-static web/static` gave **IDENTICAL**. `18d4f456` touches only `web/static/**` (`git show --name-only` lists 0 other paths), and the tree is clean.
- [OK] Browser probe re-run: `node scripts/probes/phase58-03-themes.mjs --out /tmp/r5803-probe` gave **420 pairs measured, no problems**. The worst cases are badge warning 4.76 (indigo light / surface-2), active row 4.67 (ocean light) and tile 4 at 4.66.
- [N/A] `pytest` / `ruff` (genesis, genesis-workflows) and the playwright-appian gates: the diff has no `.py` file and does not touch playwright-appian.

**ADRs:**
- [OK] ADR-027: components use tokens. The diff adds no `bg-<token>/NN` (grep over the `+` lines found none). The hex values live only in `styles/`, and AppTile reads the `--tile-N` tokens (`app-tile.tsx:10-13`), not raw `hsl()`.
- [OK] ADR-055: light stays the default. `:root == .theme-light` (`tokens.css:35`). Nothing stored means System, which is the old behaviour (the old `initial()` also followed the OS). No `@mui/material`.
- [OK] ADR-093: no native `<select>`, date `<input>` or `window.confirm` in the new parts or the KitchenSink (grep found none). The ESLint guard is untouched.
- [OK] ADR-097 (draft) §1: one list (`themes.ts:34-42`), parity both ways (`themes.test.ts` "has one [data-palette] rule per theme…", "keeps the :root knobs…", "sets the knobs only in :root…"), Light/Dark/System with System live (`stores/theme.ts:84-96`), localStorage, pre-paint. The guard exists and has corpora, but it has gaps (m2).
- [OK] ADR-003, ADR-007, ADR-008, ADR-026, ADR-049 (nav unchanged here, since 58-04 owns it): local web-only change with no new surface.
- [N/A] ADR-001, 002, 004, 005, 009, 011, 013, 019, 020, 021, 022, 025, 028, 029, 030–038, 040–048, 050, 053, 054, 056–092 (minus 049/055), 094. The diff touches files in those areas only through mechanical renames (`SectionCard`→`SectionBox`, `MetricCard`→`StatTile`, `setTheme`→`setMode`). I checked this with `git diff … -- web/src/features | grep '^[-+]'` filtered of the rename tokens, and it leaves only the four `setTheme`→`setMode` lines. There are no API, backend, run, HITL, credit, KB or trust changes.

**Lessons:**
- [OK] L-014: no new jest-axe typing. `page-parts.test.tsx` (9 `toHaveNoViolations`) and `KitchenSink.test.tsx` use the global matcher.
- [OK] L-069: `asChild` is removed from `Button` (`button.tsx:31-48`). `page-parts.test.tsx:182` holds `@ts-expect-error <Button asChild>`, so tsc refuses it. The remaining `asChild` uses are Radix's own (`PopoverTrigger`, `DialogClose`, …) on plain elements or Radix-wrapped `Button`s, which existed before.
- [OK] L-088: each rule has a bypass corpus and a positive corpus (`page-guard.test.ts`). The real tree must match the allow-list exactly, with no stale entry. The corpus misses some forms, though (m2).
- [OK] L-089: source and bundle are separate commits, and I proved the bundle by a separate rebuild after the build exited.
- [VIOLATION] L-094 (every consumer of a changed primitive): the renames reach every caller, and tsc is clean. The *behaviour* change of `EmptyState`, which now has a dashed frame by default, was not checked against its 33 callers. None of them passes `bare`, although at least 10 sit inside an existing card, box or popover → **M1**.
- [OK] L-109: one home per contract. themes.ts ↔ tokens.css is checked both ways. Store ↔ pre-paint is proven by running the real `index.html` script in jsdom against `resolveAppearance` for 5 modes × 9 palettes × 2 OS values (`theme.test.ts` "gives the store's result…"). `THEME_COLOR` is checked against `--bg`.
- [OK] L-123: no opacity modifier on a var() token. Every tint is measured in both modes: `themes.test.ts` covers 45 pairs × 7 × 2, and a negative control restores the old values and checks that they fail. The probe confirms on real Chromium paint that the new utilities generate CSS.
- [OK] L-090: no column sizing changed.
- [OK] L-110 / L-111 / L-117: the claims are backed by tests that ran plus a real-browser probe with a negative control. Live acceptance is deferred to 58-09, as the brief says.
- [OK] L-056 / L-112: nothing tagged. `git status` is clean, so no file was left out of the commits.
- [N/A] L-001–L-013, L-015–L-068 (minus L-014), L-070–L-087, L-091–L-093, L-095–L-108, L-113–L-133 (minus L-109/L-110/L-111/L-112/L-117/L-123): those areas appear only through the renames. There is no SSE, event, DB, MCP, Kiro, release or secret code in the diff.

**Specific checks the brief asked for:**
- **CSS cascade.** `[data-palette]` (0,1,0) comes after the `:root` knobs, which have equal specificity, so the palette rule wins on `<html>` (`tokens.css:18-33`). The palette rules set only `--brand`, `--rail` and `--primary-dark-mix`, and the mode rules set none of those, so palette and mode never compete for a property. `.theme-dark` stays after `:root, .theme-light` and after the shared rail block, so its `--rail-bg`/`--rail-active` override wins (`tokens.css:117`, `:183-184`). OK.
- **Scoped preview.** `ThemeScope` puts both the mode class and `data-palette` on its element, plus `bg-bg text-fg`, so the inherited `color` is re-resolved (`theme-scope.tsx:17`). I checked by hand that every var()-derived token in the light block is re-declared in `.theme-dark` and the reverse (`--primary`, `--primary-subtle`, `--secondary`, `--accent`, `--info`, `--*-on-subtle`, `--focus`, `--grad-*`, `--mem-edge-active`, rail/hero/float). That makes the claim true today. The test that is meant to prove it, however, is weaker than the claim (m1). The probe's ThemeScope check passes in Chromium.
- **Store listener lifecycle.** The `matchMedia` listener exists only while mode = system: `watchOs` runs on every commit (`stores/theme.ts:84-100`). The test counts the listeners (0 → 1 → 0, "light → system → toggle…"). An OS change outside System is ignored (tested). The `storage` listener is one per module instance and is never removed. That is correct for a singleton store, though a test's `vi.resetModules()` leaves old instances attached, which is harmless because they compute the same result.
- **Renamed or removed APIs.** `SectionCard`, `MetricCard`, `setTheme`, `applyTheme`, `section-card` and `metric-card` have no remaining code reference (grep; the two left are test *titles*, see N1). `Theme` (type) has no importer, and tsc is clean. `.metric-value` has no remaining user. `@radix-ui/react-slot` has no remaining importer but stays in `package.json` (m4).

## Findings

### Blockers
None.

### Majors
- M1 **EmptyState now draws a dashed framed box by default, including at the call sites that already sit inside a card, box or popover** (`shared/feedback/states.tsx:29-33`). What: the default class is now `rounded-xl border border-dashed border-border-strong bg-surface-1 px-6 py-12`, and `bare` is the opt-out. Problem: all 33 callers were left on the default (`grep -rn "<EmptyState" … | grep -c bare` gives 0), so every one already wrapped in a container gets a box inside a box:
  - `features/schedules/SchedulesPage.tsx:120-128`, inside a hand-rolled `rounded-2xl border bg-surface-1` div;
  - `features/catalog/agents/AgentsTab.tsx:275,278,282`, as `<Card><EmptyState …>`;
  - `features/workbench/StoryWorkspacePage.tsx:256,264,272,448,508`, in the body of a `SectionBox` (so the Design and Implementation states now show a dashed white box inside the bordered box);
  - `features/notifications/NotificationBell.tsx:100`, in the bell's popover list.
  `McpTab.tsx:75` and `CliTab.tsx:68` (detail panes) are likely the same. Nothing tracks this. The allow-list covers h1/table/colour/page only, and the 58-04..58-11 specs do not mention it, so the regression survives on any page whose migration does not notice it. Fix: pass `bare` at the in-container call sites listed above (one prop each). The alternative is to make the framed look opt-in (`framed`) and turn it on at the page-level empty states (Runs, Library, Catalog lists). In both cases, add a test for one in-container caller (for example the StoryWorkspacePage "Design generation is running" state) asserting that no `border-dashed` sits inside the SectionBox. If skipped: ten or more existing screens ship a nested double frame until someone notices.

### Minors
- m1 **The "scoped preview" test does not prove the claim it names** (`styles/themes.test.ts`, "re-derives every derived token on a mode class…"). What: it checks only that each var()-containing declaration sits in a rule whose selector list *includes* `.theme-light` or `.theme-dark`. Problem: if someone adds `--link: var(--primary)` to `:root, .theme-light` and not to `.theme-dark`, the test passes. Yet a dark `ThemeScope` with `palette="ember"` inside a light page then inherits `<html>`'s computed `--link` (indigo light), because `:root` does not match the scope and `.theme-dark` does not declare the token. Fix: assert that the set of var()-derived names declared for `.theme-light` equals the set declared for `.theme-dark` (both directions), for example by comparing `cascade(rules,{mode:"light"})` with `{mode:"dark"}` key sets filtered to values that contain `var(`.
- m2 **Colour-rule bypasses that are not documented as known gaps** (`test/page-guard/scan.ts:150-158`). I ran `scanSource` on these inputs (vite-node, `/tmp/r5803-guard-probe.ts`), and each was **NOT CAUGHT**:
  - `style={{ color: on ? "red" : "blue" }}`, because named colours count only when the string's parent is a `PropertyAssignment`;
  - `const s = { color: "red" }; <div style={s}/>`, because `inStyle` is set only inside the JSX attribute;
  - `<path fill={on ? "red" : "black"} />`, because `attrString` returns null for a conditional.
  The header lists only run-time tags and concatenated pieces as known gaps. Fix: treat any named-colour string literal as a violation when it sits anywhere under a `style` attribute or a `COLOUR_ATTRS` attribute expression (walk the initializer with `inStyle=true` for both), and add these three to the bypass corpus. Leave the `const s` form as a listed known gap. The same probe found two false positives, `href="#add"` and `"fixed in #1234"`, because the hex regex accepts any 3/4/6/8 hex letters or digits. Add one of them to the positive corpus, or require the hex token not to sit after `href="`.
- m3 **The allow-list is per (file, rule), not per occurrence** (`page-guard.test.ts`, "has no violation outside the allow-list"). A listed file can gain new violations of the same rule unseen. For example, a second raw `<table>` added to `StoryWorkspacePage.tsx`, which is allowed for `table`, passes. Fix: store the expected count per entry (`count: n`) and fail on more. The list is short-lived (empty at 58-09), so a count is enough.
- m4 **`@radix-ui/react-slot` is now an unused direct dependency** (`web/package.json:28`). `button.tsx` was its only importer (`grep -rn react-slot web/src` finds nothing). Fix: remove it from `dependencies` and re-lock. The Radix packages that need it bring it in transitively.
- m5 **Page width 1400 → 1160 px and padding px-6 → px-8 apply to every unmigrated page at once** (`shared/layout/Page.tsx:20-21`). This is intended (spec §3), but no caller overrides it (`grep '<Page' … className|layout` finds none). Wide pages therefore lose 304 px of content width, about 1096 px usable, before their own migration lands. The Runs and Schedules tables, the 3-column Schedule wizard (`13rem | 1fr | 18rem`) and the Story page grid are the likely places to scroll or wrap. I could not see these in a browser (see Not checked). Fix: none required in this sub-spec. Record in As built that 58-07 (Runs/Schedules) and 58-06 (Story) must check their widest table at 1160 px.

### Nits
- N1 Test titles still say "SectionCards" (`features/memory/memory.test.tsx:310`, `features/workbench/StoryWorkspacePage.test.tsx:188`). Rename them to SectionBox.
- N2 `shared/ui/app-tile.tsx` exports `tileHue`/`appInitials`/`TILE_CLASSES` from a component file, which adds two `react-refresh` lint warnings. Move them into an `app-tile-hue.ts` if you want the warning count to stay flat.
- N3 `.float-light` paints `text-fg-subtle` at `opacity: 0.78` (`styles/index.css`), so its effective contrast is lower than the measured `fg-subtle` pair. 58-04, which uses it, should add it to the probe.
- N4 `stores/theme.ts:88` uses `media.addEventListener?.(…)`. A browser that has only the legacy `addListener` would silently not follow the OS. All supported browsers have `addEventListener`, so no change is needed. A comment would help.

## Not checked
- The look of the restyled parts on the real unmigrated pages, in both modes and in a browser (M1, m5): I saw them only through code reading and the probe's KitchenSink screenshots. Live acceptance is 58-09's.
- That the iframe-rendered HTML documents (`designArtifactUrl(…, theme)`, the `frameTheme()` helpers reading `document.documentElement.classList`) look right under a non-Indigo palette. They receive light/dark only, not the palette. That is unchanged behaviour and outside 58-03's scope, but 58-06 may care.
- The As built section is not written yet (the spec ends at the Context manifest). It must record the final brand and mix values and ratios, and close the 57-20 badge backlog item (spec §1).

## Verdict: NEEDS_CHANGES

Fix M1 by passing `bare` at the in-container EmptyState callers (or making the frame opt-in), with one regression test.
m1–m4 are cheap and should go in the same commit. Everything else is sound: the cascade, the scoped preview, the store
lifecycle, the contrast fixes (confirmed in Chromium) and every gate are green.

---

# Round 2 — fixes `d7a9779a` (source) + `7bbf3b58` (web/static), genesis-review, 2026-12-03

Reviewed `git diff 18d4f456..7bbf3b58` for the fixes (15 source files, all under `web/`, listed in `d7a9779a`) and
`5ef4754d..7bbf3b58` for the verdict. `7bbf3b58` touches only `web/static/**` (`git show --name-only` gives 0 other
paths). The working tree is clean.

## Gates (re-run by me)
- [OK] `npm run lint`: **0 errors, 20 warnings**, back to the base count (N2's two warnings are gone).
- [OK] `npm run typecheck`: clean. Nothing still passes `bare` (tsc would refuse it; grep finds none).
- [OK] `npx vitest run`: **115 files / 1529 tests passed**, which matches the dev's claim (+3 over round 1).
- [OK] Stale bundle: `npx vite build --outDir /tmp/r5803b-static`, then `diff -r /tmp/r5803b-static web/static` after the build exited gave **IDENTICAL** (L-089).
- [N/A] pytest/ruff and the playwright-appian gates: there is still no `.py` file and no apwt change.

## Round 1 findings
- **M1: FIXED.** `states.tsx:32` now reads `framed ? "rounded-xl border border-dashed … py-12" : "px-6 py-12"`. Base
  `5ef4754d` EmptyState had no frame, so all 41 non-test callers (none passes `framed`) look as they did before 58-03.
  The only change is the new icon tile and spacing. No caller draws a box inside a box. The regression test
  `StoryWorkspacePage.test.tsx:199` checks that the "Design document" SectionBox holds no `.border-dashed`. That test
  would have failed on `08fbb327`, where the frame was the default. `page-parts.test.tsx:128-140` pins both forms
  (framed has `border-dashed rounded-xl`; the default has neither `border-dashed` nor `border`). The KitchenSink shows both.
- **m1: FIXED.** `themes.test.ts:56-71`: the `.theme-light` and `.theme-dark` name sets must be equal in both
  directions, over every declared name (stricter than var()-only), with a floor of more than 60 names. The negative
  control adds a light-only `--link` and expects exactly `["--link"]`, and it passes, so the replacement landed in the
  light rule as intended.
- **m2: FIXED.** `scan.ts:141-163`: a `style` or `COLOUR_ATTRS` initializer is walked whole as a colour slot, and
  `href`/`to` as a link slot (functional and palette colours only). A quoted style key is skipped (`isKey`). A
  4-digit hex now needs a letter. I ran my own probe (`/tmp/r5803b-probe.ts`, 21 cases, vite-node) and every result
  was as expected. Caught: the round-1 style and fill ternaries, `on && "red"`, `pick("white")` inside style, a
  template in `stroke`, `"#fafa"`, `"#fff"`, a hex style object held in a variable, `rgb(` and `bg-red-500` in a link.
  Not flagged: `href="#add"`, `"/x#abc"`, `"fixed in #1234"`, `display:"block"`, `fontFamily:"Inter"`, `transparent`,
  `currentColor`, `none` and `var(--fg)`. The named-colour style object in a variable is not caught and is now a
  listed known gap (`scan.ts:22-24`), as round 1 suggested. Corpus: bad 17–20 and good K–O are present
  (`page-guard.test.ts:89-115`).
- **m3: FIXED.** `page-guard.test.ts:225-229` requires found == `count ?? 1` per entry, which catches a new
  occurrence in a listed file, a stale entry and an over-count. The counts StageBuilderPage h1 3, ExecutionPage
  table 2 and ScheduleDetailPage table 2 match the tree, since the test is green. One entry per (file, rule) is still
  asserted.
- **m4: FIXED.** `@radix-ui/react-slot` is gone from `package.json` and from the lockfile root `dependencies`. The
  `node_modules/@radix-ui/react-slot` 1.1.0 entry stays as a transitive dependency of react-dialog and
  react-primitive (`npm ls` shows it deduped, with no errors).
- **m5: OPEN, documentation only.** No code change was expected. It must be in As built (see m6).
- **N1: FIXED** (both titles now say SectionBoxes). **N2: FIXED** (`shared/ui/app-tile-hue.ts`, re-exported from
  `index.ts`, and lint is at 20). **N4: FIXED** (comment at `stores/theme.ts:95-96`). **N3: OPEN,** to go in As built for 58-04.

## New findings
### Blockers / Majors
None.

### Minors
- m6 **The `framed` hand-off lives only in a code comment.** `states.tsx:10-11` says that 58-05..58-11 turn `framed`
  on for page-level empty states, but no 58-0x spec mentions `framed` (grep over `specs/phase-58-ui-revamp/*.md`
  finds only "uses EmptyState" in 58-06). Nothing makes this fail. If the hand-off is missed, the page-level empty
  states keep the frameless look, which is the pre-58-03 look. So this is a cosmetic miss, not a regression. Fix:
  58-03's As built (still not written; the spec ends at the Context manifest) must record (a) the `framed` hand-off
  for 58-05..58-11, (b) m5 (58-06 and 58-07 check their widest page at 1160 px), (c) N3 (58-04 adds `.float-light`
  to the probe), and (d) the spec §1 items from round 1 (final brand and mix values with ratios, closing the 57-20
  badge backlog item).

### Nits
None.

## Not checked
- The same as round 1: the restyled parts on the real unmigrated pages in a browser, in both modes (58-09's live
  acceptance), and the palette inside iframe documents.
- I did not re-run the Chromium contrast probe. The fixes change no token or colour value (`git diff 18d4f456..d7a9779a -- web/src/styles/*.css`
  is empty; only `themes.test.ts` changed under `styles/`).

## Verdict: SHIP

M1 and m1–m4 are fixed, each with a test. N1, N2 and N4 are done. Every gate is green and was re-run by me, and the
bundle matches a fresh build. Over the whole `5ef4754d..7bbf3b58` range, the round 1 checklist still holds. The one
condition is documentation (m6): write 58-03's As built with the `framed` hand-off, m5, N3 and the §1 values before
the sub-spec is closed.
