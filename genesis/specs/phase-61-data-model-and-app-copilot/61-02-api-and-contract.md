# 61-02 — API and contract: data model, copilot catalog, page descriptions, cards

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/api/`, `genesis/chat/wire.py`, new
> `genesis/copilot/wire.py`, `web/src/types/`, `web/src/lib/api/`, `web/src/test/fixtures/{data-model,copilot}/`).
> Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** first (S1). This is the phase's API
> sub-spec: it fixes every new shape as pydantic models + TypeScript types + golden fixtures, and adds each new route as
> a typed stub returning `501 not_built` so later sub-specs and the web can build against it. **No behaviour here.**
> Record the build base (genesis `v0.87.0` + local commits) in the As built.

## 1. Conventions

- Every route under `/api` (ADR-028); the web client prepends `/api` centrally (L-010). New routes are registered
  before any generic path-param route that also matches them, proven by a request test (L-096).
- Models use the existing `wire._Model` base (`extra="forbid"`, every key present, `None` not omitted) so a drift fails
  validation. Python and TypeScript parse the **same** fixture files (L-011); fixtures use real value shapes from the
  GSS app (table names like `AS_GSS_RATING`, record names like `AS_GSS_Ref_Vendor_SYNCEDRECORD`), never secrets or
  chat text (L-083, L-129).
- Error body: the existing chat error shape `{error: {code, message}}` (`api/chat.py` `_chat_error`); codes listed per
  route.

## 2. Data model

### 2.1 `GET /api/applications/{app_uuid}/data-model` (stub here; built in 61-07)

`404 app_not_tracked`. `200` → `DataModelView`:

```text
DataModelView {
  app_uuid: str
  status: DataModelStatus
  tables: Table[]            # [] unless status.state == "ready"
  relationships: Relationship[]
  other_types: OtherType[]
  groupings: { connection: Group[], prefix: Group[], business: BusinessGrouping }
}
DataModelStatus {
  state: "ready" | "not_built" | "partial" | "failed"   # partial = facts exist but no complete base at the current extractor version (61-06 §2): needs one full refresh
  built_sync_id: int | null        # the KB sync the facts came from
  built_at: str | null             # ISO-8601 UTC
  extractor_version: str | null
  kb_sync_id: int | null           # latest succeeded KB sync of the app (any kind, hub-pull included)
  kb_changed_since: bool           # kb_sync_id > built_sync_id (D16)
  error: str | null                # one line, failed only
  sync_running: bool               # a sync-application run is non-terminal (ApplicationSyncService.sync_running)
}
Table {
  id: str                          # "<data_source or '-'>|<TABLE NAME UPPERCASE>"
  name: str                        # as written by the first representation (D7 precedence)
  data_source: str | null          # e.g. "jdbc/Appian"
  representations: Representation[]   # ≥ 1
  columns: Column[]
}
Representation { kind: "synced_record" | "record" | "cdt", object_uuid: str, object_name: str }
Column {
  name: str                        # the DB column name
  field_names: { synced_record?: str, record?: str, cdt?: str }   # the field name per representation
  type: str | null                 # DB type ("VARCHAR(50)") if known, else the CDT type ("xsd:int")
  is_pk: bool
  is_unique: bool
  nullable: bool | null
  source: "synced_record" | "record" | "cdt"   # which representation supplied type/keys (D7 precedence)
}
Relationship {
  id: str
  kind: "record" | "inferred"      # solid (record type relationship) / dashed (CDT field typed as another table's CDT)
  name: str                        # the relationship or CDT field name
  from_table: str, from_columns: str[]
  to_table: str,   to_columns: str[]          # [] when the join column is unknown
  cardinality: "many_to_one" | "one_to_many" | "one_to_one" | "many_to_many"
  source_object_uuid: str
}
OtherType { object_uuid: str, name: str, kind: "cdt" | "record", reason: "no_table" | "non_table_source" | "unresolved" }
Group { id: str, label: str, table_ids: str[], color: int }   # color: 0..N-1, stable per group id
BusinessGrouping { available: bool, stale: bool, groups: Group[] }   # groups [] when not available
```

- "Build data model" uses the **existing** `POST /api/applications/{app_uuid}/sync` with `{"mode": "full"}` (a refresh
  from Appian, D8 (5), D16); no new route.
- Fixtures (`web/src/test/fixtures/data-model/`): `view-ready.json` (≥ 12 tables over 3 groups, every representation
  kind, a table with all three, both relationship kinds, one `other_types` of each reason, business grouping
  available + stale), `view-not-built.json`, `view-partial.json`, `view-failed.json`, `view-kb-changed.json`.

## 3. Copilot action catalog

### 3.1 `GET /api/copilot/actions?q=&tier=&limit=` (stub; built in 61-10)

`200` → `{ actions: ActionSummary[], total: int }`, `limit` default 20, max 100; `q` matches id, summary and path
words; `tier` filters.

```text
ActionSummary {
  id: str                     # "schedules.update" — "<domain>.<verb>[.<object>]", unique
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  path: str                   # the route template, e.g. "/schedules/{id}"
  tier: "read" | "edit" | "confirm" | "never" | "dedicated" | "pending"
  summary: str                # one plain sentence
  tool: str | null            # dedicated only: the tool to use instead ("start_run")
}
```

### 3.2 `GET /api/copilot/actions/{action_id}` (stub; built in 61-10)

`404 unknown_action`. `200` → `ActionDetail` = `ActionSummary` +
`{ inputs: { path: Param[], query: Param[], body: object | null }, confirm: str | null, reader: str | null,
page_id: str | null }` where `Param { name, required: bool, schema: object }` and `body` is the route's JSON schema
(from FastAPI's OpenAPI for that operation, refs inlined), `confirm` the card wording template (`{name}` placeholders
filled from the arguments or the reader's result), `reader` the action id whose result gives "before" values, `page_id`
the page that shows the target (for an Open card).

### 3.3 `POST /api/copilot/actions/{action_id}/run` (stub; built in 61-14)

Header `X-Genesis-Control-Token` required (the per-session token, `chat/manager.py:373`). Body
`{ path: {str: str}, query: {str: str|int|bool|list}, body: any | null }`. Errors: `401 no_token`, `403
copilot_disabled`, `403 tier_never`, `404 unknown_action`, `409 action_pending`, `409 use_dedicated_tool`, `400
bad_path_param` (not one plain segment, L-128), `400 bad_arguments`, `428 confirmation_required`, `429 rate_limited`,
`429 too_many_active_runs`. `200` →

```text
ActionResult {
  action_id: str, audit_id: int
  status: int                # the dispatched route's HTTP status
  ok: bool                   # 200 <= status < 300
  body: any                  # the route's JSON, capped at 64 KB (L-021)
  truncated: bool
}
```

### 3.4 `POST /api/copilot/actions/{action_id}/preview` (stub; built in 61-14, called by the app's own permission handler only)

Same body as §3.3; header required. `200` → `ActionCard` (§5.2). Never dispatches a write; a reader GET may run.

## 4. Pages and forms

### 4.1 `GET /api/copilot/pages` (stub; built in 61-16)

```text
{ pages: PageEntry[], forms: FormEntry[] }
PageEntry { id: str, path: str, query: {str: str}, title: str, summary: str, params: str[], group: str }
# path = the router pattern; query = a discriminator such as {"tab": "data-model"} for the application sections ({} if none)
FormEntry { id: str, page_id: str, title: str, fields: FormField[] }
FormField { name: str, label: str, prefill: bool, secret: bool }   # secret ⇒ prefill false, always
```

The backend list is the home; `web/src/app/page-registry.generated.ts` is checked against it both ways (L-122).

### 4.2 Page description (on send)

`SendBody` (`genesis/chat/wire.py:423`) and the queue body gain `page: PageDescription | None`; `MessageMeta` gains
`page: PageDescription | None` (stored on the user row; what "What the copilot sees" reads).

```text
PageDescription {
  v: 1
  page_id: str               # a PageEntry.id, or "unknown"
  path: str                  # location.pathname + search
  title: str
  ids: {str: str}            # e.g. {"app_uuid": "...", "schedule_id": "12"}
  tab: str | null
  filters: {str: str | str[] | bool | null}
  selection: Ref[]           # ≤ 20
  rows: { label: str, total: int, items: Ref[] } | null   # items ≤ 50 (D14 (7))
  notes: str[]               # ≤ 5 short page facts ("3 runs are failing")
  truncated: bool
}
Ref { type: str, id: str, label: str }
```

The server trims to the budget (≈ 4 KB serialized, D14 (7)) and sets `truncated`; it never refuses a send for size.
Ignored (not stored) for sessions whose mode is not `copilot` or `read_only`.

## 5. Chat frames and cards

### 5.1 Confirm request

The existing `permission.request` frame and the pending-permission row in the session snapshot gain
`action: ActionCard | None` (set for `run_action`; `None` for every other tool).

### 5.2 `ActionCard`

```text
ActionCard {
  action_id: str
  tier: "edit" | "confirm"
  summary: str                       # plain words: "Change the schedule 'Nightly sync' to run at 02:00"
  fields: { label: str, value: str }[]          # the exact inputs, secrets never present
  changes: { label: str, before: str | null, after: str }[]   # [] when no reader
  warnings: str[]                    # e.g. "This can't be undone." for irreversible actions
  links: { label: str, page_id: str, params: {str: str} }[]   # e.g. the rollback document (ADR-068)
  allow_for_chat: bool               # true only for tier "edit"
}
```

The permission answer body gains `scope: "once" | "chat"` (default `"once"`); `"chat"` on a card whose
`allow_for_chat` is false → `400 scope_not_allowed`.

### 5.3 Open and Fill-in cards (built in 61-17)

Trusted tools `offer_open_card` and `offer_fill_card` return a `CopilotCard` as their structured result; the web
renders a tool line of these tools as the card (no new frame type).

```text
CopilotCard {
  kind: "open" | "fill"
  label: str
  page_id: str, params: {str: str}, href: str      # href resolved by the server from the page registry
  form_id: str | null                               # fill only
  prefill: {str: str}                               # fill only; never a secret field
}
```

### 5.4 Audit read

`GET /api/chat/actions?session=` rows gain `action_id: str | null`, `tier: str | null`, `scope: "once" | "chat" |
"grant" | null` ("grant" = approved automatically by a chat grant) and `outcome_status: int | null`.

## 6. Web side

- Types: `web/src/types/data-model.ts`, `web/src/types/copilot.ts`; `chat.ts` gains `page`, `action`, `scope` and the
  audit fields. Clients: `web/src/lib/api/data-model.ts`, `web/src/lib/api/copilot.ts`.
- Fixtures: `web/src/test/fixtures/data-model/*.json` (§2.1), `web/src/test/fixtures/copilot/{actions,action-detail,
  action-result,action-card-edit,action-card-confirm,pages,page-description,card-open,card-fill,audit-rows}.json`.

## 7. Tests and gates

- Contract tests on both sides parse every fixture with the real model / a TS type guard; a removed or renamed key fails
  both (L-011).
- Each stub route returns `501 {error: {code: "not_built"}}` and is reached by a request test (route order, L-096).
- `PageDescription` trimming rules unit-tested on the model (budget, `truncated`).
- Gates: backend `pytest` + `ruff`; web `lint` + `typecheck` + `vitest`.

## 8. Done when

Every shape above exists as a model, a type and a fixture; every new route answers 501 through the real app; the gates
are green; the As built lists any shape changed during the build, for 61-05..61-22 to fold in.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["chat"]
adrs     = ["ADR-028", "ADR-037", "ADR-100"]
lessons  = ["L-010", "L-011", "L-021", "L-083", "L-096", "L-109", "L-122", "L-128", "L-129"]
code     = ["genesis/genesis/chat/wire.py", "genesis/genesis/copilot/wire.py", "genesis/genesis/api/copilot_routes.py", "genesis/web/src/types/copilot.ts", "genesis/web/src/types/data-model.ts", "genesis/web/src/lib/api/copilot.ts", "genesis/web/src/lib/api/data-model.ts"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-01-findings.md", "tracker:specs/phase-61-data-model-and-app-copilot/adr-drafts.md"]
upstream = []
```
