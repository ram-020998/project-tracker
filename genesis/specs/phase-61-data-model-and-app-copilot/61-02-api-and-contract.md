# 61-02 — API and contract: data model, copilot catalog, page descriptions, cards

> **Status:** BUILT 2026-12-31 (genesis `d12fecb3`, `9cd3c38d`, `b7b126ad`, local; base `b58bf7a4`; review SHIP at
> round 2, `reviews/61-02-review.md`). Was SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/api/`, `genesis/chat/wire.py`, new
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
  route. **As built:** the real shape is `{detail, code}` (what `_chat_error` returns); every later sub-spec uses it.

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

**BUILT 2026-12-31, review SHIP at round 2** (`reviews/61-02-review.md`). Contract only: every new route answers
`501 not_built`; the existing routes gain only the additive fields of §4.2 and §5; nothing stores or forwards a page
description yet.

- **Base:** genesis `b58bf7a4` (master = v0.87.0 + 1 local docs commit).
- **Commits (genesis master, local, not pushed):** `d12fecb3` (models, stubs, web types and clients, fixtures, tests);
  `9cd3c38d` (web/static rebuild); `b7b126ad` (review round 1: m1–m3, n1–n3). `991d1781`, `9ab06911`, `d3917044`,
  `3dc65077`, `1afea9d3`, `411a0096` (below) and `89d5fa9b`, `a1883230` (above) are the parallel test-speed session's
  commits (phase-58-follow-ups §11), not 61-02.
- **Changed:**
  - `genesis/copilot/__init__.py`, `genesis/copilot/wire.py` (new): `DataModelView` with `DataModelStatus`,
    `Representation`, `ColumnFieldNames`, `Column`, `Table`, `Relationship`, `OtherType`, `Group`,
    `BusinessGrouping`, `Groupings`; the catalog `ActionSummary`, `ActionList`, `Param`, `ActionInputs`,
    `ActionDetail`, `ActionRunBody`, `ActionResult`; `PageEntry`, `FormField`, `FormEntry`, `PageRegistry`;
    `CopilotCard`; `VALUE_SETS`, `CopilotErrorCode` + `COPILOT_ERROR_STATUS`, `ROUTES` (route → building sub-spec),
    `ErrorBody`, `error_body`, `ACTION_ID_PATTERN`, `ACTIONS_LIMIT_DEFAULT/MAX`, `ACTION_RESULT_BODY_MAX`; re-exports
    the chat-side shapes.
  - `genesis/chat/wire.py`: `Ref`, `PageRows`, `PageDescription` (+ `size()`, `trimmed()`), `CardField`,
    `CardChange`, `CardLink`, `ActionCard`, `CopilotActionRow`; `SendBody.page`, `MessageMeta.page`,
    `PermissionRequestFrame.action` (all default null); value sets `CardTier`, `PermissionScope`, `AuditScope`; error
    `scope_not_allowed` (400); the `PAGE_*` bounds.
  - `genesis/api/copilot_routes.py` (new, registered after the chat routes in `api/app.py`): the five copilot stubs
    with their query/header/body models and `response_model`s. `genesis/api/applications.py`: the data-model stub
    (`404 app_not_tracked` for an untracked app, else `501`). `genesis/api/chat.py`: `ResolvePermission.scope`
    (default `"once"`; `"chat"` → `400 scope_not_allowed`, after the session check); `GET /chat/actions` declares
    `response_model=list[wire.CopilotActionRow]`. `genesis/chat/store.py`: `CopilotActionStore._row` adds the four
    audit keys as null.
  - Web: `web/src/types/data-model.ts`, `copilot.ts` (new; `DATA_MODEL_VALUE_SETS`, `COPILOT_VALUE_SETS`,
    `COPILOT_ERROR_CODES`, `COPILOT_LIMITS`); `chat.ts` (`PageRef`, `PageRows`, `PageDescription`, `Card*`,
    `ActionCard`, `PermissionScope`, `AuditScope`, `ChatMessageMeta.page`, optional `SendBody.page`,
    `PermissionRequestFrame.action` + `CHAT_FRAME_KEYS`, three value sets, `scope_not_allowed`); `config.ts`
    (`CopilotAction` + the four audit fields). Clients `web/src/lib/api/data-model.ts` (`dataModelApi.get`),
    `copilot.ts` (`copilotApi.actions/action/pages`), `chat.ts` (`resolvePermission(…, scope?)`), exported from
    `lib/api/index.ts`. Test fakes: `test/chat-live.ts` permission frame and `features/settings/copilot-settings.test.tsx`
    audit rows carry the new keys.
  - Fixtures: `data-model/view-{ready,not-built,partial,failed,kb-changed}.json`;
    `copilot/{actions,action-detail,action-result,action-card-edit,action-card-confirm,pages,page-description,card-open,
    card-fill,audit-rows,contract}.json`; chat `frames/permission.request.json` (+ `action: null`),
    `frames/permission.request__action.json` (new), `shapes/request-send.json` (+ a page), `shapes/snapshot-page.json`
    (new, a user row with `meta.page`), `chat/contract.json` (regenerated). GSS names, UUIDs and columns were copied
    from the live KB by a read-only query; a synced record type's table is the CDT's with the same columns (the KB drops
    a record type's source table, 61-01 §2.2). No secret value, chat text or personal data.
  - `web/static` rebuilt (`CHAT_FRAME_KEYS`, the value sets and error codes are runtime constants: the old bundle's
    guard would drop a `permission.request` carrying `action`). A fresh build after the commit left `git status` empty.
- **Tests:** `tests/test_copilot_wire.py` (new, 88): every fixture through its model with `dump(parse(file)) == file`;
  a renamed, removed or extra top-level key fails; the ready view's §2.1 coverage; every validator's refusal;
  `contract.json` from the backend lists; every Literal is a named set; the error table; the trimming rules (as sent
  within bounds, counts in order, budget drops rows from the end and keeps as many as fit, text cuts, many
  filters/ids and a 50,000-character non-ASCII path still fit, `truncated` sticks, cut keys keep the first value, a
  send is never refused for size, the input is not changed); backward compatibility (an old send body, an old frame
  without `action`, `snapshot-cards.json`'s stored rows without `page` written back as read, an old audit row); and
  through the real app: each stub answers 501 from its own handler with no earlier full match (L-096), 404
  `app_not_tracked`, 422s for a bad query/body, the OpenAPI publishes the typed stubs and the audit model, the
  permission `scope` rule, a send and a queued message with a page (202/200, nothing stored), the audit rows' null
  fields. `tests/test_chat_wire.py` (129): `snapshot-page` mapped, `scope_not_allowed` in the table, the page version
  as a fixed literal. Web `src/test/fixtures/phase61-contract.test.ts` (new, 29): type guards from key tables tsc
  checks both ways, value sets, a removed/renamed/extra key in every file, the lists against `copilot/contract.json`,
  the clients through MSW (and the server-only run/preview); `phase60-contract.test.ts` (92): the new chat shapes.
  **Gates:** `ruff check genesis` clean; app pytest **3620 passed, 5 skipped** at `9cd3c38d` (author) and **3638
  passed, 5 skipped** at `b7b126ad` (reviewer; the difference includes the test-speed session's commits); web lint 0
  errors (20 pre-existing warnings), typecheck clean, vitest **2271 passed** (reviewer's full run; the author's full
  run had 3 timeouts in untouched `memory.test.tsx` and `render.test.tsx`, which passed on a rerun, 79/79).
- **Review:** `specs/phase-61-data-model-and-app-copilot/reviews/61-02-review.md`, round 1 SHIP (m1 `/\host` href,
  m2 a lagging audit MSW stub, m3 failed ⇒ error too strict, n1–n3), all fixed in `b7b126ad`; round 2 SHIP, nothing
  open.
- **Decisions / deviations (no ADR deviation):**
  1. **Error body `{detail, code}`**, not the `{error: {code, message}}` written in §1, §2 and §7: `_chat_error`
     really returns `{detail, code}` (`chat/wire.py` `error_body`), as 60-04's stubs did; `copilot.wire.error_body`
     uses it, so `ApiError.body.code` reads every refusal alike.
  2. **No snapshot pending-permission row exists** (§5.1): `SessionSnapshot` has none; pending cards are only the
     `permission.request` frame and the `chat_permissions` table. `action` was added to the frame only. A viewer who
     reloads during a pending card still sees no card (pre-existing since Phase 13/60).
  3. **`scope: "chat"` is always `400 scope_not_allowed`** until 61-15 gives cards their `allow_for_chat`.
  4. **The audit fields are typed on `CopilotAction` in `types/config.ts`** (the existing home of `GET /chat/actions`),
     not `chat.ts`; they are null on every row until m0036 (61-14).
  5. **The web client has no run/preview methods**: they need the per-session control token and are called by the
     control MCP server (61-15) and the permission handler (61-14); the test holds the split.
  6. **Validators beyond §2.1's text** (61-05..61-07 must produce data that passes them): an `error` only on a
     `failed` state (a failed state may have none) and one line; `kb_changed_since == (kb_sync_id > built_sync_id)`
     (false when either is null); `not_built` has no `built_sync_id`; a non-`ready` view has no tables,
     **relationships, other types or groups** (§2.1 says this of tables only); `Table.id` is exactly
     `<data_source or '-'>|<NAME UPPERCASE>`; ≥ 1 representation; `Column.source` names a field in `field_names`;
     table ids unique and every relationship end and group member is a table of the view; an unavailable business
     grouping has no groups and is not stale. Catalog/cards: an action id matches `<domain>.<verb>[.<object>]`
     (lower-case words), `path` starts with `/` and not `/api/`, `tool` iff `dedicated`; `ok` iff 2xx; a secret form
     field is never `prefill`; page and form ids unique and every form names a listed page; `form_id` iff `fill`, an
     open card pre-fills nothing, `href` is an in-app path (one leading `/`, no `//`, `/api/`, `\` or control
     character); `allow_for_chat` only on an `edit` card.
  7. **PageDescription:** `ids`, `filters`, `selection`, `notes` default empty, `tab`/`rows` null, `truncated` false
     (a request body may leave them out). Bounds beyond §4.2: ids and filters ≤ 50 entries (a filter list ≤ 50
     values), every title/label/note/id/filter text ≤ 200 characters, the path ≤ 2,048; budget = compact JSON UTF-8
     bytes ≤ 4,096; drop order rows → selection → notes → filters → ids → the rows block → halve the path → halve the
     title; `rows.total` stays the real count; the page's own order is kept.
  8. **Names:** TS `PageRef` (Python `Ref`), `DataModelTable`, `DataModelGroup`, `DataModelGroupings`, `ActionParam`;
     Python `Param.json_schema` is serialized as `schema` (an alias: `schema` shadows `BaseModel.schema`).
  9. **`SendBody.page` is optional on the web** (`page?:`), so no caller changed; the server defaults it to null.
- **Shapes changed during the build — for 61-05..61-22 to fold in:**
  - All: refusals are `{detail, code}`; `copilot.wire.ROUTES` names the sub-spec that replaces each stub (keep the path,
    query/body models and `response_model`; the route-order test stays).
  - 61-05/61-06/61-07: the validators of decision 6; the identity rule of `Table.id`; `ColumnFieldNames` is a model
    with all three keys (null where absent), not optional keys.
  - 61-10/61-11..61-13: `ActionSummary.path` is the OpenAPI template without `/api` (`/schedules/{schedule_id}`, not
    `{schedule_id:int}`); the id pattern; `Param.schema`.
  - 61-14: `ActionRunBody` path values are strings, query values str/int/bool/list of those; `body` any; m0036 must
    add the four audit columns and `CopilotActionStore._row` read them (they are null constants now).
  - 61-15: `permission.request.action` is set for `run_action` only; replace the always-400 `scope: "chat"` with the
    card's `allow_for_chat`; decide whether the snapshot needs a pending-permission row (decision 2).
  - 61-16: call `PageDescription.trimmed()` on send and queue, store the result on `meta.page` (the queue stores
    nothing yet), ignore it for modes other than `copilot`/`read_only`; `pages.json`'s `home` entry was replaced by
    `applications` (`/` only redirects).
  - 61-17: `CopilotCard.href` rules (decision 6); a Fill-in card's `prefill` keys must be non-secret fields of its form.
  - 61-21/61-22: the web types and fixtures above; `CopilotAction` (config.ts) for the audit view.
- **Lesson candidates:** (1) When a spec quotes an "existing" shape, check it against the code it cites before building:
  §1 named `_chat_error` but described a body it never returned (L-109 one reader). (2) A contract change that adds a
  key to a frame the web guards by exact keys needs the bundle rebuilt in the same series, or the shipped client drops
  the frame (extends L-030/L-089). (3) A "stays in the app" check on a URL must refuse `\` and control characters, not
  only `//` (browsers read `/\host` as `//host`; extends L-131).
- **Code-map changes:** new `genesis/genesis/copilot/` (`__init__.py`, `wire.py`: the copilot + data-model contract)
  and `genesis/genesis/api/copilot_routes.py` (`/api/copilot/*` stubs); `chat/wire.py` gains the page description,
  action card and audit row; `api/applications.py` gains `GET …/data-model`; web `types/{data-model,copilot}.ts`,
  `lib/api/{data-model,copilot}.ts`, fixtures `data-model/`, `copilot/` + `phase61-contract.test.ts`.

## Context manifest

```toml
areas    = ["chat"]
adrs     = ["ADR-028", "ADR-037", "ADR-100"]
lessons  = ["L-010", "L-011", "L-021", "L-083", "L-096", "L-109", "L-122", "L-128", "L-129"]
code     = ["genesis/genesis/chat/wire.py", "genesis/genesis/copilot/wire.py", "genesis/genesis/api/copilot_routes.py", "genesis/web/src/types/copilot.ts", "genesis/web/src/types/data-model.ts", "genesis/web/src/lib/api/copilot.ts", "genesis/web/src/lib/api/data-model.ts"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-01-findings.md", "tracker:specs/phase-61-data-model-and-app-copilot/adr-drafts.md"]
upstream = []
```
