# 61-21 — Web: the copilot drawer

> **Status:** SPEC-DRAFTED 2026-12-31; **folded 2026-12-31** with 61-04's approved revision 4 (Floating, D23) and
> 61-02's As built. Repo: genesis (`web/src/features/copilot/` new, `web/src/shared/layout/AppShell.tsx`, `Rail`,
> `shell-hotkeys.ts`, `bottom-bar.ts`, `web/src/features/chat/` hosts, `web/src/features/notifications/`). Parent:
> `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-20 (S18). Implements D3, D5, D6, D23
> and D14 (7), (9). **The home of every measure and string is 61-04's As built** ("What 61-21 copies: the drawer
> frame", "What 61-16 / 61-21 copy", "Every user-facing string"); open `dev-mockups/f-copilot-drawer.html` (rev 4,
> Floating) beside the work. Build the **Floating** look only.

## 1. Launcher and shortcut

- A rail item **first in the pinned group** (above Settings): `sparkles` 19 px over the label "Copilot"; tooltip "Ask
  the copilot about this page ⌘J" / "Close the copilot ⌘J"; `aria-expanded`, `aria-controls="copilot-drawer"`,
  `aria-keyshortcuts="Meta+J Control+J"`; open = the rail's active pill. Hidden on `/chat` and `/chat/:sessionId`.
- **Marks** while the drawer is closed, in this priority: **waiting** (a card waits; 10 px `bg-warning` dot) ›
  **running** (a 12 px spinning ring) › **done** (a reply ended unseen; Phase 60's 8 px `bg-rail-dot`). Each is in the
  launcher's name ("Copilot, waiting for your answer", "…a reply is running", "…a new reply"). Opening clears done.
- ⌘J / Ctrl-J toggles (`shell-hotkeys.ts`, `preventDefault`; nothing on the Chat page). Opening focuses the composer;
  closing returns focus to the launcher. In 61-23, check no macOS Chrome / Edge / Firefox binding takes ⌘J first.

## 2. The drawer frame (61-04 table)

- **Width:** default 420 px, min 360, max 640; a docked drawer never leaves the page under 480 px (max = min(640,
  frame − 72 rail − 248 panel if inline − 480)). Width and open state in `localStorage` (`genesis.copilot.drawer`).
- **Floating:** the panel sits 8 px in from every edge of its column (column = width + 16); `bg-surface-1`, `border`,
  `rounded-2xl`, `shadow-e3`; the column behind it `bg-bg` docked, transparent over the scrim.
- **Docked from a 1200 px frame width**; below, an **overlay** over `bg-scrim` (width clamp(stored, 360, min(480,
  frame − 72 − 24 − 16)), no resize handle), `role="dialog"` `aria-modal="true"` `aria-label="Copilot"`, Tab trapped.
  Docked: `<aside aria-label="Copilot">`, `inert` while closed. The context panel's own breakpoint stays 1100 px.
- **Header** 56 px: a 28 px `sparkles` tile, the title (auto title, "New chat" when empty), the subtitle "Copilot ·
  follows you across pages" / "Copilot · read-only"; icon buttons in order **New chat · Open in Chat page · More ·
  Close** (names and icons per 61-04); ⋯ = "Turn time limit…" (Phase 60's picker) and "Actions in this chat" (61-22).
- **Resize handle:** 8 px hit area, `role="separator"` with `aria-valuenow/min/max` and "N pixels wide", focusable;
  ←/→ ±16 (Shift ±64), Home / End, Enter or double-click = 420; no width animation while dragging.
- **Motion:** width and overlay on `--spring-panel`, the scrim fades 200 ms, cards `--spring-pop`; all off under
  reduced motion. **Bell and toasts:** `right = column + 20 px` while the drawer is open, docked or overlay.
- **Esc:** closes the overlay, **never a docked drawer, and never answers a card**; an open menu, sheet, picker or
  dialog takes Esc first (`data-esc-layer`). A card never takes focus when it arrives.

## 3. The conversation that follows the person (D3)

- The drawer's session id persists in `localStorage`. On first open, or when that session no longer exists, the drawer
  creates a session with `POST /chat/sessions` in mode `copilot`, or `read_only` when `GET /config/copilot` says the
  kill-switch is off (umbrella §10 (4)).
- The drawer lives in `AppShell`, outside the routed outlet, so navigation never remounts the thread and a running turn
  keeps streaming (ADR-100, the one `chatLive()` socket).
- **New chat** creates a new session; the toast "Started a new chat" / "The last one is in the Chat page's list. “Allow
  for this chat” ended with it." **Open in Chat page** opens the same session at `/chat/<id>` and closes the drawer;
  there the session row carries a `sparkles` mark.
- The thread is `ChatThread` with a new `chrome="drawer"`, D's look with 61-04's changes: the tool line's server ·
  duration move into its details; the reply footer has only **Copy** (`fg-muted`); the user bubble's max width 88 %;
  **no rerun actions — no regenerate, rewind or fork** (D23; the Chat page has them); quote, queue, steer and Stop stay.
- The composer: placeholder "Ask about this page, or ask for a change…", name "Message the copilot", hints "↵ send ·
  ⇧↵ new line · ⌘J close"; the model button hides while busy or under 420 px; it attaches `useCurrentPageDescription()`
  to every send and queue (61-16 §3). The working strip adds "Keeps running if you close this", and while a card waits
  shows "Waiting for your answer · on the card above".

## 4. Page awareness, read-only, empty state (61-04)

- **The page line** (`pageLine()`, 61-16 §2a) above the composer and under each sent message: `map-pin`, one truncated
  line, sr-only "The copilot sees: ", the title per 61-04.
- **"What the copilot sees":** under a sent message with `meta.page`, the toggle opens "Sent with this message" with a
  Summary | JSON switch (Summary rows Page, Address, Tab, Filters, Selected, the rows' label, Notes, Trimmed to fit) and
  the footnote. Shown in the drawer and on the Chat page.
- **Read-only** (kill-switch off): the `role="note"` info banner "Copilot actions are off in **Settings → Copilot**; I
  can still answer." with its link; no confirm, Open or Fill-in card; the page line still shows.
- **Empty drawer:** the 44 px `sparkles` tile, "Ask about this page, or ask Genesis to do something", the two-line
  promise (read-only variant), and up to three chips from the page's registry `suggestions` (61-16 §1) that fill the
  composer.

## 5. Running in the background (D23)

Closing the drawer never stops a turn. A reply that ends while the drawer is closed gets **only the done mark** — the
Phase 60 chat notice (toast and bell entry) is suppressed for the drawer's own session; every other chat keeps its
notices. A polite live region announces "The copilot finished a reply." once.

## 6. Tests and gates

- Vitest: launcher visibility per route, its marks and names in priority order; ⌘J and the Esc rules (overlay only,
  layers first, never a card); persistence of width, open state and session id; the width clamps; session creation in
  each kill-switch state; navigation keeps the same thread mounted (a running turn's frames keep arriving); New chat and
  its toast; Open in Chat page; no rerun actions in `chrome="drawer"`; the page line; "What the copilot sees"; the
  suggestion chips; the notice suppression for the drawer session only; jest-axe (region, dialog, focus trap, focus
  return, the separator).
- **Real-browser probes** (ports of 61-04's `geometry.cjs`, `keyboard.cjs`, `contrast.cjs`, `motion.cjs`; L-090,
  L-143): 1024 / 1280 / 1440 / 1920 × Light / Dark × default / min / max width — dock vs overlay at 1200, the page ≥
  480 px, the bell clear, the header and send fit; keyboard resize and drag; contrast in all 7 colour themes × Light /
  Dark (the mockup's 109 pairs are the bar); reduced motion → 0 animations; the transcript's follow (60-09) holds in the
  drawer while streaming. Record the numbers.
- Gates: web gates; build + `web/static/` (L-089, L-030).

## 7. Done when

On every page the drawer opens by button and shortcut, keeps one conversation across navigation, sends the page with
each message, and matches the approved revision 4 at all four widths in both themes.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["web-shell", "chat"]
adrs     = ["ADR-098", "ADR-100"]
lessons  = ["L-069", "L-089", "L-090", "L-094", "L-123", "L-137", "L-138", "L-143", "L-144"]
code     = ["genesis/web/src/features/copilot/**", "genesis/web/src/shared/layout/**"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-04-mockup-copilot-drawer.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-09-web-transport-and-transcript.md"]
upstream = ["61-04", "61-16", "61-20"]
```
