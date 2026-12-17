# Phase 58 — ADR drafts (filed by genesis-docs at 58-10 with `genesis-ctx add adr`)

> Confirmed with the user 2026-12-03 (D18). ADR-095 and ADR-096 are Phase 57's; this phase's new ADR is ADR-097.

---

## ADR-049 amendment — The rail and context panel navigation

**Rule (one-liner):** Primary nav is a rail — Home · Boards · Chat · Runs · Schedules · Knowledge · Catalog, Settings,
theme and account pinned — with a context panel and section trees; run metrics live on Runs; existing URLs are kept.

**Amendment (Phase 58, genesis v0.87.0):**
- The primary navigation is a 72 px rail: Home · Boards (the Workbench) · Chat · Runs · Schedules · Knowledge
  (Documents + Memory) · Catalog, with Settings, the light/dark toggle and the account avatar pinned at the bottom
  (58-01 D1, D16).
- A 248 px context panel lists what a section holds (boards, chat sessions, run views, knowledge pages, catalog
  tabs); an opened application and Settings show a section tree. The top bar, the sidebar's board sub-links and the
  update banner are removed (D11, D12). Below 1100 px the panel overlays the page (D19).
- The run metrics ("At a glance": totals, success rate, duration, credits, the sparkline, the range) move from Home to
  the Runs page; this reverses the 27-11 amendment's "metrics on the landing" (D5).
- Every existing URL keeps working (`/workbench`, `/documents`, `/memory`, `/settings/:tab`, the app `?tab=` ids);
  only Settings tree pages and Quality children get new paths, and the old forms resolve (D13).

**Alternatives:** keep the sidebar and restyle it (rejected: not the approved design); rename URLs to the new labels
with redirects (rejected, D13: every backend-built link would change).

---

## ADR-097 — Colour themes and consistent pages

**Rule (one-liner):** A colour theme is a brand + rail token pair from one fixed list, with Light/Dark/System; components
use tokens only; every page builds from the shared page parts, enforced by a test as ADR-093's guard enforces controls.

**Amends:** ADR-055 (one brand knob → a fixed list of brand + rail pairs; light stays the default), ADR-093 (the
shared-controls rule extends to page parts).

**Status:** proposed (Phase 58).

**Context:** the approved mockup B offers seven colour themes, each a brand colour plus a deep rail colour of the same
hue, and the user wants the choice in Settings (58-01 D1, D4). The app also grew page by page; the user asked that every
page be consistent with every other (D10).

**Decision:**
1. **Colour themes.** One list in code (`web/src/styles/themes.ts` or the tokens file): Indigo (default), Appian,
   Ocean, Forest, Plum, Ember, Graphite. Each sets `--brand` and `--rail` (and, where 58-01 §6.1 requires, a
   per-theme dark-primary mix); everything else derives with `color-mix`. The appearance mode is Light · Dark ·
   System; System follows `prefers-color-scheme` live. Both choices persist in the browser's localStorage and apply
   before first paint. Every theme × mode meets WCAG AA for text, rail labels and active rows (D20 (10)).
2. **Tokens only.** No component hard-codes a palette colour (hex, `rgb()`, `hsl()`, Tailwind palette classes such as
   `emerald-300`); app tiles take their hue from a token-driven list. The `/dev` mockups are exempt.
3. **Consistent pages.** Every page builds from one set of page parts: the page header (breadcrumb, title,
   description, actions), the section box, the table header and row style, the filter chips (`SegmentedControl`), the
   empty state, the health/result marker and the badge. A test scans the pages for hand-rolled equivalents (e.g. an
   `<h1>` outside the page header, a table without the shared head) and fails on one, the same way the ADR-093 ESLint
   guard fails a native control.

**Alternatives:** free colour pickers (rejected: contrast cannot be guaranteed); theme stored by the backend (rejected,
D4: the no-flash first paint needs a synchronous read); consistency by review only (rejected: Phase 56 showed drift
returns without a guard).

**Consequences:** a new theme means one list entry plus a contrast row in the acceptance; the guard needs an allow-list
for `/dev` and for any page part's own implementation.

---

## ADR-082 amendment (temporary) — QA may share the Dev host behind a per-instance override

**Added 2026-12-16 (58-01 D33, D34; built in 58-14, genesis v0.86.1).**

**Rule (one-liner addition):** a per-instance `allow_qa_on_dev_host` flag in `environments.json` (CLI only, default
off) lets the QA host equal the Dev host — never another environment's — with a warning shown wherever it applies.

**Amendment:** ADR-082 (2) says Genesis refuses to run tests when the QA host equals the Dev host or any other
environment's host. As a temporary, recorded deviation, an instance whose `environments.json` carries
`"allow_qa_on_dev_host": true` (set only by `genesis env qa-on-dev-host on`) accepts a QA environment on **the Dev
environment's host**; a QA host shared with any other environment is still refused, and one record is still never
both Dev and QA. While the flag is on, Settings → Environments and every application's Testing → Setup show that test
application data is written to the Dev environment. The flag is off by default and absent from every new store;
`gsm add` copies it with main's environments. **Removal:** delete the flag and its code paths once a separate QA
environment exists for the applications under test (a backlog item opened with 58-14).

**Consequence:** test runs on such an instance write application data into the environment the KB syncs from and
Implementation writes to; the KB itself is unaffected (metadata only, ADR-037).
