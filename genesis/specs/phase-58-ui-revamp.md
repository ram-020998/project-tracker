# Phase 58 — UI revamp: the rail and context panel, colour themes and consistent pages

> **Status:** SPEC-DRAFTED 2026-12-03 (genesis-spec). Q&A complete: decisions D1–D40
> (`phase-58-ui-revamp/58-01-findings.md` §5). **D21 (2026-12-14): one combined release with Phase 57** (genesis
> v0.86.0); Phase 57's As built is folded into 58-02..58-07 and 58-09/58-10. **All build sub-specs BUILT
> 2026-12-14** (58-02..58-08, 58-11; genesis `369ed680..54b187fc`, local); next: 58-09 (review + live acceptance of
> both phases), then 58-10 (the combined release). Sub-specs: `phase-58-ui-revamp/58-01..58-11`. ADR drafts:
> `phase-58-ui-revamp/adr-drafts.md`.
> Repo: **genesis** only for the build (web + a few read-only API additions); the combined release (58-10) also ships
> Phase 57's playwright-appian v0.4.0 and genesis-workflows v0.30.0. **58-13 (D28)** ports the design to
> **genesis-hub-site** (untagged, no release; the user uploads its ZIP by hand).
> **Build gate met (D2):** every Phase 57 sub-spec is built (57-13 READY, D68); it builds on Phase 57's candidate
> (genesis `369ed680`, DB v33). The approved design: `dev-mockups/b-rail-and-panel.html` (revision 5) with
> `dev-mockups/shared/{tokens.css,kit.js,tw-config.js}`.

## 1. Why this phase exists

Phase 56 modernised Home, the Application page and Memory one page at a time. The user has since designed and approved
a new frame for the whole app (mockup B, "Rail + context panel"): a dark rail in the theme's colour, a context panel
that lists what each section holds, section trees for applications and Settings, a Home built around asking and acting,
and a choice of colour themes. The look must match the mockup exactly while showing only data Genesis has (D1), and
every page, drawn in the mockup or not, must look like it belongs to the same app (D10).

## 2. Goal

1. **A new shell:** the 72 px rail, the 248 px context panel, search from the rail / ⌘K / "/", the corner bell
   (D3, D11, D12, D19, D20).
2. **Colour themes:** Light · Dark · System and seven colour themes in Settings → Appearance (D4, D18, D20).
3. **A new Home:** hero, Chat composer, "needs you" strip, applications with pins and filters (D5, D6, D7, D14–D16).
4. **The application workspace:** the section tree with a switcher and badges, every section restyled or re-laid out
   from the mockup with real data (D8–D11, D13).
5. **The other sections:** Runs (with the run metrics, D5), Boards, Chat, Catalog, Knowledge, Schedules and the
   Settings tree, all in the panel model (D10, D12, D13).
6. **One set of page parts** that every page builds from, guarded by a test (D10, D18).

## 3. Decisions (locked with the user, 2026-12-03 — detail and reasons in `58-01-findings.md` §5)

| # | Decision |
|---|---|
| D1 | Mockup B rev 5, exact look and feel; only data Genesis has; Light/Dark + seven colour themes in Settings → Appearance; the mockup controls panel is not design. |
| D2 | Specced now; built after every Phase 57 sub-spec is built. The Flow map gets its own Quality node. *(Release half amended by D21.)* |
| D3 | Notifications: the corner bell and a 400 px popover; no edge tab. |
| D4 | Theme: Light · Dark · System (System follows the OS live); theme and colour theme in localStorage; the rail toggle switches light/dark and leaves System. |
| D5 | The "At a glance" run metrics move from Home to a strip on the Runs page (ADR-049 amendment). |
| D6 | A new read-only `GET /needs-you` feeds the Home strip, its drawer and the rail's Runs badge. |
| D7 | A failed run "needs you" while it is the newest run of its workflow for its app and under 7 days old; no dismiss, no table. |
| D8 | Additive read-only fields: `GET /applications` (`sync_running`, `quality`), the features list (stage statuses, `stories_finalized_at`, story count), `GET /runs/counts`, boards `attention`. |
| D9 | Business Artifacts keeps today's linked-documents grid; restyled only. |
| D10 | The mockup's layout wins where the data exists; every current view, filter and action is kept; every page is consistent, built from one set of page parts. |
| D11 | Undrawn pages keep their parent's panel with the matching item selected; canvas pages open with the panel hidden. |
| D12 | Sync now / Full refresh on Syncs; Untrack + Copy UUID in the app panel's ⋯ menu; Catalog panel Workflows · Skills · Agents; the update banner goes (rail dot, bell card, Settings → Updates). |
| D13 | Every existing URL is kept; new paths only for Settings tree pages and Quality children; old forms resolve. |
| D14 | The Home composer opens a new Chat session with the message (app prefix line, skill slash command, images); Chat gains an "open with a first message" entry. |
| D15 | Pins in localStorage (`genesis.pinned-apps`). |
| D16 | Greeting name = the collaboration display name, else none; avatar initials from it, else the Kiro email. |
| D17 | No new font dependency: code names keep the system monospace; body stays Poppins. |
| D18 | ADR-049 amendment + new ADR-097 (colour themes + consistent pages; amends ADR-055, ADR-093). |
| D19 | Below 1100 px the panel overlays the content; the rail stays; wide content scrolls in its own box. |
| D20 | The eleven defaults (search groups, Indigo default, hero, app card, popover, rail badges, Quality tree order, panel memory, motion, AA contrast per theme, release shape — the release shape is amended by D21). |
| D21 | One combined release with Phase 57: playwright-appian v0.4.0 → genesis v0.86.0 (Phase 57 + 58, DB v33) → genesis-workflows v0.30.0; 58-10 runs 57-13's steps; no early CI run or acceptance of Phase 57 — both phases meet CI (one run before the release commit) and live acceptance (58-09 incl. 57-12 part 7) at the end. |
| D22 | Health order: "syncing" before "never synced" (a just-added app reads Syncing…, not a warning); built as 58-06 §0. |
| D23 | Composer chips: always four; a failure chip comes first and replaces the last general prompt. |
| D24 | Home app grid follows the mockup: 2 per row below 1280 px, 3 from 1280 px (reverses 56-01 D16 for the new Home). |
| D25 | The Library's sort by kind is dropped (the kind shows under the name; the kind chips still filter) — the one accepted exception to D10. |
| D26 | Empty Boards panel: "Add an application with + to start its board." (boards come only from "+", ADR-061). |
| D27 | 58-08 rulings: preflight Kiro "Fix" links → `/settings/kiro` at their backend source; one `useDevMcpMismatch()` hook fetching only on the MCP pages; the 5-minute `GET /system/update` check mounted once in `AppShell`. |
| D28 | The Hub site (genesis-hub-site) gets the Phase 58 design as 58-13: visual only on Hub data (no contract, API or `sail/` change); rail Home · Boards · Team; panel for Boards and an open application; a client-side palette; the theme chosen in an Appearance popover; no acceptance or release sub-spec. |
| D29 | 58-12 = the fix pass after 58-09 round 1: B1, M1, M2 and m1–m4; m5–m8 and the nits to the backlog; m9 to genesis-docs at 58-10. |
| D30 | While a workflow is selected, the Runs View rows show no count; the table's total is the figure. |
| D31 | The Runs workflow filter is a shared `Select` on the page's table toolbar, not panel rows (amends 58-07 §1). |
| D32 | Release with A15 rows 2–7 (Phase 57 part 7) open, said plainly everywhere (L-111); n5 (two apwt test timeouts) fixed first as 58-10 §0. |
| D33 | After the release: a temporary, recorded ADR-082 deviation lets the QA environment share the Dev host (58-14, genesis v0.86.1); "one record both Dev and QA" stays refused. |
| D34 | The override is a per-instance `allow_qa_on_dev_host` flag in `environments.json`, CLI only (`genesis env qa-on-dev-host on|off|status`), default off, Dev host only; `gsm add` copies it with main's environments. |
| D35 | An instance banner like Appian's (58-15, with 58-14 in v0.86.1): a 24 px neutral grey strip above everything with the instance name in capitals; `gsm` passes `GENESIS_INSTANCE_NAME`; the tab title starts with the name; Genesis only. |
| D36 | 58-14's flags come from a separate `GET /config/environments/qa-on-dev-host`; `GET /config/environments` is unchanged. |
| D37 | The post-release review's M1 test and m1/m2 Run Detail tab fixes ship as 58-16 in v0.86.1; leaving Resolve by the breadcrumb opens Flow (the tab follows the URL). |
| D38 | A one-off hand fix let run `r-20b1380e524f` on demo-v1 accept its Technical Design (state pointer + one edited gate event, after a backup); not a pattern. |
| D39 | 58-17 (genesis v0.86.2): a finished run's Flow tab can be reached again (the v0.86.1 Documents auto-open bounce); plus three backlog items. |
| D40 | A second one-off hand fix on demo-v1: run `r-8183e6cb44b8` (started from Chat, so unbound) was bound to stage 4 and accepted; a backlog item for Chat-started stage workflows. |

## 4. Current state (code-grounded — detail in `58-01-findings.md` §3–§4, §6)

- Shell = `Sidebar` + `TopBar` + `UpdateBanner` (`genesis/web/src/shared/layout/`); no context panel.
- One brand knob (`--brand`) and light/dark in `styles/tokens.css` + `stores/theme.ts`; no colour themes.
- Home = `features/applications/ApplicationsPage.tsx` with the "At a glance" rail; no composer, needs-you or pins.
- Application page = group tabs + sub-tabs (`AppSectionNav.tsx`, `appSections.ts`); Quality's views live inside one
  `testing` section (`?view=`); Phase 57 adds the Flow map and packs of flows.
- No single "needs you" source; app badges and feature stage progress need per-item calls.

## 5. Design overview

| Concern | Sub-spec |
|---|---|
| Findings, research, decisions | 58-01 |
| HTTP API: `GET /needs-you`, `GET /runs/counts`, the app, features and boards fields | 58-02 |
| Tokens and colour themes, the theme store, the shared page parts and their guard test | 58-03 |
| App shell: rail, context panel framework, search, corner bell, responsive overlay, breadcrumbs in page headers | 58-04 |
| Home: hero, composer (+ Chat's first-message entry), needs-you strip and drawer, applications, onboarding | 58-05 |
| Application workspace: app panel tree, switcher, ⋯ menu, badges, every section page, drill-down pages | 58-06 |
| Section pages: Runs (+ metrics strip), Schedules, Catalog | 58-07 |
| Section pages: Boards, Chat, Knowledge (Documents, Memory) | 58-11 |
| The Hub site (genesis-hub-site) in the Phase 58 design (D28) | 58-13 |
| Settings tree: Appearance (theme chooser), Kiro, Storage, Chat copilot, Updates, MCP, CLI, GitLab, Environments, Collaboration | 58-08 |
| Review, hardening, live acceptance | 58-09 |
| Release + docs write-back | 58-10 |

## 6. Session plan

Gate: every Phase 57 sub-spec BUILT (D2) — **met 2026-12-14**. Then, one at a time (they share the genesis checkout): S1 = 58-02 (API first,
so the UI has its fields) → S2 = 58-03 (tokens, themes, page parts) → S3 = 58-04 (shell) → S4 = 58-05 (Home) → S5 =
58-06 (application workspace; Phase 57's As built already folded in) → S6 = 58-07 →
S6b = 58-11 → S7 = 58-08 → S8 = 58-09 (genesis-review + live acceptance of both phases, D21) → S9 = 58-10 (the combined release, genesis-release, then genesis-docs). Every
intermediate commit keeps the gates green; from 58-04 on, the old shell is gone, so 58-04 restyles nothing it does
not have to and leaves page bodies to 58-05..58-08 and 58-11.

## 7. Sub-phase ledger

| Sub-phase | Repo | Content |
|---|---|---|
| 58-01 | project-tracker | Findings, research, decisions D1–D20 |
| 58-02 | genesis (`genesis/api/`, `genesis/kb/`, `genesis/runs/`, `web/src/types`, `web/src/lib/api`) | `GET /needs-you`, `GET /runs/counts`, the `GET /applications`, features-list and boards fields; contract fixtures — **BUILT** 2026-12-14 (genesis `5896cad6`, `55d7513b`, `5ef4754d`, local; base `369ed680`; review SHIP at round 2; As built folded into 58-04..58-07, 58-10, 58-11) |
| 58-03 | genesis (`web/src/styles/`, `web/src/stores/`, `web/index.html`, `web/src/shared/ui/`, `web/src/shared/layout/Page.tsx`, `web/src/shared/feedback/`) | Colour themes, Light/Dark/System, the page parts (evolving today's primitives), the consistency guard — **BUILT** 2026-12-03 (genesis `08fbb327`, `18d4f456`, `d7a9779a`, `7bbf3b58`, local; base `5ef4754d`; review SHIP at round 2; As built §6 holds the APIs for 58-04..58-11) |
| 58-04 | genesis (`web/src/shared/layout/`, `web/src/app/`, `web/src/features/notifications/`) | Rail, context panel, search, corner bell, responsive overlay — **BUILT** 2026-12-14 (genesis `1e430982`, `1aeff214`, `4d2df6ad`, `3031fe74`, local; base `7bbf3b58`; review SHIP at round 2; As built §9 holds the shell APIs for 58-05..58-11) |
| 58-05 | genesis (`web/src/features/applications/` Home, `web/src/features/chat/` entry) | Home — **BUILT** 2026-12-14 (genesis `38dccd5f`..`2658ec80`, local; base `3031fe74`; review SHIP at round 2; D22–D24) |
| 58-06 | genesis (`web/src/features/applications/`, `testing/`, `test-design/`, `object-wiki/`, `features/`, `library/`) | Application workspace — **BUILT** 2026-12-14 (genesis `2658ec80..396c8f08`, 24 commits, local; review SHIP; D25) |
| 58-07 | genesis (`web/src/features/{runs,run-detail,schedules,catalog,overview}/`) | Runs (+ metrics strip), Schedules, Catalog — **BUILT** 2026-12-14 (genesis `396c8f08..6e32fe82`, local; review SHIP at round 2) |
| 58-11 | genesis (`web/src/features/{workbench,chat,library,memory}/`) | Boards, Chat, Knowledge (split from 58-07 for the pack budget) — **BUILT** 2026-12-14 (genesis `01a23a93..4bc95f83`, local; base `6e32fe82`; review SHIP at round 2; D26) |
| 58-08 | genesis (`web/src/features/settings/`, `web/src/features/collab/`, `genesis/runtime/preflight.py`) | Settings tree — **BUILT** 2026-12-14 (genesis `2fdf356b..54b187fc`, local; base `4bc95f83`; review SHIP at round 2; D27; guard allow-list empty) |
| 58-13 | genesis-hub-site (`site/**`, `tools/**`, `docs/**`) | The Hub site gets the Phase 58 design (D28; added 2026-12-14, missed in the first plan): rail, context panel, palette, colour themes with an Appearance popover, page parts; Hub data only; no acceptance or release sub-spec; built by genesis-appian-dev — **BUILT** 2026-12-16 (genesis-hub-site `b942ff1..ab8c036`, local; review SHIP at round 2) |
| 58-12 | genesis (`web/`) | Fix pass after 58-09 round 1 (D29–D31): B1 bell over Chat's Send, M1 dark active-row contrast, M2 Runs status × workflow (workflow dropdown, counts hidden with a workflow), m1–m4; then a scoped re-review (58-09 round 4) — **BUILT** 2026-12-16; re-review **SHIP** (58-09 round 4, `reviews/58-09-review.md` §9) |
| 58-14 | genesis (`genesis/config/`, `genesis/testexec/`, `genesis/cli/`, `genesis/api/`, `web/`) | After the release (D33, D34): a temporary per-instance override letting QA share the Dev host (a recorded ADR-082 deviation); its own review, live check and release as genesis v0.86.1 — **BUILT** 2026-12-17, review **SHIP** at round 2 (`reviews/58-14-review.md`) |
| 58-15 | genesis (`genesis/api/system.py`, `web/src/shared/layout/`, `web/src/styles/`), genesis-fleet (`genesis_fleet/manager.py`) | The instance banner (D35): `gsm` passes `GENESIS_INSTANCE_NAME`, shell-status returns it, a 24 px neutral strip and the tab-title prefix; built after 58-14, reviewed and released with it as genesis v0.86.1 — **BUILT** 2026-12-17, review **SHIP** at round 2 (`reviews/58-15-review.md`) |
| 58-16 | genesis (`web/src/features/run-detail/`) | Post-release review fixes (D37): the missing regression test for `e540dd2e`, Run Detail m1 (Flow frame before Documents) and m2 (breadcrumb out of Resolve opens Flow), the 0.4.0 comment; with 58-14 and 58-15 in v0.86.1 — **BUILT** 2026-12-17, review **SHIP** at round 3 (`reviews/58-10-post-release-review.md`) |
| 58-17 | genesis (`web/src/features/run-detail/`) | The v0.86.1 regression (D39): on a finished run the Flow tab bounces back to Documents; fix + DOM tests + a real-browser probe; genesis v0.86.2 |
| 58-09 | genesis | Review + gates + live acceptance (incl. Phase 57's 57-12 part 7, D21) |
| 58-10 | playwright-appian, genesis, genesis-workflows, project-tracker | The combined release (D21): playwright-appian v0.4.0 → genesis v0.86.0 → genesis-workflows v0.30.0 + both phases' docs write-back |

API sub-spec: **58-02**.

## 8. Release plan

**One combined release with Phase 57 (D21)**, after 58-09 = SHIP with the live acceptance of both phases done:
playwright-appian **v0.4.0** → genesis **v0.86.0** (Phase 57 + Phase 58; app + the three packages at one shared
version, ADR-080; Phase 57's m0031–m0033, DB v33; no Phase 58 migration) → genesis-workflows **v0.30.0** (Phase 57's
workflow changes; pins → `genesis.git@v0.86.0`, L-057). No new web dependency (D17). The built `web/static/` is
committed (L-030). One CI run of the combined candidate before the release commit (L-112) — the first for either
phase's local work. 58-10 gives the order and runs 57-13's steps. If the user chooses to release before the live
acceptance, the release notes, README rows and state say that acceptance is open (L-111).

## 9. Scope

**In:** §2. **Out:** new product features behind the mockup's dummy data (generated business artifacts, per-app
trends, release story counts, QA reachability, catalog update detection, a team list from the Hub, D1, D9); a backend
theme or pin setting (D4, D15); a chat app-context field (D14); renamed URLs (D13); multi-user anything (ADR-026);
any change to Phase 57's behaviour. **Deferred:** build findings go to `specs/backlog/phase-58-follow-ups.md`
(created at write-back).

## 10. Defaults

D20 in `58-01-findings.md` §5 (the eleven defaults).

## 11. Risks

- **Phase 57 is still moving the Quality pages.** Mitigation: the build waits for it (D2); its As built is folded into
  58-06 (2026-12-14); a later Phase 57 patch is folded again before 58-06 is built.
- **The combined release (D21) puts two phases of local-only work in front of CI at once** (genesis is 94 commits ahead
  of its remote before Phase 58 starts; L-112), and a Phase 58 defect holds back Phase 57. Mitigation: the one CI run
  before the release commit is mandatory and budgeted for failures in either phase; 58-09 runs both acceptances.
- **Removing the top bar, sidebar and update banner breaks things that hung off them** (breadcrumbs, the ⌘K button,
  the update flow, `useSetCrumb` callers; L-094). Mitigation: 58-04 lists every consumer before deleting and keeps
  their behaviour in the new homes (D12).
- **Seven themes × light/dark multiply what can fail contrast.** Two pairings already fail on paper (58-01 §6.1).
  Mitigation: 58-03 fixes them; 58-09 measures every theme on the rendered page.
- **"Exact look" meets rules the mockup breaks** (native checkbox, hand-made switch, raw hex, `hsl` tiles, CDN fonts).
  Mitigation: the real build uses `shared/ui` controls (ADR-093) and tokens only (ADR-027, ADR-097); the mockup is the
  visual reference, not the code.
- **A narrow window loses 320 px to the frame.** Mitigation: the overlay panel below 1100 px (D19), probed at 1024 px.
- **New derived API fields may disagree with the pages that already compute them** (L-039, L-109). Mitigation: each
  field has one reader shared by list and detail, proven by a parity test (58-02).
- **Old links stop resolving** after the Settings and Quality restructure. Mitigation: every current URL form has a
  test (D13).

## 12. ADR summaries (D18; texts in `adr-drafts.md`, filed at 58-10 with Phase 57's ADR-095/096)

- **ADR-049 amendment:** the rail navigation (Home · Boards · Chat · Runs · Schedules · Knowledge · Catalog; Settings,
  theme, account pinned), the context panel and section trees, run metrics on the Runs page, existing URLs kept.
- **ADR-097 (amends ADR-055, ADR-093):** a colour theme is a brand + rail pair from one fixed list, with
  Light/Dark/System; components use tokens only; every page builds from the shared page parts, test-enforced.

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-049", "ADR-055", "ADR-093"]
lessons  = ["L-039", "L-089", "L-090", "L-094", "L-109", "L-111", "L-123"]
docs     = ["tracker:specs/phase-58-ui-revamp/58-01-findings.md", "tracker:specs/phase-58-ui-revamp/adr-drafts.md", "tracker:dev-mockups/b-rail-and-panel.html"]
```
