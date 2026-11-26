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

_(genesis-dev fills in.)_

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-027", "ADR-055"]
lessons  = ["L-011", "L-014", "L-069", "L-088", "L-089", "L-090", "L-094", "L-123"]
docs     = ["tracker:specs/phase-56-ui-modernisation/56-01-findings.md", "tracker:specs/phase-56-ui-modernisation/adr-drafts.md"]
code     = ["genesis/web/src/shared/ui/**", "genesis/web/package.json", "genesis/web/src/features/chat/Composer.tsx", "genesis/web/src/features/library/LibraryPage.tsx", "genesis/web/src/features/catalog/LaunchForm.tsx", "genesis/web/src/features/memory/MemoryInspector.tsx", "genesis/web/src/features/schedules/ScheduleWizardPage.tsx", "genesis/web/src/features/features/ActivityFeed.tsx"]
upstream = ["56-02"]
```
