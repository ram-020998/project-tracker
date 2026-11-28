# Review 56-06 — base 3280a6da (genesis-review, 2026-11-28)

What this change does: §0 makes `GET /skills/{id}` return the list item's protection fields (`system`, `required_by`,
`protected_reason`, `unknown_workflows`) from the same `system_skill_requirements()` reader, and makes
`check_declared_skills` require a sorted `skills` list. The web part replaces Home with direction A: a hero strip, a
3-per-row card grid or a list (kept in localStorage), and an "At a glance" rail driven by `GET /home?days=`. It also
adds the navigation brand areas (the G mark, the dev-environment line from `GET /system/shell-status`, the Appian mark
panel footer), persists the collapse state, and adds the `--primary-subtle` token in place of every `bg-primary/NN`.
Commits reviewed: 3751fca7, 52e8826f, c6ba60e6 (all resolve; the tree was clean at review time).

## Gates (re-run by the reviewer)

| Gate | Result |
|---|---|
| `cd genesis && .venv/bin/python -m pytest -q -p no:warnings` | **2460 passed, 3 skipped** (920 s) |
| `cd genesis && .venv/bin/ruff check genesis` | All checks passed |
| `cd genesis/web && npm run lint` | 0 errors, 20 warnings (baseline) |
| `npm run typecheck` | clean |
| `npx vitest run` | **93 files, 1159 passed** |
| stale bundle: `npx vite build --outDir /tmp/56-06-static-r1` then `diff -r … web/static` | **IDENTICAL** |
| `git show --stat c6ba60e6` | 71 files, all `web/static`; 52e8826f touches no `web/static` (L-089) |
| `cd genesis-workflows` (at `b4990ba`, clean) `../genesis/.venv/bin/python ci/validate_library.py` | LIBRARY VALIDATION PASSED (19); skills check passes its fixture and fails 7 bad declarations |
| built CSS | `.bg-primary-subtle{background-color:var(--primary-subtle)}` and `ring-white\/20` are both emitted |
| playwright-appian gates, kiro-agent-sdk pytest, genesis-workflows `pytest workflows` | N/A: neither repo nor SDK changed (`genesis-ctx check` maps the probe script to browser-testing by glob only) |

Real-browser evidence (`evidence/56-06/result.json`, 32 entries): `issues: []` everywhere. Hero 188 px with the mark
inside it. 3 cards in the first row (213 px wide at 1280). The list's bottom is at 987 px in a 1080 px window. Footer
fg-muted contrast is 6.87 light / 6.08 dark, the same as the 56-02 values. Lowest hero text contrast is 4.69 dark. The
G glyph is 6.69 at the dark gradient's middle and 4.29 at its start. The active row reads `/ 0.1` light and `/ 0.18`
dark, where the `before/` shot had `rgba(0,0,0,0)`. I compared `home-1440-light.jpg` with the 56-02 shot
`home-a-1440-light-indigo.jpg`. Every part of the drawing is there: the hero, the cards, the rail, the mark-panel
footer and the nav top.

## Checklist

### ADRs that apply to this diff
- [OK] ADR-027 — the existing stack and tokens. The new tint is a token (`tokens.css:36,105`, `tailwind.config.ts:24`). Components reuse `Badge`, `DataTable`, `SegmentedControl`, `Tooltip`, `EmptyState` and the shared `formatDuration`/`formatCredits`. One raw palette colour is left: `ring-white/20` in `logo.tsx:69` (n3).
- [OK] ADR-028 / L-010 — `homeApi.get(days)` builds `/home?days=` in `lib/api/home.ts`, and `systemApi.shellStatus()` is used through hooks. No component calls fetch or hard-codes `/api`.
- [OK] ADR-032 / L-016 — credits keep their provenance: `AtAGlance.tsx:30-31` shows metered, "metered · partial" with `*`, or "unavailable" with "n/a". Tests: "credits carry their provenance…" and "unavailable credits read n/a, never a number (ADR-032)".
- [OK] ADR-049 — the nav is unchanged (PRIMARY_NAV untouched) and Home stays the applications landing. `OverviewPage` is deleted, and no route or import referenced it (grep finds no `overview/OverviewPage` or `/overview`; tsc is clean).
- [OK] ADR-055 — the existing tokens and Tailwind primitives are evolved; no new dependency.
- [OK] ADR-026 / ADR-003 — no new network surface. `shell-status` already existed (56-05).
- [OK] ADR-012 — the skills route still reads only `loader.installed()` metadata (`api/skills.py:62-64`); it never imports `graph.py`.
- [OK] ADR-034 — skills stay filesystem-provisioned. The detail route only adds read-only fields.
- [OK] ADR-019 / ADR-080 — the stricter lint is in genesis, and the pinned library passes it (gate above). No version or pin change.
- [OK] ADR-011 / ADR-014 — the lint now does more checking, not less (`lint/contract.py:118-119`).
- [N/A] ADR-001, 002, 004, 005, 006, 007, 008, 009, 010, 013, 015, 017, 018, 020, 021, 022, 023, 024, 025, 029, 030, 031, 033, 035, 036, 037, 038, 039, 040, 041, 042, 043, 044, 045, 046, 047, 048, 050, 051, 053, 056, 057, 058, 059, 060, 061, 062, 063, 064, 065, 066, 067, 068, 069, 070, 071, 072, 073, 074, 075, 076, 077, 078, 079, 081, 082, 083, 084, 085, 086, 087, 088, 089, 090 — these were pulled in by area globs only. The diff in those areas is one class swap per file (`bg-primary/NN` → `bg-primary-subtle`, `text-white` → `text-primary-fg` on `grad-brand`, `bg-primary/60` → `bg-primary opacity-60`) in ChatPage, Composer, StageBuilderPage, NodeIterationsDialog, NodeListView, ResourceManager, TestCasePage, TestImpactTab, BoardColumn, business-map/nodes and CommandPalette. None of them touches control flow, data, trust, runs or stages.

### Lessons
- [OK] L-011 — `skill-detail.json` is recorded from the real backend response (`record("skill-detail", gam, …)` in `test_skill_protection.py`). It is checked by `Exact<SkillDetail["manifest"]>` in `phase56-contract.test.ts` and compared with the list fixture's `gam` item. Home tests use the recorded `applications.json` and `home-7.json`.
- [OK] L-039 / L-109 — the single get and the list share one reader. `test_the_single_get_carries_the_list_items_protection_fields` compares all four keys plus `source` for a declared skill, a free library skill, an authored skill and the unknown-workflow case. The sort rule's home is now `check_declared_skills`, but the library keeps a copy that can no longer run (m3).
- [OK] L-088 — positive and negative cases in `test_declared_skills_lint_requires_a_sorted_list_without_duplicates` (sorted, single, empty / unsorted, duplicated). The violation text is asserted.
- [OK] L-014 — jest-axe runs in every new test (home ×6, shell ×9) with the existing setup. No new `.d.ts`.
- [OK] L-015 — the `TrendChart` (Recharts) import is gone from Home. `TrendChart` stays in `shared/ui` (KitchenSink uses it). The test asserts no `.recharts-wrapper` on Home.
- [OK] L-069 — no `<Button asChild>` in the diff.
- [OK] L-089 — the bundle is a separate commit, and a fresh build is identical (gate above).
- [OK] L-090 — the real-browser probe measures rows, widths, list bottom and contrast at 1280/1440/1920. The class tests only pin the result.
- [OK] L-094 — grep for `(bg)-primary/\d+` outside `dev/mockups` finds 0 hits. Every `grad-brand` glyph site uses `text-primary-fg` (ChatPage:18, ApplicationDetail:81, logo:69). The other opacity-modifier classes are listed in m2.
- [OK, partly] L-123 — every `bg-primary/NN` is replaced, and the probe proves the token renders on Home and in the nav. The spec's "probe each page with those components before and after" was done for Home only (m1).
- [OK] L-083 — the probe answers `/api` from the recorded fixtures (`phase56-home-nav.mjs:5-6,83`).
- [OK] L-101 — the probe is a node script run from the repo, with no bare `npx <bin>`.
- [OK] L-030 / L-056 / L-112 — `web/**` changed, so the frontend CI job runs. The release is not in scope. Every changed file is in the three commits (clean tree).
- [OK] L-129 — the fixtures and the probe hold only synthetic names and emails (`dev@example.com`).
- [N/A] L-001–L-009, L-012, L-013, L-017–L-029, L-031, L-033, L-034, L-041–L-049, L-051, L-053–L-055, L-057–L-068, L-070–L-076, L-081, L-082, L-084–L-087, L-091–L-093, L-095–L-100, L-103–L-108, L-110, L-111, L-113–L-122, L-125, L-128, L-130, L-131 — no code in their areas changed beyond the one-class swaps above. Nothing touches ACP, the DB, runs or workers, SSE, the Hub, releases or memory. (L-111: this phase's live acceptance stays the user's, under "Not checked".)

### The author's choices
1. Hero mark at dark 0.12 instead of 0.16, attention count in `text-fg` with a danger triangle — **OK.** The spec says "text never sits on the mark at under AA". The 16 % value measured 4.4:1, and 0.12 measures 4.69. The triangle is an icon, which needs 3:1, and it measures 3.85:1. The count is no longer told by colour alone.
2. AutoRefreshChip at the rail's foot — **OK.** The chip stays, as the spec asks, and the heading no longer wraps.
3. KPI labels from `window.days`, and "Today" → "in the last 24 hours" — **OK.** The words match what `_bucket_starts` counts (`home.py:62-65`, the 24 hourly buckets). Reading the label from the server keeps it true while `keepPreviousData` shows the old range. One decimal for the rate and the shared `formatDuration` follow the drawing.
4. `bg-primary/60` → `bg-primary opacity-60`; `bg-primary/5` → `bg-primary-subtle` — **OK.** These are fills with no children, so `opacity` is equivalent. Both old classes rendered nothing, so these fills now show for the first time (see m1).
5. Update pill focuses the banner's button; "Sign in" goes to `/settings/general`; the collapsed button expands the nav — **OK,** with one edge case in n2.
6. Protection fields merged into `manifest` — **OK.** `source` already lives there, per the 56-04 review n1.
7. `useShellStatus` staleTime 60 s with no `refetchInterval` — **OK.** It matches the spec's "no new polling". It refetches on window focus once stale, the TanStack default.

## Findings

### Blockers
None.

### Majors
None.

### Minors
- m1 **The other pages with a replaced class were not probed before and after** (spec §4, L-123). What: `evidence/56-06/before/` holds only `before-home-1440-*`. Problem: the swap changes what other pages show. `ApplicationDetail.tsx` (the sync progress fill) and `Composer.tsx` (the context bar) used `bg-primary/60`, which generated no CSS, so those fills were invisible at the base and now render. The `Badge tone="primary"` tint (shared, many pages), the `BoardColumn` drop target and the `StageBuilder` drag state also change, and none was measured. Fix: add the probe's before/after shots of Application detail (Overview with a running sync), the Chat composer, a Workbench column while dragging, and one more Badge-primary page (Settings → MCP custom tier) to `evidence/56-06`. Measure `text-primary` on `bg-primary-subtle` there, as was done for the footer (4.79 dark). If skipped: a page outside Home gets a tint nobody has looked at, the exact case L-123 is about.
- m2 **As built is still empty, and §4 requires three lists in it.** Fix: in As built, list (a) the `bg-primary/NN` sites replaced (the 14 in the diff); (b) the remaining dark `text-primary` body text on `grad-brand-soft`, for example `chat/SessionList.tsx:49` (`grad-brand-soft font-medium text-primary`, about 4.45:1 dark); (c) for the backlog, the other opacity modifiers on `var()` tokens that generate no CSS, the same L-123 class: `border-/ring-primary/NN` (e.g. `ring-primary/40` in BoardColumn, TestImpactTab; `border-primary/50|60` in nodes.tsx, StageBuilderPage), `bg-danger/5` (StoryCard:35, LifecycleActions:25, TopupPanel:32, LibraryItemPage:462), `bg-warning/10` (VerificationDialog:48, BusinessMap:122, nodes.tsx:11) and the `bg-surface-N/NN` glass bars (TopBar:26, RunDetailPage:190, …). If skipped: the follow-up loses its list, and §4's last bullet is unmet.
- m3 **genesis-workflows keeps a copy of the sort rule that can no longer run** (`genesis-workflows/ci/validate_library.py:103-105`). What: `_skills_violations` appends its own "must be sorted" message only when `check_declared_skills` returned nothing. Problem: genesis now reports an unsorted list itself, so this branch can never fire, and the rule has two homes (L-109). Fix (genesis-workflows, next library change): delete those two lines and update the docstring at :100-102. The "an unsorted list" bad case then still fails through genesis. If skipped: dead code that can drift from the real rule.

### Nits
- n1 **Sparkline divides by zero on an empty trend** (`AtAGlance.tsx:55-58`). With `trend = []`, `data = [0]`, `data.length - 1 = 0` and every x is `NaN`. The API never sends `[]` when `days` is given (`_bucket_starts` always returns at least 1 bucket), so the input is client-only. Fix: `const data = pts.length > 1 ? pts : [0, pts[0] ?? 0];`.
- n2 **The Update pill does nothing when the banner isn't rendered** (`NavBrand.tsx:96-100`). `shell-status` reads `updater.check(fetch=False)` and the banner reads `/system/update` on its own query, so the pill can show while the banner is still loading or after its query failed. `focusUpdateBanner` then returns without any feedback. Fix: hide the pill unless `document.getElementById(UPDATE_BANNER_ID)` exists, or fall back to a toast with the version.
- n3 **`ring-white/20` is a raw palette colour** (`logo.tsx:69`, ADR-027 prefers tokens). It renders, because white is hex. Fix: drop it, or use a token border.
- n4 **The card's focus ring shows on mouse clicks** (`AppCard.tsx:86`, `focus-within:ring-2`). Clicking the copy button leaves the whole card ringed. Fix: `has-[:focus-visible]:ring-2` (Tailwind 3.4 supports `has-*`).

## Not checked
- The live look on the fleet against a real `/home?days=` and `shell-status` with a real dev environment and Kiro login. The probe served recorded fixtures through `page.route`. That is the user's Phase 56 live acceptance (L-111).
- Pages outside Home and the nav after the tint swap (m1).
- Screen-reader output for the collapsed footer button and the dev-environment line. jest-axe passes and the names are asserted, but no real AT was run.

## Verdict: SHIP

No blockers and no majors, and every gate I re-ran is green. Before the sub-spec closes, the dev must do m1 (the extra before/after probe shots) and m2 (fill As built with the §4 lists). m3 goes to genesis-workflows' next change. The nits are optional.
