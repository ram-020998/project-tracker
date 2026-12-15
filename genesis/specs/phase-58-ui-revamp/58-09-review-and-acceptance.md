# 58-09 — Review, hardening and live acceptance

> **Status:** SPEC-DRAFTED 2026-12-03. Repo: genesis. Parent: `specs/phase-58-ui-revamp.md`. Run by
> **genesis-review** (read-only on code; writes `specs/phase-58-ui-revamp/reviews/58-09-review.md`) after 58-02..58-08
> and 58-11 are BUILT. Findings go to a fix sub-spec (58-12) if needed, then a scoped re-review.

## 1. Code review

1. `genesis-ctx check --since <the base commit before 58-02> --repo genesis` and answer every line OK / VIOLATION /
   N/A, with the file and line for each.
2. Gates on a clean tree: backend `pytest` + `ruff`; web `npm run lint && npm run typecheck && npm test`; `npm run
   build`, then `git show --stat <sha> -- web/static` after the build has settled (L-089).
3. **One CI run of the combined Phase 57 + Phase 58 candidate** before the release commit (L-112; D21: this is the
   first CI run of either phase's local work).
4. Hardening checks:
   - **ADR-097 guard:** `web/src/test/page-guard/allow-list.ts` is **empty** (58-03 started it at 41 entries, each
     owned by 58-04..58-11); `/dev`, the parts' own files and the Home hero are exempt by the scanner, not the list;
     the guard's positive and negative cases exist (L-088); its known gaps (58-03 As built decision 1) are checked
     by a manual search.
   - **Badge and page contrast on real pages (from 58-03 and the Phase 57 backlog item 18):** run
     `scripts/probes/phase58-03-themes.mjs` again and probe every migrated page at 1280 / 1440 / 1920 px in each
     theme × mode for its badges, `fg-subtle` text and `HealthIcon`s.
   - **ADR-093:** no native select, date/time input or browser dialog crept in (the ESLint guard plus a search for
     the Phase 56 D31 gaps).
   - **Tokens only:** no hex / `rgb(` / `hsl(` / palette classes in `features/**` or the shell.
   - **Every old URL resolves** (D13): `/workbench`, `/documents`, `/memory`, each `/settings/:tab`, each `?tab=` and
     `?tab=testing&view=…` form; links built by the backend (notifications, `GET /search`) open the right page.
   - **Nothing lost (D10, D12):** every view, filter and action listed in the 58-05..58-08 and 58-11 As builts is reachable.
   - **Contract parity (L-011, L-039, L-109):** 58-02's list-vs-detail and counts-vs-list tests exist and pass.
   - **Secrets** never render in Settings (only "set" / Replace).
   - **Stale probes (from 58-11's As built):** `scripts/probes/phase56-home-nav.mjs`, `phase56-memory.mjs` and
     `phase56-tints.mjs` read removed shell or header elements: retire them or repoint them at the new shell (the
     58-0x probes cover the same pages); `phase56-app-page.mjs` is already deleted. `phase58-04-shell.mjs` still opens
     `/settings/general`, which now shows Appearance (58-08): repoint it if it means Kiro.
   - **Open items from 58-08:** `GET /system/shell-status` still builds an `update` field the web no longer reads
     (`ShellStatus.update`, the fixtures; review n2) — drop it or document it as unused, so it is not wired back in;
     58-11 r2-n3 (`MenuButton.focusAfterPick` vs `RowMenu`) is still open.
   - **Per-sub-spec bases for `genesis-ctx check`:** 58-02 `369ed680`, 58-03 `5ef4754d`, 58-04 `7bbf3b58`, 58-05
     `3031fe74`, 58-06 `2658ec80`, 58-07 `396c8f08`, 58-11 `6e32fe82`, 58-08 `4bc95f83`; the phase diff is
     `369ed680..HEAD`.
   - **Open nits to decide (58-11 review r2):** n1 record the `ConfirmDialog` opener in `onOpenAutoFocus` rather than
     during render; n2 AppPanel's Untrack (menu → confirm) still drops focus on Cancel — move the "open the confirm
     after the menu's close step" pattern into `RowMenu` and use it there. For the backlog: the Kanban lane background
     `bg-surface-2/60` in `BoardColumn.tsx` generates no CSS (L-123; fixing it is a visible change); the Documents
     page description wraps one word onto a second line at `max-w-2xl` (shared `PageHeader`).

## 2. Live acceptance (on the fleet's main instance after a store copy check; the user confirms the visual items)

| # | Check | Pass when |
|---|---|---|
| A1 | Shell | The rail, the panel per section, ⌘\ hide/show and persistence, the env dot's three states, the avatar (signed in / out) match the mockup |
| A2 | Search | Rail item, ⌘K and "/" open it; "/" in a text field types a slash; every group returns real hits |
| A3 | Corner bell | Popover, All/Unread, Today/Earlier, update card, mark read, remove, Clear read; it never covers a page's last control at 1024–1920 px |
| A4 | Themes | Light, Dark, System (change the OS setting with the page open), the rail toggle; all seven colour themes; no flash of the wrong theme on reload |
| A5 | Contrast | Measured on the rendered page for each theme × mode: buttons, rail labels, active rows, the rail's active item, the hero text ≥ 4.5:1 (record the 14 rows) |
| A6 | Home | Hero (greeting with/without a collaboration name), composer → a new Chat session with the app prefix, a skill and an image, sent once (reload does not resend), suggestions, "needs you" strip and drawer with a real gate and a failed run, pins persisting, filters, Show all, list view, first run on an empty store; a just-added app reads "Syncing…" (not "Never synced") during its first sync (D22); four chips with a failure chip first (D23); 2 cards per row below 1280 px, 3 from 1280 px (D24) |
| A7 | Needs you rules | A failed run disappears after a rerun; a run older than 7 days is not listed; a failed sync and its run are listed once; answering a gate removes it |
| A8 | App workspace | Switcher keeps the section; ⋯ Copy UUID and Untrack; every tree badge state seen on real or fixture data; every section page; drill-down pages select their node; the Flow map opens with the panel hidden. From 58-06's As built: a real sync ending while Syncs or Overview is open clears the banner, the switcher label and the tree dot (≤ 15 s; at once from Syncs); the Business Map capability box on a real map; the Regression "Failing" box for a real pack run's steps; ⌘\ and the narrow overlay in a real browser; both themes on every section; the Library shows the kind under the name with no Kind sort (D25) |
| A9 | Section pages | Runs panel views and counts match the table, the metrics strip range; Boards attention dots; Chat grouping; Catalog rows; Documents app chips; Memory's three views; Schedules cards. From 58-07's As built: the Runs panel counts against the table while a run finishes on Run Detail; the Schedules "Next up" card with a UTC system job beside a schedule in a local zone; the narrow panel overlay at 1024 px opened by hand; a schedule auto-paused after failures counts on both the Failing and Paused cards, and a finished one-time schedule counts as Paused — by design (they mirror the filters), not a defect |
| A10 | Settings | Each tree page; old `/settings/general` opens Appearance; Updates shows the real versions and the update action works on a test install. From 58-08's As built (base `4bc95f83`): a newer tag found by `UpdateCheck` within 5 minutes on any page (rail dot, bell card, "New"), Update to <latest>, the restart and reload, on main and userb; a real Dev MCP mismatch (the badge after the MCP page has checked once, the list row, the warning row); a real Kiro sign-in and sign-out from Settings → Kiro, and the first-run checklist's Fix link landing there (D27); each colour theme × Light/Dark/System on the fleet and System following the OS live; Reclaim space with real terminal runs; Environments' status line against the real dev environment; Collaboration with the Hub enabled and disabled; Safari focus after the Storage and Environments confirms; look at the 14 Appearance screenshots by eye (the 58-08 reviewer opened 2) |
| A11 | Width probe (L-090) | 1024, 1280, 1440, 1920 px, light and dark, Indigo + two other themes: no clipped header, no table overflowing its box, the overlay panel below 1100 px with focus return |
| A12 | Reduced motion | With the OS setting on, no blob drift, orbit, bob, bell ring or fade-up |
| A13 | Keyboard and axe | The whole flow by keyboard (rail, panel, tree, palette, drawer, popover); axe has no serious issue on each page; a screen-reader pass (VoiceOver) over the rail badges' names and the tree (58-04 left it open) |
| A16 | Browsers and the shell's leftovers (from 58-04's As built) | Safari and Firefox: the narrow overlay's focus return (Safari does not focus a clicked link), the palette and the bell; the rail dots' contrast (env, Schedules, Settings) on every theme × mode; the space under the corner bell on every page at 1024–1920 px |
| A17 | Boards, Chat, Knowledge (from 58-11's As built) | On real data: the Boards dots after a design run fails (≤ 15 s); a Home composer question shows in the Chat panel at once; the Documents "Linked to" names for every tracked app and an untracked app's link ("Unknown app"); the Memory cards with real texts (screenshots redacted, L-129); Delete → Cancel returns focus to the opener in Chrome, Firefox and Safari (Safari: a mouse click does not focus a button, so focus may fall to `<body>` — record it); the empty Boards panel line (D26) |
| A14 | Both fleet instances | main (:8760) and userb (:8761) each keep their own theme and pins (separate origins, D4/D15) |
| A15 | Phase 57 part 7 (D21) | 57-12 part 7 runs on the combined candidate as `specs/phase-57-test-flow-model/57-12-review-and-acceptance.md` and 57-20 §9 define it (the rows 57-13 §1.5 lists as never run), with Phase 58's navigation: Testing is now the Quality tree, the header regression badge is the Regression tree badge and the Overview banner. Its verdict is recorded in 57-12's As built; a Phase 57 finding goes to a Phase 57 fix sub-spec, a Phase 58 finding to 58-12 |

Screenshots attached to the review are redacted of real memories and document names before commit (L-129).
Acceptance not run is reported as "Not run", never as passed (L-110, L-111).

## Context manifest

```toml
areas    = ["web-shell", "api", "web-runs"]
adrs     = ["ADR-027", "ADR-049", "ADR-055", "ADR-093"]
lessons  = ["L-011", "L-039", "L-088", "L-089", "L-090", "L-094", "L-109", "L-110", "L-111", "L-112", "L-123", "L-129"]
docs     = ["tracker:specs/phase-58-ui-revamp.md", "tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md", "tracker:dev-mockups/b-rail-and-panel.html", "tracker:specs/phase-57-test-flow-model/57-12-review-and-acceptance.md"]
upstream = ["58-02", "58-03", "58-04", "58-05", "58-06", "58-07", "58-08", "58-11"]
```
