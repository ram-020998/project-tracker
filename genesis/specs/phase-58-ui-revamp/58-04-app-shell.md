# 58-04 — App shell: rail, context panel, search and the corner bell

> **Status:** BUILT 2026-12-14 (§9), review SHIP at round 2 (`reviews/58-04-review.md`). Base genesis `7bbf3b58`;
> commits `1e430982`, `1aeff214`, `4d2df6ad`, `3031fe74` (local, not pushed). Was: SPEC-DRAFTED 2026-12-03. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
> **genesis-dev** after 58-03. Visual reference: the mockup's `Rail`, `RailButton`, `RailDot`, `Panel`, `PanelLabel`,
> `Row`, `FloatingSearch`, `Bell` (corner placement) and `App` (`dev-mockups/b-rail-and-panel.html`).

## 1. Layout (`web/src/shared/layout/AppShell.tsx`)

- A flex row: **Rail** (72 px) · **ContextPanel** (248 px, when the section has one and it is open) · `<main>`
  (`min-w-0 flex-1 overflow-y-auto bg-bg`).
- **Remove** `Sidebar`, `TopBar` and `UpdateBanner` and everything only they use. Before deleting, list every consumer
  (L-094): `useBreadcrumbs`/`useSetCrumb` callers, the ⌘K button, the theme toggle, `NotificationBell`, the update
  pill and banner focus, `nav-collapsed` in `stores/prefs.ts`, the `rightRail` prop, `NavBrand`/`NavFooter`. Each gets a
  new home here, in 58-03's `PageHeader` (breadcrumbs) or in 58-08 (Updates, D12); record the mapping in As built.
- `PreflightChecklist`, `OnboardingDialog`, `CollabAutoPull` and `CommandPalette` stay mounted.
- **Folded from Phase 57:** keep every lazy route lazy (Run Detail, Workflow detail, the Business Map canvases, the Flow
  map, the capture graph; the entry chunk fell from 4.42 MB to 2.72 MB in 57-11, L-015); record the entry-chunk size
  before and after the shell change in As built. Phase 57's `RecordingBar` (bottom of the screen while a recording
  runs) must not sit under the corner bell: place the bell above it while it shows.

## 2. The rail (`shared/layout/Rail.tsx`, `nav.ts`)

- Top: the `GenesisMark` (34 px, links Home) with the dev-environment dot from `GET /system/shell-status` (reachable =
  success dot; unreachable = a danger triangle badge; none = a muted "+" badge linking Settings → Environments; shape,
  not colour alone). Then a divider and **Search** (opens the palette, §4).
- Items, in order (`PRIMARY_NAV`): Home (`/applications`), Boards (`/workbench`), Chat (`/chat`), Runs (`/runs`),
  Schedules (`/schedules`), Knowledge (`/documents`, D13), Catalog (`/catalog`). Icons as the mockup (lucide: home,
  kanban, messages, rocket, calendar, layers, workflow). 44×32 icon pill + 10.5 px label; `aria-current="page"` on the
  active item; the active item lit with `--rail-active`.
- Bottom: Settings (a dot when `shell-status.update.available`, D20 (6)), the theme toggle (sun/moon, 58-03 `toggle()`),
  and the account avatar (D16: initials from the collaboration display name, else the Kiro email's local part; tooltip
  "Kiro · <email>"; signed out → a muted user icon linking `/settings/kiro`).
- Badges (D20 (6)): Runs = `GET /needs-you` `counts.total` (a warning count pill, hidden at 0; `needsYouApi.needsYou()`,
  query key `qk.needsYou`, polled every 30 s here, 15 s on Home — one key, 58-02 As built); Schedules = a dot when
  any schedule is `failing` or paused by failures.
- "Active" for nested routes: `/applications/**` → Home; `/workbench/**` → Boards; `/documents/**` and `/memory` →
  Knowledge; `/catalog/**` → Catalog; `/settings/**` → Settings.

## 3. The context panel (`shared/layout/ContextPanel.tsx`)

- Which sections have one: Boards, Chat, Runs, Knowledge, Catalog, Settings and an opened application (D11). Home
  (`/applications` index) and Schedules have none.
- A panel = a 56 px header (title + "Hide panel" button, ⌘\) and a scrolling body of `PanelLabel` groups and `Row`s
  (active row `bg-primary-subtle text-primary`). The panel bodies are filled by 58-06 (app tree), 58-07 (Boards, Chat,
  Runs, Knowledge, Catalog) and 58-08 (Settings tree); this sub-spec builds the frame, the `Row`/`PanelLabel`/`Tree`
  parts and a registry `section → panel component`.
- The section `Tree` (groups with elbow connectors, open/closed persisted per tree, a closed group shows its first child
  badge) is built here once and used by 58-06 and 58-08.
- Open/hidden is one preference in localStorage (`genesis.panel-open`, D20 (8)); ⌘\ toggles it; opening a section
  from the rail shows it again (as the mockup's `go()`).
- Canvas pages (Flow map, stage workspaces, story design chat) start hidden for that page view (D11); a page declares
  it through route `handle` (or a hook), not a path list.
- **Below 1100 px (D19):** the panel is an overlay (`fixed`, over the content, shadow-e3, a scrim), opened from a
  rail item or ⌘\, closed on a pick, an outside click or Esc; focus moves into it and returns to the opener.

## 4. Search (`shared/layout/CommandPalette.tsx`)

- Opened from the rail item, ⌘K/Ctrl-K, or "/" when focus is not in an input, textarea or contenteditable (D20 (1)).
- The mockup's look: drops from above the top edge to `12vh`, widening to 640 px, centred over the content area
  (left edge = rail + panel); scrim `bg-black/30 backdrop-blur-[2px]`; footer hints (↑ ↓ move, ↵ open, "Type / or ⌘K
  anywhere"). No resting pill (D20 (1)).
- Groups in order: Pages (rail items + Settings), Applications, Features, Documents (today's `GET /search` hits,
  kept), Actions (Add application, Run a workflow…, New schedule, Ask Genesis in Chat, Switch theme). Keyboard model and
  the store (`command-palette-store.ts`) unchanged.
- Radix Dialog stays (focus trap, Esc); jest-axe.

## 5. Notifications: the corner bell (`features/notifications/NotificationBell.tsx`; D3, D20 (5))

- Fixed bottom-right (`bottom-5 right-5`), the faint `float-light` pill at rest (opacity 0.78, full on hover/focus),
  the unread count in a danger pill, the one-time bell ring on load (none under reduced motion).
- The popover opens above it: 400 px wide, `max-h-[72vh]`, rounded-2xl. Header "Notifications" + "Mark all read";
  All / Unread `SegmentedControl`; the update card when `shell-status.update.available` ("Genesis vX is available ·
  you have vY", "What's new" → `/settings/updates`); groups Today / Earlier by `created_at`; each item: kind tile (the
  mockup's icon + tone per kind), title (bold when unread), body, kind label · relative time, unread dot; today's
  per-item mark-read (✓) and remove (×, only when read) buttons are kept; footer "Clear read". No "Notification
  settings" link.
- Same API and polling as today (30 s unread count, refetch on focus).
- Pages keep enough bottom padding (`pb-16`) that the bell never covers their last control; 58-09 probes it.

## 6. Breadcrumbs

The top bar's breadcrumbs move into `PageHeader` (58-03). `useBreadcrumbs`/`useSetCrumb` keep working as the data
source; pages that set a crumb today show it in their header. Deep pages (Run Detail, story, feature) show the full
trail (e.g. "Vendor Onboarding › Features › Renewal reminders"). The crumb maps in `shared/layout/breadcrumbs.ts`
follow the new tree names: Phase 57's `testing/captures/*` → "Application › Testing › Library" becomes "<app> ›
Quality › Library", and every other "Testing" crumb becomes "Quality". The Flow map keeps its own canvas breadcrumb
(application › group › screen › state) as its page's only trail, so the page never shows two breadcrumbs.

## 7. Hotkeys

⌘K / "/" search; ⌘\ panel; Esc closes the topmost overlay (palette, popover, drawer, overlay panel). One hook, so two
overlays never both close on one Esc.

## 8. Tests and gates

**Folded from 58-03's As built (APIs in 58-03 §6 "For 58-04 …"):**
- The rail's sun/moon calls `useTheme().toggle()`; rail classes are `bg-rail`, `text-rail-fg`, `text-rail-label`,
  `bg-rail-hover`, `bg-rail-active`, `border-rail-line`; the bell's resting pill is `.float-light` / `bg-float` /
  `border-float-border`.
- `PageHeader` takes `useBreadcrumbs()` output (`{to,label}[]`) as `crumbs` directly; full-height pages render
  `<Page layout="bleed">`.
- **Add `.float-light` to this sub-spec's contrast probe (58-03 review N3):** it paints `fg-subtle` at opacity 0.78;
  measure the bell's icon and count at rest on every theme × mode (≥ 3:1 for the icon, 4.5:1 for the count text).
- Clear the guard allow-list entry for 58-04 (`CommandPalette` scrim colour) in the same commit
  (`web/src/test/page-guard/allow-list.ts`).

- Vitest + jest-axe: the rail (order, active state for nested routes, every badge state, signed-in/out avatar, three
  env-dot states), the panel (open/hide/persist, ⌘\, canvas pages start hidden, overlay below 1100 px with focus
  return — simulate `matchMedia`), search (three openers; "/" ignored in inputs; every group; no client re-filter of
  server hits), the bell (both tabs, Today/Earlier, update card, per-item actions, no settings link).
- Every route in `app/router.tsx` renders inside the new shell (a route sweep test).
- `npm run lint && npm run typecheck && npm test`, `npm run build`, commit `web/static/` separately (L-089).
- Real-browser screenshots of the shell at 1024 / 1280 / 1440 / 1920 px, light and dark, Indigo plus one more theme,
  attached to As built (L-090).

## 9. As built

**Base (for 58-09's `genesis-ctx check --since`):** genesis `7bbf3b58` (58-03's last commit; tree clean on master at
start). Other repos untouched.

**Commits (genesis master, local only; nothing pushed or tagged).**
- `1e430982` — 58-04: the rail, the context panel frame + registry + minimal bodies, search, the corner bell, breadcrumbs
  in PageHeader, the Esc stack, the route sweep, the browser probe; Sidebar/TopBar/UpdateBanner/NavBrand removed; the
  58-04 page-guard entry cleared.
- `1aeff214` — web/static rebuilt from `1e430982` (89 files, web/static only; `git show --stat` checked, a rebuild
  afterwards left the tree clean, L-089).
- `4d2df6ad` — review round 1: m1, m3, m4, N1–N5 (below), each with a test.
- `3031fe74` — web/static rebuilt from `4d2df6ad` (86 files, web/static only; proven the same way).

**Entry chunk (L-015):** `index-*.js` **2,769,649 B** at the base → **2,780,343 B** (+10,694 B, +0.39 %); CSS
91,890 → 95,515 B. Every lazy route stays lazy (Run Detail, Workflow detail, the Flow map; pinned by
`route-sweep.test.tsx` "the heavy routes stay lazy"), and the routed page now renders inside a Suspense in `<main>`, so a
lazy page loads inside the frame instead of replacing the whole app with the loading screen.

**Changed (web only; no backend, no migration, no new dependency).**
- New in `web/src/shared/layout/`: `Rail.tsx`; `ContextPanel.tsx` (the frame, inline or overlay); `panel-parts.tsx`
  (`PanelLabel`, `Row`, `Tree`, `TreeNode`, `TREE_KEY_PREFIX`); `panel-registry.ts` (`PANELS`, `panelFor`, `PanelDef`);
  `panels.tsx` (the minimal bodies); `panel-state.ts` (`RouteHandle`, `useCanvasRoute`, `useNarrow`, `NARROW_QUERY`,
  `usePanelUi`, `usePanelControls`, `dropOverlay`, `RAIL_W` 72, `PANEL_W` 248, `OVERLAY_BELOW` 1100); `escape-stack.ts`
  (`useEscape`, `escapeDepth`); `shell-hotkeys.ts` (`useShellHotkeys`, `isTypingTarget`, `modKey`); `bottom-bar.ts`
  (`useBottomBar`, `useBottomBarShowing`); `account.ts` (`accountInitials`, `scheduleNeedsYou`, `ENVIRONMENTS_PATH`,
  `KIRO_PATH`, `UPDATES_PATH`).
- Rewritten: `AppShell.tsx`, `CommandPalette.tsx`, `nav.ts` (`SectionId`, `NavItem.section`, `PRIMARY_NAV` = Home ·
  Boards · Chat · Runs · Schedules · Knowledge · Catalog, `SETTINGS_NAV`, `sectionOf`, `railSection`),
  `features/notifications/NotificationBell.tsx` (the corner bell); `PageHeader.tsx` (default crumbs, `PageCrumbs`);
  `breadcrumbs.ts` (Quality, Features crumb, `usePageCrumbs`).
- Deleted: `shared/layout/Sidebar.tsx`, `TopBar.tsx`, `NavBrand.tsx`, `nav-brand.ts`, `features/system/UpdateBanner.tsx`
  (its flow lives on as `features/system/UpdateSection.tsx`), the `.nav-row`/`.nav-ico` CSS.
- New elsewhere: `features/needs-you/hooks.ts` (`useNeedsYou`, 30 s), `features/settings/tabs.ts` (`SETTINGS_TABS`,
  `SETTINGS_TAB_LABELS`, `resolveSettingsTab`: the one tab list for the page and the panel, L-109),
  `features/notifications/group.ts` (`groupByDay`), `features/system/UpdateSection.tsx`.
- Changed: `app/router.tsx` (exports `routes`; `handle: CANVAS` on the Flow map, the stage workspaces and the story design
  chat); `features/chat/ChatPage.tsx` (no in-page session list) + `SessionList.tsx` (`embedded`; rename Esc
  `preventDefault`); `features/features/StageWorkspaceHeader.tsx` (the route trail above the title);
  `StageBuilderPage.tsx` (immersive Esc through `useEscape`); `features/testing/RecordingBar.tsx` (`useBottomBar`);
  `features/testing/flow/FlowMapPage.tsx` (`crumbs={[]}`); `features/settings/SettingsPage.tsx` (tabs from `tabs.ts`,
  `UpdateSection` in General); `features/notifications/hooks.ts` (`useNotifications(enabled, unread)`);
  `lib/query/keys.ts` (`qk.notifications.listUnread`, `qk.systemUpdate`); `stores/prefs.ts` (`panelOpen` /
  `PANEL_OPEN_KEY` = `genesis.panel-open`, default open; `navCollapsed` gone); `shared/ui/icons.ts` (Gift, PanelLeft,
  ShieldAlert, UserRound); `styles/tokens.css` + `tailwind.config.ts` (`--rail-on`/`text-rail-on`,
  `--rail-dot`/`bg-rail-dot`, `--scrim`/`bg-scrim`, `--count-bg`/`--count-fg` → `bg-count text-count-fg`);
  `styles/index.css` (`.bell-ring`, `.search-drop`); `test/page-guard/allow-list.ts` (the 58-04 CommandPalette entry
  removed, same commit as the scrim token).
- Probe: new `scripts/probes/phase58-04-shell.mjs`.

**Consumer → new home (L-094).**

| Removed part | Where it went |
|---|---|
| TopBar breadcrumbs (`useBreadcrumbs`; the `useSetCrumb` callers unchanged) | `PageHeader` shows `usePageCrumbs()` (the trail without Home) when no `crumbs` prop is passed, so every `<Page title>` page shows it; `StageWorkspaceHeader` renders `PageCrumbs` above its title. **Gaps until their sub-spec:** Run Detail (hand-made header; it keeps "Back to runs" and the lit Runs rail item) → 58-07; Chat, the board, Memory, the story design chat (no trail before either: their trail was only Chat / Workbench / Home) → 58-11 / 58-06 |
| TopBar ⌘K button | the rail's Search item; ⌘K / Ctrl-K and "/" in `shell-hotkeys.ts` |
| TopBar theme toggle | the rail's sun/moon (`useTheme().toggle()`); the palette's "Switch theme" action |
| TopBar `NotificationBell` | the corner bell, mounted once in `AppShell` |
| NavFooter update pill + UpdateBanner (+ `UPDATE_BANNER_ID` focus) | the rail's Settings dot; the bell's update card ("What's new" → `/settings/updates`, which opens General until 58-08); the banner's apply flow as `UpdateSection` in Settings → General (58-08 moves it onto Settings → Updates) |
| NavFooter version `v{GENESIS_VERSION}` | `UpdateSection` always shows the running version (review m1); 58-08 Updates takes it over |
| NavFooter Kiro sign-in line / Sign in link | the rail avatar (tooltip "Kiro · <email>", signed out a muted icon), linking `/settings/kiro` (opens General, where KiroSection is) |
| NavTop wordmark + dev-environment line / collapsed badge | the rail mark's badge (dot / triangle / "+"; the latter two link Settings → Environments) |
| Sidebar Workbench board list + its "+" | the Boards panel body (rows with total and attention dot, the "+" opens `AddApplicationsDialog`) |
| Sidebar primary nav rows | the rail (`PRIMARY_NAV`); Documents and Memory → Knowledge (rail) + the Knowledge panel rows |
| `navCollapsed` / `genesis.nav-collapsed` | `panelOpen` / `genesis.panel-open` (the old key is not read) |
| `rightRail` prop | removed (no caller) |
| ChatPage's in-page `SessionList` | the Chat panel body (`SessionList embedded`) |

**Tests and counts.** Web vitest **117 files / 1625 tests** (base 115 / 1529); lint 0 errors, 20 warnings (the base
count); `tsc` clean; `npm run build`.
- `shared/layout/shell.test.tsx` rewritten (55): the rail (order, routes, aria-current on 14 nested paths, no section
  for an unknown path, the Runs count and hidden at 0, five Schedules-dot cases, the Settings dot, three env-badge shapes,
  nothing claimed before shell-status loads, the avatar from the collab name / the email / signed out, the toggle); the
  panel (which sections have one, every minimal body, Hide + ⌘\ + Ctrl-\ + persistence, ⌘\ with no panel, the rail
  re-shows it, a canvas route starts hidden and ⌘\ shows it for that view only, the overlay below 1100 px with focus in
  and back, Esc, scrim click, a pick, a resize to wide, the rename-Esc case); search (three openers, "/" in text fields,
  every group in order, server hits not re-filtered, ↓ ↵ walk, Add application / Switch theme, centring + scrim token +
  jest-axe, `modKey`); one Esc over two overlays; breadcrumbs in the header.
- New `shared/layout/panel-parts.test.tsx` (4, jest-axe): Row link/button/active, Tree elbows, active leaf, stored
  open/closed per tree, a closed group's first child badge, an unreadable stored value.
- New `app/route-sweep.test.tsx` (50): every child route of "/" renders inside the shell with the whole API answering
  404, and the three heavy routes are `React.lazy`.
- `features/notifications/bell.test.tsx` (+6): float-light pill, ring class, `bg-count`, corner position and raised above
  a bottom bar; All/Unread (server `?unread=true`, focus after ✓ on Unread); Today/Earlier grouping; tiles and unread
  marks + jest-axe; the update card and no settings link; none without an update.
- `styles/themes.test.ts`: 49 pairs per theme × mode (was 45): the rail count pill, `--rail-on` on `--rail-active`, the
  bell icon at rest (≥ 3:1) and the bell count at rest (≥ 4.5:1), both faded to opacity 0.78 over `--bg` (58-03 N3).
- Changed: `breadcrumbs.test.tsx` (Quality, Features crumb, "no crumb says Testing" over six paths),
  `page-parts.test.tsx` (the default trail and `crumbs={[]}`), `executions.test.tsx` (the one Executions link is the
  header trail's), `FlowMapPage.test.tsx` (no route trail beside the canvas trail), `system.test.tsx` (UpdateSection,
  the version line), `prefs.test.ts` (`panelOpen`).
- Negative controls run by me: with the m3 and m4 fixes reverted their tests fail; the first probe run (count pill
  `bg-danger`) failed in dark at 3.88:1, which is what led to `--count-bg`.

**Real browser (L-090).** `node scripts/probes/phase58-04-shell.mjs` (vite from `web/`, an in-process mock serving the
recorded fixtures): **no problems**. Geometry at 1024/1280/1440/1920, light and dark, Indigo and Ember: rail 72 px,
panel 248 px inline from 1100 px with `<main>` at 320 px, an overlay at 1024 px (`<main>` stays at 72 px), no sideways
page scroll, every rail label on one line inside the rail, the bell 20 px from the right edge at `.float-light`, the
palette centred over the content within 2 px and ≤ 640 px. Contrast on all 7 themes × 2 modes: rail idle label worst
**6.87:1** (Ocean light), the active item **8.88:1**, the bell icon at rest **3.56:1**, the bell count at rest
**5.30:1** (the jsdom resolver gives the same 3.56 and 5.30). `bg-rail-dot`, `text-rail-on`, `bg-scrim`, `bg-rail`
generate CSS (L-123). Screenshots (not committed): `/tmp/genesis-probes/phase58-04-shell/` — `{home,runs,settings}-
<width>-<indigo|ember>-<light|dark>.png`, `runs-1024-overlay-*.png`, `search-1440-*.png`, `bell-1440-*.png`.

**Review.** `reviews/58-04-review.md`. Round 1 SHIP with minors: m1 the running version shown nowhere when up to date →
`UpdateSection` version line; m2 Run Detail has no trail → recorded above (58-07); m3 Esc in the Chat panel's rename
field also closed the overlay → `preventDefault`; m4 ✓ on Unread dropped focus to `<body>` → refocus the heading; m5
the Flow map `crumbs={[]}` test cannot fail today → **accepted**: the Flow map's route trail is already empty (the last
matched route is the dropped current page), so the test is a pin; the opt-out itself is tested discriminatingly in
`page-parts.test.tsx`; N1 `qk.systemUpdate`; N2 the probe serves `latest v0.86.0` (the recorded fixture stays as
recorded); N3 `modKey()` (⌘ / Ctrl+); N4 the route sweep waits on the query client; N5 `dropOverlay`. Round 2 **SHIP**;
its r2-m1 was this As built; its nit n1 (the blocked and applying update states do not name the running version) is left
to 58-08, which rebuilds the card.

**Decisions and deviations (interpretations; no ADR deviation).**
1. **The update action stays reachable before 58-08:** the banner's apply flow moved to `UpdateSection` in Settings →
   General rather than being deleted, so no build between 58-04 and 58-08 loses one-click update. 58-08 moves it to
   Settings → Updates.
2. **Breadcrumbs default in `PageHeader`:** with no `crumbs` prop the header shows the route trail; that reaches every
   `<Page title>` page at once. The trail drops Home (the rail is Home), as the top bar did beside its Home icon; a
   feature trail gains a "Features" crumb (→ `?tab=features`) so deep pages read "<app> › Features › <feature>".
3. **Canvas pages by route `handle`** (`{ canvas: true }`, read with `useMatches`), so the panel is hidden before the
   page renders. On a canvas page ⌘\ shows the panel for that page view only and the stored preference is untouched;
   a new view of a canvas starts hidden again.
4. **Narrow overlay:** opened by a rail item of a section with a panel (the mockup's `go()`) or ⌘\; closed by a pick
   (any link inside it), a scrim click or Esc; it never changes `genesis.panel-open`. ⌘\ in a section with no panel
   does nothing. Focus returns to the element focused when it opened (Safari does not focus a clicked link, so there
   focus returns nowhere: not checked in Safari).
5. **One Esc:** hand-made overlays register in `escape-stack.ts`; Radix layers keep their own Esc (they handle it in the
   capture phase and `preventDefault()`, which the stack skips). An inline field that handles Esc must
   `preventDefault()` too (SessionList's rename).
6. **Badges are in the item's name** (`aria-label` "Runs, 5 need you", "Schedules, a schedule is failing", "Settings,
   Genesis vX available"), starting with the visible label (WCAG 2.5.3); the pills and dots are `aria-hidden`.
7. **Avatar initials:** the first letters of the first two words of the collaboration name, else of the email's local
   part split on `. _ - +` (`ramaswamy.u` → "RU", `dev` → "D"). Both avatar states link `/settings/kiro`.
8. **The Schedules dot** = an enabled schedule whose `state` is `failing`, or `paused` with `pause_reason` `failing`
   (a schedule paused by the user, or switched off, does not count). The rail reads the schedules list on every page
   (no polling of its own beyond `useSchedules`' in-flight poll).
9. **The bell's Unread tab** asks the server (`?unread=true`, new key under `qk.notifications.list`), so an unread
   notice older than the newest 30 still shows. The count pill is a new `--count-bg` (a deep red: `bg-danger` gave
   3.88:1 in dark at the resting opacity). The empty state uses the mockup's words.
10. **Search actions:** Add application opens Home's `AddApplicationDialog` from the shell; Run a workflow… → `/catalog`;
    New schedule → `/schedules/new`; Ask Genesis in Chat → `/chat`; Switch theme → `toggle()`. The palette's left edge
    counts the panel only when it is inline.
11. **Minimal panel bodies duplicate the page's own tabs for now** (Catalog, Settings): the pages keep their tab bars
    until 58-07 / 58-08 rebuild them, so a hidden panel loses nothing.
12. **The app panel's minimal body** lists "All applications" and the tracked applications (the current one active),
    not the app's sections, which `ApplicationDetail` still draws itself until 58-06.

**Lesson candidates.**
- A shell-wide Esc listener meets every inline field that handles Esc itself: such a field must `preventDefault()` (or
  the overlay around it closes too). Radix's layers already do; hand-written `onKeyDown` handlers often do not.
- Contrast of a faded control is the contrast of what it paints: `.float-light` fades the whole pill, so a pair that
  passes unfaded (dark text on the dark danger) can fail at rest. Measure the composited colours, in the token test
  and in the browser.
- A test that pins an opt-out passes vacuously when the default it opts out of is already empty; test the mechanism
  where it bites (here `PageHeader` with and without `crumbs`) and say which test is only a pin.

**Code-map changes (for genesis-docs).** Replace the Phase-27 shell line (`AppShell/Sidebar/…`, `TopBar`, `nav.ts`
"Home-first", `src/version.ts` "shown in the sidebar") with: `shared/layout/` = `AppShell` (Rail · ContextPanel · main
+ Suspense; palette, bell, preflight, onboarding, auto-pull mounted once), `Rail`, `ContextPanel`, `panel-parts`
(PanelLabel/Row/Tree), `panel-registry` (section → panel), `panels` (minimal bodies), `panel-state` (RouteHandle,
canvas, narrow overlay, controls), `escape-stack`, `shell-hotkeys`, `bottom-bar`, `account`, `nav` (sections,
`sectionOf`), `breadcrumbs` (`usePageCrumbs`), `PageHeader` (`PageCrumbs`), `CommandPalette` (Pages · Applications ·
Features · Documents · Actions). `features/notifications/NotificationBell` = the corner bell (+ `group.ts`);
`features/needs-you/hooks`; `features/settings/tabs`; `features/system/UpdateSection` (was UpdateBanner);
`app/router.tsx` exports `routes`; `app/route-sweep.test.tsx`; `scripts/probes/phase58-04-shell.mjs`. Tokens
`--rail-on`, `--rail-dot`, `--scrim`, `--count-bg/-fg`. `version.ts` is read by `UpdateSection` and the bell's update card.

**For 58-05 / 58-06 / 58-07 / 58-08 / 58-11 — the shell APIs.**
- **Panel registry** (`shared/layout/panel-registry.ts`): `PANELS: Partial<Record<SectionId, { title: string; Body:
  ComponentType<{ pathname: string }> }>>`; sections `app | boards | chat | runs | knowledge | catalog | settings` have
  one, `home` and `schedules` none. To own a panel, replace its `Body` (and `title` if needed) here; build the body only
  from `PanelLabel`, `Row` and `Tree` (`panel-parts.tsx`). A body gets the current `pathname` (it sits outside the routed
  page: use `matchPath`, not `useParams`). The frame draws the 56 px header with the title and Hide panel; the body
  scrolls. Links inside the body close the narrow overlay by themselves.
- **`Row`** `{ label; icon?; tile? (an app name → AppTile 22); meta?; trailing?; active?; to?; onClick?; title? }` — a
  link with `to`, else a button; active = `bg-primary-subtle text-primary` + `aria-current="page"`. **`PanelLabel`**
  `{ children; action? }`.
- **`Tree`** `{ label (the nav's name); nodes: TreeNode[]; activeId?; badge?: (id) => ReactNode; storeKey; onPick? }`,
  `TreeNode = { id; label; icon?; to?; children?: TreeNode[] }`. A node without `children` is a single row (icon + label
  + badge); a group is a toggle button (`aria-expanded`) over elbow-connected children (no icons). Open/closed per group
  in localStorage `genesis.tree.<storeKey>` (default open); a closed group shows the first child badge that is not
  null. Bold group + primary icon when it holds `activeId`. 58-06: `storeKey` per application (e.g. `app-<uuid>`) or one
  shared key — decide there; 58-08: `storeKey="settings"` is already used by the minimal Settings body.
- **Canvas mode:** add `handle: CANVAS` (`{ canvas: true }`, `RouteHandle` from `panel-state.ts`) to the route in
  `app/router.tsx`. Today: the Flow map, `…/features/:featureId/:stage` (every stage workspace incl. the spec builder)
  and `…/stories/:storyId/design-chat`.
- **Crumbs:** `<Page title>` / `PageHeader` show the route trail by default (`usePageCrumbs()` = `useBreadcrumbs()`
  minus Home). Add or name crumbs in `shared/layout/breadcrumbs.ts` (`ROUTES` entries may carry `to` for a crumb that
  links somewhere else, as Features → `?tab=features`) and `useSetCrumb(key, label)` from the page; pass `crumbs` to
  override, `crumbs={[]}` for none. A hand-made header renders `<PageCrumbs crumbs={usePageCrumbs()} />`. Quality
  crumbs use `appSectionPath(app, "testing", { view })` today; 58-06's per-child `?tab=` ids go there. Note: `/settings/:tab`
  pages show a "Settings" crumb above the "Settings" title (58-08's tree pages fix it).
- **What each minimal body does today (to be replaced):** Application — "All applications" + the tracked apps (58-06:
  the app tree + switcher + ⋯ menu); Boards — the board rows (attention dot, total) + "+" (58-07/58-11); Chat — the
  embedded `SessionList` (58-07/58-11; `ChatPage` no longer renders it); Runs — "All runs" only (58-07: views with
  `qk.runCounts`, by workflow); Knowledge — Documents, Memory; Catalog — Workflows, Skills, Agents (the page keeps its
  tabs); Settings — the six tabs through `Tree` (58-08: the Settings tree; `features/settings/tabs.ts` is the list to
  retire, every `/settings/:tab` must keep resolving).
- **Needs you (58-05):** `useNeedsYou(15_000)` from `features/needs-you/hooks.ts` shares `qk.needsYou` with the rail's
  30 s poll.
- **Updates (58-08):** move `UpdateSection` (apply flow, version line, `qk.systemUpdate`) onto `/settings/updates`; the
  bell card and the rail dot link `UPDATES_PATH` already; also say the running version in the blocked/applying states
  (review r2 n1).
- **Bottom bars:** a fixed bottom bar calls `useBottomBar(showing)` and the bell sits above it.
- **Esc:** a hand-made overlay uses `useEscape(open, close)`; an inline field that handles Esc calls `preventDefault()`.

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-028", "ADR-049", "ADR-055", "ADR-093"]
lessons  = ["L-010", "L-014", "L-069", "L-089", "L-090", "L-094", "L-123"]
code     = ["genesis/web/src/shared/layout/**", "genesis/web/src/app/**", "genesis/web/src/features/notifications/**", "genesis/web/src/stores/prefs.ts", "genesis/web/src/features/system/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md", "tracker:dev-mockups/b-rail-and-panel.html"]
upstream = ["58-02", "58-03"]
```
