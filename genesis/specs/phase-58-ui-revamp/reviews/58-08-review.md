# Review 58-08 — base 4bc95f83 (genesis-review, 2026-12-15)

Scope: genesis `master`, `4bc95f83..HEAD` = 2fdf356b (preflight Kiro Fix links), a7f4f836 (the web change + probe),
d38bf9b1 (web/static rebuild). All three shas resolve.

What this change does: Settings becomes a page-per-row tree in the context panel (General › Appearance, Kiro, Storage,
Chat copilot, Updates · Integrations › MCP servers, CLI tools, GitLab · Environments · Collaboration). One resolver
(`features/settings/tree.ts`) serves the panel, the page headers and the breadcrumbs, and every old `/settings/:tab`
keeps resolving. Appearance gets Theme and Colour-theme card pickers drawn inside `ThemeScope`s. The update state moves
to one headless 5-minute poll in `AppShell` (`UpdateCheck`) read by the Updates page, the rail dot, the bell card and the
"New" badge. The Dev MCP check is read only through `useDevMcpMismatch()`. The other pages move onto the shared page parts
(SectionBox, DataTable, ConfirmDialog, framed EmptyState, a write-only `SecretField`). The one backend change points the
three preflight Kiro Fix links at `/settings/kiro`.

## Gates (run by the reviewer)

| Gate | Result |
|---|---|
| `npm run lint` | 0 errors, 20 warnings (same as base) |
| `npm run typecheck` | clean |
| `npm test` | **135 files / 1951 tests passed** |
| `npx vite build --outDir /tmp/5808-static` + `diff -r` with `web/static` | **identical** (the committed bundle is fresh) |
| `pytest` (full) | **2984 passed, 5 skipped** (23 min; the first run stalled at 12% while vitest and the probe shared the CPU, and a rerun finished clean) |
| `ruff check genesis` | All checks passed |
| `node scripts/probes/phase58-08-settings.mjs` | "no problems". `result.json` reports no page h-scroll and no overflowing element; 3 mode cards and 4 colour cards per row at 1440; 2 env cards per row at 1024 and 1280 with the panel, 3 at 1280 without; `envActionsWrapped` empty everywhere; a 300 px MCP list; the appian-dev attention row present; the badges and footer as specified |

Screenshots viewed: `appearance-indigo-light`, `appearance-forest-dark`, `mcp-1280-light-panel`, `mcp-1024-dark-panel`,
`environments-1280-dark-panel`. Each preview paints with its own theme. Indigo's tick and border sit on Indigo while the
other cards show their own rails and brand pills, and in dark mode the colour cards preview dark. Crumbs read
"Settings › General" / "Settings › Integrations" / "Settings", with one h1. The MCP mismatch row is warning-toned, with
the list row's warning icon and note and the tree badge. The Environments cards show Reachable/Not checked lines and the
footnote, with no wrapped actions. None of the shots showed a layout defect.

## Checklist

The `genesis-ctx check --since 4bc95f83 --repo genesis` checklist covers 139 files (incl. `web/static`), so most areas
are pulled in only by path mapping. Lines not touched by this diff are N/A: no engine, workflow, DB, run, KB, Hub-contract,
ACP or release code changed.

**ADRs**
- [N/A] ADR-001, 002, 004, 011, 019, 021, 022, 030–045 (except 029/033/046/048 below), 047, 050–062, 064, 066–090, 092,
  094. The diff has no graph, node, MCP-injection, persistence, chat, KB, stage, run, schedule or Hub-contract change
  (diffstat: `genesis/runtime/preflight.py` plus web/tests only).
- [OK] ADR-003/008/026: still a local single-user app. Footer "local, single user". No auth and no new endpoint.
- [OK] ADR-005/029 + L-012: `useMcpResources`/`useCliResources` (unchanged) still join the curated card and the custom
  entry by name. Curated servers and CLIs show "Curated" + System badge and no Edit/Delete; custom ones get Edit/Delete
  (`McpDetail.tsx` SectionBox actions; `CliDetail.tsx`). Test: settings-pages "MCP servers … the master-detail".
- [OK] ADR-013: Genesis's own config UI kept; nothing reused from solutions-copilot.
- [OK] ADR-020: no Kiro config written.
- [OK] ADR-027/055 + ADR-097 draft (tokens only, page parts): pages use SectionBox/DataTable/ConfirmDialog/EmptyState
  framed/HealthIcon. `page-guard.test.ts:239` asserts `PAGE_GUARD_ALLOW` is `[]` **and** zero violations. Appearance's
  "no colour literals" test runs `scanSource` with a negative control (`appearance.test.tsx:132-145`).
- [OK] ADR-028/L-010: no URL or `/api` literal in components. New reads go through `systemApi`/`configApi` hooks.
- [OK] ADR-033: the copilot page keeps the kill-switch and every limit. Activity is read-only (DataTable).
- [OK] ADR-046: the update flow is unchanged (`POST /system/update`, then poll `/config/health` every 2 s up to 2 min,
  then reload; `UpdateSection.tsx:19-28,47-51`). Only the poll's owner moved. Test: system.test "Update runs the
  existing flow".
- [OK] ADR-048: the Environments form keeps every field (LCP username/password, DevOps key) and the credential hints.
  Values start blank and the footnote says per-environment secret store, never `environments.json`. The appian-dev and
  appian-devops detail keeps the "configured per-environment" note.
- [OK] ADR-049: Settings stays pinned. No Catalog under Settings. `CatalogSection` deleted (`CatalogPage.tsx` −22). A
  grep finds no other mount (`git grep CatalogSection` at HEAD returns nothing in `web/src`).
- [OK] ADR-063/065: Collaboration shows both gates as rows: the `GENESIS_COLLAB_ENABLED` row and the enable `Switch`,
  disabled unless the env gate is on and the Hub is reachable (`toggleDisabled` unchanged). The Hub row is shown only with
  the env gate on. Tests: settings-pages "Collaboration (status rows, ADR-065)" ×2, incl. the member line.
- [OK] ADR-091: no Delete for curated or built-in MCP/CLI items in the UI. The backend 409 is unchanged.
- [OK] ADR-093: no native `<select>`, date input or `window.confirm`. Environments' delete and Storage's purge moved
  onto `ConfirmDialog` (diff grep of added lines: none).

**Lessons**
- [OK] L-069: no `asChild` in added lines.
- [OK] L-089: d38bf9b1 is a separate bundle commit. A fresh out-of-tree build equals `web/static`.
- [OK] L-090: column and card widths come from the real-browser probe at 1024/1280/1440 (`envPerRow`, `envMinW`,
  `envActionsWrapped`, `list.w = 300`), and the Environments grid deviation (below) is based on that probe.
- [OK] L-094: every `/settings/general` link was listed and moved. The three preflight items are pinned by
  `test_the_three_kiro_items_link_settings_kiro`, which also asserts that no item links `/settings/general`. The web
  fixtures follow. `settings-tree.test.tsx:157` scans the web tree for a `/settings/general` link (with a positive
  corpus). The only remaining mentions are comments, a test, and `scripts/probes/phase58-04-shell.mjs` (an old probe,
  where it still resolves to Appearance). Every reader of the update state (rail, bell, panel, Updates page) was moved.
  `git grep` shows no web reader of `shell-status.update` left.
- [OK] L-109: one tree (`tree.ts`) for the panel, resolver, headers and breadcrumbs. One `availableUpdate` rule. One
  `useDevMcpMismatch` reader for the badge, the detail row and the list row.
- [OK] L-123: no `/NN` opacity modifier on a token colour in added classes. The old `border-danger/40` etc. were
  removed, and `*-subtle` tokens are used.
- [OK] L-011/L-083: the preflight fixtures (`preflight.json`, `preflight-unverified.json`) were regenerated with the new
  `fix_link`/hint, and the tests use the real shapes.
- [OK] L-019: no secret-write path changed (same `useSetSecret`/`useSetGitlabToken` mutations).
- [N/A] L-001, 002, 016, 017, 021, 023, 024, 028, 029, 031, 041–046, 048, 049, 053–058, 061–064, 068, 070–082, 084–088,
  091–093, 095–133 (outside this diff's code paths).
- [OK] L-014/L-015: jest-axe is used in the new tests (copilot, appearance); no new heavy dependency.
- [OK] L-030/L-056/L-057/L-112: no release here; `web/**` changed, so the frontend job will run.

**User decisions (58-01 D27, recorded in the spec)**
- [OK] (1) The one backend change: `preflight.py` `KIRO_SETTINGS_PATH = "/settings/kiro"` for kiro-cli,
  kiro-cli-verified and kiro, and the hint "Sign in under Settings → General → Kiro." No web mapping (system.test asserts
  that the Fix link is the backend's own).
- [OK] (2) `useDevMcpMismatch(pathname)` (`settings/hooks.ts:173-193`): `native-mcp` and `devmcp/version` are enabled only
  on `/settings/mcp[/…]`, and the version check runs only when appian-dev is installed. Elsewhere it returns the cached
  answer. `useDevMcpVersion` is now module-private (no other caller). Tests: "opening %s makes no devmcp/version request
  (and no native-mcp read)" for 6 paths; "no request then" when not installed; "elsewhere the badge shows the cached
  answer".
- [OK] (3) `UpdateCheck` is mounted once in `AppShell.tsx:58`. `useUpdatePoll` is the only observer with
  `refetchInterval`. Readers use `useSystemUpdate` with `staleTime = UPDATE_POLL_MS` (the global
  `refetchOnWindowFocus` is false, `lib/query/client.ts:9`). Tests: shell.test "on %s the shell polls GET /system/update
  once … readers add no poll or request" (4 paths, observer count + one request) and "moving onto the Updates page
  starts no second poll and sends no request".
- [OK] `CatalogSection` deleted as unmounted. GitLab shows only the token state with Replace (no URL/repo/ref/Test
  connection). Updates has no release link. Storage shows one total (`data-storage-total`). Collaboration keeps the
  member line.

**Secrets never render**
- [OK] `SecretField`: a set secret shows only "•••• (set)" + Replace. The input appears only after Replace, starts blank,
  and is `type=password`. The API returns only `is_set` booleans. Tests: settings-pages GitLab "the value never renders",
  MCP "a set secret shows •••• (set) + Replace … posts it once".

**Gates** — [OK] all, see the table above.

## Known deviations (judged)

- **Tree state in `genesis.tree.settings`** (not the spec's `genesis.settings-tree`). Accept. `Tree` owns the
  `genesis.tree.` prefix (`panel-parts.tsx:88`) and 58-04 already used `storeKey="settings"`. A second naming scheme for
  one tree would be worse, and 58-04's stored value held no group ids, so nothing stale carries over. The spec text
  should be corrected in As built.
- **Environments grid `auto-fill minmax(20rem,1fr)`** instead of md:2/xl:3. Accept. The probe shows 2 per row with the
  panel at 1280 and 3 without, with no wrapped card actions (L-090). The fixed 3-column version wrapped the actions.
- **Dev MCP mismatch row warning-toned** (was danger). Accept: it follows the mockup, it stays `role="alert"`, and the
  text still says every call is refused. It also changes the compact banner on Environments' Test-connection result
  (same component), which is consistent.
- **shell-status `update` no longer read by the web.** Accept. `/system/update` (a real `git fetch --tags`) is the better
  source, and the bell test pins that shell-status's local-tags answer is ignored. See N2.
- **`ConfirmDialog.confirmDisabled`.** Accept. It is an additive optional prop with one caller (Storage), pinned by
  "with nothing to reclaim … Purge is disabled". Cancel stays enabled.

## Findings

### Blockers
None.

### Majors
None.

### Minors
- m1 **A failed GitLab token save hides the typed token behind "•••• (set)"**
  (`web/src/features/settings/components/GitlabSection.tsx:46`). What: the `SecretField` is keyed on
  `setToken.submittedAt`, which changes when the mutation **starts**, so the field remounts with `replacing = false` on
  every submit. Problem: with a token already set, a user clicks Replace, types a new token and Save returns 500. The
  error toast fires, but the page shows "•••• (set)" as if the replacement went through. The typed value sits hidden in
  state, and the only sign of it is a lingering Save button. MCP's `McpDetail` does this correctly: `setSaves` runs only
  after the awaited writes succeed. Fix: key on a success counter, e.g. `const [saved, setSaved] = useState(0)` with
  `onSuccess: () => { setValue(""); setSaved((n) => n + 1); }` and `key={saved}`. Test: in settings-pages "GitLab", make
  `PUT /config/gitlab-token` return 500 after Replace + type + Save, then assert the password input is still shown with
  the typed value and "•••• (set)" is not.

### Nits
- n1 **Stale comment on the update key** (`web/src/lib/query/keys.ts:7`). It still says "the update state behind
  Settings → General's update card (58-04)". Fix: "… read by the Updates page, the rail dot, the bell card and the
  Settings "New" badge; polled once by `UpdateCheck` (58-08, D27 (3))."
- n2 **shell-status still computes `update`, and nothing reads it.** `ShellStatus.update` stays in the web type and the
  fixtures, and the backend still builds it. Not a bug. Record it in As built as a backlog item (drop it from the
  response, or keep it documented as "local tags, unused by the web") so a later reader does not wire it back in.
- n3 **The probe's 1024 "panel" shots equal the "nopanel" ones** (identical file sizes; `panel.mode` is `None` at 1024).
  At 1024 the shell does not show the panel inline (58-04), so the probe never captures the Settings tree in its
  overlay form at 1024. Either open the overlay in the probe's 1024 "panel" variant, or drop that variant and say so in
  As built.
- n4 **Spec text**: §1 says `genesis.settings-tree`, and the §1 table says the "New" badge reads
  `shell-status.update.available`. Both are superseded (the tree key above; D27 (3)). Correct them in As built.

## Not checked
- The live look on the fleet (main :8760 / userb :8761) with a real Kiro sign-in, a real Dev MCP mismatch and a real
  update tag. Everything here ran on vite with an in-process mock. The real `POST /system/update` restart and reload was
  not exercised.
- Of the 14 Appearance screenshots, only 2 were opened by eye (indigo-light, forest-dark). The other 12 were checked
  through the probe's computed colours (`previewRail`, `previewPill`, `activeRow` per palette in `result.json`).
- The Settings tree's overlay panel at 1024 (n3).

## Verdict: SHIP

No blockers and no majors, and every gate is green. m1 is a small, contained fix (one line plus a test) that I recommend
landing before the release. It does not block, because the error toast still tells the user the save failed.

---

## Round 2 — delta `d38bf9b1..HEAD` (genesis-review, 2026-12-15)

Scope: cc8820a4 (m1, n1, n3) and 54b187fc (web/static rebuild only). Files outside `web/static`:
`GitlabSection.tsx`, `settings-pages.test.tsx`, `lib/query/keys.ts`, `scripts/probes/phase58-08-settings.mjs`. No
backend file changed (`git diff --quiet d38bf9b1 HEAD -- genesis` → 0). n2 and n4 are As built items (n2 as a backlog
note) and are not code.

### Gates (run by the reviewer)

| Gate | Result |
|---|---|
| `npx vitest run src/features/settings/settings-pages.test.tsx` | **15 passed** (incl. "review m1: a failed replace keeps the typed token in its field") |
| `npx vite build --outDir /tmp/5808r2-static --emptyOutDir` + `diff -r` with `web/static` | **identical** (exit 0); `git status` clean afterwards |
| `node scripts/probes/phase58-08-settings.mjs --out /tmp/5808r2-probe` | **"no problems"**, exit 0 |

Lint, typecheck and the full vitest run were not re-run by me. The delta touches one component line, one comment and one
test, and the author reports lint 0 errors / 20 warnings, tsc clean, 135 files / 1952 tests (round 1's 1951 + the m1 test).

### Fixes

- **m1: fixed.** `GitlabSection.tsx` now keys `SecretField` on `saved`, a counter bumped only in the mutation's
  `onSuccess` together with `setValue("")`. A failed save no longer remounts the field, so `replacing` stays true and the
  typed value stays in the input. The regression test makes `POST /api/config/gitlab-token` return 500, clicks Replace,
  types, saves, and asserts the input is still there with the typed value and "•••• (set)" is absent. With the old
  `key={setToken.submittedAt}` the key changes on submit, the field remounts with the input hidden, and the
  `input not null` assertion fails. That matches the author's red-before-fix observation. The test waits a fixed 50 ms
  for the mutation to settle. That is acceptable here because MSW answers in-process, but a `waitFor` on the error toast
  would be sturdier. This is not a finding.
- **n1: fixed.** `keys.ts:7-8` now names every reader (Updates page, rail dot, bell card, "New" badge) and the single
  poller (`UpdateCheck` in AppShell, D27 (3)).
- **n3: fixed.** Below 1100 px, the probe's "panel" variant presses ⌘\ / Ctrl-\, waits for `aside[data-panel=overlay]`,
  and fails unless `panel.mode === "overlay"`. The badge and footer checks now apply to every "panel" variant, not only
  ≥ 1100. In my run, all six 1024 "panel" keys (mcp, mcp-custom and environments, light and dark) report
  `mode: "overlay"` (248 px wide, x 72–320), `badges.updates` true, `badges.mcp` true on the MCP pages and false on
  Environments (correct, that badge is MCP-only), the footer "Genesis v0.85.0 · local, single user", one h1, no h-scroll
  and no overflow. The 1024 panel and nopanel shots now differ in size (for example mcp-light 209513 vs 170372 bytes).
  I opened `mcp-1024-light-panel.png` and `environments-1024-dark-panel.png`. Each shows the Settings tree as an overlay
  over the blurred page, with the active row highlighted (MCP servers with its warning icon; Environments), the "New"
  pill on Updates, and the footer. Neither shows a layout defect.

### New findings

None. The delta adds no native control, no `asChild`, no `/api` literal and no opacity-modified token colour, and the
bundle commit is separate and fresh (L-089).

### Not checked (round 2)

- The full lint, typecheck and vitest runs (the author's numbers, above).
- Round 1's live-fleet items are still open (no real Kiro sign-in, Dev MCP mismatch, update tag or `POST /system/update`
  restart).

### Round 2 verdict: SHIP

m1, n1 and n3 are fixed and verified. n2 and n4 go into As built as agreed.
