# 58-08 — Settings: the section tree, Appearance and the theme chooser

> **Status:** BUILT 2026-12-15 (§6), review SHIP at round 2 (`reviews/58-08-review.md`). Base genesis `4bc95f83`;
> commits `2fdf356b`, `a7f4f836`, `d38bf9b1`, `cc8820a4`, `54b187fc` (local, not pushed). Was: SPEC-DRAFTED 2026-12-03. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
> **genesis-dev** after 58-11. Visual reference: the mockup's `SettingsPanel`, `SETTINGS_TREE`, `SetHead` and the
> pages `AppearanceSet` … `CollaborationSet`.

## 1. Tree and URLs (D13)

| Group | Page | Path | Body today | Badge |
|---|---|---|---|---|
| General | Appearance | `/settings/appearance` | `AppearanceSection` (rebuilt, §2) | — |
| General | Kiro | `/settings/kiro` | `KiroSection` | — |
| General | Storage | `/settings/storage` | `StorageSection` | — |
| General | Chat copilot | `/settings/copilot` | `CopilotSection` | — |
| General | Updates | `/settings/updates` | new (§3) | "New" when `shell-status.update.available` |
| Integrations | MCP servers | `/settings/mcp[/:id]` | `mcp/McpTab`, `McpDetail` | a warning icon when the Dev MCP version banner's condition holds |
| Integrations | CLI tools | `/settings/cli[/:id]` | `cli/CliTab`, `CliDetail` | — |
| Integrations | GitLab | `/settings/gitlab` | `GitlabSection` | — |
| — | Environments | `/settings/environments` | `EnvironmentsSection` | — |
| — | Collaboration | `/settings/collaboration` | `collab/CollaborationSection` | — |

- `/settings` and `/settings/general` open Appearance; every other current `/settings/:tab[/:id]` is unchanged. One
  resolver, tested for each old and new path. Links that pointed at `/settings/general` for Kiro sign-in now point at
  `/settings/kiro` (list every such link, L-094).
- The panel: title "Settings", the tree (persisted `genesis.settings-tree`), footer "Genesis v<version> · local,
  single user". The tab row of `SettingsPage` is removed.

## 2. Appearance (D4, D20 (2), ADR-097)

- **Theme** box: three cards — Light, Dark, System — each a small preview of the canvas, a card and a brand bar,
  `aria-pressed`, a tick on the current one. System's preview is split light/dark. Picking one calls the 58-03 store.
- **Colour theme** box (header note "Sets the rail, buttons, links and the Home banner"): one card per theme in the
  58-03 list — the mockup's preview (a mini rail with brand pips, a hero gradient bar, two cards, a brand pill), the
  name, the note, a tick on the current one; 4 per row at xl, 2 at sm.
- **Previews use tokens, not hex (ADR-097):** built in 58-03 as `<ThemeScope mode="light|dark" palette={id}>` (the
  palette rules match any element; rail, hero and float tokens are declared on every mode class). Render each preview
  inside its own `ThemeScope`; System's split preview is two of them. The "no colour literals" test calls `scanSource`
  from `web/src/test/page-guard/scan.ts`.
- Choices apply at once; another tab's `storage` event already re-applies them (built in 58-03's store). Use
  `useTheme()` (`mode`, `palette`, `setMode`, `setPalette`) and `THEMES` from `@/styles/themes`.

## 3. Updates (D12)

- Two tiles: Installed (`v<version>`, mono) and Available (`shell-status.update.latest`, the primary-subtle tile) or
  "You're up to date".
- Action "Update to v<x>": the existing update flow the removed banner used (same endpoint, same confirmation and
  restart behaviour; list it in As built). A link to the release on GitLab when the repo URL is known to the app;
  otherwise none. No "What's new" list (no API, D12).

## 4. The other pages (D10: the mockup's layout where the data exists; every field and action kept)

- **Kiro:** a signed-in card (avatar initials per D16, email, a kiro-cli version badge), "Sign-in details" (Start URL,
  Region), "kiro-cli checks" as `HealthIcon` rows from today's readiness checks; Sign in / Sign out as today.
- **Storage:** "Artifacts on disk" with today's figure(s) (a breakdown bar only for parts the API returns; none
  invented), "Retention" with the artifacts root and today's retention plan + confirm, "Reclaim space".
- **Chat copilot:** the enabled `Switch` row, "Limits" (max concurrent runs, starts per minute, gate SLA, allow-list,
  deny-list). The mockup's "Copilot activity" table only if an API returns that history today; otherwise omitted.
- **MCP servers / CLI tools:** the mockup's master-detail (a 300 px list with health icon, name, note, tier badge; an
  "Add custom …" footer; the detail with allowed tools as chips and configuration fields). Kept: the curated
  read-only vs custom editable tiers joined by name (L-012), `NativeMcpSection`, the Dev MCP version banner as the
  detail's warning row, `GwsConnectorCard`, `SailConnectorCard`, apwt as a built-in CLI, delete protection (ADR-091).
  Secrets show only "•••• (set)" with Replace; never a value (security).
- **GitLab:** the connection status row, "Library" fields (token set/not set with Replace, URL, library repository,
  pinned ref when the app knows them), "Test connection" if today's page has it.
- **Environments:** one card per environment (label, `dev`/`qa` badge, URL mono, notes, status line, Edit), "Add
  environment". Kept: every form field (Label, URL, API endpoint, Type, Products, Notes, LCP username and password,
  DevOps API key) in the existing form; credentials stay in the secret store (ADR-048). The footnote about
  `environments.json`.
- **Collaboration:** status rows (`GENESIS_COLLAB_ENABLED`, Hub reachable, the enable `Switch`, ADR-065), "Your
  identity", "Your team" with today's join/create team and pull/adopt. A member list only if the API returns one.

## 5. Tests and gates

**Folded from 58-03's As built:** clear the 58-08 allow-list entries (`CopilotSection` table, `StorageSection` colour —
its hand-made scrim) in the migrating commit; page-level empty states pass `EmptyState framed`.

**Folded from 58-04's As built (§9 "For 58-05 …"):**
- **Updates:** the banner's one-click update now lives in `features/system/UpdateSection` (apply flow, version line,
  `qk.systemUpdate`) under Settings → General; move it onto `/settings/updates` (§3). The bell card and the rail dot
  already link `UPDATES_PATH`. Also show the running version in the blocked and applying states (58-04 review r2 n1).
  Settings → General shows the running version today (58-04 review fix); keep the version visible on Updates and in
  the panel footer.
- **The panel:** replace the `settings` body in `shared/layout/panel-registry.ts` (today the six tabs through `Tree`,
  `storeKey="settings"`, from `features/settings/tabs.ts`) with §1's tree; retire `tabs.ts`; every `/settings/:tab`
  keeps resolving. Remove `SettingsPage`'s own tab bar (the minimal body duplicated it until here).
- **Crumbs:** `/settings/:tab` pages show a "Settings" crumb above a "Settings" title today; the tree pages fix it
  (crumbs "Settings › <group>", title = the page).
- **Folded from 58-06's As built:** the only 58-06 link into Settings is Setup's "Settings → Environments" (the QA
  environment); `/settings/environments` must keep resolving to the Environments page.
- **Folded from 58-07's As built:** a `CatalogSection` component with local Workflows | Skills tabs still exists in
  `features/settings/` (untouched by 58-07). Settings has had no Catalog tab since ADR-049's 27-11 refinement and the
  §1 tree has none. Find every place it is mounted (L-094): if nothing reachable mounts it, delete it with its tests;
  if something does, report it before changing anything — the Catalog lives at `/catalog` with its panel (58-07).
- **Folded from 58-11's As built:** the guard allow-list holds only this sub-spec's two entries (`CopilotSection`
  table, `StorageSection` colour); it must be empty after 58-08. `ConfirmDialog` now returns focus to its opener:
  move StorageSection's hand-made scrim and confirm onto it. If you touch `MenuButton`, align its `focusAfterPick`
  with `RowMenu.focusAfterPick` (which returns an element; 58-11 review r2-n3).
- **D27 (2026-12-14):** (1) change the preflight "Fix" links for kiro-cli, kiro-cli-verified and kiro in
  `genesis/runtime/preflight.py` to `/settings/kiro` and the hint to "Settings → General → Kiro", with a backend test
  (the one backend change here; pytest + ruff join the gates); (2) the MCP badge and the Dev MCP banner read one hook,
  `useDevMcpMismatch()`, that fetches `GET /config/devmcp/version` only on the MCP pages and only with the appian-dev
  bundle installed, the badge elsewhere showing the cached answer; (3) mount the 5-minute `GET /system/update` query
  once, headless, in `AppShell` (like `CollabAutoPull`); the Updates page, the rail dot, the bell card and the "New"
  badge read that one key. `CatalogSection` lives in `features/catalog/`, is unmounted, and is deleted; GitLab shows
  only the token state with Replace; Updates has no release link; Storage shows one total.

- Vitest + jest-axe: the path resolver (old and new); the tree and badges; Appearance (each card, store calls, the
  cross-tab `storage` event, no colour literals in previews); Updates (available / up to date, the update action);
  every kept field and action per page (list them in As built); secrets never rendered.
- `npm run lint && npm run typecheck && npm test`, `npm run build`, commit `web/static/` (L-089).
- Real-browser screenshots of Appearance in every theme × Light/Dark (14), and of MCP and Environments at 1280 and
  1024 px (L-090).

## 6. As built

**Base (for 58-09's `genesis-ctx check --since`):** genesis `4bc95f83` (58-11's last commit; tree clean on master at
start). Other repos untouched.

**Commits (genesis master, local only; nothing pushed or tagged; the release is the combined 58-10).**
- `2fdf356b` — backend (D27 (1)): `genesis/runtime/preflight.py` `KIRO_SETTINGS_PATH = "/settings/kiro"` for the
  `kiro-cli`, `kiro-cli-verified` and `kiro` Fix links (were `/settings/general`), the hint "Sign in under Settings →
  General → Kiro."; `tests/test_preflight.py` (new `test_the_three_kiro_items_link_settings_kiro`) and
  `tests/test_kiro_readiness.py`; the web's recorded fixtures `preflight.json` / `preflight-unverified.json`.
- `a7f4f836` — the web change (§1–§4) and the probe `scripts/probes/phase58-08-settings.mjs`.
- `d38bf9b1` — web/static rebuilt from `a7f4f836` (88 files, web/static only).
- `cc8820a4` — review fixes m1, n1, n3 (below).
- `54b187fc` — web/static rebuilt from `cc8820a4` (86 files, web/static only).
- Each commit was staged by file after reading `git status`. Each bundle commit was checked with
  `git show --stat <sha> -- web/static` once the build had settled, and a rebuild afterwards left
  `git status --short --untracked-files=all` empty (L-089). The reviewer confirmed both bundles with an out-of-tree build
  and `diff -r`. (A first attempt at `2fdf356b` swept in the staged `tabs.ts` deletion; I undid that local, unpushed
  commit with `git reset --soft` and recommitted it alone, so every commit builds.) Entry chunk `index-*.js` 2,838,739 B
  at the base → **2,845,940 B** (+7.2 KB, +0.25 %).

**Changed.** 52 files outside `web/static` (+2635 −1208). One backend file (above); no migration, no new dependency.
- New in `features/settings/`: `tree.ts` (`SETTINGS_TREE`, `SETTINGS_PAGES`, `SettingsPageId`, `resolveSettingsPage`,
  `settingsPage`, `settingsPath`, `settingsTreeNodes`, `DEFAULT_SETTINGS_PAGE`: the one list, L-109), `SettingsPanel.tsx`
  (`SettingsPanelBody`: the tree, the badges, the footer), `SettingsHeader.tsx` (crumbs "Settings › <group>", the page
  as the h1, the description, actions), `components/SecretField.tsx` ("•••• (set)" + Replace).
- New in `features/system/`: `UpdateCheck.tsx` (the headless poll); `hooks.ts` gains `UPDATE_POLL_MS`,
  `useSystemUpdate`, `useUpdatePoll`, `availableUpdate`.
- Rewritten on the page parts: `SettingsPage.tsx` (no tab bar; one page per tree row), `AppearanceSection`,
  `KiroSection`, `StorageSection`, `CopilotSection`, `GitlabSection`, `EnvironmentsSection` (the list part; `EnvDialog`
  unchanged except an L-123 class), `mcp/McpTab`, `mcp/McpDetail`, `mcp/NativeMcpSection` (no own version read),
  `mcp/DevMcpVersionBanner` (the warning row), `manager/ResourceManager` (the 300 px master-detail, `note`,
  `attention`), `cli/CliTab`, `cli/CliDetail`, `cli/GwsConnectorCard`, `cli/SailConnectorCard`,
  `features/collab/CollaborationSection` (status rows, boxes), `features/system/UpdateSection` (the Updates page).
- `features/settings/hooks.ts`: `useDevMcpMismatch(pathname)` and `isMcpSettingsPath`; `useDevMcpVersion` is now
  module-private.
- Shell: `shared/layout/panel-registry.ts` (settings → `SettingsPanelBody`), `panels.tsx` (the minimal body removed),
  `AppShell.tsx` (mounts `UpdateCheck`), `Rail.tsx` and `features/notifications/NotificationBell.tsx` (read
  `useSystemUpdate`), `breadcrumbs.ts` (`/settings/:tab` labelled from the tree), `account.ts` (comment).
- `shared/ui/confirm-dialog.tsx`: optional `confirmDisabled`.
- Deleted: `features/settings/tabs.ts`; `CatalogSection` in `features/catalog/CatalogPage.tsx` (no mount anywhere,
  `git grep` checked; no test imported it; the stale handler comment in `settings.test.tsx` removed).
- `test/page-guard/allow-list.ts`: the two 58-08 entries removed in the migrating commit — **the allow-list is empty**
  (`PAGE_GUARD_ALLOW = []`), asserted by the new `page-guard.test.ts` case "58-08: the allow-list is EMPTY … and the
  tree has no violation".
- `lib/query/keys.ts`: the `qk.systemUpdate` comment (review n1).

**Every link that meant Kiro sign-in on `/settings/general` (L-094).** The three backend preflight items (above; the
first-run checklist's Fix links); the web had none of its own (the rail avatar already used `KIRO_PATH`). Every
remaining `/settings/:tab` link resolves to its page: `/settings` (LaunchForm, WorkflowsTab, SkillsTab "Set your GitLab
token in Settings" — now open Appearance, as `/settings` opened General before; not Kiro links), `/settings/environments`
(SetupView, problems.ts, SiteSection, VerificationDialog, the rail badge; 58-06's Setup link), `/settings/cli` and
`/settings/collaboration` (preflight). `settings-tree.test.tsx` scans the web tree for any `/settings/general` link
(with a positive corpus) and finds none.

**Tests and counts.** Web vitest **135 files / 1952 tests** (base 132 / 1873; +3 files, +79 tests); lint 0 errors, 20
warnings (the base count); `tsc` clean; `npm run build`. Backend `pytest` **2984 passed, 5 skipped** (full app suite);
`ruff check genesis` clean.
- New `features/settings/settings-tree.test.tsx` (45): the resolver for every old and new tab (13); the tree order and
  groups; each of 14 paths (old and new, with `/:id`) renders its h1 (the only one), the crumbs and one current tree row;
  the shell's Settings paths; no `/settings/general` link; the panel is registered, its groups, rows and footer
  (jest-axe); a closed group persists in `genesis.tree.settings` and shows its child's "New"; the "New" badge (name for a
  screen reader) and none when up to date or unreadable; the MCP warning on the MCP page (with the detail row and the
  list row from the same reader); none on a match or without the bundle (no request then); **no devmcp/version or
  native-mcp request on `/settings`, Appearance, Kiro, Environments, Updates and `/runs`**; the cached badge on
  Appearance after the MCP page checked, with no new request.
- New `features/settings/appearance.test.tsx` (12): the Theme cards (`aria-pressed`, tick, border); each of Dark,
  System, Light calls `setMode` and `<html>` re-themes; each preview its own ThemeScope, System split light | dark; one
  colour card per `THEMES` entry with name and note, 2 / 4 per row; each colour preview drawn by its own palette in the
  shown mode (rail, active pip, hero bar); `setPalette` changes the store, the stored key and `<html data-palette>` at
  once; another tab's `storage` event re-applies; jest-axe; **no colour literal** (`scanSource`) and a negative control
  (the mockup's hex and arbitrary colour are caught in this file).
- New `features/settings/settings-pages.test.tsx` (15): Storage (one total, the root, Reclaim → ConfirmDialog with the
  count, size and policy, Cancel returns focus, Purge applies; nothing to reclaim → Purge disabled, jest-axe); GitLab
  (set → "•••• (set)" + Replace, Replace focuses a password field, Save posts, the value never in the DOM, jest-axe;
  review m1 regression; no token → warning row); MCP (a set secret masked + Replace, a public field editable, a replaced
  secret posted once and masked again, never in the DOM; the 300 px master-detail, tier badge, note, Add custom server,
  the detail boxes); Kiro (initials "AL" from the collaboration name, email, version badge, Sign out, the Start URL; the
  checks as HealthIcon rows with the remedy; signed out: muted avatar, Start URL and Region, Sign in to Kiro, jest-axe);
  Copilot (activity on DataTable, columns, Limits box); Environments (card parts, status line from shell-status, "Not
  checked", Set as dev / Edit / Delete, the footnote, the header actions, the auto-fill grid pin; the framed empty state);
  Collaboration (both ADR-065 gates as rows, Hub row, switch, Hub app UUID, identity, member line, Sync now, jest-axe;
  env master off: two rows, switch disabled, the how-to note, no team).
- `shared/layout/shell.test.tsx` (+5): on `/runs`, `/applications`, `/settings/appearance` and `/settings/updates` the
  shell has exactly one `GET /system/update` observer with `refetchInterval` (5 min) and sends one request; moving onto
  the Updates page starts no second poll and sends no request; the Settings dot follows `/system/update`, not
  shell-status's local tags; the panel test lists the tree.
- `features/system/system.test.tsx`: the Updates page (up to date, unknown, available tiles and the header action, the
  apply flow names the running version, blocked names the running version, no "What's new", no release link, jest-axe);
  the preflight Fix links are the backend's own (`/settings/kiro`, `/settings/environments`).
- Changed: `settings.test.tsx` (paths instead of tab clicks, no tab bar, tiers in the list, "Add custom server"),
  `environments-type.test.tsx` ("Add environment", shell-status handler), `bell.test.tsx` (the card reads
  `/system/update`; shell-status's local tags are ignored), `page-guard.test.ts` (the empty allow-list).
- Negative controls run by me: the m1 test failed before the fix; the first probe run failed on 3 environment cards per
  row at 1280 and on the appian-dev row reading "Configured" beside "Dev MCP version mismatch", which led to the
  auto-fill grid and `ResourceListItem.attention`.

**Real browser (L-090).** `node scripts/probes/phase58-08-settings.mjs` (vite from `web/`, an in-process mock over stub
data; no fleet): **no problems**; screenshots in `/tmp/genesis-probes/phase58-08-settings/` (not committed).
- **Appearance, 14 shots** (`appearance-<theme>-<light|dark>.png`, 1440 px): for each mode the probe picks the mode card,
  then each of the seven colour cards **on the page**, and checks after each click that `<html>` carries the mode class
  and `data-palette`, the card is pressed, the rail's painted colour equals that theme's preview rail and differs from
  the theme before (the whole app re-themes at once), 3 theme cards and 4 colour cards per row, nothing outside its card;
  a reload keeps the pick. At 1024 the colour cards are 2 per row, at 1280 4.
- **MCP servers** (`/settings/mcp/appian-dev` with a Dev MCP mismatch, `/settings/mcp/local-files` with six allowed
  tools and a long spec) **and Environments** (four cards, one long host and one URL label) at 1024 and 1280, light and
  dark, panel open and hidden (`<page>-<width>-<mode>-<panel|nopanel>.png`): no sideways page scroll; the panel inline
  from 1100 px, an overlay at 1024 (opened with ⌘\, review n3), none when hidden; nothing outside its box; one h1 and the
  crumbs; the 300 px list; the appian-dev row's warning; the environment cards ≥ 320 px, 2 per row beside the panel and
  3 at 1280 without, their actions on one line, no URL out of its card; the "New" and MCP badges and the footer.
- A Tailwind utility resolves (`rounded-xl` = 18 px) before any number is trusted.

**Review.** `reviews/58-08-review.md`. Round 1 **SHIP** with m1 (a failed GitLab token replace hid the typed token
behind "•••• (set)": the field was keyed on `submittedAt`) and nits n1 (the update key comment), n2 (shell-status's
`update` field unread), n3 (the probe's 1024 "panel" shots did not open the overlay), n4 (the spec text). m1, n1, n3 fixed
in `cc8820a4` (m1 with a regression test seen failing first); n2 and n4 are recorded here. Round 2 **SHIP**.

**Before → after: every field and action per page, with its test (D10).**

| Page | Before (Settings tab / card) | After | Test |
|---|---|---|---|
| Panel | Six tabs (General, MCP, CLI, GitLab, Environments, Collaboration) | The tree (2 groups, 10 pages), "New" and MCP badges, footer | settings-tree "the Settings panel" ×3, "badges" ×7 |
| Page | Tab bar + "Settings" title | No tab bar; crumbs "Settings › <group>", the page as h1 | settings.test "has no tab bar", settings-tree "%s renders %s" ×14 |
| Appearance | Dark-theme Switch | Light / Dark / System cards (`setMode`) | appearance "picking %s" ×3 |
| Appearance | — | Colour theme cards (`setPalette`), ThemeScope previews, no colour literal | appearance ×8 |
| Kiro | Status dot + "Signed in as <email>" | Account card: initials, email, version badge | settings-pages "signed in" |
| Kiro | Sign out | Sign out in the header | kiro.test "signed-in identity + sign out", settings-pages |
| Kiro | Start URL, Region, Sign in to Kiro, device code + link, failure line | the same in "Sign-in details" | kiro.test "sign-in form", settings-pages "signed out" |
| Kiro | kiro-cli version · minimum; the two readiness items with remedies | "kiro-cli checks" box (version · minimum in its header), HealthIcon rows | kiro.test "version, minimum, two items", "remedy", settings-pages "kiro-cli checks" |
| Kiro | Not-installed warning | Warning row | kiro.test "warns when kiro-cli isn't installed" |
| Storage | Artifacts total + root (StatTile) | "Artifacts on disk" (total), "Retention" (root, GENESIS_ARTIFACTS_DIR, what Reclaim does) | settings-pages "Storage" |
| Storage | Reclaim space → hand-made scrim (count, events, size, policy; Purge disabled at 0; Cancel) | Reclaim space in the header → ConfirmDialog, same text, Purge disabled at 0 | settings-pages "Storage" ×2 |
| Chat copilot | Copilot enabled Switch + kill-switch text | Switch row (same text) | copilot-settings "toggles the kill-switch" |
| Chat copilot | Max concurrent runs, Starts per minute, Gate SLA, allow-list, deny-list, Save | "Limits" box, same fields, Save in the box header | copilot-settings "renders …", "sends the deny-list" |
| Chat copilot | Activity raw table (Action, Run, Outcome, When), empty line | DataTable (When, Action, Run, Outcome), empty line | copilot-settings "activity table", settings-pages "Chat copilot" |
| Updates | Version line; Update to <latest> (POST, health poll, reload); blocked hint | Installed / Available tiles; Update to <latest> in the header (same flow); blocked and applying name the running version; "You're up to date" / "Not known" | system.test "Settings → Updates" ×6 |
| MCP servers | List: search, total, attention-first, health dot, tier, Add | 300 px list box: search, total, attention-first, health icon, name + note, tier badge, "Add custom server" footer | settings.test "lists MCP servers", settings-pages "master-detail" |
| MCP servers | Detail: name, health, tier, System badge, Test, Edit / Delete (custom only) | Server box with the same | settings.test "REAL spec", "curated read-only", "readiness test" |
| MCP servers | Env-managed note (ADR-048), curated note (ADR-005), test result | the same in the server box | settings.test "curated" |
| MCP servers | Overview (Mode, Source + overrides curated, Note) | the same in the server box | settings.test "REAL spec" |
| MCP servers | Allowed tools: input, Add, Discover, chips with remove | "Allowed tools" box, chips | settings.test "REAL spec" (`read_file`) |
| MCP servers | Configuration JSON; secrets (password inputs) + public fields + Save | "Configuration" box: the JSON, secrets as "•••• (set)" + Replace (unset: the input), public fields, Save | settings.test "saves a secret write-only", settings-pages "a set secret" |
| MCP servers | Managed native bundle: version, entry/versions, bundle path, Install / replace, Rollback | "Managed native bundle" box, same | settings.test "managed-native bundle install", "rolls back" |
| MCP servers | Dev MCP version banner inside the bundle section | The detail's warning row at the top (one reader with the badge) | settings.test "warns loudly", "all-clear", settings-tree "MCP shows a warning" |
| MCP servers | Add / Edit (ResourceFormDialog), Delete (ConfirmDialog), 409 system_item toast | unchanged | settings.test "adds a custom MCP server", "stale 409" |
| CLI tools | List + detail (binary, status, note, version check, install hint), Edit / Delete custom only, System badge | the same in the master-detail and boxes | settings.test "CLI edit/delete", "stale 409" |
| CLI tools | apwt built-in: "Bundled with Genesis", Testing runtime, no Edit / Delete | the same ("Testing runtime" box) | testing/setup.test "is one Built-in entry whose detail shows the runtime rows, Bundled with Genesis and no Edit or Delete" |
| CLI tools | GWS card (state, Connect / Reconnect / Disconnect, hints); SAIL card | SectionBox versions, same content | library.test (GwsConnectorCard) |
| GitLab | Token Set / Not set badge, warning, token field (Set / Replace), Save, Go to Catalog | Status row; "Library" box: "•••• (set)" + Replace, Save, Go to Catalog; no invented fields, no Test connection | settings-pages "GitLab" ×3 |
| Environments | Rows: label, dev / type badge, URL; Set as dev, Edit, Delete (confirm) | Cards: + notes, products, status line; same actions; Delete on ConfirmDialog | settings.test "dev badge", "54-02 O4", "confirms before delete", settings-pages "Environments" |
| Environments | Test connection (live check, Dev MCP banner), Add | Both in the header | settings.test "Test connection runs the LIVE check", "dev badge … Test connection" |
| Environments | Form: Label, URL, API endpoint, Type, Products, Notes, LCP username, LCP password, DevOps API key; field errors | unchanged | settings.test "submits Dev/DevOps credentials", environments-type ×7 |
| Environments | Empty line | Framed EmptyState + Add environment | settings-pages "no environment" |
| Collaboration | Hub card: Enabled badge, intro, enable Switch + hint, Provider, Hub URL, Hub reachable, Hub app UUID + Save, how-to note | "Collaboration Hub" box with status rows (env master + provider, Hub reachable + URL, the Switch + hint); "Genesis Hub app" box; the how-to note | collab.test ×5, settings-pages "Collaboration" ×2 |
| Collaboration | HubStatus + Sync now; identity (Name, Appian username, Email, Save identity); teams (list, Make active, members line, Create a team); Adopt existing work | the same in boxes | collab.test "creates a team", "requires an Appian username", settings-pages "member line" |

**Decisions and deviations (no ADR deviation).**
1. **D27 (1)** — the one backend change is the three preflight links and the hint; no web mapping.
2. **D27 (2)** — `useDevMcpMismatch(pathname)` reads `GET /config/devmcp/version` (and `native-mcp`) only on
   `/settings/mcp[/…]`, and the version check only with the appian-dev bundle installed. Elsewhere the badge shows the
   cached answer: **the MCP badge appears only after an MCP page has checked once in this session.** The same reader
   marks the appian-dev list row (`ResourceListItem.attention`, a warning icon named "Dev MCP version mismatch") and draws
   the detail's warning row. Environments' Test connection still shows its own live result through the same banner.
3. **D27 (3)** — `UpdateCheck` in `AppShell` owns the one 5-minute `GET /system/update` poll (which fetches the release
   tags); the Updates page, the rail dot, the bell card and the "New" badge read `useSystemUpdate` (stale time = the poll
   interval, so a reader never refetches). From 58-04 to 58-08 only Settings → General polled, so a new release was found
   only there.
4. **The tree's open state is kept in `genesis.tree.settings`**, not the spec's `genesis.settings-tree` (review n4): the
   shared `Tree` owns the `genesis.tree.` prefix and 58-04 already used `storeKey="settings"`.
5. **The "New" badge reads `GET /system/update`** (D27 (3)), not `shell-status.update.available` as §1's table says
   (review n4). The Available tile reads the same query, not `shell-status.update.latest`.
6. **The Environments grid follows its container** (`repeat(auto-fill, minmax(20rem, 1fr))`), not the mockup's
   md:2 / xl:3: three viewport columns at 1280 beside the panel wrapped Delete onto its own line. Each card's status line
   sits above its actions.
7. **The Dev MCP mismatch row is warning-toned** (was danger), as the mockup; it keeps `role="alert"` and its text.
8. **The status line on an environment card** is the dev environment's reachability from `GET /system/shell-status`
   (the only environment Genesis checks); the others read "Not checked". No new check.
9. **Kiro "Sign-in details" when signed in** shows the Start URL kiro-cli reports (`start_url`); Region is not reported,
   so it is shown only in the sign-in form.
10. **The update flow has no confirmation step**, as the banner: `POST /system/update`, then `/config/health` every 2 s
    for up to 2 minutes, then reload (ADR-046 unchanged).
11. **`ConfirmDialog` gained `confirmDisabled`** (Storage's "nothing to reclaim" keeps Purge disabled, as before).
12. **No `MenuButton` change**: 58-08 does not touch it, so 58-11 r2-n3's `focusAfterPick` alignment stays open.
13. **CatalogSection lived in `features/catalog/`**, not `features/settings/`; nothing mounted it (`git grep`), so it was
    deleted.
14. **Descriptions** follow the mockup's `SetHead` texts where true; claims Genesis cannot back were left out (Updates
    does not say running workflows resume after the restart; Storage does not name a retention-days field).

**Guard allow-list after 58-08: EMPTY** (`PAGE_GUARD_ALLOW = []`, asserted by `page-guard.test.ts`).

**Lesson candidates.**
- *A component keyed on a mutation's `submittedAt` remounts when the save STARTS, so a failed save looks like a success*
  (review m1). Remount a write-only field only on success (a counter bumped in `onSuccess`), and test the failure path.
- *Moving the only caller of a side-effecting read narrows the side effect*: `GET /system/update` was also the app's only
  `git fetch --tags`; when 58-04 moved the banner into one Settings card, update discovery quietly moved with it. List
  what a read does besides returning data before moving its caller (L-094 for side effects).
- *A probe that cannot reach a variant measures the other one twice* (review n3): at 1024 the "panel" variant was the
  hidden one, because the panel is an overlay there. Make each variant assert its own precondition (here
  `panel.mode === "overlay"`).
- *A status icon must agree with the row's own words*: the probe showed a green "Configured" tick beside "Dev MCP version
  mismatch"; a row that names a problem must draw it.

**Code-map changes (for genesis-docs).** `features/settings/tree.ts` (the Settings tree, `resolveSettingsPage`, one list
for the panel, the page, the headers and the crumbs); `SettingsPanel.tsx` (the panel body, badges, footer);
`SettingsHeader.tsx`; `components/SecretField.tsx`; `hooks.ts` `useDevMcpMismatch` / `isMcpSettingsPath`;
`manager/ResourceManager` (the 300 px master-detail, `note`, `attention`); `features/system/UpdateCheck.tsx` and
`hooks.ts` (`UPDATE_POLL_MS`, `useSystemUpdate`, `useUpdatePoll`, `availableUpdate`); `UpdateSection` = Settings →
Updates; `shared/ui/confirm-dialog` `confirmDisabled`; `tabs.ts` and `CatalogSection` removed; the page-guard allow-list
empty; `scripts/probes/phase58-08-settings.mjs`; backend `runtime/preflight.py` `KIRO_SETTINGS_PATH`. Replace the 58-04
note "`features/settings/tabs`" and "Settings → Updates opens General until 58-08".

**For 58-09 / 58-10.**
- *58-09 (review and acceptance):* check 58-08 from base `4bc95f83`. Only a live run can check: the real update — a newer
  tag found by `UpdateCheck` within 5 minutes on any page (rail dot, bell card, "New"), Update to <latest>, the restart
  and reload, on main and userb; a real Dev MCP mismatch (the MCP badge after the MCP page has checked once, the list row,
  the warning row); a real Kiro sign-in and sign-out from Settings → Kiro and the first-run checklist's Fix link landing
  there; each colour theme × Light/Dark/System on the fleet, and System following the OS live; Reclaim space with real
  terminal runs; Environments' status line against the real dev environment; Collaboration with the Hub enabled and
  disabled; Safari focus after the Storage and Environments confirms. Look at the 14 Appearance screenshots by eye (the
  reviewer opened 2). The probe `phase58-04-shell.mjs` still opens `/settings/general` (it now shows Appearance).
- *Backlog (review n2):* `GET /system/shell-status` still builds `update` from the local tags, and the web no longer reads
  it (`ShellStatus.update`, the fixtures). Either drop it from the response or document it as unused, so it is not wired
  back in. Also open: 58-11 r2-n3 (`MenuButton.focusAfterPick`), untouched here.
- *58-10 release-note wording (Settings):* "Settings is now a section tree in the side panel: General (Appearance, Kiro,
  Storage, Chat copilot, Updates), Integrations (MCP servers, CLI tools, GitLab), Environments and Collaboration. Old
  Settings links still work; Settings → General now opens Appearance. Appearance has Light, Dark and System, and seven
  colour themes that change the rail, buttons, links and the Home banner at once. Updates has its own page, and Genesis
  checks for a new release every 5 minutes on every page again. Kiro sign-in has its own page, and the setup checklist's
  Kiro links open it. Secrets show only '•••• (set)' with Replace."

## Context manifest

```toml
areas    = ["web-shell", "config-secrets", "collaboration-hub", "distribution"]
adrs     = ["ADR-029", "ADR-046", "ADR-048", "ADR-055", "ADR-065", "ADR-091", "ADR-093"]
lessons  = ["L-012", "L-019", "L-069", "L-089", "L-090", "L-094", "L-109", "L-123"]
code     = ["genesis/web/src/features/settings/**", "genesis/web/src/features/collab/**", "genesis/web/src/stores/theme.ts", "genesis/web/src/styles/**", "genesis/genesis/runtime/preflight.py", "genesis/web/src/shared/layout/AppShell.tsx"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md", "tracker:dev-mockups/b-rail-and-panel.html"]
upstream = ["58-03", "58-04", "58-07", "58-11"]
```
