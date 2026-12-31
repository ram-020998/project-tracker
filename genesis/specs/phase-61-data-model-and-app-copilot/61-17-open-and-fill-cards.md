# 61-17 — "Open" and "Fill in" cards

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/copilot/pages.py` `FORMS`, `genesis/mcp/control_server.py`,
> `genesis/chat/tool_titles.py`, `genesis/chat/mode_profile.py`; web `web/src/features/chat/` card render, and the six
> forms below). Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-16 (S14); the
> web half needs **the user's approval of 61-04** (D11). Implements D12 and 61-02 §5.3.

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

## 3. Web cards (copy the approved 61-04 revision)

- A tool line whose tool is `offer_open_card` / `offer_fill_card` renders as the card from its structured result,
  in every host of the chat (drawer and Chat page).
- **Open:** a button that navigates to `href` (the drawer stays open on wide screens, closes on narrow).
- **Fill in:** navigates to the form's page with router state `{prefill: {form_id, values}}`; the form opens with the
  values set, the person checks and submits; nothing is submitted by the card. Secret fields are empty and focused last.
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
upstream = ["61-04", "61-16"]
```
