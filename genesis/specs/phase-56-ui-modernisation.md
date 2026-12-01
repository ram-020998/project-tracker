# Phase 56 — UI modernisation and consistency fixes

> **Status:** SPEC-DRAFTED 2026-11-25 (genesis-spec). Q&A complete: decisions D1–D15, defaults F1–F9
> (`phase-56-ui-modernisation/56-01-findings.md` §4–§5). **56-02 BUILT and the mockup gate passed 2026-11-26**:
> D16–D25 record the verdict (Home A, Application page B, Memory graph A, indigo stays, the chart leaves Home, a real
> Home range) and are folded into 56-03, 56-05..56-10.
> Sub-specs: `phase-56-ui-modernisation/56-01..56-10`. ADR drafts: `phase-56-ui-modernisation/adr-drafts.md`.
> Repo: **genesis** (web + a few API changes) and **genesis-workflows** (the `skills` declaration, 56-11, D33);
> playwright-appian unchanged.
> Builds on genesis v0.84.0. Does not wait for the open Phase 51/53/54/55 live acceptance; Phase 52 stays deferred.

## 1. Why this phase exists

The app has grown page by page, and it shows. Home puts the applications the user works on at the bottom, under the
hero and KPIs. The Application page has 9 tabs in one row and more are coming. The Memory graph looks dated. Native
browser controls remain in 10 places (7 `<select>`, 3 date inputs), and the Memory page still uses `window.confirm`.
A few small defects and inconsistencies also need fixing: the Agents tab layout, the old filter-pill style, Delete
offered on system items with no backend refusal, a raw "Current node" column, a separate apwt card, and HTML
documents shown as source (56-01 §2).

## 2. Goal

1. **Modern Home** with applications as the centre (D10–D12, D16, D25), refreshed navigation brand areas (D13, D18),
   and an Appian identity (D2; indigo stays, D23).
2. **A scalable Application page** with grouped navigation (D9, D19).
3. **A modern Memory page:** graph, list and inspector (D14, D20).
4. **One family of Genesis controls:** DatePicker and TimePicker (D4), the custom Select everywhere (D3), the Genesis
   confirm dialog (F2), and one filter style (D8). A lint guard stops native controls from coming back.
5. **Fixes:** Agents tab (F3), delete protection (D5), Runs column (F4), apwt as a CLI (D6), HTML preview (D7).
6. **Mockups first:** the user approves the redesigns before they are built (D1, F5).

## 3. Decisions (locked with the user, 2026-11-25 — detail and rationale in `56-01-findings.md` §4–§5)

| # | Decision |
|---|---|
| D1 | Scope = the 12 items in 56-01 §1. Build shape: A = mockups (user approval gate), B = shared controls and small fixes, C = the three redesigns. |
| D2 | The Appian "a" is traced from the user's PNG into an inline `AppianMark` SVG (`currentColor`). The PNG is not shipped. |
| D3 | All 7 native `<select>`s → the Runs-style `Select`; fix the `aria-label`/`ariaLabel` mismatch; lint guard. |
| D4 | New `DatePicker` (calendar popover) and `TimePicker` (typed HH:MM + popover list) for the 3 native date inputs and every `TimeInput`. |
| D5 | System items cannot be deleted: hidden in the UI, 409 from the backend. System = curated MCP/CLI, library skills (narrowed by D27), the platform-launched workflows (one list), library agents (new `source`). |
| D6 | `apwt` becomes a synthesized built-in CLI in Settings → CLI, with the runtime status in its detail. The separate card goes. Testing → Setup is unchanged. |
| D7 | `.html` → `preview_kind: "html"`, rendered in a sandboxed iframe (no scripts). Raw view kept. |
| D8 | `SegmentedControl` is the only filter style. Every `CategoryChips` use moves to it, and `CategoryChips` is deleted. |
| D16 | Home = direction A: a taller hero with the whole "a" at its start; 3 apps per row at every width; the card as drawn. |
| D17 | The full "Runs over time" chart leaves Home (supersedes D11). The rail keeps the sparkline. |
| D18 | Nav as drawn; the footer is the Appian mark panel, collapsed to the info icon only. |
| D19 | Application page = direction B: a one-row header with 4 stats, group tabs with counts, sub-tabs (hidden for one-tab groups). |
| D20 | Memory graph = direction A (settle once, chips, arrows, legend filter, dots below 130 % zoom). The list and inspector are as drawn. |
| D21 | The `TimePicker`'s clock icon goes inside the field. |
| D22 | `SegmentedControl` stays on one line and scrolls sideways when narrow. |
| D23 | Indigo stays (resolves D15). Add `--primary-subtle` to fix the `bg-primary/NN` classes; glyphs on `grad-brand` use `text-primary-fg`. |
| D24 | F9 confirmed (ADR-091 + the ADR-027 amendment). |
| D25 | `GET /home?days=1\|7\|30\|all`: the KPIs and the sparkline follow the Home range. |
| D26 | The system-workflow list covers every workflow Genesis launches (adds `test-execution`, `setup-composer`, `action-capture`, `generate-business-map`), enforced by a source-scan test. |
| D27 | D5 narrowed for skills: a library skill is protected only while an installed workflow declares it (`system`, `required_by`); built in 56-04 §0. |
| D28 | The nav footer reads a new `GET /system/shell-status` (cached 60 s, includes `kiro.email`). |
| D29 | The searchable `Select` (chat models > 10) is a popover with a listbox; the plain `Select` keeps the dropdown menu. |
| D30 | The testing feature's `ConfirmDialog` copy is replaced by the shared one. |
| D31 | Known guard gaps (`type={CONST}`, `createElement("select")`) go to the backlog; 56-09 searches for them. |
| D32 | 56-10 checks the lockfile's registry hosts and gets a clean `npm ci` in the CI image before the release. |
| D33 | Workflows declare their skills in `META`/`workflow.yaml` (`skills`, required, `[]` if none), lint-checked against the compiled graph. D27 reads the declaration. A missing key means "unknown": protect every library skill. A genesis-workflows release (v0.29.0, 56-11) follows genesis v0.85.0 (amends F7). |
| D34 | The workflow detail page's Remove button is covered too; ⌘K has no removal action. |
| D35 | Runs grid: the Scheduled badge on its own line, long schedule names ellipsised, no sideways scroll at 1280 px. |
| D36 | `GET /skills/{id}` gains the protection fields (L-039); fixed in 56-06 §0. |
| D37 | 56-11 rulings: `_template` declares `[]`; schema and steering describe the key; the sort rule moves into genesis's `check_declared_skills` (56-06 §0). |
| D38 | Three probe-driven changes to the Home drawing (dark "a" 12 %, "need attention" with a triangle, auto-refresh chip at the rail's bottom); the user confirms at A1. |
| D39 | To the backlog: 91 other opacity classes on token colours, `SessionList.tsx:49` contrast, the library's redundant sort check. |
| D40 | 56-07 rulings: badges under the name; Radix sub-tabs styled as segmented; icons in sub-tabs; a group's last-used section shared across apps; the UUID only in a tooltip; the typed `appSectionPath` builder. |
| D41 | 56-08 rulings: Type/Scope sort on the server; the inspector only while a memory is open; the list scrolls sideways at 1280 px with the inspector open; layout once before first paint (cap 300). |
| D42 | To the backlog: memory edge contrast 1.4:1, overlapping hub chips, layout in a worker. |
| D43 | Skill protection keys on the declared id, whatever the source: no delete, no replace (amends D27; fixes 56-09 M1). The 409 for system-only users says so. |
| D44 | "Restore library version" for a protected skill whose copy differs from the library (after a confirm). |
| D45 | The user's acceptance covers A1 (with D38), A4 (D40) and A5 (D41). |
| D46 | 56-09's round-1 findings go to the fix pass 56-12, then a scoped re-review (A8 skill rows + A14). |
| D47 | D43 corrected to "library skills" for the unknown-workflow case (D33's rule); ADR-091 allows only library content over a protected skill; a 60 s library-fetch cache; GitLab timeout to the backlog. |
| D9 | Application page: mock both A (grouped left rail) and B (compact header + group tabs + sub-tabs). Groups: Understand · Build · Quality · Operate. Old `?tab=` links keep working. |
| D10 | Home: mock both A (hero strip + app cards + "At a glance" rail) and B (KPIs in the hero + full-width app cards). Up to 10 apps. |
| D11 | *(Superseded by D17.)* The "Runs over time" chart stays lower on Home. The user may drop it at the mockup review. |
| D12 | App cards show work signals (open features, stories in progress, regression badge, last activity). `GET /applications` computes them in one query. |
| D13 | Nav top: refreshed mark + "for Appian" + a real dev-environment health dot. Nav bottom: a quiet footer (version, update pill, Kiro sign-in). |
| D14 | Memory: mock both A (refined full graph, settle-once) and B (focus view). d3 kept. List → `DataTable` with sort, dates and Load more. Genesis confirm dialogs. |
| D15 | *(Resolved by D23: indigo stays.)* Brand colour: the mockups toggle indigo vs Appian blue, and the user picks. If blue wins, only tokens change, with AA contrast checked. |

## 4. Current state (code-grounded — full detail in `56-01-findings.md` §2)

- Home = `ApplicationsPage`: hero → KPIs + trend → applications at the bottom (§2.1). Sidebar health dot never wired
  (§2.1).
- Application page: 9 underlined tabs via `?tab=` (§2.2).
- Native controls: 7 `<select>`, 3 date inputs, 2 `window.confirm` (§2.4).
- Memory: d3-force SVG re-rendered every tick, a 100-row hand-rolled list (§2.5).
- Delete never refused by the backend for workflows, skills, MCP/CLI or agents. HTML previews fall through to `"text"`
  (§2.6).

## 5. Design overview

| Concern | Sub-spec |
|---|---|
| Findings, research, decisions | 56-01 |
| Mockups: Home A/B, nav brand areas, Application page A/B, Memory A/B, Date/TimePicker, colour toggle (gate) | 56-02 |
| Shared controls: `AppianMark`, `DatePicker`, `TimePicker`, `Select` rollout, `ConfirmDialog` to shared, `SegmentedControl` rollout, ESLint guards | 56-03 |
| Small fixes (web): Agents tab, delete protection UI, Runs column, apwt CLI entry UI, HTML preview; §0 the `skills` contract + reader (D33) | 56-04 |
| Library: every workflow declares `skills` + the CI check (D33) | 56-11 |
| HTTP API: system/source fields + 409s, apwt CLI entry, HTML preview typing, application card counts, Home range (`days`), memory list paging/sort | 56-05 |
| Home page (direction A) + navigation brand areas + the `--primary-subtle` token | 56-06 |
| Application page navigation (direction B) | 56-07 |
| Memory page (graph direction A) | 56-08 |
| Review, hardening, live acceptance | 56-09 |
| Fix pass after 56-09 round 1 | 56-12 |
| Release + docs write-back | 56-10 |

## 6. Session plan

S1 = 56-02 (**done 2026-11-26:** the gate passed; the verdict is D16–D25, folded in) → S2 = 56-05 (API first, so
56-04's and 56-06's UI have their fields; **done 2026-11-26**, D26–D28) → S3 = 56-03 (**done**) → S4 = 56-04 (**done**,
D33–D36) → S4b = 56-11 (genesis-workflows, after 56-04's contract; **done**, D37) → S5 = 56-06 (**done**, D38–D39) → S6 =
56-07 (**done**, D40) → S7 = 56-08 (**done**, D41–D42) → S8 = 56-09 round 1 (genesis-review; **NEEDS_CHANGES**, M1; the
user accepted A1–A13, D45) → S8b = 56-12 (genesis-dev, the fix pass, D46; **done**, D47) → S8c = 56-09 re-review + A8 skill rows +
A14 (**SHIP**, round 2) → S9 = 56-10 (genesis-release, then genesis-docs). One at a time:
they share the genesis checkout. Every intermediate commit keeps the gates green.

## 7. Sub-phase ledger

| Sub-phase | Repo | Content |
|---|---|---|
| 56-01 | project-tracker | Findings, research, decisions D1–D47, defaults F1–F9 |
| 56-02 | genesis (`web/src/dev/`, `web/src/shared/ui/`) | `/dev/phase-56` mockups + `AppianMark`; user review gate — **BUILT** (genesis `14721760..94ed1174`, local; review SHIP at re-run 1; user verdict D16–D25) |
| 56-03 | genesis (`web/src/shared/`, call sites, ESLint config) | DatePicker, TimePicker, Select rollout (7 sites), ConfirmDialog → shared, SegmentedControl rollout, guards — **BUILT** (genesis `f447c21c..6c1715d7`, local; review SHIP; minor fixes not re-reviewed, 56-09 §1.3b; D29–D32) |
| 56-04 | genesis (`web/src/features/catalog/`, `runs/`, `settings/`, `documents/`, `run-detail/`; `api/skills.py`, `dist/system_items.py` for §0) | Skill protection narrowed (D27, D33: the `skills` contract, reader and fail-closed), Agents tab, delete hiding by the new fields, Runs column, apwt CLI detail, HTML preview — **BUILT** (genesis `6c1715d7..3280a6da`, local; review SHIP; D34–D36) |
| 56-05 | genesis (`genesis/api/`, `genesis/dist/`, `genesis/agents/`, `web/src/types`, `web/src/lib/api`) | Contract table + fixtures for every API change — **BUILT** (genesis `bba95926`, `c63a6ae7`, `00147344`, local; review SHIP; D26, D28) |
| 56-06 | genesis (`web/src/features/applications/`, `overview/`, `shared/layout/`, `styles/`; `api/skills.py` for §0) | §0 `GET /skills/{id}` protection fields (D36) + the sort rule (D37); Home + nav brand areas + `--primary-subtle` (D23) — **BUILT** (genesis `3280a6da..36b95b23`, local; review SHIP; D38–D39) |
| 56-07 | genesis (`web/src/features/applications/`) | Application page grouped navigation — **BUILT** (genesis `36b95b23..c947204d`, local; review SHIP; D40) |
| 56-08 | genesis (`web/src/features/memory/`) | Memory graph, list, inspector — **BUILT** (genesis `c947204d..0ccfac00`, local; review SHIP at round 2; D41–D42) |
| 56-09 | genesis | Review + gates + live acceptance — round 1 NEEDS_CHANGES (M1); **round 2 SHIP** (2026-11-28, after 56-12; `reviews/56-09-review.md`); A1–A13 accepted by the user (D45), A8 skill rows and A14 re-run live |
| 56-10 | genesis, genesis-workflows, project-tracker | Release genesis v0.85.0 → genesis-workflows v0.29.0 + docs write-back |
| 56-11 | genesis-workflows (`workflows/**`, `ci/`, `registry.json`) | Every workflow declares `skills`; CI compares with the compiled graph; pins → `genesis.git@v0.85.0` (D33) — **BUILT** (genesis-workflows `2017afb..b4990ba`, local; review SHIP; D37; don't push before genesis v0.85.0 is tagged) |
| 56-12 | genesis (`api/skills.py`, `dist/system_items.py`, `web/src/features/catalog/skills/`, `eslint.config.js`) | Fix pass after 56-09 round 1: M1 (D43), restore library version (D44), m3, m2, n1, n2 (D46) — **BUILT** (genesis `55246bdd`, `44292291`, `19d9ee5f`, local; review SHIP at round 2; D47) |

API sub-spec: **56-05**.

## 8. Release plan

Two releases, after 56-09 = SHIP with its live acceptance done: **genesis v0.85.0** (app + three packages at one
shared version, ADR-080; no migration, DB stays v30, F6; genesis-core gains the additive `skills` contract, `CORE_MAJOR`
stays 1), then **genesis-workflows v0.29.0** (every workflow declares `skills`; pins and `genesis_core_version` move to
`genesis.git@v0.85.0` together, L-057; D33 amends F7). New web dependency `react-day-picker@10.0.2` (+ `@date-fns/tz`),
pinned exactly (F1). Users update their workflows from the Catalog after the library release (L-033). Until they do,
every library skill stays protected (D33 fail-closed).

## 9. Scope

**In:** §2. **Out:** new features; a change to the primary navigation items (ADR-049); a Hub or collaboration change;
library agents themselves (only the `source` field and the filter, F3); a WebGL graph library (D14); a redesign of pages
the user did not name (Runs, Run Detail, Schedules, Catalog, Documents, Settings, Chat), beyond the control swaps;
multi-user anything (ADR-026). **Deferred:** none yet; build findings go to `specs/backlog/phase-56-follow-ups.md`
(created at write-back).

## 10. Defaults

F1–F9 in `56-01-findings.md` §4.

## 11. Risks

- **The new `--primary-subtle` token (D23) changes active states that showed nothing before** (`bg-primary/NN` generated
  no CSS, L-123). Mitigation: the dev lists every site, probes it before and after in both themes, and 56-09 A13 checks
  it.
- **The Home range (D25) changes `GET /home`.** Mitigation: with no `days`, the response is unchanged (tested against a
  fixture).
- **Removing `CategoryChips` and native controls reaches pages nobody listed** (L-094). Mitigation: the dev lists every
  site, and acceptance visits each one.
- **A grouped Application page breaks deep links.** Mitigation: every `?tab=` id still resolves (tested).
- **Hiding Delete is not enough.** Mitigation: 409s from the backend (D5), tested per entity.
- **Agent-written HTML shown in a new place (D7).** Mitigation: `sandbox=""`, so no scripts and no same-origin.
  The 54-10 rule says agent HTML never runs on the app's origin.
- **Memory evidence may carry real memories** (L-129). Mitigation: mockups use stub data, and screenshots from a real
  store are redacted before commit.

## 12. ADR summaries (confirmed, D24; texts in `adr-drafts.md`, filed at 56-10)

- **ADR-069 amendment (D33):** workflows declare their skills in `META`/`workflow.yaml`, lint-checked against the
  graph; the app reads only the declaration.

- **ADR-091:** system items cannot be deleted or replaced; the backend refuses with 409; one list in code (D5, D43);
  the only write on a protected skill is Restore library version (D44).
- **ADR-027 amendment:** Genesis-owned controls only (no native select, date/time input or browser dialog);
  lint-guarded (D3, D4, F2).

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-006", "ADR-027", "ADR-055"]
lessons  = ["L-090", "L-094", "L-111", "L-123"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
```
