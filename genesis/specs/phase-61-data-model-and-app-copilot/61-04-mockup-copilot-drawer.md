# 61-04 — Mockup: the copilot drawer and its cards (Genesis kit, user-approved)

> **Status:** **APPROVED** — revision 4 approved by the user on 2026-12-31 ("everything looks good and i select the
> floating option"); built 2026-12-31 by genesis-dev, project-tracker only (`genesis/dev-mockups/`). Rev 4 is the
> reference for 61-17, 61-21 and 61-22. Parent: `specs/phase-61-data-model-and-app-copilot.md`. Shapes come from 61-02
> §4–§5 (three proposed additions in the As built).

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

> **Status:** revision 4 built and **approved by the user on 2026-12-31** with the **Floating** drawer look. genesis-dev,
> project-tracker only; no genesis code changed. No genesis-review: the user reviewed in a browser (as 60-03).

### How to open it

Open `/Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/f-copilot-drawer.html` in a browser (`file://`
works; it loads React, Babel, Tailwind and fonts from CDNs, so it needs internet access). It is also the first card of
`dev-mockups/index.html` ("Phase 61 · 61-04 · F · Copilot drawer"). The **Mockup** button (bottom left, beside the rail)
opens the controls:

| Control | What it does |
|---|---|
| Theme | Light / Dark (the kit's store; shared with the other mockups). |
| Colours | The seven colour themes of `themes.ts`. |
| Motion | On / Reduced; the first visit follows the OS setting. |
| Drawer look | **Floating (approved)**, then Glass, Page, Raised, Tinted, kept for reference only (§ Revisions). |
| Host page | Schedules (the filter chips change the description), Data model (a stand-in; click a table to select it), Run detail, Chat page (no launcher; ⌘J does nothing). |
| Width | Window / 1024 / 1280 / 1440 / 1920: the app frame's width (wider than the window scrolls). |
| Copilot actions | On / Off (the kill-switch): Off opens the drawer read-only, with the banner and no cards. |
| State | Follows you · Edit card · Always asks · Implementation · Timed out · Never · Open + Fill in · Background · Audit · New chat. Picking one sets its host page and reopens the drawer. |
| Buttons | Replay state; Open / Close drawer; "Go to the Data model" (Follows you only). The note under them says what to try and shows "Docked · N px" or "Overlay · N px". |

### Files

| File | What |
|---|---|
| `dev-mockups/f-copilot-drawer.html` | New: the mockup (one page, React 18 + Babel standalone, the shared kit). |
| `dev-mockups/index.html` | Adds the "Phase 61 · 61-04 · F · Copilot drawer" section with a live preview frame, above Phase 60's. |
| `specs/phase-61-…/evidence/61-04/` | Probe scripts `shots.cjs`, `contrast.cjs`, `geometry.cjs`, `keyboard.cjs`, `motion.cjs`, `looks.cjs` (they write `/tmp/61-04/`; screenshots are never committed), and the final results `contrast-floating.{txt,json}`, `geometry-floating.txt`, `keyboard.txt`, `motion.txt`. |

**No kit change** (`dev-mockups/shared/` is 61-03's). Page-local instead, for 61-21 to take into the app where it
needs them: a copy of mockup D's three springs (61-03 adds the same values to the kit); the drawer frame, resize-handle,
tooltip and bell-slide styles; the drawer-look variables (`--drawer-bg`, `--drawer-head`, `--drawer-outer`); a `card`
button size (h-8, px-2.5, 12.5 px); a `neutral` Badge tone (`bg-surface-2 text-fg-muted`). The transcript pieces
(inline markdown, streamed text, tool lines and groups, thinking, copy, menu, limit picker, working strip, composer)
are mockup D's code copied as it is, with the changes listed under Decisions.

### Revisions

| Rev | Date | What changed |
|---|---|---|
| 1 | 2026-12-31 | First build: all of §2 on four host pages, every state, the probes. Before review: default width 400 → 420 (the edit card's three buttons wrapped at 400), the denied/timed-out card edge `border-strong` → `fg-subtle` (1.3:1 → ≥ 4.99:1), the overlay `<aside role=dialog>` → `<div role=dialog>` (axe), the audit list made focusable (axe), the sent message's page line on its own row. |
| 2 | 2026-12-31 | User: the drawer had the page's colour, so it was hard to tell apart. Added Mockup → Drawer look with four looks: Page (rev 1), Raised (surface-1, `border-strong` edge, a left shadow in `--scrim`), Tinted (Raised with the header on `grad-brand-soft`), Floating (a surface-1 card inset 8 px). |
| 3 | 2026-12-31 | User: try a transparent, more modern, slightly tinted look. Added Glass (Fluent in-app Acrylic and Apple Liquid Glass: a 10 %/16 % brand-tinted surface at 76 %/72 % opacity, blur 24 px, saturate 1.6, a lit top line; a solid fallback for `prefers-reduced-transparency` / `prefers-contrast: more`; a brand/info glow behind the docked panel). Its first contrast run failed the reply footer (D's `fg-subtle`, 3.76:1), so the drawer footer is `fg-muted`. |
| 4 | 2026-12-31 | **Approved.** The user chose **Floating**; it became the default look. Nothing else changed. |

**Approved revision:** **4**, approved by the user on 2026-12-31 ("everything looks good and i select the floating
option"), with every design choice presented with rev 1 as it stands (§ Decisions). The other looks stay in the file
for reference only; 61-21 builds Floating alone.

### What it shows (§2 → where)

1. **Launcher:** the rail's pinned group, first, above Settings: `sparkles` over the label "Copilot". Hover or focus shows
   the tooltip. Hidden on the Chat page host.
2. **Docked drawer** at 1280 / 1440 / 1920 (the page narrows beside it), with the resize handle and the remembered
   width. **Overlay** at 1024, with the scrim; Esc, a scrim click or ⌘J closes it.
3. **Header:** title (auto title, "New chat" when empty), New chat, Open in Chat page, ⋯ (Turn time limit…, Actions in
   this chat → the audit sheet), Close.
4. **Page awareness:** the page line above the composer, and under every sent message with its "What the copilot
   sees" disclosure (Summary or JSON of the stored `PageDescription`).
5. **Follows you:** State "Follows you". The first message is stored with Schedules. Go to the Data model and send: the
   new message carries the Data model line and the first keeps "On: Schedules" (`keyboard.cjs` § 5 checks both).
6. **Confirm cards:** Edit card (Nightly sync to 02:00), Always asks (delete "Vendor debriefs"), Implementation
   (GNS_000142, with the lane dialog's wording and the rollback document link), Timed out (Weekly regression), Never
   (sign out of Kiro, update Genesis: a short explanation, no card). The Audit state also shows resolved cards: allowed
   once, allowed for this chat, allowed by the chat's grant (with a 409 failure), denied, timed out.
7. **Open and Fill-in cards:** State "Open + Fill in". Open moves the host to the Data model with AS_GSS_RATING
   selected only when clicked. "Open the form" opens the Add-a-secret form with the server and key filled in and the
   value empty and focused. The reply explains the refusal first.
8. **Read-only:** Copilot actions → Off. The banner and words-only answers; no confirm, Open or Fill-in card.
9. **Background:** State "Background". Close the drawer while the reply runs (about 8 s): the launcher shows the spinning
   ring, then the done dot. With a card waiting it shows the amber dot. Opening clears it.

### What 61-21 copies: the drawer frame

| Item | Value |
|---|---|
| Width | default **420 px**, min **360**, max **640**; a docked drawer never leaves the page under **480 px** (max = min(640, frame − 72 rail − 248 panel if inline − 480)). Remembered in localStorage (width and open state, D5). |
| Floating inset | the panel sits **8 px** in from every edge of its column: the column is width + 16. The bell and toasts move to `right = column + 20 px`. |
| Dock breakpoint | **docked from 1200 px** frame width; below that, an **overlay** of the same panel over `bg-scrim`, width clamp(stored, 360, min(480, frame − 72 − 24 − 16)); no resize handle in the overlay. The context panel's own breakpoint stays 1100 px (`OVERLAY_BELOW`). |
| Panel | `bg-surface-1`, `border border-border`, `rounded-2xl` (22 px), `shadow-e3`; the column behind it is `bg-bg` docked and transparent over the scrim. Transcript `px-4 pt-4`, turns `space-y-5`, reply bodies indented `pl-7` (D). |
| Header | 56 px (`h-14`), `border-b border-border`, transparent. A 28 px tile `bg-primary-subtle text-primary-on-subtle` with `sparkles`; title 14 px semibold `text-fg`; subtitle 11.5 px `text-fg-muted`. Icon buttons 28 px `text-fg-subtle`, hover `bg-surface-2`, in this order: New chat (`message-square-plus`), Open in Chat page (`square-arrow-out-up-right`), More (`ellipsis`), Close (`x`). |
| ⋯ menu | D's menu: "Turn time limit…" (`timer`, hint "4 h"; opens D's picker), "Actions in this chat" (`clipboard-list`, hint = row count). |
| Resize handle | an 8 px hit area on the column's left edge, `role="separator"`, `aria-orientation="vertical"`, `aria-valuenow/min/max`, `aria-valuetext="N pixels wide"`, focusable. Hover, focus or drag: a 2 px `bg-primary` line and a `grip-vertical` grip (`bg-surface-1 border-border shadow-e2`). ←/→ ±16 px (Shift ±64), Home = min, End = max, Enter or double-click = 420. No width animation while dragging. |
| Motion | docked width and overlay slide on D's `--spring-panel` (461 ms); the scrim fades in 200 ms; cards use D's `pop-in` (`--spring-pop`); disclosures D's `--spring-disclose`. All off under reduced motion (`motion.cjs`). |
| Composer | D's composer; placeholder "Ask about this page, or ask for a change…"; aria-label "Message the copilot"; the model button hides while busy or when the panel is under 420 px; the hint row is "↵ send · ⇧↵ new line · ⌘J close". The page line sits between the working strip and the composer box. |
| Working strip | D's, with "Keeps running if you close this". While a card waits: `lock-keyhole` `text-warning`, "Waiting for your answer" · "on the card above", no sheen. |
| Launcher | a rail item first in the pinned group; `sparkles` 19 px, label "Copilot" 10.5 px; `aria-expanded`, `aria-controls="copilot-drawer"`, `aria-keyshortcuts="Meta+J Control+J"`, `aria-describedby` the tooltip; open = the rail's active pill (`--rail-active`). Tooltip: surface-1, border, `shadow-e2`, 12 px `text-fg`, to the right of the rail. |
| Launcher marks | only while the drawer is closed, in this priority: **waiting** (a card waits) = 10 px `bg-warning` dot, `ring-2 ring-rail`; **running** = a 12 px spinning ring `border-2 border-rail-on border-t-transparent`; **done** (a reply ended unseen) = 8 px `bg-rail-dot` dot, `ring-2 ring-rail` (Phase 60's chat dot). Each is in the name (below). Opening clears done. |
| Keys and focus | ⌘J / Ctrl+J toggles (nothing on the Chat page). Opening focuses the composer; closing returns focus to the launcher. The overlay is `role="dialog"` `aria-modal="true"` `aria-label="Copilot"` and traps Tab; docked it is `<aside aria-label="Copilot">`, `inert` while closed. **Esc** closes the overlay, never a docked drawer, and never answers a card; an open menu, sheet, picker or dialog takes Esc first (`data-esc-layer`). A card never takes focus when it arrives. |
| Bell | `right = column + 20 px` while the drawer is open (docked or overlay), so it is never under it; 20 px otherwise. |

### What 61-22 copies: the confirm card and the audit sheet

A `run_action` call that asks is drawn **as its card**, never as a tool line plus a card. Anatomy, top to bottom:

| Part | Pending | Answered |
|---|---|---|
| Frame | `section role="group"`, `aria-labelledby` = title, `aria-describedby` = kicker; `rounded-xl border border-border border-l-4 bg-surface-1 shadow-e1`, `pop-in`. Edge: edit `border-l-warning`, always-asks `border-l-danger`. | Edge: allowed `border-l-success`; denied or timed out `border-l-fg-subtle`. |
| Kicker (11.5 px semibold) | edit: `lock-keyhole` `text-warning` + "Asks you first" `text-warning-on-subtle`; always-asks: `shield-alert` `text-danger` + "Always asks" `text-danger-on-subtle`. Right: "waits up to 10 min" `text-fg-muted`. | "Asked you first" / "Always asks", `text-fg-muted`, icon `text-fg-subtle`. |
| Title | `summary`, 14 px semibold `text-fg`. | same |
| Body (proposed `body`) | 13 px `text-fg-muted`; Implementation only: the lane dialog's paragraph. | under Details |
| Fields | `dl` on `bg-surface-2 rounded-lg`, 12.5 px; `dt text-fg-muted`, `dd text-fg`. | under Details |
| What changes | label "What changes" (11 px, uppercase, `text-fg-muted`); per row: label `text-fg-muted`, before `text-fg-muted line-through decoration-danger`, `arrow-right` `text-fg-subtle`, after in a chip `bg-success-subtle text-success-on-subtle`; sr-only "from" / "to". | under Details |
| Warnings | each: `triangle-alert` + text, `bg-danger-subtle text-danger-on-subtle`, 12.5 px medium. | under Details |
| Links | `file-text` + label `text-primary-on-subtle` (underline on hover) + meta `text-fg-muted`. | under Details |
| Answer row | `border-t border-border`, `role="group" aria-label="Your answer"`; buttons 32 px, 12.5 px, each `aria-describedby` the title. **Edit:** "Allow once" (primary, `check`) · "Allow for this chat" (outline) · "Deny" (outline). **Always-asks:** "Allow" (`bg-danger text-primary-fg`, `check`) · "Deny". Nothing is focused for you. Note (11.5 px `text-fg-muted`) below. | replaced by the decision line (`role="status"`, `tabIndex=-1`; focus moves there after an answer), the outcome line and a "Details" toggle. |

Decision lines (12.5 px `text-fg-muted`, icon first): allowed once / for this chat / by grant: `shield-check`
`text-success`; denied: `shield-x` `text-warning`; timed out: `timer-off` `text-fg-subtle`. Outcome: `loader`
`text-primary` "Running…", then `circle-check` `text-success` "Done · {text}", or `circle-x` `text-danger` + "Failed ·
{status}" in `text-danger-on-subtle` + " · {text}". The copilot's follow-up text comes after the card (allowed: what
happened; denied: "OK, I left it at 01:00.").

**Audit sheet** (⋯ → Actions in this chat): it covers the drawer body (`bg-surface-1`, `pop-in`), with a back button
"Back to the chat (Esc)", the title "Actions in this chat" (focused on open) and "N actions". The list is focusable,
`aria-label="Actions, newest last"`. Each row: an icon per decision (as the decision lines; waiting `lock-keyhole`
`text-warning`), the summary 13 px `text-fg`, a meta line 11.5 px `text-fg-muted` (time · Badge "Edit" `neutral` or
"Always asks" `danger` · the decision text · "Done · 200" or "Failed · 409" in `text-danger-on-subtle`), then the
`action_id` in 11 px mono `text-fg-muted`. Footer: the chat's grants, then "Every request is kept: …". Esc closes it.

### What 61-17 copies: Open and Fill-in cards

- **Open:** `rounded-xl border border-border bg-surface-1 shadow-e1 p-3`, one row: a 36 px tile `bg-primary-subtle
  text-primary-on-subtle` with `arrow-up-right`; kicker "Open a page" (11 px semibold `text-fg-muted`); the label
  without its leading "Open " (13.5 px medium `text-fg`); `href` in 11 px mono `text-fg-muted`, truncated with a title;
  an outline "Open" button (`arrow-right`) whose name is the full `label`. Docked, the drawer stays open; in the
  overlay it closes so the page shows.
- **Fill in:** the same frame; tile `text-cursor-input`; kicker "Fill in a form"; the label without "Fill in: ",
  sentence-cased. Then a `dl` on `bg-surface-2` with one row per `FormEntry.fields`: a filled field shows the value
  in mono `text-fg` + "filled in" (11 px `text-fg-muted`); a `secret` field shows a dashed `border-border-strong` box,
  `key-round` `text-fg-subtle`, "Empty · you type this; the copilot never sees it" `text-fg-muted`. A primary "Open the
  form" button (`text-cursor-input`, name "Open the form: {label without 'Fill in: '}") and the note "Nothing is saved
  until you press Save in the form."
- **The form it opens** (the existing form, pre-filled): pre-filled labels carry a tag "filled in by the copilot"
  (`sparkles`, `bg-primary-subtle text-primary-on-subtle`, 10.5 px); the secret value field is empty, focused and
  labelled "Value · you type this"; the note "The copilot filled in the server and the key name. It never sees what you
  type here."; Save stays disabled until a value is typed; closing returns focus to "Open the form".

### What 61-16 / 61-21 copy: page awareness, read-only, new chat

- **Page line** (above the composer and under each sent message): `map-pin` 14 px `text-fg-subtle`, text 11.5 px
  `text-fg-muted`, one line, truncated; sr-only prefix "The copilot sees: "; title "Sent with your next message, so the
  copilot knows the page you are on". Format "On: {title} · {what is on it} · {the one filter or selection}", e.g.
  "On: Schedules · 14 schedules · filter: failing", "On: AS GSS Full Application · Data model · 92 tables ·
  AS_GSS_RATING selected" ("· group by: Connection" when nothing is selected), "On: Run r-5133 · Story design analysis ·
  done · Flow tab". The line is a function of the `PageDescription` (61-16 decides where the "what is on it" phrase
  comes from; the mockup builds it per page).
- **Under a sent message:** the page line on its own row, then the time and a "What the copilot sees" toggle (`scan-eye`,
  chevron; 11.5 px medium `text-fg-muted`). Open: a `bg-surface-1 border-border rounded-xl shadow-e1` box "Sent with
  this message" with a Summary | JSON switch. Summary rows: Page (title + `page_id` mono), Address (`path`), Tab,
  Filters ("key: value · …"), Selected ("nothing" when empty), the rows' label ("{total} · listed: first 4 +N more"),
  Notes, "Trimmed to fit" ("yes (over 4 KB; the rest is fetched on request)" / "no"). JSON: the stored object,
  coloured as D's JSON. Footnote: "Ids, names and filters only: no page text, no screenshot, no secret values. The
  copilot reads anything else through its read actions."
- **Read-only** (kill-switch off): subtitle "Copilot · read-only"; a banner under the header, `role="note"`, `border-l-4
  border-l-info bg-info-subtle`, `info` `text-info`, text `text-fg`: "Copilot actions are off in **Settings → Copilot**;
  I can still answer." (the link `text-info-on-subtle`, underlined). Answers say how to do it by hand; no confirm,
  Open or Fill-in card. The page line still shows.
- **New chat:** the old chat goes to the Chat page's list and its grants end (toast "Started a new chat" / "The last one
  is in the Chat page's list. “Allow for this chat” ended with it."). The empty drawer shows a 44 px `sparkles` tile,
  "Ask about this page, or ask Genesis to do something", "I can see the page you're on. Anything that changes Genesis
  asks you first." (read-only: "I can see the page you're on and answer; actions are off."), and three question chips
  for the page (rounded-full, `border-border bg-surface-1 text-fg-muted`) that fill the composer.
- **Open in Chat page:** opens the same session on the Chat page, where the launcher is hidden and the session row
  carries a `sparkles` mark (a copilot chat).

### Every user-facing string

- **Launcher:** label "Copilot"; names "Copilot", "Copilot, a reply is running", "Copilot, a new reply", "Copilot,
  waiting for your answer"; tooltip "Ask the copilot about this page ⌘J" / "Close the copilot ⌘J".
- **Header:** "New chat" (empty title), subtitles "Copilot · follows you across pages" / "Copilot · read-only"; button
  names "New chat", "Open in Chat page", "More", "Close copilot (⌘J)"; menu "Turn time limit…", "Actions in this chat";
  region name "Copilot"; handle "Resize the copilot", "{N} pixels wide", title "Drag to resize · ←/→ with the keyboard ·
  double-click for the default width".
- **Composer:** "Ask about this page, or ask for a change…", "Queue a message for after this turn…", "Steer the running
  turn…"; "Message the copilot"; hints "↵ send", "⇧↵ new line", "⌘J close"; strip "Working", "Keeps running if you
  close this", "Waiting for your answer", "on the card above"; toasts "Queued" / "It sends when this turn ends, with
  the page you are on then.", "Steered into the running turn" / "Kiro reads it at its next step."
- **Cards:** "Asks you first", "Always asks", "waits up to 10 min", "Asked you first", "What changes", "Allow once",
  "Allow for this chat", "Deny", "Allow", "Your answer"; notes "“Allow for this chat” lets the copilot {action_label,
  lower-cased} again without asking, until you start a new chat. Nothing changes until you answer." and "This one asks
  every time and can't be allowed for the chat. Nothing changes until you answer; no answer in 10 minutes counts as
  Deny."; decisions "Allowed once by you · {HH:MM}", "Allowed for this chat by you · {HH:MM} · “{action_label}” won't
  ask again until New chat", "Allowed by your “Allow for this chat” · {HH:MM}", "Denied by you · {HH:MM} · nothing
  changed", "No answer in 10 minutes, so it was denied · {HH:MM} · nothing changed"; outcomes "Running…", "Done ·
  {text}", "Failed · {status} · {text}"; "Details". Warnings come from the catalog: "This can't be undone.", "This
  writes to the live dev app." The Implementation body is the lane dialog's text verbatim ("Moving this ticket into
  Implementation runs the unattended workflow that applies every object change in the design to the dev environment —
  it reverifies the design against the Technical Design, snapshots a rollback document, implements each object, then
  verifies and heals. When it finishes, the card advances to Code Review."); link "Rollback document" · "on the story
  page; written before the first change".
- **Open / Fill in:** "Open a page", "Open", "Fill in a form", "filled in", "Empty · you type this; the copilot never
  sees it", "Open the form", "Nothing is saved until you press Save in the form."; form "filled in by the copilot",
  "Value · you type this", "The copilot filled in the server and the key name. It never sees what you type here."
- **Audit:** "Actions in this chat", "{N} action(s)", "Back to the chat (Esc)", "Actions, newest last", "Edit", "Always
  asks", "Allowed once by you", "Allowed for this chat by you", "Allowed by this chat's grant", "Denied by you", "No
  answer · denied", "Waiting for you", "Done · {status}", "Failed · {status}", "The copilot has not asked to change
  anything in this chat.", "Allowed for this chat: {labels}. Ends when you start a new chat.", "Nothing is allowed
  for this chat; every change asks you.", "Every request is kept: what was asked, your answer and what happened."
- **Page awareness, read-only, new chat:** as listed in the section above.
- **Live region (polite, once):** "The copilot finished a reply.", "Allowed: {summary}", "Denied: {summary}. Nothing
  changed."

### Probes and results (revision 4, Floating)

All in Chromium (Playwright 1.59.1 from playwright-appian), from `evidence/61-04/`; results in `/tmp/61-04/`, the final
ones copied next to the scripts.

| Probe | What it checks | Result |
|---|---|---|
| `shots.cjs` | every State at 1440 and 1024, actions on and off: no page error; screenshots | PASS, 0 errors |
| `contrast.cjs floating` | 60-03's method (rendered colours, each background composited over its ancestors, L-123) on every marked element and every drawer button, in 9 scenes × 7 colour themes × Light/Dark; text 4.5:1, icons, dots, edges and the focused resize line 3:1. For a translucent panel it composites over each backdrop that can show through and keeps the worst. | **109 pairs, all PASS** (`contrast-floating.txt`) |
| `geometry.cjs floating` | 1024/1280/1440/1920 × 4 states × Light/Dark × default/min/max width: dock vs overlay, the page ≥ 480 px, the bell never under the drawer, nothing spills past the panel, the answer row on one line (not at min), header and send fit; keyboard resize, drag and the remembered width | **96 cases + resize, all PASS** (`geometry-floating.txt`) |
| `keyboard.cjs` | Enter on the launcher, Tab to every card button in order, Enter answers and focus lands on the decision; ⌘J and Esc close with focus on the launcher; the overlay traps Tab; Esc closes a menu first; Allow/Deny only on always-asks; no card for never or read-only; the follow-you flow; Open and Fill in; the launcher's names; the audit sheet; New chat; Chat page; axe-core 4.9.1 on every state at 1440 and 1024 in both themes | **85 checks, all PASS** (`keyboard.txt`) |
| `motion.cjs` | running animations during a reply and while opening/closing: Motion on, the Reduced control, the OS setting | 5 / 13 / 13 with Motion on; **0 / 0 / 0** with either reduced setting |
| `looks.cjs` | screenshots of the five looks and the page-to-drawer colour step | Floating: surface-1 on bg, 1.08:1 light, 1.06:1 dark, plus the border and e3 shadow |

Selected contrast minima (lowest over the seven themes; the full table is `contrast-floating.txt`):

| Pair | Need | Light | Dark |
|---|---|---|---|
| Card kicker text / icon | 4.5 / 3 | 6.36 / 4.92 | 6.36 / 4.99 |
| Card edge: edit pending / always-asks pending | 3 | 4.92 / 6.47 | 7.24 / 5.45 |
| Card edge: allowed / denied / timed out | 3 | 5.02 / 5.87 / 5.87 | 7.19 / 4.99 / 4.99 |
| Before / after chip / warning | 4.5 | 7.98 / 5.48 / 6.86 | 7.99 / 6.44 / 5.30 |
| Link (Rollback document) | 4.5 | 6.82 (ocean) | 7.51 (appian) |
| "Allow once" (primary) / "Allow" (danger) | 4.5 | 5.36 (ocean) / 6.47 | 6.68 / 5.80 |
| Decision icons: allowed / denied / timed out | 3 | 5.02 / 4.92 / 5.87 | 7.19 / 7.24 / 4.99 |
| Page line / "What the copilot sees" / footer | 4.5 | 7.98 / 7.98 / 7.98 | 7.99 / 7.99 / 7.99 |
| Fill card "you type this" / Open card href | 4.5 | 7.05 / 7.98 | 7.38 / 7.99 |
| Read-only banner: edge / icon / link | 3 / 3 / 4.5 | 7.58 / 6.30 / 7.71 | 7.02 / 5.40 / 6.42 |
| Launcher icon / label / tooltip | 3 / 4.5 / 4.5 | 7.58 / 6.87 (ocean) / 17.88 | 8.13 / 7.32 (ocean) / 16.14 |
| Marks: running ring / done dot / waiting dot (vs rail) | 3 | 15.87 / 7.16 (appian) / 3.22 (ocean) | 17.61 / 7.63 / 6.98 |
| Resize line, focused | 3 | 4.95 (ocean) | 6.68 |

The waiting dot in light Ocean (3.22:1) is the thinnest margin; it is also in the launcher's name.

### Decisions and deviations

- **No ADR deviation.** Tokens only (ADR-097): every painted colour is a token or a `color-mix` of tokens; the one
  literal is D's `#000` in a `mask-image` (alpha only). ADR-093: no native select or dialog (D's menus and pickers).
  ADR-068: the Implementation card keeps the lane dialog's wording and its blanket-approval meaning; it adds the
  rollback document link (§10 (2)).
- **Approved with rev 1's open choices as they stand:** the sizes above; the launcher's `sparkles` icon, place and
  tooltip; the **waiting** mark (an addition to §2 item 9); Esc never answers a card and does nothing docked; Allow
  left of Deny on both tiers; answered cards collapse behind Details; Open closes the overlay but not a docked drawer;
  a reply that ends unseen gets only the done dot (no toast or bell entry); no rerun actions (regenerate, rewind, fork)
  in the drawer (Open in Chat page has them).
- **Changes to mockup D's look inside the drawer:** the tool line's server · duration column moves into the details
  (narrow panel); the footer has only Copy, and its text is `fg-muted` instead of `fg-subtle` (needed on Glass, kept
  in the approved file); the composer hides the model button while busy or under 420 px, and its hints are "↵ send ·
  ⇧↵ new line · ⌘J close"; the user bubble's max width is 88 % instead of 80 %. Everything else is D's.
- **Proposed contract additions for 61-02 to fold in** (61-02 is not built yet; the mockup's dummy data carries them,
  marked "PROPOSED"):
  1. `ActionCard.action_label: str` — the catalog row's plain name ("Change a schedule"). The "Allow for this chat"
     note, the "won't ask again" decision line and the audit's grant footer need it; the card has only `action_id`.
  2. `ActionCard.body: str | null` — one paragraph of plain explanation. §10 (2) requires the lane dialog's wording on
     the Implementation card, and `warnings` is a list of short lines.
  3. `ActionCard.links[].meta: str | null` — a short note after a link ("on the story page; written before the first
     change"), because the rollback document does not exist until the run writes it.
- **Probe method for translucent surfaces:** compositing over ancestors misses what shows through a blurred panel;
  `contrast.cjs` composites such a panel over every backdrop it can have (the page, the docked glow, the scrimmed page)
  and keeps the worst. It found the footer failure on Glass that the ancestor-only method passed.

### Lesson candidates

- Measure a translucent surface's text against every backdrop that can show through it, not its ancestors: an
  ancestor-only contrast probe passed `fg-subtle` on the Glass drawer, and the backdrop-aware run measured 3.76:1
  (rev 3). Extends L-123.

### Code-map changes

- None (project-tracker mockup only).

## Context manifest

```toml
areas    = ["web-shell"]
adrs     = ["ADR-068", "ADR-097"]
lessons  = ["L-090", "L-123", "L-129", "L-144"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-01-findings.md", "tracker:specs/phase-61-data-model-and-app-copilot/61-02-api-and-contract.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-03-chat-mockup.md"]
upstream = ["61-02"]
```
