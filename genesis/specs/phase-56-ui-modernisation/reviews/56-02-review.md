# Review 56-02 — base 14721760 (genesis-review, 2026-11-26)

What this change does: it adds the dev-only lazy route `/dev/phase-56`, a page of 11 mockup sections (Home A/B, the
application card, the nav brand areas, Application page A/B, Memory graph A/B, the Memory list and inspector, the
DatePicker/TimePicker look, the Activity filter), with a theme button and the D15 primary-colour toggle. It also
ships one real shared component, `AppianMark` (a single `currentColor` path traced from the user's PNG), 14 new
icons, and two probe scripts. Reviewed: `19aa9fb1` (source, tests, probes) and `4ee98c6d` (web/static), HEAD =
`4ee98c6d`, tree clean.

## Checklist

ADRs
- [N/A] ADR-003, 007, 008, 011, 013, 019, 021, 029, 031, 032, 033, 034, 043, 045, 046, 047, 060, 061, 062, 063, 065,
  068, 069, 071, 074, 075, 076, 078, 080, 081, 082, 083, 084, 085, 086, 087, 089: the diff is a dev-only mockup page,
  a presentational SVG component, icon re-exports and two local probe scripts. No backend, workflow, run, chat, trust,
  test-execution or schedule code changed (`git diff --stat 14721760..4ee98c6d` lists only `web/src/**`,
  `web/static/**`, `scripts/probes/phase56-*`).
- [OK] ADR-026: no server or bind change. The probe starts Vite on localhost only (`phase56-mockups.mjs`).
- [OK] ADR-027 / ADR-055: built from shared primitives (`Badge`, `Button`, `DataTable*`, `SegmentedControl`, `Tabs`,
  `Popover`, `Tooltip`, `SectionCard`, `Timeline`, `TrendChart`, `EmptyState`, `TimeInput`, `Switch`, `SearchInput`)
  and tokens. A grep for raw palette classes, hex values and `rgb(` in the phase56 files and `appian-mark.tsx` finds
  only comments and the BRANDS labels (`options.ts:20-21`). `text-white` / `ring-white/20` on `grad-brand`
  (`nav.tsx:25`, `app-page.tsx:31`) follow the shipped convention (`ApplicationDetail.tsx:81`, `Sidebar.tsx:72`).
  Graph colours are the `--mem-*` tokens (`memory-graph.tsx:24-27`). No new dependency (no `package.json` change).
- [OK] ADR-028 / L-010: no fetch and no `/api` literal. Stub data only.
- [OK] ADR-049: the nav mock lists `PRIMARY_NAV` + `SETTINGS_NAV` from `shared/layout/nav` (`nav.tsx:7,152-156`),
  so it cannot drift from the real nav.
- [OK] ADR-077: this review used `genesis-ctx check` / `lesson` and no bulk-doc reads.

Lessons
- [OK] L-014: jest-axe per frame plus the whole render (`phase56.test.tsx:27-32`). The open DatePicker popover is checked
  and carries `aria-labelledby` (`:262-265`), and so is the open delete ConfirmDialog (`:228-230`). The matcher setup is
  unchanged.
- [OK] L-015: the route is `lazy()` (`router.tsx:44-46`). The page text "UI modernisation" appears only in
  `Phase56Mockups-DN96zq8t.js`. `brand.css` is in `Phase56Mockups-ObvaI2EA.css` (1 hit) and not in `index-*.css` (0).
- [OK] L-034: the 300-entity case draws low-degree entities as dots below 130 % zoom (`memory-graph.tsx:236-240`).
  Test: "Memory graph A, 300 entities".
- [OK] L-069: no `Button asChild`. The two `PopoverTrigger asChild` wrap plain `<button>`s (`pickers.tsx:134,209`), as
  `shared/ui/popover.tsx:6` prescribes.
- [VIOLATION] L-083: the "real app" card's regression and last activity contradict the dev DB, and the memory fixture
  shapes differ from the store. See M1 and m2. HOME_METRICS, HOME_TREND, the AS GSS KB fields, the 5 features / 11
  stories, `MergeAssist Dev`, the Activity stage names (`STAGE_DEFS`), the run id shape (`r-<12 hex>`) and today's
  `window.confirm` texts all match the source (checked against `GET /api/applications`, `GET /api/home`, genesis.db,
  environments.json and `MemoryInspector.tsx:66,70`).
- [OK] L-089: `git show --stat 4ee98c6d -- web/static` gives 73 files. `19aa9fb1` holds no web/static. An out-of-tree
  `npx vite build --outDir /tmp/56-02-static`, compared after the build had exited, gives `diff -r` IDENTICAL with
  `web/static`. `git status --short --untracked-files=all` is empty.
- [OK] L-090: a real-browser probe covers 1280/1440/1920 px × light/dark × both colours, with portals and a Tailwind
  check (`phase56-mockups.mjs:73-75`). The result has 205 entries, and I looked at screenshots myself (see n5).
- [VIOLATION] L-123 (Phase 55 part: "measure text and icon contrast on every tint in both themes"): there are no
  `bg-x/NN` modifiers. `bg-[var(--primary-subtle)]` generates CSS (`index-CXvBE28E.css`). But the probe does not
  measure the `grad-brand` / `grad-brand-soft` tints. See m4.
- [OK] L-129: I ran my own scan of every memory text, summary, relationship fact and entity name in
  `~/.genesis/memory.db` (234 strings, 30-char windows) against the phase56 files, `appian-mark.tsx` and both probes.
  The only hits are the AS GSS app UUID and the name "AS GSS Full Application" (KB values). The screenshots render
  fixture data only.
- [N/A] L-011, 012, 017, 025, 027, 030, 043, 044, 045, 048, 051, 055, 056, 057, 061, 068, 081, 087, 088, 091, 092, 094,
  096, 098, 099, 100, 101, 103, 104, 105, 107, 109, 110, 112, 113, 115, 116, 117, 119, 125, 128, 130, 131: no contract
  types, backend, CI config, release, registry, DB, trust or Playwright-report code changed. The probe loads
  Playwright from the sibling checkout or `$GENESIS_PLAYWRIGHT` and uses no `npx` (L-101).
- [OK] L-111: this is the mockup gate. The user's live review is the acceptance and is still open.

Gates
- [OK] `cd genesis/web && npm run lint`: 0 errors, 20 warnings. None is in a new file. The 2 router.tsx warnings are
  the existing ones, moved down 3 lines.
- [OK] `npm run typecheck`: clean.
- [OK] `npm test`: 88 files, 1069 passed (the author's 1051 + 18 matches).
- [OK] `npm run build` freshness: the out-of-tree build is identical to the committed `web/static`.
- [OK] `ruff check scripts/probes/phase56-appian-trace.py`: all checks passed.
- [N/A] backend pytest/ruff, playwright-appian, genesis-workflows gates: none of those trees changed.

The author's decisions
1. Class on `<html>`: **agree.** `--primary: var(--brand)` and both `--grad-brand*` are declared on `:root` /
   `.theme-dark` (`tokens.css:34,54-55,90,107-108`), so they resolve on `<html>`. A `--brand` set on a wrapper would
   not change them. `html.p56-brand-appian` (0,1,1) beats `:root` (0,1,0), and `.theme-dark` loses to
   `html.p56-brand-appian.theme-dark`. Removal on unmount is tested.
2. `#2322F0`, the dark 50 % mix and the proposed `--primary-subtle`: these are values, not ADR deviations.
   `colours.json` confirms the quoted contrasts (dark Appian 7.01 / 4.97). The tints are unmeasured (m4).
3. Hand-drawn pickers: **agree** (no new dependency, and 56-03 owns react-day-picker).
4. The nav mark on the token gradient, and shape for health state: fine, but the collapsed state is colour-only (m6).
5. "Regression passed" as a proposal, and the future tabs: they are labelled. The card's shape also diverges from
   56-05 (M2).
6. Fixtures: the claims hold field by field except the real app's regression and last activity (M1).
- No ADR deviation found.

## Findings

### Majors

- M1 **The "real app" card shows an invented regression failure and activity as dev-database data**
  (`fixtures.ts:3-5,66-67`, `home.tsx:395`, `phase56.test.tsx:96`).
  - What: the frame says "Real app (dev database), regression failed". The fixture header says the app was "copied
    with a query, checked field by field". The card shows `regression: {failed, TE-000012, 3 of 23}` and
    `last_activity: "GNS_000020 moved to Code Review"`, 95 minutes ago.
  - Problem, from genesis.db (immutable read):
    - `TE-000012` is an **adhoc** execution that **passed** (`{"passed":1,"failed":0,…,"cases":2}`, 2026-11-05).
    - The newest **regression** is `TE-000011`, status `error` ("worker exited abnormally"). Today's `RegressionBadge`
      renders **nothing** for it (`RegressionBadge.tsx:13-14`).
    - `GNS_000020` is in `to-do`, last updated 2026-10-30.
    - So the user reviews the one real app with a red "3 of 23 failed" badge and a story move that never happened,
      labelled as real. The test pins the false value. This is the L-083 Phase 55 case: rows that look real but are
      not.
  - Fix: on `APPS[0]`, set `regression: null` (what today's badge shows) or the real TE-000011 error once m-state
    exists (M2). Set `last_activity` to a real row (the newest story update is `story-2-3` → design-review,
    2026-11-23T19:58Z), or mark the field invented in the frame label and the header. Update the test assertion.
  - If skipped: the user judges the card on a false picture of their own app, and the "checked field by field" claim
    goes into As built untrue.

- M2 **The card's data shape diverges from the 56-05 contract it is meant to preview** (`fixtures.ts:28-40`,
  `home.tsx:39-44,92-96`; 56-05 §4 lines 58-59).
  - What: the mockup draws `regression {state: failed|running|passed, key, failed, total}` and
    `last_activity {at, label}`, and shows "Regression: 3 of 23 failed" and labels such as "Spec locked: Case
    escalation".
  - Problem: 56-05 §4 specifies `regression: {status, at} | null` and `last_activity_at: str | null`. There are no
    failed/total counts, no key and no activity label. 56-05 may be built during this review (F5). If the user
    approves the card as drawn, 56-06 cannot build it from what 56-05 returns.
  - The proposal also has no state for the regression outcomes the real DB holds: `error` (TE-000008, 9, 11) and
    `blocked` (TE-000005).
  - Fix (either):
    - (a) Draw what 56-05 gives: a status badge, and "Last activity · <time>" without a label.
    - (b) Add to the section note: "the counts and the activity label need 56-05 §4 to return `{status, key, totals}`
      and `{at, label}`; the spec agent folds it in if approved." Add an `error`/`blocked` state to
      `RegressionSignal` with one card showing it.
  - If skipped: an approved mockup and a built API that do not match, found only in 56-06.

### Minors

- m1 **The Memory inspector is drawn read-only and drops what 56-08 §3 keeps** (`memory-list.tsx:149-185`).
  - Today's inspector edits text, summary, importance, type and tags. It also has Pin, Protect, Verify, Invalidate,
    Forget (soft) and Delete (hard) (`MemoryInspector.tsx:26-98`, and the buttons at `:80-143`). 56-08 §3 says it
    "keeps editing text, summary, importance, type and tags".
  - The mock shows only Pin, Make shared/personal… and Delete…, with no fields, and the section note does not say
    that anything is omitted. An approval could read as dropping them.
  - Fix: one sentence in the section note ("editing fields, Protect, Verify, Invalidate and Forget are unchanged and
    not drawn"), or draw them.
- m2 **The memory fixture shapes differ from the store** (`fixtures.ts:179-201,234-251`).
  - In `memory.db`, all 62 entities are `shared`: the consolidation prompt extracts entities only "For SHARED
    memories" (`memory-consolidation/graph.py:440`).
  - Every relationship has a `fact` (34/34), and every memory has a `summary` (69/69).
  - Application refs are the app UUID (`_a-0000e5bc-…`).
  - `rel_type` casing is mixed (`MAY_USE`, `PART_OF` beside `part_of`).
  - The fixture instead has 3 personal entities, every `fact: null`, every `summary: null`, and refs such as
    `application:case-management` (shown in the selection panel, `memory-graph.tsx:254`).
  - Fix: make the entities shared, give relationships and memories an invented fact and summary, and use UUID-shaped
    refs for applications.
- m3 **Application page mocks open on Overview, but the default is Business Map.** See `app-page.tsx:68`
  (`initial = "overview"`), today's `resolveTab` (`ApplicationDetail.tsx:40-42`) and 56-07 line 24 ("The default
  section stays `business-map` unless the 56-02 verdict changes it"). Fix: `initial="business-map"`, or state in the
  note that the default is a choice for the user.
- m4 **Contrast is not measured on the brand tints** (`phase56-mockups.mjs:111-130,201-209`, `brand.css:10-12`).
  - The probe measures primary on bg / surface-1 / surface-2 / primary-subtle, and primary-fg on primary.
  - It does not measure `text-primary` on `grad-brand-soft` (hero, KPI chips, app tiles). `brand.css` quotes 3.74 and
    4.59 for it, but those numbers are in no evidence file.
  - It does not measure the white glyph on `grad-brand` (the nav Genesis mark, the app tiles). In dark mode the
    gradient's middle stop is the primary itself. My calculation for white on `#9190f8` gives about 2.8:1 (indigo
    dark about 2.9:1, a pre-existing gap), which is below the 3:1 non-text minimum.
  - D15 asks 56-C to check AA "in both themes", and L-123 says every tint.
  - Fix: add `primary_on_grad_brand_soft` (composited over surface-1) and `white_on_grad_brand_mid` to `colours.json`,
    and record the results for the user's D15 choice.
- m5 **The date range sits above the KPI tiles, which never change** (`home.tsx:189-192,317-319`).
  - `GET /home` returns all-time metrics and a fixed 14-day trend (`api/home.py:85-89`), so "30 Days" and "All" show
    the same 14 buckets, and the four KPIs ignore the range.
  - Today's Overview behaves the same, but placing the range at the top of the "At a glance" rail implies
    range-scoped KPIs.
  - Fix: a line in the note ("the range filters the sparkline and chart only; the KPIs are all-time"), so 56-06
    does not assume an API change.
- m6 **The collapsed nav tells dev-environment health by colour alone** (`nav.tsx:42-45`). The expanded state uses
  shape (dot, triangle, plus) as the decision note claims. The collapsed corner dot is only `bg-success`,
  `bg-danger` or `bg-fg-subtle` (the aria-label covers screen readers, not sighted users). Fix: draw the triangle or
  plus glyph in the collapsed badge too, or note it for 56-06.

### Nits

- n1 The Schedules frame labels the first option "Hourly". The real one is "Every N hours" (`wizard-model.ts:15`).
  The end date is drawn under the one-time row, but it lives in the policy step (`ScheduleWizardPage.tsx:529-532`).
- n2 The dark-Appian contrasts in `brand.css:11-12` (6.99 / 4.96) differ slightly from `colours.json` (7.01 / 4.97).
  Quote one source.
- n3 The Calendar and Pickers tests compute "today" separately from the render, so a run that crosses midnight can
  fail. Harmless, but `vi.setSystemTime` would pin it.
- n4 The 23 MB of evidence is untracked. Decide what goes into project-tracker (the screenshots are clean by the L-129
  scan above).
- n5 At 1440 px in Home A, 9 of 10 card names truncate ("AS GSS Full Ap…", "Case Manage…",
  `home-a-1440-dark-appian.jpg`). The probe passes this because `truncate` hides it. It is a design point for the
  user, not a defect.

## Not checked

- The live look in the browser. That is the user's gate. I reviewed one screenshot (Home A, 1440, dark, Appian) and
  the AppianMark comparison image, which matches the PNG outline.
- I did not re-run `phase56-mockups.mjs` or `phase56-appian-trace.py` (the IoU of 0.99173 and the byte-for-byte
  re-trace are the author's figures). The PNG is outside the repo.
- Whether "5 open features" holds under 56-05's definition ("features whose stages are not all completed"). I
  confirmed only that the app has 5 features. "11 stories in progress" matches design + design-review + code-review.
  56-05's on-board rule would count 10 or 12, depending on whether To Do counts.
- F9 (the ADR drafts): that is the user's to confirm at this review.

## Verdict: NEEDS_CHANGES

Fix M1: the real app's regression and activity values, and the test assertion that pins them. Fix M2: say how the
card maps to 56-05 §4, or draw what 56-05 returns, and add the error/blocked regression state. Both are small fixture
and label edits, and no gate is red. m1–m6 should be fixed or noted in the section text before the user reviews, so the
approval does not bind 56-05/56-06/56-07/56-08 to things they do not plan.

---

## Re-run 1 — 4ee98c6d..d31bd505 (genesis-review, 2026-11-26)

Reviewed: `62d29429` (source, tests, probe; no web/static, `git show --stat 62d29429 -- web/static` is empty) and
`d31bd505` (web/static, 70 files). HEAD = `d31bd505`, `git status --short --untracked-files=all` is empty.
`genesis-ctx check --since 4ee98c6d` maps the same areas as round 1 (browser-testing via the probe, plus the always-on
release-ci and security), so the round-1 checklist answers stand. The lines this round touches:

- [OK] L-083 (was VIOLATION): see M1 and m2 below. Both values checked against genesis.db and memory.db shapes.
- [OK] L-123 (was VIOLATION): the tints are now measured (m4). One unmeasured stop is noted in brand.css (n6).
- [OK] L-129: the new relationship facts and memory summaries are built from the fixture's own invented entity names
  and texts (`fixtures.ts:230`, `:289`). No store text enters.
- [OK] L-089: `62d29429` holds no web/static; `d31bd505` holds 70 files. The out-of-tree
  `npx --no-install vite build --outDir /tmp/56-02-r1-static --emptyOutDir`, then (separate call)
  `diff -r /tmp/56-02-r1-static web/static`: no output (identical). The bundle holds `Phase56Mockups-CyUU7ZBx.js`.
- [OK] ADR-027 / ADR-055: the new glyph colour is `text-primary-fg` (a token); the collapsed badge uses
  `bg-surface-1`, `border-border`, `text-danger`, `text-fg-muted` (`nav.tsx:43-54`). No raw palette class.
- [OK] L-101: I ran vite as `npx --no-install`.

Gates (run by me at `d31bd505`)
- [OK] `npm run lint`: 0 errors, 20 warnings (the baseline).
- [OK] `npm run typecheck`: clean.
- [OK] `npm test`: 88 files, 1070 passed (round 1: 1069, +1 the memory-shapes test).
- [OK] bundle freshness: identical (above).
- [N/A] backend, playwright-appian, genesis-workflows gates: those trees did not change.

### Round-1 findings

- M1 **Fixed.** `APPS[0]` now has `regression: {status: "error", at: "2026-11-05T05:27:11.298393+00:00"}` and
  `last_activity_at: "2026-11-23T19:58:54.633620+00:00"` (`fixtures.ts:69-70`). genesis.db (immutable read):
  `TE-000011 | regression | error | 2026-11-05T05:27:11.298393+00:00`, app `_a-0000e5bc-…_930416`. The newest
  `kb_stories.updated_at` is row 82, `story-2-3`, `design-review`, `2026-11-23T19:58:54.633620+00:00`. The newer
  `TE-000012` is adhoc, so it is correctly skipped. The frame is now "Real app (dev database): its newest regression
  errored" (`home.tsx:402`), and the test pins the real value and the "Regression error" text
  (`phase56.test.tsx:96-98`). In the screenshot `app-card-1440-dark-appian.jpg`, the card shows "Regression error"
  and "Last activity 3 days ago".
- M2 **Fixed.** `RegressionSignal` is `{status: passed|failed|error|blocked|running; at} | null` and
  `last_activity_at: string | null` (`fixtures.ts:34-42`), which matches 56-05 §4. The badge draws only the status,
  with the time in the tooltip (`home.tsx:38-52`). The activity line is "Last activity <time>" with no label
  (`:113`). The list view is the same (`:161`). A "Regression blocked" frame (Grants Portal) is added (`:403`). The
  test checks that every `APPS` item has exactly the TrackedApplication keys plus the four 56-05 fields
  (`phase56.test.tsx:101-106`). The section note says the card draws only what 56-05 §4 returns. The `Hello`
  attention count now also counts `error` (`home.tsx:281`), which is consistent with the badge's danger tone.
- m1 **Fixed** (by a note): the Memory list note lists the undrawn editing fields and Protect, Verify, Invalidate and
  Forget (`Phase56Mockups.tsx:101`).
- m2 **Fixed.** All entities are shared and the owner is null (`fixtures.ts:195-229`). Every edge has a fact; every
  memory has a summary. The five application entities resolve to the APPS UUIDs through `entityRef`, because all five
  names are in `APPS`. `PART_OF` and `MAY_USE` are present beside `part_of`. The test "Memory fixtures carry the
  store's shapes" pins the scope, fact, UUID ref, `PART_OF` and summary. It does not assert `MAY_USE`, which is
  harmless.
- m3 **Fixed.** `AppPageA` defaults to `business-map` (`app-page.tsx:67`), and `AppPageB` opens Understand on
  `business-map` (`:115-116`). Both are asserted (`phase56.test.tsx:144`, `:162`), and the note says so.
- m4 **Fixed.** The probe adds `primary_on_grad_brand_soft` (the start stop composited over surface-1),
  `white_on_grad_brand_mid/start` and `primary_fg_on_grad_brand_start` (`phase56-mockups.mjs:122-127,215-220`). The
  formulas match tokens.css (light 14 % soft and 72 % #000 start; dark 22 % and 78 %; `tokens.css:53-54,117-118`).
  `colours.json` at d31bd505 agrees with every figure in the brief and in `brand.css:9-16`. The mockup's grad-brand
  glyphs moved to `text-primary-fg` (`nav.tsx:25`, `app-page.tsx:31`). In dark mode that is the dark fg, which reads
  4.29–4.46 on the start stop and 6.69/7.01 at the middle, against white's 2.77/2.90. The dark indigo text-primary on
  grad-brand-soft is 4.45:1, under 4.5. It is recorded as today's gap for the user's D15 choice, which is what m4
  asked for.
- m5 **Fixed** (by a note): the Home A note says the range filters only the sparkline and the chart, and that the
  KPIs are all-time over a 14-day trend.
- m6 **Fixed.** When collapsed, unreachable shows a `TriangleAlert` and "no dev env" shows a `Plus` in a bordered
  badge. Reachable stays a green dot, which is the baseline state (`nav.tsx:43-54`). The test asserts that the
  unreachable badge holds an svg (`phase56.test.tsx:129-131`).
- n1 **Fixed.** "Every N hours" matches `FREQ_FORMS` (`wizard-model.ts:15`). The frame label names the Policy step's
  Advanced section for the end date.
- n2 **Fixed.** brand.css quotes colours.json (7.01 / 4.97 etc.).
- n3 **Not done.** It is accepted as a known limit (it can fail only on a run that crosses midnight).
- n4 **Deferred to the As built commit**, as in 55-02. The folder has 214 files, and probe.log ends
  "205 entries; all clean". I did not re-run the probe.
- n5 **Fixed.** Names use `line-clamp-2` (`home.tsx:88`).

### New findings

- n6 (nit) **The light-mode end stop of grad-brand is unmeasured, and for indigo it is below 3:1 for a white glyph.**
  - In light mode `--primary-fg` is white. The end stop is `color-mix(primary 58 %, #fff)`. For indigo that is about
    rgb(153 148 240), and my calculation gives white on it about 2.7:1. For Appian (about rgb(127 127 246)) it is
    about 3.3:1.
  - At 135° the corner of a centred glyph that sits at 70–85 % of the gradient falls between the primary (6.29) and
    that stop. Only the glyph's bottom-right tip goes under 3:1.
  - This is today's shipped look (`Sidebar.tsx:72`, `ApplicationDetail.tsx:81` use white on grad-brand), and
    brand.css states that the end stop was not measured.
  - Fix (optional): add `primary_fg_on_grad_brand_end` to the probe, so the D15 record covers the whole gradient.

## Not checked (re-run 1)

- I did not re-run `phase56-mockups.mjs`. I used the committed `colours.json` and `probe.log` and looked at one
  screenshot (`app-card-1440-dark-appian.jpg`, which matches the code).
- The live look in the browser is still the user's mockup gate (L-111), along with F9 (the ADR drafts).

## Verdict (re-run 1): SHIP

M1 and M2 are fixed, and tests pin both: the real app's regression value, and the 56-05 §4 key set on every card. All
six minors are fixed or covered by a note. The nits are fixed except n3 (accepted), n4 (it goes in the As built
commit) and the new optional n6. Lint, typecheck, tests (1070) and bundle freshness are green at `d31bd505`. The
user's live review of `/dev/phase-56` is still open.
