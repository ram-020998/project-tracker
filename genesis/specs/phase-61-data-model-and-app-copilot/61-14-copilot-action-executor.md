# 61-14 — Copilot action executor: run, confirmations, grants, limits, audit (m0036)

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/copilot/executor.py`, `genesis/copilot/confirmations.py`
> new; `genesis/api/copilot_routes.py`; `genesis/db/migrations/m0036_copilot_actions_catalog.py` new;
> `genesis/chat/store.py` `CopilotActionStore`). Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by
> **genesis-dev** after 61-13 (S11). Implements D1, D2's run half, D14 (3)–(6) and the 61-02 §3.3–§3.4 routes. Draft
> rule: ADR-102. The permission handler that creates confirmations is 61-15; this sub-spec gives it the store and the
> preview. Before coding, load `genesis-ctx adr ADR-031 ADR-033` in one call (kept out of the pack's full text).
> **From 61-02's As built:** `ActionRunBody` path values are strings, query values str / int / bool / a list of those,
> `body` any; `CopilotActionStore._row` returns the four audit keys as null constants today — m0036 adds the columns and
> `_row` must read them; `GET /chat/actions` already declares `response_model=list[wire.CopilotActionRow]`; refusals are
> `{detail, code}` with the codes and statuses in `copilot.wire.COPILOT_ERROR_STATUS`; the run / preview stubs keep
> their path, header, body and `response_model`. **From 61-04 (D25, pending the user's answer):** `ActionCard` gains
> `action_label: str` (the row's `label`), `body: str | null` (the row's `body`) and `links[].meta: str | null` — add them
> to `chat/wire.py`, `web/src/types/chat.ts`, both card fixtures and the contract tests on both sides (umbrella §10 (6));
> `preview` fills them.

## 1. Migration m0036 (DB v36)

Additive, forward-only:

```sql
copilot_confirmations(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  action_id TEXT NOT NULL,
  args_hash TEXT NOT NULL,            -- sha256 of the canonical JSON of {path, query, body}
  decision TEXT NOT NULL CHECK (decision IN ('allowed','granted')),
  tool_call_id TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,           -- created_at + 10 min
  consumed_at TEXT
)
copilot_grants(
  session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  action_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (session_id, action_id)
)
ALTER TABLE copilot_actions ADD COLUMN action_id TEXT;        -- NULL for the dedicated tools' rows
ALTER TABLE copilot_actions ADD COLUMN tier TEXT;
ALTER TABLE copilot_actions ADD COLUMN scope TEXT;            -- once | chat | grant
ALTER TABLE copilot_actions ADD COLUMN outcome_status INTEGER;
```

A grant lives until the session ends: "New chat" is a new session (D14 (3)); deleting a session cascades.

## 2. `confirmations.py`

- `canonical_args(path, query, body) -> str` and `args_hash(...)` (sorted keys, no whitespace, UTF-8; tested for key
  order and unicode).
- `record(session_id, action_id, args_hash, decision, tool_call_id)`; `grant(session_id, action_id)`;
  `has_grant(session_id, action_id)`.
- `consume(session_id, action_id, args_hash) -> bool` — one compare-and-set `UPDATE … SET consumed_at=? WHERE id = (the
  oldest unexpired, unconsumed match) AND consumed_at IS NULL`; true only if one row changed (L-091). Two concurrent
  runs on one confirmation: exactly one wins.

## 3. `executor.py` — `run(token, action_id, args)`

Checks, in this order, each with its 61-02 §3.3 code; every refusal of a non-read action is audited (§5):

1. token → session (`ChatManager.session_for_token`); none → `401 no_token`.
2. `CopilotConfig.enabled` false → `403 copilot_disabled`.
3. row lookup → `404 unknown_action`; `pending` → `409 action_pending`; `never` → `403 tier_never` with the row's
   `why` in plain words (so the agent can explain and offer a Fill-in card); `dedicated` → `409 use_dedicated_tool`
   naming the tool.
4. **Path parameters:** each present, non-empty, one plain segment — no `/`, `\`, `..`, `%2F`, `%5C`, control or NUL
   characters, ≤ 200 chars (L-128) → else `400 bad_path_param`. Unknown path / query keys → `400 bad_arguments`. The
   body is not re-validated here: the route validates it (one home).
5. For `edit` / `confirm`: the per-session write rate (`rate_limit_per_min`, counting this session's catalog and
   dedicated writes in `copilot_actions` over the last 60 s) → `429 rate_limited`; for `starts_run` rows, the session's
   active runs ≥ `max_active_runs` → `429 too_many_active_runs`; when the arguments name a workflow, `workflow_allow` /
   `workflow_deny` apply as in `api/run_routes.py:83-117` (one helper for both).
6. For `edit` / `confirm`: `consume(session, action, args_hash)` false → `428 confirmation_required`. `read` needs no
   confirmation.
7. **Dispatch** through the app itself: an in-process ASGI request (`httpx.AsyncClient` over `ASGITransport(app)`) to
   `/api` + the filled path, with the query and JSON body, and the headers `X-Genesis-Control-Token` (so run routes
   record `source="copilot"` as today) and `X-Genesis-Copilot-Action: <audit id>`. The route's own validation, 404 /
   409 / 422 and lifecycle rules apply unchanged; their status comes back in `ActionResult`.
8. Body cap 64 KB of serialized JSON (L-021): over the cap, `body` is the first 64 KB of the JSON text as a string and
   `truncated` true.

## 4. `preview(token, action_id, args) -> ActionCard`

Never dispatches a write. `summary` = the row's `confirm` template filled from the arguments and, when the row has a
`reader`, from the reader's result (an internal GET with the path parameters it shares); `fields` = the arguments as
label / value pairs, labels from the OpenAPI schema titles, **any field whose name or schema marks a secret omitted**;
`changes` = before → after for the body keys the reader's result also holds; `warnings`, `links` from the row;
`allow_for_chat` = tier is `edit`. A reader failure leaves `changes` empty and adds "Couldn't read the current value."
The `POST …/preview` route wraps this for tests and the contract; the permission handler (61-15) calls the function
in-process.

## 5. Audit (D14 (5))

Every catalog write attempt writes or updates one `copilot_actions` row: proposal (from 61-15's permission handler),
decision and `scope` (`once`, `chat`, `grant`), `action_id`, `tier`, and the outcome (`outcome_status`, or the refusal
code). Reads are not audited. `GET /api/chat/actions?session=` returns the new fields (61-02 §5.4).

## 6. Tests and gates

- m0036 on a v35 online-backup copy (L-125); `integrity_check`, `foreign_key_check`.
- Every refusal code in order; a `read` dispatched with no confirmation; an `edit` with a confirmation dispatched once
  and refused the second time (one-shot); swapped arguments → `428`; an expired confirmation → `428`; two concurrent
  consumers → one success (L-091).
- The path-parameter corpus (`..`, `a/b`, `%2F`, `%5C`, NUL, empty, 201 chars) refused **before** dispatch, with a
  positive corpus accepted (L-088 style).
- Dispatch reaches the real route: a 422 from body validation and a `409 system_item` (ADR-091) come back as
  `ok: false`; a run-starting action counts toward `max_active_runs`; `source="copilot"` recorded on a run.
- Preview: secret fields omitted (a body with `value` / `password` / `token`); before → after from a reader; the
  reader-failure line.
- Truncation at 64 KB.
- Gates: genesis `pytest` + `ruff`.

## 7. Done when

A copilot token can run any non-refused catalog action exactly once per confirmation, every check holds, and the audit
shows each attempt with its decision and outcome.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["db"]
adrs     = ["ADR-028", "ADR-091"]
lessons  = ["L-021", "L-088", "L-091", "L-093", "L-102", "L-125", "L-128", "L-131", "L-132"]
code     = ["genesis/genesis/copilot/executor.py", "genesis/genesis/copilot/confirmations.py", "genesis/genesis/api/copilot_routes.py", "genesis/genesis/db/migrations/m0036_copilot_actions_catalog.py", "genesis/genesis/chat/store.py"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-02-api-and-contract.md", "tracker:specs/phase-61-data-model-and-app-copilot/adr-drafts.md"]
upstream = ["61-10", "61-13"]
```
