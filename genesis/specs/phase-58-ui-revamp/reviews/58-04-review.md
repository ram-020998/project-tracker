# Review 58-04 — base 7bbf3b58 (genesis-review, 2026-12-14)

Commits reviewed: `1e430982` (source) and `1aeff214` (`web/static` only), both present on genesis `master`. HEAD = `1aeff214`.

What this change does: it replaces the Sidebar, TopBar and UpdateBanner with a 72 px Rail, a 248 px ContextPanel (a
registry of minimal bodies, an overlay below 1100 px, and canvas pages hidden through a route `handle`) and a `<main>` with
its own Suspense. Search is restyled and opened from the rail, ⌘K and "/". The bell moves to a fixed bottom-right corner
with All/Unread, Today/Earlier and an update card. Breadcrumbs move into `PageHeader` through `usePageCrumbs()`, and one Esc
stack handles the hand-made overlays. The diff touches only web code and one probe script: no backend, no migration.

## Gates (run by the reviewer)

| Gate | Result |
|---|---|
| `npm run lint` | 0 errors, 20 warnings (`/tmp/58-04-lint.txt`; the brief gives the base as 20) |
| `npm run typecheck` | clean (`tsc exit 0`) |
| `npx vitest run` | **117 files / 1623 tests passed** (`/tmp/58-04-vitest.txt`) |
| Stale bundle | `npx vite build --outDir /tmp/58-04-static`, then `diff -r /tmp/58-04-static web/static` gives **IDENTICAL**. Entry chunk `index-gGrt7nb9.js` = 2,779,688 B, matching the brief |
| Bundle commit split (L-089) | `1e430982` touches 0 `web/static/` files. `1aeff214` touches only `web/static/` (`git show --name-only` with non-static paths filtered out gives an empty list) |
| Browser probe | Reviewer re-ran `node scripts/probes/phase58-04-shell.mjs --out /tmp/58-04-review-probe`: **no problems**. Rail idle label worst 6.87:1 (ocean/light), active item 8.88:1, bell icon at rest 3.56:1, bell count at rest 5.3:1 (indigo/light). Screenshots checked by eye: `runs-1440-indigo-light`, `runs-1024-overlay-ember-dark`, `bell-1440-indigo-dark` |
| Backend pytest / ruff, sdk, genesis-workflows, playwright-appian gates | N/A: no Python, workflow or playwright-appian file changed (`git diff --stat 7bbf3b58..HEAD` lists only `web/**` and `scripts/probes/phase58-04-shell.mjs`) |

## Checklist

### Rules this diff touches
- [OK] ADR-027: established stack, existing primitives and tokens. The new colours are tokens (`--rail-on`, `--rail-dot`, `--scrim`, `--count-bg/fg` in `tokens.css`, mapped in `tailwind.config.ts`). There is no raw palette colour: grepping added lines for `bg|text|border-…/NN` finds only `bg-black/30`, and that is inside a comment in `tokens.css`. Radix Dialog and Popover are kept.
- [OK] ADR-028: no `fetch(` or `"/api` in added non-test code (grep of the added lines). New data goes through `needsYouApi` / `notificationsApi` hooks and `qk.needsYou` / `qk.notifications.listUnread`.
- [OK] ADR-049 (as amended by Phase 58): the rail order is Home · Boards · Chat · Runs · Schedules · Knowledge · Catalog with Settings pinned (`nav.ts` `PRIMARY_NAV`; test "lists Search, the seven sections in order…").
- [OK] ADR-055: light-first, token-driven styling; no MUI.
- [OK] ADR-093: no native `<select>`, no date/time `<input>`, no `window.confirm/alert/prompt` added (grep). The palette's `<input role="combobox">` is a text input and predates this change. The ESLint guard passes (lint 0 errors).
- [OK] ADR-026 / ADR-003 / ADR-008: still the local SPA. No auth and no new network surface.
- [OK] ADR-071: the story page is still the one canonical story page. The breadcrumb's story trail (`breadcrumbs.ts` story branch) only gained a Features crumb.
- [OK] ADR-077: the probe is a script, and the agent work loop is unaffected.
- [N/A] ADR-001, 002, 004, 005, 010, 011, 013, 019, 020, 021, 022, 029, 030, 031, 032, 033, 034, 035, 036, 037, 038, 040,
  041, 042, 043, 044, 045, 046, 047, 048, 050, 051, 053, 056, 057, 058, 059, 060, 061, 062, 063, 064, 065, 067, 068, 069,
  072, 073, 074, 075, 076, 078, 079, 080, 081, 082, 083, 084, 085, 086, 087, 088, 089, 091, 092, 094. These cover the
  engine, workflows, DB, chat trust, KB, Hub, registries, test execution, release, the Hub site and skills. The diff
  changes no backend, workflow, DB, registry or trust code. Its chat change is layout only (`SessionList` gains an
  `embedded` prop, `ChatPage` drops the list). Its Settings change mounts the existing update flow in General. ADR-033
  and ADR-031 still hold: the chat surface gains no tools.

### Lessons
- [OK] L-010: every new request is under `/api` through the client. The route sweep answers `/api/*` with 404 and every route still renders the shell (`app/route-sweep.test.tsx`, 50 cases).
- [OK] L-011: the contract types are unchanged. `ShellStatus.update` is read as typed (`types/system.ts:38`).
- [OK] L-014: jest-axe runs on the rail, the panel bodies, the palette and the bell (`shell.test.tsx:153, 231, 321, 499`; bell.test "passes jest-axe open").
- [OK] L-015: the heavy routes are still lazy. `route-sweep.test.tsx` "the heavy routes stay lazy" checks Run Detail, Workflow detail and the Flow map. The entry chunk grew by 10,039 B.
- [OK] L-069: no `<Button asChild>`. The bell trigger is a native `<button>` under `PopoverTrigger asChild` (`NotificationBell.tsx`).
- [OK] L-083: test fixtures use real shapes (shell-status fixture, schedule list). See nit N2 for a stale fixture value.
- [OK] L-089: bundle and source are separate commits, and the bundle is fresh (see Gates).
- [OK] L-090: the probe measures real Chromium geometry at 1024/1280/1440/1920 (rail 72, panel 248 / main at 320, overlay at 72, no sideways scroll, labels on one line) and painted contrast on 7 themes × 2 modes. The reviewer reproduced its numbers. Limits are listed under Not checked.
- [OK] L-094: each removed part has a new home. TopBar breadcrumbs went to `PageHeader` / `PageCrumbs` (StageWorkspaceHeader). The ⌘K button went to the rail Search item and `shell-hotkeys.ts`. The theme toggle went to the rail. `NotificationBell` is now the corner bell. The update pill and banner went to the rail Settings dot, the bell update card and `UpdateSection` in Settings → General. `navCollapsed` became `panelOpen`. `rightRail` had no caller (grep finds none). NavTop's env badge went to the rail `Mark`. NavFooter's Kiro sign-in went to the avatar. The Sidebar board list went to `BoardsPanelBody`. The in-page SessionList went to `ChatPanelBody`. A grep for `Sidebar|TopBar|NavBrand|nav-brand|UpdateBanner|UPDATE_BANNER_ID|navCollapsed|rightRail` under `web/src` finds only /dev mockups and comments. **Two gaps:** NavFooter's `v{GENESIS_VERSION}` has no new home (m1), and Run Detail loses its trail until 58-07 (m2).
- [OK] L-109: the Settings tab list has one home (`features/settings/tabs.ts`), read by both the page and the panel.
- [OK] L-110 / L-111: the claims match what ran. The brief says plainly that the Flow-map `crumbs={[]}` test does not discriminate, and live acceptance on the fleet is still open (Not checked).
- [OK] L-123: no opacity modifier on a `var()` token in added classes (grep above). The active row uses `bg-primary-subtle` (`panel-parts.tsx` `rowClass`). The probe confirms that `bg-rail-dot`, `text-rail-on`, `bg-scrim` and `bg-rail` generate CSS.
- [OK] L-131: "one Esc" is true by its mechanism. In the installed Radix, `react-use-escape-keydown` listens on the document in the capture phase, and DismissableLayer calls `event.preventDefault()` before `onDismiss` (`node_modules/@radix-ui/react-dismissable-layer/dist/index.mjs:64`). `escape-stack.ts:18` skips `defaultPrevented` events. The test "search open over the narrow overlay panel: the first Esc closes search, the second the panel" covers this. See m3 for an inline-edit leak.
- [N/A] L-001, 002, 007, 012, 016, 017, 018, 019, 023, 024, 025, 027, 028, 029, 030, 031, 034, 041, 042, 043, 044, 045, 046,
  047, 048, 049, 051, 053, 054, 055, 056, 057, 058, 061, 062, 063, 064, 068, 070, 071, 072, 073, 075, 076, 081, 082, 084,
  085, 086, 087, 088, 091, 092, 093, 095, 096, 098, 099, 100, 101, 103, 104, 105, 107, 112, 113, 114, 115, 116, 117, 118,
  119, 125, 128, 129, 130, 132, 133. These cover ACP/SDK, the backend, the DB, release and CI, the Hub, KB, parser,
  testexec and skills, and the diff touches none of those layers. L-030 and L-056/057 belong to the release. L-117 is
  partly honoured: the probe uses the product's own fixtures, though with no negative control.

## Findings

### Blockers
None.

### Majors
None.

### Minors
- m1 **The running version is no longer shown anywhere while the app is up to date** (`Rail.tsx`, deleted `NavBrand.tsx:113`).
  What: NavFooter showed `v{GENESIS_VERSION}` on every page. After this change `GENESIS_VERSION` is read only in
  `NotificationBell.tsx` `UpdateCard`, which renders only when `shell-status.update.available`. `UpdateSection` likewise
  renders `null` without an update. Problem: on an up-to-date install a user asked "which version are you on?" (the
  fleet check, a bug report) finds the version nowhere in the UI until 58-08 builds Settings → Updates. Fix: show
  `v{GENESIS_VERSION}` in the avatar's or Settings item's tooltip, or as one muted line in `UpdateSection` when there
  is no update. At minimum, record the mapping "NavFooter version → 58-08 Updates" in As built. If skipped: the
  58-04 → 58-08 builds ship without a visible version.
- m2 **Run Detail shows no breadcrumb, though §6 lists it as a deep page that shows the full trail** (`RunDetailPage.tsx`, no `PageHeader`).
  What: the trail now renders only through `PageHeader` / `PageCrumbs`, and Run Detail (like Chat, Workbench and the
  story design chat) has a hand-made header. The old top bar showed "Runs" there. Navigation is not lost: Run Detail
  has its "Back to runs" button and the rail's Runs item is lit. 58-07 §"Run Detail" makes its header a `PageHeader`.
  Fix: record "Run Detail trail → 58-07" in the As built mapping, since §6 names Run Detail explicitly. No code change
  is needed now.
- m3 **Esc in the Chat panel's rename field also closes the narrow overlay** (`SessionList.tsx:66`).
  What: the rename `Input`'s `onKeyDown` handles Escape by `setEditing(null)` without `preventDefault()`. The native
  event bubbles to the window listener in `escape-stack.ts`, which sees it not prevented and closes the overlay panel.
  Case: below 1100 px, open the Chat panel, start a rename, press Esc. The rename is cancelled **and** the panel closes,
  with focus jumping to the rail. §7's "one Esc, one thing" intent is broken by a pre-existing handler that this diff
  newly places inside an Esc-stack overlay. Fix: `e.preventDefault()` in that Escape branch (Composer.tsx:326 already
  does this), plus a line in the overlay test. If skipped: an annoying double action, with no data loss.
- m4 **In the bell's Unread tab, ✓ (mark read) removes the focused row, and focus falls to `<body>`** (`NotificationBell.tsx` `Item`).
  What: on the Unread tab the server filters `unread=true`, so after `mark.mutate` the list refetch drops the row, and
  with it the focused ✓ button. Remove and Clear read already move focus to the panel heading (`refocus`), but
  mark-read does not. Case: a keyboard user on Unread presses ✓. Focus is lost, and the next Tab starts at the top of
  the document behind the open popover. Fix: pass `onSuccess: () => tab === "unread" && refocus()` (or always
  `refocus`) to the per-item `mark.mutate`. Add an assertion to "All / Unread" in `bell.test.tsx`.
- m5 **The Flow map's `crumbs={[]}` test cannot fail today** (`FlowMapPage.test.tsx:108`). The brief discloses this.
  The route trail for `/applications/:id/testing/flow-map` is already `[]` after `usePageCrumbs` drops Home (the last
  matched route is the dropped current page), so the assertion passes without `crumbs={[]}`. Fix: in the test, seed a
  route trail that would be non-empty, for example by rendering `<Page title="Flow map">` beside a `useSetCrumb`, or
  call `PageHeader` with and without the prop. Alternatively, accept the gap explicitly in As built.

### Nits
- N1 `UpdateSection.tsx:22` exports `UPDATE_QUERY_KEY`, but nothing else imports it, and the key sits outside the `qk` factory (coding-standards §3). Inline it, or move it to `qk.system.update`.
- N2 The shell-status fixture (`test/fixtures/system/shell-status.json`) says `update.available: true, latest: "v0.85.0"` while `GENESIS_VERSION` is `0.85.0`. The probe's bell screenshot (`bell-1440-*-*.png`) therefore reads "Genesis v0.85.0 is available · you have v0.85.0". Bump the fixture's `latest` (e.g. `v0.86.0`) so the As-built evidence does not contradict itself.
- N3 The chat empty state reads "(⌘\ shows it)" on every OS. The shortcut is Ctrl-\ off macOS (`shell-hotkeys.ts` accepts both).
- N4 `route-sweep.test.tsx` waits with a real `setTimeout(r, 60)` (coding-standards §4: no real sleeps). Prefer `waitFor` on a settled query state.
- N5 `panel-state.ts` keeps `opener` in a module variable. When the section changes to one without a panel, `AppShell` calls `setOverlay(false)` directly and leaves the stale `opener` in place. It is harmless (the next open overwrites it), but `closeOverlay` would be the cleaner call.

## Not checked
- The live fleet (main :8760 / userb :8761). The shell was seen only on the probe's vite dev server with a fixture mock, and not opened against a real Genesis server.
- Safari and Firefox. The overlay's focus return depends on the clicked rail link taking focus, which Safari does not do on click, so focus does not return there. Only Chromium was probed.
- Non-text contrast (WCAG 1.4.11) of the rail dots and the env-health badge. The probe measures labels, the active item and the bell only. The Runs count pill is measured at token level in `themes.test.ts`.
- Every page's bottom padding under the corner bell (§5 `pb-16`). 58-09 probes this.
- A screen-reader pass over the rail names that include badges (e.g. "Runs, 5 need you"). Only the accessible names were asserted (`shell.test.tsx`).

## Verdict: SHIP

No blockers or majors, and every gate is green and reproduced by the reviewer (lint, tsc, vitest 1623, a fresh and
separately committed bundle, the browser probe). Fix m3 and m4 (one line each, plus a test) in the next commit that
touches these files. Record m1 and m2 in the As built mapping.

---

# Round 2 — delta `1aeff214..3031fe74` (genesis-review, 2026-12-14)

Commits reviewed: `4d2df6ad` (source, 16 files, +102/−25) and `3031fe74` (`web/static` only, 86 files). HEAD = `3031fe74`.
Reviewed `git diff 1aeff214..HEAD`, the caller of `UpdateSection` (`SettingsPage.tsx:60`, General tab, the only one),
and every reader of the removed `UPDATE_QUERY_KEY` (none left; `qk.systemUpdate` has the same value `["system","update"]`,
so the cache key is unchanged).

## Gates (run by the reviewer)

| Gate | Result |
|---|---|
| `npm run lint` | 0 errors, 20 warnings (`/tmp/58-04-r2-lint.txt`), same as base |
| `npm run typecheck` | clean (exit 0) |
| `npx vitest run` | **117 files / 1625 tests passed** (`/tmp/58-04-r2-vitest.txt`); +2 over round 1 (m1 split into two cases, m3 new; m4 and N3 extend existing tests) |
| Stale bundle | `npx vite build --outDir /tmp/58-04-r2-static`, then `diff -r … web/static` gives **IDENTICAL**. Entry chunk `index-_zBCpGYq.js` = **2,780,343 B**, matching the brief (+655 B over round 1, +10,694 B over the 2,769,649 B base) |
| Bundle commit split (L-089) | `4d2df6ad` touches 0 `web/static/` files; `3031fe74` touches only `web/static/` (non-static name list is empty) |
| Working tree | clean after the build |
| Browser probe | Reviewer re-ran `node scripts/probes/phase58-04-shell.mjs --out /tmp/58-04-r2-probe`: **no problems**, same contrast numbers as round 1 (rail idle 6.87, active 8.88, bell icon 3.56, bell count 5.3). `bell-1440-indigo-light.png` now reads "Genesis v0.86.0 is available · you have v0.85.0" (N2 fixed) |

## Fix verification

- **m1 — FIXED.** `UpdateSection.tsx` now renders a `[data-version-line]` card with `Genesis v{GENESIS_VERSION}`, plus
  " · up to date" only when `repo_available && !update_available`. Tests: system.test "with no update it still shows the
  running version, up to date" and "when the update state cannot be read it shows the version and claims nothing more"
  (exact `textContent` = `Genesis v<version>`). Both would fail on the round-1 code, which returned `null`. The version is
  also shown while the query is loading (`!data`), which is correct. See n1 for the two states that still show no running version.
- **m2 — NOT YET ON DISK.** The brief says it is recorded for the As built, but `58-04-app-shell.md` has no As built section
  yet (its headings end at §8 and the Context manifest). See r2-m1.
- **m3 — FIXED.** `SessionList.tsx:66–68` calls `e.preventDefault()` on Escape. React's synthetic `preventDefault` sets the
  native event's `defaultPrevented`, which `escape-stack.ts:18` skips. The new test "review m3: Esc in the Chat panel's rename
  field cancels the rename only; the overlay stays" asserts that the textbox is gone and the panel is still present, and that a
  second Esc closes the panel. Without the fix the window listener would close the panel on the first Esc, so the panel
  assertion discriminates. This matches the author's negative control.
- **m4 — FIXED.** `Item` gains `onMarked`. `Panel` passes `refocus` only on the Unread tab (a no-op on All, where the row
  stays), via `mark.mutate(n.id, { onSuccess: onMarked })`. bell.test "All / Unread" now focuses ✓, presses Enter, waits for
  the row to leave and asserts that the heading has focus. That assertion discriminates (focus would fall to `<body>`).
- **m5 — ACCEPTED** as a known gap. The PageHeader opt-out is covered discriminatingly by page-parts.test "…crumbs={[]} shows
  none". The acceptance needs a line in As built (r2-m1).
- **N1 — FIXED.** `qk.systemUpdate` in `keys.ts`, and the export is gone.
- **N2 — FIXED** in the probe mock (`update: { available: true, latest: "v0.86.0" }`) with a wait on the rail's "Settings,
  Genesis v0.86.0 available" link. The recorded fixture is left as recorded, which is reasonable (L-083: a recorded shape stays recorded).
- **N3 — FIXED.** `modKey()` (`shell-hotkeys.ts`) is used in the hide-panel title, the palette footer and the chat empty
  state. `aria-keyshortcuts` now lists both `Meta+…` and `Control+…`. A unit pin covers MacIntel/iPhone → ⌘ and Win32/Linux → Ctrl+.
- **N4 — FIXED.** route-sweep waits on `qc.isFetching() === 0` instead of a 60 ms sleep. All 50 cases pass (5.4 s).
- **N5 — FIXED.** `dropOverlay()` clears `opener` and is called from `AppShell` when the section has no panel.

## Rules re-checked for the delta
- [OK] ADR-027 / L-123: no new colour classes. The version line uses `text-fg-muted`, `text-fg` and `text-fg-subtle`.
- [OK] ADR-028: no `fetch(` or `/api` added; the query key comes from the `qk` factory (coding-standards §3).
- [OK] ADR-093: no native controls added.
- [OK] L-014: jest-axe still runs on the palette (shell.test) after the footer change.
- [OK] L-089: separate, fresh bundle commit (Gates).
- [OK] L-094: `UPDATE_QUERY_KEY` has no remaining reader. `UpdateSection` has one caller, so the always-rendered card only appears in Settings → General.
- [OK] L-110: each claimed fix has a test that ran and passed at HEAD, and the m1, m3 and m4 tests discriminate (reasoned above; the author reports the reverts failing).
- [N/A] Every other ADR and lesson listed N/A in round 1. The delta adds no backend, DB, trust or workflow code.

## Round 2 findings

### Blockers / Majors
None.

### Minors
- r2-m1 **The As built mapping claimed for m1, m2 and m5 is not written yet** (`58-04-app-shell.md`, no As built section).
  §"Remove" (line 13–14) requires the L-094 mapping, and §"Folded from Phase 57" (line 16–18) requires the entry-chunk
  before/after. Neither is on disk. Fix: write As built with at least: NavFooter `v{GENESIS_VERSION}` → `UpdateSection`
  version line (→ 58-08 Updates); Run Detail trail → 58-07 (round-1 m2); the m5 Flow-map pin accepted as non-discriminating,
  with the opt-out covered in page-parts.test; entry chunk 2,769,649 → 2,780,343 B. This is documentation only and does not
  block the code.

### Nits
- n1 "Always renders the running version" is not quite true. In the blocked (wrong-branch) and applying states the card shows
  only `data.latest`. The available state shows `data.current` (the backend's checkout tag, normally the same value). Low
  impact, since 58-08 rebuilds this card. If you touch it, add "you're on v{GENESIS_VERSION}" to the blocked text.

## Not checked (round 2)
- Everything in round 1's Not checked still applies: the live fleet, Safari/Firefox, non-text contrast, `pb-16` under the
  bell, and a screen-reader pass.
- `modKey()` on a real Windows/Linux browser. Only the jsdom default (`navigator.platform` = "", giving "Ctrl+") and the unit pin ran.
- The reviewer did not revert the fixes itself (code writes are denied to review). Discrimination of the m1, m3 and m4 tests
  is reasoned from the code, and the author reports the reverts failing.

## Verdict (round 2): SHIP

Round-1 m1, m3 and m4 and all five nits are fixed, each with a passing test (the m1, m3 and m4 tests discriminate). Every
gate was reproduced: lint 0 errors, tsc clean, vitest 117/1625, a fresh and separately committed bundle (2,780,343 B entry),
a clean tree, and the probe with no problems. One open item before the sub-spec closes: write the As built mapping (r2-m1).
