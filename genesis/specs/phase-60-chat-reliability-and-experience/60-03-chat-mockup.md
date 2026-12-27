# 60-03 — The chat mockup (Genesis kit, user-approved)

> **Status:** SPEC-DRAFTED 2026-12-26. Repo: project-tracker (`genesis/dev-mockups/`). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** beside the backend work (S1b, D6).
> **Gate:** the user approves a revision of the mockup before 60-09, 60-10 or 60-11 starts; the approved revision
> number is recorded in the As built and in the umbrella status.

## 1. Files

- `dev-mockups/d-chat.html` — one clickable page, added to `dev-mockups/index.html`.
- Uses the shared kit (`dev-mockups/shared/{tokens.css,kit.js,tw-config.js}`) **refreshed from the shipped tokens**
  (`genesis/web/src/styles/tokens.css`, `styles/themes.ts` from Phase 58) so its colours, spacing and fonts are the
  app's, not the Phase 58 draft's. A refreshed kit must not change how `b-rail-and-panel.html` renders beyond the
  token values Phase 58 shipped.
- Mockup controls (theme Light/Dark, colour theme: Indigo + Ocean + Ember at least, reduced motion on/off, surface:
  Chat page / stage chat / Resolve, state picker) sit in a "Mockup" panel that is not part of the design (as in
  `b-rail-and-panel.html`).

## 2. What it must show (D4, D6)

Inside the Phase 58 shell (rail + context panel), with dummy but realistic Genesis content (Appian objects, a technical
design document, a GSS feature; no real user text, L-129):

1. **A running turn:** the collapsed thinking block with its one-line live tail; tool lines appearing one by one
   (running → done; one failed, one denied); a run folded into "N tool calls" and one expanded to Input/Output; a plan
   checklist ticking; streamed text with the live-tail fade and caret; the follow-the-bottom behaviour and the
   jump-to-latest pill after scrolling up; the turn minimap.
2. **A finished turn:** the footer (duration, model, credits); file chips for two written files and a document diff
   (visible-text before/after) opened from a chip; a markdown table with copy as Markdown/CSV; a highlighted code
   block (SAIL and JSON) with copy.
3. **Sub-agents:** an inline card with state and counts; the side panel open on it (input, thinking, output, tool
   calls, credits); Esc closes it; the panel's slide motion.
4. **Abnormal ends:** the turn-limit card ("This turn hit the 4-hour limit…", Continue, Change turn time limit); the
   "Kiro did not confirm the stop" variant; an error card; an interrupted card with Resume; a compaction card; a gap
   marker in the transcript.
5. **Composer and actions:** quoting a selection (the quote chip in the composer and the quote card on the sent
   bubble, click-to-jump); copy as Markdown / rich text; steer vs queue while busy with two queued cards (edit,
   reorder, cancel); staged Stop → Force stop; drag-drop and paste attachments; the `@` file list; ↑ recall; the
   session ⋯ menu with the turn time limit.
6. **Per surface:** the Chat page (session list with search, pins, rename; rewind, edit-and-resend, regenerate with
   version arrows, fork), a stage chat (no rerun actions, D8/D9; its document actions bar from today kept), and
   Resolve (proposal cards kept, no rerun actions, D10 (2)).
7. **Notifications:** the bell entry and toast for a turn that finished in another chat (D10 (6)).
8. **Motion:** every animation of D4 item 17 with spring easing via CSS `linear()` (D7 (1)), and all of it off when
   the reduced-motion control is on.

## 3. Genesis's own look (D1, D6)

- Built only from Genesis tokens and the Phase 58 page parts' look (ADR-097); no KiroCrew colours, icons or layout
  copied. Where KiroCrew uses a symbol (the dot-in-a-circle done mark), the mockup proposes a Genesis equivalent from
  lucide (already a dependency) in Genesis's status colours, and the As built lists each such choice so the user can
  approve or change it.
- Every text/background pair meets WCAG AA in every shown theme × mode; the As built records the measured ratios for
  the tool status colours and the card accents.
- A short "How this differs from KiroCrew" list in the As built (layout, icon language, motion character, density),
  which the user signs off with the mockup.

## 4. Review loop

The user reviews in a browser; each round's changes go in as a new revision (a revision note at the top of the file and
in the As built). The approved revision is the reference for 60-09..60-11 and for 60-12's visual checks.

## As built

> **Status:** revision 1 built 2026-12-27 and **approved by the user on 2026-12-27** (rev 1 is the reference for
> 60-09..60-11 and 60-12's visual checks). genesis-dev, project-tracker only; no genesis code changed. This sub-spec has
> no genesis-review: the user reviewed in a browser (§4).

### How to open it

Open `/Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/d-chat.html` in a browser (`open` it from Finder or
the shell; `file://` works; it loads React, Babel, Tailwind and fonts from CDNs, so it needs internet access). The
**Mockup** button at the bottom left opens the controls: Theme (Light/Dark), Colours (all seven themes), Motion
(On/Reduced; the first visit follows the OS setting), Surface (Chat page / Stage chat / Resolve), State (Running /
Finished / Sub-agents / Ends / Composer) with a sub-picker for Ends (All, Limit, Not confirmed, Error, Interrupted,
Compaction, Gap, Stopped) and Composer (Idle, Quote, Attach, @ files, ↑ recall, Steer / queue, Staged stop), plus
Replay turn and the two notification toasts. It is also linked from `dev-mockups/index.html` (section "D · Chat").

### Files

| File | What |
|---|---|
| `dev-mockups/d-chat.html` | New: the mockup (one page, React 18 + Babel standalone, kit components). |
| `dev-mockups/index.html` | Adds the "Phase 60 · D · Chat" section with a live preview frame. |
| `dev-mockups/shared/tokens.css` | Refreshed from genesis `web/src/styles/tokens.css` v0.86.1 (below). |
| `dev-mockups/shared/tw-config.js` | Refreshed from genesis `web/tailwind.config.ts` v0.86.1. |
| `dev-mockups/shared/kit.js` | `PALETTES` = `themes.ts` `THEMES`; `AppTile` uses the shipped tile tokens. |
| `specs/phase-60-…/evidence/60-03/` | The probe scripts (`shots`, `pixdiff`, `dprobe`, `contrast`, `motion`, `icons`, `spring`), `contrast.json`, `table.md`. They read and write `/tmp/60-03/`; screenshots are not committed. |

### Kit refresh (diff summary)

- **Colour themes:** the `[data-palette]` rules now match `themes.ts`: Ember `#c2410c → #ba3e0c`, Graphite
  `#2563eb → #245fe2`, and the per-theme `--primary-dark-mix` knob (Appian 52 %, the rest 62 %). The selector matches any
  element (`[data-palette]`, as shipped) instead of only `html`. The Appian brand switch of mockups A and C keeps working
  (`html[data-brand="appian"]:not([data-palette])`).
- **Tokens added** (all shipped values): `--*-on-subtle` (primary, success, warning, danger, info), `--count-bg/fg`,
  `--tile-0..7-{fg,bg}` (light and dark), `--shadow-nav`, `--rail-on`, `--rail-dot`, `--scrim`, `--instance-banner-*`,
  `--doc-canvas`, the `--hero-*` set and `--float-bg/border`. The rail block now applies to `:root, .theme-light,
  .theme-dark` as shipped.
- **Token values changed:** light `--shadow-e1` is the shipped `0 4px 12px -2px …, 0 2px 4px -1px …` (the kit had the
  pre-27 value).
- **Kept, marked mockup-only:** `--nav`/`--nav-active` (A and C), the Inter font switch, the kit's animation helpers.
- **tw-config.js:** adds `primary/success/warning/danger/info.on-subtle`, `accent`, `rail.*`, `float.*`, `doc-canvas`,
  `hero.*`, `scrim`, `count.*`, `instance-banner.*`, `tile.*`, `fontFamily.sans` (Poppins first),
  `transitionTimingFunction.standard`, `transitionDuration.fast/base/slow`.
- **kit.js:** `PALETTES` copies `THEMES` (with `darkPrimaryMix`); `AppTile` takes `var(--tile-<n>-bg/fg)` with the
  shipped hash (`app-tile-hue.ts`) and rounds its font size, as the app does. Nothing else in the kit changed.
- **b-rail-and-panel.html check** (Chromium 1440×900, reduced motion, 12 scenes before and after, pixel diff with a
  24-step threshold, `pixdiff.cjs`): Settings and Chat 0 px changed; Home 0.38–0.39 % (dark Appian 0.80 %); an app page
  0.01–0.03 %. Every changed region is one of: the hero greeting ("Good morning" became "Good afternoon" between the two
  runs; the clock, not the kit), the app tiles (shipped tile tokens, a slightly different hue and weight), the
  `font-sans` Kbd glyphs (Poppins, as shipped) and, in dark Appian, the 52 % dark primary. Layout is unchanged. Mockups
  A, C and index load with no page error, and A/C still switch to the Appian brand.

### Revisions

| Rev | Date | What changed |
|---|---|---|
| 1 | 2026-12-27 | First build: all of §2 on the three surfaces, every state, the kit refresh, the contrast and motion probes. |

**Approved revision:** **1**, approved by the user on 2026-12-27 ("yes approved"), with the icon and colour choices and
the "How this differs from KiroCrew" list below as they stand.

### What it shows (§2 → where)

1. Running turn: State Running (any surface) replays a 25 s turn: thinking with its live tail, the plan ticking, six
   tool lines arriving (one failed, then one denied in the second run), each run folding into "N tool calls" when text
   follows, click a line for Input/Output, streamed text with the word fade and caret, a trailing table held back as
   "A table is arriving…", follow-the-bottom (scroll up and the "Jump to latest" pill appears), the turn minimap on the
   right (click a mark to jump; Alt+↑/↓ steps turns), the working strip above the composer.
2. Finished turn: footer (duration · model · credits · metered), file chips (`technical-design.html` +18 −3,
   `scoring-test-cases.json` new) opening the visible-text diff (Changes / Before / After), a table with Copy as
   Markdown/CSV, SAIL and JSON code with Copy, reply versions (2 / 2) on the Chat page.
3. Sub-agents: two inline cards (done, running) and the side panel open on the running one (input, thinking, tool calls,
   streaming output, model, time, credits); Esc or ✕ closes it; it springs in from the right and moves the transcript
   aside. The footer shows "incl. 2.0 from sub-agents".
4. Ends: the 4-hour limit card (Continue, Change turn time limit → the per-chat picker), the "Kiro did not confirm the
   stop" variant (Continue disabled until "Kiro is idle now", about 6 s), the error card with Details, the interrupted
   card with Resume, the compaction card, the gap marker, the Stopped marker; each ended turn's footer says "partial".
5. Composer: Quote (select text in any reply → Quote, or the footer's Quote; the chip in the composer; the sent bubble's
   quote card jumps to and flashes its source), Copy as Markdown / rich text, Steer / Queue while busy with two queued
   cards (edit, ↑/↓ and drag to reorder, cancel), staged Stop → "Stopping…" → Force stop with its warning, drag-and-drop
   (the drop zone; real files work) and paste attachments, the `@` file list (per surface: the stage folder, the chat's
   files, the run folder), ↑ recall, the ⋯ menu with "Turn time limit…".
6. Surfaces: Chat page (session list with search, pins, rename by double-click or ✎, running/unread/limit marks; edit
   and resend, rewind with its confirm, regenerate, versions, fork); stage chat (today's document bar; no edit,
   regenerate, rewind or fork); Resolve (today's escalation strip and proposal cards; no rerun actions; no "Turn time
   limit" in its ⋯ menu).
7. Notifications: the bell's `chat` entries (finished, stopped at its limit) and the toasts "Genesis finished a reply"
   and "A chat turn failed", each with Open chat; a dot on the rail's Chat item.
8. Motion: see the choices below; reduced motion stops all of it (measured).

### Icon and colour choices (for the user to approve or change)

| Where | KiroCrew | Genesis proposal (lucide 0.451.0, tokens) |
|---|---|---|
| Tool running | `LoaderCircle`, spinning | `loader-circle`, spinning, `text-primary` |
| Tool done | `CircleDot` (dot in a circle) | `circle-check`, `text-success`: the same mark Genesis uses for "healthy" (HealthIcon) and for a done plan step |
| Tool failed | — | `circle-x`, `text-danger`, plus the word "Failed" |
| Tool denied | `CircleAlert` | `shield-x`, `text-warning`, plus "Denied" in `warning-on-subtle` (Genesis's trust language is the shield) |
| Tool cancelled (turn ended mid-call) | `CircleSlash` | `circle-dashed`, `text-fg-subtle`, plus "Cancelled" |
| Waiting for approval (copilot) | `Lock` | `lock-keyhole`, `text-warning` (defined, not shown in a scene) |
| Tool run fold | wrench + "N tool calls" | `wrench` on a `surface-2` row with per-status counts (each with its icon) and the first object names in mono |
| Thinking | pulsing icon, accent rail | `brain`, breathing in `text-primary` while live; the open body is a `surface-2` inset, no rail |
| Plan | progress bar chip | an inline `list-checks` card with a thin primary bar; steps use circle / loader / circle-check |
| Sub-agent | state glyph | `bot` on a `primary-subtle` tile; the status is a Badge (Running with a spinner, Done with circle-check) |
| Limit card | ⏱ in an error row | `timer`, the warning card (left accent edge, `warning-subtle`), the look of today's Resolve strip |
| Error card | error row | `circle-x`, the danger card |
| Interrupted card | recovery row | `unplug`, the info card |
| Compaction | card | `archive`, a neutral `surface-2` card |
| Gap | `[N chunk(s) missed]` text | `scissors-line-dashed` on a dashed rule |
| Stopped | stop card | `octagon-x` in a centred pill on a rule (today's Stopped/steer divider style) |
| Quote | quote icon | `text-quote`; the quote card sits above the bubble, never inside it |
| Steer / Queue | buttons | a SegmentedControl "Steer \| Queue" by the send button; the send icon becomes `corner-down-right` or `list-plus` |
| Code tokens | highlight.js theme | `.tk-*` classes on tokens: functions `primary`, variables `info-on-subtle`, strings `success-on-subtle`, numbers `warning-on-subtle`, keywords `fg` semibold, comments `fg-subtle` italic, JSON keys `primary-on-subtle` |
| Diff | red/green | `success-subtle` / `danger-subtle` rows with a + / − gutter and a struck-through removed line (never colour alone) |

### Motion (D7 (1))

CSS only. Three sampled damped springs as `linear()` stops, named for 60-10 to copy into `tailwind.config.ts`:
`--spring-disclose` (stiffness 260, damping 26: 528 ms, 1.4 % overshoot; thinking, tool groups, details, plan),
`--spring-panel` (400/40, critically damped: 461 ms; side panel, toast), `--spring-pop` (170/20: 626 ms, 2.3 %; tool
lines arriving, cards, the jump pill, queue cards, menus). Disclosures animate `grid-template-rows` 0fr → 1fr (no
measured heights). Also: the word fade-in (opacity + 2 px blur, 360 ms), the caret blink, the spinner, the thinking
icon's breathing, the working strip's sheen, the quote-jump flash. The smoothed stream (bursts every 300 ms released at
a steady pace, ≈30 updates/s) is a JS cadence, not an animation. **Reduced motion** (`motion.cjs`): with Motion on,
5–11 CSS animations run during the turn and opening Thinking starts 2 transitions; with the Reduced control, or with
the OS setting and the control on, 0 animations and 0 transitions at 1.5 s, 5 s and 11 s; the caret and spinner stand
still; text appears burst by burst.

### Contrast (WCAG AA), measured

`contrast.cjs` reads the rendered colours in Chromium for all **7 colour themes × Light/Dark** (14 combinations, 4 scenes
each) and composites every background over its ancestors (L-123). Text needs 4.5:1, icons and the card accent edge 3:1
(WCAG 1.4.11). Each cell is the lowest value over the seven themes; "(indigo)" means the value is the same in every
theme. **All pass.** Two pairs failed the first run and were fixed in rev 1: the "Denied" label on a hovered row (4.35 →
5.61, now `warning-on-subtle`) and the toast's action link (4.36 → 5.54, now `primary-on-subtle`).

| Pair | Need | Light: lowest (theme) | Dark: lowest (theme) |
|---|---|---|---|
| Tool icon running (row / hover) | 3:1 | 5.36 / 4.73 (ocean) | 6.28 / 5.80 (indigo) |
| Tool icon done (row / hover) | 3:1 | 4.43 / 4.43 | 6.65 / 6.65 |
| Tool icon failed (row / hover) | 3:1 | 5.71 / 5.71 | 5.04 / 5.04 |
| Tool icon denied (row / hover) | 3:1 | 4.35 / 4.35 | 6.69 / 6.69 |
| Tool icon cancelled (row / hover) | 3:1 | 5.18 / 5.18 | 4.61 / 4.61 |
| Tool label "Failed" (row / hover) | 4.5:1 | 5.98 / 5.71 | 5.80 / 5.04 |
| Tool label "Denied" (row / hover) | 4.5:1 | 5.88 / 5.61 | 8.91 / 7.74 |
| Tool label "Cancelled" (row / hover) | 4.5:1 | 5.42 / 5.18 | 5.31 / 4.61 |
| Limit card: title / body / meta | 4.5:1 | 14.05 / 6.27 / 6.27 | 13.61 / 6.73 / 6.73 |
| Limit card: icon / accent edge | 3:1 | 3.87 / 4.55 | 6.10 / 7.70 |
| Not-confirmed card (same tokens as limit) | — | as the limit card | as the limit card |
| Error card: title / body / meta | 4.5:1 | 13.97 / 6.23 / 6.23 | 14.52 / 7.18 / 7.18 |
| Error card: icon / accent edge | 3:1 | 5.05 / 5.98 | 4.90 / 5.80 |
| Interrupted card: title / body / meta | 4.5:1 | 13.80 / 6.16 / 6.16 | 13.57 / 6.71 / 6.71 |
| Interrupted card: icon / accent edge | 3:1 | 5.85 / 7.00 | 5.91 / 7.47 |
| Resolve strip: text / muted | 4.5:1 | 14.05 / 6.27 | 13.61 / 6.73 |
| Badges: primary·running / done / warning / info | 4.5:1 | 5.92 (ocean) / 5.48 / 4.52 (appian) / 7.71 | 5.72 (appian) / 6.44 / 4.80 (forest) / 6.42 |
| Sub-agent tile icon | 3:1 | 5.92 (ocean) | 5.72 (appian) |
| User bubble | 4.5:1 | 5.36 (ocean) | 6.68 |
| Thinking body | 4.5:1 | 7.05 | 7.38 |
| Code: fn / var / str / num / kw / comment / JSON key | 4.5:1 | 4.73 (ocean) / 8.20 / 5.68 / 5.61 / 15.79 / 5.18 / 6.02 (ocean) | 5.80 / 7.72 / 7.68 / 7.74 / 14.92 / 4.61 / 6.94 (appian) |
| File chip +N / −N | 4.5:1 | 6.44 / 8.15 | 8.31 / 6.36 |
| Diff rows: added marker / text, removed marker / text | 4.5:1 | 5.48 / 15.23, 6.86 / 6.72 | 6.44 / 12.50, 5.30 / 6.65 |
| Toast: title / body / action | 4.5:1 | 14.54 / 6.49 / 5.54 (ocean) | 13.03 / 6.44 / 6.06 (appian) |

The full per-theme numbers are in `evidence/60-03/contrast.json` and `table.md`.

### How this differs from KiroCrew (for sign-off with the mockup)

- **Layout:** the chat lives inside Genesis's rail + context panel; sessions are the Chat section's panel, stage chats
  keep the feature page header, stage tabs and today's document bar, Resolve keeps Run Detail's header, tabs and
  escalation strip. The side panel is a floating rounded sheet that pushes the transcript aside, not a docked pane.
  The run state is one working strip above the composer (time, tool count, plan step, the limit), not a separate
  progress bar plus sub-agent chip.
- **Messages:** the user bubble is today's primary-filled bubble; replies carry the Genesis mark and name; quote cards
  sit above the bubble; footers show credit provenance ("metered" / "partial", ADR-032).
- **Icon language:** Genesis's status shapes (circle-check, circle-x, shield-x, circle-dashed), never colour alone; no
  dot-in-a-circle; trust refusals use the shield.
- **Cards:** abnormal ends use Genesis's left-accent card (as the Resolve strip and proposal cards), with the tone's
  `-subtle` tint and the shipped `-on-subtle` text tokens.
- **Motion character:** calmer: near critically damped springs (≤ 2.3 % overshoot) in CSS `linear()`, no framer-motion;
  a word-level fade with a slight blur instead of a per-character glow.
- **Density:** Genesis spacing and type (Poppins, 13–14.5 px, 8/14/18 px radii); tool lines are 28 px rows with the
  object in a mono chip.

### Decisions and deviations

- No ADR deviation. Tokens only (ADR-097): every painted colour in `d-chat.html` is a token or a `color-mix` of tokens
  (checked by a search for hex, `rgb()`, `hsl()` and palette classes). The one literal left is `#000` in the thinking
  tail's `mask-image`, which sets alpha only and paints nothing; the swatches in the Mockup controls take their colours
  from `THEMES` via the kit.
- The Composer's "Turn time limit" lives in the chat's ⋯ menu on the Chat page and in stage chats (D10 (1)); Resolve's
  ⋯ menu has none.
- The kit's `Badge` keeps its old `text-<tone>` colours (mockups A–C unchanged); `d-chat.html` defines the shipped
  Badge (`-on-subtle` text) locally.
- Waiting-for-approval (`lock-keyhole`) is defined but no scene shows a copilot approval; the copilot permission cards
  are not part of §2.

### Lesson candidates

- None new. L-123 held: the two contrast failures were tone colours used as text on a tint; the `-on-subtle` tokens
  fixed both.

### Code-map changes

- None (project-tracker mockup only).

## Context manifest

```toml
areas    = ["web-shell", "chat"]
adrs     = ["ADR-027", "ADR-055", "ADR-093", "ADR-097"]
lessons  = ["L-090", "L-123", "L-129"]
code     = ["tracker:dev-mockups/**"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-01-findings.md", "tracker:dev-mockups/b-rail-and-panel.html", "tracker:dev-mockups/shared/tokens.css"]
```
