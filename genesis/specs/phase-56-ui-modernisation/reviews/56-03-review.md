# Review 56-03 — base 00147344 (genesis-review, 2026-11-28)

Commits reviewed: `f447c21c` (source, 65 files, no `web/static`) and `3999e0d0` (`web/static`, 72 files), genesis
`master`, local only. HEAD = `3999e0d0`, tree clean.

What this change does: it adds the Genesis `DatePicker` (react-day-picker 10.0.2 in the Radix Popover) and
`TimePicker` (the existing typed `TimeInput` plus an hour/minute popover), extends `Select` (both aria-label spellings,
`id`, `name`, `disabled`, per-option `disabled`, a `searchable` variant) and replaces every native `<select>`, browser
date input and `TimeInput` use with them. It moves `ConfirmDialog` to `shared/ui` (also absorbing the testing feature's
copy), replaces the two `window.confirm` calls in the Memory inspector, makes `SegmentedControl` the one filter style
(one line in its own sideways scroller; `CategoryChips` deleted), and adds ESLint guards with a must-fail / must-pass
fixture test.

## Gates (run by the reviewer at HEAD, from `web/`)

- `npm run lint`: **0 errors, 20 warnings** (the stated baseline).
- `npm run typecheck`: clean.
- `npx vitest run`: **92 files, 1116 tests passed** (`/tmp/56-03-vitest.log`).
- Stale bundle: `npx vite build --outDir /tmp/56-03-static`, then `diff -rq /tmp/56-03-static web/static`: **identical**.
  `git show --stat f447c21c -- web/static` is empty; `git show --stat 3999e0d0 -- web/static`: 72 files;
  `git status --short --untracked-files=all` empty.
- `npm ls date-fns @date-fns/tz react-day-picker`: one `date-fns@4.1.0` (deduped), `@date-fns/tz@1.5.0`,
  `react-day-picker@10.0.2`.

## Checklist

`genesis-ctx check --since 00147344 --repo genesis` mapped 137 files to 11 areas and listed 86 ADRs and 105 lessons. This
change is web-only (no backend, API, DB, workflow, engine or CI file changed), so most rules cannot apply. The ones that
can are answered one by one; the rest are grouped with the reason.

### ADRs

- [OK] ADR-027 — established stack, existing primitives, tokens. The only new dependency is `react-day-picker` 10.0.2,
  exact (`web/package.json:46`), the one F1 approved; `date-fns` was already there. The new controls compose the
  existing `Popover`, `Button`, `Dialog` and `icons` re-exports (`date-picker.tsx:5-6`, `time-picker.tsx:3-5`,
  `select.tsx:4-5`); react-day-picker's own CSS is not imported, every class is a token class. A grep of the added lines
  for raw palette colours (`red|blue|gray|slate|green|zinc|neutral-NNN`) and hex values finds none.
- [OK] ADR-055 — tokens + Tailwind + shadcn-style primitives, no `@mui/*` (no new import beyond the pinned picker).
- [OK] ADR-028 — no `fetch(` or `/api` literal added outside tests (grep of the non-test diff: none). Every replaced site
  keeps its existing hook/API call.
- [OK] ADR-053 — the re-scope dialog says where the memory moves and that personal memory is never shared
  (`MemoryInspector.tsx:152-158`); `memory.test.tsx` "re-scope says where the memory moves…" pins the text and that the
  PATCH (`{scope:"shared", confirm_scope_change:true}`) is sent only after the confirm.
- [OK] ADR-025 / ADR-009 — Fork still seeds a new thread: `run-detail-hitl.test.tsx` "ForkDialog — seed node" posts
  `{as_node:"assemble", values:{}}`, the same body as before.
- [OK] ADR-031 / ADR-033 / ADR-045 — the chat model picker only changes look; it posts the same `{model}`
  (`chat.test.tsx` "the model picker is the shared Select…") and gains no new action.
- [OK] ADR-035 — the `file` widget branch in `LaunchFields.tsx` is untouched; only the `select` branch changed.
- [OK] ADR-007 — the Catalog Role control is still a filter (`catalog.test.tsx` "Catalog Role filter").
- [OK] ADR-087 — the schedule wizard posts the same strings (`schedules.test.tsx` "the one-time date and time and the
  end date reach POST /schedules in the same strings": `at:"2099-05-10T07:45"`, `end_at` `2099-05-12T..:..`).
- [OK] ADR-026 — no new network surface.
- [OK] ADR-077 — reviewer used `genesis-ctx` one-call forms; no `--trust-all-tools`.
- [N/A] ADR-001, 002, 004, 005, 010, 011, 012, 013, 018, 019, 020, 021, 022, 023, 024, 029, 030, 034, 036, 037, 038, 039,
  040, 046, 047, 048, 051, 052, 054, 067, 069, 073, 074, 080, 083, 086, 088, 089 — engine, workflow, MCP/CLI registry,
  persistence, distribution and Kiro/ACP rules; no file in those layers changed.
- [N/A] ADR-003, 008, 014, 015, 016, 017, 032, 041, 042, 043, 044, 049, 050, 056, 057, 058, 059, 060, 061, 062, 063, 064,
  065, 066, 068, 070, 071, 072, 075, 076, 078, 079, 081, 082, 084, 085, 090 — product/domain rules of the touched
  features (stages, stories, Hub, testing, run graph); the diff changes only form controls inside those pages and none
  of their data, lifecycle or routes.

### Lessons

- [OK] L-011 — every replaced site has a test that the value reaches its handler or API in the same shape:
  `catalog.test.tsx` "enum inputs and the environment… reach POST /runs as strings" (`{mode:"full", level:"2"}`,
  `environment:"qa"`; the integer enum is sent as the string the native select sent; a required enum with no default
  still blocks the run); `copilot.test.tsx` "an enum input… reaches onLaunch" (`{depth:"deep"}`); `chat.test.tsx`
  (`{model:"m11"}`); `library.test.tsx` Source/Status; `catalog.test.tsx` Role; `run-detail-hitl.test.tsx` fork body;
  `memory.test.tsx` `at` and the cleared `at` (null); `schedules.test.tsx` once/end strings; `features.test.tsx`
  StoryForm epic id stays a number. `enumOptions` (`launch-schema.ts:127-134`) keeps `String()` values and the "—"
  blank for optional inputs, as the native `<option>`s did.
- [OK] L-014 — axe runs on each open popover: DatePicker open (`pickers.test.tsx` first test), TimePicker open (second
  TimePicker test), searchable Select open and plain menu open (`select.test.tsx`), the memory ConfirmDialog. Each
  `PopoverContent` is named (`aria-label`, `date-picker.tsx:206`, `time-picker.tsx:166`, `select.tsx:158`). Focus is
  pinned by userEvent: Esc returns focus to the trigger (DatePicker, TimePicker, searchable Select).
- [OK] L-069 — no `<Button asChild>`. The added `asChild` uses are `PopoverAnchor` on a `div`, `PopoverTrigger` on a
  plain `<button>`, and `DropdownMenu.Trigger`/`PopoverTrigger` on the forwardRef `Trigger` button
  (`select.tsx:40-55`), which renders a single element.
- [OK] L-088 — both corpora exist and are linted with the real config (`src/test/lint-guards.test.ts`): bad fixtures must
  fail line by line, good fixtures must pass, bad fixtures pass in the two exempt folders. Reviewer extra bypass check
  (`npx eslint --stdin`): `const {confirm} = window` and `window["confirm"]` are caught. Three forms are not (m2).
- [OK] L-089 — bundle commit separate from source; `git show --stat` of both commits as above; reviewer's out-of-tree
  build identical to `web/static`; tree clean.
- [OK] L-090 — `scripts/probes/segmented-widths.mjs` result (`evidence/56-03/result.json`): `failures: []`; 19 controls
  × 4 runs (560/1280 × light/dark); `tailwind_ok: true`; the narrow Activity filter: 444 px scroller, 589 px tablist,
  one row, selected "Technical Design" (4th of 6) visible, scrolled to its end with the last segment visible; screenshots
  for both frames, both widths, both themes. `page_hscroll: true` at 560 comes from other mockups and is recorded, not
  failed (agreed: that page is a gallery, not a product page). Reviewer probe (`/tmp/56-03-review/offset.mjs`, Chromium
  147): the `reveal()` maths in `segmented.tsx:33-39` assumes `offsetLeft` ignores the scroller's `scrollLeft`; measured
  376 px before and after `scrollLeft = 150`, and `reveal()` brought segment 5, then 1, then 6 fully into view from a
  scrolled state. I did not re-run the dev's probe.
- [OK] L-094 — reviewer greps of `web/src` outside `shared/ui/**` and `dev/**`: no `<select`; no `type="date|time|
  datetime-local|month|week"` (only three test assertions that such inputs are absent); no `confirm(`/`alert(`/
  `prompt(` browser calls; `CategoryChips` only in comments and a dev-mockup assertion; `TimeInput` only in
  `shared/ui` (its own test now imports `@/shared/ui/time-input`) and the exempt `dev/mockups/phase56/pickers.tsx`; no
  import of `manager/ConfirmDialog` or of `ConfirmDialog` from `LibraryItemPage` remains. Spec §3's named-trigger tests
  for `RunsPage.tsx:89` and `StoriesTab.tsx:155,158` exist (`runs.test.tsx`, `features.test.tsx`, `workbench.test.tsx`).
- [OK] L-123 — grep of the added lines for `(bg|text|border|ring)-<token>/<n>`: none. The two `/80` and `/60` hits in
  `Composer.tsx` (lines 204, 228) are pre-existing and outside the diff. `opacity-40/50` are opacity utilities, not
  colour modifiers.
- [OK] L-015 — react-day-picker is small, not a mermaid-class library; it lands in the main chunk, which grew from
  4,297,219 to 4,384,535 bytes (+87 KB, +2 %). No lazy split needed.
- [OK] L-030 / L-056 / L-057 / L-112 — no release in this sub-spec; the bundle is committed with the web change, so the
  frontend job will run on the tag. Recorded for 56-10.
- [OK] L-110 / L-111 — gates proven by the reviewer's own runs above; live acceptance is deferred to 56-09, as briefed.
- [OK] L-101 — the lockfile adds `registry.npmjs.org` URLs with `integrity` hashes (`package-lock.json:750-754,
  8924-8928`); the base lock already mixed hosts (563 npmjs + 228 Artifactory entries at the base, 565 + 228 now).
- [N/A] L-001, 002, 003, 005, 006, 007, 008, 010, 012, 013, 016, 017, 018, 019, 022, 023, 024, 025, 027,
  028, 029, 031, 034, 039, 040, 041, 042, 043, 044, 045, 046, 047, 048, 049, 051, 053, 054, 055, 058, 059, 060, 061,
  062, 063, 064, 066, 067, 068, 070, 071, 072, 073, 074, 075, 076, 081, 082, 083, 084, 085, 086, 087, 091, 092, 093,
  095, 096, 098, 099, 100, 103, 104, 105, 107, 109, 113, 114, 115, 116, 117, 118, 119, 120, 122, 125, 128, 129, 130,
  131 — backend, engine, ACP, parser, KB, Hub, run-graph, release-tooling and probe-of-engine lessons; no file in those
  layers changed, and no event kind, contract fixture, route, migration or registry value was added.

## Findings

### Blockers
None.

### Majors
None.

### Minors

- m1 **TimePicker's Alt+ArrowDown opens without resetting the "picked both parts" state** (`time-picker.tsx:155`).
  What: the reset `picked.current = {hour:false, minute:false}` runs only in the Popover's `onOpenChange`
  (`:126-129`); the clock button's Alt+ArrowDown handler calls `setOpen(true)` directly, and Radix does not call
  `onOpenChange` for a prop-driven open. Problem: open by click, pick an hour, press Esc (`picked.hour` stays true);
  then press Alt+ArrowDown and pick a minute: the popover closes after that one pick, while every other way of opening
  waits for both parts. No test opens the TimePicker with Alt+ArrowDown (`pickers.test.tsx` tests it only on the
  DatePicker). Fix: give the Popover's handler a name and call it from the key handler (`openChange(true)`), as
  `DatePicker` does with `openCalendar`; add an Alt+ArrowDown case to the TimePicker keyboard test. If skipped: an
  occasional early close; the value sent is still correct.

- m2 **Three written forms slip past the date/time and select guards** (`eslint.config.js:16`). What: the
  date-input selector matches only a `Literal` under the `type` attribute. Problem (reviewer, `npx eslint --stdin
  --stdin-filename src/features/__probe__/x.tsx`): `<input type={`date`} />` (a template literal) and
  `const T = "date"; <input type={T} />` produce no error, nor does `React.createElement("select")`. Fix: add a
  second selector for the template-literal form,
  `JSXOpeningElement[name.name=/^(input|Input)$/] > JSXAttribute[name.name='type'] TemplateLiteral[expressions.length=0] > TemplateElement[value.raw=/^(date|time|datetime-local|month|week)$/]`,
  with a line for it in `date-input.bad.tsx.fixture` and the expected-lines list in `lint-guards.test.ts`. The
  constant-identifier and `createElement` forms need type or data-flow analysis; name them as a known gap in As built
  rather than build more rules. If skipped: the guard misses one plausible spelling.

- m3 **The Composer's "no change on re-picking the same model" guard has no test** (`Composer.tsx:215`). What:
  `onChange={(v) => { if (v !== (model ?? "")) onModelChange?.(v); }}` is new; the native select never fired on a
  re-pick, but the Radix menu's `onSelect` does. Problem: no test picks the current model, so dropping the guard would
  post `POST /chat/sessions/:id/model` with the same model on every re-pick and no test would fail. Fix: in the
  existing `chat.test.tsx` model-picker test, open the picker, pick the current model ("Model 1"), and assert `posted`
  stays `[]` before the "11" pick. If skipped: a silent regression path for a redundant model switch.

- m4 **As built is empty** (`56-03-shared-controls.md` "As built: _(genesis-dev fills in.)_"). The spec asks for the
  list of `TimeInput` sites (§2) and every `CategoryChips` site (§5) there. Fix: write As built with commits, the site
  lists from the brief, the searchable-Select deviation and its reason, the testing `ConfirmDialog` consolidation
  (`danger`→`destructive`, `pending`→`loading`, Cancel ghost→outline, title now `text-base font-semibold`), the
  npmjs-registry install of the lock entries, the guard gaps from m2, and the probe evidence path. If skipped: the
  docs write-back and 56-09 acceptance have no record of the deviation or the site lists.

### Nits
None.

## Specific checks the brief asked for

- **Searchable Select deviation (Popover + listbox instead of DropdownMenu)**: accepted. A `role=menu` may own only menu
  items and groups of them, so a filter box inside it fails axe `aria-required-children`, and the menu's typeahead would
  also take the typed letters. The plain variant keeps the DropdownMenu and its look (`select.tsx:91-121`), and both
  variants share one `Trigger` and the `LIST_SURFACE`/`ITEM` classes, so the look matches. The searchable variant is
  only used by the chat model picker above 10 models. Its keyboard (box focus on open, ArrowDown into the list, Enter
  picks the first match, Esc back to the trigger, filter reset on close) and axe-open are pinned in `select.test.tsx`.
  Record it in As built (m4).
- **Testing ConfirmDialog consolidation**: correct and in the spirit of F2 ("one confirm dialog"). The three uses
  (`LibraryItemPage.tsx:384-401`, `AutomationBadge.tsx:84-92`) map `danger`→`destructive` and `pending`→`loading`
  one to one; open/close/confirm behaviour is the same (`onOpenChange` → `onClose`). The visible changes are the outline
  Cancel and the title style, which now match every other confirm. The testing suite passes.
- **Value contracts at the date sites**: `DatePicker` is ISO-in/ISO-out; callers map null to `""` where the old field
  held `""` (`MemoryWorkspace.tsx:64-65`, `ScheduleWizardPage.tsx:465-466, 532-534`). Only full `YYYY-MM-DD` strings
  that are real dates in range are sent (`date-picker.tsx:14-18, 106-110`), so no partial value reaches the API while
  typing. The once-date min is today in the schedule's zone and the end-date min is the later of that and the once date
  (`zones.ts:134-149`, pinned across zones in `zones.test.ts`).

## Not checked

- The pickers' and selects' look in both themes in a real browser (only the SegmentedControl has screenshots); 56-09
  acceptance covers it.
- I did not re-run `segmented-widths.mjs`; I read its `result.json` and screenshots list and ran my own Chromium check of
  the `reveal()` assumption.
- Screen-reader output of react-day-picker's grid (VoiceOver/NVDA); only axe and RTL roles were checked.
- CI (`npm ci` against the mixed-host lockfile in the CI image): nothing was pushed.

## Verdict: SHIP

No blockers or majors, and every gate is green at HEAD. Fix m1–m3 as a small follow-up before 56-09. They are small
and do not change the approved behaviour. m4 (As built) must be written before the docs write-back.
