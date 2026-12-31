# 61-21 — Web: the copilot drawer

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`web/src/features/copilot/` new, `web/src/shared/layout/AppShell.tsx`,
> `Rail`, `shell-hotkeys.ts`, `bottom-bar.ts`, `web/src/features/chat/` hosts). Parent:
> `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-20 **and the user's approval of
> 61-04** (S18, D11). Implements D3, D5, D6 and D14 (7), (9). Copy every detail from the approved 61-04 revision.

## 1. Launcher and shortcut

- A copilot button in the rail's pinned group (beside Settings, theme, account), with its tooltip "Copilot (⌘J)";
  hidden on `/chat` and `/chat/:sessionId`.
- ⌘J / Ctrl-J toggles the drawer (`shell-hotkeys.ts`, `preventDefault`); Esc closes it when it is an overlay. Check in
  61-23 that no browser binding on macOS Chrome / Edge / Firefox swallows ⌘J first; if one does, the mockup's fallback
  key is used and recorded.

## 2. The drawer

- **Docked** at or above the mockup's breakpoint: `AppShell` gains a right column; the page narrows beside it; a drag
  handle resizes between the mockup's min and max; width and open state persist in `localStorage`
  (`genesis.copilot.drawer`). **Overlay** below the breakpoint, with a scrim; focus is trapped while open and returns
  to the launcher on close.
- The notification bell and the bottom bar move left of a docked drawer (`bottom-bar.ts`), never under it.
- Region name "Copilot"; header: title, New chat, Open in Chat page, the ⋯ menu (turn limit as on the Chat page;
  "Actions in this chat" from 61-22).

## 3. The conversation that follows the person (D3)

- The drawer's session id persists in `localStorage`. On first open, or when that session no longer exists, the drawer
  creates a session with `POST /chat/sessions` in mode `copilot`, or `read_only` when `GET /config/copilot` says the
  kill-switch is off (umbrella §10 (4)).
- Navigation never remounts the thread: the drawer lives in `AppShell`, outside the routed outlet, so a running turn
  keeps streaming across pages (ADR-100, the one `chatLive()` socket).
- **New chat** creates a new session (grants end with the old one, D14 (3)); **Open in Chat page** navigates to
  `/chat/<id>` and closes the drawer. Drawer sessions are ordinary sessions listed on the Chat page, with auto titles.
- The thread is `ChatThread` with a new `chrome="drawer"`: the Chat page's features (copilot cards, launch dialog,
  edit, regenerate, rewind, fork, quote, queue, Stop) in the drawer's width; no session list.
- The composer hosted here attaches `useCurrentPageDescription()` to every send and queue (61-16 §3).

## 4. Page awareness and the read-only state

- A quiet line above the composer: "On: <title> · <one fact>" from the current description (updates on navigation).
- **"What the copilot sees":** a disclosure on each user message that has `meta.page`, showing the stored description
  as readable fields (shown in the drawer and on the Chat page).
- Kill-switch off: the drawer's banner from the mockup; no action cards appear because the session is read-only.

## 5. Running in the background

Closing the drawer never stops a turn. The launcher shows a running dot while the drawer's session has a turn, and a
done dot when it ended unseen (the Phase 60 chat-notice state for that session); opening the drawer clears it.

## 6. Tests and gates

- Vitest: launcher visibility per route; ⌘J and Esc; persistence of width, open state and session id; session creation
  in each kill-switch state; navigation keeps the same thread mounted (no remount, a running turn's frames keep
  arriving); New chat; Open in Chat page; the page line; "What the copilot sees"; the dots; jest-axe (region, focus
  trap, focus return).
- **Real-browser probes** (L-090, L-143): widths 1024, 1280, 1440, 1920 in Light and Dark — the page and the drawer
  side by side without overlap, the bell clear of the drawer, the transcript's follow behaviour (60-09) holds inside
  the drawer during a streaming turn; record the numbers.
- Gates: web gates; build + `web/static/` (L-089, L-030).

## 7. Done when

On every page the drawer opens by button and shortcut, keeps one conversation across navigation, sends the page with
each message, and matches the approved mockup at all four widths in both themes.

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
