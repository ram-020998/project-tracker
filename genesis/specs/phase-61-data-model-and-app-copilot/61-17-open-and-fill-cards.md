# 61-17 — "Open" and "Fill in" cards

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/copilot/pages.py` `FORMS`, `genesis/mcp/control_server.py`,
> `genesis/chat/tool_titles.py`, `genesis/chat/mode_profile.py`; web `web/src/features/chat/` card render, and the six
> forms below). Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-16 (S14); the
> web half copies **61-04's approved revision 4** ("What 61-17 copies: Open and Fill-in cards" and the strings). Implements D12 and 61-02 §5.3.
> **From 61-02's As built:** `CopilotCard.href` must be an in-app path — one leading `/`, no `//`, `/api/`, `\` or
> control character (the review found `/\host` leaving the app); `form_id` iff `kind: "fill"`; an Open card pre-fills
> nothing; a Fill-in card's `prefill` keys are non-secret fields of its form; refusals are `{detail, code}`.

## 1. Forms registry

`FORMS` in `genesis/copilot/pages.py` (the 61-16 home), a starting set:

| Form id | Page | Pre-fillable fields | Secret fields (never pre-filled) |
|---|---|---|---|
| `secret.add` | Settings → the MCP server's secrets | server, key | value |
| `gitlab_token.set` | Settings → GitLab | — | token |
| `environment.add` | Settings → Environments | label, base URL, tags | every credential field |
| `schedule.new` | `schedules/new` | name, target kind, target, cadence | — |
| `mcp_server.add` | Settings → MCP servers (custom) | name, command / URL, args | env values marked secret |
| `cli.add` | Settings → CLIs (custom) | name, binary, version check | — |

The secret flags come from the forms' own field definitions (one home, L-109); a test fails when a form marks a field
secret that the registry does not.

## 2. Tools (trusted reads, `genesis-control`)

- `list_pages(group?)` → the registry's pages (id, title, summary, params) so the copilot can answer "where do I…".
- `offer_open_card(page_id, params, label)` → validates the page and that `params` fill exactly its pattern (each value
  one plain segment, L-128), resolves `href` from the registry, returns a `CopilotCard` (`kind: "open"`).
- `offer_fill_card(form_id, prefill, label)` → validates the form and every key; **a secret field in `prefill` is
  refused** with a message; returns a `CopilotCard` (`kind: "fill"`).
- All three are added to the copilot's trusted reads (61-15 §2) and to the sub-agent target (they change nothing).
  `tool_titles.py` gives each a title. Steering (61-15 §4) gains: offer cards instead of describing clicks; for a
  secret, offer `secret.add` / `gitlab_token.set` / `environment.add`.

## 3. Web cards (copy the approved 61-04 revision 4)

- A tool line whose tool is `offer_open_card` / `offer_fill_card` renders as the card from its structured result,
  in every host of the chat (drawer and Chat page).
- **Open** (61-04): one row — a 36 px `bg-primary-subtle` tile with `arrow-up-right`, the kicker "Open a page", the
  label without its leading "Open ", `href` in small mono (truncated, full in the title), an outline **Open** button
  named with the full label. Docked, the drawer stays open; in the overlay it closes so the page shows.
- **Fill in** (61-04): the same frame with `text-cursor-input`, the kicker "Fill in a form", a list of the form's fields
  — a filled field shows its value and "filled in"; a secret field shows the dashed "Empty · you type this; the copilot
  never sees it" box — then **Open the form** and "Nothing is saved until you press Save in the form."
- Clicking navigates to the form's page with router state `{prefill: {form_id, values}}`; the form opens with the
  values set and each pre-filled label tagged "filled in by the copilot"; a secret value field is empty, focused,
  labelled "Value · you type this", with the note "The copilot filled in the server and the key name. It never sees what
  you type here."; Save stays disabled until a value is typed; closing returns focus to "Open the form". Nothing is
  submitted by the card.
- Each of the six forms reads `prefill` once from router state (not the URL, so values stay out of history) and clears
  it after reading.
- A card for a page or form that no longer exists (an old message) shows "This page is no longer available."

## 4. Tests and gates

- Backend: tool validation (unknown page / form, bad params, a secret in `prefill`), `href` resolution, the forms'
  secret-flag parity, trusted-tool lists.
- Web: both card kinds render from fixtures (61-02 `card-open.json`, `card-fill.json`); Open navigates; each form
  pre-fills from router state and clears it; the stale-card line; jest-axe on the cards.
- Gates: backend and web gates; build + `web/static/` (L-089).

## 5. Done when

From a Chat-page copilot session the agent can offer an Open card and a Fill-in card for each of the six forms, the
person's click opens the page or the pre-filled form, and no secret value can be pre-filled.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["chat"]
adrs     = ["ADR-048"]
lessons  = ["L-012", "L-069", "L-089", "L-109", "L-128", "L-138", "L-144"]
code     = ["genesis/genesis/copilot/pages.py", "genesis/genesis/mcp/control_server.py", "genesis/genesis/chat/tool_titles.py", "genesis/genesis/chat/mode_profile.py", "genesis/web/src/features/chat/render/**"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-04-mockup-copilot-drawer.md"]
upstream = ["61-02", "61-04", "61-16"]
```
