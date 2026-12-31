# 61-04 — Mockup: the copilot drawer and its cards (Genesis kit, user-approved)

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: project-tracker (`genesis/dev-mockups/`). Parent:
> `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** beside the backend work (S1c, D11).
> **Gate:** the user approves a revision before 61-21 or 61-22 starts (and before 61-17's web cards); the approved
> revision is recorded in the As built and the umbrella status. Shapes come from 61-02 §4–§5.

## 1. Files

- `dev-mockups/f-copilot-drawer.html`, added to `dev-mockups/index.html`; the shared kit (refreshed as 61-03 §1).
- Reuses `d-chat.html`'s approved chat look (transcript, tool lines, composer) inside the drawer; only the drawer frame,
  the page context and the new cards are new design.
- Mockup panel: theme, colour theme, reduced motion, host page (Schedules list, an application's Data model, a run's
  detail), width (1024 / 1280 / 1440 / 1920), kill-switch on/off, state picker.

## 2. What it must show (D3–D6, D12, D14)

1. **Launcher:** the copilot button in the rail's pinned group (beside Settings, theme, account), its tooltip with ⌘J;
   hidden on the Chat page.
2. **Docked drawer** on wide screens (the page narrows beside it), resize handle, remembered width; **overlay** on
   1024 with a scrim and Esc to close.
3. **Header:** title, "New chat", "Open in Chat page", the ⋯ menu (turn limit, "Actions in this chat" = the audit
   list).
4. **Page awareness:** a quiet line above the composer naming the page ("On: Schedules · 14 schedules · filter:
   failing") and a "What the copilot sees" disclosure on a sent message showing the stored description (D14 (7)).
5. **A conversation following the person:** a message sent on Schedules, then the person moves to an application; the
   next message shows the new page line; the earlier one keeps its own.
6. **Confirm cards:** an **edit** card ("Change the schedule 'Nightly sync' to run at 02:00", fields, before → after,
   Allow once / Allow for this chat / Deny); an **always-confirm** card (delete a feature: red-accented, "This can't be
   undone.", Allow / Deny, no chat option); the Implementation lane start card with its rollback-document link
   (ADR-068); a timed-out card (denied); a refused **never** action shown as a short explanation, not a card.
7. **Open and Fill-in cards:** "Open Data model · AS_GSS_RATING selected"; "Fill in: add a secret for appian-dev"
   with the key filled and the value field empty and marked as typed by the person (D12).
8. **Read-only state** when the kill-switch is off: a banner in the drawer ("Copilot actions are off in Settings →
   Copilot; I can still answer") and no cards.
9. **Running in the background:** the person closes the drawer while a turn runs; the rail button shows a running dot
   and, at the end, a done dot (reusing Phase 60's chat notice look).

## 3. Quality bar

AA contrast in every theme × mode pair; keyboard-only path through every card (Tab order, Enter / Esc); focus returns
to the launcher on close; screen-reader names for the launcher, the drawer region and every card button; the drawer
does not cover the bell (bottom-right) and the bell moves left of the drawer when docked.

## 4. Done when

The user has approved a revision; the As built records the revision and every detail 61-17, 61-21 and 61-22 must
copy (drawer min/max/default width, breakpoints, card anatomy, token names, the exact strings).

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-068", "ADR-097"]
lessons  = ["L-090", "L-123", "L-129", "L-144"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-01-findings.md", "tracker:specs/phase-61-data-model-and-app-copilot/61-02-api-and-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-03-chat-mockup.md"]
upstream = ["61-02"]
```
