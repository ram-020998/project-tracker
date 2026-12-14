# 58-04 — App shell: rail, context panel, search and the corner bell

> **Status:** SPEC-DRAFTED 2026-12-03. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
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

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-028", "ADR-049", "ADR-055", "ADR-093"]
lessons  = ["L-010", "L-014", "L-069", "L-089", "L-090", "L-094", "L-123"]
code     = ["genesis/web/src/shared/layout/**", "genesis/web/src/app/**", "genesis/web/src/features/notifications/**", "genesis/web/src/stores/prefs.ts", "genesis/web/src/features/system/**"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md", "tracker:dev-mockups/b-rail-and-panel.html"]
upstream = ["58-02", "58-03"]
```
