# 56-03 — Shared controls: date and time pickers, Select, confirm dialog, one filter style, guards

> **Status:** SPEC-DRAFTED 2026-11-25; 56-02 verdict folded in 2026-11-26 (D21, D22). Repo: genesis (`web/`). Parent:
> `specs/phase-56-ui-modernisation.md`. Built by **genesis-dev**.

## 1. DatePicker (D4, F1)

- Add `react-day-picker@10.0.2` (exact pin) to `web/package.json`. Its dependencies `date-fns ^4.1.0` (already 4.1.0)
  and `@date-fns/tz` come with it. Check `npm ls date-fns` shows one copy.
- `web/src/shared/ui/date-picker.tsx` `DatePicker {value: string | null (ISO "YYYY-MM-DD"), onChange, min?, max?,
  ariaLabel, placeholder?, disabled?, clearable?, size?}`. The trigger is a field showing the date in the user's locale
  that also accepts typed `YYYY-MM-DD`; an invalid entry is flagged and not sent. Clicking opens a Radix `Popover`
  holding a `DayPicker` (`mode="single"`) styled with tokens only: today ringed, the selected day filled with
  `--primary`, days outside `min`/`max` disabled.
- Keyboard: the trigger opens on Enter, Space or Alt+ArrowDown; DayPicker's grid keys work; Esc closes and returns focus
  to the trigger; the trigger's name comes from `ariaLabel`.
- Value contract: the components that call it keep their ISO strings (`at` for `/memory/graph`, `once_date`,
  `policy.end_date`), so no API changes.
- The `DatePicker` matches the approved look in `web/src/dev/mockups/phase56/pickers.tsx` (56-02: today ringed with
  `aria-current="date"`, the selection filled, a Today button), built for real on `react-day-picker` (the mockup drew
  it by hand).
- Replace `memory/MemoryWorkspace.tsx:65`, `schedules/ScheduleWizardPage.tsx:465` (min = today in the schedule's zone)
  and `:531` (min = the start or once date).

## 2. TimePicker (D4)

- `web/src/shared/ui/time-picker.tsx` `TimePicker {value: "HH:MM", onChange, ariaLabel, step? (minutes, default 5),
  disabled?}`. The field is today's `TimeInput` behaviour (two 24-hour spinbuttons, arrow-key wrap, no AM/PM;
  `shared/ui/time-input.tsx`). A clock button **inside the field's border, at its right edge** (D21, as on the
  `DatePicker`) opens a `Popover` with an hour column (00–23) and a minute column (by `step`, plus the current value if
  it falls off the step), each a listbox that opens scrolled to the current value; picking both closes it. Match the
  approved look in `web/src/dev/mockups/phase56/pickers.tsx` (56-02).
- Replace every `TimeInput` use (`ScheduleWizardPage.tsx:417,457,458,466`) and any others the dev finds (L-094: list
  them in As built). `TimeInput` either stays as the picker's internal field (not exported) or is deleted.

## 3. Select rollout (D3)

- Replace the 7 native `<select>`s: `chat/Composer.tsx:209` (model; keep it compact, `size="sm"`), `chat/LaunchDialog.tsx:75`,
  `library/LibraryPage.tsx:142` (`FilterSelect`, Source and Status), `catalog/WorkflowsTab.tsx:69` (Role),
  `catalog/LaunchForm.tsx:108` (environment), `catalog/LaunchFields.tsx:36` (enum inputs),
  `run-detail/components/hitl/ForkDialog.tsx:73` (seed node).
- `Select` gains what these sites need, additively: `disabled` on the trigger, optional `disabled` per option, and
  `name`/`id` for form labels. The model list may be long, so add an optional `searchable` (a filter box at the top) if
  the model count is above 10. Keep the Radix DropdownMenu base and the current look (it is the reference).
- Fix the prop mismatch: `Select` accepts both `ariaLabel` and the standard `aria-label` (spread onto the trigger), and
  the sites at `runs/RunsPage.tsx:89` and `features/StoriesTab.tsx:155,158` get a test that the trigger has its name.
- Each replaced site keeps its form behaviour (required, default value, the `LaunchFields` enum value types).

## 4. ConfirmDialog to shared (F2)

- Move `features/settings/components/manager/ConfirmDialog.tsx` to `shared/ui/confirm-dialog.tsx` (exported from the
  barrel) with the same props, and update every import (Agents, chat `SessionList`, schedules `useScheduleActions`,
  CLI tab, any other).
- Replace the two `window.confirm` calls at `memory/MemoryInspector.tsx:66` (re-scope; say where it moves and that
  personal memory becomes shared, ADR-053) and `:70` (delete; `destructive`). (56-08 restyles the inspector; this
  sub-spec makes the behaviour right first.)

## 5. One filter style (D8)

- Move every `CategoryChips` use (`shared/ui/chip.tsx:32-60`) to `SegmentedControl` (`shared/ui/segmented.tsx`),
  starting with `features/ActivityFeed.tsx:53`. List each site in As built.
- `SegmentedControl` must handle 6+ options in a narrow container (D22): it **stays on one line** (`w-max`) inside a
  sideways scroller and never squeezes or wraps its labels. Today it wraps "All / stages" at 560 px (56-02 As built,
  surface 11). Prove this with a real-browser probe at 560 px and 1280 px (L-090).
- Delete `CategoryChips` from `chip.tsx` and the barrel. `FilterChip`, `ToolChipRow` and `AutoRefreshChip` stay.

## 6. Guards (F2)

In the web ESLint config, outside `src/shared/ui/**` and `src/dev/**`:
- `no-restricted-syntax` on JSX `select` elements and on `input` elements whose `type` is `date`, `time`,
  `datetime-local`, `month` or `week`
- `no-restricted-globals` / `no-restricted-properties` on `confirm`, `alert`, `prompt` and `window.confirm|alert|prompt`

Each rule gets a positive and a negative fixture (L-088): one file that must fail and one that must pass.

## 7. Tests and gates

- Vitest + jest-axe for `DatePicker` and `TimePicker` (open, pick, type, Esc, min/max, invalid entry) and for the
  `Select` additions.
- One test per replaced site proving the value still reaches its handler or API in the same shape (L-011).
- `npm run lint && npm run typecheck && npm test`, then `npm run build` and commit `web/static/` as separate steps
  (L-089).

## As built

**Status:** built and reviewed (SHIP), 2026-11-28. The review's minors m1–m3 are fixed. No ADR deviation (the reviewer
agrees). Live acceptance is left to 56-09.

### Commits (genesis `master`, local, not pushed or tagged; base `00147344`)

| commit | what |
|---|---|
| `f447c21c` | the controls, every call site, the guards and fixtures, the tests, `scripts/probes/segmented-widths.mjs` |
| `3999e0d0` | web/static rebuilt (72 files) |
| `02eed57c` | review fixes m1–m3 |
| `6c1715d7` | web/static rebuilt for the fixes (68 files) |

Each bundle commit was checked with `git show --stat <sha> -- web/static` in its own call. A fresh build followed, and
`git status --short --untracked-files=all` in a later call was empty (L-089). The reviewer's out-of-tree build of
`3999e0d0` is identical to the committed `web/static`.

### Changed: the shared controls (`web/src/shared/ui/`)

- `package.json`: `react-day-picker` **10.0.2**, pinned exactly. `npm ls` shows one `date-fns@4.1.0` (deduped) and
  `@date-fns/tz@1.5.0`. The configured Artifactory registry could not be reached, so the install used
  `--registry https://registry.npmjs.org` (no config change). The two new lock entries resolve to npmjs.org with
  integrity hashes. The lock already mixed both hosts (563 npmjs and 228 Artifactory entries at the base).
- `date-picker.tsx` (new) `DatePicker {value: ISO | null, onChange, min?, max?, ariaLabel, placeholder?, disabled?,
  clearable?, size?, id?, className?}`:
  - **Display and typing.** The field shows the date in the user's locale (`Intl`, "15 Mar 2030") and switches to ISO
    text while it is being edited. Only a real `YYYY-MM-DD` inside `min`/`max` is sent. An emptied field sends `null`.
    An invalid entry stays on screen with `aria-invalid` and a hidden hint, and is not sent.
  - **Calendar.** The calendar button sits inside the field's right edge and opens a Radix Popover with `DayPicker`
    (`mode="single"`, weeks start on Monday, `navLayout="around"`, `autoFocus` on the selected day or today).
  - **Look.** A custom `DayButton` adds `aria-current="date"` for today and draws the approved look from tokens:
    today ringed, the selection filled with `--primary`, outside and disabled days faded. react-day-picker's own CSS is
    not imported.
  - **Keyboard.** Enter, Space or Alt+ArrowDown on the button opens the calendar, as does Alt+ArrowDown in the text.
    Esc returns focus to the button. A Today button sits under the grid. `clearable` adds a Clear button.
- `time-picker.tsx` (new) `TimePicker {value, onChange, ariaLabel, step = 5, disabled?, id?, className?}`:
  - The typed part is today's `TimeInput`. A clock button sits inside the field's border at its right edge (D21).
  - The clock opens a Popover with an Hour listbox (00–23) and a Minute listbox (every `step` minutes, plus the current
    minute when it is off the step). Each list uses a roving tab stop: the arrow keys, Home and End move, Enter or Space
    picks.
  - Focus starts on the current hour. Each pick sends `HH:MM`. Picking both an hour and a minute closes the popover, and
    every way of opening starts the count again.
- `time-input.tsx`: kept as the TimePicker's internal field and no longer exported from the barrel. Its own test and
  the hand-drawn `dev/mockups/phase56/pickers.tsx` import the file directly.
- `select.tsx` additions (all additive):
  - The trigger takes its name from `ariaLabel` or the standard `aria-label`. JSX passed the hyphenated attribute
    unchecked and it was dropped.
  - `disabled` on the trigger and `disabled` per option.
  - `id`, spread only when given: Radix Slot lets an explicit `id={undefined}` replace its trigger id, which the menu's
    `aria-labelledby` points at. A caller's id becomes that `aria-labelledby`.
  - `name` adds a hidden input carrying the value.
  - `searchable` adds a filter box (see Decisions 1).
  - One `Trigger` component and the same list classes serve both variants.
- `confirm-dialog.tsx`: `git mv` from `features/settings/components/manager/ConfirmDialog.tsx`, with the same props,
  exported from the barrel.
- `segmented.tsx` (D22):
  - The control has its own scroller (`inline-flex max-w-full overflow-x-auto`). The tablist is `w-max` and each tab is
    `whitespace-nowrap shrink-0`, so it stays on one line and scrolls sideways instead of squeezing or wrapping.
  - The selected segment is scrolled into view on each value change, and again by a `ResizeObserver` (the probe found it
    hidden after the web font landed). The page itself never scrolls for this.
  - Tabs are now `type="button"` (they defaulted to submit).
- `chip.tsx` / `index.ts`: `CategoryChips` deleted. `FilterChip`, `ToolChipRow` and `AutoRefreshChip` stay. The barrel
  gains `confirm-dialog`, `date-picker` and `time-picker` and drops `time-input`.
- `popover.tsx`: `PopoverAnchor` exported, so a popover lines up with the whole field.

### Every call site changed (L-094)

- **DatePicker** (the 3 native date inputs):
  - `memory/MemoryWorkspace.tsx` "As of": clearable, `sm`, no max (none before), `"" ↔ null`.
  - `schedules/ScheduleWizardPage.tsx` one-time "Date": min = `todayIn(zone)`.
  - `schedules/ScheduleWizardPage.tsx` "End date": clearable, min = `endDateMin(once date, zone)`, which is the
    one-time date when it is later, else today in the zone. Both helpers are new in `schedules/zones.ts`.
- **TimePicker** (every `TimeInput` use; no others outside the dev mockup): `ScheduleWizardPage.tsx` "New time"
  (`TimeList`), "From", "Until", the one-time "Time" and "End time".
- **Select** (the 7 native `<select>`s):
  1. `chat/Composer.tsx` model: `size="sm"` with `h-7 text-xs`, `searchable` above 10 models, and no
     `onModelChange` when the current model is picked again (the native select never fired on that).
  2. `chat/LaunchDialog.tsx` enum inputs: a react-hook-form `Controller`.
  3. `library/LibraryPage.tsx` `FilterSelect`, Source and Status: `aria-label`, with the visible label kept.
  4. `catalog/WorkflowsTab.tsx` Role.
  5. `catalog/LaunchForm.tsx` environment ("None" = "").
  6. `catalog/LaunchFields.tsx` enum inputs: a `Controller`; `enumOptions()` in `launch-schema.ts` keeps the
     `String()` values and the "—" blank for an optional input, as the `<option>`s did.
  7. `run-detail/components/hitl/ForkDialog.tsx` seed node: `id="fork-node"`, so its `<label htmlFor>` names it.
- **aria-label sites now named** (no code change; the `Select` fix reaches them):
  - `runs/RunsPage.tsx:89`
  - `features/StoriesTab.tsx:155,158`
  - `features/StoryForm.tsx` Type, Category and Parent epic (the docstring now says `Select`)
  - `workbench/BoardPage.tsx` Filter by type, epic and label
- **ConfirmDialog imports**:
  - `catalog/agents/AgentsTab.tsx`, `chat/SessionList.tsx`, `schedules/useScheduleActions.tsx`,
    `settings/components/cli/CliTab.tsx`, `settings/components/mcp/McpTab.tsx`, `workbench/StoryWorkspacePage.tsx` and
    `dev/mockups/phase56/memory-list.tsx`.
  - The testing feature's duplicate was also replaced (Decisions 2): `testing/LibraryItemPage.tsx` (its own
    `ConfirmDialog` deleted, two uses) and `testing/AutomationBadge.tsx`.
- **window.confirm** (both calls in `memory/MemoryInspector.tsx`):
  - Delete: "Delete this memory?", destructive, with the old text.
  - Re-scope: "Make this memory shared?" or "…personal?". To shared it says "It moves from Personal to Shared. Personal
    memory is yours alone and is never shared; once it is shared, every chat and workflow run that reads shared memory
    can use it." (ADR-053). To personal it says "It moves from Shared to Personal. Only your own chats and runs will use
    it."
  - The PATCH or DELETE is sent only after the confirm.
- **CategoryChips → SegmentedControl**:
  - `features/ActivityFeed.tsx` (the only product use), named "Stage".
  - Dev pages: `dev/KitchenSink.tsx`, `dev/mockups/phase54/feature.tsx`, `dev/mockups/phase54/schedules.tsx` (two) and
    `dev/mockups/phase56/filter.tsx`. That mockup's two "today" frames (the chips, and the old control wrapping) are
    gone, since neither exists now. Its note in `Phase56Mockups.tsx` and its test were updated.

### Guards (`web/eslint.config.js`, F2)

The guards are a last block for `src/**/*.{ts,tsx}` that ignores `src/shared/ui/**` and `src/dev/**`.
- **`no-restricted-syntax`:**
  - JSX `select`.
  - `type` on `input` or the shared `Input` set to `date`, `time`, `datetime-local`, `month` or `week`, written as a
    string, an expression, a conditional or (after review m2) a template literal with no expressions.
- **`no-restricted-globals`:** `confirm`, `alert` and `prompt`.
- **`no-restricted-properties`:** `window`, `globalThis` and `self` `.confirm`, `.alert` and `.prompt`.

`src/test/lint-guards.test.ts` lints the `src/test/lint-guards/*.tsx.fixture` files with the real config. The
`.fixture` extension keeps them out of `eslint .` and `tsc`.
- `select`, `date-input` and `dialogs` each have a `.bad` fixture that must fail at the listed lines and a `.good`
  fixture that must pass. The good fixtures hold the look-alikes: a local `function confirm` as in `VerificationDialog`,
  `obj.confirm()`, `type="text"`, the shared pickers and `Select`.
- The bad fixtures produce no guard error inside `src/shared/ui` and `src/dev`.
- Weakening the select and properties rules once made the tests fail. The real tree lints clean: 0 errors, 20 warnings,
  the baseline.
- **Known gaps** (they need type or data-flow analysis): `const T = "date"; <input type={T} />` and
  `React.createElement("select")`.

### Tests

New files:
- `shared/ui/pickers.test.tsx` (12):
  - DatePicker: open, pick, close and focus return; Alt+ArrowDown and the grid keys; Enter and Esc; a typed valid entry,
    an invalid one (flagged, not sent) and an emptied field; min and max; today's `aria-current` and Today; clearable;
    disabled.
  - TimePicker: the typed parts; the clock inside the border; hour then minute closes it; the list keys; Alt+ArrowDown
    opens it fresh (m1; this test fails on the old code); minutes by step; disabled.
  - jest-axe closed and open (L-014).
- `shared/ui/select.test.tsx` (6):
  - Select: both name spellings; `id` + `<label>`, with the menu named; disabled options and trigger; `name`; the
    searchable keyboard, filter reset, "No matches" and Esc, with jest-axe open.
  - SegmentedControl class pins and `type=button`.
- `test/lint-guards.test.ts` (4).

Per-site tests (L-011), each proving the value reaches its handler or API in the same shape:
- `catalog.test.tsx`: an enum sent as `"full"`; an integer enum sent as the string `"2"`; a required enum still blocks
  the run; `environment: "qa"`; the Role filter.
- `copilot.test.tsx`: `onLaunch(..., {depth: "deep"})`.
- `chat.test.tsx`: `POST …/model {model: "m11"}` through the filter box, and nothing posted on re-picking the current
  model (m3).
- `library.test.tsx`: Source and Status.
- `run-detail-hitl.test.tsx`: `POST /fork {as_node: "assemble", values: {}}`.
- `memory.test.tsx`: a typed `at=2026-08-01` and a cleared `at`; delete and re-scope through the dialog (Cancel sends
  nothing; `window.confirm` is never called).
- `schedules.test.tsx`: yesterday in the zone is refused; `at: "2099-05-10T07:45"` from the typed date and the clock
  lists; an end date before the one-time date is refused; `end_at` 2099-05-12.
- `zones.test.ts`: `todayIn` and `endDateMin` across zones and an alias.
- `runs.test.tsx`, `features.test.tsx` (StoriesTab and StoryForm) and `workbench.test.tsx`: trigger names.
- `observability.test.tsx`: the Activity filter is now a tab.
- `phase56.test.tsx`: the filter frame.

**Gates at `02eed57c`** (web/): `npm run lint` 0 errors / 20 warnings (the baseline); `npm run typecheck` clean;
`npm test` **92 files, 1117 passed**.

### Real-browser probe (L-090)

`node scripts/probes/segmented-widths.mjs` starts Vite from `web/` and checks that `overflow-x-auto` resolves. It then
opens `/dev/phase-56` at 560 and 1280 px, in light and dark, and measures every SegmentedControl on the page:
- segment rows, wrapped labels (the line rects of a Range), squeezed tabs, and a control wider than its parent;
- whether the selected segment is inside the visible box;
- whether the last segment is reachable by scrolling.

Result: **76 measurements (19 controls × 4 runs), no failures.**

| frame | 560 px | 1280 px |
|---|---|---|
| Activity at a 1280 window | scroller 444 px, tablist 686 px: one row, scrolls | 686 px, fits on one row |
| Activity narrow (560 cap) | scroller 444 px, tablist 589 px: one row, scrolls | scroller 518 px, tablist 589 px: one row, scrolls |

In every run the selected "Technical Design" is visible and the last segment ("Test Design") is reachable. The
screenshots show one line at 1280 and a clean cut at the scroller's edge at 560.

The first run found the app-page mockup's "Understand tabs" with its selected "Business Map" scrolled out of view (the
web font widened the tabs after mount); the `ResizeObserver` fixed it. The mockup page itself scrolls sideways at 560
because of other mockups (the memory list's inspector), so the probe records that but does not fail on it.

Evidence: `specs/phase-56-ui-modernisation/evidence/56-03/` (`result.json` and 18 PNGs; stub data only).

### Review

`specs/phase-56-ui-modernisation/reviews/56-03-review.md`: **SHIP**, with no blockers or majors.
- **m1, fixed** (`02eed57c`): the TimePicker's Alt+ArrowDown did not reset the picked-parts count.
- **m2, fixed**: a template-literal `type`; the two other forms are recorded above as a known gap.
- **m3, fixed**: no test for re-picking the same model.
- **m4**: this As built.

The fixes were not re-reviewed. They are small and covered by tests, and the gates are green at `02eed57c`.

### Decisions / deviations

No ADR deviation. Choices the spec did not fix:
1. **The searchable Select is a Popover with a filter box and a listbox, not a DropdownMenu.** A `role="menu"` may own
   only menu items. axe `aria-required-children` refused a searchbox in the menu, even inside a `group`, and the menu's
   typeahead would take the typed letters. The plain variant, used by every current site, keeps the DropdownMenu and
   its look. Both share the trigger and the list classes. Only the chat model picker uses `searchable`, and only above
   10 models. The reviewer accepted this.
2. **The testing feature's duplicate `ConfirmDialog` was replaced too** (the spec named only the settings one; F2 asks
   for one dialog). `danger` became `destructive` and `pending` became `loading`. The visible changes are an outline
   Cancel button (it was ghost) and the shared title style.
3. **DatePicker extras:** `id` (for `<Label htmlFor>`) and `className`, plus `id` on TimePicker, because the wizard's
   `Field htmlFor` needs them. Weeks start on Monday, as in the approved mockup. Button names lower-case only the first
   letter of `ariaLabel` ("Choose end date").
4. **Locale display, ISO typing:** the spec asks for the date "in the user's locale" in a field that "accepts typed
   YYYY-MM-DD", while the mockup drew ISO text. The field shows the locale form at rest and the ISO form while it is
   being edited.
5. **End date min** for a recurring schedule is today in its zone, since it starts now. For a one-time schedule it is
   the later of that and the one-time date. A stored past date is shown flagged and is not cleared.
6. **Memory "As of" has no `max`**, which keeps the old behaviour.
7. **The SegmentedControl keeps the selected segment in view.** This is not in D22, but without it a selection can be
   hidden in a narrow card.

### Lesson candidates

1. **Radix Slot lets an explicit `undefined` prop win.** `mergeProps` spreads the child's props over the slot's, so
   `<Trigger asChild><button id={id}>` with `id` undefined wipes Radix's trigger id, and the menu's `aria-labelledby`
   then points at nothing. Spread optional props only when they are set.
2. **A `role="menu"` cannot hold a filter box** (axe `aria-required-children`, even inside a `group`). A filterable
   picker needs a dialog with a listbox (combobox-style), not a menu.
3. **`ResizeObserver`, not only the value, decides what a scroller shows.** A "scroll the selection into view" run on
   mount ran before the web font widened the tabs, and only a real-browser probe showed the selection hidden (L-090).
4. **A `requestAnimationFrame(select())` on focus races fast typing.** userEvent typed into the selection and replaced
   the first characters; real users who paste or type fast would hit the same race.
5. **Test a lint guard with the real config through `ESLint.lintText` and a virtual in-scope path.** Fixtures with a
   non-source extension stay out of `eslint .` and `tsc`. Weaken a rule once to see the test fail (L-088).

### Code-map changes

- `web/src/shared/ui/`:
  - `date-picker.tsx` `DatePicker` (react-day-picker 10.0.2).
  - `time-picker.tsx` `TimePicker`.
  - `confirm-dialog.tsx` `ConfirmDialog` (moved from `features/settings/components/manager/`).
  - `select.tsx` `Select` (+ `disabled`, option `disabled`, `id`, `name`, `aria-label`, `searchable`).
  - `segmented.tsx` (one line, own scroller).
  - `popover.tsx` `PopoverAnchor`.
  - `time-input.tsx` is internal to the TimePicker (not in the barrel).
  - `CategoryChips` deleted.
- `web/src/features/schedules/zones.ts`: `todayIn(zone, now?)`, `endDateMin(startDate, zone, now?)`.
- `web/src/features/catalog/launch-schema.ts`: `enumOptions(field)`.
- `web/eslint.config.js`: the 56-03 guards. `web/src/test/lint-guards.test.ts` and `web/src/test/lint-guards/*.fixture`
  hold the corpora.
- `scripts/probes/segmented-widths.mjs`: the SegmentedControl width probe.
- Dependency: `react-day-picker@10.0.2` (+ `@date-fns/tz`).

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-055"]
lessons  = ["L-011", "L-014", "L-069", "L-088", "L-089", "L-090", "L-094", "L-123"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
code     = ["genesis/web/src/shared/ui/**", "genesis/web/package.json", "genesis/web/src/features/chat/Composer.tsx", "genesis/web/src/features/library/LibraryPage.tsx", "genesis/web/src/features/catalog/LaunchForm.tsx", "genesis/web/src/features/memory/MemoryInspector.tsx", "genesis/web/src/features/schedules/ScheduleWizardPage.tsx", "genesis/web/src/features/features/ActivityFeed.tsx"]
upstream = ["56-02"]
```
