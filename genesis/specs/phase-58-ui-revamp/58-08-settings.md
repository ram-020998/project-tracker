# 58-08 — Settings: the section tree, Appearance and the theme chooser

> **Status:** SPEC-DRAFTED 2026-12-03. Repo: genesis (`web/`). Parent: `specs/phase-58-ui-revamp.md`. Built by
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

## Context manifest

```toml
areas    = ["web-shell", "config-secrets", "collaboration-hub", "distribution"]
adrs     = ["ADR-029", "ADR-046", "ADR-048", "ADR-055", "ADR-065", "ADR-091", "ADR-093"]
lessons  = ["L-012", "L-019", "L-069", "L-089", "L-090", "L-094", "L-109", "L-123"]
code     = ["genesis/web/src/features/settings/**", "genesis/web/src/features/collab/**", "genesis/web/src/stores/theme.ts", "genesis/web/src/styles/**", "genesis/genesis/runtime/preflight.py", "genesis/web/src/shared/layout/AppShell.tsx"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md", "tracker:dev-mockups/b-rail-and-panel.html"]
upstream = ["58-03", "58-04", "58-07", "58-11"]
```
