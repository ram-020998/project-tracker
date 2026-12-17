# 58-01 — Findings: the UI revamp to mockup B (rail + context panel) and colour themes

> **Status:** DONE (spec) — Q&A with the user 2026-12-03; decisions D1–D20 in §5, research in §6.
> Parent: `specs/phase-58-ui-revamp.md`. Proposed ADRs: `adr-drafts.md`.

---

## 1. The ask (user, 2026-12-03)

Revamp the Genesis web UI to the approved mockup
`dev-mockups/b-rail-and-panel.html` (direction B, "Rail + context panel", revision 5; shared kit
`dev-mockups/shared/{tokens.css,kit.js,tw-config.js}`). The look and feel must match the mockup exactly. The mockup's
data is dummy data: show only the data points Genesis has. The mockup's colour-theme choice must exist in the real app,
chosen on the Settings page.

## 2. The mockup, screen by screen

- **Shell.** A 72 px rail (`--rail-bg`, a deep tint of the theme's hue; white icons and labels at 62–66 %, the active
  item `color-mix(brand 55 %, rail)`): Genesis mark with an env dot, Search, then Home · Boards · Chat · Runs ·
  Schedules · Knowledge · Catalog; at the bottom Settings (update dot), a light/dark toggle and an account avatar.
  A 248 px context panel opens for Boards, Chat, Runs, Knowledge, Catalog and Settings, and for an opened
  application; Home and Schedules are full pages. ⌘\ hides the panel. No top bar: each page header carries its
  breadcrumb.
- **Search.** The rail item, ⌘K or "/" opens a palette that drops in from the top (Pages, Applications, Actions).
- **Notifications.** A faint bell bottom-right (popover) or a right-edge tab (drawer): two placements to choose from.
  Groups Today/Earlier, All/Unread, mark all read, clear read, an update card, a "Notification settings" link.
- **Home.** Gradient hero (greeting, env + date pill, a status line, chips, an animated "constellation" of app tiles);
  a Chat composer overlapping the hero (app context picker, Skill, attach, suggestions, "Opens in Chat"); a "needs
  you" strip opening a drawer; Applications with All / Needs attention / Pinned filters, a filter box, Add
  application, cards (tile, health, release, pin, Features/Stories/Objects, a sparkline, Board/Ask/Sync, activity),
  6 shown then "Show all". First run: an onboarding checklist.
- **Application workspace.** The panel becomes the app's section tree with a switcher: Summary (Overview, Business
  Map, Object Wiki) · Features · Quality (Library, Regression, Executions, Test Impact, Setup) · Operate (Syncs,
  Releases) · Business Artifacts. Tree groups remember open/closed; rows carry badges only when they say something.
- **Knowledge.** Documents (table: document, source, linked apps, updated) and Memory (cards: scope, text, tags, age).
- **Schedules.** Three summary cards (next up, failing, paused), All/Yours/System, a table (schedule, when, next run,
  last result, on, menu).
- **Settings.** The same tree: General (Appearance, Kiro, Storage, Chat copilot, Updates) · Integrations (MCP servers,
  CLI tools, GitLab) · Environments · Collaboration. Appearance = Theme (Light, Dark) + Colour theme (seven palettes:
  Indigo, Appian, Ocean, Forest, Plum, Ember, Graphite; each sets `--brand` and `--rail`).
- **Not designed** ("keeps its current design"): the main area of Boards, Chat, Runs and Catalog; also Run Detail,
  feature/stage/story pages, test case/scenario pages, the Flow map and capture review.
- **Mockup-only** (not part of the design): the "Mockup" controls panel (theme, colours, font, data state, alerts).

## 3. How Genesis works today (genesis v0.85.0 + Phase 57 commits; read-only survey 2026-12-03)

- **Shell:** `shared/layout/AppShell.tsx` = `Sidebar` (248/64 px, collapse in `genesis.nav-collapsed`) + `TopBar`
  (breadcrumbs, ⌘K button, theme toggle, `NotificationBell`) + `UpdateBanner`. Nav in `shared/layout/nav.ts`
  (`PRIMARY_NAV`); Workbench boards are sub-links in the sidebar. No context panel.
- **Palette:** `shared/layout/CommandPalette.tsx`, ⌘K only (no "/"); Navigate + Actions + server hits from
  `GET /search` (applications, features, documents).
- **Notifications:** `GET /notifications` (`id, source, kind, title, body, link, created_at, read_at`; kinds
  needs_you, failed, auto_paused, missed; source = schedules only), read, read-all, clear-read, delete.
- **Theming:** `styles/tokens.css` (`--brand`, `--brand-secondary`, light/dark classes), `stores/theme.ts`
  (`genesis.theme` in localStorage, OS preference when unset), no-flash script in `index.html`. No palette switch.
  Poppins self-hosted (`@fontsource/poppins`); JetBrains Mono named but not loaded.
- **Settings:** six tabs (General = Appearance switch, Kiro, Storage, Copilot; MCP; CLI; GitLab; Environments;
  Collaboration).
- **Home:** `features/applications/ApplicationsPage.tsx` — hero strip, app grid/list, "At a glance" rail on
  `GET /home?days=`. No composer, needs-you strip, pins or filters.
- **Application page:** `ApplicationDetail.tsx` + `AppSectionNav.tsx` + `appSections.ts`; `?tab=` ids overview,
  business-map (default), object-wiki · features, business-artifacts · testing (`&view=library|regression|executions|
  setup`, plus a Flow map button), test-impact · syncs, releases. Header: Refresh, Full sync, Untrack.
- **Phase 57 (in build)** adds the Flow map (`…/testing/flow-map`), regression packs of flows, captures and the result
  outcome/cause model to the Quality pages.

## 4. The mockup's data points against real data

| Class | Data points |
|---|---|
| Have it (render) | App name, release, open features, stories in progress, objects, bundles, objects by type, orphaned, **most depended on** (`overview.dependency_summary.most_depended_on`, not shown today), last sync, regression status; Object Wiki list + ledger; Library rows; Executions; Syncs; Schedules fields; Documents; Memory; notifications; Kiro, Storage, Copilot, MCP, CLI, GitLab, Environments, Collaboration settings; update available (`GET /system/shell-status`) |
| Derive in the browser | Schedules summary cards; Chat sessions by day; the Overview health banner; sync duration; "never synced" |
| Needs backend work | One "needs you" list (gates, failed runs, failed syncs, failed regressions, with app and wait time); per-app "syncing" and section badges in one call; per-feature stage progress and story count in the features list; Runs view counts; Boards attention marker |
| No data (drop unless decided otherwise) | Per-app sparkline; "last sync N ago" chip; "oldest waiting"; per-pack pass rate; QA env reachable / QA site has the release; release status and story/object counts; Catalog "updates available" and library source; team member list; the user's display name (only the Kiro email) |

## 5. Decisions

| # | Decision | Reason |
|---|---|---|
| D1 | Phase 58 revamps the web UI to mockup B revision 5 with its exact look and feel; it shows only data points Genesis has; Settings → Appearance offers light/dark and the seven colour themes; the mockup's "Mockup" controls panel is not part of the design. | User confirmed the restatement, 2026-12-03. |
| D2 | Phase 58 is specced now, but its build starts only after every Phase 57 sub-spec is built; the releases go in order, Phase 57 then Phase 58. Phase 58 restyles the Quality pages as Phase 57 leaves them, and the Flow map gets its own node in the Quality tree. | User, 2026-12-03: Phase 57 changes the Quality pages and both phases share one genesis working tree, so a parallel build would conflict. |
| D3 | Notifications use the corner bell (placement a): a faint bell bottom right with the unread count, opening a 400 px popover above it. The right-edge tab and drawer are not built. | User, 2026-12-03: the popover hides less of the page than a full-height drawer, matches today's popover, and does not compete with the Home "needs you" drawer on the right. |
| D4 | Settings → Appearance → Theme offers Light · Dark · System (the third card fills the mockup's empty slot). System follows the OS `prefers-color-scheme` live; the rail's sun/moon toggle switches light/dark and leaves System. The theme and the colour theme persist in the browser's localStorage, as today, so the pre-paint script applies both without a flash; each origin (main :8760, userb :8761) keeps its own. | User, 2026-12-03: keeps today's follow-the-OS default; localStorage keeps the no-flash first paint (the user did not ask for a backend setting). |
| D5 | The run metrics leave Home: the "At a glance" figures (total runs, success rate, average duration, credits used with provenance, the runs sparkline, the Today/7/30/All range) move to a slim strip at the top of the Runs page, still read from `GET /home?days=`. Home is built as drawn. This amends ADR-049's 27-11 amendment (metrics on the landing). | User, 2026-12-03: the metrics sit beside the runs they describe and Home stays as the mockup draws it. |
| D6 | Home's "needs you" strip and drawer are built on a new read-only `GET /needs-you` (program code, one pass): items of kind gate (approval/escalation) or pre_mutation, failed_run, failed_sync and failed_regression, each with title, detail, app, waiting since, link and action label. The rail's Runs badge and the strip read the same list. This puts an API sub-spec in the phase. | User, 2026-12-03: one home for "what needs you", no per-run request fan-out in the browser. |
| D7 | A failed run counts as "needs you" while it is the newest run of its workflow for its app (or of its workflow, for a run with no app) and is under 7 days old; a rerun, restart or newer run clears it. No dismiss, no new table. Gates leave when answered; failed sync and failed regression clear when the next one passes. | User, 2026-12-03: the same "latest of its kind" rule as syncs and regressions, with no stored state and no migration. |
| D8 | Four additive read-only API fields are built (no migration): `GET /applications` gains `sync_running` and `quality {active_execution, failing_count}`; `GET /applications/{uuid}/features` gains per-feature stage statuses, `stories_finalized_at` and the story count; a new `GET /runs/counts`; `GET /workbench/boards` gains `attention`. They feed the app health "Syncing…", the app-tree badges, the Features stage bar, the Runs panel counts and the Boards attention dot. | User, 2026-12-03: the mockup's badges and progress bars with real data, at the cost of small read-only changes in the API sub-spec. |
| D9 | Business Artifacts keeps today's content and grid: the app's linked documents in the existing `DocumentTable` (same columns, Add documents, Sync all, Unlink). Only the styling changes, to the mockup's table look (the bordered `Box`, the uppercase header row, row hover). The mockup's generated-artifact cards are not built. | User, 2026-12-03: "show the same grid which we show today and just enhance the UI". |
| D10 | Where a mockup page's layout differs from today's, the mockup's layout is adopted wherever Genesis has the data (e.g. Features as a table with the stage bar, the Overview health banner and "most depended on", Schedules summary cards), and every view, filter and action today's page has is kept (Memory keeps Graph/List/Review, its list takes the mockup's card style; Documents keeps its filters and actions, its columns are the union of today's and the mockup's). D9 (Business Artifacts) is the one exception. **Every page, designed or not, is consistent with every other:** one shared set of page primitives (page header with breadcrumb, title, description and actions; the bordered section box; the table header and row style; the filter chips; the empty state; the result/health marker; the badge), the same spacing scale and widths, and the same motion; the review checks every page against them. | User, 2026-12-03: "b — but make sure all pages are consistent with each other". |
| D11 | Pages the mockup does not draw keep their parent's panel with the matching item selected: under an application the app tree stays (feature, stage and story pages → Features; test case, scenario, library item, execution, capture and Flow map pages → their Quality child; an object's wiki page → Object Wiki); Run Detail keeps the Runs panel; a chat session keeps the Chat panel; the schedule wizard and detail are full pages like Schedules. Canvas-heavy pages (Flow map, stage workspaces, story design chat) open with the panel hidden; ⌘\ shows it. | User, 2026-12-03: the user never loses their place and canvases get their room. |
| D12 | Dropped controls get new places: Refresh and Full sync move to the Syncs page header as Sync now (primary) and Full refresh, and Home app cards keep Sync; Untrack (with today's ConfirmDialog) and Copy app UUID move to a ⋯ menu beside the app switcher in the app panel; the Catalog panel lists Workflows · Skills · Agents (`/catalog/agents` kept); the update banner is removed, and an update shows as the rail Settings dot, a card in the notifications popover and Settings → General → Updates (installed vs available version, the existing update action, a link to the release; no "What's new" list, since no API returns release notes). | User, 2026-12-03: accepted all four as proposed. |
| D13 | Every existing URL is kept (`/workbench`, `/documents`, `/memory`, `/settings/:tab`, the app `?tab=` ids); only labels change. New URLs only where the structure is new: one path per Settings tree page (`/settings/appearance`, `/settings/updates`, …; `/settings/general` opens Appearance, every current `/settings/:tab` still resolves) and one `?tab=` id per Quality child (`library`, `regression`, `executions`, `setup`, `flow-map`, …; the old `?tab=testing&view=…` opens the same page). No backend link changes. | User, 2026-12-03: backend-built links (notifications, `GET /search`), bookmarks and stored links keep working with no redirect layer. |
| D14 | The Home composer hands off to a new Chat session: Enter opens a new session and sends the text and any attached images; picking an app adds a visible first line ("About the application <name> (uuid <uuid>):") and the agent uses its existing read-only KB tools; Skill opens Chat's `/` skill list and inserts the slash command; suggestion chips are fixed general prompts, plus a chip naming an app's failing sync or regression from real data. Chat gains one small entry point: open a new session with a first message (and images). No chat backend or session-model change. | User, 2026-12-03: Chat has image attachments and the `/` skill palette but no app context (`genesis/api/chat.py`, `web/src/features/chat/Composer.tsx`); a visible prefix keeps the backend unchanged. |
| D15 | Pinned applications live in the browser's localStorage (`genesis.pinned-apps`, a list of app UUIDs), like the theme (D4): no backend change, no migration, each origin keeps its own. Pinned apps sort first; the Home filter is All · Needs attention · Pinned; an untracked app is dropped from the list. | User, 2026-12-03. |
| D16 | Names come from what Genesis has: the Home greeting uses the collaboration identity's display name when one is set, else no name ("Good afternoon"); the rail avatar's initials come from that name, else the Kiro email's local part (`ramaswamy.u` → "RU"); its tooltip reads "Kiro · <email>"; signed out, the avatar is a muted icon linking to Settings → Kiro. No new setting. | User, 2026-12-03: `GET /system/shell-status` gives only the Kiro email; a display name exists only in the collaboration identity. |
| D17 | No new font dependency: code names (`font-mono`) keep the system monospace stack (SF Mono / Menlo on macOS); JetBrains Mono stays only as a named fallback, not loaded. Body text stays Poppins (the mockup's default). | User, 2026-12-03: chose (b) over self-hosting `@fontsource/jetbrains-mono`; an accepted small difference from the mockup. |
| D18 | Two ADR changes: **ADR-049 amendment** (rail nav Home · Boards · Chat · Runs · Schedules · Knowledge · Catalog with Settings, theme toggle and avatar pinned; a context panel replaces the top bar and the sidebar's board links; applications and Settings use section trees; run metrics move to the Runs page, D5; existing URLs kept, D13) and **new ADR-097** amending ADR-055 and ADR-093 (a colour theme = a brand + rail pair from a fixed list of seven, with Light/Dark/System; no hard-coded palette colours in components; every page builds from the shared page primitives of D10, enforced by a test as ADR-093's ESLint guard enforces the controls). ADR-095/096 are Phase 57's. Other decisions stay findings decisions. | User, 2026-12-03: accepted the two-change plan. |
| D19 | Below 1100 px viewport width the context panel overlays the content instead of pushing it (opened from a rail item or ⌘\, closed on a pick or an outside click); the rail always stays; wide tables and canvases scroll horizontally inside their own box. The real-browser probe covers 1024, 1280, 1440 and 1920 px in light and dark (L-090). | User, 2026-12-03: content keeps its width and the panel stays one click away. |
| D20 | Defaults accepted as one set: (1) search opens from the rail item, ⌘K or "/" (outside text fields), groups Pages · Applications · Features · Documents (today's `GET /search` hits kept) · Actions (Add application, Run a workflow…, New schedule, Ask Genesis in Chat, Switch theme), no resting pill; (2) default colour theme Indigo, the dark-theme rail one step deeper; (3) hero: env + date pill from `shell-status`, the line "N runs in progress and H of A applications healthy", chips "N running" and "H healthy apps" (no "Last sync"), the orbit of the first six apps (pinned first) with health dots, first run → the setup checklist from today's preflight facts; (4) app card: tile, name, health, release, pin, Features/Stories/Objects, Board (only with a board), Ask (composer with the app, D14), Sync, last activity, no sparkline, six then "Show all"; (5) notifications popover: Today/Earlier, All/Unread, Mark all read, Clear read, the update card, today's per-item mark-read and remove, no "Notification settings" link; (6) rail badges: Runs = needs-you count, Schedules dot when one is failing or paused, Settings dot on an update, the env dot on the mark; (7) Quality tree Library · Regression · Executions · Flow map · Test Impact · Setup, rechecked against Phase 57's built pages before the build (D2); (8) panel 248 px, open state and tree groups persisted in localStorage; (9) the mockup's motion, all off under `prefers-reduced-motion`; (10) every colour theme × light/dark meets WCAG AA (rail labels included), a failing brand is adjusted, not dropped; (11) release genesis only, v0.87.0 (Phase 57 takes v0.86.0), no migration, genesis-workflows and playwright-appian untouched, `web/static` committed. | User, 2026-12-03: accepted all eleven. |
| D21 | **Amends D2's release half (2026-12-14).** Phase 57 and Phase 58 ship as **one combined release**: playwright-appian v0.4.0 → genesis **v0.86.0** (Phase 57 + Phase 58; m0031–m0033, DB v33; no Phase 58 migration) → genesis-workflows v0.30.0. No separate v0.87.0. 58-10 becomes the combined release sub-spec: it runs 57-13's steps as written (they stay in 57-13, one home) in one sequence with Phase 58's. No early CI run of the Phase 57 candidate and no separate run of 57-12 part 7 now: both phases meet CI and live acceptance together at the end (58-09 also runs 57-12 part 7). The one CI run before the release commit stays mandatory (L-112). The build gate of D2 is met: every Phase 57 sub-spec is built (57-13 READY, D68). | User, 2026-12-14: chose (b) over (a) the early CI run and acceptance, and (c) separate releases; accepted that Phase 57 waits for Phase 58 and that a Phase 58 defect can hold it. |
| D22 | **Health order (2026-12-14, from 58-05's build):** in the one health helper (`appHealth`, `app-signals.ts`), "syncing" (`sync_running`) is checked before "never synced" (`last_sync == null`), so a just-added app reads "Syncing…" (info) during its first sync and does not count under Needs attention; a failed sync still wins over both. Order: sync failed → regression failed / error → regression blocked → syncing → never synced → regression running → healthy. | User, 2026-12-14, with the developer's and reviewer's recommendation: a sync the user just started is not something that needs them. |
| D23 | **Composer chips (2026-12-14):** always four suggestion chips; when an app's sync or regression failed, the chip naming it ("Why did <app>'s sync fail?") comes first and replaces the last general prompt (as built in 58-05, as the mockup draws it). | User, 2026-12-14: keeps one row at 1024 px. |
| D24 | **App cards per row (2026-12-14):** Home's app grid follows the mockup — 2 per row below 1280 px, 3 from 1280 px (`sm:grid-cols-2 xl:grid-cols-3`) — reversing Phase 56's "3 per row at every width" (56-01 D16) for the new Home. | User, 2026-12-14: at 1024 px a third card (~285 px) cannot hold the card's counts and actions on one line. |
| D25 | **Library kind sort (2026-12-14, from 58-06's review):** the Library shows the kind as a line under each name (the mockup), and the sort by kind is dropped — the one accepted exception to D10's "keep every action"; the All · Actions · Data setups chips still filter by kind, and search, area, role and status filters stay. | User, 2026-12-14: the chips show each kind on its own, so the sort added nothing. |
| D26 | **Empty Boards panel (2026-12-14, from 58-11's review):** the line reads "Add an application with + to start its board." instead of the mockup's "Finalize stories in a feature to start a board." — finalizing stories does not create a board; boards are added only through "+" (ADR-061, explicit membership). | User, 2026-12-14: accurate and points at the control. |
| D27 | **58-08 build rulings (2026-12-14, the developer's three questions, all as recommended):** (1) the preflight "Fix" links for the kiro-cli, kiro-cli-verified and kiro items change at their source, `genesis/runtime/preflight.py`, from `/settings/general` to `/settings/kiro`, and the hint reads "Settings → General → Kiro" (a small backend change in 58-08, with a test; one home, L-109); (2) the MCP warning badge and the Dev MCP version banner read one hook, `useDevMcpMismatch()`, which fetches `GET /config/devmcp/version` only on the MCP pages and only when the appian-dev bundle is installed — elsewhere the badge shows the cached answer (5 min), so it appears only after the MCP page has checked once in the session; (3) the 5-minute `GET /system/update` check (the one call that fetches tags) is mounted once, headless, in `AppShell` (like `CollabAutoPull`), restoring the old banner's discovery for the rail dot, the bell card and the "New" badge; the Updates page reads the same query key. Facts accepted: `CatalogSection` (in `features/catalog/`) is unmounted and deleted; GitLab shows only the token state with Replace; Updates has no release link (no repo URL in the API); Storage shows one total, no breakdown; Collaboration keeps today's member line. | User, 2026-12-14. |
| D28 | **The Hub site gets the Phase 58 design (2026-12-14; sub-spec 58-13, missed in the original plan).** Scope, all as recommended: (1) visual only, Hub data only — no change to `sail/`, the `gh_mui_*` web APIs or the frozen Hub contract (ADR-064, ADR-092); Phase 58 features with no Hub data stay out (needs you, the bell, the Chat composer, run metrics, pins); (2) rail Home · Boards (Workbench) · Team, then the theme control and the avatar (today's menu: Open Appian, Appian Designer for admins, Sign out); (3) context panel for Boards (board rows) and an open application (switcher + tree Summary (Overview, Object Wiki) · Features); none for Home and Team; ⌘\ and the narrow overlay as in Genesis; (4) a search palette from the rail, ⌘K or "/": Pages, Applications (data the site already loads), Actions (Switch theme, Open Appian); no server search; (5) the theme is chosen in an Appearance popover from the rail's theme button (Light · Dark · System + the seven swatches; the Hub's own storage key, today's `genesis-hub.theme` value still honoured; previews drawn by scoped tokens, no colour literals); (6) Home = the hero (no composer; the session user's name) + the application cards; every other page on ported page parts with every current view, filter and action kept (D10); (7) the 58-03 contrast fixes come over and the smoke test covers every theme × mode; (8) `app.js` split into several deferred scripts if it passes ~2 000 lines; (9) follow `docs/porting-genesis-ui.md` (baseline `f94c365a` → genesis `54b187fc`), append `docs/genesis-sync-log.md`, rebuild and commit the site ZIP, pass the smoke test; commits local on `main`, unpushed; **no acceptance and no release sub-spec for it** (the user deploys the ZIP by hand later). Built by **genesis-appian-dev**. | User, 2026-12-14: the Hub site was missed from the phase; it should look like Genesis. |
| D29 | **58-12, the fix pass after 58-09 round 1 (2026-12-16):** B1 (the corner bell covers Chat's Send), M1 (secondary text on an active row < AA in dark), M2 (the Runs status × workflow filter combination is lost), plus m1–m4 (the dark hero orbit tiles, Appian light tile 7 on the board header, Catalog's prerequisite chips, "Settings" links that now open Appearance) — the minors that break D20 (10) or D13/D27. m5–m8 and the nits go to the backlog; m9 (the ADR-049 draft's version) is genesis-docs' at 58-10. A scoped re-review follows. | User, 2026-12-16: fix what breaks a decision already made, nothing more. |
| D30 | **Runs panel counts with a workflow selected (2026-12-16, M2's open choice):** while a workflow is selected, the view rows (Needs you, Running, Active, Paused, Failed, Done, Cancelled, All runs) show no count; they stay clickable and the table's total is the figure. No backend change. | User, 2026-12-16: no figure can disagree with the table. |
| D31 | **The Runs workflow filter is a dropdown, not a panel list (2026-12-16, user feedback):** the panel's "By workflow" rows go; the Runs page gets back a shared `Select` (ADR-093) in the table toolbar beside search — "All workflows" + one option per installed workflow — writing `?workflow=` and keeping `?status=` (M2). The panel keeps only the Views. Amends 58-07 §1. | User, 2026-12-16: "have the workflow filter as a dropdown and not as a list". |
| D32 | **Release with A15 rows 2–7 open (2026-12-16):** the combined release (58-10) goes ahead after 58-12's round-4 SHIP, with Phase 57's part 7 rows 2–7 (A15) not run; D68 already allowed Phase 57 to ship before part 7. The release notes, both README rows (57, 58) and `context/state/current.md` name the rows not run (L-111); a later Phase 57 finding ships as a v0.86.x patch. Before the playwright-appian tag, **n5** is fixed: the two CLI tests that rely on vitest's 5 s default (`tests/cli/agent-observe.test.ts` "errors: validation shown, then failed calls and console errors once each" and `tests/cli/record-route.test.ts` "usage errors exit 2: the three route options go together…") get explicit timeouts, by genesis-dev as 58-10 §0, so the tag's CI does not fail on load (L-112). The agent-system gap 58-12 hit (the shell guard blocks `sed -i` but not a Python heredoc writing repo files) goes to genesis-docs. | User, 2026-12-16: every Phase 58 row passed or was fixed and re-checked; A15 waits only on recording sessions. |
| D33 | **After the release (2026-12-16): a temporary, explicit override lets the QA environment share the Dev host** (option b), a recorded ADR-082 deviation ("Genesis refuses to run tests when the QA host equals the Dev host or any other environment's host"). The rule "one record cannot be both Dev and QA" stays (the data model needs it); only the host-clash checks (`EnvironmentRegistry._check_qa_rules`, `qa_host_conflicts` → Testing readiness) are skipped while the override is on, with a warning banner in Settings → Environments and Testing → Setup that test data is written to Dev. Ships as genesis v0.86.1 (sub-spec 58-14). Where the switch lives: D34. Rejected: (a) re-tagging Dev as QA (no KB sync or Implementation meanwhile), (c) removing the rule. | User, 2026-12-16: Dev and QA on one Appian environment side by side for a while. |
| D34 | **The override's switch (2026-12-16):** a per-instance flag in the instance's own `environments.json`, top level `"allow_qa_on_dev_host": true|false` (absent = off), turned on and off only by a `genesis` CLI command (`genesis env qa-on-dev-host on|off|status`, run per instance with `gsm exec <name> -- …`), never from the UI. It survives restarts; `gsm add` copies main's `environments.json` to a new instance (`genesis_fleet/manager.py` `_seed_env`), so a new instance inherits main's flag with its environments; existing instances (userb, demo) keep their own. The override lets the QA host equal **the Dev environment's host only**: a QA host shared with any other environment (UAT, Production, Other) is still refused. | User, 2026-12-16: an environment variable would not travel reliably (gsm copies the caller's shell environment, `env = dict(os.environ)`, and keeps no per-instance variables). |

## 6. Research and measurements

### 6.1 Colour-theme contrast (computed 2026-12-03 from the mockup's hex values, WCAG 2.x relative luminance)

The standard: WCAG 2.2 SC 1.4.3 asks 4.5:1 for normal text and 3:1 for large text; SC 1.4.11 asks 3:1 for UI
components ([W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/)). Surfaces: light `--surface-1 #ffffff`, dark `#12151c`;
dark `--primary` = brand 62 % + white (tokens.css); the dark rail = rail 72 % + black; rail labels = white at 62 %;
the active row = text-primary on primary 10 % (light) / 18 % (dark) over surface-1.

| Theme | White on brand (buttons) | Rail label, light / dark | Dark primary-fg on primary | Active row, light / dark | White on the rail's active item, light / dark |
|---|---|---|---|---|---|
| Indigo | 6.29 | 7.16 / 7.50 | 6.69 | 5.41 / 4.79 | 10.18 / 11.43 |
| Appian | 8.21 | 7.31 / 7.57 | 5.27 | 6.85 / **3.96** | 12.33 / 13.52 |
| Ocean | 5.36 | 6.87 / 7.35 | 7.39 | 4.67 / 5.18 | 8.88 / 10.15 |
| Forest | 5.48 | 7.00 / 7.42 | 7.25 | 4.76 / 5.11 | 9.17 / 10.43 |
| Plum | 5.70 | 7.29 / 7.56 | 6.89 | 4.91 / 4.91 | 9.84 / 11.07 |
| Ember | 5.18 | 7.35 / 7.59 | 7.17 | **4.48** / 5.10 | 9.44 / 10.65 |
| Graphite | 5.17 | 7.36 / 7.60 | 7.40 | **4.50** / 5.18 | 9.44 / 10.63 |

Two pairings fail AA (Appian's dark active row 3.96, Ember's light active row 4.48) and Graphite's light active row
sits on the line (4.50). Under D20 (10) these brands are adjusted (e.g. a per-theme dark-primary mix, or a slightly
darker light brand), not dropped; 58-03 fixes the values and the real-browser probe (58-09) re-measures them on the
rendered page, where the canvas and borders differ from this calculation.

### 6.2 Following the OS theme

"System" (D4) listens to `window.matchMedia("(prefers-color-scheme: dark)")` and its `change` event, so a change of
the OS setting re-themes an open page ([MDN: prefers-color-scheme](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme),
[MDN: MediaQueryList change event](https://developer.mozilla.org/en-US/docs/Web/API/MediaQueryList/change_event)). Today's
`stores/theme.ts` reads the preference once, only when nothing is stored.

### 6.3 What the "needs you" list can read cheaply (code, 2026-12-03)

- Waiting gates: runs with status `awaiting_input:gate` (`genesis/runs/store.py:28`); the gate descriptor is read
  durable-first from the latest `gate.awaiting` event (`RunManager.pending_gate`, `genesis/runs/manager.py:818`), so
  its kind and raised time cost one log read per waiting run, with a checkpoint read only on the cold path.
- Run counts: `RunStore.counts_by_status()` already exists (`genesis/runs/store.py:178`).
- An app's runs are matched by `inputs.app_uuid` (`genesis/kb/app_signals.py`); failed sync and regression come from
  the same module's signals.

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-049", "ADR-055", "ADR-093"]
lessons  = ["L-090", "L-123"]
code     = ["genesis/web/src/shared/layout/**", "genesis/web/src/styles/**", "genesis/web/src/features/applications/**", "genesis/web/src/features/settings/**"]
docs     = ["tracker:dev-mockups/b-rail-and-panel.html"]
```
