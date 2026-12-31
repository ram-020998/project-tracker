# 61-22 — Web: catalog confirm cards and the audit view

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`web/src/features/chat/cards.tsx` `PermissionCard`,
> `web/src/features/copilot/`). Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after
> 61-21 (S19). Implements D1's cards and D14 (3), (5), (6), (9) on the web. Copy the approved 61-04 revision.

## 1. The action card

`PermissionCard` renders an `ActionCard` (61-02 §5.2) when the pending permission has `action`; every other tool keeps
today's card.

- **Edit:** summary, fields, before → after (changed values marked), warnings, links (each an Open link through the
  page registry), buttons **Allow once**, **Allow for this chat**, **Deny**.
- **Confirm:** the destructive accent from the mockup, warnings first ("This can't be undone."), links (the
  Implementation rollback document, ADR-068), buttons **Allow** and **Deny** — no chat option.
- Answers go through the existing permission answer call with `scope` (`once` / `chat`).
- States: waiting (a countdown only in the last 60 s of the 600 s wait), allowed (once / for this chat), denied, timed
  out (denied), answered elsewhere (another tab or the Chat page; the socket's update replaces the buttons).
- Keyboard: Tab order summary → links → buttons; Enter on the focused button; no default-focused Allow on a confirm
  card.

## 2. The audit view (D14 (5))

The ⋯ menu's **Actions in this chat** (drawer and Chat page) opens a side sheet over `GET /api/chat/actions?session=`:
time, the action's summary, tier, decision with scope ("allowed for this chat", "allowed by this chat's grant",
"denied", "timed out", "refused: …"), and the outcome (HTTP status in plain words). The dedicated run tools' rows show
as today. Read-only; no revoke in this phase.

## 3. Tests and gates

Vitest from the 61-02 fixtures (`action-card-edit.json`, `action-card-confirm.json`, `audit-rows.json`): each tier's
buttons; the `scope` sent; each state, including answered elsewhere; keyboard order; jest-axe. A real-browser check of
both cards in the drawer at 1024 and 1440 in both themes (L-090). Gates: web gates; build + `web/static/` (L-089).

## 4. Done when

Every catalog write in the drawer or on the Chat page shows the right card, the person's answer reaches the backend with
its scope, and the audit sheet lists each attempt with its decision and outcome.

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
