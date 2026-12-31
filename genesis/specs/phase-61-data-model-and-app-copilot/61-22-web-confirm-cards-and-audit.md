# 61-22 — Web: catalog confirm cards and the audit view

> **Status:** SPEC-DRAFTED 2026-12-31; **folded 2026-12-31** with 61-04's approved revision 4 (D23), D24 and 61-02's
> As built. Repo: genesis (`web/src/features/chat/cards.tsx` `PermissionCard`, `web/src/features/copilot/`). Parent:
> `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-21 (S19). Implements D1's cards,
> D24 on the web and D14 (3), (5), (6), (9). **The home of the anatomy and every string is 61-04's As built** ("What
> 61-22 copies", "Every user-facing string").

## 1. The action card

A `run_action` call that asks is drawn **as its card**, never as a tool line plus a card (61-04). `PermissionCard`
renders an `ActionCard` (61-02 §5.2, with 61-14's `action_label`, `body`, `links[].meta` if D25 is accepted) when the
pending permission has `action`; every other tool keeps today's card.

- **Frame:** `section role="group"` labelled by the title, described by the kicker; `rounded-xl border border-l-4
  bg-surface-1 shadow-e1`, `pop-in`. Edge while pending: edit `border-l-warning`, always-asks `border-l-danger`;
  answered: allowed `border-l-success`, denied / timed out `border-l-fg-subtle`.
- **Top to bottom:** the kicker ("Asks you first" / "Always asks", with "waits up to 10 min"); the title (`summary`);
  the body paragraph (Implementation: the lane dialog's text); the fields (`dl` on `surface-2`); **What changes**
  (before struck through, `arrow-right`, after in a success chip; sr-only "from" / "to"); warnings (danger-subtle
  rows); links (`file-text` + label + meta; each an Open link through the page registry); the answer row.
- **Answer row** (`role="group" aria-label="Your answer"`): edit — **Allow once** (primary) · **Allow for this chat** ·
  **Deny**; always-asks — **Allow** (danger) · **Deny**; Allow left of Deny; **nothing focused for you**; the note under
  it from 61-04 (the "Allow for this chat" note uses `action_label`). Answers go through `resolvePermission(…, scope)`
  (61-02 client) with `once` / `chat`.
- **After an answer:** the row is replaced by the decision line (`role="status"`, focus moves there), the outcome line
  ("Running…", then "Done · {text}" or "Failed · {status} · {text}" from the `run_action` result in the same turn) and a
  **Details** toggle holding the rest. Decision lines and their icons per 61-04 (allowed once / for this chat / by
  grant; denied; "No answer in 10 minutes, so it was denied"). The copilot's follow-up text comes after the card.
- **A waiting card survives a reload (D24):** cards are rendered from the snapshot's `pending_permissions` (61-15 §3a)
  as well as the live frame, so a reload, a second tab and the Chat page all show it; an answer elsewhere replaces the
  buttons through the socket.
- A polite live region says "Allowed: {summary}" or "Denied: {summary}. Nothing changed." once.

## 2. The audit sheet (D14 (5); 61-04 "Audit sheet")

⋯ → **Actions in this chat** (drawer and Chat page) covers the drawer body: "Back to the chat (Esc)", the title
"Actions in this chat" (focused on open), "N actions"; a focusable list "Actions, newest last" over
`GET /api/chat/actions?session=` (typed as `CopilotAction` in `web/src/types/config.ts`, 61-02 As built): per row the
decision icon, the summary, a meta line (time · Badge "Edit" `neutral` or "Always asks" `danger` · the decision · "Done ·
200" / "Failed · 409"), and the `action_id` in small mono. Footer: the chat's grants — **derived from the rows whose
scope is `chat`** (no new endpoint), listed by `action_label` — or "Nothing is allowed for this chat; every change asks
you.", then "Every request is kept: what was asked, your answer and what happened." The dedicated run tools' rows show
as today. Read-only; no revoke in this phase. Esc closes it.

## 3. Tests and gates

Vitest from the 61-02 fixtures (`action-card-edit.json`, `action-card-confirm.json`, `audit-rows.json`) plus 61-14's and
61-15's additions: each tier's buttons and order; nothing auto-focused; the `scope` sent; every state (pending,
allowed once / chat / grant, denied, timed out, answered elsewhere); the card from a snapshot after a reload; the
outcome line from the result; the grants footer from `chat`-scope rows; keyboard order; jest-axe. Real-browser checks
of both cards and the sheet in the drawer at 1024 and 1440 in both themes and the 7 colour themes' contrast for card
edges, kickers, chips and buttons (61-04's minimums are the bar, L-090). Gates: web gates; build + `web/static/`
(L-089).

## 4. Done when

Every catalog write in the drawer or on the Chat page shows the right card, survives a reload, sends the person's answer
with its scope, and the audit sheet lists each attempt with its decision, outcome and the chat's grants.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["chat"]
adrs     = ["ADR-060", "ADR-068"]
lessons  = ["L-069", "L-089", "L-090", "L-123", "L-144"]
code     = ["genesis/web/src/features/chat/cards.tsx", "genesis/web/src/features/copilot/**"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-04-mockup-copilot-drawer.md", "tracker:specs/phase-61-data-model-and-app-copilot/61-02-api-and-contract.md"]
upstream = ["61-14", "61-15", "61-21"]
```
