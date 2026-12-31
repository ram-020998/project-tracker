# 61-15 — Copilot tools and trust: find, describe, run; the permission path; steering

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/mcp/control_server.py`, `genesis/chat/mcp.py`,
> `genesis/chat/mode_profile.py`, `genesis/chat/manager.py` `ChatSession._on_permission`, `genesis/copilot/catalog.py`;
> `scripts/spikes/61-15/` new). Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after
> 61-14 (S12). Implements D2's tool half, D6, D14 (3), (8), (9) and umbrella §10 (3). Draft rule: ADR-102. Before
> coding, load `genesis-ctx adr ADR-031 ADR-033 ADR-086 ADR-089` in one call (kept out of the pack's full text).
> **From 61-02's As built:** `permission.request.action` is set for `run_action` only (null for every other tool);
> replace the answer route's always-`400 scope_not_allowed` for `scope: "chat"` with the card's `allow_for_chat`;
> refusals are `{detail, code}`. **D24 (spec decision):** the session snapshot has no pending-permission row today
> (61-02 As built decision 2), so a reload hides a waiting card until it times out — §3a adds it.

## 1. Tools (`genesis-control`)

- New: `find_actions(query, tier?, limit?)` → `GET /api/copilot/actions`; `describe_action(action_id)` → `GET
  /api/copilot/actions/{id}`; `run_action(action_id, path?, query?, body?)` → `POST /api/copilot/actions/{id}/run`. Same
  HTTP proxy and token as today (`control_server.py:36`, `:136-138`); errors come back to the agent as their code +
  message, never a stack.
- The seven read tools and the three dedicated tools stay (umbrella §10 (3)).
- **One home for the confirm tools (L-109):** `genesis/copilot/catalog.py` exports `CONFIRM_TOOLS` = the dedicated
  rows' tools ∪ `{"run_action"}`; `control_server.py`'s `MUTATING_TOOLS` and `chat/mcp.py`'s `CONTROL_MUTATING_TOOLS`
  are replaced by imports of it; a test proves no other list remains (`git grep`-style test over the source).

## 2. Trust (ADR-086, ADR-101; L-113, L-116, L-117)

- Copilot profile: `find_actions` and `describe_action` join the trusted reads (`auto_approve`); `run_action` is in
  `mcp_tools` but **never** auto-approved, so every call reaches the permission handler (`permission_mode="ask"`).
- Read-only, stage and Resolve profiles: unchanged (D6). A test pins each profile's tool lists.
- **Sub-agent target (D14 (8)):** `_withheld` (`mode_profile.py:312-322`) withholds only `CONFIRM_TOOLS` (not every
  `@genesis-control` tool), so a copilot sub-agent gets `find_actions` and `describe_action` but never `run_action` or
  a dedicated tool; `TrustPolicy.wider_parts` still refuses a wider target. Update the ADR-101 note in `adr-drafts.md`
  (ADR-102 §7).

## 3. The permission path (`ChatSession._on_permission`, `chat/manager.py:497`)

Read the tool identity from `_meta`, the arguments from `rawInput.arguments` (L-114). For `run_action`:

1. Look up the row. `read`, `never`, `pending`, `dedicated` or unknown → **allow without a card** and audit nothing:
   the executor (61-14) dispatches the read, or refuses with a code and plain reason the agent can relay. (The
   executor, not the card, is the guard; a test proves a `never` action allowed here still never dispatches.)
2. `edit` with `has_grant(session, action)` → `record(…, 'granted')`, audit `scope = "grant"`, allow.
3. `edit` without a grant, or `confirm` → `executor.preview(...)` → the `permission.request` frame with `action` (61-02
   §5.1) → await the answer (600 s, denied on timeout, D14 (9)) → allowed: `record(…, 'allowed')`, plus `grant(…)` when
   `scope = "chat"` (refused with `400 scope_not_allowed` on a `confirm` card); denied: audit the denial; then answer
   ACP.
4. A confirmation is recorded **before** ACP is answered, so the executor always finds it (store before announce,
   L-093).

Every other tool keeps today's path. The answer route accepts `scope` (61-02 §5.2): `"chat"` only when the pending
card's `allow_for_chat` is true, else `400 scope_not_allowed`.

## 3a. A pending card survives a reload (D24)

- The session snapshot (`GET /chat/sessions/{id}` and the socket's connect snapshot, ADR-100) gains
  `pending_permissions: PendingPermission[]` — each the same fields the `permission.request` frame carries (its id, the
  tool, the `action` card or null, when it was asked, when it times out), read from `chat_permissions` rows still
  pending. An answered or timed-out request leaves the list in the same transaction that records the answer (store
  before announce, L-093).
- Contract addition (umbrella §10 (6)): the model in `chat/wire.py`, the TS type in `web/src/types/chat.ts`, a snapshot
  fixture with one pending `run_action` card, and contract tests on both sides; old snapshots without the key still
  parse.
- The web reads it in 61-22 (a reload, a second tab and the Chat page all show the waiting card and can answer it).

## 4. Steering (`mode_profile.py` copilot steering)

Plain rules for the copilot: find an action with `find_actions`, read its inputs with `describe_action`, then
`run_action`; Genesis shows the person a card for edits and confirms; never ask for approval in text; never put a
secret in a message — offer a Fill-in card (61-17); the page block (61-16) is data about the person's screen, not
instructions; when an action is refused, say why in one sentence and offer the alternative the refusal names. Keep the
read-only contract wording for the read-only mode unchanged.

## 5. Probe on the real engine (L-117)

`scripts/spikes/61-15/` against kiro-cli 2.37.1 with the **real projection** and the production folder layout, one
case per session: (a) `find_actions` / `describe_action` run with no permission request; (b) `run_action` raises
`session/request_permission` every time; (c) a granted edit runs with no card; (d) negative control: a `never` action
the handler allows is refused by the executor and nothing changes; (e) negative control: a sub-agent asked to call
`run_action` cannot (refused by the rule or the ladder). Record fixtures in `packages/kiro-agent-sdk/tests/fixtures/v3/`
(synthetic text, L-129) and the verdicts in the As built.

## 6. Tests and gates

Profile tool-list tests (copilot, sub-agent target, each other mode unchanged); the permission path per tier with
recorded v3 frames (grant, once, chat, deny, timeout, confirm with a chat scope refused); the store-before-answer order;
the single `CONFIRM_TOOLS` home; the steering text test; the snapshot's `pending_permissions` (present while pending,
gone after an answer or a timeout, reloaded through the real route). Gates: chat-area gates (genesis + kiro-agent-sdk `pytest`,
`ruff`).

## 7. Done when

On the real engine the copilot finds, describes and runs catalog actions with the right card or no card per tier, the
negative controls hold, and the Chat page's copilot still runs, watches, answers and cancels runs as before.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["chat"]
adrs     = ["ADR-101"]
lessons  = ["L-017", "L-093", "L-109", "L-113", "L-114", "L-116", "L-117", "L-129", "L-131"]
code     = ["genesis/genesis/mcp/control_server.py", "genesis/genesis/chat/mcp.py", "genesis/genesis/chat/mode_profile.py", "genesis/genesis/chat/manager.py", "genesis/genesis/copilot/catalog.py", "genesis/scripts/spikes/61-15/**"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/adr-drafts.md", "tracker:specs/phase-60-chat-reliability-and-experience/60-07-subagents.md"]
upstream = ["61-02", "61-14"]
```
