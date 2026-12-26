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

_(genesis-dev: file list, the kit refresh diff summary, revisions and what changed in each, the approved revision and
date, the icon/colour choices, the contrast table, the "how this differs" list.)_

## Context manifest

```toml
areas    = ["web-shell", "chat"]
adrs     = ["ADR-027", "ADR-055", "ADR-093", "ADR-097"]
lessons  = ["L-090", "L-123", "L-129"]
code     = ["tracker:dev-mockups/**"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-01-findings.md", "tracker:dev-mockups/b-rail-and-panel.html", "tracker:dev-mockups/shared/tokens.css"]
```
