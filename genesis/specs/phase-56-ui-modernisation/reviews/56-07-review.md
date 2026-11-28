# Review 56-07 — base 36b95b23 (genesis-review, 2026-11-28)

Commits reviewed: `010f6465` (source, tests, probe) and `b9459045` (web/static). HEAD = `b9459045`; `git diff --stat
010f6465 b9459045 -- . ':!web/static'` is empty, so the gates I ran at HEAD cover the source commit.

What this change does: the Application page's nine flat tabs become four Radix group tabs (Understand · Build ·
Quality · Operate, with counts) over a Radix sub-tab row, all driven by one config (`appSections.ts`), with `?tab=<id>`
unchanged and Business Map still the default. The header is one row (name with badges under it, four stats, the three
actions), and the two confirms move to the shared `ConfirmDialog`. Every in-app `?tab=` link builder now goes through a
typed `appSectionPath`.

## Checklist

`genesis-ctx check --since 36b95b23 --repo genesis` maps the 16 source files to web-shell, features-stages,
stories-workbench, web-runs and browser-testing (the probe script). The diff is web-only: no file under `genesis/`
(Python), `packages/`, `genesis-workflows` or `playwright-appian` changed (`git diff --stat 36b95b23 010f6465`).

### ADRs
- [OK] ADR-027 — established stack: Radix Tabs (`@/shared/ui` `Tabs`), Tailwind tokens, icons from `@/shared/ui/icons`
  (`appSections.ts:8-11`), no new dependency (package.json untouched).
- [OK] ADR-028 — no URL or `/api` in components; the header reads `useApplicationDetail` (hooks.ts, unchanged).
- [OK] ADR-049 — Applications-first IA kept; the page stays under Home (screenshot `app-page-1280-light.jpg`: sidebar
  Home active).
- [OK] ADR-055 — existing tokens/primitives evolved; active sub-tab `bg-primary-subtle` (`AppSectionNav.tsx:83`).
- [OK] ADR-071 — no story surface added or moved; story routes untouched (`router.tsx` diff is only `WikiRedirect`).
- [OK] ADR-070 — Object Wiki unchanged; its tab and `…/wiki` redirect still resolve (test "router.tsx WikiRedirect
  (…/wiki) → … opens object-wiki").
- [OK] ADR-026 — local single-user React SPA; no auth/bind change.
- [OK] ADR-047 / ADR-087 — `ScheduleDetailPage.tsx:188` only changes how the regression link is built
  (`testingViewPath`), same URL.
- [OK] ADR-084 — `VerificationDialog.tsx:19` "not_ready" fix link: same URL via `testingViewPath(appUuid, "setup")`.
- [OK] ADR-077 — review used `genesis-ctx check`/`status`; no bulk docs read.
- [N/A] ADR-001, 003, 007, 008, 009, 011, 013, 019, 021, 025, 029, 030, 031, 032, 033, 034, 035, 037, 041, 042, 043,
  044, 045, 046, 050, 056, 057, 058, 059, 060, 061, 062, 063, 064, 065, 066, 067, 068, 069, 072, 073, 074, 075, 076,
  078, 079, 080, 081, 082, 083, 085, 086, 089, 090 — each governs backend, engine, workflow, agent, chat, DB, Hub,
  release or run-graph behaviour; this diff touches none of it (web navigation/layout only; no API, no state, no
  workflow, no agent). The probe script routes `/api` with Playwright `page.route` and touches no server or fleet
  (`phase56-app-page.mjs:1-8`), so ADR-082/085 do not apply either.

### Lessons
- [OK] L-014 — jest-axe used via the global matcher (`appSections.test.tsx` imports `axe` only); no type shims added.
- [OK] L-015 — no heavy lib added; section elements imported as before (BusinessMap etc. were already static imports
  in `ApplicationDetail.tsx` at base).
- [OK] L-069 — no `<Button asChild>` in the diff (`git show 010f6465 | grep asChild` → none).
- [OK] L-083 — tests and probe build the detail from the recorded fixture `test/fixtures/applications/application.json`
  (`appSections.test.tsx:44-49`, probe `:37-45`).
- [OK] L-089 — source and bundle are separate commits; `b9459045` is web/static only.
- [OK] L-090 — real-browser probe at 1280/1440/1920 × light/dark, 24 entries in `evidence/56-07/result.json`; the
  15-section rows are measured there, the unit test only pins classes (`appSections.test.tsx` "15 sections").
- [OK] L-094 — every `?tab=` builder listed: `grep -rn "tab=" web/src` (non-test, non-mockup) leaves only
  `app-signals.ts:14` and the five literals in `shared/layout/breadcrumbs.ts:142-166`, which the test routes through the
  real `useBreadcrumbs` hook ("finds the breadcrumb links it routes (5)"). No backend `?tab=` (`grep -rn "tab=" genesis
  --include=*.py` → none).
- [OK] L-101 — the probe imports Playwright/Vite from the repo install; no `npx <bin>` call.
- [OK] L-109 — one config, one reader: sections live only in `APP_SECTIONS`; `AppSectionId` types every link builder.
- [OK] L-110 — gates run by me at the recorded commits (below).
- [OK] L-111 — live acceptance not claimed; it is 56-09's.
- [OK] L-123 — `bg-primary-subtle`, no `bg-primary/NN` (`AppSectionNav.tsx:83`); probe checks the active sub-tab
  resolves a background.
- [OK] L-129 — evidence uses fixture data only (names "AS GSS Full Application", `dev@example…`); no memory content.
- [OK] L-011 — header stats read the recorded `GET /applications/{uuid}` shape; `ApplicationSignals` in
  `types/applications.ts:24-26` matches `api/applications.py:117-119` (`{**app, **signals}`).
- [OK] L-039 — the single get carries the same signal fields as the list (`api/applications.py:117`), so the header's
  Open features / Stories in progress are populated.
- [N/A] L-003, 005, 006, 007, 008, 010, 012, 013, 016, 017, 018, 022, 025, 027, 030, 034, 041, 042, 043, 044, 045, 048,
  051, 055, 056, 057, 058, 059, 060, 061, 062, 063, 064, 066, 067, 068, 071, 072, 073, 074, 075, 076, 081, 082, 084,
  085, 086, 087, 088, 091, 092, 093, 095, 096, 098, 099, 100, 103, 104, 105, 107, 112, 113, 115, 116, 117, 119, 122,
  125, 128, 130, 131 — SSE, events, run graph, chat trust, workflows, ruff, DB, Hub, release/pins, CI, Kiro/ACP,
  processes, Playwright reports, route order on the backend, memory: none touched by a web-navigation diff. (L-030/L-056
  apply at release time: the web/** change and the bundle commit are both present.)

### Gates (run by me at HEAD `b9459045`)
- [OK] `npm run lint` — 0 errors, 20 warnings; the only one in a changed file is `router.tsx:56/62`
  `react-refresh/only-export-components` on the existing `StoryRedirect`/`WikiRedirect` (pre-existing).
- [OK] `npm run typecheck` — exit 0.
- [OK] `npm test` — 94 files, 1211 passed.
- [OK] stale bundle — `npx vite build --outDir /tmp/56-07-static` then `diff -r /tmp/56-07-static web/static` →
  identical; `git status` clean.
- [N/A] backend `pytest` / `ruff`, `genesis-workflows` validate/pytest, `playwright-appian` gates — no Python,
  workflow or apwt file changed.

## Findings

### Blockers
None.

### Majors
None.

### Minors
- m1 **Extra Tab stop between the two tab rows** (`AppSectionNav.tsx:72`) — What: the outer group `TabsContent` is a
  Radix tabpanel with `tabIndex=0`, and the sub-tab row sits inside it. Problem: from a focused group tab, Tab lands on
  the whole panel first and only the second Tab reaches the sub-tabs; the keyboard test encodes it
  (`appSections.test.tsx`: `await user.tab(); // the group's panel`). The APG tabs pattern keeps a panel out of the tab
  order when its first content is focusable, as it is here. Fix: `tabIndex={-1}` on the outer `TabsContent` when the
  group has a sub-row (the inner section panel stays focusable), and drop the first `user.tab()` in the test.
  If skipped: every keyboard user pays one extra keypress per group, and screen readers announce an unlabelled-looking
  panel before the sub-tabs.

### Nits
- n1 **The badge row depends on two other components' internals** (`ApplicationDetail.tsx:70`) —
  `[&>span:not(.rounded-full)]:contents` assumes `RegressionBadge` wraps in a `span` and `Badge` carries
  `rounded-full` (`badge.tsx:25`). A change to either silently changes the header layout; only the probe would notice.
  Acceptable since the spec keeps `RegressionBadge` unchanged; worth a one-line comment in `RegressionBadge.tsx` or a
  `className` prop when that file is next touched.
- n2 **The UUID is no longer visible or copyable** (`ApplicationDetail.tsx:64`) — it now lives only in the `<h1>`
  `title`, which keyboard and touch users cannot reach. This matches the drawing (`app-page.tsx:37`, the `sm` header has
  no mono UUID line) and the stated decision; flag it for the user at 56-09.
- n3 **Session memory is per group, not per application** (`appSections.ts:82`, one key for all apps) — opening app B's
  Build opens the section last used in app A's Build. The spec says "in this session" without "per app", so this is
  within spec; mention it in As built.

### The author's decisions
- Radix Tabs styled as segments instead of the drawing's `SegmentedControl`: correct — §2 asks for Radix Tabs with roving
  focus, and `SegmentedControl` is a filter control, not a tablist with panels.
- Badges under the name: supported by the probe (negative control failed with title spill and a 0 px name) and by the
  drawing, which stacks them too.
- Icons in sub-tabs, count hidden for a one-section group, UUID in the title: fine (see n2).
- Understand opens on Business Map with no memory: a small departure from §2's "its first section", but it follows D19
  ("Business Map stays the default") and keeps a click on Understand consistent with landing on the page. Record it in
  As built as a decision.

## Not checked
- The live look and behaviour on a real instance with real data (56-09 owns live acceptance).
- I read the probe's checks and two screenshots (`app-page-1280-light.jpg`, `app-page-15-1280-dark.jpg`), not all 24;
  `result.json` has 24 entries as claimed, I did not re-run the probe.
- The sub-spec's **As built** section is still the placeholder; the dev writes it after this review.

## Verdict: SHIP

No blockers or majors; every gate is green and the bundle is fresh. m1 is a small keyboard fix that can go in now or in
56-09's patch round.
