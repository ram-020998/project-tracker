# 60-11 — Web: composer, message actions, sessions, the turn-limit setting and notifications

> **Status:** SPEC-DRAFTED 2026-12-26. Repo: genesis (`web/src/features/chat/`, `web/src/features/settings/`,
> `web/src/features/notifications/`, the stage chat and Resolve hosts). Parent:
> `specs/phase-60-chat-reliability-and-experience.md`. Built by **genesis-dev** after 60-10 (S9). Visual reference: the
> approved 60-03 mockup, revision 1 (2026-12-27): the Steer | Queue SegmentedControl by the send button (send icon
> `corner-down-right` / `list-plus`), the quote card above the bubble (`text-quote`), and its other choices in 60-03's
> As built. Implements D4 items 9–13, 15, 16 and D10 (1)–(6), (9).
> **Read first: 60-08's As built "For 60-11"** (genesis `1cd7e70e`..`e6923f6d`):
> - Gate every action on `session.actions` (now with `title`); show `409 not_in_mode` and `409 turn_running` plainly.
> - Rewind returns `{text, quote}` for the composer; Edit's body is `{text}` (the quote comes from the original row;
>   images are not re-sent, so the editor says so); a version switch answers `{message}`.
> - **Fork is offered on replies only** (a fork at your own message, or inside an unanswered exchange, answers `404
>   message_not_found`); this replaces "Fork from here on any message" in §6.
> - Search answers `[{session_id, seq, title, snippet, ts}]` (a title hit points at the session's newest visible
>   seq); a quote of a message outside the session answers 404 and an excerpt over 500 characters 422 (cap it in the
>   composer); `@` files from `GET …/files`; pins by `PATCH {pinned}` with a list-item type added to
>   `web/src/types/chat.ts`.
> - The bell gets a tile for `source: "chat"` (`turn_done`, `turn_failed`); today they fall through `kindOf`'s default.
> - The quote prompt line reads "Quoting you, <time>:" for the agent's words and "Quoting me, <time>:" for the
>   person's (60-08 §5 as built); the quote card on screen still shows the author by name.
> **Read first: 60-09's As built "For 60-11"** (genesis `22aa31c7`..`661c5feb`):
> - Actions go through `chatLive()`: `send`, `stop(sid, force)`, `reread`, `showError`. Call `reread(sid)` after every
>   rewind, edit, regenerate, version switch or fork. Add continue, queue and Force stop on `chatWireApi` the same way,
>   showing errors with `showError`.
> - `useLiveTurn` gives `busy`, `running`, `stopping` (the server's `stop_state`), `steers`, `unread`, `draft`; the
>   queue is `SessionView.queue` (from `queue.changed` and the snapshot; nothing renders it yet).
> - A queued message's text stays on screen until its user row is read; make `settling` a list keyed by `turn_id` so
>   two turns ending within one round trip don't blink the first (review n7).
> - Wire `chatLive().ackNotification` to the gate and terminal cards (review n2: nothing acks today, so
>   `?unconsumed=true` returns every row each time).
> - Review n8: seed the announcer's seen errors with the keys present at mount, so an undismissed error is not
>   announced again on return.
> - Alt+↑/↓ steps turns only while focus is in the transcript (60-09: Option+↑ moves the caret in a text box on macOS);
>   ↑ recall in the composer is unaffected.
> **Read first: 60-10's As built "For 60-11"** (genesis through `a887aa3d`): pass `onChangeLimit` into `EndActions` (the
> limit card shows "Change turn time limit" only when it is given); add the §2 copy menu to `TurnFooter` (it has none
> yet); `Composer.tsx` is untouched and the `WorkingStrip` already sits above it in `ChatThread` and `ResolveTab`; any
> composer-side Continue goes through `render/continue.ts` (`useContinuing`), the same guard the end cards use.

## 1. Quote (D4 item 9, 60-04 §4.5)

- A **Quote** action on every message (whole message) and a small selection toolbar (Quote, Copy) when text inside
  a reply or user message is selected. Quote adds one staged quote chip above the composer (one per session; a new
  quote replaces it; ✕ removes it), sent as `quote` with the next send, queue item or edit.
- The sent user bubble shows a **quote card** (who, when, the excerpt); clicking it scrolls to the source and
  highlights it briefly (reduced motion: no animation). A source that is hidden by a rewind shows "no longer in this
  chat".

## 2. Copy (D4 item 10)

A copy menu in the reply footer: Copy as Markdown (the stored text), Copy as rich text (HTML + plain text on the
clipboard), Copy link to this message (`?m=<seq>` opens and highlights it). Code blocks and tables keep their own copy
(60-10). A refused clipboard write shows an inline error, not a silent no-op.

## 3. While a turn runs (D4 item 12, D10 (5))

- The composer stays usable during a turn. Its send button is a split button: **Steer** (today's steer, default) or
  **Queue for next turn**; the choice is remembered per session (localStorage).
- **Queue cards** above the composer: text preview, edit in place, drag to reorder (`@dnd-kit`, already a
  dependency), remove; they reflect `queue.changed`. After a limit, error or interrupted card they show "Waiting —
  press Continue or send to resume" (60-05 §6).
- **Stop → Force stop:** Stop calls `cancel`; while `stop_state` is `soft_pending` for 10 s the button becomes
  **Force stop** (with a short ConfirmDialog: "Force stop ends this chat's Kiro process. The reply so far is kept.",
  ADR-093); `killing` shows a disabled spinner.

## 4. Composer additions (D4 item 13, D10 (4), (9))

- **Attachments:** drag-and-drop and paste of images on the composer (today's image rules and limits,
  `features/chat/images.ts`), with a drop overlay; non-image files are refused with a message (chat accepts images
  only today).
- **`@` mentions:** typing `@` opens a list from `GET …/files` filtered as you type; picking inserts `@<path>`.
- **↑ recall:** ↑ in an empty composer recalls the last prompt sent in this session (then earlier ones); ↓ goes back.

## 5. Turn limit (D2, D10 (1))

- **Settings → General → Kiro:** "Chat turn limit" (`Select`: 30 min, 1 h, 2 h, 4 h (default), 8 h, 12 h, 24 h) and
  "Copilot permission wait" (read-only text of the derived value), via `GET/PUT /config/chat`.
- **The chat's ⋯ menu** (Chat page header and stage chat toolbar; not Resolve, which follows the global limit):
  "Turn time limit ▸" with "Follow Settings (4 h)" and the same presets, via `…/turn-limit`.
- The limit card's **Change turn time limit** opens the same choices in a popover, with a link to Settings.

## 6. Reruns and sessions (D4 items 11, 15; D8, D9, D10 (2), (3))

Shown only when `session.actions` allows them (never derived in the web, 60-04 §2.2):

- **Edit** on a user message (Chat page): inline editor, Save and resend / Cancel; a ConfirmDialog says later messages
  will be hidden.
- **Regenerate** on the last reply; **version arrows** ("2 / 3") on a reply with versions.
- **Rewind to here** on a user message (ConfirmDialog with the count hidden); the message's text and quote return to
  the composer (60-08 §6).
- **Fork from here** on a reply (60-08: not on your own messages) → opens the new session.
- **Session list** (Chat page): search box (debounced `GET /chat/search`, hits open the session at the message),
  pin/unpin, rename inline (double-click or ✎; today's PATCH), auto-titles shown like any title, and the approved
  mockup's row marks: running, unread, stopped at its limit.

## 7. Notifications (D4 item 16, D10 (6))

The bell lists `source: "chat"` entries with their link (60-08 §9), and the rail's Chat item shows a dot while one is
unread (approved mockup); when one arrives while the user is on another page
or the tab is hidden and becomes visible, a toast (`sonner`, already a dependency) says "Chat finished: <title>" or
"Chat stopped: <reason>" with Open. No OS notifications, no sounds.

## 8. Per surface (D8–D10)

- **Chat page:** everything above.
- **Stage chats:** quote, copy, steer, queue, Stop/Force stop, Continue, attachments, `@`, ↑, the turn-limit menu;
  no edit, regenerate, rewind, fork, pins or search; the stage page's own actions (Preview, Save milestone, Export,
  CR banner) unchanged.
- **Resolve:** as stage chats, without the turn-limit menu; proposal cards and Confirm/Dismiss unchanged.

## 9. Tests and gates

- Quote from a selection and from a whole message; the quote card jump; a hidden source.
- Queue: add, edit, reorder, remove; the waiting state after a limit card; Steer vs Queue memory per session.
- Stop → Force stop after 10 s (fake timers) with the ConfirmDialog.
- Drag-drop and paste of an image; a non-image refused; `@` list filtering; ↑/↓ recall.
- The turn-limit setting and the per-session menu round-trip; the card's popover.
- Every rerun control absent in a stage chat and in Resolve (driven by `session.actions` fixtures).
- Notifications: a toast only when the user is elsewhere; the bell link per mode.
- jest-axe on every new control; the ADR-093 ESLint guard and the ADR-097 page guard stay green.
- **Real-browser probes** (L-090): the composer with chips, queue cards and the split button at 1024 / 1280 / 1440 px,
  light and dark; drag-drop in Chrome, Firefox and Safari.
- Gates: web lint, typecheck, test, build; commit `web/static/` (L-089, L-030).

## As built

_(genesis-dev: base commit, test counts, probe results, review verdict, deviations from the mockup with reasons.)_

## Context manifest

```toml
areas    = ["chat", "web-shell", "config-secrets"]
adrs     = ["ADR-027", "ADR-031", "ADR-033", "ADR-045", "ADR-093", "ADR-097"]
lessons  = ["L-030", "L-069", "L-089", "L-090", "L-094", "L-109", "L-137"]
code     = ["genesis/web/src/features/chat/**", "genesis/web/src/features/settings/**", "genesis/web/src/features/notifications/**", "genesis/web/src/features/run-detail/components/resolve/**", "genesis/web/src/features/features/StageArtifactWorkspace.tsx"]
docs     = ["tracker:specs/phase-60-chat-reliability-and-experience/60-03-chat-mockup.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-04-api-and-websocket-contract.md"]
upstream = ["60-03", "60-04", "60-05", "60-08", "60-09", "60-10"]
```
