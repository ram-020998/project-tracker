# Review 58-13 — base d936a76, head 12c47dd (genesis-review, 2026-12-16)

What this change does: the Hub site (genesis-hub-site, plain JS under Appian's fixed CSP) moves from the v0.85.0
sidebar + top bar to Genesis's Phase 58 shell at `54b187fc`: a 72 px rail, a 248 px context panel (Boards rows; an
application's switcher and Summary · Features tree on today's `?tab=` ids), the search palette, seven colour themes
with Light · Dark · System and an Appearance popover, and the Genesis page parts. The 1 112-line `app.js` is split into
`theme.js` (pre-paint), `core.js`, `shell.js`, `pages-home.js`, `pages-app.js`, `pages-board.js` and `main.js`;
`tools/smoke.cjs` grows passes for themes × modes with measured contrast, four widths, the overlay and the shell.
Commits: `b942ff1` (code, rebuilt ZIP, smoke), `12c47dd` (docs).

## Gates re-run (one per message, from the repo root)

| Gate | Result |
|---|---|
| `for f in site/assets/js/*.js tools/smoke.cjs; do node --check "$f"; done` | exit 0, no output |
| `build_site.py build --src site --url-stub genesis-hub-next` | `Checks: 0 error(s), 0 warning(s)`; 17 files, 94,455 bytes, sha256 `cdb09e14f195b2bfcb17bbd027c0c55acd250b371c26631a3b2aaa6d2493c715` (matches the brief and the sync log) |
| `git status --short --untracked-files=all` after the build | ` M .DS_Store` only (the committed ZIP and unpacked copy are byte-identical) |
| `python3 tools/make_fixtures.py` | `wrote 9 fixtures` |
| `node tools/smoke.cjs ../playwright-appian/node_modules` | every line `OK`, last line `ALL OK` (routes 13 × 2 modes, preview, 7 themes × 2 modes × 2 pages, 4 widths × 2 modes × 4 pages, overlay ×2, shell ×7, pages ×2) |

Note: the smoke run rewrites the **tracked** screenshots in `build/smoke/` (they are not byte-reproducible), so the
working tree now shows ~30 modified PNGs from my run. I did not restore them (read-only on the repo); the parent should
run `git checkout -- build/smoke` (see n3).

Extra evidence: a throwaway keyboard probe (`/tmp/probe-5813/probe.cjs`, same server and fixtures as the smoke, not
committed) for the focus findings below. Its output:

```
1 before: BUTTON.tree-group holds-active [Summary]
1 after Enter on Summary group: BUTTON.panel-hide [Hide panel] expanded= false
1 after a second Enter: panel hidden= true
2 after Enter on wiki item 2: BODY. [Skip to main content …]
3 after Enter on Task segment: BODY. [Skip to main content …]
4 not-found texts: [ 'H1:Page not found', 'P:Page not found' ]
5 overlay after 12 Tabs: focus in panel= false A.stat-tile is-link […]
```

## Checklist

### Brief items
- [OK] **1. Scope (D28, ADR-092, ADR-064)** — `git diff d936a76..12c47dd -- sail api-contract.md | wc -l` = 0; no
  changed path matches `sail|api-contract|gh_mui|GH_MUI` except the two test fixtures `tools/fixtures/gh_mui_home.json`
  and `gh_mui_wiki.json` (more rows of the same shapes, labelled invented test data in `tools/make_fixtures.py:46-59`).
  The site calls only the ten existing aliases (`core.js:26-37`), all `GET` (`core.js:372`). Every field read by the
  new code exists in `api-contract.md` (spot-checked: `lastChangeKind`, `wikiObjectCount`, `appianBaseUrl`,
  `contractVersion`, `featureCount`, `lastActivityAt`, `typeCounts`, `entryCount`, `currentSummary`, `storiesDone`,
  `hasDocument`, `isAdmin`); the hero chips and "in progress" counts are sums of `laneCounts` (`pages-home.js:20`).
- [OK] **2a. tokens.css** — `diff <(sed -n '1,254p' site/assets/css/tokens.css) <(git -C ../genesis show
  54b187fc:web/src/styles/tokens.css)` differs only by the 3-line provenance comment at the top and one blank line; the
  site-only block (`tokens.css:255-303`: Poppins, radii, motion) is kept, with `--dur-slow`, `--rail-w`, `--panel-w`
  added and the dead `--nav-width`/`--topbar-height` removed (no remaining reference: `grep` empty).
- [OK] **2b. theme.js** — `resolve` / `apply` / `watchOs` / `commit` / `setMode` / `setPalette` / `toggle` / the
  `storage` listener mirror `stores/theme.ts` line for line; ids, names and notes mirror `themes.ts` (Indigo's note says
  "Genesis's brand" instead of "Today's brand", correct for the Hub); `THEME_COLOR` matches. Keys
  `genesis-hub.theme` / `genesis-hub.palette` (`theme.js:16`); an old `light`/`dark` value is a valid mode; nothing
  stored = `system`; every storage access in try/catch (`theme.js:36-40`). Loaded first, not deferred, before the CSS
  (`index.html:17`). Smoke: `old genesis-hub.theme=dark → theme-dark`, `System follows the OS: dark → theme-dark
  indigo, light → theme-light`, `blocked storage → theme-light h1=1`.
- [OK] **2c. rail / panel / tree / palette / Appearance / Esc** — rail 72 px with 10.5 px labels (`app.css:145`),
  nested-route lighting (`shell.js:37-44`, smoke `routes` checks the lit item per route); panel 248 px inline from
  1100 px, overlay with scrim below (`shell.js:23-24`, smoke `widths` panelW/mainX and `overlay 1024`: scrim, focus in,
  Esc, focus back to the Boards rail item, a pick closes it); ⌘\ persists in `genesis-hub.panel-open` (smoke `shell ⌘\`);
  tree on `?tab=` ids via the one reader `GH.resolveTab` (`core.js:445`); palette groups Pages / Applications /
  Actions (smoke asserts the exact group list); Appearance previews are scoped elements
  (`shell.js:440-452`; smoke: 11 previews, 7 distinct `.sw-rail` backgrounds) with no colour literals (the only hex in
  `app.css` is the `#000` of a mask at `:90`); one Esc stack (`core.js:459-469`; smoke `one Esc: palette over overlay`).
  The narrow overlay does not trap Tab (probe line 5); Genesis's `ContextPanel` has no trap either, so this is parity.
- [OK] **2d. page parts** — `pageHeader`, `sectionBox`, `statTile`, `dataTable`/`openRow`, `segmented`, `badge`
  (`-on-subtle`), `emptyState framed`, `appTile` hues, `kbd`, `stageBar` follow the named Genesis files; the stage bar
  uses Genesis's segment rule (`core.js:326-345` vs `stage-bar.ts segmentOf/stageLine`) over the Hub's four stages only.
- [OK, see m4] **3. D10** — every view, filter and action of the old `app.js` is reachable; the table is at the end
  of this report. The deliberate choices in the brief are as described (`/workbench` overview `pages-board.js:11-27`;
  UUID + copy in the Overview header `pages-app.js:27-29` and ⋯ Copy app UUID `shell.js:253-264`; native type select
  `pages-app.js:115`; no Boards "+").
- [OK] **4a. CSP / build** — build check 0/0; no `innerHTML`/`insertAdjacentHTML`/`eval`/`.style.` in `site/assets/js`
  (grep); the smoke serves under `script-src 'self'; style-src 'self'` and fails on any console error (none).
- [VIOLATION → M1, M2] **4b. accessibility** — one h1 per page (smoke, every route and width), labels on every field
  (`pages-home.js:110`, `pages-app.js:113-115`, `pages-board.js:40,83`), `aria-current` / `aria-pressed` /
  `aria-expanded` set where the brief asks. Focus return works for the palette, the preview, the overlay and the
  Appearance popover, but two new redraw paths lose or move focus (M1, M2).
- [OK] **4c. contrast** — measured on the rendered page for 7 themes × 2 modes: worst text 4.55 (Ocean, Home), worst
  icon 4.99; hero text measured on painted pixels (`smoke.cjs:246-`, `heroContrast`). Active panel/tree rows use
  `bg-primary-subtle text-primary` as Genesis (`app.css:193,230,244`), measured by the `active row` probe in a
  `section-box` (both on `--surface-1`, `app.css:161`).
- [OK, see m3] **5. smoke proves what it claims** — the checks are not vacuous: a missing probe element counts as a
  failure (`bad = p.missing || …`), the scrim test clicks at x=1000 where only the scrim can close the panel, focus
  return asserts the exact opener, the distinct-rails count proves scoped tokens. Gaps are listed in m3.

### ADRs (from `genesis-ctx check`)
- [OK] ADR-092 — read-only Hub site, no contract edit — item 1.
- [OK] ADR-064 — frozen Hub Web API contract — item 1.
- [OK] ADR-063 / ADR-065 — collaboration is Genesis-side; the site only reads what is published — no change there.
- [OK] ADR-055 (manifest) — light-first token language evolved, tokens copied verbatim — item 2a.
- [N/A] ADR-093 — governs Genesis `web/` shared/ui; the Hub site has no shared/ui and the native `<select>` is the
  brief's deliberate choice.
- [N/A] ADR-011, 019, 021, 026, 028, 029, 031, 032, 033, 034, 045, 046, 047, 049, 061, 062, 068, 069, 074, 076, 077,
  080, 081, 082, 083, 084, 085, 086, 087, 089, 091, 094 — Genesis platform, workflow, chat, run or release rules; this
  diff touches only the Hub site's static front end, its docs and its local smoke tooling.

### Lessons
- [OK] L-089 — gates run one per message; the build was settled before the status read.
- [OK] L-090 — geometry measured in a real browser at 1024/1280/1440/1920 (rail, panel, main x, cards per row, board
  bottom, clipped text).
- [OK] L-109 — one `?tab=` reader (`resolveTab`), one theme list in `theme.js` mirrored by tokens.css; the smoke's
  distinct-rails check catches a missing `[data-palette]` rule.
- [OK, partly] L-110 — the smoke ran on the committed build; the new interactive branches it does not drive are m3.
- [N/A, not checked live] L-078, L-071, L-084 — no Appian run (D28: no upload); see Not checked.
- [OK] L-111 — no acceptance by design (D28); the sync log says "not tested in Appian" (`docs/genesis-sync-log.md`).
- [OK] L-056 — `b942ff1` contains `site/**`, the rebuilt ZIP, the unpacked build and `tools/**` (`git show --stat`).
- [OK] L-101 — the smoke `require`s Playwright from `../playwright-appian/node_modules`; no `npx`.
- [OK] L-105 / L-129 — fixtures and screenshots carry only test data (no credentials).
- [N/A] L-017, 025, 027, 030, 044, 045, 051, 057, 087, 088, 092, 098, 099, 100, 104, 112, 113, 116, 117, 119, 125,
  128, 130, 131 — Genesis app, chat, release or CI rules; no tag, no pin, no Python, no agent shell here.

## Findings

### Blockers
none

### Majors
- M1 **A panel redraw moves focus to "Hide panel"** (`site/assets/js/shell.js:273`, `:294-297`, called from `:217`
  and `core.js:400`) — What: `renderPanel` rebuilds the whole panel and, when focus was anywhere inside it, focuses the
  Hide button. Problem: a keyboard user on an application page presses Enter on the Summary group: the group collapses
  and focus lands on "Hide panel" (probe line 1); a second Enter hides the panel (probe: `panel hidden= true`). The same
  jump happens when `gh_mui_home` resolves late (`setApps` → `refresh`) while focus is on a panel row. Genesis's `Tree`
  keeps focus on the toggle (React keeps the node). Fix: in `renderPanel`, record a key of the focused control before
  `clear(el)` (e.g. its `data-tree-id`, a new `data-tree-group` on the group button, or its `href`) and refocus the
  matching element afterwards; fall back to `hide.focus()` only for the overlay-just-opened case
  (`ui.focusOverlay`). Add a smoke step: focus `.tree-group`, press Enter, assert the active element is still that
  group and `aria-expanded` flipped. If skipped: keyboard and screen-reader users lose their place and can hide the
  panel by accident.
- M2 **Selecting an Object Wiki item drops focus to `<body>`** (`site/assets/js/pages-app.js:157-168`) — What:
  `drawList` replaces the whole `<ul>` on every pick. Problem: Enter on item 2 shows its ledger but focus goes to
  `<body>` (probe line 2), so the next Tab starts from the top of the document and a screen reader announces nothing.
  The old wiki table had no such redraw, so this is new with the master-detail. Fix: update `aria-current` on the
  existing buttons instead of rebuilding (or refocus `[data-wiki-item="<selected>"]` after `replaceChild` when the old
  list contained focus, as `drawAppearance` already does with `data-choice`, `shell.js:479`). Add a smoke assertion that
  `document.activeElement.dataset.wikiItem === "2"` after the keyboard pick. If skipped: the main new Object Wiki
  interaction is not keyboard-usable in sequence.

### Minors
- m1 **The shared segmented control drops focus on every pick** (`site/assets/js/core.js:280-292`) — What: `draw()`
  clears and rebuilds the buttons. Problem: Enter on the board's "Task" segment leaves focus on `<body>` (probe line 3);
  the same on the wiki page's Both/Business/Technical. The old `drawTypes` did the same, so it is carried over, but it now
  lives in the one shared helper. Fix: toggle `aria-pressed` on the existing buttons instead of rebuilding.
- m2 **"Show all N applications" removes itself and drops focus** (`site/assets/js/pages-home.js:102`) — What: the
  button is cleared with the region on click. Problem: focus goes to `<body>` after the click. Fix: after `draw()`,
  focus the first newly shown card link (`[data-card-link]` at index 6).
- m3 **New interactive branches the smoke does not drive** (`tools/smoke.cjs`) — Not exercised: the tree group
  collapse and its `genesis-hub.tree.app` persistence; the switcher (keeps the section, `shell.js:248`); ⋯ Copy app UUID;
  the account menu; the palette's "Switch to … theme" action; the Home filter and the six-card cap (the fixture has 4
  applications, so the "Show all" branch never renders); the wiki type filter, paging and "Clear filters"; and no step
  checks focus after a redraw, which is why M1, M2 and m1 pass today. Also the `gh_mui_wiki_page` fixture returns page 1
  for every id (`tools/make_fixtures.py:165`), so the `t2` check proves the selection by the list's name only. Fix: add
  the M1/M2 focus assertions, one step for the tree toggle + reload, one for the palette theme action, and two more
  fixture applications (≥ 7) with a "Show all" step.
- m4 **No As built in the sub-spec** (`specs/phase-58-ui-revamp/58-13-hub-site-design.md`) — What: §7 requires the
  before → after list of views, filters and actions "in the As built"; the file ends at the context manifest and the
  sync-log entry does not hold that list. Fix: add the As built (commits, gates, the D10 table below, the deliberate
  choices, the ZIP sha256, "not tested in Appian") before marking BUILT.

### Nits
- n1 **The message page says its title twice** (`site/assets/js/main.js:35`) — h1 "Page not found" and the empty
  state's title "Page not found" (probe line 4). Carried over from the old `messagePage`. Fix: pass `null` as the empty
  state's title or drop the empty state's title paragraph for message pages.
- n2 **Dead code** — `appianMark` and `APPIAN_MARK_PATH` (`core.js:86-98`, exported at `:506`) have no caller since
  the sidebar footer went; `GH.shell.sectionOf` (`shell.js:524`) and `GH_THEME.resolve` (`theme.js:92`) are exported
  and unused. Fix: delete them.
- n3 **The smoke dirties tracked files** — it deletes and rewrites `build/smoke/` (`smoke.cjs:32`), including the
  committed per-route PNGs and `contrast*.json`, which are not byte-reproducible, so every gate run leaves ~30 modified
  files. Fix: write to an ignored folder and commit only a curated copy, or ignore `build/smoke/` wholly. Now: run
  `git checkout -- build/smoke` to drop my run's output.

## D10: every view, filter and action, before (d936a76 `app.js`) → after

| Before | After |
|---|---|
| Sidebar: Home, Workbench, one row per board with story count, Team | Rail: Home, Boards, Team; Boards panel: All boards + one row per board with story count |
| Sidebar footer: Read-only, Hub contract version, user name | Avatar menu header: name, email, Read-only, Hub contract version |
| Top bar: breadcrumbs (Home icon + trail) | PageHeader crumbs on every drill-down page; the G mark links Home |
| Top bar: light/dark toggle | Appearance popover (Light · Dark · System, 7 colour themes) + palette "Switch to … theme" |
| Avatar menu: Open Appian, Appian Designer (admins), Sign out | Same three links (`shell.js:154-156`) + palette "Open Appian" |
| ≤ 900 px drawer | < 1100 px panel overlay (scrim, Esc, focus back) |
| Home: greeting, KPI line, app cards (all), At a glance (stories done %, features, wiki objects), recent activity | Hero (greeting, figures, chips), StatTiles (applications, features, stories done % + bar, wiki objects), cards (6 + Show all + name filter), recent activity |
| App card: name link, KB version, features, in progress, lane bar, last activity, stories · done · wiki objects, copy UUID | Same fields (`pages-home.js:64-81`) + Board link |
| Application: Understand/Build tabs + Overview/Object Wiki subtabs on `?tab=` | Panel tree Summary (Overview, Object Wiki) · Features on the same `?tab=` ids; old URLs resolve |
| Application header: name, UUID + copy, Open board | Overview header: UUID + copy, Open board; panel switcher name + ⋯ Copy app UUID |
| Overview: 4 metrics, delivery progress, recent wiki changes, KB snapshots | Same four tiles (now links), the same three sections |
| Object Wiki: search, type buttons with counts, table (object, type, summary, changes, updated), paging, link to page | Search, type select with counts, list (name, type, last change, count), ledger with summary + entries + "Open full history", paging, Clear filters |
| Features: cards (name, description, per-stage status, story count, done %, lane bar, updated) | Table (name, stage line, description, stage bar, stories, done bar + %, updated); per-stage status and the lane bar on the feature page |
| Feature: Overview / Artifacts / Stories tabs on `?tab=`, preview dialog, Open in new tab, CR preview | Unchanged in behaviour (`pages-app.js:216-330`) |
| Story: description, AC, questions, objects changed, details, labels, developer note | Unchanged |
| Wiki page: summary, Both/Business/Technical, timeline, copy object UUID, story links | Unchanged |
| Workbench overview of boards | Boards overview (kept) |
| Board: feature select, type segments, search, URL sync, 8 lanes, "Showing n of m", Open application | Unchanged (`pages-board.js:38-89`) |
| Team | Unchanged |

## Not checked
- The site in Appian (D28: no upload): the real CSP, storage availability inside Appian, the real `gh_mui_*` answers
  (L-078) and same-origin iframe behaviour of the preview.
- The look against Genesis screen by screen in a browser: I read the code against the named Genesis files and looked
  at no screenshot side by side.
- Screen-reader output (VoiceOver/NVDA) beyond the DOM attributes and the focus probe.
- Safari/Firefox: the smoke runs Chromium only.

## Verdict: NEEDS_CHANGES

Fix M1 and M2 with a smoke assertion each (m3 lists the rest of the missing steps); m1, m2 and m4 are expected in the
same pass, the nits are optional. Everything else (scope, the token and theme port, CSP, contrast, the smoke's existing
checks) is in order.

---

# Round 2 — head 3a62837 (genesis-review, 2026-12-16)

Reviewed `git diff 12c47dd..3a62837` in full: `81ac79b` (the round-1 fixes, rebuilt ZIP, `build/smoke/` untracked) and
`3a62837` (docs: ZIP sha256, `build/smoke/` is regenerated output). Also checked the sub-spec's new §9 As built.

## Gates re-run (one per message, from the repo root)

| Gate | Result |
|---|---|
| `for f in site/assets/js/*.js tools/smoke.cjs; do node --check "$f"; done` | exit 0, no output |
| `build_site.py build --src site --url-stub genesis-hub-next` | `Checks: 0 error(s), 0 warning(s)`; 17 files, 94,510 bytes, sha256 `f375abcb65a8ed8cd7849c14dee589dac0e0033a7d00e4604f5de8ede6e005e5` (matches the brief, `docs/genesis-sync-log.md` and §9) |
| `git status --short --untracked-files=all` (next message) | ` M .DS_Store` only; `git ls-files build/smoke` = 0 |
| `python3 tools/make_fixtures.py` | `wrote 10 fixtures` (the new `gh_mui_wiki_page.2.json`) |
| `node tools/smoke.cjs ../playwright-appian/node_modules` | exit 0, last line `ALL OK`; 110 OK lines: routes 26, preview 1, themes 28, widths 32, overlay 2, shell 9, pages 2, review 9. Afterwards the tree is still ` M .DS_Store` only (n3 fixed; 93 files in the ignored `build/smoke/`) |
| `git diff d936a76..3a62837 -- sail api-contract.md \| wc -l` | `0` |

Controls. The round-1 probe (`/tmp/probe-5813/probe.cjs`, unchanged) was the negative control on `12c47dd`; on the new
build it now prints the fixed behaviour (positive control):

```
1 after Enter on Summary group: BUTTON.tree-group holds-active [Summary] expanded= false
1 after a second Enter: panel hidden= false
2 after Enter on wiki item 2: BUTTON.wiki-item [AS_GSS_DB_QE_getTemplateCreatorsExpressi]
3 after Enter on Task segment: BUTTON. [Task]
4 not-found texts: [ 'H1:Page not found' ]
```

A second throwaway probe (`/tmp/probe-5813/probe2.cjs`, not committed) covers the M1 path the smoke does not: it delays
`gh_mui_home` by 1.5 s, focuses the Features tree row before it resolves, and checks focus after the late
`setApps` → `refresh` redraw; then a keyboard pick of the Object Wiki leaf:

```
A home pending (switcher meta shown=false), focused: A key=tree:features [Features]
A after late gh_mui_home: A key=tree:features [Features3] meta now= true
B after Enter on the Object Wiki leaf: H1 key=null [Object Wiki]
```

So the late redraw keeps focus on the same row, and a navigation from the panel still ends on the new page's h1
(`shell.update` redraws the panel before `focusTitle`, `main.js:56,70`).

## Round-1 findings

- **M1 — fixed.** Every focusable panel control carries `data-focus-key` (`row:<path>` `shell.js:170`, `tree:<id>`
  `:207,225`, `group:<id>` `:216`, `switcher` `:240`, `more` `:255`, `hide` `:288`, `lead` `:292`). `renderPanel`
  reads the key before `clear(el)` (`:275-276`), refocuses the matching element (`:297-298`), falls back to Hide only
  when the control is gone or the overlay just opened (`:299`), and always resets `ui.focusOverlay` (`:300`). Smoke
  `review M1 tree group keeps focus` asserts key, `aria-expanded` both ways, the stored `{"summary":false}`, the
  collapsed state after reload (0 leaves) and that the panel stays open. Probes above.
- **M2 — fixed.** A pick calls `markSelected()` (`pages-app.js:168,178-182`), which moves `aria-current` on the existing
  buttons; the list is rebuilt only by a load. A page turn records which pager button was used and refocuses it (or
  the other enabled one, or the first item) after the redraw (`:149-156`); Clear filters focuses the search after the
  load (`:142`). Smoke `review M2 wiki pick keeps focus` (focus on item 2, ledger from the per-id fixture) and
  `review m3 wiki type/paging/clear` (requests `type=Constant&startIndex=1` then `startIndex=26`, focus on Next, the
  `q=nomatch` empty state, the final request without `q`/`type`, focus on the INPUT).
- **m1 — fixed.** `segmented` builds the buttons once and toggles `aria-pressed` in place (`core.js:265-277`). Smoke
  `review m1 segmented keeps focus` (Task, pressed, `?type=Task`).
- **m2 — fixed.** Show all focuses the 7th `[data-card-link]` after `draw()` (`pages-home.js:102-106`). Smoke
  `review m2/m3 home cap + Show all + filter` (6 cards, "Show all 7 applications", 7 after, focus `App 349902`, filter
  `5120` → `App 512077`).
- **m3 — fixed.** Nine new lines (`smoke.cjs:585-684`, the last at `:682`): tree toggle + persistence + focus, switcher keeps `?tab=`, ⋯ Copy
  app UUID through the clipboard with focus back on ⋯, account menu (texts, links, Esc back to the avatar), wiki pick,
  wiki type/paging/clear on the request log, segmented focus, Home cap/Show all/filter, palette theme action, not-found.
  The fixture server serves `<alias>.<id>.json` when present (`:51-53`), so the ledger check now proves the selection by
  content, not by name. These lines are real assertions: each would have failed on `12c47dd` (probe lines 1-4 there).
- **m4 — fixed.** §9 As built exists; checked below.
- **n1 — fixed.** `messagePage` passes `null` (`main.js:35`); `emptyState` skips a falsy title (`core.js:208`). Smoke
  `review n1` counts 1.
- **n2 — fixed in code.** `appianMark`/`APPIAN_MARK_PATH`, the `sectionOf` export and `GH_THEME.resolve` are gone
  (`git grep` finds no caller); `sectionOf` stays as a private helper (`shell.js:37`, used at `:518`). Two docs still
  name them (n4).
- **n3 — fixed.** `.gitignore` = `build/smoke/`; `81ac79b` deletes the 33 tracked files there; the smoke run leaves
  the tree clean.

## Diff review: new findings

### Blockers / Majors / Minors
none

### Nits
- n4 **Docs still name the removed code** — `docs/component-map.md:57` maps `AppianMark` → `appianMark(size)`, which
  `81ac79b` deleted; `docs/architecture.md:118` says the rail and panel follow the path via `GH.shell.sectionOf`, which
  is no longer exported (the function is private in `shell.js:37`). Fix: drop the component-map row; say `sectionOf()`
  in `shell.js` (as `porting-genesis-ui.md:132` already does). (`genesis-sync-log.md:54` is a dated history entry; leave it.)
- n5 **A failed page turn leaves `pagerFocus` set** (`pages-app.js:149`, error branch `:157-160`) — the error branch
  does not clear it, so the next successful load (for example typing in the search) moves focus from the search box to
  the pager. Only on a network error. Fix: `pagerFocus = null;` in the error branch (and in the no-items branch before
  its `return`, `:145`).
- n6 **Three small mismatches in §9 As built** (it says "at `3a62837`"):
  - The contrast table's hero **chip** values for three themes differ from `build/smoke/contrast-worst.json` after my
    run at `3a62837`: Indigo 6.99 → measured **6.95**, Ember 6.51 → **6.465**, Graphite 6.30 → **6.29**. Every other cell
    matches to two decimals (recomputed with `/tmp/probe-5813/contrast_check.py`: white on brand, rail label, white on
    rail active, rail icon, active row, hero h1/line/pill, worst badge, worst AppTile, worst fg-subtle, the hide and
    empty-state icons, for 7 themes × 2 modes), as do worst text 4.55 (Ocean hero line) and worst icon 4.99. The chip
    is measured on painted gradient pixels and its text changed with the 7-application fixture, so the three cells are
    probably from a run before the fixture change. All values stay above 4.5.
  - "the shell (seven lines)": the smoke prints **nine** `shell` lines (my round-1 report's "shell ×7" was wrong the
    same way).
  - "Round 2: ROUND2." is the placeholder the parent fills.

## As built (§9) checked against the repo

- Commits: `b942ff1`, `12c47dd`, `81ac79b`, `3a62837` exist in that order on main (`git log d936a76..3a62837`);
  `81ac79b` holds `site/**`, the rebuilt ZIP and unpacked build, `tools/**` and `.gitignore`; `3a62837` only
  `docs/genesis-sync-log.md` and `docs/verification.md` (L-056 OK).
- Files: `theme.js` 107 lines, `shell.js` 528, seven files 1 933 lines, `app.js` 1 112 lines at `d936a76` (`wc -l`);
  52 icons, the 10 named ones new and none removed (diffed against `d936a76:site/assets/js/icons.js`); fixtures +6
  applications (1 → 7) and +2 wiki items (1 → 3), plus the per-id wiki page; `.gitignore` `build/smoke/`; `sail/**` and
  `api-contract.md` unchanged. Decision 3's literals (`app.css:84-85` white stripes, `:90` the `#000` mask) are the only
  colour literals. All correct.
- Gates: the build figures and sha256, "10 fixtures", ALL OK, routes 13 × 2 = 26, themes 28, widths 32, overlay 2, pages
  2, review 9 lines: correct; shell count see n6.
- Contrast table: see n6 (3 of 140 cells off by ≤ 0.05; the worst-case claims are right).
- Before → after table: the same rows as my round-1 D10 table plus the palette/Esc/⌘\ row; each "Smoke line" named
  exists in the run output. Correct.
- Decisions 1-9: match the code and round 1 (no ADR deviation; ADR-093 N/A to the Hub site, as in round 1).

## Checklist (round 2)

- [OK] Scope (D28, ADR-092, ADR-064): `git diff d936a76..3a62837 -- sail api-contract.md` empty; the new fixture
  `gh_mui_wiki_page.2.json` uses the existing wiki-page shape (`make_fixtures.py:169-172`); no new alias, still GET only.
- [OK] CSP / build: 0/0; the new code adds no `innerHTML`, inline style or `eval` (diff read in full).
- [OK] Accessibility 4b: M1, M2, m1, m2 fixed with assertions on `document.activeElement`; n5 is an error-path nit.
- [OK] Contrast 4c: worst text 4.55, worst icon 4.99, measured at `3a62837`.
- [OK] Smoke 5: the nine new lines assert focus and requests, not just clicks; the per-id fixture makes the wiki
  selection check content-based.
- [OK] L-089 (gates one per message; status read after the build settled), L-110 (the smoke ran on the committed
  build at the head), L-056 (commit contents), L-101 (Playwright required from its install, no `npx`), L-105/L-129
  (new fixtures are invented test data).
- [N/A] The round-1 N/A ADR and lesson lists are unchanged by this diff.

## Not checked (round 2)
- Same as round 1: Appian itself (D28), other browsers, screen readers, a side-by-side look with Genesis.

## Verdict (round 2): SHIP

M1, M2 and m1-m4, n1-n3 are fixed and each is pinned by a smoke assertion or a probe. The new nits are optional: n4 and
n5 are a few lines in the repo, n6 is a correction to §9 the parent can make when it fills the Round 2 line.
